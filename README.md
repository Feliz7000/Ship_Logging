# 🛡️ SENTINEL-X | Operational Security Log System

### **Strategic Oversight & Forensic Audit Trail for INS VIKRANT**

SENTINEL-X is a robust, industrial-grade logging and monitoring platform designed for high-stakes maritime environments. It ensures complete operational transparency through tamper-evident patrol logging, biometric-linked officer registries, and forensic snapshotting for every data modification.

---

## 🚀 System Architecture

The SENTINEL-X ecosystem is built on a decoupled, high-performance architecture designed for reliability under pressure.

- **Frontend Hub (`/client`):** A React + TypeScript + Vite application featuring a "Rugged UI" design system. It provides commanders with real-time analytics, live-streaming patrol updates, and secure entry management.
- **Intelligence Core (`/server`):** A FastAPI-driven backend utilizing SQLAlchemy for persistence. It implements strict validation logic and a forensic audit system that captures the "previous state" of any modified record.
- **Persistence Layer:** A SQLite-backed data store (`sentinel.db`) ensuring zero-footprint deployment with maximum durability.

### v2 Shift Status (April 2026)

This repository has been shifted to a phase-1 SENTINEL-X v2 architecture scaffold based on `_MConverter.eu_SENTINEL-X-v2-Architecture.md`.

- Existing v1 flows remain operational (`/inspect`, `/sync`, `/logs`, `/officers`).
- Backend now includes modular v2 route groups in `server/routers/`.
- New v2 data domains are scaffolded as SQLAlchemy tables: compartments, checklist items, nfc tags, patrol assignments, cctv cameras, and cctv tracking events.
- Frontend admin route map is aligned to v2 sections:
   - `/admin/overview`
   - `/admin/patrol`
   - `/admin/compartments`
   - `/admin/cctv`
   - `/admin/officers`
   - `/admin/logs`
   - `/admin/audit`

Phase-1 is intentionally non-breaking and provides the API/UI skeleton required for full feature implementation in phase-2.

---

## 🔥 Key features

### 1. **Encrypted Operational Logs**
Every patrol entry is tagged with a hardware Device ID and an **Evidence Hash** (`SHA-256`). This ensures that the data collected at the source remains authentic throughout its lifecycle.

### 2. **Forensic Audit Trail**
Integrity is non-negotiable. When a supervisor modifies a log entry (e.g., correcting a location ID), the system automatically:
- Creates a **Forensic Snapshot** of the original record.
- Links the snapshot to the supervisor's ID.
- Marks the entry as `[MODIFIED]` in the Command Center for visual transparency.

### 3. **Live Operational Dashboard**
Real-time monitoring of vessel compartments (Engine Rooms, Ammo Stores, Bridge Control) with:
- **Compliance Tracking:** Visual progress bars for patrol completion.
- **Personnel Awareness:** Tracking of active officers and their last reported locations.
- **System Integrity:** Heartbeat monitoring for backend connectivity.

### 4. **Rugged UI Design System**
A custom-built aesthetic focused on high-contrast readability, neon-cyan accents for critical data, and "defence-grade" dark themes suitable for bridge environments.

---

## 🛠️ Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Backend** | Python, FastAPI, SQLAlchemy |
| **Frontend** | React 18, TypeScript, Tailwind CSS |
| **Icons** | Lucide React |
| **Database** | SQLite 3 |
| **Build Tool** | Vite |

---

## 📥 Installation & Setup

## 🐳 Docker Compose Runtime (API + Postgres + Redis + MinIO)

The repository now includes a runtime stack aligned with the v2 architecture target.

Files added:
- `docker-compose.yml`
- `.env.compose`
- `.env.compose.example`
- `server/Dockerfile`
- `server/requirements.txt`

Start the stack:

```powershell
docker compose --env-file .env.compose up -d --build
```

Stop the stack:

```powershell
docker compose --env-file .env.compose down
```

Services:
- API: `http://localhost:8000`
- PostgreSQL: `localhost:5432`
- Redis: `localhost:6379`
- MinIO API: `http://localhost:9000`
- MinIO Console: `http://localhost:9001`

Default MinIO bucket bootstrap:
- Bucket: `sentinel-evidence`

You should change credentials in `.env.compose` before any non-local deployment.

### **Backend (Intelligence Core)**
1. Navigate to `/server`.
2. Create a virtual environment:
   ```powershell
   python -m venv venv
   ```
3. Activate the environment:
   ```powershell
   # Windows PowerShell:
   .\venv\Scripts\Activate.ps1
   
   # Windows CMD:
   venv\Scripts\activate.bat
   ```
4. Install dependencies:
   ```powershell
   pip install fastapi uvicorn sqlalchemy pydantic
   ```
5. Launch the hub:
   ```powershell
   python main.py
   ```

### **Frontend (Command Center)**
1. Navigate to `/client`.
2. Install mission-critical packages:
   ```powershell
   npm install
   ```
3. Start the dev transmission:
   ```powershell
   npm run dev
   ```

---

## ⚓ Deployment Notice
SENTINEL-X is configured for local deployment within a vessel's intranet. Ensure that `sentinel.db` is included in regular backup procedures to preserve the forensic trail.

---

*“Security is not a product, but a process.” — SENTINEL-X Operational Protocol*
