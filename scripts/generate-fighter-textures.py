#!/usr/bin/env python3
"""
Generates 1024x1024 anime ink-line body atlases and 512x512 sculpted-head face textures
for KAZE, VEX, and MARCUS into /tmp/ik_textures/ (consumed and packed by Blender).
"""
import os
from PIL import Image, ImageDraw

OUT_DIR = "/tmp/ik_textures"
INK = (10, 11, 16, 255)


def uv_to_px(u: float, v: float, w: int, h: int) -> tuple[float, float]:
    return u * w, (1.0 - v) * h


def rect_uv(draw: ImageDraw.ImageDraw, u0: float, v0: float, u1: float, v1: float, fill, w: int, h: int, outline=None, width: int = 3):
    x0, y1 = uv_to_px(u0, v0, w, h)
    x1, y0 = uv_to_px(u1, v1, w, h)
    draw.rectangle([x0, y0, x1, y1], fill=fill, outline=outline, width=width)


def line_uv(draw: ImageDraw.ImageDraw, pts: list[tuple[float, float]], w: int, h: int, fill=INK, width: int = 3):
    px_pts = [uv_to_px(u, v, w, h) for u, v in pts]
    draw.line(px_pts, fill=fill, width=width, joint="curve")


def poly_uv(draw: ImageDraw.ImageDraw, pts: list[tuple[float, float]], w: int, h: int, fill=None, outline=INK, width: int = 3):
    px_pts = [uv_to_px(u, v, w, h) for u, v in pts]
    draw.polygon(px_pts, fill=fill)
    if outline:
        draw.line(px_pts + [px_pts[0]], fill=outline, width=width, joint="curve")


def draw_anime_eye(
    draw: ImageDraw.ImageDraw,
    cx: float,
    cy: float,
    rx: float,
    ry: float,
    iris_col: tuple,
    side: int,
    w: int,
    h: int,
    fierce: bool = True,
):
    in_u = cx + rx * side
    out_u = cx - rx * side
    pts = [
        (out_u, cy + ry * 0.25),
        (cx - rx * 0.25 * side, cy + ry * 0.85),
        (in_u, cy + ry * 0.10),
        (cx + rx * 0.55 * side, cy - ry * 0.72),
        (cx - rx * 0.45 * side, cy - ry * 0.75),
    ]
    poly_uv(draw, pts, w, h, fill=(248, 250, 255, 255), outline=INK, width=4)
    line_uv(draw, [pts[0], pts[1], pts[2]], w, h, fill=INK, width=7)

    ix, iy = uv_to_px(cx + 0.006 * side, cy - 0.004, w, h)
    irx, iry = rx * 0.36 * w, ry * 0.58 * h
    draw.ellipse([ix - irx, iy - iry, ix + irx, iy + iry], fill=iris_col, outline=INK, width=3)
    draw.ellipse([ix - irx * 0.44, iy - iry * 0.44, ix + irx * 0.44, iy + iry * 0.44], fill=INK)
    draw.ellipse([ix - irx * 0.60, iy - iry * 0.65, ix - irx * 0.15, iy - iry * 0.15], fill=(255, 255, 255, 255))

    brow_y = cy + ry * 1.40
    if fierce:
        bpts = [
            (out_u - 0.008 * side, brow_y + 0.036),
            (cx, brow_y + 0.008),
            (in_u + 0.006 * side, brow_y - 0.020),
        ]
    else:
        bpts = [
            (out_u - 0.006 * side, brow_y + 0.014),
            (cx, brow_y + 0.016),
            (in_u + 0.005 * side, brow_y - 0.006),
        ]
    line_uv(draw, bpts, w, h, fill=INK, width=7)


def build_face_texture(char_id: str, skin: tuple[int, int, int], iris: tuple[int, int, int], shade: tuple[int, int, int]):
    S = 512
    img = Image.new("RGBA", (S, S), (*skin, 255))
    d = ImageDraw.Draw(img)

    poly_uv(
        d,
        [(0.28, 0.28), (0.38, 0.20), (0.62, 0.20), (0.72, 0.28), (0.64, 0.24), (0.36, 0.24)],
        S, S, fill=(*shade, 255), outline=None
    )

    fierce = char_id != "marcus"
    draw_anime_eye(d, 0.39, 0.565, 0.068, 0.034, iris, 1, S, S, fierce=fierce)
    draw_anime_eye(d, 0.61, 0.565, 0.068, 0.034, iris, -1, S, S, fierce=fierce)

    if fierce:
        line_uv(d, [(0.475, 0.595), (0.488, 0.575)], S, S, width=3)
        line_uv(d, [(0.525, 0.595), (0.512, 0.575)], S, S, width=3)

    poly_uv(d, [(0.50, 0.515), (0.476, 0.435), (0.512, 0.435)], S, S, fill=(*shade, 255), outline=None)
    line_uv(d, [(0.495, 0.515), (0.478, 0.435), (0.512, 0.433)], S, S, width=4)

    if char_id == "marcus":
        line_uv(d, [(0.44, 0.355), (0.50, 0.342), (0.565, 0.360)], S, S, width=4)
    else:
        line_uv(d, [(0.445, 0.352), (0.50, 0.360), (0.555, 0.352)], S, S, width=4)
    line_uv(d, [(0.485, 0.328), (0.515, 0.328)], S, S, width=3)

    img.save(os.path.join(OUT_DIR, f"{char_id}_face.png"))


def draw_anime_creases(
    d: ImageDraw.ImageDraw,
    u0: float,
    v0: float,
    u1: float,
    v1: float,
    shadow: tuple,
    w: int,
    h: int,
    clusters: list[tuple[float, float, float, float]] | None = None,
):
    """Draws short, tapering DBZ cloth crease arcs clustered naturally around joints/hems (no giant edge-to-edge zigzags)."""
    uw = u1 - u0
    vh = v1 - v0
    if clusters is None:
        # (center_u_frac, base_v_frac, span_u_frac, tilt_v)
        clusters = [
            (0.45, 0.85, 0.38, -0.015),  # Upper hip gather
            (0.62, 0.72, 0.34, 0.016),   # Upper quad drape
            (0.35, 0.56, 0.30, -0.014),  # Mid-thigh V crease
            (0.55, 0.46, 0.42, 0.012),   # Knee tension arc
            (0.38, 0.41, 0.32, -0.012),  # Lower knee pinch
            (0.58, 0.25, 0.34, 0.015),   # Calf gather
            (0.46, 0.13, 0.40, -0.010),  # Ankle cuff drape
        ]
    for cu, bv, span, tilt in clusters:
        ua = u0 + uw * max(0.08, cu - span * 0.5)
        um = u0 + uw * cu
        ub = u0 + uw * min(0.92, cu + span * 0.5)
        va = v0 + vh * bv
        vm = va + tilt * 0.6
        vb = va + tilt
        # Subtle shadow wedge
        poly_uv(
            d,
            [(ua, va), (um, vm), (ub, vb), (um, vm - 0.009)],
            w, h, fill=shadow, outline=None
        )
        # Crisp tapering anime ink stroke
        line_uv(d, [(ua, va), (um, vm), (ub, vb)], w, h, width=3)


def draw_arm_muscles(d: ImageDraw.ImageDraw, u0: float, v0: float, u1: float, v1: float, shadow: tuple, w: int, h: int):
    um = (u0 + u1) * 0.5
    uw = u1 - u0
    vh = v1 - v0
    poly_uv(d, [(u0 + uw * 0.18, v1 - vh * 0.19), (um, v1 - vh * 0.27), (u1 - uw * 0.18, v1 - vh * 0.19), (um, v1 - vh * 0.22)], w, h, fill=shadow, outline=None)
    line_uv(d, [(u0 + uw * 0.16, v1 - vh * 0.18), (um, v1 - vh * 0.27), (u1 - uw * 0.16, v1 - vh * 0.18)], w, h, width=3)
    line_uv(d, [(u0 + uw * 0.31, v1 - vh * 0.29), (u0 + uw * 0.34, v1 - vh * 0.47), (um, v1 - vh * 0.52)], w, h, width=3)
    line_uv(d, [(u1 - uw * 0.29, v1 - vh * 0.30), (u1 - uw * 0.31, v1 - vh * 0.45)], w, h, width=2)
    line_uv(d, [(u0 + uw * 0.36, v1 - vh * 0.59), (um - uw * 0.04, v1 - vh * 0.76)], w, h, width=3)


def build_kaze_atlas():
    S = 1024
    CRIMSON = (206, 36, 46, 255)
    CRIMSON_SH = (142, 18, 28, 255)
    CHARCOAL = (34, 37, 48, 255)
    SKIN = (242, 193, 156, 255)
    SKIN_SH = (208, 152, 118, 255)
    BLACK = (24, 26, 34, 255)
    BOOT = (28, 38, 72, 255)
    GOLD = (232, 178, 52, 255)

    img = Image.new("RGBA", (S, S), CRIMSON)
    d = ImageDraw.Draw(img)

    # --- TL: Torso Front & Back
    rect_uv(d, 0.0, 0.5, 0.5, 1.0, CRIMSON, S, S)
    poly_uv(d, [(0.070, 0.99), (0.180, 0.99), (0.125, 0.74)], S, S, fill=CHARCOAL, outline=INK, width=4)
    line_uv(d, [(0.095, 0.91), (0.125, 0.89), (0.155, 0.91)], S, S, fill=(64, 68, 86, 255), width=2)
    line_uv(d, [(0.105, 0.84), (0.145, 0.845)], S, S, fill=(64, 68, 86, 255), width=2)
    poly_uv(d, [(0.052, 0.99), (0.072, 0.99), (0.130, 0.65), (0.108, 0.64)], S, S, fill=CRIMSON_SH, outline=INK, width=3)
    poly_uv(d, [(0.198, 0.99), (0.178, 0.99), (0.120, 0.65), (0.142, 0.64)], S, S, fill=CRIMSON_SH, outline=INK, width=3)
    draw_anime_creases(d, 0.01, 0.51, 0.24, 0.72, CRIMSON_SH, S, S, clusters=[
        (0.32, 0.48, 0.36, -0.010),
        (0.68, 0.45, 0.36, 0.010),
        (0.45, 0.22, 0.42, -0.008),
    ])
    draw_anime_creases(d, 0.26, 0.53, 0.49, 0.94, CRIMSON_SH, S, S, clusters=[
        (0.50, 0.75, 0.42, -0.010),
        (0.42, 0.45, 0.38, 0.010),
        (0.58, 0.22, 0.36, -0.008),
    ])

    # --- TR: Muscular Bare Arms + Wrist wraps & Hands
    rect_uv(d, 0.50, 0.50, 1.00, 1.00, SKIN, S, S)
    draw_arm_muscles(d, 0.50, 0.65, 0.75, 0.99, SKIN_SH, S, S)
    rect_uv(d, 0.50, 0.50, 0.75, 0.65, CRIMSON, S, S, outline=INK, width=3)
    draw_anime_creases(d, 0.50, 0.51, 0.75, 0.64, CRIMSON_SH, S, S, clusters=[(0.5, 0.5, 0.55, -0.008)])
    line_uv(d, [(0.78, 0.78), (0.97, 0.78)], S, S, fill=SKIN_SH, width=3)

    # --- BL: Obi Belt + Baggy Gi Pants
    rect_uv(d, 0.00, 0.00, 0.50, 0.42, CRIMSON, S, S)
    draw_anime_creases(d, 0.01, 0.02, 0.24, 0.40, CRIMSON_SH, S, S)
    draw_anime_creases(d, 0.26, 0.02, 0.49, 0.40, CRIMSON_SH, S, S)
    rect_uv(d, 0.00, 0.00, 0.50, 0.032, CRIMSON_SH, S, S, outline=INK, width=3)
    rect_uv(d, 0.00, 0.42, 0.50, 0.50, BLACK, S, S, outline=INK, width=3)
    line_uv(d, [(0.02, 0.46), (0.48, 0.455)], S, S, fill=(72, 78, 96, 255), width=3)

    # --- BR: Martial Arts Boots, Hair, Headband
    rect_uv(d, 0.50, 0.22, 0.75, 0.50, BOOT, S, S, outline=INK, width=3)
    rect_uv(d, 0.50, 0.455, 0.75, 0.50, GOLD, S, S, outline=INK, width=3)
    line_uv(d, [(0.625, 0.45), (0.625, 0.26)], S, S, fill=CRIMSON, width=5)
    line_uv(d, [(0.55, 0.39), (0.70, 0.39)], S, S, fill=GOLD, width=4)
    rect_uv(d, 0.50, 0.22, 0.75, 0.250, (230, 232, 238, 255), S, S, outline=INK, width=3)

    rect_uv(d, 0.75, 0.22, 1.00, 0.50, (20, 22, 30, 255), S, S)
    for i in range(6):
        u_h = 0.77 + i * 0.04
        line_uv(d, [(u_h, 0.49), (u_h, 0.23)], S, S, fill=(44, 48, 64, 255), width=3)

    rect_uv(d, 0.50, 0.00, 0.75, 0.22, CRIMSON, S, S)
    draw_anime_creases(d, 0.51, 0.02, 0.74, 0.20, CRIMSON_SH, S, S, clusters=[(0.5, 0.5, 0.5, -0.006)])
    rect_uv(d, 0.75, 0.00, 0.875, 0.22, BLACK, S, S)
    rect_uv(d, 0.875, 0.00, 1.00, 0.22, GOLD, S, S)

    img.save(os.path.join(OUT_DIR, "kaze_body.png"))


def build_vex_atlas():
    S = 1024
    SUIT = (26, 30, 44, 255)
    SUIT_SH = (14, 16, 26, 255)
    SUIT_HI = (50, 58, 82, 255)
    ARMOR = (228, 232, 240, 255)
    ARMOR_SH = (176, 184, 202, 255)
    GOLD = (228, 162, 36, 255)
    GOLD_SH = (168, 108, 18, 255)
    BONE = (234, 230, 220, 255)
    BONE_SH = (182, 174, 160, 255)

    img = Image.new("RGBA", (S, S), SUIT)
    d = ImageDraw.Draw(img)

    # --- TL: Sleek Saiyan/Shinobi Armor (thin crisp ink lines, no heavy black cross!)
    rect_uv(d, 0.00, 0.50, 0.50, 1.00, SUIT, S, S)
    # Shoulder straps
    rect_uv(d, 0.032, 0.90, 0.072, 0.99, GOLD, S, S, outline=INK, width=3)
    rect_uv(d, 0.178, 0.90, 0.218, 0.99, GOLD, S, S, outline=INK, width=3)
    # Clean crisp silver-white pectoral plates (subtle shadow trim, thin center split)
    poly_uv(d, [(0.036, 0.915), (0.122, 0.915), (0.122, 0.775), (0.042, 0.775)], S, S, fill=ARMOR, outline=INK, width=3)
    poly_uv(d, [(0.128, 0.915), (0.214, 0.915), (0.208, 0.775), (0.128, 0.775)], S, S, fill=ARMOR, outline=INK, width=3)
    poly_uv(d, [(0.042, 0.792), (0.122, 0.792), (0.122, 0.775), (0.042, 0.775)], S, S, fill=ARMOR_SH, outline=None)
    poly_uv(d, [(0.128, 0.792), (0.208, 0.792), (0.208, 0.775), (0.128, 0.775)], S, S, fill=ARMOR_SH, outline=None)
    # Ribbed amber-gold abdomen plates
    rect_uv(d, 0.048, 0.535, 0.202, 0.768, GOLD, S, S, outline=INK, width=3)
    for k in range(5):
        vy = 0.565 + k * 0.040
        rect_uv(d, 0.054, vy - 0.013, 0.196, vy - 0.002, GOLD_SH, S, S)
        line_uv(d, [(0.050, vy), (0.200, vy)], S, S, width=3)
    # Back armor plate
    poly_uv(d, [(0.29, 0.95), (0.46, 0.95), (0.45, 0.56), (0.30, 0.56)], S, S, fill=ARMOR, outline=INK, width=3)
    line_uv(d, [(0.375, 0.94), (0.375, 0.57)], S, S, width=3)

    # --- TR: Dark bodysuit arms + White cuffed gloves
    rect_uv(d, 0.50, 0.68, 0.75, 1.00, SUIT, S, S)
    draw_arm_muscles(d, 0.50, 0.68, 0.75, 0.99, SUIT_SH, S, S)
    rect_uv(d, 0.50, 0.50, 0.75, 0.68, ARMOR, S, S, outline=INK, width=3)
    rect_uv(d, 0.50, 0.65, 0.75, 0.685, GOLD, S, S, outline=INK, width=3)
    rect_uv(d, 0.75, 0.50, 1.00, 1.00, ARMOR, S, S)
    line_uv(d, [(0.78, 0.78), (0.97, 0.78)], S, S, fill=ARMOR_SH, width=3)

    # --- BL: Gold belt + Fitted athletic legs
    rect_uv(d, 0.00, 0.00, 0.50, 0.42, SUIT, S, S)
    for side_u in [0.125, 0.375]:
        line_uv(d, [(side_u - 0.035, 0.38), (side_u - 0.018, 0.22), (side_u - 0.025, 0.06)], S, S, fill=INK, width=3)
        line_uv(d, [(side_u + 0.035, 0.38), (side_u + 0.018, 0.22), (side_u + 0.025, 0.06)], S, S, fill=INK, width=3)
        line_uv(d, [(side_u - 0.025, 0.22), (side_u, 0.205), (side_u + 0.025, 0.22)], S, S, fill=INK, width=3)
        poly_uv(d, [(side_u - 0.016, 0.35), (side_u + 0.016, 0.35), (side_u, 0.24)], S, S, fill=SUIT_HI, outline=None)
    rect_uv(d, 0.00, 0.42, 0.50, 0.50, GOLD, S, S, outline=INK, width=3)

    # --- BR: Silver-white & ribbed gold-toe shin boots, Hair, Oni mask
    rect_uv(d, 0.50, 0.22, 0.75, 0.50, ARMOR, S, S, outline=INK, width=3)
    rect_uv(d, 0.50, 0.46, 0.75, 0.50, ARMOR_SH, S, S, outline=INK, width=3)
    rect_uv(d, 0.55, 0.22, 0.70, 0.28, GOLD, S, S, outline=INK, width=3)
    for k in range(3):
        line_uv(d, [(0.56, 0.238 + k * 0.014), (0.69, 0.238 + k * 0.014)], S, S, width=2)

    rect_uv(d, 0.75, 0.22, 1.00, 0.50, (32, 36, 48, 255), S, S)
    for i in range(6):
        line_uv(d, [(0.77 + i * 0.04, 0.49), (0.77 + i * 0.04, 0.23)], S, S, fill=(78, 86, 108, 255), width=3)

    rect_uv(d, 0.50, 0.00, 0.75, 0.22, BONE, S, S, outline=INK, width=3)
    poly_uv(d, [(0.52, 0.11), (0.73, 0.11), (0.70, 0.04), (0.55, 0.04)], S, S, fill=BONE_SH, outline=INK, width=3)
    for fx in [0.56, 0.60, 0.65, 0.69]:
        poly_uv(d, [(fx - 0.012, 0.09), (fx + 0.012, 0.09), (fx, 0.145)], S, S, fill=(255, 255, 255, 255), outline=INK, width=2)
    rect_uv(d, 0.75, 0.00, 0.875, 0.22, SUIT, S, S)
    rect_uv(d, 0.875, 0.00, 1.00, 0.22, GOLD, S, S)

    img.save(os.path.join(OUT_DIR, "vex_body.png"))


def build_marcus_atlas():
    S = 1024
    JACKET = (54, 58, 72, 255)
    JACKET_SH = (34, 37, 46, 255)
    SHIRT = (240, 242, 248, 255)
    SHIRT_SH = (202, 208, 224, 255)
    TIE = (192, 30, 40, 255)
    TIE_SH = (132, 16, 24, 255)
    SLACKS = (46, 50, 62, 255)
    SLACKS_SH = (26, 29, 38, 255)
    SKIN = (228, 176, 144, 255)
    SKIN_SH = (190, 138, 108, 255)
    SHOE = (64, 44, 32, 255)
    BELT = (30, 24, 22, 255)
    SILVER = (196, 204, 218, 255)

    img = Image.new("RGBA", (S, S), JACKET)
    d = ImageDraw.Draw(img)

    # --- TL: Open blazer + Crisp white dress shirt + Crimson tie strip
    rect_uv(d, 0.00, 0.50, 0.25, 1.00, JACKET, S, S)
    rect_uv(d, 0.068, 0.50, 0.182, 0.99, SHIRT, S, S, outline=INK, width=3)
    draw_anime_creases(d, 0.072, 0.52, 0.178, 0.85, SHIRT_SH, S, S, clusters=[
        (0.32, 0.45, 0.35, -0.008),
        (0.68, 0.45, 0.35, 0.008),
    ])
    poly_uv(d, [(0.082, 0.98), (0.125, 0.92), (0.095, 0.88)], S, S, fill=SHIRT, outline=INK, width=3)
    poly_uv(d, [(0.168, 0.98), (0.125, 0.92), (0.155, 0.88)], S, S, fill=SHIRT, outline=INK, width=3)
    # Jacket lapels / pockets
    rect_uv(d, 0.016, 0.72, 0.056, 0.78, JACKET_SH, S, S, outline=INK, width=3)
    rect_uv(d, 0.194, 0.72, 0.234, 0.78, JACKET_SH, S, S, outline=INK, width=3)
    rect_uv(d, 0.112, 0.52, 0.138, 0.94, TIE, S, S, outline=INK, width=3)
    line_uv(d, [(0.125, 0.91), (0.126, 0.56)], S, S, fill=TIE_SH, width=3)
    rect_uv(d, 0.25, 0.50, 0.50, 1.00, JACKET, S, S)
    draw_anime_creases(d, 0.27, 0.54, 0.48, 0.95, JACKET_SH, S, S, clusters=[
        (0.50, 0.72, 0.44, -0.009),
        (0.45, 0.32, 0.40, 0.008),
    ])

    # --- TR: Rolled sleeves + forearms + hands
    rect_uv(d, 0.50, 0.76, 0.75, 1.00, JACKET, S, S)
    draw_anime_creases(d, 0.51, 0.78, 0.74, 0.98, JACKET_SH, S, S, clusters=[(0.5, 0.5, 0.5, -0.008)])
    rect_uv(d, 0.50, 0.72, 0.75, 0.77, JACKET_SH, S, S, outline=INK, width=3)
    rect_uv(d, 0.50, 0.50, 0.75, 0.72, SKIN, S, S)
    draw_arm_muscles(d, 0.50, 0.51, 0.75, 0.72, SKIN_SH, S, S)
    rect_uv(d, 0.75, 0.50, 1.00, 1.00, SKIN, S, S)
    line_uv(d, [(0.78, 0.78), (0.97, 0.78)], S, S, fill=SKIN_SH, width=3)

    # --- BL: Leather belt + silver buckle + Pleated office slacks
    rect_uv(d, 0.00, 0.00, 0.50, 0.42, SLACKS, S, S)
    draw_anime_creases(d, 0.01, 0.02, 0.24, 0.40, SLACKS_SH, S, S)
    draw_anime_creases(d, 0.26, 0.02, 0.49, 0.40, SLACKS_SH, S, S)
    line_uv(d, [(0.125, 0.40), (0.125, 0.03)], S, S, fill=INK, width=3)
    rect_uv(d, 0.00, 0.42, 0.50, 0.50, BELT, S, S, outline=INK, width=3)
    rect_uv(d, 0.100, 0.432, 0.150, 0.488, SILVER, S, S, outline=INK, width=3)

    # --- BR: Dress shoes, Slick dark brown hair, Headband & Glasses
    rect_uv(d, 0.50, 0.22, 0.75, 0.50, SHOE, S, S, outline=INK, width=3)
    line_uv(d, [(0.54, 0.30), (0.71, 0.30)], S, S, width=3)
    rect_uv(d, 0.50, 0.22, 0.75, 0.252, (28, 22, 20, 255), S, S, outline=INK, width=3)

    rect_uv(d, 0.75, 0.22, 1.00, 0.50, (56, 40, 30, 255), S, S)
    for i in range(6):
        line_uv(d, [(0.77 + i * 0.04, 0.49), (0.77 + i * 0.04, 0.23)], S, S, fill=(38, 26, 18, 255), width=3)

    rect_uv(d, 0.50, 0.00, 0.75, 0.22, TIE, S, S)
    rect_uv(d, 0.75, 0.00, 0.875, 0.22, (20, 22, 28, 255), S, S)
    rect_uv(d, 0.875, 0.00, 1.00, 0.22, SILVER, S, S)

    img.save(os.path.join(OUT_DIR, "marcus_body.png"))


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    build_face_texture("kaze", (242, 193, 156), (138, 32, 32), (208, 152, 118))
    build_face_texture("vex", (184, 192, 208), (245, 178, 36), (144, 152, 172))
    build_face_texture("marcus", (228, 176, 144), (48, 86, 154), (190, 138, 108))
    build_kaze_atlas()
    build_vex_atlas()
    build_marcus_atlas()
    print("Generated polished textures in", OUT_DIR)


if __name__ == "__main__":
    main()
