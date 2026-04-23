import csv
import io
from typing import List, Optional
from fastapi import FastAPI, HTTPException, Depends, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy.orm import Session
from datetime import datetime

import models
import database
from database import engine, get_db
from routers import assignments, auth, compartments, nfc, tracking
from security import hash_pin, require_roles

# Create the database tables on startup
models.Base.metadata.create_all(bind=engine)

app = FastAPI(title="SENTINEL-X Backend Hub")

# Enable CORS for local development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# v2 module routers aligned with the architecture blueprint.
app.include_router(auth.router)
app.include_router(compartments.router)
app.include_router(nfc.router)
app.include_router(assignments.router)
app.include_router(tracking.router)

# --- Pydantic Schemas ---
class LogEntryBase(BaseModel):
    officer_id: str
    checkpoint_id: str
    timestamp: datetime
    evidence_hash: str
    device_id: str

class LogEntryCreate(LogEntryBase):
    pass

class LogEntryUpdate(BaseModel):
    checkpoint_id: Optional[str] = None
    evidence_hash: Optional[str] = None

class LogEntry(LogEntryBase):
    id: int
    is_edited: bool
    last_modified: Optional[datetime] = None

    class Config:
        orm_mode = True

class OfficerBase(BaseModel):
    id: str
    name: str
    rank: str

class Officer(OfficerBase):
    is_active: bool

    class Config:
        orm_mode = True

class SyncPayload(BaseModel):
    entries: List[LogEntryCreate]


class AuditLogOut(BaseModel):
    id: int
    log_entry_id: int
    changed_at: datetime
    changed_by: str
    previous_state: dict

    class Config:
        orm_mode = True

# --- Startup: Seed Initial Personnel ---
@app.on_event("startup")
def seed_data():
    db = database.SessionLocal()
    try:
        default_officers = [
            {"id": "OFF-8821", "name": "CDR R. SHARMA", "rank": "Commander", "role": "officer", "pin": "8821"},
            {"id": "SUP-1001", "name": "LT C. MENON", "rank": "Lieutenant", "role": "supervisor", "pin": "1001"},
            {"id": "ADM-0001", "name": "CAPT A. SEN", "rank": "Captain", "role": "admin", "pin": "0001"},
        ]

        for item in default_officers:
            officer = db.query(models.Officer).filter(models.Officer.id == item["id"]).first()
            if not officer:
                officer = models.Officer(
                    id=item["id"],
                    name=item["name"],
                    rank=item["rank"],
                    is_active=True,
                )
                db.add(officer)
                db.flush()

            account = db.query(models.AuthAccount).filter(models.AuthAccount.officer_id == item["id"]).first()
            if not account:
                db.add(
                    models.AuthAccount(
                        officer_id=item["id"],
                        role=item["role"],
                        pin_hash=hash_pin(item["pin"]),
                        is_active=True,
                    )
                )

        db.commit()
        print("SEED: Default officers and role accounts are provisioned.")
    finally:
        db.close()

# --- Endpoints ---

@app.get("/")
async def root():
    return {"status": "operational", "system": "SENTINEL-X", "vessel": "INS VIKRANT"}

@app.post("/sync")
async def sync_logs(payload: SyncPayload, db: Session = Depends(get_db)):
    """
    Receives a batch of inspection logs and persists them to SQLite.
    """
    for entry in payload.entries:
        db_entry = models.LogEntry(
            officer_id=entry.officer_id,
            checkpoint_id=entry.checkpoint_id,
            timestamp=entry.timestamp,
            evidence_hash=entry.evidence_hash,
            device_id=entry.device_id
        )
        db.add(db_entry)
    
    db.commit()
    print(f"SYNC RECEIVED: {len(payload.entries)} entries persisted to database.")
    return {
        "status": "success",
        "synced_count": len(payload.entries),
        "server_time": datetime.now().isoformat()
    }

@app.get("/logs", response_model=List[LogEntry])
async def get_logs(
    officer_id: Optional[str] = None,
    checkpoint_id: Optional[str] = None,
    from_value: Optional[str] = None,
    to_value: Optional[str] = None,
    is_edited: Optional[bool] = None,
    limit: int = 25,
    offset: int = 0,
    db: Session = Depends(get_db),
    response: Response = None,
    _=Depends(require_roles("supervisor", "admin")),
):
    limit = max(1, min(limit, 200))
    offset = max(0, offset)

    query = db.query(models.LogEntry)
    if officer_id:
        query = query.filter(models.LogEntry.officer_id == officer_id)
    if checkpoint_id:
        query = query.filter(models.LogEntry.checkpoint_id == checkpoint_id)
    if is_edited is not None:
        query = query.filter(models.LogEntry.is_edited == is_edited)

    try:
        if from_value:
            query = query.filter(models.LogEntry.timestamp >= datetime.fromisoformat(from_value))
        if to_value:
            query = query.filter(models.LogEntry.timestamp <= datetime.fromisoformat(to_value))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Invalid datetime format. Use ISO-8601.") from exc

    total_count = query.count()
    if response is not None:
        response.headers["X-Total-Count"] = str(total_count)

    return query.order_by(models.LogEntry.timestamp.desc()).offset(offset).limit(limit).all()


@app.get("/logs/export/csv")
async def export_logs_csv(
    officer_id: Optional[str] = None,
    checkpoint_id: Optional[str] = None,
    from_value: Optional[str] = None,
    to_value: Optional[str] = None,
    is_edited: Optional[bool] = None,
    db: Session = Depends(get_db),
    _=Depends(require_roles("supervisor", "admin")),
):
    query = db.query(models.LogEntry)
    if officer_id:
        query = query.filter(models.LogEntry.officer_id == officer_id)
    if checkpoint_id:
        query = query.filter(models.LogEntry.checkpoint_id == checkpoint_id)
    if is_edited is not None:
        query = query.filter(models.LogEntry.is_edited == is_edited)

    try:
        if from_value:
            query = query.filter(models.LogEntry.timestamp >= datetime.fromisoformat(from_value))
        if to_value:
            query = query.filter(models.LogEntry.timestamp <= datetime.fromisoformat(to_value))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Invalid datetime format. Use ISO-8601.") from exc

    rows = query.order_by(models.LogEntry.timestamp.desc()).all()

    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow([
        "id",
        "officer_id",
        "checkpoint_id",
        "timestamp",
        "device_id",
        "is_edited",
        "last_modified",
        "evidence_hash",
    ])

    for row in rows:
        writer.writerow([
            row.id,
            row.officer_id,
            row.checkpoint_id,
            row.timestamp.isoformat() if row.timestamp else "",
            row.device_id,
            row.is_edited,
            row.last_modified.isoformat() if row.last_modified else "",
            row.evidence_hash,
        ])

    csv_content = buffer.getvalue()
    headers = {"Content-Disposition": "attachment; filename=logs_export.csv"}
    return Response(content=csv_content, media_type="text/csv", headers=headers)


@app.get("/logs/my", response_model=List[LogEntry])
async def get_my_logs(
    current_user=Depends(require_roles("officer", "supervisor", "admin")),
    db: Session = Depends(get_db),
):
    return (
        db.query(models.LogEntry)
        .filter(models.LogEntry.officer_id == current_user.officer_id)
        .order_by(models.LogEntry.timestamp.desc())
        .all()
    )


@app.get("/logs/{log_id}", response_model=LogEntry)
async def get_log_by_id(
    log_id: int,
    db: Session = Depends(get_db),
    _=Depends(require_roles("supervisor", "admin")),
):
    row = db.query(models.LogEntry).filter(models.LogEntry.id == log_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Log entry not found")
    return row

@app.put("/logs/{log_id}")
async def update_log(
    log_id: int, 
    update: LogEntryUpdate, 
    db: Session = Depends(get_db),
    current_user=Depends(require_roles("supervisor", "admin")),
):
    """
    Supervisor Edit Endpoint with Forensic Snapshotting.
    Stores the previous state in AuditLog before applying changes.
    """
    db_entry = db.query(models.LogEntry).filter(models.LogEntry.id == log_id).first()
    if not db_entry:
        raise HTTPException(status_code=404, detail="Log entry not found")

    # 1. Create Forensic Snapshot
    original_state = {
        "checkpoint_id": db_entry.checkpoint_id,
        "evidence_hash": db_entry.evidence_hash,
        "timestamp": db_entry.timestamp.isoformat()
    }
    
    audit_entry = models.AuditLog(
        log_entry_id=db_entry.id,
        changed_by=current_user.officer_id,
        previous_state=original_state
    )
    db.add(audit_entry)

    # 2. Apply Updates
    if update.checkpoint_id:
        db_entry.checkpoint_id = update.checkpoint_id
    if update.evidence_hash:
        db_entry.evidence_hash = update.evidence_hash
    
    db_entry.is_edited = True
    db_entry.last_modified = datetime.utcnow()
    
    db.commit()
    return {"status": "success", "message": "Log updated and forensic trail preserved."}


@app.get("/audit", response_model=List[AuditLogOut])
async def get_audit_logs(
    log_entry_id: Optional[int] = None,
    changed_by: Optional[str] = None,
    from_value: Optional[str] = None,
    to_value: Optional[str] = None,
    limit: int = 25,
    offset: int = 0,
    db: Session = Depends(get_db),
    response: Response = None,
    _=Depends(require_roles("supervisor", "admin")),
):
    limit = max(1, min(limit, 200))
    offset = max(0, offset)

    query = db.query(models.AuditLog)
    if log_entry_id is not None:
        query = query.filter(models.AuditLog.log_entry_id == log_entry_id)
    if changed_by:
        query = query.filter(models.AuditLog.changed_by == changed_by)

    try:
        if from_value:
            query = query.filter(models.AuditLog.changed_at >= datetime.fromisoformat(from_value))
        if to_value:
            query = query.filter(models.AuditLog.changed_at <= datetime.fromisoformat(to_value))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Invalid datetime format. Use ISO-8601.") from exc

    total_count = query.count()
    if response is not None:
        response.headers["X-Total-Count"] = str(total_count)

    return query.order_by(models.AuditLog.changed_at.desc()).offset(offset).limit(limit).all()


@app.get("/audit/export/csv")
async def export_audit_csv(
    log_entry_id: Optional[int] = None,
    changed_by: Optional[str] = None,
    from_value: Optional[str] = None,
    to_value: Optional[str] = None,
    db: Session = Depends(get_db),
    _=Depends(require_roles("supervisor", "admin")),
):
    query = db.query(models.AuditLog)
    if log_entry_id is not None:
        query = query.filter(models.AuditLog.log_entry_id == log_entry_id)
    if changed_by:
        query = query.filter(models.AuditLog.changed_by == changed_by)

    try:
        if from_value:
            query = query.filter(models.AuditLog.changed_at >= datetime.fromisoformat(from_value))
        if to_value:
            query = query.filter(models.AuditLog.changed_at <= datetime.fromisoformat(to_value))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Invalid datetime format. Use ISO-8601.") from exc

    rows = query.order_by(models.AuditLog.changed_at.desc()).all()

    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow([
        "id",
        "log_entry_id",
        "changed_at",
        "changed_by",
        "previous_state",
    ])

    for row in rows:
        writer.writerow([
            row.id,
            row.log_entry_id,
            row.changed_at.isoformat() if row.changed_at else "",
            row.changed_by,
            row.previous_state,
        ])

    csv_content = buffer.getvalue()
    headers = {"Content-Disposition": "attachment; filename=audit_export.csv"}
    return Response(content=csv_content, media_type="text/csv", headers=headers)


@app.get("/logs/{log_id}/audit", response_model=List[AuditLogOut])
async def get_log_audit_trail(
    log_id: int,
    db: Session = Depends(get_db),
    _=Depends(require_roles("supervisor", "admin")),
):
    return (
        db.query(models.AuditLog)
        .filter(models.AuditLog.log_entry_id == log_id)
        .order_by(models.AuditLog.changed_at.desc())
        .all()
    )

@app.get("/officers", response_model=List[Officer])
async def get_officers(
    db: Session = Depends(get_db),
    _=Depends(require_roles("supervisor", "admin")),
):
    return db.query(models.Officer).all()

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
