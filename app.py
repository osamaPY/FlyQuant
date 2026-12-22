"""The way in for a web host like Vercel, see DEPLOY.md. On your own computer: python -m uvicorn app:app --port 8791"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent / "backend"))

from flyquant.api import app  # noqa: E402

__all__ = ["app"]
