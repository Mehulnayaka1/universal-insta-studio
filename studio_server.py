#!/usr/bin/env python3
"""
FastAPI Backend + Static Server for Universal Insta Studio & Post Template Creator.
100% Free & Open-Source (no paid APIs):
- RapidOCR (PaddleOCR ONNX) for text block detection + smart paragraph grouping
- Hybrid OpenCV Vision: 48x60 Gutter-Aware Segmenter + Canny RETR_TREE Rectangle/Tilt Detector
- OpenCV Shape/Button/Divider Detector
- OpenCV Telea Inpainting for clean background repair
- Target frame count re-checker (merges/splits to match user count N)
- Git Pull & Auto-Reload endpoints (/api/version, /api/git-status, /api/git-pull)
"""
import base64
import io
import os
import subprocess
from pathlib import Path
from typing import Optional

import cv2
import numpy as np
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from PIL import Image
from pydantic import BaseModel

ROOT = Path(__file__).resolve().parent
PORT = int(os.environ.get("PORT", "8181"))

app = FastAPI(title="Post Template Creator & Universal Insta Studio")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

_ocr_engine = None


def get_ocr():
    global _ocr_engine
    if _ocr_engine is None:
        try:
            from rapidocr_onnxruntime import RapidOCR
            _ocr_engine = RapidOCR()
        except Exception:
            _ocr_engine = False
    return _ocr_engine if _ocr_engine is not False else None


def run_git(args):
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
    index_path = ROOT / "index.html"
    creator_path = ROOT / "creator.html"
    mtime = max(
        index_path.stat().st_mtime if index_path.exists() else 0,
        creator_path.stat().st_mtime if creator_path.exists() else 0,
    )
    _, commit, _ = run_git(["rev-parse", "--short", "HEAD"])
    return {"mtime": mtime, "commit": commit or "local"}


class AnalyzeRequest(BaseModel):
    imageBase64: str
    targetFrameCount: Optional[int] = None


def rgb_to_hex(rgb):
    r, g, b = [max(0, min(255, int(v))) for v in rgb]
    return f"#{r:02x}{g:02x}{b:02x}"


def decode_data_url(data_url: str) -> np.ndarray:
    if "," in data_url:
        data_url = data_url.split(",", 1)[1]
    raw = base64.b64decode(data_url)
    pil_img = Image.open(io.BytesIO(raw)).convert("RGB")
    return cv2.cvtColor(np.array(pil_img), cv2.COLOR_RGB2BGR)


def encode_png_data_url(bgr_img: np.ndarray) -> str:
    rgb = cv2.cvtColor(bgr_img, cv2.COLOR_BGR2RGB)
    buf = io.BytesIO()
    Image.fromarray(rgb).save(buf, format="PNG")
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("utf-8")


def group_ocr_lines(raw_items, rgb, bg_rgb, W, H, is_dark):
    """Group nearby OCR lines into cohesive multi-line text blocks."""
    default_text_hex = "#faf7f2" if is_dark else "#1d1b18"
    lines = []
    for pts, txt, conf in raw_items:
        xs = [p[0] for p in pts]
        ys = [p[1] for p in pts]
        x0, y0, x1, y1 = int(min(xs)), int(min(ys)), int(max(xs)), int(max(ys))
        bw, bh = max(10, x1 - x0), max(10, y1 - y0)
        crop = rgb[max(0, y0):min(H, y1), max(0, x0):min(W, x1)]
        if crop.size > 0:
            diffs = np.linalg.norm(crop.astype(np.float32) - bg_rgb.astype(np.float32), axis=2)
            fg_pts = crop[diffs > 35]
            col_hex = rgb_to_hex(np.median(fg_pts, axis=0)) if len(fg_pts) > 5 else default_text_hex
        else:
            col_hex = default_text_hex
        lines.append({
            "x0": x0, "y0": y0, "x1": x1, "y1": y1,
            "w": bw, "h": bh, "txt": txt.strip(), "conf": float(conf), "color": col_hex
        })

    lines.sort(key=lambda l: (l["y0"], l["x0"]))
    groups = []
    for ln in lines:
        placed = False
        for g in groups:
            last = g[-1]
            v_gap = ln["y0"] - last["y1"]
            same_size = abs(ln["h"] - last["h"]) < max(12, last["h"] * 0.45)
            similar_x = (
                abs(ln["x0"] - last["x0"]) < W * 0.14
                or abs(((ln["x0"] + ln["x1"]) / 2) - ((last["x0"] + last["x1"]) / 2)) < W * 0.12
            )
            if -8 <= v_gap <= last["h"] * 0.85 and same_size and similar_x:
                g.append(ln)
                placed = True
                break
        if not placed:
            groups.append([ln])

    text_layers = []
    for g in groups:
        x0 = min(l["x0"] for l in g)
        y0 = min(l["y0"] for l in g)
        x1 = max(l["x1"] for l in g)
        y1 = max(l["y1"] for l in g)
        avg_h = sum(l["h"] for l in g) / len(g)
        content = "\n".join(l["txt"] for l in g)
        avg_conf = sum(l["conf"] for l in g) / len(g)
        font_size = max(18, min(110, int(avg_h * 0.78)))
        is_centered = abs(((x0 + x1) / 2) - W / 2) < W * 0.12
        text_layers.append({
            "id": f"text_{len(text_layers)+1}",
            "type": "text",
            "name": f"Text: {content[:18]}",
            "x": x0, "y": y0, "w": max(20, x1 - x0), "h": max(20, y1 - y0),
            "rotation": 0,
            "opacity": 1.0,
            "content": content,
            "fontFamily": "Cormorant Garamond" if not is_dark else "Playfair Display",
            "fontSize": font_size,
            "fontWeight": "700" if font_size > 40 else "500",
            "textAlign": "center" if is_centered else "left",
            "lineHeight": 1.3,
            "letterSpacing": 0,
            "color": g[0]["color"],
            "confidence": round(avg_conf, 2),
        })
    return text_layers


def adjust_frame_count(boxes, target_n: Optional[int], w: int, h: int):
    """Merge closest/smallest boxes or split widest boxes to match target_n."""
    if not target_n or target_n < 1:
        return boxes
    boxes = [dict(b) for b in boxes]
    while len(boxes) > target_n and len(boxes) > 1:
        smallest_idx = min(range(len(boxes)), key=lambda k: boxes[k]["w"] * boxes[k]["h"])
        smallest_area = boxes[smallest_idx]["w"] * boxes[smallest_idx]["h"]
        if smallest_area < (w * h) * 0.035:
            boxes.pop(smallest_idx)
            continue
        best_pair, best_dist = None, 1e18
        for i in range(len(boxes)):
            for j in range(i + 1, len(boxes)):
                ci_x = boxes[i]["x"] + boxes[i]["w"] / 2
                ci_y = boxes[i]["y"] + boxes[i]["h"] / 2
                cj_x = boxes[j]["x"] + boxes[j]["w"] / 2
                cj_y = boxes[j]["y"] + boxes[j]["h"] / 2
                dist = ((ci_x - cj_x) ** 2 + (ci_y - cj_y) ** 2) ** 0.5
                if dist < best_dist:
                    best_dist, best_pair = dist, (i, j)
        if best_pair:
            i, j = best_pair
            a, b = boxes[i], boxes[j]
            nx, ny = min(a["x"], b["x"]), min(a["y"], b["y"])
            nx2, ny2 = max(a["x"] + a["w"], b["x"] + b["w"]), max(a["y"] + a["h"], b["y"] + b["h"])
            merged = {
                "x": nx, "y": ny, "w": nx2 - nx, "h": ny2 - ny,
                "confidence": round(min(a["confidence"], b["confidence"]), 2),
                "hasBorder": a.get("hasBorder", False) or b.get("hasBorder", False),
                "tilt": 0,
            }
            for idx in sorted([i, j], reverse=True):
                boxes.pop(idx)
            boxes.append(merged)

    while len(boxes) < target_n and boxes:
        idx = max(range(len(boxes)), key=lambda k: boxes[k]["w"] * boxes[k]["h"])
        b = boxes.pop(idx)
        if b["w"] >= b["h"]:
            hw = b["w"] / 2 - 6
            boxes.append({**b, "w": max(20, hw), "confidence": 0.62})
            boxes.append({**b, "x": b["x"] + b["w"] / 2 + 6, "w": max(20, hw), "confidence": 0.62})
        else:
            hh = b["h"] / 2 - 6
            boxes.append({**b, "h": max(20, hh), "confidence": 0.62})
            boxes.append({**b, "y": b["y"] + b["h"] / 2 + 6, "h": max(20, hh), "confidence": 0.62})

    boxes.sort(key=lambda b: (b["y"], b["x"]))
    return boxes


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


@app.post("/api/analyze")
def api_analyze(req: AnalyzeRequest):
    try:
        bgr = decode_data_url(req.imageBase64)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid image: {exc}")

    H, W = bgr.shape[:2]
    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)

    # 1. Background estimation & k-means palette
    border_px = np.concatenate([
        rgb[:8, :].reshape(-1, 3), rgb[-8:, :].reshape(-1, 3),
        rgb[:, :8].reshape(-1, 3), rgb[:, -8:].reshape(-1, 3),
    ], axis=0)
    bg_rgb = np.median(border_px, axis=0)
    bg_hex = rgb_to_hex(bg_rgb)
    bg_lum = (0.299 * bg_rgb[0] + 0.587 * bg_rgb[1] + 0.114 * bg_rgb[2]) / 255.0
    is_dark = bg_lum < 0.44

    small = cv2.resize(rgb, (96, 96)).reshape(-1, 3).astype(np.float32)
    criteria = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 12, 1.0)
    _, _, centers = cv2.kmeans(small, 5, None, criteria, 3, cv2.KMEANS_PP_CENTERS)
    palette = [rgb_to_hex(c) for c in centers]

    # 2. OCR Text Detection (RapidOCR / PaddleOCR ONNX) + Paragraph Grouping
    text_layers = []
    inpaint_mask = np.zeros((H, W), dtype=np.uint8)
    ocr = get_ocr()
    if ocr is not None:
        result, _ = ocr(rgb)
        if result:
            text_layers = group_ocr_lines(result, rgb, bg_rgb, W, H, is_dark)
            for tl in text_layers:
                cv2.rectangle(
                    inpaint_mask,
                    (max(0, tl["x"] - 4), max(0, tl["y"] - 4)),
                    (min(W, tl["x"] + tl["w"] + 4), min(H, tl["y"] + tl["h"] + 4)),
                    255, -1,
                )

    # Mask out OCR text before detecting photo frames & shapes
    grid_bgr = bgr.copy()
    for tl in text_layers:
        cv2.rectangle(
            grid_bgr,
            (max(0, tl["x"] - 2), max(0, tl["y"] - 2)),
            (min(W, tl["x"] + tl["w"] + 2), min(H, tl["y"] + tl["h"] + 2)),
            tuple(int(v) for v in bg_rgb[::-1]), -1,
        )
    grid_rgb = cv2.cvtColor(grid_bgr, cv2.COLOR_BGR2RGB)

    # 3A. Signal A: 48x60 Gutter-Aware Photo Variance Segmenter
    gw, gh = 48, 60
    rs = cv2.resize(grid_rgb, (gw * 4, gh * 4))
    hsv = cv2.cvtColor(rs, cv2.COLOR_RGB2HSV)
    cell_photo = np.zeros((gh, gw), dtype=np.uint8)

    for gy in range(gh):
        for gx in range(gw):
            patch = rs[gy*4:(gy+1)*4, gx*4:(gx+1)*4].astype(np.float32)
            p_hsv = hsv[gy*4:(gy+1)*4, gx*4:(gx+1)*4]
            lum = 0.299 * patch[:,:,0] + 0.587 * patch[:,:,1] + 0.114 * patch[:,:,2]
            v = float(np.var(lum)) / (255.0 * 255.0)
            avg_s = float(np.mean(p_hsv[:,:,1])) / 255.0
            is_white = (patch[:,:,0] > 228) & (patch[:,:,1] > 228) & (patch[:,:,2] > 228)
            is_bg = np.sum(np.abs(patch - bg_rgb.astype(np.float32)), axis=2) < 34
            sep_frac = float(np.mean(is_white | is_bg))
            if sep_frac < 0.25 and (v > 0.004 or (avg_s > 0.28 and np.mean(lum) < 224)):
                cell_photo[gy, gx] = 1

    num_labels, _, stats, _ = cv2.connectedComponentsWithStats(cell_photo, connectivity=4)
    photo_boxes = []
    for lbl in range(1, num_labels):
        cx, cy, cw_c, ch_c, area = stats[lbl]
        if area < 20:
            continue
        bw = int((cw_c / gw) * W)
        bh = int((ch_c / gh) * H)
        if bw < W * 0.06 or bh < H * 0.06:
            continue
        photo_boxes.append({
            "x": int((cx / gw) * W),
            "y": int((cy / gh) * H),
            "w": bw,
            "h": bh,
            "confidence": 0.92 if area > 45 else 0.65,
            "hasBorder": True,
            "tilt": 0,
        })

    # 3B. Signal B: OpenCV Canny RETR_TREE Rectangle/Tilt Detector (catches crisp bordered frames & tilted cards)
    gray = cv2.cvtColor(grid_bgr, cv2.COLOR_BGR2GRAY)
    edges = cv2.Canny(cv2.GaussianBlur(gray, (5, 5), 0), 35, 115)
    contours, _ = cv2.findContours(edges, cv2.RETR_TREE, cv2.CHAIN_APPROX_SIMPLE)
    for cnt in contours:
        area = cv2.contourArea(cnt)
        if area < (W * H) * 0.03 or area > (W * H) * 0.85:
            continue
        rect = cv2.minAreaRect(cnt)
        (rcx, rcy), (rw, rh), angle = rect
        if rw < 40 or rh < 40:
            continue
        if rw < rh and abs(angle) > 45:
            rw, rh = rh, rw
            angle = angle + 90 if angle < 0 else angle - 90
        if abs(angle) > 28 or (area / max(1.0, rw * rh)) < 0.72:
            continue
        bx, by, bw, bh = max(0, int(rcx - rw / 2)), max(0, int(rcy - rh / 2)), int(rw), int(rh)
        # Only add if it doesn't heavily overlap an existing box (or refine tilt if it matches one!)
        matched = False
        for pb in photo_boxes:
            ix = max(0, min(bx + bw, pb["x"] + pb["w"]) - max(bx, pb["x"]))
            iy = max(0, min(by + bh, pb["y"] + pb["h"]) - max(by, pb["y"]))
            inter = ix * iy
            if inter / max(1, min(bw * bh, pb["w"] * pb["h"])) > 0.55:
                if abs(angle) > 0.8 and pb.get("tilt", 0) == 0:
                    pb["tilt"] = round(float(angle), 1)
                matched = True
                break
        if not matched:
            photo_boxes.append({
                "x": bx, "y": by, "w": bw, "h": bh,
                "confidence": 0.84, "hasBorder": True, "tilt": round(float(angle), 1),
            })

    photo_boxes = adjust_frame_count(photo_boxes, req.targetFrameCount, W, H)

    photo_layers = []
    for idx, b in enumerate(photo_boxes):
        photo_layers.append({
            "id": f"photo_{idx+1}",
            "type": "photo",
            "name": f"Photo Frame {idx+1}",
            "x": int(b["x"]), "y": int(b["y"]), "w": int(b["w"]), "h": int(b["h"]),
            "rotation": float(b.get("tilt", 0)),
            "opacity": 1.0,
            "hasBorder": bool(b.get("hasBorder", True)),
            "borderColor": "#ffffff",
            "confidence": float(b.get("confidence", 0.85)),
        })
        cv2.rectangle(
            inpaint_mask,
            (max(0, int(b["x"]) - 4), max(0, int(b["y"]) - 4)),
            (min(W, int(b["x"] + b["w"]) + 4), min(H, int(b["y"] + b["h"]) + 4)),
            255, -1,
        )

    # 4. Background Repair (OpenCV Telea Inpainting)
    clean_bgr = cv2.inpaint(bgr, inpaint_mask, 5, cv2.INPAINT_TELEA)
    clean_bg_url = encode_png_data_url(clean_bgr)

    engine_label = "FastAPI + RapidOCR + Hybrid OpenCV" if ocr is not None else "FastAPI + Hybrid OpenCV (Install rapidocr-onnxruntime for OCR)"
    return {
        "ok": True,
        "engine": engine_label,
        "canvas": {"width": W, "height": H},
        "backgroundColor": bg_hex,
        "isDark": bool(is_dark),
        "palette": palette,
        "cleanBgBase64": clean_bg_url,
        "layers": photo_layers + text_layers,
    }


@app.get("/")
def serve_root():
    return FileResponse(ROOT / "index.html")


@app.get("/{filename:path}")
def serve_static(filename: str):
    target = (ROOT / filename).resolve()
    if not str(target).startswith(str(ROOT)) or not target.is_file():
        raise HTTPException(status_code=404, detail="File not found")
    return FileResponse(target)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=PORT, log_level="warning")
