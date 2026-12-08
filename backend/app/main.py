from contextlib import asynccontextmanager
import logging
from pathlib import Path
import threading

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
import socketio

from app.api.v1.router import api_router
from app.core.config import IS_VERCEL, settings
from app.core.database import Base, SessionLocal, engine
from app.core.seed import seed_database
from app.websockets.socket_manager import sio
import app.models  # noqa: F401

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)

_db_init_lock = threading.Lock()
_db_initialized = False


def ensure_db_initialized() -> None:
    """Create database tables and seed demo data once per process."""
    global _db_initialized
    if _db_initialized:
        return
    with _db_init_lock:
        if _db_initialized:
            return
        Base.metadata.create_all(bind=engine)
        db = SessionLocal()
        try:
            seed_database(db)
        finally:
            db.close()
        _db_initialized = True


@asynccontextmanager
async def lifespan(_app: FastAPI):
    ensure_db_initialized()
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

@fastapi_app.middleware("http")
async def _init_db_on_cold_start(request: Request, call_next):
    # Serverless runtimes (e.g., Vercel) may not always run ASGI lifespan on cold start
    if not _db_initialized:
        ensure_db_initialized()
    return await call_next(request)


# Register CORSMiddleware last so it executes outermost (handles OPTIONS preflight & error responses)
fastapi_app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_origin_regex=r"^https://.*\.vercel\.app$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


fastapi_app.include_router(api_router)


@fastapi_app.get("/health", tags=["Health"])
def health_check():
    return {"status": "ok", "service": "kisanslot-backend"}


# Serve built React SPA when frontend/dist exists (single-server & preview/deploy support)
FRONTEND_DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if (FRONTEND_DIST / "index.html").is_file():
    if (FRONTEND_DIST / "assets").is_dir():
        fastapi_app.mount(
            "/assets",
            StaticFiles(directory=str(FRONTEND_DIST / "assets")),
            name="frontend-assets",
        )

    @fastapi_app.get("/{full_path:path}", include_in_schema=False)
    def serve_frontend_spa(full_path: str):
        if (
            full_path == "api"
            or full_path.startswith("api/")
            or full_path == "socket.io"
            or full_path.startswith("socket.io/")
        ):
            raise HTTPException(status_code=404, detail="Not Found")

        dist_root = FRONTEND_DIST.resolve()
        if full_path:
            candidate = (dist_root / full_path).resolve()
            if candidate.is_relative_to(dist_root) and candidate.is_file():
                return FileResponse(candidate)

        return FileResponse(dist_root / "index.html")
else:

    @fastapi_app.get("/", tags=["Health"])
    def root_info():
        return {
            "status": "ok",
            "service": "kisanslot-backend",
            "docs": "/docs",
            "health": "/health",
        }


# Vercel serverless expects FastAPI directly (persistent Socket.IO websockets aren't supported there).
# Locally / on Render / Railway, mount Socket.IO ASGI wrapper around FastAPI.
app = fastapi_app if IS_VERCEL else socketio.ASGIApp(sio, other_asgi_app=fastapi_app)
