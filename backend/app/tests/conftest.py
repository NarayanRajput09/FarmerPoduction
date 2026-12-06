import os
from pathlib import Path
import sys
import tempfile

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(BACKEND_DIR))

# Use an isolated temporary SQLite file for tests so concurrent threads share the same DB file cleanly
_tmp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_tmp_db.close()
os.environ["DATABASE_URL"] = f"sqlite:///{Path(_tmp_db.name).as_posix()}"
os.environ["SEED_DEMO_DATA"] = "true"
os.environ["APP_ENV"] = "development"

from app.core.database import Base, SessionLocal, engine  # noqa: E402
from app.core.seed import seed_database  # noqa: E402
from app.main import fastapi_app  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def setup_test_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield
    engine.dispose()
    try:
        os.unlink(_tmp_db.name)
    except OSError:
        pass


@pytest.fixture()
def client():
    with TestClient(fastapi_app) as c:
        yield c
