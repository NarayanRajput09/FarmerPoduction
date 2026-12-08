from pathlib import Path
import sys

# Ensure backend/ is importable when Vercel invokes root api/index.py
_backend_root = str(Path(__file__).resolve().parents[1] / "backend")
if _backend_root not in sys.path:
    sys.path.insert(0, _backend_root)

from app.main import app  # noqa: E402, F401
