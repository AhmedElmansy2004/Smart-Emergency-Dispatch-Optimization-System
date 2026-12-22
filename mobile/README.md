# Mobile app

The Expo (React Native) app for citizens and operators. Citizens report emergencies and follow them;
operators go on duty, get assigned incidents, drive to them and resolve them. Admins use `admin-web/`,
not this app.

## Quick start without a backend

The app has a built-in mock API, so you can click through every screen with only Node.js and a phone.

1. Install [Node.js](https://nodejs.org) and, on your phone, **Expo Go** (App Store / Play Store).
2. Copy `mobile/.env.example` to `mobile/.env` and set `EXPO_PUBLIC_USE_MOCK=true`.
3. Run:

   ```powershell
   cd mobile
   npm install
   npx expo start -c
   ```

4. Scan the QR code with the phone (iPhone: Camera app; Android: Expo Go).

## Running against the real backend

### 1. What you need

- Docker Desktop (running)
- Java 25 and IntelliJ (or Maven) for the Spring Boot backend in `demo/`
- Node.js
- Expo Go on the phone

### 2. Database and backend

1. Copy `demo/.env.example` to `demo/.env` and fill it in.
2. From the repo root, start MySQL (port 3308):

   ```powershell
   docker compose up -d
   ```

3. Start `DispatchApplication` in `demo/` (port 8080). The first time, Windows asks whether Java may use
   the network: allow it, **including Public networks**, or the phone can't reach it.

### 3. OSRM routing server (optional)

OSRM draws the operator's route along real roads. Without it the app still works and draws a dashed
straight line instead. Setup is one-time, takes 10–20 minutes, and needs about 4–6 GB of free RAM for the
extract step.

```powershell
mkdir C:\osrm; cd C:\osrm
curl.exe -LO https://download.geofabrik.de/africa/egypt-latest.osm.pbf
docker run -t -v C:\osrm:/data ghcr.io/project-osrm/osrm-backend osrm-extract -p /opt/car.lua /data/egypt-latest.osm.pbf
docker run -t -v C:\osrm:/data ghcr.io/project-osrm/osrm-backend osrm-partition /data/egypt-latest.osrm
docker run -t -v C:\osrm:/data ghcr.io/project-osrm/osrm-backend osrm-customize /data/egypt-latest.osrm
docker run -d --name osrm --restart unless-stopped -p 5000:5000 -v C:\osrm:/data ghcr.io/project-osrm/osrm-backend osrm-routed --algorithm mld /data/egypt-latest.osrm
```

After that, the `osrm` container starts on its own with Docker Desktop. Check it with
<http://localhost:5000/route/v1/driving/29.9187,31.2001;29.9550,31.2156>: it should return JSON with
`"code":"Ok"`.

### 4. The app

1. Find your laptop's IP: run `ipconfig` and take the **IPv4 Address** under your Wi-Fi adapter.
2. Copy `mobile/.env.example` to `mobile/.env` and replace `192.168.1.X` with that IP in all three URLs.
   Keep `EXPO_PUBLIC_USE_MOCK=false`.
3. Put the phone on the **same Wi-Fi** as the laptop (or connect the laptop to the phone's hotspot).
4. Run:

   ```powershell
   cd mobile
   npm install
   npx expo start -c
   ```

5. Scan the QR code. Sign up as a **Citizen** on one phone and as an **Operator** on another to try the
   whole flow.

## Troubleshooting

- **"Couldn't reach server"**: the IP in `mobile/.env` is wrong (it changes when you switch networks), the
  backend isn't running, or the firewall blocks Java. Fix it, then restart with `npx expo start -c`: the
  `-c` matters, because `.env` values are baked into the bundle.
- **"You're signed in to Expo CLI as … but not signed in to Expo Go"**: run `npx expo logout`, or sign in
  to Expo Go with the same account.
- **Routes are dashed straight lines**: OSRM isn't running or port 5000 is blocked.
- **University or café Wi-Fi**: these often block devices from reaching each other. Use a phone hotspot.

## Checks before committing

```powershell
npx tsc --noEmit
npx expo lint
```

## More

- `FUTURE_CHANGES.md`: backend changes the app is waiting on.
