# Smart Emergency Dispatch Optimization System

<video src="docs/demo.mp4" poster="docs/images/dashboard.jpg" controls width="100%"></video>

**[▶ Watch the full demo](docs/demo.mp4)** (2:36, no sound)

Citizens report emergencies, and the system sends the nearest free operator within milliseconds. Admins watch it all on a live map of Alexandria, Egypt.

The dispatch decision is made inside MySQL, in one transaction, so an operator never gets two incidents at the same time, even when many arrive at once.

![The admin dashboard: incident queue on the left, operators and incidents on the live map](docs/images/dashboard.jpg)

**Contents:** [How it works](#how-it-works) · [Edge cases](#edge-cases) · [Architecture](#architecture) · [Load test results](#load-test-results) · [Design decisions](#design-decisions) · [Run it](#run-it) · [Simulate a busy city](#simulate-a-busy-city) · [API](#api) · [Project structure](#project-structure)

## What it does

| Who | App | What they can do |
|---|---|---|
| **Citizen** | Mobile | Report an emergency with a location and a severity from 1 to 5, then follow its status live |
| **Operator** | Mobile | Go on duty, receive incidents, follow the route, mark them arrived and resolved |
| **Admin** | Web | Watch every operator and incident on the map, the priority queue, and statistics |

## How it works

An incident goes through four states: `PENDING` → `ASSIGNED` → `ARRIVED` → `RESOLVED`.

**1. Pick the most urgent incident.** Waiting raises the priority, so a minor incident is never forgotten:

```
priority = severity + 0.5 × minutes waiting
```

A severity 1 incident that has waited 8 minutes is as urgent as a new severity 5. The rate is stored in the `dispatch_config` table, so it can be changed without redeploying the backend.

**2. Pick the nearest free operator.** MySQL measures the straight-line distance to every free operator with `ST_Distance_Sphere`. The street route on the map is drawn afterwards and doesn't affect the choice.

![Distances from a new incident to the free operators around it](docs/images/nearest-operator.jpg)

**3. Assign both together.** The incident becomes `ASSIGNED` and the operator becomes `BUSY` in the same transaction. The backend then notifies the operator, the citizen, and the admins over WebSocket.

Dispatch runs when an incident is reported, when an operator goes on duty, and when an incident is resolved. A sweep every 10 seconds catches anything that was missed.

### Why an operator is never booked twice

- **Row locks:** `assign_next_incident()` locks one incident and one operator with `FOR UPDATE SKIP LOCKED`. Parallel calls skip locked rows instead of waiting for them.
- **A unique key:** `uq_active_operator` allows each operator only one active incident. Even a bug in the code couldn't save a second one.

The code is in [03-procedure.sql](db/init/03-procedure.sql) and [01-schema.sql](db/init/01-schema.sql).

## Edge cases

**One incident, two operators at exactly the same distance.** The operator with the smaller ID gets it. The other stays free.

![An incident exactly halfway between two free operators](docs/images/edge-case-tie.jpg)

**Two incidents at the same moment, one free operator.** One incident is assigned and the other waits in the queue. When the operator resolves the first, the second is assigned automatically.

![One incident is assigned while the other waits in the queue](docs/images/edge-case-queue.jpg)

## Architecture

```mermaid
flowchart LR
    M["Mobile app<br/>citizens and operators"] <-->|REST + WebSocket| B
    W["Admin web<br/>live map"] <-->|REST + WebSocket| B
    S["Load test scripts<br/>simulated users"] <-->|REST + WebSocket| B
    B["Spring Boot backend"] <-->|JDBC| D[("MySQL<br/>procedures, triggers, views")]
```

| Part | Built with |
|---|---|
| Database | MySQL 8.4: stored procedures, triggers, views |
| Backend | Java, Spring Boot 4, JWT login, WebSocket |
| Admin web | React 19, TypeScript, Vite, MapLibre GL |
| Mobile | React Native, Expo 58 |
| Load tests | Python, asyncio, OpenStreetMap street data |

The statistics in the admin panel come from SQL views, and a trigger records each operator's free and busy time.

<details>
<summary>Database diagram</summary>

![Entity relationship diagram](docs/erd.png)

</details>

## Load test results

Simulated operators drove on real Alexandria streets and sent their location every 2–3 seconds while citizens reported incidents. The server and the load generator ran on two separate machines connected by cable.

| | Baseline | Stress | Spike |
|---|---:|---:|---:|
| Operators | 100 | 500 | 1,000 |
| Incidents | 1,000 in 5 min | 5,000 in 5 min | 1,000 in 30 s |
| Failed requests | 0 | 0 | 0 |
| Operators booked twice | 0 | 0 | 0 |
| Incidents resolved | 1,000 | 5,000 | 1,000 |
| Reporting an incident, average | 24.9 ms | 20.9 ms | 20.6 ms |
| Reporting an incident, 95% faster than | 39.8 ms | 32.9 ms | 33.4 ms |
| Time until everything was resolved | 324 s | 630 s | 95 s |

The stress test sends more incidents than 500 operators can handle at once, so some have to wait. The priority rule kept the urgent ones moving:

| Severity | 5 | 4 | 3 | 2 | 1 |
|---|---:|---:|---:|---:|---:|
| Average wait for an operator | 0.3 s | 0.8 s | 65.3 s | 188.6 s | 257.1 s |

## Design decisions

- **Look first, then lock one row.** The first version sorted and locked in a single query, which locked every pending incident. With 100 parallel calls, 70 wrongly found nothing and 27 hit deadlocks. Now the procedure reads the best candidate without a lock, then locks only that row. Both problems disappeared.
- **An index on incident status.** With about 20,000 incidents and 60 pending, finding the next one went from reading 20,180 rows in 12.5 ms to 60 rows in 0.35 ms.
- **Dispatch runs in the background.** Citizens get their answer right away instead of waiting for an operator to be found.
- **Statistics are SQL views.** Each formula is written once, and no extra work is added when an incident is assigned.
- **Resolve and go off duty in one step.** Otherwise an operator ending a shift could get a new incident before going off duty.

## Run it

You need Docker, Java 23 or newer, and Node.js. The commands are for Linux and macOS.

### 1. Database

Create a file named `.env` in the project root:

```env
MYSQL_ROOT_PASSWORD=choose-a-password
MYSQL_DATABASE=dispatch
```

Then start MySQL on port 3308. The first start creates the tables, procedures, triggers, and views.

```bash
docker compose up -d
```

### 2. Backend

Create `demo/.env`:

```env
DB_USER=root
DB_PASSWORD=the-same-password
JWT_SECRET=a-random-text-of-at-least-32-characters
```

`openssl rand -hex 32` prints a good value for `JWT_SECRET`. Then start the backend:

```bash
cd demo
./mvnw spring-boot:run
```

It runs on `http://localhost:8080`.

### 3. An admin account

For safety, nobody can sign up as an admin. Create a normal account, then change its role in the database:

```bash
curl -X POST http://localhost:8080/api/auth/signup \
  -H "Content-Type: application/json" \
  -d '{"name":"My Admin","email":"admin@example.com","password":"choose-a-password","role":"CITIZEN"}'

docker exec -it dispatch-db mysql -u root -p dispatch \
  -e "UPDATE users SET role='ADMIN' WHERE email='admin@example.com';"
```

The second command asks for your MySQL password.

### 4. Admin web

```bash
cd admin-web
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173` and log in with the admin account.

> [!IMPORTANT]
> Don't skip copying `.env`. Without it, the web app shows built-in sample data instead of your backend.

### 5. Mobile app

See [mobile/README.md](mobile/README.md). It can also run on its own with sample data, without the backend.

## Simulate a busy city

With the backend running, install the Python packages:

```bash
cd loadTests
python3 -m venv .venv
source .venv/bin/activate
pip install -r operators/requirements.txt
```

Put 40 operators on the map. They keep driving until you press Ctrl+C:

```bash
cd operators
python operator_sim.py --start 1 --end 40
```

In a second terminal, report 50 incidents in one minute:

```bash
cd loadTests
source .venv/bin/activate
python citizen_load_tests.py smoke
```

Watch the admin map while it runs. The other sizes are `baseline`, `stress`, and `spike`, set in [config.py](loadTests/config.py).

### Full load test

`loadtest.sh` runs the operators and the citizens together, then checks the database for mistakes such as an operator with two active incidents. It needs Bash 4 or newer; macOS comes with an older version.

```bash
cd loadTests
source .venv/bin/activate
./loadtest.sh save          # once, while the database is clean
./loadtest.sh full stress
```

> [!WARNING]
> `full` first restores the database to the saved copy, so anything added since `save` is lost.

## API

When the backend is running, the interactive API docs are at `http://localhost:8080/swagger-ui.html`.

| Method | Path | Who | What it does |
|---|---|---|---|
| POST | `/api/auth/signup` | Everyone | Create a citizen or operator account |
| POST | `/api/auth/login` | Everyone | Log in and get a token |
| POST | `/api/incidents` | Citizen | Report an incident |
| GET | `/api/incidents/mine` | Citizen | List my reports |
| GET | `/api/operators/me` | Operator | My status and location |
| PUT | `/api/operators/me/duty` | Operator | Go on or off duty |
| PUT | `/api/operators/me/location` | Operator | Update my location |
| GET | `/api/operators/me/assignment` | Operator | My current incident |
| POST | `/api/incidents/{id}/arrive` | Operator | Mark as arrived |
| POST | `/api/incidents/{id}/resolve` | Operator | Mark as resolved |
| GET | `/api/admin/live` | Admin | On-duty operators and open incidents |
| GET | `/api/admin/stats` | Admin | Statistics |

Live updates come through the WebSocket at `/ws?token=<token>`.

## Project structure

```
db/          MySQL schema, procedures, triggers, and views
demo/        Spring Boot backend
admin-web/   Admin dashboard
mobile/      Citizen and operator app
loadTests/   Simulated operators and citizens, edge cases
docs/        Database diagram, UI design, API definition, demo
Simplex/     A separate SQL exercise from the same course
```

## More details

For more details, read the [project report](https://drive.google.com/file/d/1kPkE740vLPs6srIpaTGkVP8B2Wn6m2in/view). For more design decisions and the reasons behind them, read the [decision log](https://drive.google.com/file/d/1K2e6h1xuZoUsWm7KOOivUZ6X8yap0HhI/view).
