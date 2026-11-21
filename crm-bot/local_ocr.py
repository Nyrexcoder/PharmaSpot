"""Local image preprocessing and recognition. Photo contents never leave this process."""

import contextlib
import base64
import io
import json
import re
import statistics
import sys
from pathlib import Path


def group_lines(entries):
    """Join independently detected names and phone columns on the same page row."""
    if not entries:
        return []
    median_height = statistics.median(entry["height"] for entry in entries)
    entries = [entry for entry in entries if entry["height"] < median_height * 3]
    slopes = []
    for number in entries:
        if sum(character.isdigit() for character in number["text"]) < 8:
            continue
        names = [name for name in entries
                 if any(character.isalpha() for character in name["text"])
                 and sum(character.isdigit() for character in name["text"]) < 3
                 and number["x"] - name["x"] > median_height * 2
                 and -3 <= number["y"] - name["y"] <= median_height]
        if names:
            name = min(names, key=lambda item: abs(number["y"] - item["y"]))
            slopes.append((number["y"] - name["y"]) / (number["x"] - name["x"]))
    skew = statistics.median(slopes) if len(slopes) >= 3 else 0
    groups = []
    for entry in sorted(entries, key=lambda item: item["y"] - skew * item["x"]):
        y = entry["y"] - skew * entry["x"]
        height = entry["height"]
        group = next((group for group in reversed(groups)
                      if abs(group["y"] - y) <= 0.4 * min(group["height"], height)), None)
        if group is None:
            groups.append({"y": y, "height": height, "items": [entry]})
        else:
            group["items"].append(entry)
    lines = []
    for group in groups:
        items = sorted(group["items"], key=lambda item: item["x"])
        if len(items) > 1 and re.fullmatch(r"\(?\d{1,2}[).]?", items[0]["text"].strip()):
            if sum(character.isdigit() for item in items[1:] for character in item["text"]) >= 8:
                items = items[1:]
        lines.append(" ".join(item["text"] for item in items))
    return lines


def recognize(image_path, model_dir):
    import cv2
    import numpy as np
    from PIL import Image, ImageOps
    from rapidocr import RapidOCR

    engine = RapidOCR(params={
        "Global.model_root_dir": str(model_dir),
        "Global.text_score": 0.3,
        "Global.log_level": "warning",
        "EngineConfig.onnxruntime.intra_op_num_threads": 2,
        "EngineConfig.onnxruntime.inter_op_num_threads": 2,
    })
    with Image.open(image_path) as original:
        image = ImageOps.exif_transpose(original).convert("RGB")
        image.thumbnail((2400, 2400))
        pixels = cv2.cvtColor(np.array(image), cv2.COLOR_RGB2BGR)
    gray = cv2.cvtColor(pixels, cv2.COLOR_BGR2GRAY)
    background = cv2.GaussianBlur(gray, (0, 0), sigmaX=12)
    normalized = cv2.divide(gray, background, scale=255)
    enhanced = cv2.createCLAHE(clipLimit=2, tileGridSize=(8, 8)).apply(normalized)
    candidates = []
    variants = [pixels]
    for pass_index in range(2):
        variant = variants[pass_index]
        result = engine(variant, use_cls=False)
        entries = []
        if result.txts:
            for box, text, score in zip(result.boxes, result.txts, result.scores):
                entries.append({
                    "text": text, "score": float(score),
                    "x": float(min(point[0] for point in box)),
                    "y": float(sum(point[1] for point in box) / 4),
                    "height": float(max(point[1] for point in box) - min(point[1] for point in box)),
                })
        lines = group_lines(entries)
        numeric_lines = sum(8 <= len(re.sub(r"\D", "", line)) <= 15 for line in lines)
        named_numbers = sum(any(character.isalpha() for character in line)
                            and 8 <= sum(character.isdigit() for character in line) <= 15 for line in lines)
        candidates.append(((numeric_lines, named_numbers), entries, lines, variant))
        if pass_index == 0:
            boxes = result.boxes if result.boxes is not None else []
            phone_boxes = [box for box, text in zip(boxes, result.txts or ())
                           if sum(character.isdigit() for character in text) >= 8]
            crop = enhanced
            if len(phone_boxes) >= 3:
                top = max(0, int(min(point[1] for box in phone_boxes for point in box)) - 40)
                bottom = min(enhanced.shape[0], int(max(point[1] for box in phone_boxes for point in box)) + 40)
                crop = enhanced[top:bottom, :]
            scale = min(3, 2200 / max(crop.shape))
            if scale > 1:
                crop = cv2.resize(crop, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
            variants.append(cv2.cvtColor(crop, cv2.COLOR_GRAY2BGR))
    _, entries, lines, preview_pixels = max(candidates, key=lambda candidate: candidate[0])
    preview = Image.fromarray(cv2.cvtColor(preview_pixels, cv2.COLOR_BGR2RGB))
    preview.thumbnail((1600, 1600))
    output = io.BytesIO()
    preview.save(output, format="JPEG", quality=90)
    return {"text": "\n".join(lines), "language": "Local OCR",
            "entries": entries, "engine": "RapidOCR",
            "preview": "data:image/jpeg;base64," + base64.b64encode(output.getvalue()).decode("ascii")}


if __name__ == "__main__":
    try:
        with contextlib.redirect_stdout(sys.stderr):
            result = recognize(Path(sys.argv[1]), Path(sys.argv[2]))
    except Exception as exc:
        result = {"error": str(exc)}
    print(json.dumps(result, ensure_ascii=True))
