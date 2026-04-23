**▲ SENTINEL-X v2.0**

**NAVAL PATROL MANAGEMENT SYSTEM**

*Complete Architecture & Implementation Blueprint*

NFC Tap-to-Log \| CCTV AI Tracking \| Compartment Management \| Mobile App

**CLASSIFICATION: RESTRICTED --- FOR INTERNAL USE ONLY**

Version 2.0 \| April 2026 \| Ship Systems Command

**1. Executive Overview**

SENTINEL-X v2.0 is a comprehensive Naval Patrol Management System that extends the existing QR-based logging platform with NFC tap technology, an AI-powered CCTV personnel tracking engine, a structured Compartment Management system, and a mobile-first officer app. This document provides the complete architecture, data models, API contracts, technology choices, and implementation roadmap required to build and deploy the system.

**1.1 What Is Being Built**

- NFC Patrol Logging --- Officers tap NFC tags at compartments; logs are created instantly on the mobile app.

- Compartment Management --- Ship admin defines compartments, assigns checklists, and controls which officer patrols which zone.

- Officer Mobile App (React Native) --- Shows assigned patrol route, real-time checklist status, NFC tap interface, QR fallback, and sync status.

- Command Dashboard (Web) --- Live patrol progress, officer location overlay on ship diagram, edit controls, audit trail, and CCTV feed viewer.

- CCTV AI Tracking --- Continuous camera feeds are processed by an on-device computer-vision model to detect and track officers, generate movement events, and cross-reference against patrol logs.

- Forensic Audit Trail --- Every log creation, edit, and CCTV-derived event is timestamped, hashed, and stored immutably.

**1.2 Scope Boundaries**

| **IN SCOPE**                          | **OUT OF SCOPE (Phase 3+)**                         |
|---------------------------------------|-----------------------------------------------------|
| NFC + QR dual-mode checkpoint logging | Biometric fingerprint / iris integration            |
| Compartment + checklist CRUD (admin)  | Autonomous drone patrol                             |
| Officer mobile app (iOS + Android)    | Classified network encryption (HSM)                 |
| CCTV motion + person detection        | Facial recognition identification (separate module) |
| Live command dashboard                | Cross-ship fleet management                         |
| Audit trail & forensic snapshotting   | External SIEM integration                           |

**2. System Architecture**

**2.1 High-Level Component Diagram**

The system is divided into five logical layers:

| **Layer**   | **Components**                                                                                                       |
|-------------|----------------------------------------------------------------------------------------------------------------------|
| Edge        | Officer Mobile App (React Native) • NFC Reader • QR Scanner • CCTV Camera Nodes                                      |
| Transport   | REST/HTTPS for sync • WebSocket for live dashboard & CCTV events • Local SQLite for offline queue                    |
| Core API    | FastAPI Backend (Python) • Auth Service • Compartment Service • Log Service • CCTV Event Ingestor                    |
| AI Engine   | OpenCV + YOLOv8 Person Detector • DeepSORT Tracker • Zone-Presence Correlator                                        |
| Persistence | PostgreSQL (production) • SQLite (dev/local) • Redis (real-time event bus) • S3-compatible object store (CCTV clips) |

**2.2 Network Topology**

- All CCTV nodes and officer devices communicate over an isolated ship LAN (VLAN-isolated from navigation systems).

- The central server runs on a hardened on-ship compute node (mini server or NUC-class hardware).

- The command dashboard is served from the same node; accessible from officer tablets and bridge terminals.

- No internet dependency --- the entire system is self-contained and air-gappable.

**2.3 Technology Stack**

| **Component**    | **Technology**                      | **Reason**                                                  |
|------------------|-------------------------------------|-------------------------------------------------------------|
| Mobile App       | React Native + Expo                 | Cross-platform iOS/Android; NFC via expo-nfc; offline-first |
| NFC              | expo-nfc / react-native-nfc-manager | Reads NDEF tags; works on Android + iPhone 7+               |
| Web Dashboard    | React 19 + Vite + Tailwind          | Existing stack; extend with WebSocket hooks                 |
| Backend API      | FastAPI (Python 3.12)               | Existing; extend with new routers                           |
| Auth             | JWT (RS256) + Role claims           | Officer / Supervisor / Admin roles; stateless               |
| Database         | PostgreSQL 16                       | Concurrent writes; JSONB for checklist state                |
| Realtime         | Redis Pub/Sub + WebSocket           | Push patrol events to dashboard instantly                   |
| CV Engine        | Python + OpenCV + YOLOv8            | Person detection; runs on GPU/CPU node                      |
| Tracker          | DeepSORT                            | Multi-object tracking across frames; ID persistence         |
| Video Storage    | MinIO (S3-compatible)               | On-ship object store for CCTV clips + snapshots             |
| Containerization | Docker Compose                      | Single-command deployment on ship server                    |

**3. Database Schema & Data Models**

The following tables represent the complete PostgreSQL schema for SENTINEL-X v2. Existing tables (officers, log_entries, audit_logs) are extended; new tables are introduced for compartments, checklists, NFC tags, and CCTV tracking.

**3.1 Extended Existing Tables**

**officers (extended)**

| **Column**         | **Type**     | **Description**                                     |
|--------------------|--------------|-----------------------------------------------------|
| **id**             | UUID (PK)    | Changed from integer to UUID for distributed safety |
| name               | VARCHAR(100) | Full display name                                   |
| rank               | VARCHAR(50)  | e.g., CDR, LT, CPO                                  |
| **role**           | ENUM         | NEW: officer \| supervisor \| admin                 |
| **pin_hash**       | VARCHAR(255) | NEW: bcrypt hash of mobile app PIN                  |
| **device_token**   | TEXT         | NEW: bound mobile device push token                 |
| **assigned_zones** | UUID\[\]     | NEW: array of zone IDs this officer patrols         |
| is_active          | BOOLEAN      | Existing field retained                             |

**log_entries (extended)**

| **Column**                | **Type**     | **Description**                               |
|---------------------------|--------------|-----------------------------------------------|
| **id**                    | UUID (PK)    | Changed to UUID                               |
| officer_id                | UUID (FK)    | References officers.id                        |
| checkpoint_id             | UUID (FK)    | References compartments.id (was string)       |
| **log_source**            | ENUM         | NEW: nfc \| qr \| manual \| cctv_inferred     |
| **checklist_snapshot**    | JSONB        | NEW: state of all checklist items at log time |
| evidence_hash             | VARCHAR(128) | SHA-256 of photo bytes (real, not mock)       |
| **photo_url**             | TEXT         | NEW: MinIO object URL for evidence photo      |
| **gps_lat / gps_lng**     | FLOAT        | NEW: optional GPS coords from device          |
| timestamp                 | TIMESTAMPTZ  | Device timestamp (UTC)                        |
| **server_received_at**    | TIMESTAMPTZ  | NEW: server-side receipt timestamp            |
| is_edited / last_modified | BOOL / TSTZ  | Existing fields retained                      |

**3.2 New Tables**

**compartments**

| **Column**                    | **Type**     | **Description**                                    |
|-------------------------------|--------------|----------------------------------------------------|
| **id**                        | UUID (PK)    | Primary key                                        |
| name                          | VARCHAR(100) | e.g., \'Engine Room Alpha\', \'Deck 3 Corridor B\' |
| deck_level                    | VARCHAR(20)  | e.g., \'B2\', \'Main Deck\'                        |
| zone_code                     | VARCHAR(20)  | Short reference code, e.g., ER-A                   |
| nfc_tag_uid                   | VARCHAR(64)  | UID of physical NFC tag mounted at location        |
| qr_code_data                  | TEXT         | QR payload (fallback)                              |
| cctv_camera_ids               | UUID\[\]     | Cameras that cover this compartment                |
| required_patrol_interval_mins | INTEGER      | Patrol frequency requirement                       |
| is_active                     | BOOLEAN      | Soft-delete flag                                   |
| created_by / created_at       | UUID / TSTZ  | Admin who created this record                      |

**checklist_items**

Each compartment can have multiple checklist items. Officers must mark each complete before a patrol log is accepted.

| **Column**     | **Type**     | **Description**                                               |
|----------------|--------------|---------------------------------------------------------------|
| **id**         | UUID (PK)    | Primary key                                                   |
| compartment_id | UUID (FK)    | References compartments.id                                    |
| label          | VARCHAR(200) | e.g., \'Check fire suppression valve\', \'Verify fuel gauge\' |
| is_mandatory   | BOOLEAN      | Block submission if unchecked                                 |
| sort_order     | INTEGER      | Display order on mobile app                                   |
| requires_photo | BOOLEAN      | Officer must attach photo evidence                            |
| is_active      | BOOLEAN      | Soft-delete; historical logs unaffected                       |

**nfc_tags**

| **Column**     | **Type**           | **Description**                               |
|----------------|--------------------|-----------------------------------------------|
| **id**         | UUID (PK)          | Primary key                                   |
| uid            | VARCHAR(64) UNIQUE | Physical NFC tag hardware UID                 |
| compartment_id | UUID (FK)          | Compartment this tag is mounted in            |
| tag_type       | ENUM               | NTAG213 \| NTAG215 \| MIFARE (tag capability) |
| installed_at   | TIMESTAMPTZ        | When physically installed                     |
| installed_by   | UUID (FK)          | Officer who registered the tag                |
| is_active      | BOOLEAN            | Deactivate if tag is physically damaged       |

**cctv_cameras**

| **Column**           | **Type**     | **Description**                            |
|----------------------|--------------|--------------------------------------------|
| **id**               | UUID (PK)    | Primary key                                |
| name                 | VARCHAR(100) | e.g., \'Engine Room Cam 1\'                |
| rtsp_url             | TEXT         | Camera RTSP stream URL on ship LAN         |
| location_description | TEXT         | Human-readable placement note              |
| covered_compartments | UUID\[\]     | Compartments visible in this camera\'s FOV |
| is_active            | BOOLEAN      | Enable/disable tracking for this camera    |

**cctv_tracking_events**

| **Column**              | **Type**           | **Description**                             |
|-------------------------|--------------------|---------------------------------------------|
| **id**                  | UUID (PK)          | Primary key                                 |
| camera_id               | UUID (FK)          | Source camera                               |
| track_id                | INTEGER            | DeepSORT assigned track ID (per-session)    |
| officer_id              | UUID (FK nullable) | If identity is resolved via biometric match |
| event_type              | ENUM               | entered \| exited \| present \| anomaly     |
| compartment_id          | UUID (FK)          | Zone where event was detected               |
| detected_at             | TIMESTAMPTZ        | Frame timestamp                             |
| confidence_score        | FLOAT              | Person detection confidence (0.0 - 1.0)     |
| bounding_box            | JSONB              | { x, y, w, h } normalized coords            |
| frame_snapshot_url      | TEXT               | MinIO URL of cropped detection frame        |
| cross_referenced_log_id | UUID (FK nullable) | Matched log entry if correlated             |

**patrol_assignments**

Links officers to their assigned compartments for a given shift/date.

| **Column**     | **Type**  | **Description**                             |
|----------------|-----------|---------------------------------------------|
| **id**         | UUID (PK) |                                             |
| officer_id     | UUID (FK) | Assigned officer                            |
| compartment_id | UUID (FK) | Compartment to patrol                       |
| shift_date     | DATE      | Calendar date of assignment                 |
| shift_type     | ENUM      | morning \| afternoon \| night \| continuous |
| is_completed   | BOOLEAN   | True when all mandatory checks logged       |
| assigned_by    | UUID (FK) | Supervisor who created this assignment      |

**4. API Contract**

All endpoints use JSON over HTTPS. Authentication is via Bearer JWT in the Authorization header. Role requirements are noted per endpoint.

**4.1 Auth Endpoints**

| **Method + Path**  | **Role** | **Request Body**    | **Response / Notes**                                     |
|--------------------|----------|---------------------|----------------------------------------------------------|
| POST /auth/login   | Public   | { officer_id, pin } | Returns { access_token, refresh_token, officer_profile } |
| POST /auth/refresh | Any      | { refresh_token }   | Returns new access_token (15 min expiry)                 |
| POST /auth/logout  | Any      | ---                 | Invalidates refresh token in Redis                       |

**4.2 Compartment Management Endpoints**

| **Method + Path**                 | **Role** | **Description**                                                               |
|-----------------------------------|----------|-------------------------------------------------------------------------------|
| GET /compartments                 | Any      | List all active compartments; query ?zone= ?deck= for filtering               |
| POST /compartments                | Admin    | Create compartment with name, deck, zone_code, nfc_tag_uid, patrol interval   |
| PUT /compartments/{id}            | Admin    | Update any field; triggers audit log entry                                    |
| DELETE /compartments/{id}         | Admin    | Soft-delete (sets is_active=false); historical logs preserved                 |
| GET /compartments/{id}/checklist  | Any      | Get all checklist items for a compartment                                     |
| POST /compartments/{id}/checklist | Admin    | Add checklist item; body: { label, is_mandatory, requires_photo, sort_order } |
| PUT /checklist-items/{item_id}    | Admin    | Edit label, mandatory flag, or sort order                                     |
| DELETE /checklist-items/{item_id} | Admin    | Soft-delete item; does not affect past log snapshots                          |

**4.3 NFC Tag Management**

| **Method + Path**       | **Role** | **Description**                                                                    |
|-------------------------|----------|------------------------------------------------------------------------------------|
| POST /nfc-tags/register | Admin    | Register new NFC tag UID to a compartment; body: { uid, compartment_id, tag_type } |
| GET /nfc-tags           | Admin    | List all registered tags with compartment info                                     |
| DELETE /nfc-tags/{id}   | Admin    | Deactivate tag (physical replacement scenario)                                     |
| POST /nfc-tags/resolve  | Officer  | Resolve NFC UID to compartment; body: { uid }. Used by mobile app.                 |

**4.4 Patrol Log Endpoints**

| **Method + Path** | **Role**    | **Description**                                                            |
|-------------------|-------------|----------------------------------------------------------------------------|
| POST /logs/sync   | Officer     | Bulk sync offline log queue from device; replaces old /sync                |
| POST /logs        | Officer     | Create single log entry (online mode); includes checklist_snapshot + photo |
| GET /logs         | Supervisor+ | Paginated log list; ?officer_id= ?compartment_id= ?from= ?to= ?source=     |
| GET /logs/{id}    | Supervisor+ | Single log with full checklist snapshot and audit history                  |
| PUT /logs/{id}    | Supervisor  | Edit log (creates AuditLog); body: { checkpoint_id?, notes? }              |
| GET /logs/my      | Officer     | Officer\'s own logs for current shift                                      |

**4.5 Patrol Assignment Endpoints**

| **Method + Path**        | **Role**    | **Description**                                                                                         |
|--------------------------|-------------|---------------------------------------------------------------------------------------------------------|
| GET /assignments/my      | Officer     | Officer\'s assignments for today; returns compartments + checklists + completion status                 |
| GET /assignments         | Supervisor+ | All assignments; ?date= ?officer_id= ?shift_type=                                                       |
| POST /assignments        | Supervisor  | Assign officer to compartment for a shift; body: { officer_id, compartment_id, shift_date, shift_type } |
| DELETE /assignments/{id} | Supervisor  | Remove assignment (before shift starts only)                                                            |

**4.6 CCTV & Tracking Endpoints**

| **Method + Path**            | **Role**             | **Description**                                                                           |
|------------------------------|----------------------|-------------------------------------------------------------------------------------------|
| GET /cameras                 | Supervisor+          | List cameras with status (is_active, last_frame_at)                                       |
| POST /cameras                | Admin                | Register new camera; body: { name, rtsp_url, location_description, covered_compartments } |
| GET /cameras/{id}/stream     | Supervisor+          | WebSocket upgrade; pushes MJPEG frames + overlay JSON to dashboard                        |
| GET /tracking/events         | Supervisor+          | Recent CCTV tracking events; ?camera_id= ?compartment_id= ?from= ?to=                     |
| GET /tracking/live           | Supervisor+          | WebSocket; pushes real-time tracking events as JSON stream                                |
| POST /tracking/events/ingest | Internal (AI engine) | AI engine posts detected events; internal API key auth                                    |

**5. Mobile App --- Architecture & Screens**

The SENTINEL-X Officer App is built with React Native (Expo managed workflow). It operates offline-first with a local SQLite queue that syncs to the server when connectivity is available.

**5.1 App Stack**

- React Native 0.74 + Expo SDK 51

- expo-nfc (NFC reading on Android / iPhone 7+)

- expo-camera (QR fallback + photo evidence capture)

- expo-sqlite (local offline queue)

- React Query + Zustand (server state + local state)

- React Navigation v6 (stack + bottom tab navigator)

- Tailwind via NativeWind

**5.2 Screen Flow**

| **Screen**         | **Description**                                                                                                                                                     |
|--------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Login              | Officer ID + PIN entry. Biometric (Face ID / fingerprint) as secondary unlock after first login. Stores JWT locally.                                                |
| Home / Dashboard   | Shows today\'s assignment list with completion badges. Overdue compartments highlighted in red. Quick-tap \'Start Patrol\' button.                                  |
| Patrol Route       | Ordered list of assigned compartments for shift. Each row shows: name, deck, checklist count, completion status. Tap to open.                                       |
| Compartment Detail | Shows compartment info, checklist items (checkbox per item), photo attachment button for items requiring evidence. NFC tap button + QR fallback button.             |
| NFC Tap Screen     | Full-screen NFC ready indicator. Plays haptic + audio feedback on successful tap. Shows tag UID and resolved compartment name. Auto-advances to Compartment Detail. |
| QR Scanner         | Camera overlay with QR detection. Fallback if NFC unavailable. Same post-scan flow as NFC.                                                                          |
| Photo Evidence     | Camera capture screen. Computes SHA-256 hash of image bytes before upload. Uploads to server or queues for offline sync.                                            |
| Submit Log         | Review screen: shows compartment, timestamp, checklist snapshot, evidence thumbnails. Confirm button submits or queues.                                             |
| Sync Status        | Shows pending offline queue count, last sync time, connectivity indicator.                                                                                          |
| History            | Officer\'s own log history for current week. Tap to expand checklist snapshot.                                                                                      |

**5.3 NFC Tap Flow (Detailed)**

The NFC flow is the primary patrol logging mechanism:

1.  Officer opens app and taps \'Start NFC Patrol\' on their assignment.

2.  App calls expo-nfc to begin reading. Device vibrates when ready.

3.  Officer holds phone to NFC tag on compartment wall/door.

4.  App reads tag UID. Calls POST /nfc-tags/resolve to get compartment data (or resolves from local cache if offline).

5.  If wrong compartment (not in today\'s assignment), warning modal is shown.

6.  Officer completes checklist items in the Compartment Detail screen.

7.  On submit: log entry is created locally with log_source=nfc, checklist snapshot is captured, evidence photos are hashed.

8.  If online: POST /logs immediately. If offline: push to SQLite queue.

9.  Dashboard receives WebSocket push showing compartment status updated to \'Checked\'.

**5.4 Offline Resilience**

- Local SQLite stores: pending log entries, checklist states, compartment definitions (pre-fetched at shift start), NFC UID-to-compartment cache.

- Background sync job runs every 30 seconds when connectivity is detected.

- Conflict resolution: server timestamp wins for same-compartment duplicate logs within 5-minute window.

- Visual indicator: orange bar when offline, sync count badge on history tab.

**6. Command Dashboard --- Web Interface**

The admin/supervisor web dashboard extends the existing React + Tailwind frontend with new sections for compartment management, live patrol tracking, CCTV viewer, and audit trail.

**6.1 Dashboard Pages**

| **Page / Route**    | **Features**                                                                                                                                          |
|---------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------|
| /admin/overview     | Mission status panel: today\'s shift completion %, overdue compartments, officer activity heat map on ship diagram, recent alerts feed.               |
| /admin/patrol       | Live patrol tracker: per-officer progress bars, per-compartment last-checked timestamp, color-coded status (green/amber/red). WebSocket live updates. |
| /admin/compartments | CRUD table for all compartments. Add / Edit / Deactivate actions. Inline checklist editor. NFC tag UID registration field.                            |
| /admin/cctv         | Multi-feed CCTV viewer: 2x2 or 3x3 camera grid. Bounding boxes overlay on detected persons. Click camera to expand to full view. Event log panel.     |
| /admin/officers     | Officer registry: add/edit/deactivate officers, assign roles, assign patrol zones, reset PIN.                                                         |
| /admin/logs         | Full log viewer with filter/search (implemented). Pagination. Edit entry flow with mandatory reason entry. Audit trail modal.                         |
| /admin/audit        | Forensic audit trail viewer: shows every mutation, who made it, previous state diff. Export to CSV.                                                   |
| /inspect            | Existing biometric scan + QR flow --- retained for workstation use.                                                                                   |

**6.2 Live Patrol Tracking Widget**

- WebSocket connection to GET /tracking/live --- receives events in real time.

- Ship diagram SVG rendered as background; compartments are clickable SVG regions.

- Each compartment region changes color based on status: Green = checked this interval, Amber = due soon, Red = overdue, Blue = officer currently present (CCTV confirmed).

- Officer avatars (initials badges) move across the diagram as CCTV tracking events arrive.

- Clicking a compartment opens a side drawer with: last log entry, checklist completion, CCTV events in last hour, and edit/note action buttons.

**6.3 Compartment Admin UI**

- Add Compartment form: name, deck level, zone code, NFC UID, patrol interval (minutes), linked camera IDs.

- Checklist editor: drag-to-reorder items, toggle mandatory/optional, toggle requires-photo, add/delete items inline.

- NFC Tag panel: scan mode (hold phone to register tag UID via admin\'s device) or manual UID entry.

- Deactivated compartments shown in greyed list below active ones; reactivation supported.

**7. CCTV AI Tracking Engine**

The CV tracking engine is a Python service that continuously ingests RTSP streams from all cameras, runs person detection and multi-object tracking, correlates detections with ship zones, and pushes events to the backend API.

**7.1 Pipeline Overview**

| **Stage**      | **Technology**                   | **Output**                                           |
|----------------|----------------------------------|------------------------------------------------------|
| 1\. Ingest     | OpenCV VideoCapture (RTSP)       | Raw frames at up to 15 FPS per camera                |
| 2\. Detect     | YOLOv8n (nano) person class only | Bounding boxes + confidence scores per frame         |
| 3\. Track      | DeepSORT                         | Persistent track IDs across frames; velocity vectors |
| 4\. Zone Map   | Polygon intersection (shapely)   | Maps bounding box center to defined zone polygon     |
| 5\. Event Emit | POST /tracking/events/ingest     | entered/exited/present events per track per zone     |
| 6\. Snapshot   | MinIO upload                     | Cropped detection frame saved on anomaly events      |
| 7\. Correlate  | Backend corr. job (1-min cron)   | Matches CCTV presence events to NFC/QR log entries   |

**7.2 Zone Mapping Configuration**

Each camera requires a zone map configuration file that defines polygon regions corresponding to compartments visible in the camera\'s field of view. This is a one-time admin setup per camera.

- Admin uses a calibration tool (web UI) to draw polygons on a reference frame from each camera.

- Polygons are stored in normalized coordinates (0.0--1.0) in the cctv_cameras table (covered_compartments + zone_polygons JSONB field).

- The engine loads zone maps at startup and on camera config change (Redis pub/sub trigger).

**7.3 Person Identity Resolution**

The base system tracks anonymous persons by track ID. Optional identity resolution layers:

- Uniform color matching --- if officer uniforms have distinct color markings per rank, a simple HSV histogram can narrow down identity.

- Face recognition module (Phase 3) --- reuse existing face-api.js embeddings via a Python binding (insightface); runs at lower frequency (every 5 seconds per track).

- Cross-reference with NFC log --- if an NFC tap event occurs at compartment X at time T, and CCTV tracking shows a person entering camera zone for X at T±30s, the track is annotated with that officer ID.

**7.4 Anomaly Detection**

- Unregistered person in restricted zone: person detected in a zone with no active patrol assignment → alert pushed to dashboard.

- Patrol gap detection: no person detected in a required compartment within patrol interval → amber/red status on dashboard.

- Log-CCTV mismatch: NFC tap logged for compartment X but no CCTV presence in that zone in the ±5 minute window → flag log entry as \'unconfirmed by CCTV\'.

- Loitering: track persists in zone for more than configurable threshold (e.g., 30 minutes) without a log entry → alert.

**7.5 Hardware Requirements**

| **Component**     | **Specification**                                                                                    |
|-------------------|------------------------------------------------------------------------------------------------------|
| Cameras           | IP cameras with RTSP support; minimum 720p @ 15FPS; PoE-powered; rated for marine environment (IP66) |
| Compute Node      | NVIDIA Jetson Orin NX (16GB) or equivalent; runs YOLO + DeepSORT at 8-12 cameras simultaneously      |
| CPU-only fallback | Intel NUC with Core i7; handles 4-6 cameras at reduced FPS (5-8 FPS); no GPU required for YOLOv8n    |
| NFC Tags          | NTAG213 (ISO 14443A); weatherproof epoxy-encapsulated; fixed to compartment entry points             |
| Officer Devices   | Android 10+ or iPhone 7+; military-grade rugged case recommended; NFC must be enabled                |

**8. Backend Implementation Changes**

**8.1 New FastAPI Routers**

- server/routers/auth.py --- JWT login/refresh/logout

- server/routers/compartments.py --- compartment + checklist CRUD

- server/routers/nfc_tags.py --- tag registration and resolution

- server/routers/assignments.py --- patrol assignment management

- server/routers/cameras.py --- camera registry + WebSocket stream proxy

- server/routers/tracking.py --- CCTV event ingestion + live WebSocket + query

- server/routers/logs.py --- extends existing; adds pagination, filter, checklist snapshot

**8.2 WebSocket Architecture**

- FastAPI WebSocket endpoints use the broadcast pattern with a ConnectionManager class.

- Redis Pub/Sub is the inter-process bus: the CCTV AI engine and log sync service publish to Redis channels.

- The WebSocket handler in FastAPI subscribes to Redis and fans out to all connected dashboard clients.

- Channels: sentinel:tracking_events, sentinel:log_events, sentinel:alerts

**8.3 Real Evidence Hashing**

- Mobile app computes SHA-256 of raw image bytes before upload using expo-crypto.

- Server re-verifies hash on receipt; rejects if mismatch (prevents tampering in transit).

- Evidence photos stored in MinIO; URL saved in log_entries.photo_url.

- Hash stored in log_entries.evidence_hash (replaces mock string).

**8.4 Migration from SQLite to PostgreSQL**

- Use Alembic for schema migrations.

- Initial migration: add new columns to officers + log_entries; create new tables.

- Update DATABASE_URL in config to point to PostgreSQL in docker-compose.

- SQLite retained for local development only (via DATABASE_URL env var).

**9. Deployment Architecture**

**9.1 Docker Compose Services**

| **Service** | **Image**              | **Notes**                                                            |
|-------------|------------------------|----------------------------------------------------------------------|
| api         | python:3.12-slim       | FastAPI app; uvicorn with 4 workers; port 8000                       |
| dashboard   | node:20-alpine         | Vite build served via nginx; port 3000                               |
| cv_engine   | Custom (Python + CUDA) | YOLO + DeepSORT; GPU passthrough if available                        |
| postgres    | postgres:16-alpine     | Primary database; volume-mounted for persistence                     |
| redis       | redis:7-alpine         | Pub/Sub + JWT denylist; no persistence needed                        |
| minio       | minio/minio            | Object storage for CCTV snapshots + evidence photos                  |
| nginx       | nginx:alpine           | Reverse proxy; SSL termination; routes /api → FastAPI, / → dashboard |

**9.2 Environment Variables**

- DATABASE_URL --- PostgreSQL connection string

- REDIS_URL --- Redis connection string

- MINIO_ENDPOINT / MINIO_ACCESS_KEY / MINIO_SECRET_KEY

- JWT_PRIVATE_KEY / JWT_PUBLIC_KEY --- RS256 key pair

- CV_ENGINE_API_KEY --- internal key for CCTV engine to post events

- CORS_ORIGINS --- comma-separated allowed origins (replace wildcard \*)

**10. Implementation Roadmap**

**Phase 1 --- Foundation (Weeks 1-3)**

- Migrate DB from SQLite to PostgreSQL; run Alembic migrations for extended schema.

- Implement JWT auth with role-based access; protect all existing endpoints.

- Build compartment + checklist CRUD API + admin UI page.

- NFC tag registration API + compartment link.

- Real evidence hashing in frontend (SHA-256 via Web Crypto API).

**Phase 2 --- Mobile App (Weeks 4-6)**

- Scaffold React Native Expo app with navigation structure.

- Implement login screen + JWT storage + biometric unlock.

- Build patrol assignment fetch + compartment list screen.

- NFC tap screen + tag UID resolution flow.

- QR fallback scanner screen.

- Checklist completion UI + photo evidence capture + SHA-256 hash.

- Offline queue with SQLite + background sync.

**Phase 3 --- Dashboard & Live Tracking (Weeks 7-9)**

- WebSocket infrastructure (Redis pub/sub + FastAPI broadcast manager).

- Live patrol tracker page with ship diagram SVG + zone coloring.

- Audit trail viewer page + CSV export.

- Officer management UI (add/edit/deactivate + role assignment).

- Admin log edit flow with mandatory reason field.

**Phase 4 --- CCTV Integration (Weeks 10-13)**

- CCTV camera registry + zone polygon calibration tool in admin UI.

- RTSP stream ingestor service (OpenCV).

- YOLOv8n person detector integration.

- DeepSORT tracker integration.

- Zone intersection logic with compartment polygon maps.

- Event ingestion API + WebSocket push to dashboard.

- Multi-camera CCTV viewer page with detection overlays.

- Log-CCTV cross-reference correlation job.

**Phase 5 --- Hardening (Weeks 14-15)**

- CORS lockdown + environment variable migration.

- Rate limiting on auth endpoints.

- Backend + frontend test coverage (pytest + Vitest + Playwright E2E).

- Docker Compose production configuration + nginx SSL.

- Performance testing: 10 concurrent officers, 8 cameras, 1000 log entries/day.

**11. Target File Structure**

The following shows the complete target directory layout after all phases:

sentinel-x/
├── docker-compose.yml
├── .env.example
├── nginx/
│ └── nginx.conf
├── server/ \# FastAPI backend
│ ├── main.py
│ ├── config.py \# ENV var loading
│ ├── database.py
│ ├── models.py \# Extended SQLAlchemy models
│ ├── schemas.py \# Pydantic request/response models
│ ├── auth.py \# JWT utilities
│ ├── websocket_manager.py \# Redis + WS broadcast
│ ├── routers/
│ │ ├── auth.py
│ │ ├── compartments.py
│ │ ├── nfc_tags.py
│ │ ├── assignments.py
│ │ ├── logs.py
│ │ ├── cameras.py
│ │ └── tracking.py
│ ├── alembic/ \# DB migrations
│ └── tests/
├── cv_engine/ \# CCTV AI service
│ ├── main.py \# Entrypoint
│ ├── ingestor.py \# RTSP reader
│ ├── detector.py \# YOLOv8 wrapper
│ ├── tracker.py \# DeepSORT wrapper
│ ├── zone_mapper.py \# Polygon intersection
│ ├── event_emitter.py \# POST to backend
│ └── zone_configs/ \# Per-camera zone JSON
├── client/ \# React web dashboard (existing)
│ ├── src/
│ │ ├── pages/
│ │ │ ├── AdminOverview.tsx
│ │ │ ├── PatrolTracker.tsx
│ │ │ ├── CompartmentAdmin.tsx
│ │ │ ├── CctvViewer.tsx
│ │ │ ├── OfficerAdmin.tsx
│ │ │ ├── LogViewer.tsx
│ │ │ └── AuditTrail.tsx
│ │ ├── components/
│ │ │ ├── ShipDiagram.tsx \# SVG zone map
│ │ │ ├── CctvFeedGrid.tsx
│ │ │ └── ChecklistEditor.tsx
│ │ └── hooks/
│ │ ├── useTrackingSocket.ts
│ │ └── useLogSocket.ts
└── mobile/ \# React Native officer app
├── app/
│ ├── (auth)/login.tsx
│ ├── (tabs)/
│ │ ├── index.tsx \# Home / dashboard
│ │ ├── patrol.tsx \# Patrol route list
│ │ └── history.tsx
│ ├── compartment/\[id\].tsx
│ ├── nfc-scan.tsx
│ └── qr-scan.tsx
├── services/
│ ├── nfc.ts
│ ├── sync.ts
│ └── evidenceHash.ts
└── store/
├── authStore.ts
└── offlineQueue.ts

**12. Security Considerations**

| **Risk**                     | **Mitigation**                                                                                                       |
|------------------------------|----------------------------------------------------------------------------------------------------------------------|
| NFC tag cloning              | Tags are UID-registered in DB; rogue UIDs are rejected. Challenge-response on NTAG424 DNA tags for higher assurance. |
| Replay attacks (NFC)         | Server rejects duplicate logs with same officer+compartment within 60-second window.                                 |
| JWT token theft              | Short-lived access tokens (15 min); refresh tokens in Redis with device binding; logout invalidates refresh token.   |
| CCTV stream interception     | RTSP streams on isolated VLAN; not exposed beyond ship LAN.                                                          |
| Evidence tampering           | SHA-256 hash computed on device before upload; server re-verifies; hash stored in audit-protected log record.        |
| CORS misconfiguration        | CORS_ORIGINS env var; wildcard removed in production; only dashboard origin whitelisted.                             |
| Admin UI unauthorized access | Role claims in JWT enforced server-side on every endpoint; frontend role checks are UX-only.                         |
| SQL injection                | SQLAlchemy ORM parameterized queries throughout; no raw SQL string interpolation.                                    |

This document constitutes the complete v2.0 architecture specification for SENTINEL-X. All implementation work should reference this document as the source of truth and update it as the system evolves.

**▲ END OF DOCUMENT --- SENTINEL-X v2.0 ARCHITECTURE**

**CLASSIFICATION: RESTRICTED --- FOR INTERNAL USE ONLY**
