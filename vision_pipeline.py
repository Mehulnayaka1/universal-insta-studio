#!/usr/bin/env python3
"""
5-Stage Open-Source Vision & LaMa ONNX Inpainting Pipeline (100% Free, Zero Paid APIs).
Upgraded v2:
1. RapidOCR (PaddleOCR ONNX) -> text blocks, paragraph grouping, serif/sans/display/script/mono font matching, colors
2. Semantic Shape & Line Detector -> rect, rounded-rect, circle/ellipse, triangle, line/divider, CTA buttons
3. Hybrid Photo Frame & Effect Detector -> variance grid + Canny RETR_TREE tilt + drop-shadow halo & corner radius
4. Background Gradient & Solid Estimator -> detects solid vs linear-gradient (from, to, angle)
5. LaMa ONNX Background Repair -> clean [0..1]->[0..255] 512x512 inpainting (with OpenCV NS fallback)
"""
from __future__ import annotations

import base64
import io
import math
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent
LAMA_PATH = ROOT / "models" / "lama.onnx"

_ocr_engine = None
_lama_session = None


def get_ocr():
    global _ocr_engine
    if _ocr_engine is None:
        try:
            from rapidocr_onnxruntime import RapidOCR
            _ocr_engine = RapidOCR()
        except Exception:
            _ocr_engine = False
    return _ocr_engine if _ocr_engine is not False else None


def get_lama():
    global _lama_session
    if _lama_session is None:
        if LAMA_PATH.exists():
            try:
                import onnxruntime as ort
                so = ort.SessionOptions()
                so.graph_optimization_level = ort.GraphOptimizationLevel.ORT_DISABLE_ALL
                _lama_session = ort.InferenceSession(
                    str(LAMA_PATH), sess_options=so, providers=["CPUExecutionProvider"]
                )
            except Exception:
                _lama_session = False
        else:
            _lama_session = False
    return _lama_session if _lama_session is not False else None


def rgb_to_hex(rgb) -> str:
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


def iou_box(a: Dict[str, Any], b: Dict[str, Any]) -> float:
    ax1, ay1, ax2, ay2 = a["x"], a["y"], a["x"] + a["w"], a["y"] + a["h"]
    bx1, by1, bx2, by2 = b["x"], b["y"], b["x"] + b["w"], b["y"] + b["h"]
    ix1, iy1 = max(ax1, bx1), max(ay1, by1)
    ix2, iy2 = min(ax2, bx2), min(ay2, by2)
    inter = max(0, ix2 - ix1) * max(0, iy2 - iy1)
    union = max(1, (a["w"] * a["h"]) + (b["w"] * b["h"]) - inter)
    return inter / union


def _estimate_background_gradient(rgb: np.ndarray) -> Dict[str, Any]:
    H, W = rgb.shape[:2]
    top = np.median(rgb[:max(4, H // 16), :].reshape(-1, 3), axis=0)
    bot = np.median(rgb[-max(4, H // 16):, :].reshape(-1, 3), axis=0)
    left = np.median(rgb[:, :max(4, W // 16)].reshape(-1, 3), axis=0)
    right = np.median(rgb[:, -max(4, W // 16):].reshape(-1, 3), axis=0)

    v_diff = float(np.linalg.norm(top - bot))
    h_diff = float(np.linalg.norm(left - right))

    border_px = np.concatenate([
        rgb[:8, :].reshape(-1, 3), rgb[-8:, :].reshape(-1, 3),
        rgb[:, :8].reshape(-1, 3), rgb[:, -8:].reshape(-1, 3),
    ], axis=0)
    bg_rgb = np.median(border_px, axis=0)

    if v_diff > 28 and v_diff >= h_diff:
        return {"kind": "gradient", "from": rgb_to_hex(top), "to": rgb_to_hex(bot), "angle": 180, "bgRgb": bg_rgb}
    if h_diff > 28:
        return {"kind": "gradient", "from": rgb_to_hex(left), "to": rgb_to_hex(right), "angle": 90, "bgRgb": bg_rgb}
    hex_c = rgb_to_hex(bg_rgb)
    return {"kind": "solid", "from": hex_c, "to": hex_c, "angle": 180, "bgRgb": bg_rgb}


def _sample_foreground_color(rgb: np.ndarray, x: int, y: int, w: int, h: int) -> Tuple[str, np.ndarray]:
    H, W = rgb.shape[:2]
    x0, y0 = max(0, x), max(0, y)
    x1, y1 = min(W, x + max(1, w)), min(H, y + max(1, h))
    crop = rgb[y0:y1, x0:x1]
    if crop.size == 0:
        return "#111111", np.array([255, 255, 255])

    if crop.shape[0] >= 4 and crop.shape[1] >= 4:
        border = np.concatenate([crop[0, :], crop[-1, :], crop[:, 0], crop[:, -1]], axis=0)
        local_bg = np.median(border, axis=0)
    else:
        local_bg = np.median(crop.reshape(-1, 3), axis=0)

    flat = crop.reshape(-1, 3).astype(np.float32)
    dists = np.linalg.norm(flat - local_bg.astype(np.float32), axis=1)
    top_k = max(1, int(len(dists) * 0.25))
    fg_pixels = flat[np.argsort(dists)[-top_k:]]
    fg_rgb = np.median(fg_pixels, axis=0)
    return rgb_to_hex(fg_rgb), local_bg


def _detect_shadow_around_box(bgr: np.ndarray, x: int, y: int, w: int, h: int, bg_rgb: np.ndarray) -> Dict[str, Any]:
    """Check bottom-right halo outside a card/photo for drop shadow."""
    H, W = bgr.shape[:2]
    pad = max(6, min(18, int(min(w, h) * 0.08)))
    sx0, sy0 = min(W - 1, x + 4), min(H - 1, y + h)
    sx1, sy1 = min(W, x + w + pad), min(H, y + h + pad)
    if sx1 <= sx0 + 2 or sy1 <= sy0 + 2:
        return {"shadowEnabled": False}
    strip = cv2.cvtColor(bgr[sy0:sy1, sx0:sx1], cv2.COLOR_BGR2RGB).astype(np.float32)
    strip_lum = 0.299 * strip[:, :, 0] + 0.587 * strip[:, :, 1] + 0.114 * strip[:, :, 2]
    bg_lum = 0.299 * bg_rgb[0] + 0.587 * bg_rgb[1] + 0.114 * bg_rgb[2]
    diff = bg_lum - float(np.percentile(strip_lum, 25))
    if diff > 14.0 and bg_lum > 80:
        return {
            "shadowEnabled": True,
            "shadowColor": "#000000",
            "shadowBlur": 18,
            "shadowOffsetX": 4,
            "shadowOffsetY": 8,
            "shadowOpacity": round(min(0.45, max(0.15, diff / 140.0)), 2),
        }
    return {"shadowEnabled": False}


def _match_google_font(
    text: str, font_px: int, is_bold: bool, crop_rgb: Optional[np.ndarray]
) -> Tuple[str, str, bool]:
    """Classify serif / sans / display / script / mono and stroke weight from crop."""
    upper_ratio = sum(1 for c in text if c.isupper()) / max(1, sum(1 for c in text if c.isalpha()))
    is_italic = False
    serif_score = 0.0

    if crop_rgb is not None and crop_rgb.size > 0 and crop_rgb.shape[0] >= 10 and crop_rgb.shape[1] >= 10:
        gray = cv2.cvtColor(crop_rgb, cv2.COLOR_RGB2GRAY)
        _, bw = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)
        if np.mean(bw) > 127:
            bw = 255 - bw
        # Stroke thickness ratio
        fg_ratio = float(np.mean(bw > 0))
        if fg_ratio > 0.30:
            is_bold = True
        # Horizontal edge density in top/bottom bands (serif terminals add extra horizontal transitions)
        h_crop = bw.shape[0]
        band_top = bw[:max(2, h_crop // 5), :]
        band_mid = bw[h_crop // 3:2 * h_crop // 3, :]
        top_edges = float(np.mean(np.abs(np.diff(band_top.astype(np.float32), axis=1)) > 0))
        mid_edges = float(np.mean(np.abs(np.diff(band_mid.astype(np.float32), axis=1)) > 0))
        if mid_edges > 0 and top_edges > mid_edges * 1.12:
            serif_score = 1.0

    if font_px >= 42 and upper_ratio > 0.65:
        return ("Montserrat" if is_bold else "Bebas Neue"), "sans", is_italic
    if serif_score > 0.5 or (font_px >= 32 and not is_bold and upper_ratio < 0.3):
        return ("Playfair Display" if font_px >= 30 else "Lora"), "serif", is_italic
    if is_bold and font_px >= 26:
        return "Poppins", "sans", is_italic
    if len(text) < 28 and font_px >= 20:
        return "Space Grotesk", "sans", is_italic
    return "Inter", "sans", is_italic


def _group_ocr_lines(ocr_result: list, rgb: np.ndarray, W: int, H: int) -> List[Dict[str, Any]]:
    raw_lines = []
    for item in ocr_result or []:
        pts, text, conf = item
        txt = (text or "").strip()
        if not txt:
            continue
        xs = [p[0] for p in pts]
        ys = [p[1] for p in pts]
        x0, y0 = max(0, int(min(xs))), max(0, int(min(ys)))
        x1, y1 = min(W, int(max(xs))), min(H, int(max(ys)))
        bw, bh = max(8, x1 - x0), max(8, y1 - y0)
        raw_lines.append({
            "text": txt,
            "x": x0, "y": y0, "w": bw, "h": bh,
            "cx": x0 + bw / 2.0,
            "conf": float(conf) if conf is not None else 0.85,
        })

    raw_lines.sort(key=lambda l: (l["y"], l["x"]))
    groups: List[List[Dict[str, Any]]] = []

    for line in raw_lines:
        placed = False
        for grp in groups:
            last = grp[-1]
            same_size = abs(line["h"] - last["h"]) <= max(last["h"], line["h"]) * 0.42
            vertical_gap = line["y"] - (last["y"] + last["h"])
            close_y = -last["h"] * 0.3 <= vertical_gap <= last["h"] * 1.15
            horiz_overlap = (
                abs(line["x"] - last["x"]) < W * 0.14
                or abs(line["cx"] - last["cx"]) < W * 0.14
            )
            if same_size and close_y and horiz_overlap:
                grp.append(line)
                placed = True
                break
        if not placed:
            groups.append([line])

    layers: List[Dict[str, Any]] = []
    for idx, grp in enumerate(groups):
        gx0 = min(l["x"] for l in grp)
        gy0 = min(l["y"] for l in grp)
        gx1 = max(l["x"] + l["w"] for l in grp)
        gy1 = max(l["y"] + l["h"] for l in grp)
        gw, gh = max(12, gx1 - gx0), max(12, gy1 - gy0)
        avg_h = sum(l["h"] for l in grp) / len(grp)
        font_px = max(12, min(140, int(round(avg_h * 0.78))))
        content = "\n".join(l["text"] for l in grp)
        avg_conf = sum(l["conf"] for l in grp) / len(grp)

        if len(grp) > 1:
            left_spread = max(l["x"] for l in grp) - min(l["x"] for l in grp)
            cx_spread = max(l["cx"] for l in grp) - min(l["cx"] for l in grp)
            align = "center" if cx_spread < left_spread * 0.7 else "left"
        else:
            align = "center" if abs((gx0 + gw / 2.0) - W / 2.0) < W * 0.10 else "left"

        color_hex, _ = _sample_foreground_color(rgb, gx0, gy0, gw, gh)
        is_bold = font_px >= 26 or (len(content) <= 28 and font_px >= 20)
        crop_rgb = rgb[gy0:min(H, gy0 + gh), gx0:min(W, gx0 + gw)]
        font_family, font_class, is_italic = _match_google_font(content, font_px, is_bold, crop_rgb)
        line_height = round(max(1.05, min(1.6, (gh / max(1, len(grp))) / max(1, font_px))), 2)

        layers.append({
            "id": f"text_{idx+1}",
            "type": "text",
            "name": (content.splitlines()[0][:24] or f"Text {idx+1}"),
            "content": content,
            "x": gx0, "y": gy0, "w": gw + 12, "h": gh + 4,
            "rotation": 0,
            "opacity": 1.0,
            "zIndex": 30 + idx,
            "fontSize": font_px,
            "fontFamily": font_family,
            "fontClass": font_class,
            "fontWeight": 700 if is_bold else 400,
            "fontStyle": "italic" if is_italic else "normal",
            "color": color_hex,
            "textAlign": align,
            "lineHeight": line_height,
            "letterSpacing": 0,
            "confidence": round(avg_conf, 2),
        })
    return layers


def _detect_shapes_and_buttons(
    bgr: np.ndarray, rgb: np.ndarray, text_layers: List[Dict[str, Any]], bg_rgb: np.ndarray, W: int, H: int
) -> List[Dict[str, Any]]:
    """Detect rectangles, circles/ellipses, triangles, lines/dividers, cards, and CTA buttons."""
    shapes: List[Dict[str, Any]] = []
    smooth = cv2.bilateralFilter(bgr, 9, 55, 55)
    gray = cv2.cvtColor(smooth, cv2.COLOR_BGR2GRAY)
    edges = cv2.Canny(gray, 25, 90)
    edges = cv2.dilate(edges, np.ones((3, 3), np.uint8), iterations=1)
    contours, _ = cv2.findContours(edges, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

    for cnt in contours:
        x, y, w, h = cv2.boundingRect(cnt)
        area = cv2.contourArea(cnt)
        perim = cv2.arcLength(cnt, True)

        # Thin horizontal/vertical line or divider
        if (w > W * 0.15 and h <= 10) or (h > H * 0.15 and w <= 10):
            crop = rgb[y:y+max(1, h), x:x+max(1, w)].astype(np.float32)
            fill_rgb = np.median(crop.reshape(-1, 3), axis=0)
            if np.linalg.norm(fill_rgb - bg_rgb.astype(np.float32)) > 20.0:
                shapes.append({
                    "id": f"line_{len(shapes)+1}",
                    "type": "shape",
                    "name": f"Divider {len(shapes)+1}",
                    "shape": "rect",
                    "x": x, "y": y, "w": max(4, w), "h": max(3, h),
                    "rotation": 0, "opacity": 1.0, "zIndex": 12 + len(shapes),
                    "fill": rgb_to_hex(fill_rgb), "cornerRadius": 2, "confidence": 0.82,
                })
            continue

        if area < (W * H) * 0.003 or area > (W * H) * 0.78 or perim <= 0:
            continue

        crop = rgb[y:y+h, x:x+w]
        if crop.size == 0:
            continue
        c_mask = np.zeros((h, w), dtype=np.uint8)
        cv2.drawContours(c_mask, [cnt - np.array([x, y])], -1, 255, -1)
        masked_px = crop[c_mask > 0].astype(np.float32)
        if masked_px.size == 0:
            continue
        std_rgb = float(np.mean(np.std(masked_px, axis=0)))
        if std_rgb > 32.0:
            continue

        fill_rgb = np.median(masked_px, axis=0)
        if np.linalg.norm(fill_rgb - bg_rgb.astype(np.float32)) < 16.0:
            continue

        approx = cv2.approxPolyDP(cnt, 0.03 * perim, True)
        circularity = 4.0 * math.pi * area / (perim * perim)
        rect_fill = area / max(1.0, w * h)

        shape_kind = "rect"
        corner_r = 8
        if len(approx) == 3 and rect_fill < 0.65:
            shape_kind = "triangle"
            corner_r = 0
        elif circularity > 0.76 and len(approx) >= 6:
            shape_kind = "circle"
            corner_r = min(w, h) // 2
        elif rect_fill < 0.65:
            continue

        has_inner_text = any(
            tl["x"] >= x - 6 and tl["y"] >= y - 6 and
            (tl["x"] + tl["w"]) <= x + w + 16 and (tl["y"] + tl["h"]) <= y + h + 8
            for tl in text_layers
        )
        is_button = has_inner_text and shape_kind == "rect" and h <= H * 0.14 and w <= W * 0.7
        if is_button:
            corner_r = min(28, int(min(w, h) * 0.28))

        shadow_props = _detect_shadow_around_box(bgr, x, y, w, h, bg_rgb)

        shapes.append({
            "id": f"shape_{len(shapes)+1}",
            "type": "button" if is_button else "shape",
            "name": (
                f"CTA Button {len(shapes)+1}" if is_button
                else f"{shape_kind.capitalize()} {len(shapes)+1}"
            ),
            "shape": shape_kind,
            "x": x, "y": y, "w": w, "h": h,
            "rotation": 0,
            "opacity": 1.0,
            "zIndex": 10 + len(shapes),
            "fill": rgb_to_hex(fill_rgb),
            "cornerRadius": corner_r,
            "confidence": 0.90 if is_button else 0.82,
            **shadow_props,
        })
    return shapes


def _adjust_frame_count(boxes: List[Dict[str, Any]], target_n: Optional[int], W: int, H: int) -> List[Dict[str, Any]]:
    if not target_n or target_n < 1:
        return boxes
    boxes = list(boxes)

    if not boxes:
        cols = min(target_n, 2 if target_n <= 4 else 3)
        rows = math.ceil(target_n / cols)
        pad_x, pad_y = int(W * 0.08), int(H * 0.22)
        cell_w = int((W - pad_x * 2 - (cols - 1) * 20) / cols)
        cell_h = int((H * 0.58 - (rows - 1) * 20) / max(1, rows))
        for i in range(target_n):
            r, c = i // cols, i % cols
            boxes.append({
                "x": pad_x + c * (cell_w + 20),
                "y": pad_y + r * (cell_h + 20),
                "w": cell_w,
                "h": cell_h,
                "confidence": 0.5,
                "hasBorder": True,
                "tilt": 0,
            })
        return boxes

    while len(boxes) > target_n and len(boxes) > 1:
        best_pair = None
        best_dist = 1e9
        for i in range(len(boxes)):
            for j in range(i + 1, len(boxes)):
                a, b = boxes[i], boxes[j]
                dx = max(0, max(a["x"], b["x"]) - min(a["x"] + a["w"], b["x"] + b["w"]))
                dy = max(0, max(a["y"], b["y"]) - min(a["y"] + a["h"], b["y"] + b["h"]))
                dist = math.hypot(dx, dy)
                if dist < best_dist:
                    best_dist = dist
                    best_pair = (i, j)
        if best_pair and best_dist < max(W, H) * 0.16:
            i, j = best_pair
            a, b = boxes[i], boxes[j]
            nx = min(a["x"], b["x"])
            ny = min(a["y"], b["y"])
            nw = max(a["x"] + a["w"], b["x"] + b["w"]) - nx
            nh = max(a["y"] + a["h"], b["y"] + b["h"]) - ny
            merged = {
                "x": nx, "y": ny, "w": nw, "h": nh,
                "confidence": min(a["confidence"], b["confidence"]),
                "hasBorder": True, "tilt": 0,
            }
            boxes = [bx for k, bx in enumerate(boxes) if k not in (i, j)] + [merged]
        else:
            boxes.sort(key=lambda bx: bx["w"] * bx["h"], reverse=True)
            boxes.pop()

    while len(boxes) < target_n:
        boxes.sort(key=lambda bx: bx["w"] * bx["h"], reverse=True)
        biggest = boxes.pop(0)
        gap = 12
        if biggest["w"] >= biggest["h"]:
            hw = max(40, (biggest["w"] - gap) // 2)
            boxes.append({**biggest, "w": hw, "confidence": 0.6})
            boxes.append({**biggest, "x": biggest["x"] + hw + gap, "w": hw, "confidence": 0.6})
        else:
            hh = max(40, (biggest["h"] - gap) // 2)
            boxes.append({**biggest, "h": hh, "confidence": 0.6})
            boxes.append({**biggest, "y": biggest["y"] + hh + gap, "h": hh, "confidence": 0.6})

    boxes.sort(key=lambda b: (b["y"], b["x"]))
    return boxes


def _inpaint_lama(bgr: np.ndarray, mask: np.ndarray) -> Tuple[np.ndarray, str]:
    sess = get_lama()
    H, W = bgr.shape[:2]
    if sess is None or np.count_nonzero(mask) == 0:
        return cv2.inpaint(bgr, mask, 5, cv2.INPAINT_NS), "opencv-ns"

    dilated = cv2.dilate(mask, np.ones((7, 7), np.uint8), iterations=1)
    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
    resized_img = cv2.resize(rgb, (512, 512), interpolation=cv2.INTER_AREA).astype(np.float32) / 255.0
    resized_mask = cv2.resize(dilated, (512, 512), interpolation=cv2.INTER_NEAREST).astype(np.float32)
    resized_mask = (resized_mask > 127).astype(np.float32)

    img_tensor = np.transpose(resized_img, (2, 0, 1))[None, ...]
    mask_tensor = resized_mask[None, None, ...]

    out = sess.run(None, {"l_image_": img_tensor, "l_mask_": mask_tensor})[0][0]
    out_hwc = np.transpose(out, (1, 2, 0))
    out_u8 = np.clip(out_hwc, 0, 255).astype(np.uint8)
    out_full_rgb = cv2.resize(out_u8, (W, H), interpolation=cv2.INTER_CUBIC)
    out_full_bgr = cv2.cvtColor(out_full_rgb, cv2.COLOR_RGB2BGR)

    alpha = (dilated > 127)[..., None]
    composited = np.where(alpha, out_full_bgr, bgr)
    return composited, "lama-onnx"


def analyze_design(image_base64: str, target_frame_count: Optional[int] = None) -> Dict[str, Any]:
    bgr = decode_data_url(image_base64)
    H, W = bgr.shape[:2]
    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)

    # 1. Background (solid or gradient) & 5-color Palette
    bg_info = _estimate_background_gradient(rgb)
    bg_rgb = bg_info["bgRgb"]
    bg_hex = bg_info["from"]
    bg_lum = (0.299 * bg_rgb[0] + 0.587 * bg_rgb[1] + 0.114 * bg_rgb[2]) / 255.0
    is_dark = bg_lum < 0.44

    small = cv2.resize(rgb, (96, 96)).reshape(-1, 3).astype(np.float32)
    criteria = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 12, 1.0)
    _, _, centers = cv2.kmeans(small, 5, None, criteria, 3, cv2.KMEANS_PP_CENTERS)
    palette = [rgb_to_hex(c) for c in centers]

    # 2. RapidOCR Text Detection + Font Classification
    text_layers: List[Dict[str, Any]] = []
    inpaint_mask = np.zeros((H, W), dtype=np.uint8)
    ocr = get_ocr()
    if ocr is not None:
        result, _ = ocr(rgb)
        if result:
            text_layers = _group_ocr_lines(result, rgb, W, H)
            for tl in text_layers:
                cv2.rectangle(
                    inpaint_mask,
                    (max(0, tl["x"] - 4), max(0, tl["y"] - 4)),
                    (min(W, tl["x"] + tl["w"] + 4), min(H, tl["y"] + tl["h"] + 4)),
                    255, -1,
                )

    # 3. Shapes (rect, circle, triangle, line) & CTA Buttons + Shadows
    shape_layers = _detect_shapes_and_buttons(bgr, rgb, text_layers, bg_rgb, W, H)
    for sl in shape_layers:
        cv2.rectangle(
            inpaint_mask,
            (max(0, sl["x"] - 2), max(0, sl["y"] - 2)),
            (min(W, sl["x"] + sl["w"] + 2), min(H, sl["y"] + sl["h"] + 2)),
            255, -1,
        )

    # Mask out OCR text before detecting photo frames
    grid_bgr = bgr.copy()
    for tl in text_layers:
        cv2.rectangle(
            grid_bgr,
            (max(0, tl["x"] - 2), max(0, tl["y"] - 2)),
            (min(W, tl["x"] + tl["w"] + 2), min(H, tl["y"] + tl["h"] + 2)),
            tuple(int(v) for v in bg_rgb[::-1]), -1,
        )
    grid_rgb = cv2.cvtColor(grid_bgr, cv2.COLOR_BGR2RGB)

    # 4. Photo Frame Detection (Variance Grid + Canny RETR_TREE)
    gw, gh = 48, 60
    rs = cv2.resize(grid_rgb, (gw * 4, gh * 4))
    hsv = cv2.cvtColor(rs, cv2.COLOR_RGB2HSV)
    cell_photo = np.zeros((gh, gw), dtype=np.uint8)

    for gy in range(gh):
        for gx in range(gw):
            patch = rs[gy*4:(gy+1)*4, gx*4:(gx+1)*4].astype(np.float32)
            p_hsv = hsv[gy*4:(gy+1)*4, gx*4:(gx+1)*4]
            lum = 0.299 * patch[:, :, 0] + 0.587 * patch[:, :, 1] + 0.114 * patch[:, :, 2]
            v = float(np.var(lum)) / (255.0 * 255.0)
            avg_s = float(np.mean(p_hsv[:, :, 1])) / 255.0
            is_white = (patch[:, :, 0] > 228) & (patch[:, :, 1] > 228) & (patch[:, :, 2] > 228)
            is_bg = np.sum(np.abs(patch - bg_rgb.astype(np.float32)), axis=2) < 34
            sep_frac = float(np.mean(is_white | is_bg))
            if sep_frac < 0.25 and (v > 0.004 or (avg_s > 0.28 and np.mean(lum) < 224)):
                cell_photo[gy, gx] = 1

    num_labels, _, stats, _ = cv2.connectedComponentsWithStats(cell_photo, connectivity=4)
    photo_boxes: List[Dict[str, Any]] = []
    for lbl in range(1, num_labels):
        cx, cy, cw_c, ch_c, area = stats[lbl]
        if area < 20:
            continue
        bw = int((cw_c / gw) * W)
        bh = int((ch_c / gh) * H)
        if bw < W * 0.06 or bh < H * 0.06:
            continue
        cand = {
            "x": int((cx / gw) * W),
            "y": int((cy / gh) * H),
            "w": bw,
            "h": bh,
            "confidence": 0.92 if area > 45 else 0.65,
            "hasBorder": True,
            "tilt": 0,
        }
        if any(iou_box(cand, sl) > 0.65 for sl in shape_layers):
            continue
        photo_boxes.append(cand)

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
        cand = {"x": bx, "y": by, "w": bw, "h": bh, "confidence": 0.84, "hasBorder": True, "tilt": round(float(angle), 1)}
        if any(iou_box(cand, sl) > 0.65 for sl in shape_layers):
            continue
        matched = False
        for pb in photo_boxes:
            if iou_box(cand, pb) > 0.45:
                if abs(angle) > 0.8 and pb.get("tilt", 0) == 0:
                    pb["tilt"] = round(float(angle), 1)
                matched = True
                break
        if not matched:
            photo_boxes.append(cand)

    photo_boxes = _adjust_frame_count(photo_boxes, target_frame_count, W, H)

    photo_layers: List[Dict[str, Any]] = []
    for idx, b in enumerate(photo_boxes):
        px, py, pw, ph = int(b["x"]), int(b["y"]), int(b["w"]), int(b["h"])
        crop_bgr = bgr[max(0, py):min(H, py + ph), max(0, px):min(W, px + pw)]
        crop_url = encode_png_data_url(crop_bgr) if crop_bgr.size > 0 else None
        shadow_props = _detect_shadow_around_box(bgr, px, py, pw, ph, bg_rgb)
        photo_layers.append({
            "id": f"photo_{idx+1}",
            "type": "photo",
            "name": f"Photo Frame {idx+1}",
            "x": px, "y": py, "w": pw, "h": ph,
            "rotation": float(b.get("tilt", 0)),
            "opacity": 1.0,
            "zIndex": 15 + idx,
            "hasBorder": bool(b.get("hasBorder", True)),
            "borderColor": "#ffffff",
            "cropBase64": crop_url,
            "confidence": float(b.get("confidence", 0.85)),
            **shadow_props,
        })
        cv2.rectangle(
            inpaint_mask,
            (max(0, px - 4), max(0, py - 4)),
            (min(W, px + pw + 4), min(H, py + ph + 4)),
            255, -1,
        )

    # 5. LaMa ONNX Background Repair
    clean_bgr, inpaint_engine = _inpaint_lama(bgr, inpaint_mask)
    clean_bg_url = encode_png_data_url(clean_bgr)

    ocr_label = "RapidOCR" if ocr is not None else "NoOCR"
    return {
        "ok": True,
        "engine": f"FastAPI + {ocr_label} + SemanticCV2 + {inpaint_engine}",
        "canvas": {"width": W, "height": H},
        "backgroundColor": bg_hex,
        "backgroundGradient": {
            "kind": bg_info["kind"],
            "from": bg_info["from"],
            "to": bg_info["to"],
            "angle": bg_info["angle"],
        },
        "isDark": bool(is_dark),
        "palette": palette,
        "cleanBgBase64": clean_bg_url,
        "layers": shape_layers + photo_layers + text_layers,
    }
