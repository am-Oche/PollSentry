import io
import logging
from dataclasses import dataclass

import cv2
import numpy as np
from PIL import Image, ImageOps

logger = logging.getLogger("pollsentry.photo")

MAX_LONGEST_SIDE = 1280
TARGET_MAX_BYTES = 320 * 1024
DEFAULT_JPEG_QUALITY = 80
_GPS_IFD_TAG = 0x8825


@dataclass
class ProcessedPhotoResult:
    blurred_bytes: bytes
    faces_blurred_count: int
    exif_stripped: bool
    size_kb_before: int
    size_kb_after: int


def _size_kb(num_bytes: int) -> int:
    if num_bytes <= 0:
        return 0
    return max(1, (num_bytes + 512) // 1024)


def _encode_clean_jpeg(img: Image.Image, quality: int = DEFAULT_JPEG_QUALITY) -> bytes:
    """Encode an RGB PIL Image into JPEG bytes with zero EXIF metadata."""
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=quality, optimize=True)
    return buf.getvalue()


def _shrink_and_strip_exif(img: Image.Image) -> tuple[Image.Image, bytes]:
    """Normalize orientation, resize longest side <= 1280px, and strip all EXIF."""
    transposed = ImageOps.exif_transpose(img)
    rgb = transposed.convert("RGB")

    # Rebuild pixel buffer on a fresh Image so no EXIF / IPTC / XMP info carries over.
    clean = Image.new("RGB", rgb.size)
    clean.paste(rgb)

    if max(clean.width, clean.height) > MAX_LONGEST_SIDE:
        clean.thumbnail((MAX_LONGEST_SIDE, MAX_LONGEST_SIDE), Image.Resampling.LANCZOS)

    encoded = _encode_clean_jpeg(clean, quality=DEFAULT_JPEG_QUALITY)
    for fallback_q in (70, 60, 50, 40):
        if len(encoded) <= TARGET_MAX_BYTES:
            break
        encoded = _encode_clean_jpeg(clean, quality=fallback_q)

    # Verify GPS EXIF IFD (0x8825) is absent in the output image.
    with Image.open(io.BytesIO(encoded)) as verify_img:
        exif_data = verify_img.getexif()
        if _GPS_IFD_TAG in exif_data or len(exif_data) > 0:
            raise RuntimeError("EXIF metadata remained after stripping.")

    return clean, encoded


def detect_faces(rgb_array: np.ndarray) -> list[tuple[int, int, int, int]]:
    """Detect frontal faces with OpenCV Haar cascade, sorted deterministically."""
    cascade_path = cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
    cascade = cv2.CascadeClassifier(cascade_path)
    if cascade.empty():
        raise RuntimeError(f"Failed to load Haar cascade at {cascade_path}")

    gray = cv2.cvtColor(rgb_array, cv2.COLOR_RGB2GRAY)
    raw_faces = cascade.detectMultiScale(
        gray,
        scaleFactor=1.08,
        minNeighbors=4,
        minSize=(36, 36),
    )
    if len(raw_faces) == 0:
        return []
    boxes = [(int(x), int(y), int(w), int(h)) for (x, y, w, h) in raw_faces]
    boxes.sort()
    return boxes


def _blur_faces(
    rgb_array: np.ndarray,
    boxes: list[tuple[int, int, int, int]],
    *,
    skip_index: int | None = None,
) -> np.ndarray:
    """Apply strong Gaussian blur to detected face boxes, optionally skipping one index."""
    out = rgb_array.copy()
    height, width = out.shape[:2]

    for idx, (x, y, w, h) in enumerate(boxes):
        if skip_index is not None and idx == skip_index:
            continue
        x0 = max(0, x)
        y0 = max(0, y)
        x1 = min(width, x + w)
        y1 = min(height, y + h)
        if x1 <= x0 or y1 <= y0:
            continue

        roi = out[y0:y1, x0:x1]
        kx = max(31, ((x1 - x0) // 2) | 1)
        ky = max(31, ((y1 - y0) // 2) | 1)
        blurred = cv2.GaussianBlur(roi, (kx, ky), 30)
        blurred = cv2.GaussianBlur(blurred, (kx, ky), 30)
        out[y0:y1, x0:x1] = blurred

    return out


def process_uploaded_photo(raw_bytes: bytes) -> ProcessedPhotoResult | None:
    """Shrink photo, strip EXIF/GPS, and blur all faces. Fails soft without crashing."""
    size_kb_before = _size_kb(len(raw_bytes))
    try:
        with Image.open(io.BytesIO(raw_bytes)) as opened:
            opened.load()
            clean_img, clean_bytes = _shrink_and_strip_exif(opened)
    except Exception as exc:
        logger.warning("Skipping photo processing (unreadable image): %s", exc)
        return None

    rgb_arr = np.array(clean_img)
    faces: list[tuple[int, int, int, int]] = []
    try:
        faces = detect_faces(rgb_arr)
    except Exception as exc:
        logger.warning("Face detection failed; saving EXIF-stripped fallback: %s", exc)
        return ProcessedPhotoResult(
            blurred_bytes=clean_bytes,
            faces_blurred_count=0,
            exif_stripped=True,
            size_kb_before=size_kb_before,
            size_kb_after=_size_kb(len(clean_bytes)),
        )

    if not faces:
        return ProcessedPhotoResult(
            blurred_bytes=clean_bytes,
            faces_blurred_count=0,
            exif_stripped=True,
            size_kb_before=size_kb_before,
            size_kb_after=_size_kb(len(clean_bytes)),
        )

    blurred_arr = _blur_faces(rgb_arr, faces)
    blurred_img = Image.fromarray(blurred_arr, mode="RGB")
    blurred_bytes = _encode_clean_jpeg(blurred_img, quality=DEFAULT_JPEG_QUALITY)
    for fallback_q in (70, 60, 50, 40):
        if len(blurred_bytes) <= TARGET_MAX_BYTES:
            break
        blurred_bytes = _encode_clean_jpeg(blurred_img, quality=fallback_q)

    return ProcessedPhotoResult(
        blurred_bytes=blurred_bytes,
        faces_blurred_count=len(faces),
        exif_stripped=True,
        size_kb_before=size_kb_before,
        size_kb_after=_size_kb(len(blurred_bytes)),
    )


def render_unblurred_suspect_photo(
    raw_bytes: bytes,
    *,
    face_index: int,
) -> tuple[bytes, int]:
    """Re-render photo with all bystander faces blurred EXCEPT face_index (alleged suspect)."""
    with Image.open(io.BytesIO(raw_bytes)) as opened:
        opened.load()
        clean_img, _ = _shrink_and_strip_exif(opened)

    rgb_arr = np.array(clean_img)
    faces = detect_faces(rgb_arr)
    if face_index < 0 or face_index >= len(faces):
        raise IndexError(
            f"face_index {face_index} out of range for {len(faces)} detected face(s)."
        )

    rendered_arr = _blur_faces(rgb_arr, faces, skip_index=face_index)
    rendered_img = Image.fromarray(rendered_arr, mode="RGB")
    out_bytes = _encode_clean_jpeg(rendered_img, quality=DEFAULT_JPEG_QUALITY)
    return out_bytes, len(faces)
