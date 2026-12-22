---
name: Smart Emergency Dispatch Optimization System — Admin Web Design System
aesthetic_direction: Concept 1 — Apple Maps Floating Liquid Glass
penpot_file: Smart Emergency Dispatch Optimization System
penpot_file_id: 569269c4-3cd3-806d-8009-20a72e484182
penpot_pages:
  - 01 — Design System (047748de-c9ea-80c6-8009-20b53a4ea3e6)
  - 02 — Admin Web (Desktop 1440×900) (5ef684b6-f83f-80b9-8009-20a73cdb7d98)
  - Drafts — Main View Concepts (reference archive)
  - Mobile_pages (569269c4-3cd3-806d-8009-20a72e484183 — reserved for Citizen/Operator Mobile App)
default_mode: modes/light
supported_modes: [modes/light, modes/dark]
colors:
  light:
    bg.canvas: "#F2F2F7"
    bg.surface: "#FFFFFF"
    bg.elevated: "#EFEFF4"
    bg.segment: "#EFEFF4"
    bg.input: "#F7F7FA"
    bg.active: "#E8F2FF"
    border.default: "#E5E5EA"
    border.strong: "#D1D1D6"
    text.primary: "#1C1C1E"
    text.secondary: "#525257"
    text.muted: "#636368"
    text.inverse: "#FFFFFF"
    accent.text: "#0062CE"
    action.primary.bg: "#1C1C1E"
    action.primary.hover: "#525257"
    action.primary.fg: "#FFFFFF"
    action.secondary.bg: "#FFFFFF"
    action.secondary.fg: "#1C1C1E"
    route.active: "#0071EC"
    map.water: "#CFE4F5"
    map.land: "#F3F2EC"
    map.road: "#FFFFFF"
    map.arterial: "#F9E2A8"
    map.park: "#D6EED8"
    severity.5: { bg: "#FDECEC", fg: "#A81B1B", solid: "#C62828" }
    severity.4: { bg: "#FFF2E8", fg: "#9A3408", solid: "#B8420A" }
    severity.3: { bg: "#FEF6DC", fg: "#805300", solid: "#B45309" }
    severity.2: { bg: "#E8F2FF", fg: "#0058B8", solid: "#0071EC" }
    severity.1: { bg: "#EFEFF4", fg: "#525257", solid: "#636368" }
    status.pending: { bg: "#FDECEC", fg: "#A81B1B", solid: "#C62828" }
    status.assigned: { bg: "#E8F2FF", fg: "#0058B8", solid: "#0071EC" }
    status.arrived: { bg: "#E6F7F5", fg: "#115E59", solid: "#0F766E" }
    status.resolved: { bg: "#E8F7EE", fg: "#136B39", solid: "#1A8F4E" }
    unit.available: { bg: "#E8F7EE", fg: "#136B39", solid: "#1A8F4E" }
    unit.busy: { bg: "#E8F2FF", fg: "#0058B8", solid: "#0071EC" }
    unit.offduty: { bg: "#EFEFF4", fg: "#525257", solid: "#636368" }
    alert.error: { bg: "#FDECEC", fg: "#A81B1B", border: "#C62828" }
  dark:
    bg.canvas: "#111214"
    bg.surface: "#1C1C1E"
    bg.elevated: "#2C2C2E"
    bg.segment: "#252528"
    bg.input: "#161618"
    bg.active: "#1D2B3D"
    border.default: "#2C2C2E"
    border.strong: "#3A3A3C"
    text.primary: "#F5F5F7"
    text.secondary: "#AEAEB2"
    text.muted: "#98989F"
    text.inverse: "#111214"
    accent.text: "#75B8FF"
    action.primary.bg: "#F5F5F7"
    action.primary.hover: "#FFFFFF"
    action.primary.fg: "#111214"
    action.secondary.bg: "#2C2C2E"
    action.secondary.fg: "#F5F5F7"
    route.active: "#3F9EFF"
    map.water: "#13161B"
    map.land: "#1A1D22"
    map.road: "#272B33"
    map.arterial: "#3D3524"
    map.park: "#172B20"
    severity.5: { bg: "#3B1A1C", fg: "#FF8585", solid: "#D4312C" }
    severity.4: { bg: "#382014", fg: "#FF9F66", solid: "#C2410C" }
    severity.3: { bg: "#332912", fg: "#F5C451", solid: "#F0B429" }
    severity.2: { bg: "#1D2B3D", fg: "#75B8FF", solid: "#3F9EFF" }
    severity.1: { bg: "#252528", fg: "#AEAEB2", solid: "#98989F" }
    status.pending: { bg: "#3B1A1C", fg: "#FF8585", solid: "#D4312C" }
    status.assigned: { bg: "#1D2B3D", fg: "#75B8FF", solid: "#3F9EFF" }
    status.arrived: { bg: "#112D2B", fg: "#5EEAD4", solid: "#2DD4BF" }
    status.resolved: { bg: "#142E1F", fg: "#5CE091", solid: "#34D374" }
    unit.available: { bg: "#142E1F", fg: "#5CE091", solid: "#34D374" }
    unit.busy: { bg: "#1D2B3D", fg: "#75B8FF", solid: "#3F9EFF" }
    unit.offduty: { bg: "#252528", fg: "#AEAEB2", solid: "#98989F" }
    alert.error: { bg: "#3B1A1C", fg: "#FF8585", border: "#D4312C" }
typography:
  type.family.ui: "Plus Jakarta Sans"
  type.family.data: "IBM Plex Mono"
  type.size.micro: "11px"
  type.size.label: "12px"
  type.size.body: "13px"
  type.size.control: "14px"
  type.size.heading: "16px"
  type.size.kpi: "20px"
  type.size.display: "24px"
spacing_grid: 4px
spacing:
  space.xs: "4px"
  space.sm: "8px"
  space.md: "12px"
  space.lg: "16px"
  space.xl: "24px"
  space.2xl: "32px"
radius:
  radius.segmentItem: "9px"
  radius.segment: "12px"
  radius.control: "12px"
  radius.row: "14px"
  radius.card: "16px"
  radius.sheet: "22px"
  radius.pill: "9999px"
components:
  - Badge / Severity (S1–S3 borderless dot+label · S4–S5 soft wash)
  - Pill / Incident Status (Pending | Assigned | Arrived | Resolved)
  - Pill / Unit Status (Available | Busy | Off duty)
  - Indicator / Live WS (Live · 2.1s | Reconnecting · 4s)
  - Chip / Filter (All incidents | Severity 4–5)
  - Marker / Unit (Available | Busy | Off duty — white/obsidian-rimmed pins)
  - Marker / Incident (Standard | Active halo beacon)
  - Button (44px — Primary Default/Hover/Disabled | Secondary glass)
  - Input / Field (44px — Default | Focus ring | Soft-crimson Error)
  - Control / Segmented (Queue | SQL Stats | Units — 12px track, 9px active pill)
  - Island / Telemetry Pill (State: Live | Outage — 9999px floating glass)
  - Control / Theme Toggle (40px Light | Dark floating pill)
  - KPI / Metric (Borderless inline metric cell)
  - Row / Incident Feed Row (14px active soft-blue wash)
---

# DESIGN.md — Smart Emergency Dispatch Admin Web

## 1. Overview
This specification is grounded directly in the live Penpot file **Smart Emergency Dispatch Optimization System** (`569269c4-3cd3-806d-8009-20a72e484182`). It defines **Concept 1 — Apple Maps Floating Liquid Glass** for the standalone **Admin Desktop Web App (`1440×900`)** in both **Daylight Light Mode** *(default)* and **Neutral Obsidian Night Dark Mode**, with a live **`Light | Dark` Theme Toggle** on every screen.

- **Scope:** Desktop Admin Web (`1440×900`, Light + Dark). Admin Mobile web view was intentionally omitted; `Mobile_pages` remains reserved for the separate Citizen & Operator Mobile App.
- **Auth & Dispatch Boundaries:** Admin Web is strictly **Sign-In only** (`POST /api/auth/login`; `POST /api/auth/signup` rejects `ADMIN`). Dispatch assignment is strictly server-automatic inside MySQL transactions (`uq_active_operator`) — zero manual override or reassignment controls.

## 2. Token Architecture
Tokens live in `penpot.library.local.tokens` across four governed sets (`0` unresolved references):
- **`primitives`** *(active, 218 tokens)* — Apple HIG Daylight & Neutral Obsidian Night ramps, Apple Maps Alexandria cartography tokens, concentric radii (`9 / 12 / 14 / 16 / 22 / 9999`), 4px spacing scale, and font families (`Plus Jakarta Sans`, `IBM Plex Mono`).
- **`semantic`** *(active, 26 tokens)* — Mode-invariant spacing, concentric radius aliases (`radius.sheet`, `radius.card`, `radius.row`, `radius.segment`, `radius.segmentItem`, `radius.control`, `radius.pill`), strokes, and typography aliases.
- **`modes/light`** *(active default, 64 tokens)* — Apple Maps Daylight palette; **27/27 WCAG AA pairs pass (min 5.11:1)**.
- **`modes/dark`** *(inactive mirror, 64 tokens)* — Neutral Obsidian Night (`#111214` / `#1C1C1E` / `#2C2C2E`, zero navy cast); **27/27 WCAG AA pairs pass (min 4.86:1)**.

## 3. Elevation & Concentric Geometry
- **Two-Layer Liquid Glass Hierarchy:** Full-bleed Apple Maps Alexandria cartography sits as the content layer beneath floating functional glass panels (`22px` outer sheet, `9999px` top islands, `14px` zoom pill).
- **Single-Declaration Elevation:** Floating sheets and pills use soft ambient drop shadows (`0 10px 28px rgba(28,28,30,0.09)` in Light; `0 12px 32px rgba(0,0,0,0.48)` in Dark) with **no 1px border under drop shadows**.
- **Concentric Radii:** `22px` outer floating sheet → `16px` pinned TX inset card → `14px` active selection row & zoom pill → `12px` segmented track & form controls → `9px` active segmented pill → `9999px` floating telemetry island, admin pill, theme toggle, and map pins.

## 4. Typography
- **UI Copy & Headings:** `Plus Jakarta Sans` (400 / 500 / 600 / 700), sentence case everywhere, zero ALL-CAPS eyebrows.
- **Telemetry & Numerals:** `IBM Plex Mono` (400 / 500 / 600 / 700) with `tabular-nums` for response times, utilization %, effective priority (`severity + wait_min × 0.5`), GPS coordinates, and cluster counts.

## 5. Desktop Admin Screens (`02 — Admin Web (Desktop 1440×900)`)
All three screens are provided in both **Light Mode** (Row 1, `y = 0`) and **Dark Mode** (Row 2, `y = 1020`):
1. **Screen A — Admin Login (`1440×900`):** Full-bleed Alexandria map backdrop with peripheral live route, top-center zone status pill, top-right `Light | Dark` theme toggle pill, and one centered `22px` Liquid Glass sign-in sheet (`44px` email & password inputs, soft-crimson invalid-credentials alert, charcoal/inverted CTA, seeded-ADMIN-only footer — zero signup links).
2. **Screen B — Live Dispatch Command Map (`1440×900`):**
   - Zero docked top bar and zero docked sidebar.
   - Floating `22px` left Liquid Glass sheet (`368×860`): `Dispatch Command`, `Queue (19) | SQL Stats | Units (100)` segmented control, inline borderless 3-KPI strip (`Avg response 00:38`, `Incidents / hr 48`, `Utilization 64.2%`), quiet filter pills, 5 aging-priority rows with `14px` active wash (`INC-4091`, `PRI 7.50`), and `16px` pinned read-only MySQL TX footer (`uq_active_operator`).
   - Floating top-center telemetry pill (`Alexandria · Live | 62 Free · 34 Busy | Avg 00:38 · 64.2% util`), top-right `Light | Dark` theme toggle pill + `Admin | Sign out` pill, bottom-right `14px` zoom pill (`+ / - / 1:1`), and clean map showing both Phase 2 edge cases with only one active route callout (`INC-4091 · Sidi Gaber | SWAT-014 · 26s`).
3. **Screen C — Stress-Test Edge-Case State (`1440×900`):**
   - Soft-crimson floating outage pill (`Reconnecting · 4s · Last sync 14:22:08`), `Queue (1,428)` / `Units (500)`, `02:47` avg / `4,892/hr` / `99.8%` critical utilization (`1 free · 499 busy`), truncated 500-char `INC-99842` (`Pending`, `PRI 14.50`), and 5 circular density clusters (`+142`, `+118`, `+86`, `+64`, `+93`).

## 6. Do's & Don'ts for Frontend Implementation (`admin-web/`)
- **DO** wire the top-right `Light | Dark` toggle (`Control / Theme Toggle`) to swap CSS custom properties (`data-theme="light" | "dark"`) and switch the MapLibre/Leaflet base tile style simultaneously, persisting the user's choice in `localStorage`.
- **DO** render 500–1,000 moving units and stress-test clusters on Canvas/WebGL (MapLibre GL JS or Leaflet Canvas) to hold 60 FPS during 2–3s WebSocket broadcasts.
- **DO** keep floating sheets translucent (`backdrop-filter: blur(20px) saturate(180%)` with `rgba(255,255,255,0.90)` in Light and `rgba(28,28,30,0.90)` in Dark) over the live map canvas.
- **DON'T** combine 1px borders with drop shadows on floating surfaces, wrap KPIs in boxed cards, or add manual dispatch reassignment / admin signup controls.
