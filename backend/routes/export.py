"""Source-code export endpoint for the admin panel."""
from __future__ import annotations

import io
import os
import tarfile
from datetime import datetime

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse

from core import get_current_admin
from models import AuthMe

router = APIRouter()

# Folders / files we want in the export.
INCLUDE_ROOTS = ["backend", "frontend", "docs", "memory"]
INCLUDE_FILES = ["DOWNLOAD_README.md", ".gitignore"]

EXCLUDE_DIRS = {
    "node_modules", "__pycache__", ".venv", "build", "dist",
    ".cache", ".git", "test_reports", ".pytest_cache", ".next",
}
EXCLUDE_FILE_SUFFIXES = (".pyc",)
EXCLUDE_FILES_EXACT = {"yarn-error.log"}


def _should_skip(name: str, is_dir: bool) -> bool:
    base = os.path.basename(name)
    if is_dir and base in EXCLUDE_DIRS:
        return True
    if not is_dir:
        if base in EXCLUDE_FILES_EXACT:
            return True
        if any(base.endswith(suf) for suf in EXCLUDE_FILE_SUFFIXES):
            return True
    return False


def _build_tarball(root: str = "/app") -> bytes:
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w:gz") as tar:
        for entry in INCLUDE_FILES:
            p = os.path.join(root, entry)
            if os.path.isfile(p):
                tar.add(p, arcname=entry)
        for top in INCLUDE_ROOTS:
            top_path = os.path.join(root, top)
            if not os.path.isdir(top_path):
                continue
            for dirpath, dirnames, filenames in os.walk(top_path):
                # mutate dirnames in place to skip excluded sub-trees
                dirnames[:] = [d for d in dirnames if not _should_skip(d, True)]
                for fn in filenames:
                    if _should_skip(fn, False):
                        continue
                    full = os.path.join(dirpath, fn)
                    rel = os.path.relpath(full, root)
                    try:
                        tar.add(full, arcname=rel)
                    except (PermissionError, FileNotFoundError):
                        continue
    return buf.getvalue()


@router.get("/admin/export/source.tar.gz")
async def export_source(current: AuthMe = Depends(get_current_admin)):
    """Stream the full source bundle as `.tar.gz` (no node_modules / venv / __pycache__)."""
    data = _build_tarball()
    stamp = datetime.now().strftime("%Y-%m-%d")
    filename = f"party-pilot-source-{stamp}.tar.gz"
    return StreamingResponse(
        io.BytesIO(data),
        media_type="application/gzip",
        headers={
            "Content-Disposition": f"attachment; filename={filename}",
            "Content-Length": str(len(data)),
        },
    )


@router.get("/admin/export/info")
async def export_info(current: AuthMe = Depends(get_current_admin)):
    """Lightweight info endpoint: counts files + size without downloading."""
    data = _build_tarball()
    return {"size_bytes": len(data), "size_kb": round(len(data) / 1024, 1)}
