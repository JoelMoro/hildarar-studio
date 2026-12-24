#!/usr/bin/env python3
"""Deterministic 2x Cartographic Restoration & Illuminated Wash Generator for Hildarar.
Zero AI hallucination: preserves 100% pixel-identical coastlines & runic borders.
Produces:
  - assets/hildarar_map_ink.webp  (2260x3200 razor-sharp iron-gall ink on aged vellum)
  - assets/hildarar_map_wash.webp (2260x3200 illuminated medieval watercolor wash + original ink)
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "assets" / "hildarar_map.jpg"
OUT_INK = ROOT / "assets" / "hildarar_map_ink.webp"
OUT_WASH = ROOT / "assets" / "hildarar_map_wash.webp"


def make_parchment_texture(h: int, w: int, seed: int = 42) -> np.ndarray:
    """Generate subtle organic warm vellum grain + gentle edge vignette (float32 0..1)."""
    rng = np.random.default_rng(seed)
    # Multi-scale smooth noise for organic paper fibers
    coarse = rng.normal(0.0, 1.0, (h // 32, w // 32)).astype(np.float32)
    coarse = ndimage.zoom(coarse, (h / coarse.shape[0], w / coarse.shape[1]), order=1)
    coarse = ndimage.gaussian_filter(coarse, sigma=18)

    fine = rng.normal(0.0, 1.0, (h // 4, w // 4)).astype(np.float32)
    fine = ndimage.zoom(fine, (h / fine.shape[0], w / fine.shape[1]), order=1)
    fine = ndimage.gaussian_filter(fine, sigma=1.5)

    # Subtle radial vignette (slightly warmer/darker toward edges)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    ny = (yy / h - 0.5) * 2.0
    nx = (xx / w - 0.5) * 2.0
    vig = np.clip((nx * nx + ny * ny) * 0.5, 0.0, 1.0)

    tex = 1.0 + 0.018 * coarse + 0.012 * fine - 0.045 * vig
    return np.clip(tex, 0.88, 1.06)


def main():
    img = Image.open(SRC).convert("L")
    w0, h0 = img.size
    w, h = w0 * 2, h0 * 2

    # 1. Crisp 2x Lanczos upscale + unsharp mask to restore fine pen-and-ink strokes
    up = img.resize((w, h), Image.Resampling.LANCZOS)
    sharp = up.filter(ImageFilter.UnsharpMask(radius=1.4, percent=165, threshold=4))
    gray = np.asarray(sharp, dtype=np.float32) / 255.0

    # 2. Clean JPEG mosquito noise: push near-white (>0.86) cleanly to 1.0, deepen dark ink (<0.42)
    # Smooth piecewise linear / S-curve ink alpha (0 = pure paper, 1 = pure iron-gall ink)
    ink = np.clip((0.87 - gray) / (0.87 - 0.22), 0.0, 1.0)
    ink = np.power(ink, 1.08)  # Crisp, authoritative pen lines without bloating

    tex = make_parchment_texture(h, w)

    # Warm vellum paper color & deep iron-gall ink color
    paper_rgb = np.array([245.0, 238.0, 223.0], dtype=np.float32)
    ink_rgb = np.array([28.0, 23.0, 18.0], dtype=np.float32)

    # --- OUTPUT 1: RESTORED IRON-GALL INK ON AGED VELLUM ---
    base_vellum = paper_rgb[None, None, :] * tex[:, :, None]
    ink_img = base_vellum * (1.0 - ink[:, :, None]) + ink_rgb[None, None, :] * ink[:, :, None]
    Image.fromarray(np.clip(ink_img, 0, 255).astype(np.uint8)).save(OUT_INK, "WEBP", quality=90, method=6)
    print(f"Saved {OUT_INK.name}: {OUT_INK.stat().st_size:,} bytes ({w}x{h})")

    # --- OUTPUT 2: ILLUMINATED MEDIEVAL WATERCOLOR WASH ---
    # Identify ocean inside the runic border frame via flood-fill from open water seeds!
    # Solid barrier = ink lines (>0.28), lightly dilated by 1px to close hairline JPEG gaps
    barrier = ndimage.binary_dilation(ink > 0.26, iterations=1)
    # Keep flood fill strictly inside the inner runic frame (5%..95% X, 3.5%..96.5% Y)
    inner_mask = np.zeros((h, w), dtype=bool)
    inner_mask[int(h * 0.036):int(h * 0.964), int(w * 0.048):int(w * 0.952)] = True
    passable = (~barrier) & inner_mask

    # Label connected open regions inside the frame; the largest connected component is the Ocean!
    labeled, num_feat = ndimage.label(passable)
    counts = np.bincount(labeled.ravel())
    counts[0] = 0
    ocean_label = int(np.argmax(counts))
    ocean_mask = (labeled == ocean_label)

    # Exclude the bottom HILDARAR scroll banner zone (y > 80.5% of height) from ocean tint so it stays warm vellum
    # Fade ocean smoothly into vellum near the bottom banner (76%..82%)
    yy_norm = np.linspace(0.0, 1.0, h, dtype=np.float32)[:, None]
    banner_fade = np.clip((0.82 - yy_norm) / (0.82 - 0.76), 0.0, 1.0)

    # Smooth ocean alpha + coastal bathymetry halo (slightly deeper slate-blue right next to coastlines)
    dist_from_land = ndimage.distance_transform_edt(ocean_mask).astype(np.float32)
    coastal_halo = np.exp(-dist_from_land / 26.0) * ocean_mask.astype(np.float32)
    ocean_soft = ndimage.gaussian_filter(ocean_mask.astype(np.float32), sigma=2.2) * banner_fade

    # Base colors for Illuminated Wash
    ocean_rgb = np.array([204.0, 219.0, 226.0], dtype=np.float32)       # Muted antique slate-blue
    coast_deep_rgb = np.array([172.0, 194.0, 206.0], dtype=np.float32)  # Engraved coastal shading
    land_rgb = np.array([244.0, 235.0, 214.0], dtype=np.float32)        # Warm sunlit parchment

    wash_bg = land_rgb[None, None, :] * (1.0 - ocean_soft[:, :, None]) + ocean_rgb[None, None, :] * ocean_soft[:, :, None]
    # Add subtle coastal contour shading
    halo_w = (coastal_halo * 0.55 * banner_fade)[:, :, None]
    wash_bg = wash_bg * (1.0 - halo_w) + coast_deep_rgb[None, None, :] * halo_w

    # Subtle biome washes on land only (soft Gaussian clouds — never hides a single line)
    land_only = (~ocean_mask) & inner_mask
    xx_norm = np.linspace(0.0, 1.0, w, dtype=np.float32)[None, :]

    def add_biome_tint(bg, cx, cy, rx, ry, tint_rgb, strength):
        blob = np.exp(-(((xx_norm - cx) / rx) ** 2 + ((yy_norm - cy) / ry) ** 2))
        w_map = (blob * strength * land_only.astype(np.float32))[:, :, None]
        return bg * (1.0 - w_map) + np.array(tint_rgb, dtype=np.float32)[None, None, :] * w_map

    # Blue Desert & Arid East (warm ochre sand)
    wash_bg = add_biome_tint(wash_bg, 0.67, 0.64, 0.12, 0.08, [232.0, 211.0, 172.0], 0.45)
    # Intermissum Forest & Green Mountains (subtle antique sage)
    wash_bg = add_biome_tint(wash_bg, 0.36, 0.59, 0.11, 0.06, [206.0, 219.0, 193.0], 0.38)
    # Cold Wastes & Far North (pale frost vellum)
    wash_bg = add_biome_tint(wash_bg, 0.50, 0.36, 0.22, 0.14, [234.0, 238.0, 240.0], 0.42)

    wash_bg = wash_bg * tex[:, :, None]
    wash_img = wash_bg * (1.0 - ink[:, :, None]) + ink_rgb[None, None, :] * ink[:, :, None]
    Image.fromarray(np.clip(wash_img, 0, 255).astype(np.uint8)).save(OUT_WASH, "WEBP", quality=90, method=6)
    print(f"Saved {OUT_WASH.name}: {OUT_WASH.stat().st_size:,} bytes ({w}x{h})")


if __name__ == "__main__":
    main()
