"""Preview generator: renders stitch points as a PNG preview."""

import io
import math
import logging
from typing import List, Dict, Any, Tuple

from PIL import Image, ImageDraw, ImageFont

from .stitch_generator import StitchPoint

logger = logging.getLogger("digitizer.preview_generator")


def generate_preview(
    stitches: List[StitchPoint],
    thread_colors: List[Dict[str, Any]],
    size: int = 600,
    padding: int = 20,
) -> bytes:
    """
    Generate a PNG preview of the stitch design.

    Args:
        stitches: List of stitch points
        thread_colors: List of thread color dicts with 'hex' key
        size: Output image size in pixels
        padding: Padding around design
    """
    if not stitches:
        # Return empty white image
        img = Image.new("RGB", (size, size), (255, 255, 255))
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        return buf.getvalue()

    # Find bounding box
    min_x = min(s.x_mm for s in stitches)
    max_x = max(s.x_mm for s in stitches)
    min_y = min(s.y_mm for s in stitches)
    max_y = max(s.y_mm for s in stitches)

    design_w = max_x - min_x
    design_h = max_y - min_y

    if design_w < 1:
        design_w = 1
    if design_h < 1:
        design_h = 1

    # Calculate scale to fit
    drawable = size - 2 * padding
    scale = min(drawable / design_w, drawable / design_h)

    # Center offset
    offset_x = (size - design_w * scale) / 2 - min_x * scale
    offset_y = (size - design_h * scale) / 2 - min_y * scale

    # Parse color palette
    color_map: Dict[int, Tuple[int, int, int]] = {}
    for i, tc in enumerate(thread_colors):
        hex_str = tc.get("hex", "#000000")
        hex_str = hex_str.lstrip("#")
        if len(hex_str) == 6:
            color_map[i] = (
                int(hex_str[0:2], 16),
                int(hex_str[2:4], 16),
                int(hex_str[4:6], 16),
            )
        else:
            color_map[i] = (0, 0, 0)

    default_color = color_map.get(0, (0, 0, 0))

    # Create image
    img = Image.new("RGB", (size, size), (255, 255, 255))
    draw = ImageDraw.Draw(img)

    # Track current color
    current_color = default_color
    prev_point: Tuple[float, float] | None = None

    for stitch in stitches:
        x = stitch.x_mm * scale + offset_x
        y = stitch.y_mm * scale + offset_y

        # Handle color changes
        if stitch.command == "color_change" or stitch.command == "trim":
            color_idx = getattr(stitch, "color_index", 0)
            if color_idx in color_map:
                current_color = color_map[color_idx]
            prev_point = None
            continue

        # Handle jump (draw dashed line)
        if stitch.command == "jump" and prev_point is not None:
            _draw_dashed_line(draw, prev_point, (x, y), (180, 180, 180), dash_len=4)
            prev_point = (x, y)
            continue

        # Draw stitch line
        if prev_point is not None:
            draw.line([prev_point, (x, y)], fill=current_color, width=1)

        prev_point = (x, y)

    # Draw border
    draw.rectangle([1, 1, size - 1, size - 1], outline=(200, 200, 200), width=1)

    # Draw label at bottom
    try:
        font = ImageFont.load_default()
        draw.text(
            (10, size - 20),
            "Embroidery Preview",
            fill=(150, 150, 150),
            font=font,
        )
    except Exception:
        pass

    # Save to bytes
    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    return buf.getvalue()


def _draw_dashed_line(
    draw: ImageDraw.ImageDraw,
    p1: Tuple[float, float],
    p2: Tuple[float, float],
    color: Tuple[int, int, int],
    dash_len: float = 4,
    gap_len: float = 4,
) -> None:
    """Draw a dashed line between two points."""
    dx = p2[0] - p1[0]
    dy = p2[1] - p1[1]
    dist = math.sqrt(dx * dx + dy * dy)

    if dist == 0:
        return

    ux = dx / dist
    uy = dy / dist

    segment_len = dash_len + gap_len
    pos = 0.0
    draw_dash = True

    while pos < dist:
        seg_end = min(pos + (dash_len if draw_dash else gap_len), dist)
        if draw_dash:
            x1 = p1[0] + ux * pos
            y1 = p1[1] + uy * pos
            x2 = p1[0] + ux * seg_end
            y2 = p1[1] + uy * seg_end
            draw.line([(x1, y1), (x2, y2)], fill=color, width=1)

        pos = seg_end
        draw_dash = not draw_dash
