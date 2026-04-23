import os
import base64
import hashlib
import hmac
from datetime import datetime, timedelta, timezone
from typing import Callable, Optional
from uuid import uuid4

import jwt
from fastapi import Depends, Header, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

import models
from database import get_db

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")

JWT_SECRET = os.getenv("JWT_SECRET", "change-this-in-production")
JWT_ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "15"))
REFRESH_TOKEN_EXPIRE_DAYS = int(os.getenv("REFRESH_TOKEN_EXPIRE_DAYS", "7"))
PIN_HASH_ITERATIONS = int(os.getenv("PIN_HASH_ITERATIONS", "200000"))


class AuthUser:
    def __init__(self, officer_id: str, role: str):
        self.officer_id = officer_id
        self.role = role


def hash_pin(pin: str) -> str:
    salt = os.urandom(16)
    pin_hash = hashlib.pbkdf2_hmac("sha256", pin.encode("utf-8"), salt, PIN_HASH_ITERATIONS)
    salt_b64 = base64.b64encode(salt).decode("utf-8")
    hash_b64 = base64.b64encode(pin_hash).decode("utf-8")
    return f"pbkdf2_sha256${PIN_HASH_ITERATIONS}${salt_b64}${hash_b64}"


def verify_pin(pin: str, pin_hash: str) -> bool:
    try:
        algorithm, iterations_str, salt_b64, hash_b64 = pin_hash.split("$")
        if algorithm != "pbkdf2_sha256":
            return False

        iterations = int(iterations_str)
        salt = base64.b64decode(salt_b64.encode("utf-8"))
        expected_hash = base64.b64decode(hash_b64.encode("utf-8"))
        computed_hash = hashlib.pbkdf2_hmac("sha256", pin.encode("utf-8"), salt, iterations)
        return hmac.compare_digest(computed_hash, expected_hash)
    except Exception:
        return False


def create_access_token(officer_id: str, role: str) -> tuple[str, datetime]:
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    payload = {
        "sub": officer_id,
        "role": role,
        "type": "access",
        "exp": expires_at,
        "iat": datetime.now(timezone.utc),
    }
    token = jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)
    return token, expires_at


def create_refresh_token(officer_id: str, role: str) -> tuple[str, str, datetime]:
    token_jti = str(uuid4())
    expires_at = datetime.now(timezone.utc) + timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS)
    payload = {
        "sub": officer_id,
        "role": role,
        "jti": token_jti,
        "type": "refresh",
        "exp": expires_at,
        "iat": datetime.now(timezone.utc),
    }
    token = jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)
    return token, token_jti, expires_at


def decode_token(token: str) -> dict:
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        return payload
    except jwt.ExpiredSignatureError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token has expired") from exc
    except jwt.InvalidTokenError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token") from exc


def _to_naive_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value
    return value.astimezone(timezone.utc).replace(tzinfo=None)


def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> AuthUser:
    return get_user_from_access_token(token, db)


def get_user_from_access_token(token: str, db: Session) -> AuthUser:
    payload = decode_token(token)
    if payload.get("type") != "access":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid access token")

    officer_id = payload.get("sub")
    role = payload.get("role")
    if not officer_id or not role:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Malformed token")

    account = db.query(models.AuthAccount).filter(models.AuthAccount.officer_id == officer_id).first()
    if account is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Account is inactive")

    is_active = bool(getattr(account, "is_active", False))
    if not is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Account is inactive")

    return AuthUser(officer_id=officer_id, role=role)


def require_roles(*roles: str) -> Callable:
    def dependency(current_user: AuthUser = Depends(get_current_user)) -> AuthUser:
        if current_user.role not in roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Role '{current_user.role}' is not permitted for this resource",
            )
        return current_user

    return dependency


def verify_internal_ingest_key(x_internal_api_key: Optional[str] = Header(default=None)) -> None:
    configured_key = os.getenv("TRACKING_INGEST_API_KEY")
    if not configured_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Internal ingest key is not configured",
        )

    if x_internal_api_key != configured_key:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid internal API key")


def is_refresh_token_valid(db: Session, officer_id: str, token_jti: str) -> bool:
    row = (
        db.query(models.RefreshToken)
        .filter(models.RefreshToken.officer_id == officer_id)
        .filter(models.RefreshToken.token_jti == token_jti)
        .filter(models.RefreshToken.revoked == False)
        .first()
    )
    if not row:
        return False

    expires_at = getattr(row, "expires_at", None)
    if not isinstance(expires_at, datetime):
        return False

    return _to_naive_utc(expires_at) >= datetime.utcnow()
