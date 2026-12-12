"""Playwright only. Refuse to reuse a running service."""

from pathlib import Path
from tempfile import TemporaryDirectory

import uvicorn
from app.main import create_app

with TemporaryDirectory() as tmp:
    uvicorn.run(
        create_app(Path(tmp) / "hub"),
        host="127.0.0.1",
        port=48731,
        proxy_headers=False,
        access_log=False,
        ws="none",
    )
