# shows the two edge cases from the lab on the live map
# a: one incident exactly between two free operators
# b: one operator between two incidents reported at the same moment
#
# run after ./loadtest.sh restore:  python edge_cases.py a   (or b)
# stop with ctrl+c
import asyncio
import sys

import aiohttp

import operator_sim
import config
from api_client import OperatorClient
from operator_sim import FakeOperator, PASSWORD
from street_graph import StreetGraph

# the middle of the map box
LAT = 31.242210
MID = 29.982750
# 0.003 degrees of longitude is about 285 m here
GAP = 0.003


# log in (or sign up) operator loadop<number> and put it on duty at a fixed point, without moving
async def put_on_duty(session, number, lng):
    client = OperatorClient(session, config.BASE_URL)
    email = f"loadop{number}@test.com"
    try:
        await client.login(email, PASSWORD)
    except aiohttp.ClientResponseError as e:
        if e.status != 401:
            raise
        await client.signup(f"Edge Operator {number}", email, PASSWORD)
    await client.go_on_duty(LAT, lng)
    return client


# log in (or sign up) one citizen and return its token
async def citizen_token(session):
    body = {"email": "edgecitizen@test.com", "password": PASSWORD}
    async with session.post(f"{config.BASE_URL}/api/auth/login", json=body) as resp:
        if resp.status == 200:
            return (await resp.json())["token"]
    body.update({"name": "Edge Citizen", "role": "CITIZEN"})
    async with session.post(f"{config.BASE_URL}/api/auth/signup", json=body) as resp:
        resp.raise_for_status()
        return (await resp.json())["token"]


# report one incident at (LAT, lng)
async def report(session, token, lng, description):
    body = {"latitude": LAT, "longitude": lng, "severity": 3, "description": description}
    async with session.post(f"{config.BASE_URL}/api/incidents", json=body,
                            headers={"Authorization": f"Bearer {token}"}) as resp:
        resp.raise_for_status()


async def main(case):
    streets = StreetGraph()
    async with aiohttp.ClientSession() as session:
        token = await citizen_token(session)

        if case == "a":
            # two free operators at the same distance, left and right of the middle
            numbers = [9001, 9002]
            clients = [await put_on_duty(session, 9001, MID - GAP),
                       await put_on_duty(session, 9002, MID + GAP)]
            await asyncio.sleep(5)  # time to see them on the map
            await report(session, token, MID, "edge case a")
        else:
            # one free operator in the middle, two incidents on both sides at the same moment
            numbers = [9003]
            clients = [await put_on_duty(session, 9003, MID)]
            await asyncio.sleep(5)
            await asyncio.gather(report(session, token, MID - GAP, "edge case b left"),
                                 report(session, token, MID + GAP, "edge case b right"))

        # the server assigns right after the report, so wait a moment before asking
        await asyncio.sleep(1)

        # print who got what and each operator's id (the tie is broken by the smaller id)
        for number, client in zip(numbers, clients):
            me = await client.get_me()
            incident = await client.get_assignment()
            got = incident["description"] if incident else "nothing (stays free)"
            print(f"loadop{number}  id={me['operatorId']}  got: {got}")

        # now let them drive: the one with an incident goes there, arrives and resolves
        ops = [FakeOperator(n, c, streets) for n, c in zip(numbers, clients)]
        await asyncio.gather(*(op.run() for op in ops))


if __name__ == "__main__":
    try:
        asyncio.run(main(sys.argv[1] if len(sys.argv) > 1 else "a"))
    except KeyboardInterrupt:
        pass
    print(f"stopped. resolved: {operator_sim.stats['resolved']}")
