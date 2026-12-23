# Admin Web — Smart Emergency Dispatch Optimization System

Standalone Desktop React + TypeScript + MapLibre GL JS command interface implementing **Concept 1 — Apple Maps Floating Liquid Glass** (`docs/DESIGN.md`).

## Quick Start

```bash
cd admin-web
npm install
npm run dev
```

Open `http://localhost:5173`.

- **Seeded Dev Login (mock mode):** `admin@alexandria.gov.eg` / `Admin123!` (entering `wrong` demonstrates the invalid-credentials error state).
- **Light / Dark Toggle:** Top-right `Light | Dark` pill switches UI tokens and the MapLibre Alexandria vector map style simultaneously.
- **Demo / Stress-Test Controls:** Open the **`SQL Stats`** tab in the left sheet (or append `?mode=stress&ws=offline` to the URL) to inspect Baseline (`100` units, `19` active) vs. Stress (`500` units, `1,428` active, `99.8%` utilization, 500-char report truncation, WebGL map clusters, and WebSocket disconnect banner).

## Connecting to Spring Boot Backend

Once `/api/admin/stats`, `/api/admin/incidents`, `/api/admin/operators`, and `/ws/admin` are implemented in `demo/`:

1. Update `.env`:
   ```env
   VITE_API_BASE_URL=http://localhost:8080
   VITE_WS_URL=ws://localhost:8080/ws/admin
   VITE_DATA_MODE=live
   ```
2. Restart `npm run dev`.

## Shared Map Config for Mobile App

`src/config/mapConfig.json` contains the exact Alexandria `2 km × 2 km` center, bounds, free OpenFreeMap / CARTO style URLs, and Light/Dark Concept 1 cartography colors so the Citizen/Operator mobile app can render the identical map.
