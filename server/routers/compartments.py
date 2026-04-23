from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

import models
from database import get_db
from security import require_roles

router = APIRouter(prefix="/compartments", tags=["compartments"])


class CompartmentCreate(BaseModel):
    name: str
    deck_level: str
    zone_code: str
    nfc_tag_uid: Optional[str] = None
    required_patrol_interval_mins: int = 60


class CompartmentUpdate(BaseModel):
    name: Optional[str] = None
    deck_level: Optional[str] = None
    zone_code: Optional[str] = None
    nfc_tag_uid: Optional[str] = None
    required_patrol_interval_mins: Optional[int] = None
    is_active: Optional[bool] = None


class ChecklistCreate(BaseModel):
    label: str
    is_mandatory: bool = True
    requires_photo: bool = False
    sort_order: int = 1


class ChecklistUpdate(BaseModel):
    label: Optional[str] = None
    is_mandatory: Optional[bool] = None
    requires_photo: Optional[bool] = None
    sort_order: Optional[int] = None
    is_active: Optional[bool] = None


@router.get("")
def list_compartments(
    zone: Optional[str] = None,
    deck: Optional[str] = None,
    db: Session = Depends(get_db),
    _=Depends(require_roles("officer", "supervisor", "admin")),
):
    query = db.query(models.Compartment).filter(models.Compartment.is_active == True)
    if zone:
        query = query.filter(models.Compartment.zone_code == zone)
    if deck:
        query = query.filter(models.Compartment.deck_level == deck)
    return query.all()


@router.post("")
def create_compartment(
    payload: CompartmentCreate,
    db: Session = Depends(get_db),
    _=Depends(require_roles("admin")),
):
    row = models.Compartment(
        name=payload.name,
        deck_level=payload.deck_level,
        zone_code=payload.zone_code,
        nfc_tag_uid=payload.nfc_tag_uid,
        required_patrol_interval_mins=payload.required_patrol_interval_mins,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@router.put("/{compartment_id}")
def update_compartment(
    compartment_id: str,
    payload: CompartmentUpdate,
    db: Session = Depends(get_db),
    _=Depends(require_roles("admin")),
):
    row = db.query(models.Compartment).filter(models.Compartment.id == compartment_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Compartment not found")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(row, field, value)

    db.commit()
    db.refresh(row)
    return row


@router.delete("/{compartment_id}")
def delete_compartment(
    compartment_id: str,
    db: Session = Depends(get_db),
    _=Depends(require_roles("admin")),
):
    row = db.query(models.Compartment).filter(models.Compartment.id == compartment_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Compartment not found")

    row.is_active = False
    db.commit()
    return {"status": "deactivated", "id": compartment_id}


@router.get("/{compartment_id}/checklist")
def get_checklist(
    compartment_id: str,
    db: Session = Depends(get_db),
    _=Depends(require_roles("officer", "supervisor", "admin")),
):
    return (
        db.query(models.ChecklistItem)
        .filter(models.ChecklistItem.compartment_id == compartment_id)
        .filter(models.ChecklistItem.is_active == True)
        .order_by(models.ChecklistItem.sort_order.asc())
        .all()
    )


@router.post("/{compartment_id}/checklist")
def add_checklist_item(
    compartment_id: str,
    payload: ChecklistCreate,
    db: Session = Depends(get_db),
    _=Depends(require_roles("admin")),
):
    exists = db.query(models.Compartment).filter(models.Compartment.id == compartment_id).first()
    if not exists:
        raise HTTPException(status_code=404, detail="Compartment not found")

    item = models.ChecklistItem(
        compartment_id=compartment_id,
        label=payload.label,
        is_mandatory=payload.is_mandatory,
        requires_photo=payload.requires_photo,
        sort_order=payload.sort_order,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@router.put("/checklist-items/{item_id}")
def update_checklist_item(
    item_id: str,
    payload: ChecklistUpdate,
    db: Session = Depends(get_db),
    _=Depends(require_roles("admin")),
):
    row = db.query(models.ChecklistItem).filter(models.ChecklistItem.id == item_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Checklist item not found")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(row, field, value)

    db.commit()
    db.refresh(row)
    return row


@router.delete("/checklist-items/{item_id}")
def delete_checklist_item(
    item_id: str,
    db: Session = Depends(get_db),
    _=Depends(require_roles("admin")),
):
    row = db.query(models.ChecklistItem).filter(models.ChecklistItem.id == item_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Checklist item not found")

    row.is_active = False
    db.commit()
    return {"status": "deactivated", "id": item_id}
