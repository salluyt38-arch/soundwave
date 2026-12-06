"""
Unified Hardware-Adaptive AI Restoration Pipeline (backend/ai_engine/pipelines).
Coordinates SmartModelRouter + Image Defect Analysis + Lighting + Restoration
+ Super-Resolution + Final-Stage GFPGAN & High-Clarity Reconstruction.
Adapts target workload automatically to user's reported device_tier (1-4).
"""

import time
from typing import Any, Dict, Tuple
from PIL import Image

from gpu_infrastructure.orchestrator.pipeline_orchestrator import orchestrator
from ..model_registry import AIModelRegistry
from ..model_router import MODE_METADATA, SmartModelRouter
from ..model_loader import ModelLoader


class UnifiedRestorationPipeline:
    """Top-level backend orchestrator unifying gpu_infrastructure & backend/ai_engine."""

    def __init__(self):
        self.registry = AIModelRegistry()
        self.loader = ModelLoader()

    def get_engine_status(self) -> Dict[str, Any]:
        report = self.registry.inspect_models()
        report["modes"] = MODE_METADATA
        return report

    def enhance(
        self,
        img: Image.Image,
        mode: str = "full_restoration",
        device_tier: int = 2,
        scale: int = 4,
        portrait_profile: str = "universal",
        color_profile: str = "natural_pro",
        face_fidelity: int = 85,
        detail_strength: int = 85,
        denoising: int = 0,
        sharpness: int = 85,
        color_correction: int = 90,
        exposure_preserve: int = 0,
        identity_preservation: int = 85,
    ) -> Tuple[Image.Image, Dict[str, Any]]:
        start = time.time()
        _, diag = orchestrator.analyzer.execute(img)
        plan = SmartModelRouter.build_route_plan(
            mode=mode,
            analysis=diag,
            device_tier=device_tier,
            requested_scale=scale,
        )

        # Configure portrait profile automatically when user selects Natural/Portrait modes without override
        eff_portrait = portrait_profile
        eff_bokeh = 8 if mode == "professional_portrait" else 0
        eff_denoise = max(int(denoising), 35 if mode in ("old_photo", "low_light") else int(denoising))

        enhanced, steps, telemetry = orchestrator.run_auto_enhance(
            img,
            target_scale=plan["effective_scale"],
            allow_face_restore=plan["run_gfpgan_last"],
            bokeh_radius=eff_bokeh,
            portrait_profile=eff_portrait,
            color_profile=color_profile,
            ai_clarity=plan["clarity_boost"],
            face_restoration_strength=int(face_fidelity),
            detail_recovery=int(detail_strength),
            skin_texture_fidelity=85,
            noise_reduction_strength=eff_denoise,
            exposure_adj=int(exposure_preserve),
            color_fidelity=int(color_correction),
            sharpness=int(sharpness),
            identity_preservation=int(identity_preservation),
        )

        telemetry["route_plan"] = plan
        telemetry["total_pipeline_sec"] = round(time.time() - start, 2)
        return enhanced, telemetry


unified_pipeline = UnifiedRestorationPipeline()
