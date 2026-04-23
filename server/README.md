# 🧠 SENTINEL-X | Intelligence Core (Backend)

This is the FastAPI-powered intelligence hub for the SENTINEL-X system. It handles data ingestion, persistence, and forensic auditing.

## 📡 API Architecture

The core uses **FastAPI** for high-performance async processing and **SQLAlchemy** for ORM-based persistence to a SQLite store.

### Key Endpoints

- `GET /`: System heartbeat and vessel identification.
- `POST /sync`: Batch ingestion of patrol logs.
- `GET /logs`: Retrieval of operational logs for the Command Center.
- `PUT /logs/{id}`: Supervisor override with automatic Forensic Snapshotting.
- `GET /officers`: Authorized personnel registry.

### v2 Route Groups (Phase-1 Scaffold)

- `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`
- `GET|POST|PUT|DELETE /compartments...` (+ checklist sub-routes)
- `POST|GET|DELETE /nfc-tags...` (+ `POST /nfc-tags/resolve`)
- `GET|POST|DELETE /assignments...` (+ `GET /assignments/my`)
- `GET|POST /cameras`, `GET /tracking/events`, `POST /tracking/events/ingest`

Router modules are located in `server/routers/` and mounted from `server/main.py`.

### Phase-2 Auth (JWT + Roles)

Role-based JWT auth is enabled for v2 routes.

- Access token: short-lived bearer JWT
- Refresh token: persisted in `refresh_tokens` table and revocable on logout
- Role accounts: stored in `auth_accounts`

Seeded development credentials (PIN login):
- Officer: `OFF-8821` / `8821`
- Supervisor: `SUP-1001` / `1001`
- Admin: `ADM-0001` / `0001`

Important environment variables:
- `JWT_SECRET`
- `JWT_ALGORITHM` (default `HS256`)
- `ACCESS_TOKEN_EXPIRE_MINUTES` (default `15`)
- `REFRESH_TOKEN_EXPIRE_DAYS` (default `7`)
- `TRACKING_INGEST_API_KEY` (required for `/tracking/events/ingest`)

## 🏛️ Database Schema

The system utilizes three primary relational models:
1. **Officer:** Registered personnel (ID, Name, Rank, Status).
2. **LogEntry:** Operational patrol records (Timestamp, Location, Evidence Hash, Device ID).
3. **AuditLog:** High-integrity forensic trail storing the *previous state* of any modified `LogEntry`.

## 🛠️ Setup & Execution

### Containerized Runtime

The backend image is defined in `server/Dockerfile` and is designed to run under the root `docker-compose.yml` stack with PostgreSQL, Redis, and MinIO.

Database configuration is now environment-driven via `DATABASE_URL`.

- Default local fallback: `sqlite:///./sentinel.db`
- Compose runtime: `postgresql+psycopg2://...`

### **Environment**
Ensure Python 3.8+ is installed.

```powershell
# Create Virtual Environment
python -m venv venv

# Activate Virtual Environment (PowerShell)
.\venv\Scripts\Activate.ps1

# Activate Virtual Environment (CMD)
venv\Scripts\activate.bat

# Install Dependencies
pip install fastapi uvicorn sqlalchemy pydantic
```

### **Running the Hub**
```bash
python main.py
```
The server will be reachable at `http://localhost:8000`.

## 🔒 Forensic Logic
The backend enforces a "Snapshot-First" policy. Any `PUT` request to a log entry triggers a function that captures the current state into the `audit_logs` table before the update is applied. This ensures that the original evidence is never truly overwritten.

---

*“Data integrity is the wall that holds our security together.”*
