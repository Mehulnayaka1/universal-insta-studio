#!/usr/bin/env python3
"""
FastAPI Backend + Static Server for Post Template Creator & Graphic Design Studio.
100% Free & Open-Source (Zero Paid APIs):
- 5-stage vision_pipeline: RapidOCR + Semantic Card/Button Detector + Hybrid Photo Frame Detector + LaMa ONNX Inpainting
- Team Style Ref Library CRUD (/api/templates) persisted in library/templates/
- Git Pull & Auto-Reload endpoints (/api/version, /api/git-status, /api/git-pull)
"""
import json
import os
import re
import subprocess
import time
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel

from vision_pipeline import analyze_design

ROOT = Path(__file__).resolve().parent
DIST_DIR = ROOT / "frontend" / "dist"
LIBRARY_DIR = ROOT / "library" / "templates"
LIBRARY_DIR.mkdir(parents=True, exist_ok=True)
PORT = int(os.environ.get("PORT", "8181"))

app = FastAPI(title="Post Template Creator & Graphic Design Assistant")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def run_git(args: List[str]):
    try:
        res = subprocess.run(
            ["git", *args],
            cwd=str(ROOT),
            capture_output=True,
            text=True,
            timeout=20,
        )
        return res.returncode, res.stdout.strip(), res.stderr.strip()
    except Exception as exc:
        return 1, "", str(exc)


def get_version_info():
    dist_index = DIST_DIR / "index.html"
    creator_path = ROOT / "creator.html"
    mtime = max(
        dist_index.stat().st_mtime if dist_index.exists() else 0,
        creator_path.stat().st_mtime if creator_path.exists() else 0,
    )
    _, commit, _ = run_git(["rev-parse", "--short", "HEAD"])
    return {"mtime": mtime, "commit": commit or "local"}


class AnalyzeRequest(BaseModel):
    imageBase64: str
    targetFrameCount: Optional[int] = None


class SaveTemplateRequest(BaseModel):
    id: Optional[str] = None
    name: str
    category: str = "Scanned Refs"
    tags: List[str] = []
    width: int = 1080
    height: int = 1080
    palette: List[str] = []
    thumbnail: Optional[str] = None
    templateJson: Dict[str, Any]


@app.get("/api/health")
def api_health():
    from vision_pipeline import get_lama, get_ocr
    return {
        "ok": True,
        "ocr": get_ocr() is not None,
        "lamaOnnx": get_lama() is not None,
        "templatesCount": len(list(LIBRARY_DIR.glob("*.json"))),
    }


@app.get("/api/version")
def api_version():
    return get_version_info()


@app.get("/api/git-status")
def api_git_status():
    _, branch, _ = run_git(["rev-parse", "--abbrev-ref", "HEAD"])
    _, commit, _ = run_git(["rev-parse", "--short", "HEAD"])
    _, status, _ = run_git(["status", "--porcelain"])
    return {"ok": True, "branch": branch or "main", "commit": commit or "local", "dirty": bool(status)}


@app.post("/api/git-pull")
def api_git_pull():
    before = get_version_info()
    code, out, err = run_git(["pull", "--rebase", "--autostash", "origin", "main"])
    after = get_version_info()
    if code != 0:
        return JSONResponse({"ok": False, "commit": after["commit"], "output": (out + "\n" + err).strip()}, status_code=500)
    return {"ok": True, "updated": before != after, "commit": after["commit"], "output": (out + "\n" + err).strip()}


@app.post("/api/self-update")
def api_self_update():
    """1-click server update: git pull, rebuild frontend if needed, and exit so systemd restarts."""
    code, out, err = run_git(["pull", "--rebase", "--autostash", "origin", "main"])
    if code != 0:
        return JSONResponse({"ok": False, "step": "git-pull", "output": (out + "\n" + err).strip()}, status_code=500)

    frontend_dir = ROOT / "frontend"
    if frontend_dir.exists():
        build = subprocess.run(
            ["npm", "run", "build"],
            cwd=str(frontend_dir),
            capture_output=True,
            text=True,
            timeout=180,
        )
        if build.returncode != 0:
            return JSONResponse({"ok": False, "step": "frontend-build", "output": build.stderr or build.stdout}, status_code=500)

    def _restart_later():
        time.sleep(0.8)
        os._exit(0)

    import threading
    threading.Thread(target=_restart_later, daemon=True).start()
    return {"ok": True, "restarting": True, "output": out or "Updated and restarting"}


@app.post("/api/analyze")
def api_analyze(req: AnalyzeRequest):
    try:
        return analyze_design(req.imageBase64, req.targetFrameCount)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Analysis failed: {exc}")


@app.get("/api/templates")
def api_list_templates():
    items = []
    for path in sorted(LIBRARY_DIR.glob("*.json"), key=lambda p: p.stat().st_mtime, reverse=True):
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
            items.append(data)
        except Exception:
            continue
    return {"ok": True, "templates": items}


@app.post("/api/templates")
def api_save_template(req: SaveTemplateRequest):
    raw_id = req.id or f"tpl_{int(time.time() * 1000)}"
    safe_id = re.sub(r"[^a-zA-Z0-9_-]", "_", raw_id)
    payload = {
        "id": safe_id,
        "name": req.name.strip() or "Untitled Template",
        "category": req.category.strip() or "Scanned Refs",
        "tags": req.tags,
        "width": req.width,
        "height": req.height,
        "palette": req.palette,
        "thumbnail": req.thumbnail,
        "templateJson": req.templateJson,
        "updatedAt": int(time.time()),
    }
    target = LIBRARY_DIR / f"{safe_id}.json"
    target.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    return {"ok": True, "template": payload}


@app.delete("/api/templates/{tpl_id}")
def api_delete_template(tpl_id: str):
    safe_id = re.sub(r"[^a-zA-Z0-9_-]", "_", tpl_id)
    target = LIBRARY_DIR / f"{safe_id}.json"
    if not target.exists():
        raise HTTPException(status_code=404, detail="Template not found")
    target.unlink()
    return {"ok": True, "id": safe_id}


ARCHIVED_FILE = ROOT / "library" / "archived_templates.json"


@app.get("/api/templates/archived")
def api_get_archived():
    if ARCHIVED_FILE.exists():
        try:
            return {"ok": True, "ids": json.loads(ARCHIVED_FILE.read_text(encoding="utf-8"))}
        except Exception:
            pass
    return {"ok": True, "ids": []}


@app.post("/api/templates/archived")
def api_set_archived(payload: Dict[str, Any]):
    ids = payload.get("ids", [])
    if not isinstance(ids, list):
        raise HTTPException(status_code=400, detail="ids must be a list")
    ARCHIVED_FILE.parent.mkdir(parents=True, exist_ok=True)
    ARCHIVED_FILE.write_text(json.dumps(ids, indent=2), encoding="utf-8")
    return {"ok": True, "ids": ids}


@app.get("/")
def serve_root():
    return FileResponse(ROOT / "index.html")


@app.get("/editor")
def serve_layer_editor():
    dist_index = DIST_DIR / "index.html"
    if dist_index.exists():
        return FileResponse(dist_index)
    return FileResponse(ROOT / "creator.html")


@app.get("/{filename:path}")
def serve_static(filename: str):
    if DIST_DIR.exists():
        dist_target = (DIST_DIR / filename).resolve()
        if str(dist_target).startswith(str(DIST_DIR)) and dist_target.is_file():
            return FileResponse(dist_target)
    target = (ROOT / filename).resolve()
    if str(target).startswith(str(ROOT)) and target.is_file():
        return FileResponse(target)
    dist_index = DIST_DIR / "index.html"
    if dist_index.exists() and "." not in Path(filename).name:
        return FileResponse(dist_index)
    raise HTTPException(status_code=404, detail="File not found")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=PORT, log_level="warning")
