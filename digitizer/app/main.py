"""FastAPI digitizer microservice - Main application."""

import os
import io
import json
import time
import base64
import logging
from typing import Optional

from fastapi import FastAPI, File, Form, UploadFile, HTTPException, Depends, Header
from fastapi.responses import StreamingResponse, JSONResponse
from pydantic import BaseModel, Field

from .pipeline import DigitizePipeline
from .preprocessor import DesignTooSmallError

# Logging
logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"))
logger = logging.getLogger("digitizer")

app = FastAPI(title="Embroidery AI Digitizer", version="1.0.0")

# API key authentication
DIGITIZER_API_KEY = os.getenv("DIGITIZER_API_KEY", "")


async def verify_api_key(x_api_key: Optional[str] = Header(None)):
    """Verify the X-API-Key header if DIGITIZER_API_KEY is configured."""
    if not DIGITIZER_API_KEY:
        return  # No key configured — allow all (development mode)
    if x_api_key != DIGITIZER_API_KEY:
        raise HTTPException(status_code=401, detail="Invalid or missing API key")

# Settings model
class DigitizeSettings(BaseModel):
    fabric_type: str = Field(default="cotton")
    stitch_density: float = Field(default=4.0, ge=3.0, le=6.0)
    max_colors: int = Field(default=8, ge=1, le=16)
    pull_compensation_mm: float = Field(default=0.2, ge=0.0, le=0.5)
    underlay_enabled: bool = Field(default=True)

# Check for SAM checkpoint
SAM_CHECKPOINT = os.getenv("SAM_CHECKPOINT_PATH", "")
HAS_SAM = os.path.exists(SAM_CHECKPOINT) if SAM_CHECKPOINT else False

if not HAS_SAM:
    logger.warning("SAM checkpoint not found. Using OpenCV fallback mode.")


@app.get("/health")
async def health():
    return JSONResponse({
        "status": "ok",
        "mode": "sam" if HAS_SAM else "cv_fallback",
    })


@app.post("/digitize", dependencies=[Depends(verify_api_key)])
async def digitize(
    image: UploadFile = File(...),
    settings: str = Form(...),
):
    """
    Digitize an image into DST embroidery format.
    Accepts multipart form with image file and settings JSON string.
    Returns streaming newline-delimited JSON with progress events and final result.
    """
    start_time = time.time()

    try:
        # Parse settings
        try:
            parsed_settings = json.loads(settings)
            digitize_settings = DigitizeSettings(**parsed_settings)
        except (json.JSONDecodeError, ValueError) as e:
            raise HTTPException(status_code=400, detail=f"Invalid settings: {str(e)}")

        # Validate image
        if not image.content_type or not image.content_type.startswith("image/"):
            raise HTTPException(status_code=400, detail="File must be an image")

        image_bytes = await image.read()
        if len(image_bytes) == 0:
            raise HTTPException(status_code=400, detail="Empty image file")

        if len(image_bytes) > 15 * 1024 * 1024:
            raise HTTPException(status_code=400, detail="Image too large (max 15MB)")

        # Run pipeline
        pipeline = DigitizePipeline(
            has_sam=HAS_SAM,
            sam_checkpoint=SAM_CHECKPOINT,
        )

        settings_dict = {
            "fabric_type": digitize_settings.fabric_type,
            "stitch_density": digitize_settings.stitch_density,
            "max_colors": digitize_settings.max_colors,
            "pull_compensation_mm": digitize_settings.pull_compensation_mm,
            "underlay_enabled": digitize_settings.underlay_enabled,
        }

        result = pipeline.run(image_bytes, settings_dict)

        processing_time_ms = int((time.time() - start_time) * 1000)

        # Encode DST and preview as base64
        dst_base64 = base64.b64encode(result.dst_data).decode("utf-8")
        preview_base64 = base64.b64encode(result.preview_data).decode("utf-8")

        final_result = {
            "type": "result",
            "dstBase64": dst_base64,
            "previewBase64": preview_base64,
            "stitchCount": result.stitch_count,
            "threadColors": result.thread_colors,
            "estimatedSewTimeMinutes": result.estimated_sew_time_minutes,
            "processingTimeMs": processing_time_ms,
        }

        # Return as JSON response
        return JSONResponse(final_result)

    except DesignTooSmallError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.exception("Digitization failed")
        raise HTTPException(status_code=500, detail=str(e))
