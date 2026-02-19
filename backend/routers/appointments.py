from datetime import date, datetime
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, or_
from sqlalchemy.orm import selectinload
from pydantic import BaseModel, field_validator

from app.database import get_db
from app.models import Appointment, Notification, User
from app.auth import get_current_user

router = APIRouter(prefix="/appointments", tags=["appointments"])


# ─── Pydantic Schemas ────────────────────────────────────────────────────────

class AppointmentBase(BaseModel):
    title: str
    description: Optional[str] = None
    client_name: str
    client_email: Optional[str] = None
    client_phone: Optional[str] = None
    appointment_date: date
    appointment_time: str  # "HH:MM"
    duration_minutes: Optional[int] = 60
    status: Optional[str] = "pending"
    notes: Optional[str] = None

    @field_validator("status")
    @classmethod
    def validate_status(cls, v: str) -> str:
        allowed = {"pending", "confirmed", "cancelled", "completed"}
        if v not in allowed:
            raise ValueError(f"status must be one of {allowed}")
        return v

    @field_validator("appointment_time")
    @classmethod
    def validate_time(cls, v: str) -> str:
        try:
            hour, minute = v.split(":")
            if not (0 <= int(hour) <= 23 and 0 <= int(minute) <= 59):
                raise ValueError()
        except Exception:
            raise ValueError("appointment_time must be in HH:MM format")
        return v


class AppointmentCreate(AppointmentBase):
    pass


class AppointmentUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    client_name: Optional[str] = None
    client_email: Optional[str] = None
    client_phone: Optional[str] = None
    appointment_date: Optional[date] = None
    appointment_time: Optional[str] = None
    duration_minutes: Optional[int] = None
    status: Optional[str] = None
    notes: Optional[str] = None

    @field_validator("status")
    @classmethod
    def validate_status(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            allowed = {"pending", "confirmed", "cancelled", "completed"}
            if v not in allowed:
                raise ValueError(f"status must be one of {allowed}")
        return v

    @field_validator("appointment_time")
    @classmethod
    def validate_time(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            try:
                hour, minute = v.split(":")
                if not (0 <= int(hour) <= 23 and 0 <= int(minute) <= 59):
                    raise ValueError()
            except Exception:
                raise ValueError("appointment_time must be in HH:MM format")
        return v


class AppointmentResponse(BaseModel):
    id: int
    title: str
    description: Optional[str]
    client_name: str
    client_email: Optional[str]
    client_phone: Optional[str]
    appointment_date: date
    appointment_time: str
    duration_minutes: Optional[int]
    status: str
    notes: Optional[str]
    is_deleted: bool
    created_at: datetime
    updated_at: Optional[datetime]
    created_by: Optional[int]

    model_config = {"from_attributes": True}


# ─── Helper: create notification for admin ───────────────────────────────────

async def _create_admin_notification(
    db: AsyncSession,
    message: str,
    notification_type: str,
    appointment_id: int,
) -> None:
    """Create a notification targeted at all admin users."""
    result = await db.execute(
        select(User).where(User.is_admin == True, User.is_active == True)  # noqa: E712
    )
    admins = result.scalars().all()

    for admin in admins:
        notification = Notification(
            user_id=admin.id,
            message=message,
            notification_type=notification_type,
            appointment_id=appointment_id,
            is_read=False,
            created_at=datetime.utcnow(),
        )
        db.add(notification)


# ─── Routes ──────────────────────────────────────────────────────────────────

@router.get("", response_model=List[AppointmentResponse])
async def list_appointments(
    date_from: Optional[date] = Query(None, description="Filter appointments from this date (inclusive)"),
    date_to: Optional[date] = Query(None, description="Filter appointments up to this date (inclusive)"),
    status_filter: Optional[str] = Query(None, alias="status", description="Filter by status"),
    search: Optional[str] = Query(None, description="Search in title, client_name, client_email"),
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """List all (non-deleted) appointments with optional filters."""
    filters = [Appointment.is_deleted == False]  # noqa: E712

    if date_from:
        filters.append(Appointment.appointment_date >= date_from)
    if date_to:
        filters.append(Appointment.appointment_date <= date_to)
    if status_filter:
        allowed = {"pending", "confirmed", "cancelled", "completed"}
        if status_filter not in allowed:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"status must be one of {allowed}",
            )
        filters.append(Appointment.status == status_filter)
    if search:
        term = f"%{search}%"
        filters.append(
            or_(
                Appointment.title.ilike(term),
                Appointment.client_name.ilike(term),
                Appointment.client_email.ilike(term),
            )
        )

    stmt = (
        select(Appointment)
        .where(and_(*filters))
        .order_by(Appointment.appointment_date.asc(), Appointment.appointment_time.asc())
        .offset(skip)
        .limit(limit)
    )
    result = await db.execute(stmt)
    appointments = result.scalars().all()
    return appointments


@router.post("", response_model=AppointmentResponse, status_code=status.HTTP_201_CREATED)
async def create_appointment(
    payload: AppointmentCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Create a new appointment and notify all admin users."""
    now = datetime.utcnow()
    appointment = Appointment(
        **payload.model_dump(),
        is_deleted=False,
        created_at=now,
        updated_at=now,
        created_by=current_user.id,
    )
    db.add(appointment)
    await db.flush()  # get appointment.id before commit

    await _create_admin_notification(
        db=db,
        message=(
            f"Nueva cita creada: '{appointment.title}' para {appointment.client_name} "
            f"el {appointment.appointment_date.strftime('%d/%m/%Y')} a las {appointment.appointment_time}."
        ),
        notification_type="appointment_created",
        appointment_id=appointment.id,
    )

    await db.commit()
    await db.refresh(appointment)
    return appointment


@router.get("/{appointment_id}", response_model=AppointmentResponse)
async def get_appointment(
    appointment_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Retrieve a single appointment by ID."""
    result = await db.execute(
        select(Appointment).where(
            Appointment.id == appointment_id,
            Appointment.is_deleted == False,  # noqa: E712
        )
    )
    appointment = result.scalar_one_or_none()
    if not appointment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Appointment with id {appointment_id} not found.",
        )
    return appointment


@router.put("/{appointment_id}", response_model=AppointmentResponse)
async def update_appointment(
    appointment_id: int,
    payload: AppointmentUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Update an existing appointment and notify admins of the change."""
    result = await db.execute(
        select(Appointment).where(
            Appointment.id == appointment_id,
            Appointment.is_deleted == False,  # noqa: E712
        )
    )
    appointment = result.scalar_one_or_none()
    if not appointment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Appointment with id {appointment_id} not found.",
        )

    update_data = payload.model_dump(exclude_unset=True)
    changed_fields: List[str] = []

    for field, value in update_data.items():
        if getattr(appointment, field) != value:
            setattr(appointment, field, value)
            changed_fields.append(field)

    if not changed_fields:
        return appointment  # nothing changed, skip DB write

    appointment.updated_at = datetime.utcnow()

    # Build human-readable summary of changes
    field_labels = {
        "title": "título",
        "description": "descripción",
        "client_name": "cliente",
        "client_email": "email",
        "client_phone": "teléfono",
        "appointment_date": "fecha",
        "appointment_time": "hora",
        "duration_minutes": "duración",
        "status": "estado",
        "notes": "notas",
    }
    changed_labels = [field_labels.get(f, f) for f in changed_fields]
    changes_summary = ", ".join(changed_labels)

    notification_type = (
        "appointment_status_changed"
        if "status" in changed_fields
        else "appointment_updated"
    )

    await _create_admin_notification(
        db=db,
        message=(
            f"Cita actualizada: '{appointment.title}' (ID {appointment.id}). "
            f"Campos modificados: {changes_summary}."
        ),
        notification_type=notification_type,
        appointment_id=appointment.id,
    )

    await db.commit()
    await db.refresh(appointment)
    return appointment


@router.delete("/{appointment_id}", status_code=status.HTTP_200_OK)
async def delete_appointment(
    appointment_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Soft-delete an appointment (sets is_deleted=True) and notify admins."""
    result = await db.execute(
        select(Appointment).where(
            Appointment.id == appointment_id,
            Appointment.is_deleted == False,  # noqa: E712
        )
    )
    appointment = result.scalar_one_or_none()
    if not appointment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Appointment with id {appointment_id} not found.",
        )

    appointment.is_deleted = True
    appointment.updated_at = datetime.utcnow()

    await _create_admin_notification(
        db=db,
        message=(
            f"Cita eliminada: '{appointment.title}' para {appointment.client_name} "
            f"el {appointment.appointment_date.strftime('%d/%m/%Y')} a las {appointment.appointment_time}."
        ),
        notification_type="appointment_deleted",
        appointment_id=appointment.id,
    )

    await db.commit()

    return {
        "ok": True,
        "message": f"Appointment {appointment_id} has been deleted.",
        "id": appointment_id,
    }