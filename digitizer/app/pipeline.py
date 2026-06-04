"""Pipeline orchestrator for the AI digitization process."""

import io
import time
import logging
from dataclasses import dataclass, field
from typing import List, Dict, Any, Optional

import numpy as np
import cv2
from PIL import Image

from .preprocessor import preprocess, PreprocessResult, DesignTooSmallError
from .segmenter import ImageSegmenter, Segment
from .classifier import classify_segment, StitchSpec
from .stitch_generator import generate_stitches, StitchPoint
from .path_optimizer import optimize
from .dst_writer import DSTWriter
from .preview_generator import generate_preview

logger = logging.getLogger("digitizer.pipeline")


@dataclass
class PipelineResult:
    """Result of the digitization pipeline."""
    dst_data: bytes
    preview_data: bytes
    stitch_count: int
    thread_colors: List[Dict[str, Any]]
    estimated_sew_time_minutes: float


class DigitizePipeline:
    """Orchestrates the full digitization pipeline."""

    def __init__(self, has_sam: bool = False, sam_checkpoint: str = ""):
        self.has_sam = has_sam
        self.sam_checkpoint = sam_checkpoint
        self.segmenter = ImageSegmenter(has_sam=has_sam, sam_checkpoint=sam_checkpoint)

    def run(self, image_bytes: bytes, settings: Dict[str, Any]) -> PipelineResult:
        """
        Run the full digitization pipeline.

        Args:
            image_bytes: Raw image bytes (PNG/JPEG)
            settings: Dictionary with digitization settings

        Returns:
            PipelineResult with DST data, preview, and metadata
        """
        t0 = time.time()

        # Stage 1: Preprocessing
        t1 = time.time()
        logger.info("Stage 1: Preprocessing")
        preprocess_result = preprocess(image_bytes, max_colors=settings.get("max_colors", 8))
        logger.info(f"  Preprocessing done in {time.time() - t1:.2f}s")

        # Stage 2: Segmentation
        t2 = time.time()
        logger.info("Stage 2: Segmentation")
        segments = self.segmenter.segment(
            preprocess_result.image_rgb,
            preprocess_result.alpha_mask,
            preprocess_result.color_palette,
        )
        logger.info(f"  Found {len(segments)} segments in {time.time() - t2:.2f}s")

        if not segments:
            # Create a single segment from the whole image
            h, w = preprocess_result.image_rgb.shape[:2]
            full_mask = np.ones((h, w), dtype=bool)
            segments = [
                Segment(
                    id=0,
                    mask=full_mask,
                    bbox=(0, 0, w, h),
                    area=w * h,
                    perimeter=2 * (w + h),
                    centroid=(w // 2, h // 2),
                    dominant_color_rgb=preprocess_result.color_palette[0] if preprocess_result.color_palette else (0, 0, 0),
                    color_palette_index=0,
                )
            ]

        # Stage 3: Classification
        t3 = time.time()
        logger.info("Stage 3: Classification")
        stitch_specs: List[StitchSpec] = []
        density = settings.get("stitch_density", 4.0)
        pull_comp = settings.get("pull_compensation_mm", 0.2)
        underlay = settings.get("underlay_enabled", True)

        dpi = preprocess_result.metadata.get("dpi", 96)

        for i, segment in enumerate(segments):
            spec = classify_segment(
                segment,
                stitch_density=density,
                pull_compensation_mm=pull_comp,
                underlay_enabled=underlay,
                dpi=dpi,
            )
            spec.draw_order = i
            stitch_specs.append(spec)

        logger.info(f"  Classified {len(stitch_specs)} segments in {time.time() - t3:.2f}s")

        # Stage 4: Stitch generation
        t4 = time.time()
        logger.info("Stage 4: Stitch generation")
        segments_with_stitches: List[tuple] = []

        for segment, spec in zip(segments, stitch_specs):
            stitches = generate_stitches(segment, spec, settings)
            segments_with_stitches.append((segment, spec, stitches))

        logger.info(f"  Generated stitches in {time.time() - t4:.2f}s")

        # Stage 5: Path optimization
        t5 = time.time()
        logger.info("Stage 5: Path optimization")
        color_palette_rgb = preprocess_result.color_palette
        optimized_stitches = optimize(segments_with_stitches, color_palette_rgb)
        logger.info(f"  Optimized path in {time.time() - t5:.2f}s")

        # Stage 6: DST writing
        t6 = time.time()
        logger.info("Stage 6: DST writing")
        writer = DSTWriter()
        dst_data = writer.write(optimized_stitches, "EMBROIDERY")
        logger.info(f"  Wrote DST in {time.time() - t6:.2f}s")

        # Collect thread colors
        used_indices = set()
        for stitch in optimized_stitches:
            if hasattr(stitch, 'color_index'):
                used_indices.add(stitch.color_index)

        thread_colors = []
        for idx in sorted(used_indices):
            if idx < len(color_palette_rgb):
                color = color_palette_rgb[idx]
                hex_color = "#{:02x}{:02x}{:02x}".format(
                    int(color[0]), int(color[1]), int(color[2])
                )
                thread_colors.append({
                    "hex": hex_color,
                    "name": f"Color {idx + 1}",
                    "pixel_percentage": round(100 / max(len(used_indices), 1), 1),
                })

        # Count actual stitches (non-jump, non-color-change)
        stitch_count = sum(
            1 for s in optimized_stitches if s.command == "stitch"
        )

        # Estimate sew time (rough: 600 stitches/minute)
        estimated_sew_time = stitch_count / 600.0

        # Stage 7: Preview
        t7 = time.time()
        logger.info("Stage 7: Preview generation")
        preview_data = generate_preview(optimized_stitches, thread_colors)
        logger.info(f"  Generated preview in {time.time() - t7:.2f}s")

        total_time = time.time() - t0
        logger.info(f"Pipeline completed in {total_time:.2f}s")

        return PipelineResult(
            dst_data=dst_data,
            preview_data=preview_data,
            stitch_count=stitch_count,
            thread_colors=thread_colors,
            estimated_sew_time_minutes=round(estimated_sew_time, 2),
        )
