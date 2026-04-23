from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

import models
from database import get_db
from security import require_roles

router = APIRouter(prefix="/assignments", tags=["assignments"])


class AssignmentCreate(BaseModel):
    officer_id: str
    compartment_id: str
    shift_date: str
    shift_type: str


@router.get("/my")
def my_assignments(
    db: Session = Depends(get_db),
    current_user=Depends(require_roles("officer", "supervisor", "admin")),
):
    today = date.today().isoformat()
    return (
        db.query(models.PatrolAssignment)
        .filter(models.PatrolAssignment.officer_id == current_user.officer_id)
        .filter(models.PatrolAssignment.shift_date == today)
        .all()
    )


@router.get("")
def list_assignments(
    date_value: Optional[str] = None,
    officer_id: Optional[str] = None,
    shift_type: Optional[str] = None,
    db: Session = Depends(get_db),
    _=Depends(require_roles("supervisor", "admin")),
):
    query = db.query(models.PatrolAssignment)
    if date_value:
        query = query.filter(models.PatrolAssignment.shift_date == date_value)
    if officer_id:
        query = query.filter(models.PatrolAssignment.officer_id == officer_id)
    if shift_type:
        query = query.filter(models.PatrolAssignment.shift_type == shift_type)
    return query.all()


@router.post("")
def create_assignment(
    payload: AssignmentCreate,
    db: Session = Depends(get_db),
    current_user=Depends(require_roles("supervisor", "admin")),
):
    officer_exists = db.query(models.Officer).filter(models.Officer.id == payload.officer_id).first()
    if not officer_exists:
        raise HTTPException(status_code=404, detail="Officer not found")

    compartment_exists = db.query(models.Compartment).filter(models.Compartment.id == payload.compartment_id).first()
    if not compartment_exists:
        raise HTTPException(status_code=404, detail="Compartment not found")

    row = models.PatrolAssignment(
        officer_id=payload.officer_id,
        compartment_id=payload.compartment_id,
        shift_date=payload.shift_date,
        shift_type=payload.shift_type,
        assigned_by=current_user.officer_id,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@router.delete("/{assignment_id}")
def delete_assignment(
    assignment_id: str,
    db: Session = Depends(get_db),
    _=Depends(require_roles("supervisor", "admin")),
):
    row = db.query(models.PatrolAssignment).filter(models.PatrolAssignment.id == assignment_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Assignment not found")

    db.delete(row)
    db.commit()
    return {"status": "deleted", "id": assignment_id}
