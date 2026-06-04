#!/usr/bin/env python3
"""
Run the digitizer pipeline directly without HTTP server.
Usage: python -m digitizer.scripts.test_pipeline <path-to-image>
"""
import sys
import time
import base64
import argparse
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent.parent))

from app.pipeline import DigitizePipeline, DigitizeSettings


def main():
    parser = argparse.ArgumentParser(description='Test digitizer pipeline on an image')
    parser.add_argument('image', help='Path to input image (PNG/JPEG)')
    parser.add_argument('--fabric', default='cotton', help='Fabric type')
    parser.add_argument('--density', type=float, default=4.0, help='Stitch density (3-6)')
    parser.add_argument('--colors', type=int, default=8, help='Max colors (1-16)')
    parser.add_argument('--pull-comp', type=float, default=0.2, help='Pull compensation mm')
    parser.add_argument('--no-underlay', action='store_false', dest='underlay', help='Disable underlay')
    parser.add_argument('--out-dir', default='./test-output', help='Output directory')
    args = parser.parse_args()

    image_path = Path(args.image)
    if not image_path.exists():
        print(f'Error: File not found: {args.image}')
        sys.exit(1)

    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    settings = DigitizeSettings(
        fabric_type=args.fabric,
        stitch_density=args.density,
        max_colors=args.colors,
        pull_compensation_mm=args.pull_comp,
        underlay_enabled=args.underlay,
    )

    # Read image
    with open(image_path, 'rb') as f:
        image_bytes = f.read()

    pipeline = DigitizePipeline()
    print(f'🚀 Running pipeline on {image_path.name}...')
    print(f'   Settings: {settings}')
    print()

    stage_timings = {}
    total_start = time.time()

    def on_progress(stage: str, progress: int, message: str):
        elapsed = time.time() - total_start
        print(f'  [{elapsed:5.1f}s] [{stage:>20s}] {progress:3d}% — {message}')

    try:
        result = pipeline.run(image_bytes, settings, on_progress)
    except Exception as e:
        print(f'\n❌ Pipeline failed: {e}')
        sys.exit(1)

    total_elapsed = time.time() - total_start

    print(f'\n✅ Pipeline complete in {total_elapsed:.1f}s')
    print(f'   Stitches: {result.stitch_count:,}')
    print(f'   Colors: {len(result.thread_colors)}')
    print(f'   Est. sew time: {result.estimated_sew_time_minutes:.1f} min')
    print(f'   Processing time: {result.processing_time_ms}ms')

    # Save DST
    dst_path = out_dir / f'{image_path.stem}.dst'
    dst_bytes = base64.b64decode(result.dst_base64)
    dst_path.write_bytes(dst_bytes)
    print(f'\n📁 DST saved to: {dst_path} ({len(dst_bytes):,} bytes)')

    # Save preview
    preview_path = out_dir / f'{image_path.stem}_preview.png'
    preview_bytes = base64.b64decode(result.preview_base64)
    preview_path.write_bytes(preview_bytes)
    print(f'📁 Preview saved to: {preview_path} ({len(preview_bytes):,} bytes)')

    # Thread colors
    if result.thread_colors:
        print('\n🎨 Thread Colors:')
        for tc in result.thread_colors:
            print(f'   {tc.hex} ({tc.name}) — {tc.pixel_percentage:.1f}%')


if __name__ == '__main__':
    main()
