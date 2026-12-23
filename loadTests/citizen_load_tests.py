from config import *
from load_tests_utils import *
import random, time, threading, math, sys, csv
from datetime import datetime, timezone
from pathlib import Path

TIERS = {"smoke": SMOKE, "baseline": BASELINE, "stress": STRESS , "spike": SPIKE}

if len(sys.argv) != 2 or sys.argv[1] not in TIERS:
    print("usage: python citizen_load_tests.py [smoke|baseline|stress|spike]")
    sys.exit(1)

citizens = []

for i in range(NUM_OF_CITIZENS):
    citizens.append(citizen_sign_up(f"citizen_{i}"))

responses = []

# wrapper function to append
def report(token, lat, lng, severity, incident_num):
    responses.append(report_incident(token, lat, lng, severity, incident_num))

threads = []

tier = TIERS[sys.argv[1]]

begin = time.perf_counter()
run_start_utc = datetime.now(timezone.utc)

gap = tier["time_window"] / tier["incidents"]

for i in range(tier["incidents"]):
    citizen = citizens[i % len(citizens)]
    lat = random.uniform(LAT_MIN, LAT_MAX)
    lng = random.uniform(LNG_MIN, LNG_MAX)
    t = threading.Thread(
        target=report,
        args=(citizen["token"], lat, lng, random.randint(1, 5), i)
    )
    threads.append(t)
    t.start()
    expected_finish = begin + (i+1)*gap
    remaining = expected_finish - time.perf_counter()
    if remaining > 0:
        time.sleep(remaining)

for t in threads:
    t.join()

total_sec = time.perf_counter() - begin
run_end_utc = datetime.now(timezone.utc)

ok_times = sorted(ms for ms, ok in responses if ok)
succeeded_reports = len(ok_times)
failed_reports = len(responses) - succeeded_reports

print(f"Window (UTC): {run_start_utc:%Y-%m-%d %H:%M:%S} -> {run_end_utc:%Y-%m-%d %H:%M:%S}")
print(f"Total time: {total_sec:.2f} s | Throughput: {succeeded_reports / total_sec:.2f} req/s")
print(f"Succeeded: {succeeded_reports} | Failed: {failed_reports}")

if ok_times:
    average = sum(ok_times) / succeeded_reports
    p95_idx = min(math.ceil(0.95 * succeeded_reports) - 1, succeeded_reports - 1)
    print(f"Average: {average:.2f} ms | p95: {ok_times[p95_idx]:.2f} ms | Max: {ok_times[-1]:.2f} ms")

    csv_path = Path(__file__).parent / "results" / "results.csv"
    csv_path.parent.mkdir(parents=True, exist_ok=True)

    field_names = ["tier", "succeeded", "failed", "avg_ms", "p95_ms", "throughput_req/s", "max", "min"]
    row = {
        "tier": sys.argv[1].upper(),
        "succeeded": succeeded_reports,
        "failed": failed_reports,
        "avg_ms": round(average, 2),
        "p95_ms": round(ok_times[p95_idx], 2),
        "throughput_req/s": round(succeeded_reports / total_sec, 2),
        "min": round(ok_times[0], 2),
        "max": round(ok_times[-1], 2),
    }

    write_header = not csv_path.exists() or csv_path.stat().st_size == 0
    with csv_path.open(mode="a", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=field_names)
        if write_header:
            writer.writeheader()
        writer.writerow(row)
else:
    print("No successful requests to measure latency.")