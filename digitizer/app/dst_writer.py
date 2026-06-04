"""DST file writer: encodes stitch points into Tajima DST binary format."""

import struct
import logging
from typing import List

from .stitch_generator import StitchPoint

logger = logging.getLogger("digitizer.dst_writer")

MAX_DELTA = 121  # Maximum movement in tenths of mm
HEADER_SIZE = 512


class DSTValidationError(Exception):
    """Raised when DST file validation fails."""
    pass


class DSTWriter:
    """Writes DST binary files from stitch points."""

    def write(
        self, stitches: List[StitchPoint], design_name: str = "EMBROIDERY"
    ) -> bytes:
        """
        Convert stitch points to DST binary data.

        Args:
            stitches: List of stitch points
            design_name: Design name (max 16 chars)

        Returns:
            DST file as bytes
        """
        # Convert stitches to tenths-of-mm and filter DST records
        records = self._to_dst_records(stitches)

        # Compute statistics
        min_x, max_x, min_y, max_y, color_changes = self._compute_stats(records)

        # Build header
        header = self._build_header(
            design_name, len(records), color_changes,
            min_x, max_x, min_y, max_y, records,
        )

        # Build body
        body = b""
        for dx, dy, cmd in records:
            body += self._encode_delta(dx, dy, cmd)

        dst_data = header + body

        # Validate
        self._validate(dst_data)

        return dst_data

    def _to_dst_records(
        self, stitches: List[StitchPoint]
    ) -> List[tuple[int, int, str]]:
        """Convert stitch points to DST record format (dx, dy, cmd)."""
        if not stitches:
            return [(0, 0, "end")]

        records: List[tuple[int, int, str]] = []
        prev_x_tenths = 0
        prev_y_tenths = 0

        for stitch in stitches:
            x_tenths = stitch.x_tenths
            y_tenths = stitch.y_tenths

            dx = x_tenths - prev_x_tenths
            dy = y_tenths - prev_y_tenths

            # Split large movements
            max_abs = max(abs(dx), abs(dy))
            if max_abs > MAX_DELTA:
                # Split into multiple DST records
                segments = (max_abs + MAX_DELTA - 1) // MAX_DELTA
                for s in range(segments):
                    frac = (s + 1) / segments
                    sub_dx = int(dx * frac) - int(dx * s / segments)
                    sub_dy = int(dy * frac) - int(dy * s / segments)
                    # Clamp
                    sub_dx = max(-MAX_DELTA, min(MAX_DELTA, sub_dx))
                    sub_dy = max(-MAX_DELTA, min(MAX_DELTA, sub_dy))

                    cmd = stitch.command if s == segments - 1 else "jump"
                    records.append((sub_dx, sub_dy, cmd))
            else:
                records.append((dx, dy, stitch.command))

            if stitch.command == "stitch" or stitch.command == "jump":
                prev_x_tenths = x_tenths
                prev_y_tenths = y_tenths

        return records

    def _encode_delta(self, dx: int, dy: int, cmd: str) -> bytes:
        """
        Encode a single DST record (3 bytes).

        DST byte layout:
        Byte 0: X[0..7] in bit positions [0,4,1,5,2,6,3,7]
        Byte 1: Y[0..7] in bit positions [0,4,1,5,2,6,3,7]
        Byte 2: X[8] in bit 2, Y[8] in bit 5, command in bits 0,1,3,4,6,7

        Actually the standard is:
        X positive bits: byte0[0]=+1, byte0[4]=+2, byte1[0]=+4, byte1[4]=+8
        X negative bits: byte0[1]=-1, byte0[5]=-2, byte1[1]=-4, byte1[5]=-8
        Y positive bits: byte0[2]=+1, byte0[6]=+2, byte1[2]=+4, byte1[6]=+8
        Y negative bits: byte0[3]=-1, byte0[7]=-2, byte1[3]=-4, byte1[7]=-8
        Larger values use byte2 bits.
        """
        b0, b1, b2 = 0, 0, 0

        # Encode X delta
        abs_x = abs(dx)
        sign_x = 1 if dx >= 0 else -1

        if sign_x > 0:
            if abs_x & 1: b0 |= 0x01
            if abs_x & 2: b0 |= 0x10
            if abs_x & 4: b1 |= 0x01
            if abs_x & 8: b1 |= 0x10
        else:
            if abs_x & 1: b0 |= 0x02
            if abs_x & 2: b0 |= 0x20
            if abs_x & 4: b1 |= 0x02
            if abs_x & 8: b1 |= 0x08

        if abs_x & 16: b2 |= 0x04
        if abs_x & 32: b2 |= 0x08

        # Encode Y delta (Y is inverted in DST — positive = machine Y-)
        abs_y = abs(dy)
        sign_y = 1 if dy >= 0 else -1

        if sign_y > 0:
            if abs_y & 1: b0 |= 0x04
            if abs_y & 2: b0 |= 0x40
            if abs_y & 4: b1 |= 0x04
            if abs_y & 8: b1 |= 0x40
        else:
            if abs_y & 1: b0 |= 0x08
            if abs_y & 2: b0 |= 0x80
            if abs_y & 4: b1 |= 0x08
            if abs_y & 8: b1 |= 0x80

        if abs_y & 16: b2 |= 0x10
        if abs_y & 32: b2 |= 0x20

        # Command bits
        if cmd == "stitch":
            b2 |= 0x03  # Normal stitch
        elif cmd == "jump":
            b2 |= 0x83  # Jump stitch
        elif cmd == "color_change" or cmd == "trim":
            b2 |= 0xC3  # Color change
        elif cmd == "end":
            b2 = 0xF3  # End of design

        return bytes([b0, b1, b2])

    def _compute_stats(
        self, records: List[tuple[int, int, str]]
    ) -> tuple[int, int, int, int, int]:
        """Compute min/max extents and color changes."""
        x, y = 0, 0
        min_x, max_x = 0, 0
        min_y, max_y = 0, 0
        color_changes = 0

        for dx, dy, cmd in records:
            x += dx
            y += dy
            min_x = min(min_x, x)
            max_x = max(max_x, x)
            min_y = min(min_y, y)
            max_y = max(max_y, y)

            if cmd == "color_change":
                color_changes += 1

        # Final position
        end_x = x
        end_y = y

        return min_x, max_x, min_y, max_y, color_changes

    def _build_header(
        self,
        name: str,
        stitch_count: int,
        color_changes: int,
        min_x: int,
        max_x: int,
        min_y: int,
        max_y: int,
        records: List[tuple[int, int, str]],
    ) -> bytes:
        """Build 512-byte DST header."""
        # Truncate name to 16 chars
        name = name[:16].ljust(16)

        # Compute final position
        x, y = 0, 0
        for dx, dy, _ in records:
            x += dx
            y += dy

        # Build header lines
        lines = [
            f"LA:{name}\r\n",
            f"ST:{stitch_count:>7}\r\n",
            f"CO:{color_changes:>3}\r\n",
            f"+X:{max_x:>5}\r\n",
            f"-X:{abs(min_x):>5}\r\n",
            f"+Y:{max_y:>5}\r\n",
            f"-Y:{abs(min_y):>5}\r\n",
            f"AX:{x:+}\r\n",
            f"AY:{y:+}\r\n",
            f"MX:+0000\r\n",
            f"MY:+0000\r\n",
            f"PD:******\r\n",
        ]

        header_data = "".join(lines).encode("ascii", errors="replace")

        # Pad to 512 bytes
        if len(header_data) > 511:
            header_data = header_data[:511]

        # Fill remaining with spaces
        padding = b" " * (511 - len(header_data))
        header_data = header_data + padding

        # Terminate with 0x1A
        header_data = header_data + b"\x1a"

        # Ensure exactly 512 bytes
        if len(header_data) < HEADER_SIZE:
            header_data += b" " * (HEADER_SIZE - len(header_data))

        return header_data[:HEADER_SIZE]

    def _validate(self, data: bytes) -> None:
        """Validate DST file structure."""
        if len(data) < HEADER_SIZE:
            raise DSTValidationError(
                f"DST file too small: {len(data)} bytes (min {HEADER_SIZE})"
            )

        body_size = len(data) - HEADER_SIZE
        if body_size % 3 != 0:
            raise DSTValidationError(
                f"DST body size {body_size} is not divisible by 3"
            )
