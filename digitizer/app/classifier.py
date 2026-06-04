"""Segment classifier: determines stitch type, density, angle, underlay."""

import math
import logging
from dataclasses import dataclass, field
from typing import Tuple, Literal, Optional

import numpy as np
import cv2

from .segmenter import Segment

logger = logging.getLogger("digitizer.classifier")

StitchType = Literal["run", "satin", "fill"]
UnderlayType = Literal["none", "center_run", "edge_run", "zigzag"]


@dataclass
class StitchSpec:
    """Specification for how to stitch a segment."""
    stitch_type: StitchType
    density: float  # stitches per mm
    angle_degrees: float  # dominant stitch angle (0-180)
    satin_width_mm: float  # for satin stitches
    underlay_type: UnderlayType
    pull_compensation_mm: float
    color_palette_index: int
    draw_order: int = 0


def classify_segment(
    segment: Segment,
    stitch_density: float = 4.0,
    pull_compensation_mm: float = 0.2,
    underlay_enabled: bool = True,
    dpi: float = 96.0,
) -> StitchSpec:
    """
    Classify a segment and determine its stitch specification.

    Uses geometric features: compactness, aspect ratio, area, thinness.
    """
    # Conversion factor: pixels to mm
    px_to_mm = 25.4 / dpi

    # Compute features
    area_px = segment.area
    area_mm2 = area_px * px_to_mm * px_to_mm

    bbox = segment.bbox
    width_px = bbox[2]
    height_px = bbox[3]
    width_mm = width_px * px_to_mm
    height_mm = height_px * px_to_mm

    perimeter_px = segment.perimeter
    perimeter_mm = perimeter_px * px_to_mm

    # Compactness: perimeter² / (4π × area)
    # Circle = 1, larger = more complex
    if area_mm2 > 0:
        compactness = (perimeter_mm * perimeter_mm) / (4 * math.pi * area_mm2)
    else:
        compactness = 100

    # Aspect ratio
    if height_mm > 0:
        aspect_ratio = width_mm / height_mm
    else:
        aspect_ratio = 1

    # Thinness: how much of the bounding box is filled
    bbox_area_mm2 = width_mm * height_mm
    if bbox_area_mm2 > 0:
        thinness = area_mm2 / bbox_area_mm2
    else:
        thinness = 1

    # Elongation from contour
    elongation = _compute_elongation(segment)

    # Classification decision tree
    stitch_type: StitchType
    satin_width = min(width_mm, height_mm)

    if width_mm < 1.2 or height_mm < 1.2:
        stitch_type = "run"
    elif elongation > 4.0 and thinness < 0.35:
        stitch_type = "satin"
    elif compactness > 15 and width_mm < 10:
        stitch_type = "satin"
    elif area_mm2 < 20:
        stitch_type = "satin"
    else:
        stitch_type = "fill"

    # Angle detection
    angle = _detect_angle(segment)

    # Underlay
    underlay: UnderlayType = "none"
    if underlay_enabled:
        if stitch_type == "run":
            underlay = "none"
        elif stitch_type == "satin":
            underlay = "center_run"
        elif stitch_type == "fill":
            if area_mm2 < 50:
                underlay = "edge_run"
            else:
                underlay = "zigzag"

    logger.debug(
        f"Segment {segment.id}: {stitch_type} "
        f"(area={area_mm2:.1f}mm², compactness={compactness:.1f}, "
        f"thinness={thinness:.2f}, elongation={elongation:.1f})"
    )

    return StitchSpec(
        stitch_type=stitch_type,
        density=stitch_density,
        angle_degrees=angle,
        satin_width_mm=satin_width,
        underlay_type=underlay,
        pull_compensation_mm=pull_compensation_mm,
        color_palette_index=segment.color_palette_index,
    )


def _compute_elongation(segment: Segment) -> float:
    """Compute elongation ratio from segment mask or contour."""
    mask_uint8 = segment.mask.astype(np.uint8) * 255
    contours, _ = cv2.findContours(mask_uint8, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

    if not contours:
        return 1.0

    contour = max(contours, key=cv2.contourArea)

    if len(contour) < 5:
        return 1.0

    try:
        ellipse = cv2.fitEllipse(contour)
        if ellipse[1][0] > 0 and ellipse[1][1] > 0:
            return max(ellipse[1][0] / ellipse[1][1], ellipse[1][1] / ellipse[1][0])
    except cv2.error:
        pass

    return 1.0


def _detect_angle(segment: Segment) -> float:
    """
    Detect dominant stitch angle using gradient orientation histogram.
    Rounds to nearest 15°.
    """
    mask_uint8 = segment.mask.astype(np.uint8) * 255

    # Use Sobel to compute gradients on mask
    sobel_x = cv2.Sobel(mask_uint8, cv2.CV_64F, 1, 0, ksize=3)
    sobel_y = cv2.Sobel(mask_uint8, cv2.CV_64F, 0, 1, ksize=3)

    magnitude = np.sqrt(sobel_x**2 + sobel_y**2)
    angle = np.arctan2(sobel_y, sobel_x) * 180 / np.pi

    # Build orientation histogram (0-180°, 36 bins of 5°)
    angle_180 = angle % 180
    bins = 36
    hist = np.zeros(bins)

    for i in range(bins):
        mask_range = (angle_180 >= i * 5) & (angle_180 < (i + 1) * 5)
        hist[i] = np.sum(magnitude[mask_range])

    if hist.sum() == 0:
        return 0.0

    # Find dominant orientation
    dominant_bin = np.argmax(hist)
    dominant_angle = dominant_bin * 5 + 2.5

    # Round to nearest 15°
    rounded = round(dominant_angle / 15) * 15
    return float(rounded % 180)
