"""Image segmenter: SAM or OpenCV fallback."""

import logging
from dataclasses import dataclass
from typing import List, Tuple, Optional

import numpy as np
import cv2

logger = logging.getLogger("digitizer.segmenter")


@dataclass
class Segment:
    """A segmented region in the image."""
    id: int
    mask: np.ndarray  # H×W bool
    bbox: Tuple[int, int, int, int]  # x, y, w, h
    area: int
    perimeter: float
    centroid: Tuple[float, float]
    dominant_color_rgb: Tuple[int, int, int]
    color_palette_index: int


class ImageSegmenter:
    """Segments an image into distinct regions using SAM or OpenCV fallback."""

    def __init__(self, has_sam: bool = False, sam_checkpoint: str = ""):
        self.has_sam = has_sam
        self.sam_checkpoint = sam_checkpoint
        self._sam_generator = None

    def _init_sam(self):
        """Lazy-load SAM."""
        if self._sam_generator is not None:
            return self._sam_generator

        try:
            from segment_anything import sam_model_registry, SamAutomaticMaskGenerator
            import torch

            device = "cuda" if torch.cuda.is_available() else "cpu"
            logger.info(f"Loading SAM on {device}")

            model = sam_model_registry["vit_h"](checkpoint=self.sam_checkpoint)
            model.to(device)
            model.eval()

            self._sam_generator = SamAutomaticMaskGenerator(
                model=model,
                points_per_side=32,
                pred_iou_thresh=0.86,
                stability_score_thresh=0.92,
                box_nms_thresh=0.7,
                min_mask_region_area=200,
            )
            logger.info("SAM loaded successfully")
            return self._sam_generator
        except Exception as e:
            logger.warning(f"Failed to load SAM: {e}. Falling back to OpenCV.")
            self.has_sam = False
            return None

    def segment(
        self,
        image_rgb: np.ndarray,
        alpha_mask: np.ndarray,
        color_palette: List[Tuple[int, int, int]],
    ) -> List[Segment]:
        """
        Segment image into distinct regions.

        Returns list of Segment objects.
        """
        if self.has_sam:
            return self._segment_sam(image_rgb, alpha_mask, color_palette)
        return self._segment_cv(image_rgb, alpha_mask, color_palette)

    def _segment_sam(
        self,
        image_rgb: np.ndarray,
        alpha_mask: np.ndarray,
        color_palette: List[Tuple[int, int, int]],
    ) -> List[Segment]:
        """Use SAM for segmentation."""
        generator = self._init_sam()
        if generator is None:
            return self._segment_cv(image_rgb, alpha_mask, color_palette)

        sam_masks = generator.generate(image_rgb)

        segments: List[Segment] = []
        seg_id = 0

        for mask_data in sam_masks:
            mask = mask_data["segmentation"]

            # Filter: must overlap with design mask
            overlap = np.sum(mask & alpha_mask)
            if overlap < 200:  # Minimum 200 pixels overlap
                continue

            # Post-process mask
            mask = mask & alpha_mask
            mask = mask.astype(np.uint8) * 255

            # Morphological closing
            kernel = np.ones((3, 3), np.uint8)
            mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, kernel)

            mask_bool = mask > 0

            # Compute properties
            contours, _ = cv2.findContours(
                mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE
            )

            if not contours:
                continue

            contour = max(contours, key=cv2.contourArea)
            area = cv2.contourArea(contour)

            if area < 200:
                continue

            x, y, w, h = cv2.boundingRect(contour)
            perimeter = cv2.arcLength(contour, True)

            M = cv2.moments(contour)
            if M["m00"] > 0:
                cx = M["m10"] / M["m00"]
                cy = M["m01"] / M["m00"]
            else:
                cx, cy = x + w / 2, y + h / 2

            # Dominant color
            mask_pixels = image_rgb[mask_bool]
            if len(mask_pixels) > 0:
                median_color = np.median(mask_pixels, axis=0)
                dominant = find_nearest_palette_color(median_color, color_palette)
            else:
                dominant = color_palette[0] if color_palette else (0, 0, 0)

            segments.append(Segment(
                id=seg_id,
                mask=mask_bool,
                bbox=(x, y, w, h),
                area=int(area),
                perimeter=perimeter,
                centroid=(cx, cy),
                dominant_color_rgb=dominant,
                color_palette_index=find_palette_index(dominant, color_palette),
            ))
            seg_id += 1

        if not segments:
            return self._segment_cv(image_rgb, alpha_mask, color_palette)

        return segments

    def _segment_cv(
        self,
        image_rgb: np.ndarray,
        alpha_mask: np.ndarray,
        color_palette: List[Tuple[int, int, int]],
    ) -> List[Segment]:
        """OpenCV-based segmentation fallback."""
        h, w = image_rgb.shape[:2]
        segments: List[Segment] = []
        seg_id = 0

        # Method 1: Segment by color
        for palette_idx, palette_color in enumerate(color_palette):
            # Create mask for this color
            color_mask = np.zeros((h, w), dtype=np.uint8)
            palette_arr = np.array(palette_color)

            # Find pixels close to this palette color
            diff = np.abs(image_rgb.astype(np.int32) - palette_arr.astype(np.int32))
            distance = np.sum(diff, axis=2)
            color_mask[distance < 60] = 255

            # Intersect with alpha mask
            color_mask[~alpha_mask] = 0

            # Find connected components
            num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(
                color_mask, connectivity=8
            )

            for i in range(1, num_labels):
                area = stats[i, cv2.CC_STAT_AREA]
                if area < 200 or area > 0.95 * w * h:
                    continue

                component_mask = (labels == i)

                # Find contour
                comp_uint8 = component_mask.astype(np.uint8) * 255
                contours, _ = cv2.findContours(
                    comp_uint8, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE
                )

                if not contours:
                    continue

                contour = max(contours, key=cv2.contourArea)
                x, y, bw, bh = cv2.boundingRect(contour)
                perimeter = cv2.arcLength(contour, True)

                M = cv2.moments(contour)
                if M["m00"] > 0:
                    cx = M["m10"] / M["m00"]
                    cy = M["m01"] / M["m00"]
                else:
                    cx, cy = x + bw / 2, y + bh / 2

                segments.append(Segment(
                    id=seg_id,
                    mask=component_mask,
                    bbox=(x, y, bw, bh),
                    area=int(area),
                    perimeter=perimeter,
                    centroid=(cx, cy),
                    dominant_color_rgb=palette_color,
                    color_palette_index=palette_idx,
                ))
                seg_id += 1

        # Method 2: Edge-based if color-based found few segments
        if len(segments) < 2:
            gray = cv2.cvtColor(image_rgb, cv2.COLOR_RGB2GRAY)
            gray = cv2.bilateralFilter(gray, 9, 75, 75)
            edges = cv2.Canny(gray, 50, 150)

            kernel = np.ones((3, 3), np.uint8)
            edges = cv2.dilate(edges, kernel, iterations=1)

            contours, _ = cv2.findContours(
                edges, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE
            )

            for i, contour in enumerate(contours):
                area = cv2.contourArea(contour)
                if area < 200 or area > 0.95 * w * h:
                    continue

                mask = np.zeros((h, w), dtype=np.uint8)
                cv2.drawContours(mask, [contour], -1, 255, -1)
                mask = mask & (alpha_mask.astype(np.uint8) * 255)
                mask_bool = mask > 0

                if np.sum(mask_bool) < 100:
                    continue

                x, y, bw, bh = cv2.boundingRect(contour)
                perimeter = cv2.arcLength(contour, True)

                M = cv2.moments(contour)
                if M["m00"] > 0:
                    cx = M["m10"] / M["m00"]
                    cy = M["m01"] / M["m00"]
                else:
                    cx, cy = x + bw / 2, y + bh / 2

                # Find dominant color in this contour
                contour_pixels = image_rgb[mask_bool]
                if len(contour_pixels) > 0:
                    median_color = np.median(contour_pixels, axis=0)
                    dominant = find_nearest_palette_color(median_color, color_palette)
                else:
                    dominant = color_palette[0] if color_palette else (0, 0, 0)

                segments.append(Segment(
                    id=seg_id,
                    mask=mask_bool,
                    bbox=(x, y, bw, bh),
                    area=int(area),
                    perimeter=perimeter,
                    centroid=(cx, cy),
                    dominant_color_rgb=dominant,
                    color_palette_index=find_palette_index(dominant, color_palette),
                ))
                seg_id += 1

        return segments


def find_nearest_palette_color(
    color: np.ndarray,
    palette: List[Tuple[int, int, int]],
) -> Tuple[int, int, int]:
    """Find the nearest color in the palette."""
    if not palette:
        return (0, 0, 0)

    palette_arr = np.array(palette)
    color_arr = np.array(color)
    distances = np.sum((palette_arr - color_arr) ** 2, axis=1)
    idx = np.argmin(distances)
    return palette[idx]


def find_palette_index(
    color: Tuple[int, int, int],
    palette: List[Tuple[int, int, int]],
) -> int:
    """Find the index of a color in the palette."""
    for i, pc in enumerate(palette):
        if pc == color:
            return i
    return 0
