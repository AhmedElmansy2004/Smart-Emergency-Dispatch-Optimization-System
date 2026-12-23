#!/usr/bin/env bash
# One script for the DB snapshot, citizen load test, operator simulator, and consistency checks.
#
# Usage:
#   ./loadtest.sh full smoke|baseline|stress|spike [operators] [incidents]
#   ./loadtest.sh run smoke|baseline|stress|spike   # restore clean DB, run citizens only, then check DB
#   ./loadtest.sh check [expected_count]            # count test incidents and run consistency checks
#   ./loadtest.sh restore                           # only restore the clean DB
#   ./loadtest.sh save                              # snapshot the CURRENT DB state (do this only when clean)

set -euo pipefail

CONTAINER="dispatch-db"
DB_NAME="dispatch"
SNAPSHOT="clean_snapshot.sql"
TEST_SCRIPT="citizen_load_tests.py"
PYTHON="${PYTHON:-python3}"              # e.g. PYTHON=.venv/bin/python ./loadtest.sh full smoke
BASE_URL="${BASE_URL:-http://localhost:8080}"
BASE_URL="${BASE_URL%/}"                 # strip trailing slash so REST and /ws URLs stay clean
TEST_DESCRIPTION_PATTERN="incident #%"   # matches citizen_load_tests.py's description

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# Read MYSQL_ROOT_PASSWORD from the repo root .env
if [ -f ../.env ]; then
    set -a
    source ../.env
    set +a
fi
: "${MYSQL_ROOT_PASSWORD:?MYSQL_ROOT_PASSWORD is not set (add it to ../.env or export it)}"

OPS_PID=""
OPS_LOG=""
OUT_FILE=""

# stop the operators like ctrl+c, then show their totals and timing table
stop_operators() {
    if [ -n "$OPS_PID" ] && kill -0 "$OPS_PID" 2>/dev/null; then
        kill -INT "$OPS_PID"
        wait "$OPS_PID" || true
    fi
    OPS_PID=""
    if [ -n "$OPS_LOG" ]; then
        sed -n '/^stopped/,$p' "$OPS_LOG" || true
        rm -f "$OPS_LOG"
        OPS_LOG=""
    fi
}

cleanup() {
    stop_operators
    if [ -n "$OUT_FILE" ]; then
        rm -f "$OUT_FILE"
        OUT_FILE=""
    fi
}

trap cleanup EXIT

usage() {
    echo "Usage: $0 full [smoke|baseline|stress|spike] [operators] [incidents] | run [tier] | check [expected] | restore | save"
    exit 1
}

check_container() {
    if ! docker ps --format '{{.Names}}' | grep -qx "$CONTAINER"; then
        echo "Container '$CONTAINER' is not running. Check the name with: docker ps"
        exit 1
    fi
}

# Run one SQL statement and print only the value (no headers)
sql_value() {
    docker exec -e MYSQL_PWD="$MYSQL_ROOT_PASSWORD" "$CONTAINER" \
        mysql -u root -N -B "$DB_NAME" -e "$1"
}

# Run a consistency query that should return 0 rows; print offending rows on failure
# Third arg: "1" hides PASS lines (used for live mid-run checks)
check_zero_rows() {
    local label="$1"
    local query="$2"
    local quiet_pass="${3:-0}"
    local rows
    if ! rows=$(sql_value "$query"); then
        echo "Consistency check [$label]: ERROR (query failed)"
        return 1
    fi
    if [ -z "$rows" ]; then
        if [ "$quiet_pass" != "1" ]; then
            echo "Consistency check [$label]: PASS (0 rows)"
        fi
        return 0
    fi
    local n
    n=$(printf '%s\n' "$rows" | wc -l | tr -d ' ')
    echo "Consistency check [$label]: FAIL ($n row(s))"
    printf '%s\n' "$rows" | sed 's/^/    /'
    return 1
}

run_consistency_checks() {
    local quiet_pass="${1:-0}"
    local failed=0

    check_zero_rows "no operator >1 active incident" "
        SELECT operator_id, COUNT(*) AS incident_count
        FROM incident
        WHERE status IN ('ASSIGNED', 'ARRIVED')
        GROUP BY operator_id
        HAVING COUNT(*) > 1;
    " "$quiet_pass" || failed=1

    check_zero_rows "active incident with non-BUSY operator" "
        SELECT i.incident_id, i.operator_id, o.status
        FROM incident i
        JOIN operator o USING (operator_id)
        WHERE i.status IN ('ASSIGNED', 'ARRIVED')
          AND o.status != 'BUSY';
    " "$quiet_pass" || failed=1

    check_zero_rows "BUSY operator with no active incident" "
        SELECT o.operator_id
        FROM operator o
        LEFT JOIN incident i
            ON o.operator_id = i.operator_id
            AND i.status IN ('ASSIGNED', 'ARRIVED')
        WHERE o.status = 'BUSY'
          AND i.incident_id IS NULL;
    " "$quiet_pass" || failed=1

    return "$failed"
}

do_save() {
    check_container
    if [ -f "$SNAPSHOT" ]; then
        read -r -p "$SNAPSHOT already exists. Overwrite it? [y/N] " answer
        [ "$answer" = "y" ] || { echo "Cancelled."; exit 0; }
    fi
    docker exec -e MYSQL_PWD="$MYSQL_ROOT_PASSWORD" "$CONTAINER" \
        mysqldump -u root --single-transaction --routines --triggers "$DB_NAME" > "$SNAPSHOT"
    echo "Snapshot saved to $SNAPSHOT ($(wc -c < "$SNAPSHOT") bytes)."
}

do_restore() {
    check_container
    if [ ! -s "$SNAPSHOT" ]; then
        echo "No snapshot found at $SNAPSHOT. Run: $0 save"
        exit 1
    fi
    docker exec -i -e MYSQL_PWD="$MYSQL_ROOT_PASSWORD" "$CONTAINER" \
        mysql -u root "$DB_NAME" < "$SNAPSHOT"
    echo "Database '$DB_NAME' restored from $SNAPSHOT."
}

# Count test incidents and run consistency checks; if an expected count is given, compare it
do_check() {
    local expected="${1:-}"
    local client_failed="${2:-}"
    local failed=0
    check_container

    local count
    count=$(sql_value "SELECT COUNT(*) FROM incident WHERE description LIKE '$TEST_DESCRIPTION_PATTERN';")
    echo "Test incidents in DB: $count"
    if [ -n "$expected" ]; then
        if [ "$count" = "$expected" ]; then
            echo "Count check: PASS (DB $count == Succeeded $expected)"
        else
            echo "Count check: FAIL (DB $count != Succeeded $expected)"
            if [[ "$count" =~ ^[0-9]+$ && "$expected" =~ ^[0-9]+$ && "$client_failed" =~ ^[0-9]+$ ]] \
                && [ "$count" -gt "$expected" ] && [ "$client_failed" -gt 0 ]; then
                echo "  Note: $client_failed client request(s) failed/timed out (10s limit); extra DB rows may have committed after client timeout."
            fi
            failed=1
        fi
    fi

    run_consistency_checks 0 || failed=1
    return "$failed"
}

do_run() {
    local tier="${1:-}"
    case "$tier" in
        smoke|baseline|stress|spike) ;;
        *) usage ;;
    esac

    if ! curl -s -o /dev/null --max-time 5 "$BASE_URL/"; then
        echo "Server is not answering at $BASE_URL. Start the Spring app first."
        exit 1
    fi

    echo "==> Restoring clean database..."
    do_restore

    echo "==> Running '$tier' tier..."
    OUT_FILE=$(mktemp)
    "$PYTHON" -u "$TEST_SCRIPT" "$tier" | tee "$OUT_FILE"

    local succeeded failed_reqs
    succeeded=$(grep -oE 'Succeeded: [0-9]+' "$OUT_FILE" | grep -oE '[0-9]+' || true)
    failed_reqs=$(grep -oE 'Failed: [0-9]+' "$OUT_FILE" | grep -oE '[0-9]+' || true)
    rm -f "$OUT_FILE"
    OUT_FILE=""

    echo "==> Checking database..."
    do_check "$succeeded" "$failed_reqs"
}

# ---------------------------------------------------------------- full run
# Runs everything in one command: clean DB, operators, citizens, live consistency checks, wait until resolved.
#   ./loadtest.sh full baseline            # numbers from config.py
#   ./loadtest.sh full baseline 50 200     # 50 operators and 200 incidents, in the baseline time window
do_full() {
    local tier="${1:-}"
    case "$tier" in
        smoke|baseline|stress|spike) ;;
        *) echo "Usage: $0 full smoke|baseline|stress|spike [operators] [incidents]"; exit 1 ;;
    esac

    local operators incidents
    operators="${2:-$("$PYTHON" -c "import config; print(config.${tier^^}['simulated_operators'])")}"
    incidents="${3:-$("$PYTHON" -c "import config; print(config.${tier^^}['incidents'])")}"

    if ! [[ "$operators" =~ ^[1-9][0-9]*$ && "$incidents" =~ ^[1-9][0-9]*$ ]]; then
        echo "operators and incidents must be positive integers (got operators='$operators', incidents='$incidents')."
        exit 1
    fi

    # Warn if open-file limit looks tight for operator_sim.py (TCPConnector(limit=0))
    local nofile min_nofile
    nofile=$(ulimit -n)
    min_nofile=$((operators * 3 + 256))
    if [ "$nofile" != "unlimited" ] && [ "$nofile" -lt "$min_nofile" ]; then
        echo "Warning: ulimit -n is $nofile, which may be low for $operators operators (consider: ulimit -n 4096)."
    fi

    if ! curl -s -o /dev/null --max-time 5 "$BASE_URL/"; then
        echo "Server is not answering at $BASE_URL. Start the Spring app first."
        exit 1
    fi

    echo "==> Restoring clean database..."
    do_restore

    echo "==> Starting $operators operators..."
    OPS_LOG=$(mktemp)
    set -m   # so the operators still get ctrl+c while running in the background
    (cd operators && exec "$PYTHON" -u operator_sim.py --start 1 --end "$operators" --server "$BASE_URL") > "$OPS_LOG" 2>&1 &
    OPS_PID=$!
    set +m

    # Wait until every operator is on duty (exact token boundary so 1/1 doesn't match 1/10)
    until grep -qE "on duty: ${operators}/${operators}( |$)" "$OPS_LOG"; do
        if ! kill -0 "$OPS_PID" 2>/dev/null; then
            echo "Operators stopped during startup:"
            cat "$OPS_LOG"
            exit 1
        fi
        if grep -qE "^operator [0-9]+ stopped:" "$OPS_LOG"; then
            echo "One or more operators crashed during startup:"
            cat "$OPS_LOG"
            exit 1
        fi
        sleep 2
    done
    echo "All $operators operators are on duty."

    # Run citizen_load_tests.py, overriding incidents and BASE_URL in memory before imports run
    echo "==> Sending $incidents incidents ('$tier' time window)..."
    OUT_FILE=$(mktemp)
    "$PYTHON" -u - "$tier" "$incidents" "$BASE_URL" <<'EOF' | tee "$OUT_FILE"
import runpy, sys, config
getattr(config, sys.argv[1].upper())["incidents"] = int(sys.argv[2])
config.BASE_URL = sys.argv[3]
sys.argv = ["citizen_load_tests.py", sys.argv[1]]
runpy.run_path("citizen_load_tests.py", run_name="__main__")
EOF
    local succeeded failed_reqs
    succeeded=$(grep -oE 'Succeeded: [0-9]+' "$OUT_FILE" | grep -oE '[0-9]+' || true)
    failed_reqs=$(grep -oE 'Failed: [0-9]+' "$OUT_FILE" | grep -oE '[0-9]+' || true)
    rm -f "$OUT_FILE"
    OUT_FILE=""

    if [ "${succeeded:-0}" = "0" ]; then
        echo "Warning: 0 citizen requests succeeded."
    fi

    # Wait until every test incident is resolved, checking consistency while jobs are still active
    echo "==> Waiting until every incident is resolved (running live consistency checks)..."
    local left mid_failed=0
    while true; do
        left=$(sql_value "SELECT COUNT(*) FROM incident WHERE description LIKE '$TEST_DESCRIPTION_PATTERN' AND status <> 'RESOLVED';")
        [ "$left" = "0" ] && break
        if ! kill -0 "$OPS_PID" 2>/dev/null; then
            echo "Operators exited unexpectedly with $left incident(s) still unresolved:"
            cat "$OPS_LOG"
            exit 1
        fi
        echo "    not resolved yet: $left   ($(grep 'on duty' "$OPS_LOG" | tail -1 || true))"
        if ! run_consistency_checks 1; then
            mid_failed=1
        fi
        sleep 10
    done

    echo "==> All incidents resolved. Stopping operators..."
    stop_operators

    echo "==> Checking database..."
    local final_failed=0
    do_check "$succeeded" "$failed_reqs" || final_failed=1

    if [ "$mid_failed" -ne 0 ]; then
        echo "Warning: one or more consistency checks failed during the active run (see above)."
        return 1
    fi
    return "$final_failed"
}

case "${1:-}" in
    full)    do_full "${2:-}" "${3:-}" "${4:-}" ;;
    save)    do_save ;;
    restore) do_restore ;;
    check)   do_check "${2:-}" ;;
    run)     do_run "${2:-}" ;;
    *)       usage ;;
esac