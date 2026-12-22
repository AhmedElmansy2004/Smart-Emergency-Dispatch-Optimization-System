"""Concurrency stress test for the MySQL ``assign_next_incident()`` stored procedure.

Workflow role:
    Spawns ``NUM_THREADS`` worker threads synchronized behind a ``threading.Barrier`` so
    all database connections invoke ``CALL assign_next_incident()`` simultaneously. After
    all workers finish, it summarizes assignment outcomes and verifies that row-level
    locking prevented any operator from receiving multiple active incidents.
"""

import sys
import threading
import time
from typing import Any, Optional

import mysql.connector

DB_CONFIG = {
    'host': '127.0.0.1',
    'port': 3308,
    'user': 'root',
    'password': 'thanos',
    'database': 'dispatch',
}

NUM_THREADS = 100

# Workers plus the main thread, so everyone fires together
barrier = threading.Barrier(NUM_THREADS + 1)

# Each slot holds (status, payload, elapsed_seconds) for one worker
results: list[Optional[tuple[str, Any, float]]] = [None] * NUM_THREADS


def attempt_dispatch(i: int) -> None:
    """Connect, synchronize at the barrier, and invoke ``assign_next_incident()`` once.

    Workflow role: simulates a single concurrent dispatch caller contending for the next
    available (incident, operator) pair, recording ``(status, payload, elapsed_seconds)``
    into ``results[i]``.
    """
    conn = cursor = None
    synchronized = False
    try:
        # Connect before the barrier so setup time doesn't stagger the calls
        conn = mysql.connector.connect(**DB_CONFIG)
        cursor = conn.cursor()

        # Wait until every worker and the main thread are ready
        barrier.wait(timeout=60)
        synchronized = True

        # Call the procedure and time it
        t0 = time.perf_counter()
        cursor.execute("CALL assign_next_incident()")

        # Walk every result set and keep the first row found
        row = None
        while True:
            if cursor.with_rows:  # type: ignore[attr-defined]
                rows = cursor.fetchall()
                if row is None and rows:
                    row = rows[0]
            if not cursor.nextset():  # type: ignore[attr-defined]
                break
        elapsed = time.perf_counter() - t0

        # Classify the outcome
        if row and row[0] is not None: # type: ignore
            results[i] = ("SUCCESS", row, elapsed)
        else:
            results[i] = ("EMPTY", None, elapsed)
    except threading.BrokenBarrierError:
        results[i] = ("ERROR", "synchronized start aborted before all workers were ready", 0.0)
    except mysql.connector.Error as err:
        # Abort the barrier so other workers don't hang if setup failed
        if not synchronized:
            barrier.abort()
        results[i] = ("ERROR", f"{err.errno}: {err.msg}", 0.0)
    except Exception as err:
        if not synchronized:
            barrier.abort()
        results[i] = ("ERROR", f"{type(err).__name__}: {err}", 0.0)
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


def verify_active_assignments() -> Optional[bool]:
    """Check that no operator holds more than one active (ASSIGNED/ARRIVED) incident.

    Workflow role: post-test safety invariant check proving that concurrent executions of
    ``assign_next_incident()`` never double-booked an operator.
    """
    conn = cursor = None
    try:
        conn = mysql.connector.connect(**DB_CONFIG)
        cursor = conn.cursor()

        # Operators with more than one active incident (should be none)
        cursor.execute("""
            SELECT operator_id, COUNT(*) AS assignment_count
            FROM incident
            WHERE status IN ('ASSIGNED', 'ARRIVED')
            GROUP BY operator_id
            HAVING COUNT(*) > 1
        """)
        duplicates = cursor.fetchall()

        if duplicates:
            print(f"Active assignment verification: FAIL ({len(duplicates)} duplicate operator(s))")
            for operator_id, count in duplicates:  # type: ignore[misc]
                print(f"  operator {operator_id}: {count} active incidents")
            return False
        print("Active assignment verification: PASS (no duplicate active operator assignments)")
        return True
    except mysql.connector.Error as err:
        print(f"Active assignment verification: ERROR ({err.errno}: {err.msg})")
        return None
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


if __name__ == "__main__":
    # Start all workers; each connects and then waits at the barrier
    threads = [threading.Thread(target=attempt_dispatch, args=(i,)) for i in range(NUM_THREADS)]
    for t in threads:
        t.start()

    # Release everyone at once, then start the clock
    try:
        barrier.wait(timeout=60)
    except threading.BrokenBarrierError:
        print("Synchronized start failed; at least one worker could not become ready.")
    start = time.perf_counter()

    for t in threads:
        t.join()
    total = time.perf_counter() - start

    # Split results by outcome
    ok = [r for r in results if r and r[0] == "SUCCESS"]
    empty = [r for r in results if r and r[0] == "EMPTY"]
    err = [r for r in results if r and r[0] == "ERROR"]

    # Print the summary
    print("-" * 50)
    print(f"Successful: {len(ok)}   Empty: {len(empty)}   Errors: {len(err)}")
    print(f"Total time: {total:.3f}s")
    for _, row, elapsed in ok:
        print(f"Assigned incident {row[0]} to operator {row[1]} ({elapsed:.3f}s)")
    for _, message, _ in err:
        print(f"Worker error: {message}")

    # Prove there are no double assignments
    verification = verify_active_assignments()
    if err or verification is not True:
        sys.exit(1)