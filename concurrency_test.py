import mysql.connector
from concurrent.futures import ThreadPoolExecutor
import time
import threading

# --- CONFIGURATION ---
# Change these to match your Docker MySQL setup!
DB_CONFIG = {
    'host': '127.0.0.1',
    'port': 3307,
    'user': 'root',          # Change if your user is different
    'password': 'secret',  # Change to your MySQL root password
    'database': 'dispatch_db' # Change to your actual database name
}

NUM_THREADS = 60

# --- THE WORKER FUNCTION ---
def attempt_dispatch(thread_id):
    """
    Each thread gets its OWN connection. This is critical! 
    If they share a connection, they share a transaction, which ruins the test.
    """
    conn = None
    cursor = None
    try:
        # 1. Open a fresh connection for this thread
        conn = mysql.connector.connect(**DB_CONFIG)
        cursor = conn.cursor()

        # 2. Call your stored procedure
        cursor.callproc('assign_next_incident')
                # 3. Fetch the result (incident_id, operator_id)
        row = None
        for res in cursor.stored_results():
            fetched = res.fetchone()
            if fetched is not None:
                row = tuple(fetched)          # normalise to a plain tuple

        if row is not None and row[0] is not None:
            return f"Thread {thread_id}: SUCCESS (Assigned Incident {row[0]} to Operator {row[1]})"
        else:
            return f"Thread {thread_id}: EMPTY (No pending incidents or no free operators)"

    except mysql.connector.Error as err:
        return f"Thread {thread_id}: ERROR ({err})"
    finally:
        # 4. ALWAYS close the connection to prevent pool exhaustion
        if cursor: cursor.close()
        if conn: conn.close()

# --- MAIN EXECUTION ---
if __name__ == "__main__":
    print(f"Starting Concurrency Test with {NUM_THREADS} simultaneous threads...")
    print("Waiting for all threads to fire at once...\n")
    start_time = time.time()
    # ThreadPoolExecutor handles the heavy lifting of creating 60 threads
    with ThreadPoolExecutor(max_workers=NUM_THREADS) as executor:
        # Submit all 60 tasks at the exact same time
        futures = [executor.submit(attempt_dispatch, i) for i in range(NUM_THREADS)]
        # Collect results as they finish
        results = [f.result() for f in futures]
    end_time = time.time()
    # --- PRINT SUMMARY ---
    successes = sum(1 for r in results if "SUCCESS" in r)
    empties = sum(1 for r in results if "EMPTY" in r)
    errors = sum(1 for r in results if "ERROR" in r)
    print("-" * 50)
    print("TEST RESULTS:")
    print(f"Successful Assignments: {successes}")
    print(f"Empty (Nothing to assign): {empties}")
    print(f"Errors/Deadlocks: {errors}")
    print(f"Total Time: {end_time - start_time:.3f} seconds")
    print("-" * 50)
    if errors > 0:
        print("\nERRORS DETECTED! Print the first few errors below:")
        for r in results:
            if "ERROR" in r:
                print(r)