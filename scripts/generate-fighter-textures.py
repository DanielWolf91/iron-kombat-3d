#!/usr/bin/env python3
"""
Generates high-contrast 1024x1024 Dragon Ball Z / FighterZ anime ink-line body atlases
and 512x512 fierce sculpted-head face textures for KAZE, VEX, and MARCUS into /tmp/ik_textures/.
"""
import os
from PIL import Image, ImageDraw

OUT_DIR = "/tmp/ik_textures"
INK = (8, 9, 14, 255)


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
    # Sharp DBZ trapezoidal eye sclera
    pts = [
        (out_u, cy + ry * 0.42),
        (cx - rx * 0.15 * side, cy + ry * 0.92),
        (in_u, cy + ry * 0.04),
        (cx + rx * 0.62 * side, cy - ry * 0.78),
        (cx - rx * 0.52 * side, cy - ry * 0.80),
    ]
    poly_uv(draw, pts, w, h, fill=(250, 252, 255, 255), outline=INK, width=5)
    # Thick iconic DBZ upper eyelid bar
    line_uv(draw, [pts[0], pts[1], pts[2]], w, h, fill=INK, width=9)

    # Sharp iris with bright anime catchlight
    ix, iy = uv_to_px(cx + 0.007 * side, cy - 0.004, w, h)
    irx, iry = rx * 0.34 * w, ry * 0.62 * h
    draw.ellipse([ix - irx, iy - iry, ix + irx, iy + iry], fill=iris_col, outline=INK, width=4)
    draw.ellipse([ix - irx * 0.42, iy - iry * 0.42, ix + irx * 0.42, iy + iry * 0.42], fill=INK)
    draw.ellipse([ix - irx * 0.58, iy - iry * 0.62, ix - irx * 0.12, iy - iry * 0.12], fill=(255, 255, 255, 255))

    # Fierce angled DBZ eyebrow locking right into upper inner lid
    brow_y = cy + ry * 1.18
    if fierce:
        bpts = [
            (out_u - 0.012 * side, brow_y + 0.044),
            (cx - 0.004 * side, brow_y + 0.010),
            (in_u + 0.012 * side, brow_y - 0.024),
        ]
    else:
        bpts = [
            (out_u - 0.010 * side, brow_y + 0.020),
            (cx, brow_y + 0.014),
            (in_u + 0.009 * side, brow_y - 0.010),
        ]
    line_uv(draw, bpts, w, h, fill=INK, width=10)


def build_face_texture(char_id: str, skin: tuple[int, int, int], iris: tuple[int, int, int], shade: tuple[int, int, int]):
    S = 512
    img = Image.new("RGBA", (S, S), (*skin, 255))
    d = ImageDraw.Draw(img)

    # Jawline cel-shadow wedge under lower lip & chin
    poly_uv(
        d,
        [(0.24, 0.30), (0.36, 0.18), (0.64, 0.18), (0.76, 0.30), (0.65, 0.25), (0.35, 0.25)],
        S, S, fill=(*shade, 255), outline=None
    )
    # Cheekbone angular shade planes (classic DBZ sharp planes)
    poly_uv(d, [(0.18, 0.54), (0.28, 0.48), (0.30, 0.36), (0.20, 0.39)], S, S, fill=(*shade, 255), outline=None)
    poly_uv(d, [(0.82, 0.54), (0.72, 0.48), (0.70, 0.36), (0.80, 0.39)], S, S, fill=(*shade, 255), outline=None)

    # Fierce DBZ eyes + furrowing glabella lines
    fierce = char_id != "marcus"
    draw_anime_eye(d, 0.382, 0.565, 0.078, 0.038, iris, 1, S, S, fierce=fierce)
    draw_anime_eye(d, 0.618, 0.565, 0.078, 0.038, iris, -1, S, S, fierce=fierce)

    if fierce:
        line_uv(d, [(0.470, 0.606), (0.484, 0.576)], S, S, width=4)
        line_uv(d, [(0.530, 0.606), (0.516, 0.576)], S, S, width=4)
        line_uv(d, [(0.492, 0.588), (0.508, 0.588)], S, S, width=3)

    # Sharp triangular anime nose shadow + ink
    poly_uv(d, [(0.502, 0.520), (0.470, 0.430), (0.520, 0.430)], S, S, fill=(*shade, 255), outline=None)
    line_uv(d, [(0.498, 0.520), (0.472, 0.430), (0.520, 0.428)], S, S, width=5)

    # Confident DBZ mouth / smirk + lower lip ink tick
    if char_id == "marcus":
        line_uv(d, [(0.432, 0.352), (0.500, 0.340), (0.572, 0.364)], S, S, width=5)
    else:
        line_uv(d, [(0.438, 0.346), (0.500, 0.358), (0.562, 0.346)], S, S, width=5)
    line_uv(d, [(0.482, 0.320), (0.518, 0.320)], S, S, width=4)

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
    width: int = 4,
):
    """Bold tapering DBZ cloth fold wedges and ink strokes."""
    uw = u1 - u0
    vh = v1 - v0
    if clusters is None:
        clusters = [
            (0.46, 0.86, 0.46, -0.018),
            (0.60, 0.72, 0.40, 0.020),
            (0.36, 0.58, 0.38, -0.016),
            (0.55, 0.46, 0.48, 0.016),
            (0.38, 0.38, 0.38, -0.014),
            (0.58, 0.25, 0.40, 0.018),
            (0.48, 0.13, 0.48, -0.012),
        ]
    for cu, bv, span, tilt in clusters:
        ua = u0 + uw * max(0.05, cu - span * 0.5)
        um = u0 + uw * cu
        ub = u0 + uw * min(0.95, cu + span * 0.5)
        va = v0 + vh * bv
        vm = va + tilt * 0.65
        vb = va + tilt
        poly_uv(
            d,
            [(ua, va), (um, vm), (ub, vb), (um, vm - 0.014)],
            w, h, fill=shadow, outline=None
        )
        line_uv(d, [(ua, va), (um, vm), (ub, vb)], w, h, width=width)


def draw_arm_muscles(d: ImageDraw.ImageDraw, u0: float, v0: float, u1: float, v1: float, shadow: tuple, hi: tuple, w: int, h: int):
    um = (u0 + u1) * 0.5
    uw = u1 - u0
    vh = v1 - v0
    # Crisp deltoid U-cap shadow + highlight wedge
    poly_uv(
        d,
        [(u0 + uw * 0.14, v1 - vh * 0.18), (um, v1 - vh * 0.29), (u1 - uw * 0.14, v1 - vh * 0.18), (um, v1 - vh * 0.23)],
        w, h, fill=shadow, outline=None
    )
    poly_uv(
        d,
        [(u0 + uw * 0.26, v1 - vh * 0.08), (um, v1 - vh * 0.05), (u0 + uw * 0.42, v1 - vh * 0.16)],
        w, h, fill=hi, outline=None
    )
    line_uv(d, [(u0 + uw * 0.12, v1 - vh * 0.18), (um, v1 - vh * 0.29), (u1 - uw * 0.12, v1 - vh * 0.18)], w, h, width=5)
    # Bicep/tricep angular DBZ separation lines
    poly_uv(
        d,
        [(u0 + uw * 0.28, v1 - vh * 0.30), (u0 + uw * 0.32, v1 - vh * 0.50), (um - uw * 0.02, v1 - vh * 0.54), (u0 + uw * 0.22, v1 - vh * 0.44)],
        w, h, fill=shadow, outline=None
    )
    line_uv(d, [(u0 + uw * 0.28, v1 - vh * 0.30), (u0 + uw * 0.32, v1 - vh * 0.50), (um, v1 - vh * 0.54)], w, h, width=5)
    line_uv(d, [(u1 - uw * 0.26, v1 - vh * 0.31), (u1 - uw * 0.29, v1 - vh * 0.49)], w, h, width=4)
    # Forearm brachioradialis slash
    line_uv(d, [(u0 + uw * 0.34, v1 - vh * 0.60), (um - uw * 0.04, v1 - vh * 0.80)], w, h, width=4)
    line_uv(d, [(u1 - uw * 0.32, v1 - vh * 0.62), (um + uw * 0.08, v1 - vh * 0.78)], w, h, width=3)


def draw_hair_atlas_strip(d: ImageDraw.ImageDraw, base, shadow, highlight, S: int):
    """Multi-tone DBZ anime hair strip with sharp highlight band and dark ink ridges."""
    rect_uv(d, 0.75, 0.22, 1.00, 0.50, base, S, S)
    # Lower shadow band (roots/undersides)
    rect_uv(d, 0.75, 0.22, 1.00, 0.31, shadow, S, S)
    # Iconic DBZ sharp jagged specular hair halo band near upper mid
    poly_uv(
        d,
        [
            (0.75, 0.38), (0.79, 0.42), (0.83, 0.38), (0.87, 0.43),
            (0.91, 0.38), (0.95, 0.42), (1.00, 0.38),
            (1.00, 0.44), (0.95, 0.47), (0.91, 0.43), (0.87, 0.48),
            (0.83, 0.43), (0.79, 0.47), (0.75, 0.44),
        ],
        S, S, fill=highlight, outline=None
    )
    # Crisp vertical strand ink lines
    for i in range(7):
        u_h = 0.765 + i * 0.036
        line_uv(d, [(u_h, 0.495), (u_h, 0.225)], S, S, fill=INK, width=4)


def build_kaze_atlas():
    S = 1024
    # Vibrant Dragon Ball Z martial-arts orange-crimson gi + deep indigo undershirt/boots/obi
    GI = (232, 68, 30, 255)
    GI_SH = (152, 26, 18, 255)
    GI_HI = (252, 122, 58, 255)
    NAVY = (24, 42, 92, 255)
    NAVY_SH = (14, 24, 56, 255)
    SKIN = (244, 194, 152, 255)
    SKIN_SH = (204, 142, 104, 255)
    SKIN_HI = (254, 218, 184, 255)
    GOLD = (242, 186, 44, 255)

    img = Image.new("RGBA", (S, S), GI)
    d = ImageDraw.Draw(img)

    # --- TL: Torso Front & Back (bold V-collar, inner indigo gi shirt, inked pec fold shadows)
    rect_uv(d, 0.0, 0.5, 0.5, 1.0, GI, S, S)
    # Highlight chest wedge
    poly_uv(d, [(0.02, 0.96), (0.23, 0.96), (0.21, 0.80), (0.04, 0.80)], S, S, fill=GI_HI, outline=None)
    # Deep indigo undershirt V
    poly_uv(d, [(0.064, 0.99), (0.186, 0.99), (0.125, 0.72)], S, S, fill=NAVY, outline=INK, width=6)
    line_uv(d, [(0.088, 0.92), (0.125, 0.89), (0.162, 0.92)], S, S, fill=(66, 98, 168, 255), width=3)
    line_uv(d, [(0.102, 0.84), (0.148, 0.845)], S, S, fill=(66, 98, 168, 255), width=3)
    # Heavy folded gi lapels crossing tightly
    poly_uv(d, [(0.042, 0.99), (0.068, 0.99), (0.138, 0.58), (0.106, 0.57)], S, S, fill=GI_SH, outline=INK, width=5)
    poly_uv(d, [(0.208, 0.99), (0.182, 0.99), (0.112, 0.58), (0.144, 0.57)], S, S, fill=GI_SH, outline=INK, width=5)
    draw_anime_creases(d, 0.01, 0.51, 0.24, 0.76, GI_SH, S, S, clusters=[
        (0.28, 0.56, 0.42, -0.014),
        (0.72, 0.54, 0.42, 0.014),
        (0.46, 0.26, 0.50, -0.012),
    ], width=5)
    draw_anime_creases(d, 0.26, 0.53, 0.49, 0.95, GI_SH, S, S, clusters=[
        (0.50, 0.78, 0.48, -0.014),
        (0.42, 0.48, 0.44, 0.014),
        (0.58, 0.24, 0.42, -0.012),
    ], width=5)

    # --- TR: Heroic Bare Muscular Arms + Navy Wrist Wraps & Hands
    rect_uv(d, 0.50, 0.50, 1.00, 1.00, SKIN, S, S)
    draw_arm_muscles(d, 0.50, 0.66, 0.75, 0.99, SKIN_SH, SKIN_HI, S, S)
    rect_uv(d, 0.50, 0.50, 0.75, 0.66, NAVY, S, S, outline=INK, width=5)
    draw_anime_creases(d, 0.50, 0.51, 0.75, 0.65, NAVY_SH, S, S, clusters=[(0.5, 0.5, 0.62, -0.010)], width=4)
    line_uv(d, [(0.78, 0.78), (0.97, 0.78)], S, S, fill=SKIN_SH, width=4)

    # --- BL: Thick Navy Obi Belt + Billowing Pleated Gi Pants
    rect_uv(d, 0.00, 0.00, 0.50, 0.42, GI, S, S)
    draw_anime_creases(d, 0.01, 0.02, 0.24, 0.40, GI_SH, S, S, width=5)
    draw_anime_creases(d, 0.26, 0.02, 0.49, 0.40, GI_SH, S, S, width=5)
    rect_uv(d, 0.00, 0.00, 0.50, 0.036, GI_SH, S, S, outline=INK, width=5)
    rect_uv(d, 0.00, 0.42, 0.50, 0.50, NAVY, S, S, outline=INK, width=5)
    line_uv(d, [(0.02, 0.46), (0.48, 0.455)], S, S, fill=(76, 108, 178, 255), width=4)

    # --- BR: Indigo/Red/Gold Martial Arts Boots, Multi-tone Hair, Red Headband
    rect_uv(d, 0.50, 0.22, 0.75, 0.50, NAVY, S, S, outline=INK, width=5)
    rect_uv(d, 0.50, 0.455, 0.75, 0.50, (206, 36, 46, 255), S, S, outline=INK, width=4)
    line_uv(d, [(0.625, 0.45), (0.625, 0.25)], S, S, fill=(226, 42, 46, 255), width=7)
    line_uv(d, [(0.54, 0.39), (0.71, 0.39)], S, S, fill=GOLD, width=6)
    rect_uv(d, 0.50, 0.22, 0.75, 0.255, (236, 238, 244, 255), S, S, outline=INK, width=4)

    draw_hair_atlas_strip(d, (20, 22, 32, 255), (10, 11, 16, 255), (62, 68, 96, 255), S)

    rect_uv(d, 0.50, 0.00, 0.75, 0.22, (206, 36, 46, 255), S, S)
    draw_anime_creases(d, 0.51, 0.02, 0.74, 0.20, GI_SH, S, S, clusters=[(0.5, 0.5, 0.5, -0.008)], width=4)
    rect_uv(d, 0.75, 0.00, 0.875, 0.22, NAVY_SH, S, S)
    rect_uv(d, 0.875, 0.00, 1.00, 0.22, GOLD, S, S)

    img.save(os.path.join(OUT_DIR, "kaze_body.png"))


def build_vex_atlas():
    S = 1024
    # Iconic Vegeta-inspired cobalt bodysuit + razor-crisp white/gold Saiyan battle armor
    SUIT = (24, 42, 94, 255)
    SUIT_SH = (12, 22, 54, 255)
    SUIT_HI = (56, 86, 164, 255)
    ARMOR = (242, 245, 252, 255)
    ARMOR_SH = (174, 184, 208, 255)
    GOLD = (242, 180, 38, 255)
    GOLD_SH = (178, 114, 18, 255)
    BONE = (238, 234, 224, 255)
    BONE_SH = (182, 174, 160, 255)

    img = Image.new("RGBA", (S, S), SUIT)
    d = ImageDraw.Draw(img)

    # --- TL: Saiyan Battle Armor
    rect_uv(d, 0.00, 0.50, 0.50, 1.00, SUIT, S, S)
    rect_uv(d, 0.030, 0.90, 0.074, 0.99, GOLD, S, S, outline=INK, width=5)
    rect_uv(d, 0.176, 0.90, 0.220, 0.99, GOLD, S, S, outline=INK, width=5)
    # Crisp silver-white pectoral plates with strong shadow bevel
    poly_uv(d, [(0.032, 0.92), (0.122, 0.92), (0.122, 0.770), (0.040, 0.770)], S, S, fill=ARMOR, outline=INK, width=5)
    poly_uv(d, [(0.128, 0.92), (0.218, 0.92), (0.210, 0.770), (0.128, 0.770)], S, S, fill=ARMOR, outline=INK, width=5)
    poly_uv(d, [(0.040, 0.798), (0.122, 0.798), (0.122, 0.770), (0.040, 0.770)], S, S, fill=ARMOR_SH, outline=None)
    poly_uv(d, [(0.128, 0.798), (0.210, 0.798), (0.210, 0.770), (0.128, 0.770)], S, S, fill=ARMOR_SH, outline=None)
    # Ribbed gold midsection armor
    rect_uv(d, 0.046, 0.530, 0.204, 0.764, GOLD, S, S, outline=INK, width=5)
    for k in range(5):
        vy = 0.562 + k * 0.040
        rect_uv(d, 0.052, vy - 0.015, 0.198, vy - 0.002, GOLD_SH, S, S)
        line_uv(d, [(0.048, vy), (0.202, vy)], S, S, width=4)
    # Back armor plate
    poly_uv(d, [(0.285, 0.955), (0.465, 0.955), (0.450, 0.555), (0.300, 0.555)], S, S, fill=ARMOR, outline=INK, width=5)
    line_uv(d, [(0.375, 0.945), (0.375, 0.565)], S, S, width=5)

    # --- TR: Muscular cobalt sleeves + white cuffed gloves
    rect_uv(d, 0.50, 0.68, 0.75, 1.00, SUIT, S, S)
    draw_arm_muscles(d, 0.50, 0.68, 0.75, 0.99, SUIT_SH, SUIT_HI, S, S)
    rect_uv(d, 0.50, 0.50, 0.75, 0.68, ARMOR, S, S, outline=INK, width=5)
    rect_uv(d, 0.50, 0.648, 0.75, 0.685, GOLD, S, S, outline=INK, width=4)
    rect_uv(d, 0.75, 0.50, 1.00, 1.00, ARMOR, S, S)
    line_uv(d, [(0.78, 0.78), (0.97, 0.78)], S, S, fill=ARMOR_SH, width=4)

    # --- BL: Gold belt + heroic inked thigh/quad muscles
    rect_uv(d, 0.00, 0.00, 0.50, 0.42, SUIT, S, S)
    for side_u in [0.125, 0.375]:
        line_uv(d, [(side_u - 0.042, 0.385), (side_u - 0.020, 0.22), (side_u - 0.028, 0.055)], S, S, fill=INK, width=5)
        line_uv(d, [(side_u + 0.042, 0.385), (side_u + 0.020, 0.22), (side_u + 0.028, 0.055)], S, S, fill=INK, width=5)
        line_uv(d, [(side_u - 0.028, 0.22), (side_u, 0.200), (side_u + 0.028, 0.22)], S, S, fill=INK, width=4)
        poly_uv(d, [(side_u - 0.018, 0.355), (side_u + 0.018, 0.355), (side_u, 0.235)], S, S, fill=SUIT_HI, outline=None)
    rect_uv(d, 0.00, 0.42, 0.50, 0.50, GOLD, S, S, outline=INK, width=5)

    # --- BR: White boots with ribbed gold toe tips, anime hair, Oni mask
    rect_uv(d, 0.50, 0.22, 0.75, 0.50, ARMOR, S, S, outline=INK, width=5)
    rect_uv(d, 0.50, 0.455, 0.75, 0.50, ARMOR_SH, S, S, outline=INK, width=4)
    rect_uv(d, 0.54, 0.22, 0.71, 0.285, GOLD, S, S, outline=INK, width=4)
    for k in range(3):
        line_uv(d, [(0.55, 0.238 + k * 0.015), (0.70, 0.238 + k * 0.015)], S, S, width=3)

    draw_hair_atlas_strip(d, (26, 30, 44, 255), (12, 14, 22, 255), (84, 96, 134, 255), S)

    rect_uv(d, 0.50, 0.00, 0.75, 0.22, BONE, S, S, outline=INK, width=4)
    poly_uv(d, [(0.52, 0.11), (0.73, 0.11), (0.70, 0.04), (0.55, 0.04)], S, S, fill=BONE_SH, outline=INK, width=4)
    for fx in [0.56, 0.60, 0.65, 0.69]:
        poly_uv(d, [(fx - 0.012, 0.09), (fx + 0.012, 0.09), (fx, 0.145)], S, S, fill=(255, 255, 255, 255), outline=INK, width=3)
    rect_uv(d, 0.75, 0.00, 0.875, 0.22, SUIT, S, S)
    rect_uv(d, 0.875, 0.00, 1.00, 0.22, GOLD, S, S)

    img.save(os.path.join(OUT_DIR, "vex_body.png"))


def build_marcus_atlas():
    S = 1024
    # Trunks-inspired bold anime slate-indigo cropped jacket + bright white shirt + vivid crimson tie
    JACKET = (76, 86, 122, 255)
    JACKET_SH = (46, 52, 78, 255)
    SHIRT = (244, 246, 252, 255)
    SHIRT_SH = (196, 206, 228, 255)
    TIE = (212, 34, 46, 255)
    TIE_SH = (140, 18, 26, 255)
    SLACKS = (50, 52, 62, 255)
    SLACKS_SH = (26, 28, 36, 255)
    SKIN = (234, 182, 146, 255)
    SKIN_SH = (192, 138, 104, 255)
    SKIN_HI = (250, 208, 178, 255)
    SHOE = (212, 158, 36, 255)
    BELT = (224, 168, 38, 255)
    BUCKLE = (232, 78, 42, 255)

    img = Image.new("RGBA", (S, S), JACKET)
    d = ImageDraw.Draw(img)

    # --- TL: Cropped anime jacket + bright shirt + crisp crimson tie
    rect_uv(d, 0.00, 0.50, 0.25, 1.00, JACKET, S, S)
    rect_uv(d, 0.068, 0.50, 0.182, 0.99, SHIRT, S, S, outline=INK, width=5)
    draw_anime_creases(d, 0.072, 0.52, 0.178, 0.85, SHIRT_SH, S, S, clusters=[
        (0.32, 0.45, 0.38, -0.010),
        (0.68, 0.45, 0.38, 0.010),
    ], width=4)
    poly_uv(d, [(0.080, 0.98), (0.125, 0.92), (0.095, 0.88)], S, S, fill=SHIRT, outline=INK, width=4)
    poly_uv(d, [(0.170, 0.98), (0.125, 0.92), (0.155, 0.88)], S, S, fill=SHIRT, outline=INK, width=4)
    rect_uv(d, 0.014, 0.72, 0.056, 0.79, JACKET_SH, S, S, outline=INK, width=4)
    rect_uv(d, 0.194, 0.72, 0.236, 0.79, JACKET_SH, S, S, outline=INK, width=4)
    rect_uv(d, 0.110, 0.52, 0.140, 0.94, TIE, S, S, outline=INK, width=5)
    line_uv(d, [(0.125, 0.91), (0.126, 0.56)], S, S, fill=TIE_SH, width=4)
    rect_uv(d, 0.25, 0.50, 0.50, 1.00, JACKET, S, S)
    draw_anime_creases(d, 0.27, 0.54, 0.48, 0.95, JACKET_SH, S, S, clusters=[
        (0.50, 0.72, 0.48, -0.012),
        (0.45, 0.32, 0.44, 0.010),
    ], width=5)

    # --- TR: Jacket sleeves + forearms + hands
    rect_uv(d, 0.50, 0.76, 0.75, 1.00, JACKET, S, S)
    draw_anime_creases(d, 0.51, 0.78, 0.74, 0.98, JACKET_SH, S, S, clusters=[(0.5, 0.5, 0.55, -0.010)], width=4)
    rect_uv(d, 0.50, 0.715, 0.75, 0.77, JACKET_SH, S, S, outline=INK, width=5)
    rect_uv(d, 0.50, 0.50, 0.75, 0.715, SKIN, S, S)
    draw_arm_muscles(d, 0.50, 0.51, 0.75, 0.71, SKIN_SH, SKIN_HI, S, S)
    rect_uv(d, 0.75, 0.50, 1.00, 1.00, SKIN, S, S)
    line_uv(d, [(0.78, 0.78), (0.97, 0.78)], S, S, fill=SKIN_SH, width=4)

    # --- BL: Gold anime utility belt + orange buckle + baggy DBZ pants
    rect_uv(d, 0.00, 0.00, 0.50, 0.42, SLACKS, S, S)
    draw_anime_creases(d, 0.01, 0.02, 0.24, 0.40, SLACKS_SH, S, S, width=5)
    draw_anime_creases(d, 0.26, 0.02, 0.49, 0.40, SLACKS_SH, S, S, width=5)
    line_uv(d, [(0.125, 0.40), (0.125, 0.03)], S, S, fill=INK, width=4)
    rect_uv(d, 0.00, 0.42, 0.50, 0.50, BELT, S, S, outline=INK, width=5)
    rect_uv(d, 0.095, 0.432, 0.155, 0.488, BUCKLE, S, S, outline=INK, width=4)

    # --- BR: Golden Trunks-style combat boots, chestnut anime hair, glasses
    rect_uv(d, 0.50, 0.22, 0.75, 0.50, SHOE, S, S, outline=INK, width=5)
    line_uv(d, [(0.54, 0.30), (0.71, 0.30)], S, S, width=4)
    rect_uv(d, 0.50, 0.22, 0.75, 0.256, (104, 62, 34, 255), S, S, outline=INK, width=4)

    draw_hair_atlas_strip(d, (88, 56, 36, 255), (48, 28, 18, 255), (154, 108, 70, 255), S)

    rect_uv(d, 0.50, 0.00, 0.75, 0.22, TIE, S, S)
    rect_uv(d, 0.75, 0.00, 0.875, 0.22, (20, 22, 28, 255), S, S)
    rect_uv(d, 0.875, 0.00, 1.00, 0.22, (212, 218, 232, 255), S, S)

    img.save(os.path.join(OUT_DIR, "marcus_body.png"))


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    build_face_texture("kaze", (244, 194, 152), (168, 32, 32), (204, 142, 104))
    build_face_texture("vex", (212, 216, 228), (245, 178, 36), (158, 166, 188))
    build_face_texture("marcus", (234, 182, 146), (52, 98, 178), (192, 138, 104))
    build_kaze_atlas()
    build_vex_atlas()
    build_marcus_atlas()
    print("Generated DBZ anime textures in", OUT_DIR)


if __name__ == "__main__":
    main()
