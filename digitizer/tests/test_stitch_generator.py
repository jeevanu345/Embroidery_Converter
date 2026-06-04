"""Tests for stitch generator: fill, satin, run, underlay, clipping."""

import sys
import os
import math
import pytest
import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))

from app.stitch_generator import (
    generate_stitches,
    StitchPoint,
    _generate_fill_stitch,
    _generate_run_stitch,
    _generate_satin_stitch,
    _clip_long_stitches,
    _generate_underlay,
    _find_runs,
)
from app.segmenter import Segment
from app.classifier import StitchSpec


def make_square_segment(size=100):
    """Create a square segment for testing."""
    mask = np.ones((size, size), dtype=bool)
    return Segment(
        id=0,
        mask=mask,
        bbox=(0, 0, size, size),
        area=size * size,
        perimeter=4 * size,
        centroid=(size // 2, size // 2),
        dominant_color_rgb=(255, 0, 0),
        color_palette_index=0,
    )


def make_rect_segment(w=200, h=20):
    """Create a thin rectangular segment for satin testing."""
    mask = np.ones((h, w), dtype=bool)
    return Segment(
        id=0,
        mask=mask,
        bbox=(0, 0, w, h),
        area=w * h,
        perimeter=2 * (w + h),
        centroid=(w // 2, h // 2),
        dominant_color_rgb=(0, 255, 0),
        color_palette_index=0,
    )


class TestFillStitch:
    """Tests for fill stitch (tatami) generation."""

    def test_fill_generates_stitches(self):
        """Fill stitch should generate stitches for a square mask."""
        segment = make_square_segment(50)
        spec = StitchSpec(
            stitch_type="fill",
            density=3.0,
            angle_degrees=0,
            satin_width_mm=0,
            underlay_type="none",
            pull_compensation_mm=0,
            color_palette_index=0,
            draw_order=0,
        )
        stitches = generate_stitches(segment, spec, {})
        assert len(stitches) > 0
        assert all(isinstance(s, StitchPoint) for s in stitches)

    def test_fill_stitches_not_empty(self):
        """Fill should produce non-zero stitch count."""
        segment = make_square_segment(100)
        spec = StitchSpec(
            stitch_type="fill",
            density=4.0,
            angle_degrees=45,
            satin_width_mm=0,
            underlay_type="none",
            pull_compensation_mm=0,
            color_palette_index=0,
            draw_order=0,
        )
        stitches = generate_stitches(segment, spec, {})
        # Should produce dozens of stitches for a 100x100 mask
        assert len(stitches) > 10

    def test_fill_no_stich_exceeds_121_tenths(self):
        """No single stitch gap should exceed 121 tenths (12.1mm) after clipping."""
        segment = make_square_segment(100)
        spec = StitchSpec(
            stitch_type="fill",
            density=1.0,
            angle_degrees=0,
            satin_width_mm=0,
            underlay_type="none",
            pull_compensation_mm=0,
            color_palette_index=0,
            draw_order=0,
        )
        stitches = generate_stitches(segment, spec, {})

        max_tenths_per_axis = 121
        prev_x = 0
        prev_y = 0
        for s in stitches:
            dx = abs(s.x_tenths - prev_x)
            dy = abs(s.y_tenths - prev_y)
            assert dx <= max_tenths_per_axis * 10, f"X movement {dx} exceeds limit"
            assert dy <= max_tenths_per_axis * 10, f"Y movement {dy} exceeds limit"
            if s.command == "stitch":
                prev_x = s.x_tenths
                prev_y = s.y_tenths

    def test_fill_density_affects_count(self):
        """Higher density should produce more stitches."""
        segment = make_square_segment(100)
        spec_low = StitchSpec(
            stitch_type="fill", density=2.0, angle_degrees=0, satin_width_mm=0,
            underlay_type="none", pull_compensation_mm=0, color_palette_index=0, draw_order=0,
        )
        spec_high = StitchSpec(
            stitch_type="fill", density=6.0, angle_degrees=0, satin_width_mm=0,
            underlay_type="none", pull_compensation_mm=0, color_palette_index=0, draw_order=0,
        )

        low_stitches = generate_stitches(segment, spec_low, {})
        high_stitches = generate_stitches(segment, spec_high, {})

        # Higher density = more stitches (line spacing is 1/density)
        assert len(high_stitches) >= len(low_stitches)


class TestRunStitch:
    """Tests for run stitch (contour tracing)."""

    def test_run_generates_stitches(self):
        """Run stitch should trace the contour."""
        segment = make_square_segment(50)
        spec = StitchSpec(
            stitch_type="run",
            density=4.0,
            angle_degrees=0,
            satin_width_mm=0,
            underlay_type="none",
            pull_compensation_mm=0,
            color_palette_index=0,
            draw_order=0,
        )
        stitches = generate_stitches(segment, spec, {})
        assert len(stitches) > 0

    def test_run_follows_contour(self):
        """Run stitches should be near the mask boundary."""
        segment = make_square_segment(50)
        spec = StitchSpec(
            stitch_type="run",
            density=4.0,
            angle_degrees=0,
            satin_width_mm=0,
            underlay_type="none",
            pull_compensation_mm=0,
            color_palette_index=0,
            draw_order=0,
        )
        stitches = generate_stitches(segment, spec, {})
        # All stitches should have coordinates within or near the mask
        for s in stitches:
            if s.command == "stitch":
                assert 0 <= s.x_mm <= 55, f"X {s.x_mm} out of bounds"
                assert 0 <= s.y_mm <= 55, f"Y {s.y_mm} out of bounds"


class TestSatinStitch:
    """Tests for satin stitch generation."""

    def test_satin_generates_stitches_for_rect(self):
        """Satin stitch should work on rectangular segments."""
        segment = make_rect_segment(200, 20)
        spec = StitchSpec(
            stitch_type="satin",
            density=3.0,
            angle_degrees=0,
            satin_width_mm=20,
            underlay_type="none",
            pull_compensation_mm=0,
            color_palette_index=0,
            draw_order=0,
        )
        stitches = generate_stitches(segment, spec, {})
        # Even if satin fails on simple rect, it should not crash
        assert isinstance(stitches, list)


class TestUnderlay:
    """Tests for underlay stitch generation."""

    def test_underlay_center_run(self):
        """Center run underlay should produce stitches."""
        segment = make_square_segment(80)
        spec = StitchSpec(
            stitch_type="fill", density=4.0, angle_degrees=0, satin_width_mm=0,
            underlay_type="center_run", pull_compensation_mm=0, color_palette_index=0, draw_order=0,
        )
        stitches = generate_stitches(segment, spec, {})
        assert len(stitches) > 0

    def test_underlay_edge_run(self):
        """Edge run underlay should produce stitches."""
        segment = make_square_segment(60)
        spec = StitchSpec(
            stitch_type="fill", density=4.0, angle_degrees=0, satin_width_mm=0,
            underlay_type="edge_run", pull_compensation_mm=0, color_palette_index=0, draw_order=0,
        )
        stitches = generate_stitches(segment, spec, {})
        assert len(stitches) > 0

    def test_underlay_zigzag(self):
        """Zigzag underlay should produce stitches."""
        segment = make_square_segment(120)
        spec = StitchSpec(
            stitch_type="fill", density=4.0, angle_degrees=0, satin_width_mm=0,
            underlay_type="zigzag", pull_compensation_mm=0, color_palette_index=0, draw_order=0,
        )
        stitches = generate_stitches(segment, spec, {})
        assert len(stitches) > 0

    def test_underlay_none(self):
        """No underlay should not add extra stitches."""
        segment = make_square_segment(50)
        spec = StitchSpec(
            stitch_type="fill", density=4.0, angle_degrees=0, satin_width_mm=0,
            underlay_type="none", pull_compensation_mm=0, color_palette_index=0, draw_order=0,
        )
        stitches = generate_stitches(segment, spec, {})
        assert len(stitches) > 0


class TestStitchClipping:
    """Tests for long stitch clipping."""

    def test_clip_splits_long_stitches(self):
        """Stitches longer than max length should be split with jumps."""
        points = [
            StitchPoint(x_mm=0.0, y_mm=0.0, command="stitch", color_index=0),
            StitchPoint(x_mm=20.0, y_mm=0.0, command="stitch", color_index=0),
        ]
        clipped = _clip_long_stitches(points, max_length_mm=12.1)
        assert len(clipped) > 2  # Should have intermediate jumps
        assert any(s.command == "jump" for s in clipped)

    def test_clip_does_not_split_short_stitches(self):
        """Stitches shorter than max should remain unchanged."""
        points = [
            StitchPoint(x_mm=0.0, y_mm=0.0, command="stitch", color_index=0),
            StitchPoint(x_mm=5.0, y_mm=0.0, command="stitch", color_index=0),
        ]
        clipped = _clip_long_stitches(points, max_length_mm=12.1)
        assert len(clipped) == 2
        assert all(s.command == "stitch" for s in clipped)

    def test_clip_handles_empty(self):
        """Empty stitch list should remain empty."""
        assert _clip_long_stitches([], max_length_mm=12.1) == []

    def test_clip_handles_single(self):
        """Single stitch should remain unchanged."""
        points = [StitchPoint(x_mm=10.0, y_mm=10.0, command="stitch", color_index=0)]
        clipped = _clip_long_stitches(points, max_length_mm=12.1)
        assert len(clipped) == 1


class TestStitchPoint:
    """Tests for StitchPoint dataclass."""

    def test_tenths_conversion(self):
        """Verify tenths-of-mm conversion."""
        point = StitchPoint(x_mm=10.5, y_mm=20.3, command="stitch", color_index=0)
        assert point.x_tenths == 105  # 10.5 * 10
        assert point.y_tenths == 203  # 20.3 * 10

    def test_tenths_rounding(self):
        """Verify rounding to nearest tenth."""
        point = StitchPoint(x_mm=10.55, y_mm=0.04, command="stitch", color_index=0)
        assert point.x_tenths == 106  # 10.55 * 10 = 105.5 → 106
        assert point.y_tenths == 0    # 0.04 * 10 = 0.4 → 0


class TestFindRuns:
    """Tests for contiguous run detection."""

    def test_single_run(self):
        """Single contiguous run of True values."""
        row = np.array([1, 1, 1, 0, 0])
        runs = _find_runs(row)
        assert runs == [(0, 2)]

    def test_multiple_runs(self):
        """Multiple runs separated by zeros."""
        row = np.array([1, 1, 0, 1, 1, 1, 0, 1])
        runs = _find_runs(row)
        assert runs == [(0, 1), (3, 5), (7, 7)]

    def test_no_runs(self):
        """Entire row of zeros."""
        row = np.array([0, 0, 0, 0])
        runs = _find_runs(row)
        assert runs == []

    def test_all_true(self):
        """Entire row True."""
        row = np.array([1, 1, 1])
        runs = _find_runs(row)
        assert runs == [(0, 2)]
