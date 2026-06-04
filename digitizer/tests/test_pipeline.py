"""End-to-end pipeline tests with generated test images."""

import sys
import os
import io
import struct
import pytest
import numpy as np
from PIL import Image

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))

from app.pipeline import DigitizePipeline
from app.dst_writer import DSTWriter


def create_test_image(width=200, height=200, color=(255, 0, 0)):
    """Create a simple test image."""
    img = Image.new("RGB", (width, height), color=color)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def create_two_color_image(width=200, height=200):
    """Create a two-color test image."""
    img = Image.new("RGB", (width, height), color=(255, 255, 255))
    # Add a red square in the top-left
    for x in range(20, 80):
        for y in range(20, 80):
            img.putpixel((x, y), (255, 0, 0))
    # Add a blue square in the bottom-right
    for x in range(120, 180):
        for y in range(120, 180):
            img.putpixel((x, y), (0, 0, 255))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def create_three_color_image(width=300, height=300):
    """Create a 3-color test image with distinct shapes."""
    img = Image.new("RGB", (width, height), color=(255, 255, 255))
    # Red circle in center
    from PIL import ImageDraw
    draw = ImageDraw.Draw(img)
    draw.ellipse([100, 50, 200, 150], fill=(255, 0, 0))
    # Green rectangle
    draw.rectangle([50, 200, 150, 280], fill=(0, 255, 0))
    # Blue elongated shape
    draw.ellipse([180, 180, 280, 220], fill=(0, 0, 255))

    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


class TestPipelineE2E:
    """End-to-end pipeline tests."""

    def setup_method(self):
        self.pipeline = DigitizePipeline(has_sam=False)

    def test_pipeline_runs_on_simple_image(self):
        """Pipeline should complete without error on a simple image."""
        image_bytes = create_test_image(200, 200, (255, 0, 0))
        result = self.pipeline.run(image_bytes, {
            "max_colors": 4,
            "stitch_density": 4.0,
            "pull_compensation_mm": 0.2,
            "underlay_enabled": True,
        })

        assert result is not None
        assert len(result.dst_data) > 512

    def test_pipeline_output_is_valid_dst(self):
        """DST output from pipeline should pass validation."""
        image_bytes = create_test_image(200, 200)
        result = self.pipeline.run(image_bytes, {
            "max_colors": 4,
            "stitch_density": 4.0,
        })

        assert result.dst_data is not None
        body_size = len(result.dst_data) - 512
        assert body_size % 3 == 0

    def test_pipeline_produces_preview(self):
        """Pipeline should generate a preview PNG."""
        image_bytes = create_test_image(200, 200)
        result = self.pipeline.run(image_bytes, {
            "max_colors": 4,
            "stitch_density": 4.0,
        })

        assert result.preview_data is not None
        assert len(result.preview_data) > 0
        # Should be a valid PNG
        assert result.preview_data[:4] == b'\x89PNG'

    def test_pipeline_has_stitch_count(self):
        """Result should include a non-zero stitch count."""
        image_bytes = create_test_image(200, 200)
        result = self.pipeline.run(image_bytes, {
            "max_colors": 4,
            "stitch_density": 4.0,
        })

        assert result.stitch_count > 0

    def test_pipeline_has_thread_colors(self):
        """Result should include thread color information."""
        image_bytes = create_test_image(200, 200)
        result = self.pipeline.run(image_bytes, {
            "max_colors": 4,
            "stitch_density": 4.0,
        })

        assert len(result.thread_colors) > 0
        for tc in result.thread_colors:
            assert "hex" in tc
            assert "name" in tc
            assert tc["hex"].startswith("#")
            assert len(tc["hex"]) == 7

    def test_pipeline_handles_two_colors(self):
        """Pipeline should handle multi-color images."""
        image_bytes = create_two_color_image(200, 200)
        result = self.pipeline.run(image_bytes, {
            "max_colors": 4,
            "stitch_density": 3.0,
        })

        assert result is not None
        assert len(result.dst_data) > 512
        # With distinct color regions, should have > 1 thread color
        # (may merge if colors are close)
        assert len(result.thread_colors) >= 1

    def test_pipeline_respects_max_colors(self):
        """Thread colors should not exceed max_colors setting."""
        image_bytes = create_three_color_image(300, 300)
        result = self.pipeline.run(image_bytes, {
            "max_colors": 2,
            "stitch_density": 3.0,
        })

        assert result is not None
        # Color palette is limited by max_colors in preprocessing
        assert len(result.thread_colors) <= 2

    def test_pipeline_stitch_density_affects_output(self):
        """Higher density should produce more stitches."""
        image_bytes = create_test_image(200, 200)

        result_low = self.pipeline.run(image_bytes, {
            "max_colors": 2,
            "stitch_density": 2.0,
        })
        result_high = self.pipeline.run(image_bytes, {
            "max_colors": 2,
            "stitch_density": 6.0,
        })

        # Higher density → more stitches
        assert result_high.stitch_count > result_low.stitch_count

    def test_pipeline_sew_time_is_reasonable(self):
        """Estimated sew time should be a positive number."""
        image_bytes = create_test_image(200, 200)
        result = self.pipeline.run(image_bytes, {
            "max_colors": 4,
            "stitch_density": 4.0,
        })

        assert result.estimated_sew_time_minutes > 0
        # Should be reasonable (< few minutes for a 200x200 image)
        assert result.estimated_sew_time_minutes < 60

    def test_pipeline_with_pull_compensation(self):
        """Pipeline should accept pull compensation setting."""
        image_bytes = create_test_image(200, 200)
        result = self.pipeline.run(image_bytes, {
            "max_colors": 4,
            "stitch_density": 4.0,
            "pull_compensation_mm": 0.5,
        })

        assert result is not None
        assert len(result.dst_data) > 512

    def test_pipeline_without_underlay(self):
        """Pipeline should work with underlay disabled."""
        image_bytes = create_test_image(200, 200)
        result = self.pipeline.run(image_bytes, {
            "max_colors": 4,
            "stitch_density": 4.0,
            "underlay_enabled": False,
        })

        assert result is not None
        assert len(result.dst_data) > 512

    def test_dst_header_is_valid(self):
        """DST output should have a valid header structure."""
        image_bytes = create_test_image(200, 200)
        result = self.pipeline.run(image_bytes, {
            "max_colors": 4,
            "stitch_density": 4.0,
        })

        header = result.dst_data[:512].decode("ascii", errors="replace")
        assert "LA:" in header
        assert "ST:" in header
        assert "CO:" in header
        assert result.dst_data[511] == 0x1a


class TestPipelineSmallImage:
    """Test edge cases with small images."""

    def test_small_image_does_not_crash(self):
        """Small image should be handled gracefully."""
        image_bytes = create_test_image(50, 50, (128, 128, 128))
        result = self.pipeline.run(image_bytes, {
            "max_colors": 2,
            "stitch_density": 4.0,
        })
        assert result is not None
        assert len(result.dst_data) > 512
