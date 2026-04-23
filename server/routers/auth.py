from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

import models
from database import get_db
from security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    get_current_user,
    is_refresh_token_valid,
    verify_pin,
)

router = APIRouter(prefix="/auth", tags=["auth"])


class LoginRequest(BaseModel):
    officer_id: str
    pin: str


class RefreshRequest(BaseModel):
    refresh_token: str


class LogoutRequest(BaseModel):
    refresh_token: str | None = None


@router.post("/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    officer = db.query(models.Officer).filter(models.Officer.id == payload.officer_id).first()
    account = db.query(models.AuthAccount).filter(models.AuthAccount.officer_id == payload.officer_id).first()

    if not officer or not officer.is_active or not account or not account.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")

    if not verify_pin(payload.pin, account.pin_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")

    access_token, access_expires_at = create_access_token(officer.id, account.role)
    refresh_token, token_jti, refresh_expires_at = create_refresh_token(officer.id, account.role)

    db.add(
        models.RefreshToken(
            officer_id=officer.id,
            token_jti=token_jti,
            expires_at=refresh_expires_at,
            revoked=False,
        )
    )
    account.last_login_at = datetime.utcnow()
    db.commit()

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "access_expires_at": access_expires_at.isoformat(),
        "refresh_token": refresh_token,
        "refresh_expires_at": refresh_expires_at.isoformat(),
        "officer_profile": {
            "id": officer.id,
            "name": officer.name,
            "rank": officer.rank,
            "role": account.role,
        },
    }


@router.post("/refresh")
def refresh(payload: RefreshRequest, db: Session = Depends(get_db)):
    decoded = decode_token(payload.refresh_token)
    if decoded.get("type") != "refresh":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token")

    officer_id = decoded.get("sub")
    role = decoded.get("role")
    token_jti = decoded.get("jti")
    if not officer_id or not role or not token_jti:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Malformed refresh token")

    if not is_refresh_token_valid(db, officer_id, token_jti):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token revoked or expired")

    access_token, access_expires_at = create_access_token(officer_id, role)
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "access_expires_at": access_expires_at.isoformat(),
    }


@router.post("/logout")
def logout(
    payload: LogoutRequest,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(models.RefreshToken).filter(models.RefreshToken.officer_id == current_user.officer_id)

    if payload.refresh_token:
        decoded = decode_token(payload.refresh_token)
        token_jti = decoded.get("jti")
        if token_jti:
            query = query.filter(models.RefreshToken.token_jti == token_jti)

    query.update({models.RefreshToken.revoked: True}, synchronize_session=False)
    db.commit()
    return {"status": "ok"}
