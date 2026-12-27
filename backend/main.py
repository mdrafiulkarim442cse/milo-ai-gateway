"""Vercel FastAPI preset entrypoint.

Vercel's FastAPI framework preset looks for an ASGI ``app`` in a top-level
``main.py`` (or ``app.py``/``index.py``) at the project root and routes every
path to it, preserving the original path. Keep this re-export thin; the real
application lives in ``app/main.py``.
"""
from app.main import app  # noqa: F401
