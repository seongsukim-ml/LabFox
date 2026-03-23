---
name: run-dev
description: Start the LabFox development server (frontend + backend). Use when the user wants to run, launch, or start the app locally. Handles dependency checks, port conflicts, and health verification.
---

# Run Dev

## Overview

Start the LabFox development environment with safety checks. Ensures dependencies are installed, ports are free, and the server is healthy after launch.

## When to Use

- User asks to "run", "start", "launch", or "실행" LabFox
- Before demonstrating a feature that requires a running server
- After pulling new changes that may have updated dependencies

---

## Procedure

### Step 1 — Check dependencies

Run `npm ls --depth=0 2>&1 | head -5` to verify `node_modules` exists and is up to date.

- If missing or outdated: run `npm install` first.
- If up to date: skip to Step 2.

### Step 2 — Check for port conflicts

Check if ports **5173** (Vite) or **8787** (Express) are already in use:

```bash
lsof -i :5173 -i :8787 -t 2>/dev/null
```

- If ports are in use: inform the user and ask whether to kill the existing processes.
- If ports are free: proceed to Step 3.

### Step 3 — Start the dev server

Run the full-stack dev command in the background:

```bash
npm run dev
```

This launches:
- **Frontend** (Vite): `http://localhost:5173`
- **Backend** (Express): `http://localhost:8787`

The Vite dev server proxies `/api/*` requests to the Express backend.

### Step 4 — Verify health

Wait a few seconds, then verify the backend is responding:

```bash
curl -s http://localhost:8787/api/health
```

- If healthy: report success with URLs.
- If not responding: check the terminal output for errors and report to the user.

### Step 5 — Report

Print a summary:

```
LabFox is running:
  Frontend : http://localhost:5173
  Backend  : http://localhost:8787
  Health   : OK
```

---

## Other Run Modes

| Command | What It Does |
|---------|-------------|
| `npm run dev` | Full stack (frontend + backend) |
| `npm run dev:client` | Frontend only (Vite, port 5173) |
| `npm run dev:server` | Backend only (Express, port 8787) |
| `npm run build && npm start` | Production mode (port 8787 only) |

## Stopping the Server

The dev server runs in the foreground. To stop it:
- Press `Ctrl+C` in the terminal where it's running.
- Or find and kill the processes: `lsof -i :5173 -i :8787 -t | xargs kill`

## Troubleshooting

| Problem | Solution |
|---------|----------|
| `EADDRINUSE` | Another process on port 5173/8787. Kill it or use a different port. |
| `MODULE_NOT_FOUND` | Run `npm install` to restore dependencies. |
| Health check fails | Check `server/index.js` for syntax errors. Run `npm run dev:server` alone to see errors. |
| Vite proxy errors | Ensure backend is running on 8787. Check `vite.config.ts` proxy settings. |
