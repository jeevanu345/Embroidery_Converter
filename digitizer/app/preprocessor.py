"""Image preprocessor: denoise, resize, remove background, color quantization."""

import io
import logging
from dataclasses import dataclass, field
from typing import List, Tuple, Optional

import numpy as np
import cv2
from PIL import Image, ExifTags
from sklearn.cluster import KMeans

logger = logging.getLogger("digitizer.preprocessor")


class DesignTooSmallError(Exception):
    """Raised when the design is too small to digitize."""
    pass


@dataclass
class PreprocessResult:
    """Result of preprocessing."""
    image_rgb: np.ndarray  # H×W×3 uint8 RGB
    alpha_mask: np.ndarray  # H×W bool, True = design pixel
    color_palette: List[Tuple[int, int, int]]  # List of (R, G, B)
    metadata: dict


def preprocess(image_bytes: bytes, max_colors: int = 8) -> PreprocessResult:
    """
    Preprocess an image for digitization.

    Steps:
    1. Load with Pillow, handle EXIF, convert RGBA→RGB
    2. Auto-remove near-white backgrounds
    3. Resize (max dimension 1024px, min 100px)
    4. Denoise with FastNL Means
    5. Color quantization with K-Means
    """
    # Step 1: Load image
    pil_image = Image.open(io.BytesIO(image_bytes))

    # Handle EXIF orientation
    try:
        exif = pil_image._getexif()
        if exif:
            for tag, value in ExifTags.TAGS.items():
                if value == "Orientation":
                    orientation = exif.get(tag)
                    if orientation:
                        if orientation == 3:
                            pil_image = pil_image.rotate(180, expand=True)
                        elif orientation == 6:
                            pil_image = pil_image.rotate(270, expand=True)
                        elif orientation == 8:
                            pil_image = pil_image.rotate(90, expand=True)
                        break
    except (AttributeError, KeyError, IndexError, TypeError):
        pass

    # Convert to RGB
    if pil_image.mode == "RGBA":
        # Composite on white background
        background = Image.new("RGB", pil_image.size, (255, 255, 255))
        background.paste(pil_image, mask=pil_image.split()[3])
        pil_image = background
    elif pil_image.mode != "RGB":
        pil_image = pil_image.convert("RGB")

    # Step 2: Resize
    w, h = pil_image.size
    max_dim = max(w, h)
    min_dim = min(w, h)

    if min_dim < 100:
        raise DesignTooSmallError(
            f"Design is too small: {w}×{h}px. Minimum is 100×100px."
        )

    if max_dim > 1024:
        scale = 1024.0 / max_dim
        new_w = int(w * scale)
        new_h = int(h * scale)
        pil_image = pil_image.resize((new_w, new_h), Image.LANCZOS)
        logger.debug(f"Resized from {w}×{h} to {new_w}×{new_h}")

    # Convert to numpy
    image_rgb = np.array(pil_image, dtype=np.uint8)

    # Step 3: Detect and remove background
    alpha_mask = detect_background(image_rgb)

    # Step 4: Denoise
    image_rgb = denoise_image(image_rgb)

    # Step 5: Color quantization
    color_palette, quantized_rgb = quantize_colors(image_rgb, alpha_mask, max_colors)

    # Try to detect DPI
    metadata = {"dpi": 96}
    try:
        if hasattr(pil_image, "info") and "dpi" in pil_image.info:
            dpi_val = pil_image.info["dpi"]
            if isinstance(dpi_val, tuple) and len(dpi_val) >= 1 and dpi_val[0] > 0:
                metadata["dpi"] = dpi_val[0]
    except Exception:
        pass
    metadata["original_size"] = (w, h)

    return PreprocessResult(
        image_rgb=quantized_rgb,
        alpha_mask=alpha_mask,
        color_palette=color_palette,
        metadata=metadata,
    )


def detect_background(image: np.ndarray, threshold: int = 235) -> np.ndarray:
    """Detect near-white background pixels. Returns boolean mask (True=design)."""
    # Check corners for background color
    h, w = image.shape[:2]
    corners = [
        image[0:5, 0:5],
        image[0:5, w - 5 : w],
        image[h - 5 : h, 0:5],
        image[h - 5 : h, w - 5 : w],
    ]

    # If all corners are near-white, treat as background
    is_near_white = all(
        np.mean(corner) > threshold for corner in corners
    )

    if is_near_white:
        # Flood fill from corners
        gray = cv2.cvtColor(image, cv2.COLOR_RGB2GRAY)
        _, bg_mask = cv2.threshold(gray, threshold, 255, cv2.THRESH_BINARY_INV)

        # Clean up: morphological operations
        kernel = np.ones((5, 5), np.uint8)
        bg_mask = cv2.morphologyEx(bg_mask, cv2.MORPH_CLOSE, kernel)
        bg_mask = cv2.morphologyEx(bg_mask, cv2.MORPH_OPEN, kernel)

        return bg_mask > 0

    # No clear background — treat all as design
    return np.ones((h, w), dtype=bool)


def denoise_image(image: np.ndarray) -> np.ndarray:
    """Apply denoising to the image."""
    if min(image.shape[:2]) < 50:
        return image  # Too small for denoising

    try:
        denoised = cv2.fastNlMeansDenoisingColored(
            image,
            None,
            h=3,
            hColor=3,
            templateWindowSize=7,
            searchWindowSize=21,
        )
        return denoised
    except cv2.error:
        logger.warning("Denoising failed, returning original image")
        return image


def quantize_colors(
    image: np.ndarray,
    mask: np.ndarray,
    max_colors: int = 8,
) -> Tuple[List[Tuple[int, int, int]], np.ndarray]:
    """
    Quantize colors using K-Means clustering on non-background pixels.

    Returns:
        color_palette: List of (R, G, B) sorted by pixel count
        quantized_image: H×W×3 uint8
    """
    h, w = image.shape[:2]

    # Extract design pixels
    design_pixels = image[mask]

    if len(design_pixels) == 0:
        # No design pixels — use whole image
        design_pixels = image.reshape(-1, 3)

    n_colors = min(max_colors, len(np.unique(design_pixels, axis=0)))
    n_colors = max(n_colors, 1)

    if n_colors <= 1:
        avg_color = tuple(int(c) for c in np.mean(design_pixels, axis=0))
        quantized = np.full_like(image, avg_color, dtype=np.uint8)
        return [avg_color], quantized

    # K-Means
    kmeans = KMeans(n_clusters=n_colors, random_state=42, n_init=10)
    kmeans.fit(design_pixels.astype(np.float64))

    centers = kmeans.cluster_centers_.astype(np.uint8)
    labels = kmeans.labels_

    # Count pixels per cluster
    counts = np.bincount(labels)
    sorted_idx = np.argsort(-counts)  # Descending

    palette = [tuple(int(c) for c in centers[i]) for i in sorted_idx]

    # Rebuild mapping
    old_to_new = {old: new for new, old in enumerate(sorted_idx)}

    # Create quantized image
    quantized = np.zeros_like(image, dtype=np.uint8)
    quantized[mask] = 255  # placeholder

    # For each design pixel, assign nearest palette color
    flat_image = image.reshape(-1, 3).astype(np.float64)
    flat_mask = mask.reshape(-1)

    # Predict all pixels (slow but reliable)
    labels_all = kmeans.predict(flat_image[flat_mask].astype(np.float64))
    remapped = np.array([old_to_new.get(l, 0) for l in labels_all])

    output = np.full((h, w, 3), 255, dtype=np.uint8)
    palette_array = np.array(palette, dtype=np.uint8)
    output[mask] = palette_array[remapped]

    return palette, output
