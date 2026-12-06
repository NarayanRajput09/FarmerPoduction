from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import socketio

from app.api.v1.router import api_router
from app.core.config import settings
from app.core.database import Base, SessionLocal, engine
from app.core.seed import seed_database
from app.websockets.socket_manager import sio
import app.models  # noqa: F401

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Ensure schema exists and demo records are seeded idempotently
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


fastapi_app = FastAPI(
    title="KisanSlot API",
    description=(
        "KisanSlot – Smart Agricultural Procurement & Farmer Management Platform "
        "(SIH Problem Statement ID 26032). Full-stack multi-user API with atomic slot "
        "reservation, QR digital tokens, live queue management, and government adapter architecture."
    ),
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

fastapi_app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

fastapi_app.include_router(api_router)


@fastapi_app.get("/health", tags=["Health"])
def health_check():
    return {"status": "ok", "service": "kisanslot-backend"}


# Mount Socket.IO ASGI wrapper around FastAPI so both REST & Socket.IO run on one server
app = socketio.ASGIApp(sio, other_asgi_app=fastapi_app)
