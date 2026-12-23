#!/usr/bin/env bash
# One script for the DB snapshot and the citizen load test.
#
# Usage:
#   ./loadtest.sh run smoke|baseline|stress|spike   # restore clean DB, run the tier, then check the DB
#   ./loadtest.sh check                             # only count the test incidents in the DB
#   ./loadtest.sh restore                           # only restore the clean DB
#   ./loadtest.sh save                              # snapshot the CURRENT DB state (do this only when clean)

set -euo pipefail

CONTAINER="dispatch-db"
DB_NAME="dispatch"
SNAPSHOT="clean_snapshot.sql"
TEST_SCRIPT="citizen_load_tests.py"
PYTHON="${PYTHON:-python3}"            # e.g. PYTHON=.venv/bin/python ./loadtest.sh run smoke
BASE_URL="${BASE_URL:-http://localhost:8080}"
TEST_DESCRIPTION_PATTERN="incident #%" # what citizen_load_tests.py puts in the description

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# Read MYSQL_ROOT_PASSWORD from the repo root .env
if [ -f ../.env ]; then
    set -a
    source ../.env
    set +a
fi
: "${MYSQL_ROOT_PASSWORD:?MYSQL_ROOT_PASSWORD is not set (add it to ../.env or export it)}"

usage() {
    echo "Usage: $0 run [smoke|baseline|stress|spike] | check | restore | save"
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

# Count test incidents in the DB; if an expected number is given, compare it
do_check() {
    local expected="${1:-}"
    check_container
    local count
    count=$(sql_value "SELECT COUNT(*) FROM incident WHERE description LIKE '$TEST_DESCRIPTION_PATTERN';")
    echo "Test incidents in DB: $count"
    if [ -n "$expected" ]; then
        if [ "$count" = "$expected" ]; then
            echo "Count check: PASS (DB $count == Succeeded $expected)"
        else
            echo "Count check: FAIL (DB $count != Succeeded $expected)"
        fi
    fi
}

do_run() {
    local tier="${1:-}"
    case "$tier" in
        smoke|baseline|stress|spike) ;;
        *) usage ;;
    esac

    # The server must be reachable (any HTTP answer counts)
    if ! curl -s -o /dev/null --max-time 5 "$BASE_URL/"; then
        echo "Server is not answering at $BASE_URL. Start the Spring app first."
        exit 1
    fi

    echo "==> Restoring clean database..."
    do_restore

    echo "==> Running '$tier' tier..."
    local out
    out=$(mktemp)
    "$PYTHON" "$TEST_SCRIPT" "$tier" | tee "$out"

    # Pull the "Succeeded: N" number out of the Python output
    local succeeded
    succeeded=$(grep -oE 'Succeeded: [0-9]+' "$out" | grep -oE '[0-9]+' || true)
    rm -f "$out"

    echo "==> Checking database..."
    do_check "$succeeded"
}

# ---------------------------------------------------------------- full run
# runs everything in one command: clean db, operators, citizens, then waits until every incident is resolved
#   ./loadtest.sh full baseline            # numbers from config.py
#   ./loadtest.sh full baseline 50 200     # 50 operators and 200 incidents, in the baseline time window

OPS_PID=""
OPS_LOG=""

# stop the operators like ctrl+c, then show their totals and timing table
stop_operators() {
    if [ -n "$OPS_PID" ] && kill -0 "$OPS_PID" 2>/dev/null; then
        kill -INT "$OPS_PID"
        wait "$OPS_PID" || true
    fi
    OPS_PID=""
    if [ -n "$OPS_LOG" ]; then
        grep -A 100 "^stopped" "$OPS_LOG" || true
        rm -f "$OPS_LOG"
        OPS_LOG=""
    fi
}

do_full() {
    local tier="${1:-}"
    case "$tier" in
        smoke|baseline|stress|spike) ;;
        *) echo "Usage: $0 full smoke|baseline|stress|spike [operators] [incidents]"; exit 1 ;;
    esac

    # the numbers you gave, or the ones in config.py
    local operators incidents
    operators="${2:-$("$PYTHON" -c "import config; print(config.${tier^^}['simulated_operators'])")}"
    incidents="${3:-$("$PYTHON" -c "import config; print(config.${tier^^}['incidents'])")}"

    if ! curl -s -o /dev/null --max-time 5 "$BASE_URL/"; then
        echo "Server is not answering at $BASE_URL. Start the Spring app first."
        exit 1
    fi

    echo "==> Restoring clean database..."
    do_restore

    # start the operators in the background and keep what they print in a file
    echo "==> Starting $operators operators..."
    OPS_LOG=$(mktemp)
    set -m   # so the operators still get ctrl+c while running in the background
    (cd operators && exec "$PYTHON" -u operator_sim.py --start 1 --end "$operators" --server "$BASE_URL") > "$OPS_LOG" 2>&1 &
    OPS_PID=$!
    set +m
    trap stop_operators EXIT

    # wait until every operator is on duty
    until grep -q "on duty: $operators/$operators" "$OPS_LOG"; do
        if ! kill -0 "$OPS_PID" 2>/dev/null; then
            echo "Operators stopped:"; cat "$OPS_LOG"; exit 1
        fi
        sleep 2
    done
    echo "All $operators operators are on duty."

    # run the citizen script as it is, only the number of incidents is changed in memory
    echo "==> Sending $incidents incidents ('$tier' time window)..."
    local out
    out=$(mktemp)
    "$PYTHON" -u - "$tier" "$incidents" <<'EOF' | tee "$out"
import runpy, sys, config
getattr(config, sys.argv[1].upper())["incidents"] = int(sys.argv[2])
sys.argv = ["citizen_load_tests.py", sys.argv[1]]
runpy.run_path("citizen_load_tests.py", run_name="__main__")
EOF
    local succeeded
    succeeded=$(grep -oE 'Succeeded: [0-9]+' "$out" | grep -oE '[0-9]+' || true)
    rm -f "$out"

    # wait until no test incident is left unresolved
    echo "==> Waiting until every incident is resolved..."
    local left
    while true; do
        left=$(sql_value "SELECT COUNT(*) FROM incident WHERE description LIKE '$TEST_DESCRIPTION_PATTERN' AND status <> 'RESOLVED';")
        [ "$left" = "0" ] && break
        echo "    not resolved yet: $left   ($(grep 'on duty' "$OPS_LOG" | tail -1 || true))"
        sleep 10
    done

    echo "==> All incidents resolved. Stopping operators..."
    stop_operators

    echo "==> Checking database..."
    do_check "$succeeded"
}

case "${1:-}" in
    full)    do_full "${2:-}" "${3:-}" "${4:-}" ;;
    save)    do_save ;;
    restore) do_restore ;;
    check)   do_check ;;
    run)     do_run "${2:-}" ;;
    *)       usage ;;
esac