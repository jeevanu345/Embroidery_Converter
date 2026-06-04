"""Path optimizer: color ordering, nearest-neighbor TSP, insert jumps/trims."""

import math
import logging
from typing import List, Tuple, Dict

import numpy as np

from .segmenter import Segment
from .classifier import StitchSpec
from .stitch_generator import StitchPoint

logger = logging.getLogger("digitizer.path_optimizer")


def optimize(
    segments_with_stitches: List[Tuple[Segment, StitchSpec, List[StitchPoint]]],
    color_palette: List[Tuple[int, int, int]],
) -> List[StitchPoint]:
    """
    Optimize stitch order for all segments.

    1. Group segments by color.
    2. Sort color groups by total area (largest first).
    3. Within each color group: greedy nearest-neighbor ordering.
    4. Insert JUMPS, TRIMS, COLOR_CHANGES between segments.
    5. Append END command.
    """
    if not segments_with_stitches:
        endpoint = StitchPoint(x_mm=0, y_mm=0, command="end")
        return [endpoint]

    # Group by color
    color_groups: Dict[int, List[Tuple[Segment, StitchSpec, List[StitchPoint]]]] = {}

    for seg, spec, stitches in segments_with_stitches:
        color_idx = spec.color_palette_index
        if color_idx not in color_groups:
            color_groups[color_idx] = []
        color_groups[color_idx].append((seg, spec, stitches))

    # Sort color groups: largest total area first
    sorted_colors = sorted(
        color_groups.items(),
        key=lambda item: sum(s[0].area for s in item[1]),
        reverse=True,
    )

    optimized: List[StitchPoint] = []
    needle_pos = (0.0, 0.0)  # Current needle position in mm
    prev_color = 0

    for color_idx, group in sorted_colors:
        # Sort segments within this color group: greedy nearest neighbor
        ordered_group = _order_by_nearest_neighbor(group, needle_pos)

        # Process each segment
        for seg, spec, stitches in ordered_group:
            if not stitches:
                continue

            # Calculate distance from needle to first stitch
            first = stitches[0]
            last = stitches[-1]
            gap_mm = _distance(needle_pos, (first.x_mm, first.y_mm))

            # Insert travel commands
            if gap_mm > 5.0:
                # TRIM + JUMP
                optimized.append(StitchPoint(
                    x_mm=needle_pos[0], y_mm=needle_pos[1],
                    command="trim", color_index=color_idx,
                ))
                optimized.append(StitchPoint(
                    x_mm=first.x_mm, y_mm=first.y_mm,
                    command="jump", color_index=color_idx,
                ))
            elif gap_mm > 3.0:
                # JUMP only
                optimized.append(StitchPoint(
                    x_mm=first.x_mm, y_mm=first.y_mm,
                    command="jump", color_index=color_idx,
                ))

            # Add stitches
            optimized.extend(stitches)
            needle_pos = (last.x_mm, last.y_mm)

        prev_color = color_idx

    # Append END command
    if optimized:
        last_pos = (optimized[-1].x_mm, optimized[-1].y_mm)
    else:
        last_pos = (0.0, 0.0)

    optimized.append(StitchPoint(
        x_mm=last_pos[0], y_mm=last_pos[1],
        command="end",
    ))

    return optimized


def _order_by_nearest_neighbor(
    group: List[Tuple[Segment, StitchSpec, List[StitchPoint]]],
    start_pos: Tuple[float, float],
) -> List[Tuple[Segment, StitchSpec, List[StitchPoint]]]:
    """Order segments using greedy nearest-neighbor TSP."""
    if len(group) <= 1:
        return group

    remaining = list(group)
    ordered = []
    current_pos = start_pos

    while remaining:
        # Find nearest segment start
        best_idx = 0
        best_dist = float("inf")

        for i, item in enumerate(remaining):
            stitches = item[2]
            if not stitches:
                continue
            dist = _distance(current_pos, (stitches[0].x_mm, stitches[0].y_mm))
            if dist < best_dist:
                best_dist = dist
                best_idx = i

        chosen = remaining.pop(best_idx)
        ordered.append(chosen)

        # Update position to end of last segment
        if chosen[2]:
            last = chosen[2][-1]
            current_pos = (last.x_mm, last.y_mm)

    return ordered


def _distance(a: Tuple[float, float], b: Tuple[float, float]) -> float:
    """Euclidean distance between two points in mm."""
    return math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2)
