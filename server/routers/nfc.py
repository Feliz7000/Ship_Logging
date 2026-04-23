from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

import models
from database import get_db
from security import require_roles

router = APIRouter(prefix="/nfc-tags", tags=["nfc"])


class RegisterTagRequest(BaseModel):
    uid: str
    compartment_id: str
    tag_type: str = "NTAG213"


class ResolveTagRequest(BaseModel):
    uid: str


@router.post("/register")
def register_tag(
    payload: RegisterTagRequest,
    db: Session = Depends(get_db),
    _=Depends(require_roles("admin")),
):
    exists = db.query(models.Compartment).filter(models.Compartment.id == payload.compartment_id).first()
    if not exists:
        raise HTTPException(status_code=404, detail="Compartment not found")

    duplicate = db.query(models.NfcTag).filter(models.NfcTag.uid == payload.uid).first()
    if duplicate:
        raise HTTPException(status_code=409, detail="Tag UID already registered")

    row = models.NfcTag(uid=payload.uid, compartment_id=payload.compartment_id, tag_type=payload.tag_type)
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@router.get("")
def list_tags(
    db: Session = Depends(get_db),
    _=Depends(require_roles("admin")),
):
    return db.query(models.NfcTag).all()


@router.delete("/{tag_id}")
def deactivate_tag(
    tag_id: str,
    db: Session = Depends(get_db),
    _=Depends(require_roles("admin")),
):
    row = db.query(models.NfcTag).filter(models.NfcTag.id == tag_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Tag not found")

    row.is_active = False
    db.commit()
    return {"status": "deactivated", "id": tag_id}


@router.post("/resolve")
def resolve_tag(
    payload: ResolveTagRequest,
    db: Session = Depends(get_db),
    _=Depends(require_roles("officer", "supervisor", "admin")),
):
    tag = (
        db.query(models.NfcTag)
        .filter(models.NfcTag.uid == payload.uid)
        .filter(models.NfcTag.is_active == True)
        .first()
    )
    if not tag:
        raise HTTPException(status_code=404, detail="NFC tag not recognized")

    compartment = db.query(models.Compartment).filter(models.Compartment.id == tag.compartment_id).first()
    if not compartment:
        raise HTTPException(status_code=404, detail="Mapped compartment not found")

    return {
        "uid": payload.uid,
        "compartment": compartment,
    }
