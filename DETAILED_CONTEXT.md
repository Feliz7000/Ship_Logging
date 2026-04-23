# SENTINEL-X Detailed Coding Context

## 1) Project Snapshot

This repository implements a local-first patrol logging system called SENTINEL-X with:
- A React + TypeScript + Vite frontend in `client/`
- A FastAPI + SQLAlchemy backend in `server/`
- SQLite persistence via `server/sentinel.db`

Core outcome already implemented:
- Officer biometric identity flow (face-api.js)
- QR checkpoint scanning
- Task completion + backend sync
- Admin dashboard with log polling and supervisor edit workflow
- Forensic audit snapshot on every log edit

## 2) Current Architecture

### Frontend
- Framework: React 19, TypeScript, Vite
- Styling: Tailwind CSS with custom military/rugged theme
- Routing:
  - `/inspect` -> inspection workflow
  - `/admin` -> command dashboard
  - `/` redirects to `/inspect`

Key frontend files:
- `client/src/App.tsx`: Router + route definitions
- `client/src/pages/ScannerPage.tsx`: Main patrol inspection flow
- `client/src/pages/AdminDashboard.tsx`: Log monitoring + edit controls
- `client/src/services/FaceService.ts`: Singleton service wrapping face-api.js model loading and verification
- `client/src/components/RuggedLayout.tsx`: Shared shell layout, sidebar, header/footer
- `client/src/index.css`: Rugged component utility classes and visual effects
- `client/tailwind.config.js`: Custom `defence` and `neon` palette

### Backend
- Framework: FastAPI
- ORM: SQLAlchemy
- DB: SQLite (`sqlite:///./sentinel.db`)

Key backend files:
- `server/main.py`: FastAPI app, startup seed, API endpoints, CORS setup
- `server/models.py`: `Officer`, `LogEntry`, `AuditLog` schema definitions
- `server/database.py`: engine/session/base setup

## 3) Implemented User Flows

### A) Inspection Flow (`/inspect`)
Stage machine in `ScannerPage.tsx`:
1. `IDENTITY`
   - Loads face-api models from `/models`
   - Loads reference image `/officer_ref.png`
   - Opens webcam and continuously evaluates match
   - On success, hard-sets officer to `CDR R. SHARMA` (`OFF-8821`)
2. `CHECKPOINT`
   - Uses `react-qr-barcode-scanner` to read QR text
   - Stores scanned checkpoint ID
3. `TASK`
   - Displays anti-gaming prompt
   - Manual button `Capture Evidence`
4. `SUCCESS`
   - Shows compliance confirmation and mock hash
   - Sync status shown in telemetry cards

Backend sync behavior:
- POST to `http://localhost:8000/sync`
- Sends one entry with fields:
  - `officer_id`
  - `checkpoint_id`
  - `timestamp` (ISO)
  - `evidence_hash` (currently mock string)
  - `device_id` (`SID-001`)

### B) Admin Flow (`/admin`)
- Polls logs every 5 seconds from `GET /logs`
- Displays latest first (`response.data.reverse()`)
- Displays status badge:
  - `Verified` when `is_edited = false`
  - `Modified` when `is_edited = true`
- `Edit Entry` action:
  - prompts for corrected location
  - sends `PUT /logs/{log_id}` with `checkpoint_id`
  - refreshes table

## 4) API Contract (Current)

### `GET /`
Health-style metadata response.

### `POST /sync`
Request body:
- `{ entries: LogEntryCreate[] }`

Each entry requires:
- `officer_id: string`
- `checkpoint_id: string`
- `timestamp: datetime`
- `evidence_hash: string`
- `device_id: string`

Behavior:
- Inserts all entries into `log_entries`
- Returns success + synced count + server time

### `GET /logs`
- Returns all log rows (frontend reverses list client-side)

### `PUT /logs/{log_id}`
- Optional fields: `checkpoint_id`, `evidence_hash`
- Before modifying the row, backend writes an `AuditLog` record containing previous state
- Marks `is_edited = true`
- Sets `last_modified = datetime.utcnow()`

### `GET /officers`
- Returns officer registry

## 5) Database Model State

### `officers`
- `id` (PK)
- `name`
- `rank`
- `is_active`

### `log_entries`
- `id` (PK)
- `officer_id` (FK -> officers.id)
- `checkpoint_id`
- `timestamp`
- `evidence_hash`
- `device_id`
- `is_edited`
- `last_modified`

### `audit_logs`
- `id` (PK)
- `log_entry_id` (FK -> log_entries.id)
- `changed_at`
- `changed_by`
- `previous_state` (JSON blob)

Startup seed behavior in backend:
- On app startup, inserts officer `OFF-8821 / CDR R. SHARMA` if absent.

## 6) Supporting Assets / Scripts

- `client/public/models/*`: face-api model files already present
- `download_models.py`: downloads required face-api model files into `client/public/models`
- `qr_codes.html`: static helper page to generate and display sample checkpoint QRs
- `start_sentinel.ps1`: Windows boot script that prepares backend venv, installs deps, starts backend, then runs frontend

## 7) How To Run (Validated Against Code)

Backend:
1. `cd server`
2. `python -m venv venv`
3. `./venv/Scripts/Activate.ps1` (PowerShell)
4. `pip install fastapi uvicorn sqlalchemy pydantic`
5. `python main.py`

Frontend (new terminal):
1. `cd client`
2. `npm install`
3. `npm run dev`

Expected local endpoints:
- Frontend: Vite default (commonly `http://localhost:5173`)
- Backend: `http://localhost:8000`

## 8) Known Limitations / Technical Debt

1. Authentication is simulated:
- Officer identity in scanner is hardcoded to one officer after biometric pass.
- Admin edit action has no real supervisor auth/token flow.

2. Evidence is mocked:
- `evidence_hash` is a placeholder string from frontend, not generated from real image bytes.

3. CORS is permissive:
- Backend allows all origins/methods/headers (`*`), suitable for dev only.

4. Polling is basic:
- Admin uses fixed 5-second polling rather than websockets or server-sent events.

5. Filter box is UI-only:
- Search input exists in admin table header but currently has no filtering logic.

6. Error handling is minimal:
- Several frontend operations log to console without deeper recovery/retry UX.

7. Time source mismatch:
- Some timestamps are browser-generated; edits use server UTC. Could lead to display inconsistency.

## 9) Practical Next Steps For Another Coding Agent

If continuing development, suggested order:
1. Implement real auth/roles (officer vs supervisor) and protect edit endpoint.
2. Replace mock evidence hash with actual hash generation from captured media.
3. Add audit trail viewer endpoint/UI for `audit_logs`.
4. Implement admin search/filter and optional pagination on `/logs`.
5. Tighten CORS and move URLs/configs to environment variables.
6. Add test coverage:
   - Backend endpoint tests (sync/edit/audit behavior)
   - Frontend flow tests for stage transitions

## 10) Quick File Map

- Root docs/setup:
  - `README.md`
  - `start_sentinel.ps1`
  - `download_models.py`
  - `qr_codes.html`
- Frontend app:
  - `client/src/App.tsx`
  - `client/src/pages/ScannerPage.tsx`
  - `client/src/pages/AdminDashboard.tsx`
  - `client/src/services/FaceService.ts`
  - `client/src/components/RuggedLayout.tsx`
  - `client/src/index.css`
  - `client/tailwind.config.js`
- Backend app:
  - `server/main.py`
  - `server/models.py`
  - `server/database.py`
  - `server/sentinel.db`

## 11) Handoff Summary (One-Paragraph)

The current codebase already delivers an end-to-end local demo of biometric-assisted patrol logging: a scanner workflow verifies a face against a reference embedding, scans QR checkpoints, records completion, and syncs logs to a FastAPI backend; the admin dashboard polls logs and can edit entries, where each edit triggers forensic snapshotting into an audit table before mutation. The system is functional for demo and development use, with key production gaps mainly around authentication, true evidence hashing, stricter security controls, and deeper observability/testing.
