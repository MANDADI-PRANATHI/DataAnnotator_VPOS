# Running VIPOS locally (then moving to college server)

You can run everything on your machine now and **switch to the college server later by changing only `.env`** — no code changes.

---

## 1. Run locally (now)

1. **Copy the example env and set it for local:**

   ```bash
   cp .env.example .env
   ```

   Edit `.env` so it looks like this (root path, no auth):

   ```env
   PORT=3000
   BASE_PATH=/
   DATA_DIR=./data
   AUTH_USERNAME=
   AUTH_PASSWORD=
   NODE_ENV=development
   ```

2. **Install, build, and start:**

   ```bash
   npm install
   npm run build
   npm start
   ```

3. **Open in browser:**  
   **http://localhost:3000**  
   (Use this URL so API calls go to `/api` — do not use `http://localhost:3000/shri/vipos` when running locally.)

   Upload an image, add points, Save, and Load annotation to confirm everything works. The same built app will use the correct API base from the URL, so one build works for both local (root) and college server (`/shri/vipos`).

---

## 2. Switch to college server (later)

When you have server access, you only change **configuration**, not code.

**File to change: `.env`** (on the server, or in your deployment):

| Setting       | Local (now)   | College server                    |
|---------------|---------------|------------------------------------|
| `PORT`        | `3000`        | e.g. `3000` (or whatever you use) |
| `BASE_PATH`   | `/`           | `shri/vipos`                       |
| `DATA_DIR`    | `./data`      | e.g. `/var/vipos-data` (absolute)  |
| `AUTH_USERNAME` | *(empty)*   | your server username               |
| `AUTH_PASSWORD` | *(empty)*   | your server password               |
| `NODE_ENV`    | `development` | `production`                      |

Example for college server:

```env
PORT=3000
BASE_PATH=shri/vipos
DATA_DIR=/var/vipos-data
AUTH_USERNAME=your_username
AUTH_PASSWORD=your_secure_password
NODE_ENV=production
```

Then on the server:

1. Set this `.env` in the project.
2. Run `npm run build` (so the frontend is built with base path `shri/vipos`).
3. Start the app (e.g. `npm start` or PM2).
4. Configure Nginx (or similar) so `https://services.iittp.ac.in/shri/vipos` proxies to this app.

**No edits are needed in** `server/`, `src/`, or `vite.config.js` — only `.env` (and server/Nginx setup) change.

---

## Summary

| Goal              | What to do |
|-------------------|------------|
| **Use it locally now** | `.env`: `BASE_PATH=/`, leave auth empty, then `npm run build` and `npm start`. Open http://localhost:3000. |
| **Deploy on college server** | On server: `.env` with `BASE_PATH=shri/vipos`, auth, and `DATA_DIR`; run `npm run build` and start app; point Nginx at the app. See **DEPLOYMENT.md**. |

All behavior (upload, pen/eraser, save, load, overwrite) is the same locally and on the server.
