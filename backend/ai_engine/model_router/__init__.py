"""
Hardware-Aware Smart Model Router & Enhancement Mode Selector.
Selects ONLY required stages per input photograph and adapts scaling to device_tier (1-4).
"""

from enum import Enum
from typing import Any, Dict, List


class EnhancementMode(str, Enum):
    NATURAL_FACE = "natural_face"
    PROFESSIONAL_PORTRAIT = "professional_portrait"
    FULL_RESTORATION = "full_restoration"
    OLD_PHOTO = "old_photo"
    LOW_LIGHT = "low_light"
    BLUR_RECOVERY = "blur_recovery"
    SUPER_RESOLUTION = "super_resolution"
    MAX_DETAIL = "max_detail"


MODE_METADATA = [
    {"id": EnhancementMode.NATURAL_FACE.value, "label": "Natural Face Enhance", "desc": "Preserves natural skin pores & restores facial clarity last with GFPGAN."},
    {"id": EnhancementMode.PROFESSIONAL_PORTRAIT.value, "label": "Professional Portrait", "desc": "Balanced lighting, Men's/Women's/Universal detail & crisp eyes/beard."},
    {"id": EnhancementMode.FULL_RESTORATION.value, "label": "Full Photo Restoration", "desc": "Complete defect diagnosis: noise, blur, compression, lighting & faces."},
    {"id": EnhancementMode.OLD_PHOTO.value, "label": "Old Photo Restoration", "desc": "Repairs faded contrast, scratches/noise and vintage portrait structure."},
    {"id": EnhancementMode.LOW_LIGHT.value, "label": "Low-Light Recovery", "desc": "Recovers dark shadows cleanly without washing out bright highlights."},
    {"id": EnhancementMode.BLUR_RECOVERY.value, "label": "Blur Recovery", "desc": "Multi-band optical deblurring & high-pass edge clarity reconstruction."},
    {"id": EnhancementMode.SUPER_RESOLUTION.value, "label": "AI Super Resolution", "desc": "Dual-Band Real-ESRGAN + SwinIR resolution boost + GFPGAN final polish."},
    {"id": EnhancementMode.MAX_DETAIL.value, "label": "Maximum Detail Recovery", "desc": "Highest clarity setting + full-strength GFPGAN restoration executed last."},
]


class SmartModelRouter:
    """Routes restoration jobs based on enhancement mode, defect analysis, and user device tier."""

    @staticmethod
    def build_route_plan(
        mode: str,
        analysis: Dict[str, Any],
        device_tier: int = 2,
        requested_scale: int = 4,
    ) -> Dict[str, Any]:
        try:
            m = EnhancementMode(mode.lower())
        except ValueError:
            m = EnhancementMode.FULL_RESTORATION

        tier = max(1, min(4, int(device_tier)))
        # Heavy/Flagship user devices permit highest scale & detail budget;
        # lightweight phones cap output scale safely to stay responsive.
        max_scale_by_tier = {1: 2, 2: 2, 3: 4, 4: 4}[tier]
        effective_scale = min(max(1, int(requested_scale)), max_scale_by_tier) if requested_scale > 1 else 1

        is_blurry = bool(analysis.get("is_blurry", False))
        is_noisy = bool(analysis.get("is_noisy", False))
        is_low_light = bool(analysis.get("is_low_light", False))
        face_count = int(analysis.get("face_count", 0))

        plan: Dict[str, Any] = {
            "mode": m.value,
            "device_tier": tier,
            "effective_scale": effective_scale,
            "run_lighting": is_low_light or m in (EnhancementMode.LOW_LIGHT, EnhancementMode.FULL_RESTORATION, EnhancementMode.OLD_PHOTO),
            "run_denoise": is_noisy or m in (EnhancementMode.OLD_PHOTO, EnhancementMode.LOW_LIGHT),
            "run_deblur": is_blurry or m in (EnhancementMode.BLUR_RECOVERY, EnhancementMode.MAX_DETAIL, EnhancementMode.FULL_RESTORATION),
            "run_portrait_studio": face_count > 0 or m in (EnhancementMode.NATURAL_FACE, EnhancementMode.PROFESSIONAL_PORTRAIT),
            "run_super_res": effective_scale > 1,
            # GFPGAN + Final HD Clarity always runs LAST when faces exist or face/detail mode is chosen
            "run_gfpgan_last": (face_count > 0) or m in (
                EnhancementMode.NATURAL_FACE,
                EnhancementMode.PROFESSIONAL_PORTRAIT,
                EnhancementMode.OLD_PHOTO,
                EnhancementMode.MAX_DETAIL,
                EnhancementMode.FULL_RESTORATION,
            ),
            "clarity_boost": 92 if m in (EnhancementMode.MAX_DETAIL, EnhancementMode.BLUR_RECOVERY) else 82,
        }
        return plan
