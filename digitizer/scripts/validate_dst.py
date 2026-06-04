#!/usr/bin/env python3
"""
Validate a DST file and print its contents.
Usage: python -m digitizer.scripts.validate_dst <path-to-dst>
"""
import sys
import struct
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent.parent))

from app.dst_writer import DSTWriter, DSTValidationError


def main():
    if len(sys.argv) < 2:
        print('Usage: python -m digitizer.scripts.validate_dst <path-to-dst>')
        sys.exit(1)

    dst_path = Path(sys.argv[1])
    if not dst_path.exists():
        print(f'Error: File not found: {dst_path}')
        sys.exit(1)

    data = dst_path.read_bytes()
    file_size = len(data)

    print(f'📁 File: {dst_path.name}')
    print(f'   Size: {file_size:,} bytes')

    # Validate file size
    if (file_size - 512) % 3 != 0:
        print(f'❌ Invalid DST: (filesize - 512) % 3 = {(file_size - 512) % 3} (should be 0)')
        sys.exit(1)

    print(f'✅ Valid structure: ({file_size} - 512) / 3 = {(file_size - 512) // 3} stitch records')

    # Parse header
    header = data[:512]
    header_text = header.rstrip(b'\x20\x00').decode('ascii', errors='replace')

    # Extract fields
    def extract_field(haystack: str, prefix: str, length: int) -> str:
        start = haystack.find(prefix)
        if start < 0:
            return ''
        return haystack[start + len(prefix):start + len(prefix) + length].strip()

    la = extract_field(header_text, 'LA:', 16)
    st = extract_field(header_text, 'ST:', 7)
    co = extract_field(header_text, 'CO:', 3)
    px = extract_field(header_text, '+X:', 5)
    nx = extract_field(header_text, '-X:', 5)
    py = extract_field(header_text, '+Y:', 5)
    ny = extract_field(header_text, '-Y:', 5)
    ax = extract_field(header_text, 'AX:', 7)
    ay = extract_field(header_text, 'AY:', 7)

    print(f'\n📋 Header:')
    print(f'   Design Name: "{la}"')
    print(f'   Stitch Count: {st}')
    print(f'   Color Changes: {co}')
    print(f'   Max X: +{px}  Min X: -{nx}')
    print(f'   Max Y: +{py}  Min Y: -{ny}')
    print(f'   End Position: ({ax}, {ay})')

    # Parse body
    body = data[512:]
    records = (file_size - 512) // 3

    stitch_count = 0
    jump_count = 0
    color_changes = 0
    max_x = 0
    min_x = 0
    max_y = 0
    min_y = 0
    cur_x = 0
    cur_y = 0

    for i in range(min(records, 100000)):  # Safety limit
        offset = i * 3
        b0 = body[offset]
        b1 = body[offset + 1]
        b2 = body[offset + 2]

        # Decode movement (simplified)
        dx = 0
        dy = 0

        # X bits
        if b0 & 0x01: dx += 1
        if b0 & 0x02: dx -= 1
        if b0 & 0x04: dx += 9
        if b0 & 0x08: dx -= 9
        if b0 & 0x80: dx += 3
        if b0 & 0x10: dx -= 27
        if b1 & 0x08: dx += 81
        # Y bits
        if b0 & 0x20: dy += 1
        if b0 & 0x40: dy -= 1
        if b0 & 0x10: dy += 9
        if b0 & 0x08: dy -= 9
        if b1 & 0x02: dy += 3
        if b1 & 0x01: dy += 27
        if b1 & 0x80: dy += 9

        cur_x += dx
        cur_y += dy
        max_x = max(max_x, cur_x)
        min_x = min(min_x, cur_x)
        max_y = max(max_y, cur_y)
        min_y = min(min_y, cur_y)

        # Command
        cmd = b2 & 0xF3
        if cmd == 0xF3:  # End
            break
        elif cmd == 0xC3:  # Color change
            color_changes += 1
        elif cmd == 0x83:  # Jump
            jump_count += 1
        else:  # Normal stitch
            stitch_count += 1

    print(f'\n🔍 Analysis:')
    print(f'   Records analyzed: {i + 1}')
    print(f'   Stitches: {stitch_count}')
    print(f'   Jumps: {jump_count}')
    print(f'   Color changes: {color_changes}')
    print(f'   Bounding box: ({min_x}, {min_y}) — ({max_x}, {max_y})')
    print(f'   Dimensions: {max_x - min_x} × {max_y - min_y} tenths of mm')
    print(f'              : {(max_x - min_x) / 10:.1f} × {(max_y - min_y) / 10:.1f} mm')

    print(f'\n✅ DST file is valid!')


if __name__ == '__main__':
    main()
