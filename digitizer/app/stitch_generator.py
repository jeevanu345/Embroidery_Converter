"""Stitch generator: converts segment + spec into stitch points."""

import math
import logging
from dataclasses import dataclass
from typing import List, Tuple, Literal

import numpy as np
import cv2
from scipy.spatial import cKDTree

from .segmenter import Segment
from .classifier import StitchSpec

logger = logging.getLogger("digitizer.stitch_generator")

StitchCommand = Literal["stitch", "jump", "trim", "color_change", "end"]


@dataclass
class StitchPoint:
    """A single stitch point with coordinates in mm."""
    x_mm: float
    y_mm: float
    command: StitchCommand
    color_index: int = 0

    @property
    def x_tenths(self) -> int:
        return int(round(self.x_mm * 10))

    @property
    def y_tenths(self) -> int:
        return int(round(self.y_mm * 10))


def generate_stitches(
    segment: Segment,
    spec: StitchSpec,
    settings: dict,
) -> List[StitchPoint]:
    """
    Generate stitch points for a segment based on its stitch specification.

    All coordinates in mm (float).
    """
    if spec.stitch_type == "run":
        stitches = _generate_run_stitch(segment, spec)
    elif spec.stitch_type == "satin":
        stitches = _generate_satin_stitch(segment, spec)
    else:
        stitches = _generate_fill_stitch(segment, spec)

    # Add underlay stitches
    if spec.underlay_type != "none":
        underlay_stitches = _generate_underlay(segment, spec)
        stitches = underlay_stitches + stitches

    # Validate and clip long stitches
    stitches = _clip_long_stitches(stitches)

    return stitches


def _generate_run_stitch(segment: Segment, spec: StitchSpec) -> List[StitchPoint]:
    """Generate run stitch tracing the contour."""
    mask_uint8 = segment.mask.astype(np.uint8) * 255
    contours, _ = cv2.findContours(
        mask_uint8, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE
    )

    if not contours:
        return []

    # Use the largest contour
    contour = max(contours, key=cv2.contourArea)

    # Smooth contour
    epsilon = 1.0  # mm equivalent
    approx = cv2.approxPolyDP(contour, epsilon, True)

    # Interpolate to uniform spacing
    spacing_mm = 1.0 / spec.density
    points = _interpolate_contour(approx, spacing_mm)

    stitches = []
    for i, (x_mm, y_mm) in enumerate(points):
        stitches.append(StitchPoint(
            x_mm=x_mm,
            y_mm=y_mm,
            command="stitch",
            color_index=spec.color_palette_index,
        ))

    return stitches


def _generate_satin_stitch(segment: Segment, spec: StitchSpec) -> List[StitchPoint]:
    """Generate satin stitch using medial axis."""
    mask = segment.mask

    try:
        from skimage.morphology import skeletonize
        skeleton = skeletonize(mask)
    except ImportError:
        # Fallback: erode the mask
        kernel = np.ones((3, 3), np.uint8)
        eroded = cv2.erode(mask.astype(np.uint8), kernel, iterations=3)
        skeleton = eroded > 0

    # Get skeleton points
    skeleton_points = np.column_stack(np.where(skeleton))
    if len(skeleton_points) == 0:
        # Too thin for skeleton — use contour centerline
        mask_uint8 = mask.astype(np.uint8) * 255
        contours, _ = cv2.findContours(mask_uint8, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        if not contours:
            return []
        contour = max(contours, key=cv2.contourArea)
        epsilon = 1.0
        approx = cv2.approxPolyDP(contour, epsilon, True)
        skeleton_points = approx.squeeze()

    # Order skeleton points: start at topmost, greedy nearest neighbor
    ordered = _order_skeleton_points(skeleton_points)

    # Smooth skeleton
    if len(ordered) > 3:
        try:
            from scipy.ndimage import gaussian_filter1d
            ordered[:, 0] = gaussian_filter1d(ordered[:, 0].astype(float), sigma=1.5)
            ordered[:, 1] = gaussian_filter1d(ordered[:, 1].astype(float), sigma=1.5)
        except ImportError:
            pass

    # Generate satin stitches along the skeleton
    spacing_mm = 1.0 / spec.density
    stitches: List[StitchPoint] = []

    mask_boundary = _get_mask_boundary(mask)
    if mask_boundary is None:
        return []

    for i, skel_point in enumerate(ordered):
        y, x = int(skel_point[0]), int(skel_point[1])

        # Compute tangent direction
        if i < len(ordered) - 1:
            next_pt = ordered[i + 1]
            dx = next_pt[1] - x
            dy = next_pt[0] - y
        elif i > 0:
            prev_pt = ordered[i - 1]
            dx = x - prev_pt[1]
            dy = y - prev_pt[0]
        else:
            continue

        length = math.sqrt(dx * dx + dy * dy)
        if length == 0:
            continue

        # Normalize
        dx /= length
        dy /= length

        # Perpendicular
        perp_x = -dy
        perp_y = dx

        # Cast ray in both directions to find mask boundary
        left_dist = _ray_intersection(mask, x, y, perp_x, perp_y)
        right_dist = _ray_intersection(mask, x, y, -perp_x, -perp_y)

        # Apply pull compensation
        comp = spec.pull_compensation_mm / 2
        left_dist += comp
        right_dist += comp

        # Alternate direction
        if i % 2 == 0:
            x1 = x + perp_x * left_dist
            y1 = y + perp_y * left_dist
            x2 = x - perp_x * right_dist
            y2 = y - perp_y * right_dist
        else:
            x2 = x + perp_x * left_dist
            y2 = y + perp_y * left_dist
            x1 = x - perp_x * right_dist
            y1 = y - perp_y * right_dist

        stitches.append(StitchPoint(
            x_mm=float(x1),
            y_mm=float(y1),
            command="stitch",
            color_index=spec.color_palette_index,
        ))
        stitches.append(StitchPoint(
            x_mm=float(x2),
            y_mm=float(y2),
            command="stitch",
            color_index=spec.color_palette_index,
        ))

    return stitches


def _generate_fill_stitch(segment: Segment, spec: StitchSpec) -> List[StitchPoint]:
    """Generate fill (tatami) stitch pattern."""
    mask = segment.mask.astype(np.uint8) * 255
    h, w = mask.shape
    angle_rad = math.radians(spec.angle_degrees)

    # Rotate mask to align with stitch angle
    center = (w // 2, h // 2)
    rot_matrix = cv2.getRotationMatrix2D(center, spec.angle_degrees, 1.0)

    # Calculate new size
    cos = abs(rot_matrix[0, 0])
    sin = abs(rot_matrix[0, 1])
    new_w = int(h * sin + w * cos)
    new_h = int(h * cos + w * sin)

    rot_matrix[0, 2] += new_w / 2 - center[0]
    rot_matrix[1, 2] += new_h / 2 - center[1]

    rotated_mask = cv2.warpAffine(mask, rot_matrix, (new_w, new_h))

    # Find bounding box of rotated mask
    rows = np.any(rotated_mask > 0, axis=1)
    cols = np.any(rotated_mask > 0, axis=0)
    ymin, ymax = np.where(rows)[0][[0, -1]]
    xmin, xmax = np.where(cols)[0][[0, -1]]

    # Scan lines
    spacing_mm = 1.0 / spec.density
    spacing_px = spacing_mm  # Simplified: 1 px = 1 mm (will be scaled by DST writer)

    y = ymin
    scan_line = 0
    stitches_rotated: List[StitchPoint] = []

    while y <= ymax + spacing_px:
        # Find all True pixels on this row
        row_mask = rotated_mask[int(y), xmin : xmax + 1] if 0 <= int(y) < new_h else np.array([])

        if row_mask.size == 0 or not np.any(row_mask > 0):
            y += spacing_px
            scan_line += 1
            continue

        # Find contiguous runs on this row
        runs = _find_runs(row_mask)
        tatami_offset = (spacing_px * 0.5) if scan_line % 2 == 1 else 0

        for run_start, run_end in runs:
            run_x = run_start + xmin + tatami_offset
            run_end_x = run_end + xmin

            if run_end_x <= run_x:
                continue

            # Walk along the run placing stitches
            if scan_line % 2 == 0:
                x_vals = np.arange(run_x, run_end_x, spacing_px)
            else:
                x_vals = np.arange(run_end_x, run_x, -spacing_px)

            for x_val in x_vals:
                if 0 <= int(y) < new_h and 0 <= int(x_val) < new_w:
                    if rotated_mask[int(y), int(x_val)] > 0:
                        stitches_rotated.append(StitchPoint(
                            x_mm=float(x_val),
                            y_mm=float(y),
                            command="stitch",
                            color_index=spec.color_palette_index,
                        ))

        y += spacing_px
        scan_line += 1

    # Rotate back
    inv_matrix = cv2.getRotationMatrix2D((new_w / 2, new_h / 2), -spec.angle_degrees, 1.0)
    stitches = _transform_stitches(stitches_rotated, inv_matrix)

    return stitches


def _generate_underlay(segment: Segment, spec: StitchSpec) -> List[StitchPoint]:
    """Generate underlay stitches."""
    underlay_density = spec.density * 0.4

    if spec.underlay_type == "center_run":
        return _generate_center_run_underlay(segment, spec, underlay_density)
    elif spec.underlay_type == "edge_run":
        return _generate_edge_run_underlay(segment, spec, underlay_density)
    elif spec.underlay_type == "zigzag":
        return _generate_zigzag_underlay(segment, spec)
    return []


def _generate_center_run_underlay(
    segment: Segment, spec: StitchSpec, density: float
) -> List[StitchPoint]:
    """Center run underlay: skeleton at reduced density."""
    mask = segment.mask
    kernel = np.ones((2, 2), np.uint8)
    eroded = cv2.erode(mask.astype(np.uint8), kernel, iterations=1)

    try:
        from skimage.morphology import skeletonize
        skeleton = skeletonize(eroded > 0)
    except ImportError:
        skeleton = eroded > 0

    points = np.column_stack(np.where(skeleton))
    if len(points) == 0:
        return []

    ordered = _order_skeleton_points(points)
    spacing = 1.0 / density

    stitches = []
    for i, pt in enumerate(ordered):
        if i % max(1, int(spacing / 0.5)) == 0:
            stitches.append(StitchPoint(
                x_mm=float(pt[1]),
                y_mm=float(pt[0]),
                command="stitch",
                color_index=spec.color_palette_index,
            ))

    return stitches


def _generate_edge_run_underlay(
    segment: Segment, spec: StitchSpec, density: float
) -> List[StitchPoint]:
    """Edge run underlay: trace contours at 0.5mm inset."""
    mask = segment.mask.astype(np.uint8) * 255

    # Inset by 1px
    kernel = np.ones((2, 2), np.uint8)
    eroded = cv2.erode(mask, kernel, iterations=1)

    contours, _ = cv2.findContours(eroded, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not contours:
        return []

    contour = max(contours, key=cv2.contourArea)
    spacing = 1.0 / density
    points = _interpolate_contour(contour, spacing)

    stitches = []
    for pt in points:
        stitches.append(StitchPoint(
            x_mm=float(pt[0]),
            y_mm=float(pt[1]),
            command="stitch",
            color_index=spec.color_palette_index,
        ))

    return stitches


def _generate_zigzag_underlay(segment: Segment, spec: StitchSpec) -> List[StitchPoint]:
    """Zigzag underlay at 90° to main fill angle."""
    zigzag_spec = StitchSpec(
        stitch_type="fill",
        density=2.0,
        angle_degrees=(spec.angle_degrees + 90) % 180,
        satin_width_mm=0,
        underlay_type="none",
        pull_compensation_mm=0,
        color_palette_index=spec.color_palette_index,
    )
    return _generate_fill_stitch(segment, zigzag_spec)


def _interpolate_contour(
    contour: np.ndarray, spacing_mm: float
) -> List[Tuple[float, float]]:
    """Interpolate contour points to uniform spacing."""
    if len(contour) < 2:
        return [(float(contour[0][0][0]), float(contour[0][0][1]))]

    points = contour.squeeze()
    if points.ndim == 1:
        return [(float(points[0]), float(points[1]))]

    # Build cumulative distances
    dists = [0.0]
    for i in range(1, len(points)):
        dx = float(points[i][0]) - float(points[i - 1][0])
        dy = float(points[i][1]) - float(points[i - 1][1])
        dists.append(dists[-1] + math.sqrt(dx * dx + dy * dy))

    total_dist = dists[-1]
    if total_dist == 0:
        return [(float(points[0][0]), float(points[0][1]))]

    num_steps = max(2, int(total_dist / spacing_mm))
    result: List[Tuple[float, float]] = []

    for step in range(num_steps + 1):
        target = step * total_dist / num_steps

        # Find segment containing target
        seg_idx = 0
        for i in range(1, len(dists)):
            if dists[i] >= target:
                seg_idx = i - 1
                break
        else:
            seg_idx = len(dists) - 2

        # Linear interpolation
        if seg_idx + 1 < len(points) and dists[seg_idx + 1] > dists[seg_idx]:
            t = (target - dists[seg_idx]) / (dists[seg_idx + 1] - dists[seg_idx])
            x = float(points[seg_idx][0]) + t * (float(points[seg_idx + 1][0]) - float(points[seg_idx][0]))
            y = float(points[seg_idx][1]) + t * (float(points[seg_idx + 1][1]) - float(points[seg_idx][1]))
        else:
            x = float(points[seg_idx][0])
            y = float(points[seg_idx][1])

        result.append((x, y))

    return result


def _order_skeleton_points(points: np.ndarray) -> np.ndarray:
    """Order skeleton points using KD-tree nearest neighbor."""
    if len(points) <= 1:
        return points

    ordered = [points[0]]
    current = points[0]
    
    visited = np.zeros(len(points), dtype=bool)
    visited[0] = True
    
    tree = cKDTree(points)
    
    for _ in range(1, len(points)):
        k = 2
        found = False
        while not found and k <= len(points):
            dists, idxs = tree.query(current, k=k)
            if k == 1 or isinstance(idxs, (int, np.integer)):
                idxs = [idxs]
                
            for idx in idxs:
                if not visited[idx]:
                    ordered.append(points[idx])
                    current = points[idx]
                    visited[idx] = True
                    found = True
                    break
            
            if not found:
                k = min(k * 2, len(points))
                if k == len(points):
                    # Last resort, just find first unvisited
                    unvisited = np.where(~visited)[0]
                    if len(unvisited) > 0:
                        idx = unvisited[0]
                        ordered.append(points[idx])
                        current = points[idx]
                        visited[idx] = True
                        found = True

    return np.array(ordered)


def _get_mask_boundary(mask: np.ndarray) -> np.ndarray | None:
    """Get boundary points of mask."""
    mask_uint8 = mask.astype(np.uint8) * 255
    contours, _ = cv2.findContours(mask_uint8, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not contours:
        return None
    return max(contours, key=cv2.contourArea)


def _ray_intersection(
    mask: np.ndarray, x: float, y: float, dx: float, dy: float, max_dist: float = 100
) -> float:
    """Cast a ray from (x, y) in direction (dx, dy) until it exits the mask."""
    h, w = mask.shape
    step = 0.5
    dist = 0.0

    while dist < max_dist:
        cx = int(x + dx * dist)
        cy = int(y + dy * dist)

        if cx < 0 or cx >= w or cy < 0 or cy >= h:
            return dist

        if not mask[cy, cx]:
            return dist

        dist += step

    return max_dist


def _find_runs(row_mask: np.ndarray) -> List[Tuple[int, int]]:
    """Find contiguous True runs in a 1D mask."""
    runs = []
    in_run = False
    start = 0

    for i, val in enumerate(row_mask):
        if val > 0 and not in_run:
            start = i
            in_run = True
        elif val == 0 and in_run:
            runs.append((start, i - 1))
            in_run = False

    if in_run:
        runs.append((start, len(row_mask) - 1))

    return runs


def _transform_stitches(
    stitches: List[StitchPoint], matrix: np.ndarray
) -> List[StitchPoint]:
    """Transform stitch coordinates using affine matrix."""
    result = []
    for stitch in stitches:
        px = np.array([stitch.x_mm, stitch.y_mm, 1.0])
        new_p = matrix @ px
        result.append(StitchPoint(
            x_mm=float(new_p[0]),
            y_mm=float(new_p[1]),
            command=stitch.command,
            color_index=stitch.color_index,
        ))
    return result


def _clip_long_stitches(
    stitches: List[StitchPoint], max_length_mm: float = 12.1
) -> List[StitchPoint]:
    """Split stitches longer than max_length_mm with intermediate jumps."""
    if len(stitches) < 2:
        return stitches

    result = [stitches[0]]
    for i in range(1, len(stitches)):
        prev = result[-1]
        curr = stitches[i]

        dx = curr.x_mm - prev.x_mm
        dy = curr.y_mm - prev.y_mm
        dist = math.sqrt(dx * dx + dy * dy)

        if dist > max_length_mm and curr.command == "stitch":
            # Insert intermediate jumps
            segments = int(math.ceil(dist / max_length_mm))
            for s in range(1, segments):
                t = s / segments
                result.append(StitchPoint(
                    x_mm=prev.x_mm + dx * t,
                    y_mm=prev.y_mm + dy * t,
                    command="jump",
                    color_index=curr.color_index,
                ))
            result.append(curr)
        else:
            result.append(curr)

    return result
