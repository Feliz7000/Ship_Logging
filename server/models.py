from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Boolean, JSON
from sqlalchemy.orm import relationship
from database import Base
import datetime
import uuid

class Officer(Base):
    __tablename__ = "officers"

    id = Column(String, primary_key=True, index=True) # Service Number e.g. OFF-8821
    name = Column(String)
    rank = Column(String)
    is_active = Column(Boolean, default=True)

    logs = relationship("LogEntry", back_populates="officer")
    auth_account = relationship("AuthAccount", back_populates="officer", uselist=False)

class LogEntry(Base):
    __tablename__ = "log_entries"

    id = Column(Integer, primary_key=True, index=True)
    officer_id = Column(String, ForeignKey("officers.id"))
    checkpoint_id = Column(String, index=True)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)
    evidence_hash = Column(String)
    device_id = Column(String)
    
    # Audit tracking
    is_edited = Column(Boolean, default=False)
    last_modified = Column(DateTime, nullable=True)

    officer = relationship("Officer", back_populates="logs")
    audit_trail = relationship("AuditLog", back_populates="entry")

class AuditLog(Base):
    """
    Forensics table to store the state of a log entry BEFORE it was modified.
    This fulfills the 'Defence-Grade' requirement for non-repudiation.
    """
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    log_entry_id = Column(Integer, ForeignKey("log_entries.id"))
    changed_at = Column(DateTime, default=datetime.datetime.utcnow)
    changed_by = Column(String) # Identity of the supervisor who made the edit
    
    # Store the original state as a JSON blob
    previous_state = Column(JSON)

    entry = relationship("LogEntry", back_populates="audit_trail")


def generate_uuid() -> str:
    return str(uuid.uuid4())


class Compartment(Base):
    __tablename__ = "compartments"

    id = Column(String, primary_key=True, default=generate_uuid)
    name = Column(String, nullable=False)
    deck_level = Column(String, nullable=False)
    zone_code = Column(String, nullable=False, index=True)
    nfc_tag_uid = Column(String, nullable=True, index=True)
    qr_code_data = Column(String, nullable=True)
    required_patrol_interval_mins = Column(Integer, default=60)
    is_active = Column(Boolean, default=True)
    created_by = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)


class ChecklistItem(Base):
    __tablename__ = "checklist_items"

    id = Column(String, primary_key=True, default=generate_uuid)
    compartment_id = Column(String, ForeignKey("compartments.id"), index=True)
    label = Column(String, nullable=False)
    is_mandatory = Column(Boolean, default=True)
    sort_order = Column(Integer, default=1)
    requires_photo = Column(Boolean, default=False)
    is_active = Column(Boolean, default=True)


class NfcTag(Base):
    __tablename__ = "nfc_tags"

    id = Column(String, primary_key=True, default=generate_uuid)
    uid = Column(String, nullable=False, unique=True, index=True)
    compartment_id = Column(String, ForeignKey("compartments.id"), nullable=False, index=True)
    tag_type = Column(String, default="NTAG213")
    installed_at = Column(DateTime, default=datetime.datetime.utcnow)
    installed_by = Column(String, nullable=True)
    is_active = Column(Boolean, default=True)


class PatrolAssignment(Base):
    __tablename__ = "patrol_assignments"

    id = Column(String, primary_key=True, default=generate_uuid)
    officer_id = Column(String, ForeignKey("officers.id"), index=True)
    compartment_id = Column(String, ForeignKey("compartments.id"), index=True)
    shift_date = Column(String, index=True)
    shift_type = Column(String, default="morning")
    is_completed = Column(Boolean, default=False)
    assigned_by = Column(String, nullable=True)


class CctvCamera(Base):
    __tablename__ = "cctv_cameras"

    id = Column(String, primary_key=True, default=generate_uuid)
    name = Column(String, nullable=False)
    rtsp_url = Column(String, nullable=False)
    location_description = Column(String, nullable=True)
    covered_compartments = Column(JSON, nullable=True)
    is_active = Column(Boolean, default=True)


class CctvTrackingEvent(Base):
    __tablename__ = "cctv_tracking_events"

    id = Column(String, primary_key=True, default=generate_uuid)
    camera_id = Column(String, ForeignKey("cctv_cameras.id"), index=True)
    track_id = Column(Integer, nullable=False)
    officer_id = Column(String, nullable=True)
    event_type = Column(String, nullable=False)
    compartment_id = Column(String, ForeignKey("compartments.id"), nullable=True)
    detected_at = Column(DateTime, default=datetime.datetime.utcnow, index=True)
    confidence_score = Column(String, nullable=True)
    bounding_box = Column(JSON, nullable=True)
    frame_snapshot_url = Column(String, nullable=True)
    cross_referenced_log_id = Column(Integer, ForeignKey("log_entries.id"), nullable=True)


class AuthAccount(Base):
    __tablename__ = "auth_accounts"

    officer_id = Column(String, ForeignKey("officers.id"), primary_key=True)
    role = Column(String, nullable=False, default="officer", index=True)
    pin_hash = Column(String, nullable=False)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    last_login_at = Column(DateTime, nullable=True)

    officer = relationship("Officer", back_populates="auth_account")


class RefreshToken(Base):
    __tablename__ = "refresh_tokens"

    id = Column(String, primary_key=True, default=generate_uuid)
    officer_id = Column(String, ForeignKey("officers.id"), nullable=False, index=True)
    token_jti = Column(String, nullable=False, unique=True, index=True)
    expires_at = Column(DateTime, nullable=False, index=True)
    revoked = Column(Boolean, default=False, index=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
