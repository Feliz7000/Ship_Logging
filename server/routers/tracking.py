from datetime import datetime
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect, status
from pydantic import BaseModel
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

import models
from database import get_db
from security import get_user_from_access_token, require_roles, verify_internal_ingest_key

router = APIRouter(tags=["tracking"])
live_connections: List[WebSocket] = []


class CameraCreate(BaseModel):
    name: str
    rtsp_url: str
    location_description: Optional[str] = None
    covered_compartments: Optional[List[str]] = None


class EventIngest(BaseModel):
    camera_id: str
    track_id: int
    event_type: str
    compartment_id: Optional[str] = None
    officer_id: Optional[str] = None
    confidence_score: Optional[float] = None
    bounding_box: Optional[dict] = None
    frame_snapshot_url: Optional[str] = None


def _event_to_payload(row: models.CctvTrackingEvent) -> dict:
    return {
        "id": row.id,
        "camera_id": row.camera_id,
        "track_id": row.track_id,
        "officer_id": row.officer_id,
        "event_type": row.event_type,
        "compartment_id": row.compartment_id,
        "detected_at": row.detected_at.isoformat() if row.detected_at else None,
        "confidence_score": row.confidence_score,
        "bounding_box": row.bounding_box,
        "frame_snapshot_url": row.frame_snapshot_url,
    }


async def _broadcast_event(payload: dict) -> None:
    stale_connections: List[WebSocket] = []
    for socket in live_connections:
        try:
            await socket.send_json(payload)
        except Exception:
            stale_connections.append(socket)

    for socket in stale_connections:
        if socket in live_connections:
            live_connections.remove(socket)


@router.get("/cameras")
def list_cameras(
    db: Session = Depends(get_db),
    _=Depends(require_roles("supervisor", "admin")),
):
    return db.query(models.CctvCamera).all()


@router.post("/cameras")
def create_camera(
    payload: CameraCreate,
    db: Session = Depends(get_db),
    _=Depends(require_roles("admin")),
):
    row = models.CctvCamera(
        name=payload.name,
        rtsp_url=payload.rtsp_url,
        location_description=payload.location_description,
        covered_compartments=payload.covered_compartments,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@router.get("/tracking/events")
def list_tracking_events(
    camera_id: Optional[str] = None,
    compartment_id: Optional[str] = None,
    from_value: Optional[str] = None,
    to_value: Optional[str] = None,
    db: Session = Depends(get_db),
    _=Depends(require_roles("supervisor", "admin")),
):
    query = db.query(models.CctvTrackingEvent)
    if camera_id:
        query = query.filter(models.CctvTrackingEvent.camera_id == camera_id)
    if compartment_id:
        query = query.filter(models.CctvTrackingEvent.compartment_id == compartment_id)
    if from_value:
        query = query.filter(models.CctvTrackingEvent.detected_at >= datetime.fromisoformat(from_value))
    if to_value:
        query = query.filter(models.CctvTrackingEvent.detected_at <= datetime.fromisoformat(to_value))
    return query.order_by(models.CctvTrackingEvent.detected_at.desc()).all()


@router.post("/tracking/events/ingest")
async def ingest_tracking_event(
    payload: EventIngest,
    db: Session = Depends(get_db),
    _=Depends(verify_internal_ingest_key),
):
    camera = db.query(models.CctvCamera).filter(models.CctvCamera.id == payload.camera_id).first()
    if not camera:
        raise HTTPException(
            status_code=404,
            detail="camera_id does not exist. Register a camera first and pass its ID from GET /cameras.",
        )

    normalized_compartment_id = payload.compartment_id
    if payload.compartment_id:
        compartment = db.query(models.Compartment).filter(models.Compartment.id == payload.compartment_id).first()
        if not compartment:
            # Convenience path: allow zone code input and convert to compartment ID.
            by_zone = (
                db.query(models.Compartment)
                .filter(models.Compartment.zone_code == payload.compartment_id)
                .first()
            )
            if by_zone:
                normalized_compartment_id = by_zone.id
            else:
                raise HTTPException(
                    status_code=404,
                    detail="compartment_id is invalid. Provide compartment UUID or a valid zone_code.",
                )

    if payload.officer_id:
        officer = db.query(models.Officer).filter(models.Officer.id == payload.officer_id).first()
        if not officer:
            raise HTTPException(status_code=404, detail="officer_id does not exist in officers table")

    row = models.CctvTrackingEvent(
        camera_id=payload.camera_id,
        track_id=payload.track_id,
        event_type=payload.event_type,
        compartment_id=normalized_compartment_id,
        officer_id=payload.officer_id,
        confidence_score=str(payload.confidence_score) if payload.confidence_score is not None else None,
        bounding_box=payload.bounding_box,
        frame_snapshot_url=payload.frame_snapshot_url,
    )
    db.add(row)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=400, detail="tracking event violates relational constraints") from exc
    db.refresh(row)
    await _broadcast_event(_event_to_payload(row))
    return row


@router.get("/tracking/live")
def tracking_live_status(
    db: Session = Depends(get_db),
    _=Depends(require_roles("supervisor", "admin")),
):
    active_cameras = db.query(models.CctvCamera).filter(models.CctvCamera.is_active.is_(True)).count()
    recent_event = (
        db.query(models.CctvTrackingEvent)
        .order_by(models.CctvTrackingEvent.detected_at.desc())
        .first()
    )
    return {
        "status": "ready",
        "active_cameras": active_cameras,
        "live_connections": len(live_connections),
        "recent_event": _event_to_payload(recent_event) if recent_event else None,
        "websocket_url": "/tracking/live/ws?token=<access_token>",
    }


@router.websocket("/tracking/live/ws")
async def tracking_live_ws(websocket: WebSocket, db: Session = Depends(get_db)):
    token = websocket.query_params.get("token")
    if not token:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    try:
        auth_user = get_user_from_access_token(token, db)
        if auth_user.role not in ("supervisor", "admin"):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN)
    except HTTPException:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    await websocket.accept()
    live_connections.append(websocket)

    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        if websocket in live_connections:
            live_connections.remove(websocket)
