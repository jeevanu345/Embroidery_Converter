"""Tests for DST binary writer: encoding, header, validation."""

import sys
import os
import struct
import pytest

# Add the parent directory to path for imports
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))

from app.dst_writer import DSTWriter, DSTValidationError


class TestDSTWriter:
    """Test the DST binary writer."""

    def setup_method(self):
        self.writer = DSTWriter()

    def test_write_empty_stitches_returns_valid_dst(self):
        """Writing empty stitch list should produce a valid minimal DST file."""
        data = self.writer.write([], "EMPTY")
        assert len(data) >= 512
        assert (len(data) - 512) % 3 == 0
        # Should contain at least the end command
        assert len(data) >= 515  # header + at least 1 record (end)

    def test_header_size_is_exactly_512(self):
        """DST header must be exactly 512 bytes."""
        data = self.writer.write([], "TEST")
        header = data[:512]
        assert len(header) == 512

    def test_header_contains_la_field(self):
        """Header should contain LA: label field."""
        data = self.writer.write([], "EMBROIDERY")
        header = data[:512].decode("ascii", errors="replace")
        assert "LA:" in header

    def test_header_contains_st_stitch_count(self):
        """Header should contain ST: stitch count field."""
        data = self.writer.write([], "TEST")
        header = data[:512].decode("ascii", errors="replace")
        assert "ST:" in header

    def test_header_contains_co_color_changes(self):
        """Header should contain CO: color changes field."""
        data = self.writer.write([], "TEST")
        header = data[:512].decode("ascii", errors="replace")
        assert "CO:" in header

    def test_header_terminator(self):
        """Last byte of header should be 0x1A terminator."""
        data = self.writer.write([], "TEST")
        assert data[511] == 0x1a

    def test_body_divisible_by_three(self):
        """Body size must be divisible by 3."""
        data = self.writer.write([], "TEST")
        body_size = len(data) - 512
        assert body_size % 3 == 0

    def test_encode_positive_x_movement(self):
        """Test encoding a positive X movement."""
        b0, b1, b2 = self.writer._encode_delta(1, 0, "stitch")
        # +1 X should set b0 bit 0
        assert (b0 & 0x01) != 0
        assert (b2 & 0x03) != 0  # stitch command

    def test_encode_positive_y_movement(self):
        """Test encoding a positive Y movement."""
        b0, b1, b2 = self.writer._encode_delta(0, 1, "stitch")
        # +1 Y should set b0 bit 2
        assert (b0 & 0x04) != 0

    def test_encode_jump_command(self):
        """Jump command should set bit 7 of byte 2."""
        _, _, b2 = self.writer._encode_delta(0, 0, "jump")
        assert (b2 & 0x80) != 0
        assert (b2 & 0x03) != 0

    def test_encode_color_change_command(self):
        """Color change command should set specific bits."""
        _, _, b2 = self.writer._encode_delta(0, 0, "color_change")
        assert (b2 & 0xC0) == 0xC0
        assert (b2 & 0x03) != 0

    def test_encode_end_command(self):
        """End command should be 0xF3."""
        _, _, b2 = self.writer._encode_delta(0, 0, "end")
        assert b2 == 0xF3

    def test_roundtrip_small_positive_x(self):
        """DST encoding should produce valid bytes for +5 X movement."""
        from app.stitch_generator import StitchPoint
        points = [
            StitchPoint(x_mm=0.0, y_mm=0.0, command="stitch", color_index=0),
            StitchPoint(x_mm=0.5, y_mm=0.0, command="stitch", color_index=0),  # dx=5 tenths
        ]
        data = self.writer.write(points, "TEST")
        assert (len(data) - 512) % 3 == 0
        assert len(data) > 512

    def test_large_movement_is_split(self):
        """Movements larger than 121 tenths should be split."""
        from app.stitch_generator import StitchPoint
        points = [
            StitchPoint(x_mm=0.0, y_mm=0.0, command="stitch", color_index=0),
            StitchPoint(x_mm=20.0, y_mm=0.0, command="stitch", color_index=0),  # 200 tenths > 121
        ]
        data = self.writer.write(points, "TEST")
        # Should produce more than 2 records (original 2 + splits)
        records_count = (len(data) - 512) // 3
        # At minimum: end record + the split movement should produce > 2 records
        assert records_count > 2

    def test_write_with_color_changes(self):
        """DST with color change commands should be valid."""
        from app.stitch_generator import StitchPoint
        points = [
            StitchPoint(x_mm=0.0, y_mm=0.0, command="stitch", color_index=0),
            StitchPoint(x_mm=10.0, y_mm=0.0, command="stitch", color_index=0),
            StitchPoint(x_mm=10.0, y_mm=10.0, command="color_change", color_index=1),
            StitchPoint(x_mm=0.0, y_mm=10.0, command="stitch", color_index=1),
        ]
        data = self.writer.write(points, "COLORS")
        assert (len(data) - 512) % 3 == 0

    def test_validate_rejects_too_small_file(self):
        """DST validation should reject files smaller than 512 bytes."""
        with pytest.raises(DSTValidationError):
            self.writer._validate(b"x" * 100)

    def test_validate_rejects_bad_body_size(self):
        """DST validation should reject body not divisible by 3."""
        header = b" " * 511 + b"\x1a"
        body = b"x" * 5  # 5 is not divisible by 3
        with pytest.raises(DSTValidationError):
            self.writer._validate(header + body)

    def test_validate_accepts_valid_file(self):
        """DST validation should accept a correctly formatted file."""
        data = self.writer.write([], "VALID")
        # Should not raise
        self.writer._validate(data)

    def test_design_name_truncation(self):
        """Design names longer than 16 chars should be truncated."""
        data = self.writer.write([], "VERY_LONG_DESIGN_NAME_HERE")
        header = data[:512].decode("ascii", errors="replace")
        # Name should be truncated to 16 chars
        la_line = [l for l in header.split("\r\n") if l.startswith("LA:")]
        assert len(la_line) > 0
        name_part = la_line[0][3:].strip()
        assert len(name_part) <= 16
