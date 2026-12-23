# Admin Web — Smart Emergency Dispatch Optimization System

Standalone Desktop React + TypeScript + MapLibre GL JS command interface implementing **Concept 1 — Apple Maps Floating Liquid Glass** (`docs/DESIGN.md`).

## Quick Start

```bash
cd admin-web
npm install
npm run dev
```

Open `http://localhost:5173`.

- **Seeded Admin Login:** `sara.admin@crovia.test` (in `mock` mode any password except `wrong` signs in; enter `wrong` to test the inline error state).
- **Light / Dark Toggle:** Top-right `Light | Dark` pill switches UI tokens and the MapLibre Alexandria vector map style simultaneously.
- **Demo / Stress-Test Controls:** Open the **`SQL Stats`** tab in the left sheet (or append `?mode=stress&ws=offline` to the URL) to inspect Baseline (`100` units, `19` active) vs. Stress (`500` units, `1,428` active, `99.8%` utilization, 500-char report truncation, WebGL map clusters, and WebSocket disconnect banner).

## Connecting to Spring Boot Backend

1. Update `.env`:
   ```env
   VITE_API_BASE_URL=http://localhost:8080
   VITE_WS_URL=ws://localhost:8080/ws
   VITE_DATA_MODE=live
   ```
2. Restart `npm run dev`.
   - Authenticates via `POST /api/auth/login` (`role === "ADMIN"`), polls SQL views via `GET /api/admin/stats?hours=24`, and streams incremental `incident_created`, `incident_updated`, and `unit_location` frames over `/ws` (with 20s heartbeat pings).
   - Automatically hydrates initial incidents/operators if `GET /api/admin/incidents` and `GET /api/admin/operators` are added on the backend, and degrades gracefully (`404`-safe) while only `/api/admin/stats` + `/ws` exist.

## Shared Map Config for Mobile App

`src/config/mapConfig.json` contains the exact Alexandria `2 km × 2 km` center, bounds, free OpenFreeMap / CARTO style URLs, and Light/Dark Concept 1 cartography colors so the Citizen/Operator mobile app can render the identical map.
