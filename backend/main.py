import asyncio
import logging
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.interval import IntervalTrigger
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from passlib.context import CryptContext
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import Base, async_session_maker, engine
from app.models import Appointment, Notification, NotificationStatus, NotificationType, User
from app.routers import appointments, auth, notifications

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
scheduler = AsyncIOScheduler(timezone="UTC")


async def create_tables() -> None:
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    logger.info("Database tables created successfully")


async def seed_admin_user() -> None:
    async with async_session_maker() as session:
        result = await session.execute(select(User).where(User.username == "admin"))
        existing_admin = result.scalar_one_or_none()

        if existing_admin is None:
            hashed_password = pwd_context.hash("test123")
            admin_user = User(
                username="admin",
                email="admin@agenda.local",
                hashed_password=hashed_password,
                full_name="Administrator",
                is_active=True,
                is_admin=True,
            )
            session.add(admin_user)
            await session.commit()
            logger.info("Admin user created: username=admin, password=test123")
        else:
            logger.info("Admin user already exists, skipping seed")


async def check_upcoming_appointments() -> None:
    """Check for appointments starting in ~15 minutes and create reminder notifications."""
    now = datetime.now(timezone.utc)
    window_start = now + timedelta(minutes=14)
    window_end = now + timedelta(minutes=16)

    async with async_session_maker() as session:
        try:
            result = await session.execute(
                select(Appointment).where(
                    Appointment.start_time >= window_start,
                    Appointment.start_time <= window_end,
                    Appointment.is_cancelled == False,
                )
            )
            upcoming = result.scalars().all()

            for appointment in upcoming:
                existing = await session.execute(
                    select(Notification).where(
                        Notification.appointment_id == appointment.id,
                        Notification.notification_type == NotificationType.REMINDER,
                    )
                )
                if existing.scalar_one_or_none() is not None:
                    continue

                notification = Notification(
                    user_id=appointment.user_id,
                    appointment_id=appointment.id,
                    notification_type=NotificationType.REMINDER,
                    status=NotificationStatus.PENDING,
                    title="Recordatorio de cita",
                    message=(
                        f"Tienes una cita programada en 15 minutos: "
                        f'"{appointment.title}" a las '
                        f"{appointment.start_time.astimezone(timezone.utc).strftime('%H:%M UTC')}."
                    ),
                )
                session.add(notification)
                logger.info(
                    "Reminder notification created for appointment %s (user %s)",
                    appointment.id,
                    appointment.user_id,
                )

            await session.commit()

        except Exception as exc:
            logger.error("Error checking upcoming appointments: %s", exc)
            await session.rollback()


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Starting up Appointment Scheduler API...")

    await create_tables()
    await seed_admin_user()

    scheduler.add_job(
        check_upcoming_appointments,
        trigger=IntervalTrigger(minutes=1),
        id="appointment_reminder_check",
        name="Check upcoming appointments for reminders",
        replace_existing=True,
        max_instances=1,
        misfire_grace_time=30,
    )
    scheduler.start()
    logger.info("APScheduler started — checking reminders every 1 minute")

    yield

    logger.info("Shutting down...")
    scheduler.shutdown(wait=False)
    await engine.dispose()
    logger.info("Shutdown complete")


app = FastAPI(
    title="Appointment Scheduler API",
    description="API para gestión de citas con notificaciones",
    version="1.0.0",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://agenda.localhost",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/api/auth", tags=["Authentication"])
app.include_router(appointments.router, prefix="/api/appointments", tags=["Appointments"])
app.include_router(notifications.router, prefix="/api/notifications", tags=["Notifications"])


@app.get("/api/health", tags=["Health"])
async def health_check():
    return {
        "status": "healthy",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "service": "appointment-scheduler-api",
        "version": "1.0.0",
    }


@app.get("/", include_in_schema=False)
async def root():
    return {"message": "Appointment Scheduler API", "docs": "/api/docs"}