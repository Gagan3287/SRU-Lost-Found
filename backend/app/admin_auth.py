import os
import time
from datetime import datetime, timedelta, timezone
from typing import Dict, List, Optional

import jwt
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from passlib.context import CryptContext

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()

ALGORITHM = "HS256"
DEFAULT_TOKEN_EXPIRE_HOURS = 12

# In-memory store for failed login attempt rate limiting: { ip_address: [timestamp, timestamp, ...] }
FAILED_LOGIN_ATTEMPTS: Dict[str, List[float]] = {}
MAX_FAILED_ATTEMPTS = 5
LOCKOUT_WINDOW_SECONDS = 900  # 15 minutes


def verify_password(plain_password: str, hashed_password: str) -> bool:
    if not plain_password or not hashed_password:
        return False
    try:
        return pwd_context.verify(plain_password, hashed_password)
    except Exception:
        return False


def get_admin_jwt_secret() -> str:
    secret = os.getenv("ADMIN_JWT_SECRET")
    if not secret:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="ADMIN_JWT_SECRET is not configured on the server.",
        )
    return secret


def create_admin_access_token(username: str, expires_delta: Optional[timedelta] = None) -> str:
    secret = get_admin_jwt_secret()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(hours=DEFAULT_TOKEN_EXPIRE_HOURS)

    to_encode = {
        "sub": username,
        "role": "admin",
        "exp": int(expire.timestamp()),
        "iat": int(datetime.now(timezone.utc).timestamp()),
    }
    encoded_jwt = jwt.encode(to_encode, secret, algorithm=ALGORITHM)
    return encoded_jwt


def check_rate_limit(request: Request):
    """Enforces rate-limiting of failed login attempts per client IP."""
    client_ip = request.client.host if request.client else "unknown"
    now = time.time()
    cutoff = now - LOCKOUT_WINDOW_SECONDS

    attempts = FAILED_LOGIN_ATTEMPTS.get(client_ip, [])
    # Filter attempts within window
    valid_attempts = [t for t in attempts if t > cutoff]
    FAILED_LOGIN_ATTEMPTS[client_ip] = valid_attempts

    if len(valid_attempts) >= MAX_FAILED_ATTEMPTS:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many failed login attempts. Please try again after 15 minutes.",
        )


def record_failed_login(request: Request):
    """Records a failed login attempt for the client IP."""
    client_ip = request.client.host if request.client else "unknown"
    now = time.time()
    if client_ip not in FAILED_LOGIN_ATTEMPTS:
        FAILED_LOGIN_ATTEMPTS[client_ip] = []
    FAILED_LOGIN_ATTEMPTS[client_ip].append(now)


def clear_failed_logins(request: Request):
    """Clears failed login attempts for the client IP after successful login."""
    client_ip = request.client.host if request.client else "unknown"
    if client_ip in FAILED_LOGIN_ATTEMPTS:
        FAILED_LOGIN_ATTEMPTS.pop(client_ip, None)


def get_current_admin(credentials: HTTPAuthorizationCredentials = Depends(security)) -> str:
    """Dependency that validates JWT from Bearer token for protected admin endpoints."""
    token = credentials.credentials
    secret = get_admin_jwt_secret()

    try:
        payload = jwt.decode(token, secret, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        role: str = payload.get("role")
        if username is None or role != "admin":
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid credentials or token payload",
                headers={"WWW-Authenticate": "Bearer"},
            )
        
        # Verify matching ADMIN_USERNAME if configured
        expected_user = os.getenv("ADMIN_USERNAME", "admin")
        if username != expected_user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid credentials",
                headers={"WWW-Authenticate": "Bearer"},
            )
        return username

    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Admin session expired. Please log in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token",
            headers={"WWW-Authenticate": "Bearer"},
        )
