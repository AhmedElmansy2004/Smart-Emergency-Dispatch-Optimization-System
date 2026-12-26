# runs many fake operators at the same time
# each one drives around the streets, sends its location every 2-3 s,
# and when the server gives it an incident it drives there, arrives and resolves it
#
# example: python operator_sim.py --start 1 --end 100 --server http://localhost:8080
import argparse
import asyncio
import json
import random
import sys
import time
import traceback
from pathlib import Path

import aiohttp

# lets us import loadTests/config.py
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import config
from api_client import OperatorClient
from street_graph import StreetGraph

# speed in meters per second (120 km/h is about 33.3 m/s)
SPEED = config.OPERATOR_SPEED * 1000 / 3600

# every fake operator uses this password
PASSWORD = "Secret123!"

# seconds between one operator starting and the next, so they don't all log in at once
START_GAP = 0.02

# counters printed while the test runs
stats = {"resolved": 0, "errors": 0}
operators = []
timings = {}


# one fake operator
class FakeOperator:

    def __init__(self, number, client, streets):
        self.number = number
        self.client = client
        self.streets = streets
        self.ws = None
        self.lat = None
        self.lng = None
        self.route = None       # the trip we are driving now
        self.driven = 0         # meters driven on that trip so far
        self.incident = None    # the incident we are going to, or None while wandering
        self.started = False

    # the whole life of the operator
    async def run(self):
        # keep trying to start, for example if the server is not up yet
        while True:
            try:
                await self.start()
                break
            except (aiohttp.ClientError, asyncio.TimeoutError) as e:
                self.error("start", e)
                await asyncio.sleep(5)
        self.started = True

        # listen for incidents and drive at the same time
        await asyncio.gather(self.listen(), self.drive())

    # log in, connect to the server and go on duty
    async def start(self):
        # log in, or sign up the first time
        email = f"loadop{self.number}@test.com"
        try:
            await timed("login", self.client.login(email, PASSWORD))
        except aiohttp.ClientResponseError as e:
            if e.status != 401:
                raise
            await timed("signup", self.client.signup(f"Load Operator {self.number}", email, PASSWORD))

        # connect first, so we don't miss an incident sent right after going on duty
        self.ws = await timed("websocket", self.client.connect_websocket())

        me = await timed("get_me", self.client.get_me())
        if me["status"] == "OFF_DUTY":
            # go on duty at a random street point
            self.lat, self.lng = self.streets.position(self.streets.random_node())
            await timed("go_on_duty", self.client.go_on_duty(self.lat, self.lng))
        else:
            # still on duty from an earlier run: continue from where we were
            self.lat, self.lng = float(me["latitude"]), float(me["longitude"])
            incident = await timed("get_assignment", self.client.get_assignment())
            if incident:
                self.go_to(incident)

        if self.route is None:
            self.wander()

    # wait for messages from the server
    async def listen(self):
        while True:
            async for msg in self.ws:
                if msg.type != aiohttp.WSMsgType.TEXT:
                    continue
                event = json.loads(msg.data)
                if event.get("event") == "incident_assigned":
                    self.go_to(event["data"])

            # the connection dropped: keep trying until we reconnect and ask what we missed
            while True:
                await asyncio.sleep(1)
                try:
                    # close the old connection before opening a new one
                    await self.ws.close()
                    self.ws = await timed("websocket", self.client.connect_websocket())
                    # we may have missed an incident while we were not connected
                    incident = await timed("get_assignment", self.client.get_assignment())
                    if incident:
                        self.go_to(incident)
                    break
                except (aiohttp.ClientError, asyncio.TimeoutError) as e:
                    self.error("reconnect", e)

    # every 2-3 s: move along the route and send the location
    async def drive(self):
        while True:
            wait = random.uniform(config.UPDATE_INTERVAL_MIN, config.UPDATE_INTERVAL_MAX)
            await asyncio.sleep(wait)

            # move forward on the route
            self.driven += SPEED * wait
            self.lat, self.lng = self.route.position_at(self.driven)

            try:
                await timed("send_location", self.client.send_location(self.lat, self.lng))

                # reached the end of the trip
                if self.driven >= self.route.length:
                    if self.incident:
                        await self.finish()
                    else:
                        self.wander()
            except (aiohttp.ClientError, asyncio.TimeoutError) as e:
                # just try again on the next tick
                self.error("drive", e)

    # we reached the incident: arrive, wait a little, then resolve
    async def finish(self):
        incident = self.incident
        try:
            if incident["status"] == "ASSIGNED":
                try:
                    await timed("arrive", self.client.arrive(incident["incidentId"]))
                except aiohttp.ClientResponseError as e:
                    # 409 means we already arrived (the first try worked but its answer was late)
                    if e.status != 409:
                        raise
                incident["status"] = "ARRIVED"

            # time on scene
            await asyncio.sleep(random.uniform(config.ON_SCENE_MIN, config.ON_SCENE_MAX))

            await timed("resolve", self.client.resolve(incident["incidentId"]))
            stats["resolved"] += 1
        except aiohttp.ClientResponseError as e:
            # server problem: try again on the next tick
            if e.status >= 500:
                raise
            # the server says this incident is not ours any more: forget it
            self.error("finish", e)

        # the server may have sent a new incident while we were resolving this one
        if self.incident is incident:
            self.incident = None
            self.wander()

    # start driving to an incident
    def go_to(self, incident):
        # already going there
        if self.incident and self.incident["incidentId"] == incident["incidentId"]:
            return
        self.incident = incident
        target = self.streets.nearest_node(float(incident["latitude"]), float(incident["longitude"]))
        self.set_route(target)

    # no incident: drive to a random street point
    def wander(self):
        self.set_route(self.streets.random_node())

    # start a new trip from where we are now
    def set_route(self, target):
        self.route = self.streets.route(self.lat, self.lng, target)
        self.driven = 0

    # print a short error and count it
    def error(self, where, e):
        stats["errors"] += 1
        print(f"operator {self.number}: {where} failed: {e}")


# time one api call and remember how long it took in ms
async def timed(name, call):
    begin = time.perf_counter() # timer in seconds
    result = await call
    timings.setdefault(name, []).append((time.perf_counter() - begin) * 1000)
    return result


# print the count, average, p95 and max time of each api call
def print_timings():
    print(f"{'call':<16}{'count':>8}{'avg ms':>10}{'p95 ms':>10}{'max ms':>10}")
    for name, times in timings.items():
        times = sorted(times)
        avg = sum(times) / len(times)
        p95 = times[int(0.95 * (len(times) - 1))]
        print(f"{name:<16}{len(times):>8}{avg:>10.1f}{p95:>10.1f}{times[-1]:>10.1f}")


# start an operator after a short wait
async def start_later(operator, delay):
    await asyncio.sleep(delay)
    try:
        await operator.run()
    except Exception:
        # a bug in one operator should not stop the others
        print(f"operator {operator.number} stopped:")
        traceback.print_exc()


# print what is going on every 10 s
async def report():
    while True:
        await asyncio.sleep(10)
        on_duty = sum(op.started for op in operators)
        on_mission = sum(op.incident is not None for op in operators)
        print(f"on duty: {on_duty}/{len(operators)}   on mission: {on_mission}   "
              f"resolved: {stats['resolved']}   errors: {stats['errors']}")


async def main(args):
    streets = StreetGraph()
    print(f"map loaded: {len(streets.nodes)} street points")

    # one shared connection pool for all operators
    # no connection limit, 30 s timeout, and no shared cookies (each operator is only its token)
    async with aiohttp.ClientSession(
        connector=aiohttp.TCPConnector(limit=0),
        timeout=aiohttp.ClientTimeout(total=30),
        cookie_jar=aiohttp.DummyCookieJar(),
    ) as session:
        for number in range(args.start, args.end + 1):
            operators.append(FakeOperator(number, OperatorClient(session, args.server), streets))

        print(f"starting operators {args.start} to {args.end} against {args.server}")
        tasks = [start_later(op, i * START_GAP) for i, op in enumerate(operators)]
        await asyncio.gather(report(), *tasks)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="run fake operators")
    parser.add_argument("--start", type=int, default=1, help="first operator number")
    parser.add_argument("--end", type=int, default=config.SMOKE["simulated_operators"],
                        help="last operator number")
    parser.add_argument("--server", default=config.BASE_URL, help="backend address")
    args = parser.parse_args()

    # stop with ctrl+c
    try:
        asyncio.run(main(args))
    except KeyboardInterrupt:
        pass
    print(f"stopped. resolved: {stats['resolved']}   errors: {stats['errors']}")
    print_timings()
