#!/usr/bin/env python3
"""
Generates rigged, UV-textured anime 3D fighter .glb assets (KAZE, VEX, MARCUS)
and a single Cycles preview PNG for visual inspection.

Run: blender --background --python scripts/generate-fighters.py
"""
import math
import os
import bpy
import bmesh
from mathutils import Vector

TEX_DIR = "/tmp/ik_textures"
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.dirname(SCRIPT_DIR)
OUT_MODELS = os.path.join(REPO_ROOT, "public", "models")
PREVIEW_PNG = (
    "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/"
    "391967d8-9c83-4a70-acc9-e24796bfc761/scratch/fighters_glb_preview.png"
)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def create_material(name: str, tex_path: str):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.92
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.04
    tex = nodes.new("ShaderNodeTexImage")
    img = bpy.data.images.load(tex_path)
    img.pack()
    tex.image = img
    links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def add_loft(
    bm: bmesh.types.BMesh,
    uv_layer,
    region_layer,
    mat_idx: int,
    rings: list[tuple[Vector, float, float, callable]],
    uv_rect: tuple[float, float, float, float],
    region_id: int,
    n_seg: int = 20,
    front_back_split: bool = True,
    cap_bottom: bool = False,
    cap_top: bool = False,
    v_top_to_bottom: bool = False,
):
    """Creates a smooth anatomical lofted tube.
    v_top_to_bottom=False means ring[0] (bottom Z) -> v0 (bottom of texture) and ring[-1] (top Z) -> v1 (top of texture)!
    """
    u0, v0, u1, v1 = uv_rect
    u_mid = 0.5 * (u0 + u1)
    n_half = n_seg // 2
    ring_verts: list[list[bmesh.types.BMVert]] = []

    for center, rx, ry, deform in rings:
        verts = []
        for i in range(n_seg):
            phi = -0.5 * math.pi + (2.0 * math.pi * i) / n_seg
            dx = rx * math.sin(phi)
            dy = -ry * math.cos(phi)
            dz = 0.0
            if deform is not None:
                dx, dy, dz = deform(phi, dx, dy, dz)
            v = bm.verts.new((center.x + dx, center.y + dy, center.z + dz))
            v[region_layer] = float(region_id)
            verts.append(v)
        ring_verts.append(verts)

    n_rings = len(ring_verts)
    for r in range(n_rings - 1):
        va = r / (n_rings - 1)
        vb = (r + 1) / (n_rings - 1)
        va_uv = v1 - va * (v1 - v0) if v_top_to_bottom else v0 + va * (v1 - v0)
        vb_uv = v1 - vb * (v1 - v0) if v_top_to_bottom else v0 + vb * (v1 - v0)
        r0 = ring_verts[r]
        r1 = ring_verts[r + 1]
        for i in range(n_seg):
            inext = (i + 1) % n_seg
            face = bm.faces.new((r0[i], r0[inext], r1[inext], r1[i]))
            face.smooth = True
            face.material_index = mat_idx
            if front_back_split:
                if i < n_half:
                    ta, tb = i / n_half, (i + 1) / n_half
                    ua, ub = u0 + ta * (u_mid - u0), u0 + tb * (u_mid - u0)
                else:
                    ta = (i - n_half) / (n_seg - n_half)
                    tb = (i + 1 - n_half) / (n_seg - n_half)
                    ua, ub = u_mid + ta * (u1 - u_mid), u_mid + tb * (u1 - u_mid)
            else:
                ua = u0 + (i / n_seg) * (u1 - u0)
                ub = u0 + ((i + 1) / n_seg) * (u1 - u0)
            uvs = [(ua, va_uv), (ub, va_uv), (ub, vb_uv), (ua, vb_uv)]
            for loop, uv in zip(face.loops, uvs):
                loop[uv_layer].uv = uv

    if cap_bottom:
        f = bm.faces.new(list(reversed(ring_verts[0])))
        f.smooth = True
        f.material_index = mat_idx
        cu = 0.5 * (u0 + u1)
        cv = v1 if v_top_to_bottom else v0
        for loop in f.loops:
            loop[uv_layer].uv = (cu, cv)
    if cap_top:
        f = bm.faces.new(ring_verts[-1])
        f.smooth = True
        f.material_index = mat_idx
        cu = 0.5 * (u0 + u1)
        cv = v0 if v_top_to_bottom else v1
        for loop in f.loops:
            loop[uv_layer].uv = (cu, cv)

    return ring_verts


def add_curved_hair_blade(
    bm: bmesh.types.BMesh,
    uv_layer,
    mat_idx: int,
    pts: list[tuple[Vector, float, float]],
    uv_rect: tuple[float, float, float, float],
):
    u0, v0, u1, v1 = uv_rect
    n = len(pts)
    rings = []
    for idx, (pos, w, th) in enumerate(pts):
        tan = (pts[idx + 1][0] - pos).normalized() if idx < n - 1 else (pos - pts[idx - 1][0]).normalized()
        up = Vector((0, 0, 1)) if abs(tan.z) < 0.9 else Vector((0, 1, 0))
        side = tan.cross(up).normalized()
        out = side.cross(tan).normalized()
        # Crisp 6-point faceted DBZ hair lock cross-section (sharp front & back ridges)
        ring = [
            bm.verts.new(pos + side * w),
            bm.verts.new(pos + side * (w * 0.45) + out * (th * 0.65)),
            bm.verts.new(pos + out * th),
            bm.verts.new(pos - side * (w * 0.45) + out * (th * 0.65)),
            bm.verts.new(pos - side * w),
            bm.verts.new(pos - out * (th * 0.65)),
        ]
        rings.append(ring)

    for r in range(n - 1):
        va = v0 + (r / (n - 1)) * (v1 - v0)
        vb = v0 + ((r + 1) / (n - 1)) * (v1 - v0)
        for i in range(6):
            inext = (i + 1) % 6
            f = bm.faces.new((rings[r][i], rings[r][inext], rings[r + 1][inext], rings[r + 1][i]))
            f.smooth = True
            f.material_index = mat_idx
            ua = u0 + (i / 6) * (u1 - u0)
            ub = u0 + ((i + 1) / 6) * (u1 - u0)
            for loop, uv in zip(f.loops, [(ua, va), (ub, va), (ub, vb), (ua, vb)]):
                loop[uv_layer].uv = uv
    # Cap tip sharply
    f_tip = bm.faces.new(rings[-1])
    f_tip.material_index = mat_idx
    for loop in f_tip.loops:
        loop[uv_layer].uv = (0.5 * (u0 + u1), v1)


def add_sculpted_head_and_ears(bm, uv_layer, region_layer, mat_face: int, region_head: int):
    def head_deform(chin_taper: float, nose_bump: float, brow_ridge: float):
        def fn(phi: float, dx: float, dy: float, dz: float):
            c = math.cos(phi)  # >0 front -Y
            if c > 0:
                dx *= 1.0 - chin_taper * (c ** 1.45)
                dy *= 0.92
                if nose_bump > 0 and abs(phi) < 0.40:
                    dy -= nose_bump * (math.cos(phi / 0.40 * 0.5 * math.pi) ** 2)
                if brow_ridge > 0 and abs(phi) < 0.85:
                    dy -= brow_ridge * math.cos(phi / 0.85 * 0.5 * math.pi)
            else:
                dy *= 1.08
            return dx, dy, dz
        return fn

    # Tighter, heroic muscular neck (1.42..1.525) transitioning cleanly into anime jawline (1.53..1.79)
    rings_spec = [
        (Vector((0, 0.008, 1.41)), 0.078, 0.074, None),
        (Vector((0, 0.006, 1.48)), 0.064, 0.064, None),
        (Vector((0, -0.002, 1.525)), 0.056, 0.068, head_deform(0.45, 0.0, 0.0)),   # Pointed V-chin
        (Vector((0, -0.005, 1.570)), 0.076, 0.088, head_deform(0.24, 0.005, 0.0)), # Mouth/Jaw
        (Vector((0, -0.004, 1.615)), 0.086, 0.098, head_deform(0.10, 0.022, 0.0)), # Cheeks / Nose
        (Vector((0, -0.002, 1.655)), 0.089, 0.102, head_deform(0.04, 0.012, 0.008)),
        (Vector((0, 0.002, 1.695)), 0.090, 0.104, head_deform(0.0, 0.0, 0.009)),
        (Vector((0, 0.010, 1.745)), 0.082, 0.096, None),
        (Vector((0, 0.014, 1.782)), 0.056, 0.066, None),
        (Vector((0, 0.014, 1.798)), 0.014, 0.016, None),
    ]
    add_loft(
        bm, uv_layer, region_layer, mat_face, rings_spec,
        (0.02, 0.02, 0.12, 0.12), region_head, n_seg=24, front_back_split=False, cap_top=True
    )

    for f in bm.faces:
        if f.material_index != mat_face:
            continue
        cent = f.calc_center_median()
        if cent.y < -0.020 and 1.520 <= cent.z <= 1.745 and abs(cent.x) < 0.086:
            for loop in f.loops:
                co = loop.vert.co
                u = 0.50 + (co.x / 0.105) * 0.28
                v = 0.21 + ((co.z - 1.525) / 0.215) * 0.57
                loop[uv_layer].uv = (max(0.16, min(0.84, u)), max(0.15, min(0.85, v)))
        else:
            for loop in f.loops:
                loop[uv_layer].uv = (0.06, 0.06)

    for side in (-1, 1):
        ear_rings = [
            (Vector((side * 0.086, 0.008, 1.605)), 0.010, 0.014, None),
            (Vector((side * 0.100, 0.012, 1.635)), 0.012, 0.018, None),
            (Vector((side * 0.095, 0.014, 1.665)), 0.008, 0.012, None),
        ]
        add_loft(
            bm, uv_layer, region_layer, mat_face, ear_rings,
            (0.03, 0.03, 0.10, 0.10), region_head, n_seg=8,
            front_back_split=False, cap_bottom=True, cap_top=True
        )


def add_sculpted_hand(
    bm: bmesh.types.BMesh,
    uv_layer,
    region_layer,
    mat_body: int,
    side: int,
    wrist: Vector,
    arm_dir: Vector,
    uv_rect: tuple[float, float, float, float],
    region_id: int,
):
    fwd = Vector((0, -1, 0))
    inward = Vector((-side, 0, 0))
    side_axis = arm_dir.cross(fwd).normalized()
    u0, v0, u1, v1 = uv_rect
    # Keep all hand/finger UVs comfortably inside center (avoid border ink bleed!)
    uc, vc = u0 + 0.5 * (u1 - u0), v0 + 0.65 * (v1 - v0)

    rings = []
    for dist, rx, ry in [(0.0, 0.028, 0.020), (0.042, 0.038, 0.018), (0.078, 0.039, 0.015)]:
        c = wrist + arm_dir * dist
        verts = []
        for i in range(12):
            phi = 2.0 * math.pi * i / 12
            p = c + fwd * (rx * math.cos(phi)) + side_axis * (ry * math.sin(phi))
            v = bm.verts.new(p)
            v[region_layer] = float(region_id)
            verts.append(v)
        rings.append(verts)

    for r in range(len(rings) - 1):
        for i in range(12):
            inext = (i + 1) % 12
            f = bm.faces.new((rings[r][i], rings[r][inext], rings[r + 1][inext], rings[r + 1][i]))
            f.smooth = True
            f.material_index = mat_body
            for loop in f.loops:
                loop[uv_layer].uv = (uc + (i / 12 - 0.5) * 0.14, vc)
    f_tip = bm.faces.new(rings[-1])
    f_tip.smooth = True
    f_tip.material_index = mat_body
    for loop in f_tip.loops:
        loop[uv_layer].uv = (uc, vc)

    knuckle_base = wrist + arm_dir * 0.076
    finger_specs = [(-0.024, 0.056), (-0.008, 0.062), (0.008, 0.058), (0.023, 0.046)]
    for f_off, f_len in finger_specs:
        f_root = knuckle_base + fwd * f_off
        f_dir = (arm_dir + inward * 0.28).normalized()
        f_rings = []
        for st, rad in [(0.0, 0.0095), (f_len * 0.55, 0.0085), (f_len, 0.0055)]:
            p0 = f_root + f_dir * st + inward * (0.005 * (st / f_len) ** 2)
            rverts = []
            for j in range(6):
                a = 2.0 * math.pi * j / 6
                p = p0 + fwd * (rad * math.cos(a)) + side_axis * (rad * math.sin(a))
                v = bm.verts.new(p)
                v[region_layer] = float(region_id)
                rverts.append(v)
            f_rings.append(rverts)
        for r in range(len(f_rings) - 1):
            for j in range(6):
                jn = (j + 1) % 6
                f = bm.faces.new((f_rings[r][j], f_rings[r][jn], f_rings[r + 1][jn], f_rings[r + 1][j]))
                f.smooth = True
                f.material_index = mat_body
                for loop in f.loops:
                    loop[uv_layer].uv = (uc, v0 + 0.14)
        fc = bm.faces.new(f_rings[-1])
        fc.smooth = True
        fc.material_index = mat_body
        for loop in fc.loops:
            loop[uv_layer].uv = (uc, v0 + 0.14)

    th_root = wrist + arm_dir * 0.028 + fwd * 0.028
    th_dir = (arm_dir * 0.72 + fwd * 0.62 + inward * 0.28).normalized()
    th_rings = []
    for st, rad in [(0.0, 0.011), (0.028, 0.0095), (0.050, 0.007)]:
        p0 = th_root + th_dir * st
        rverts = []
        for j in range(6):
            a = 2.0 * math.pi * j / 6
            p = p0 + Vector((0, 0, 1)) * (rad * math.cos(a)) + side_axis * (rad * math.sin(a))
            v = bm.verts.new(p)
            v[region_layer] = float(region_id)
            rverts.append(v)
        th_rings.append(rverts)
    for r in range(len(th_rings) - 1):
        for j in range(6):
            jn = (j + 1) % 6
            f = bm.faces.new((th_rings[r][j], th_rings[r][jn], th_rings[r + 1][jn], th_rings[r + 1][j]))
            f.smooth = True
            f.material_index = mat_body
            for loop in f.loops:
                loop[uv_layer].uv = (uc, v0 + 0.14)


def build_fighter_mesh(char_id: str, mat_body, mat_face):
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    reg_layer = bm.verts.layers.float.new("ik_region")

    def torso_deform(chest_bulge: float):
        def fn(phi: float, dx: float, dy: float, dz: float):
            c = math.cos(phi)  # >0 front -Y
            if c > 0 and chest_bulge > 0:
                dy -= chest_bulge * (math.sin(abs(phi)) * c if abs(phi) < 1.3 else 0.0)
                if abs(phi) < 0.25:
                    dy += chest_bulge * 0.35
            return dx, dy, dz
        return fn

    # Continuous pelvis bridge + narrow waist + heroic DBZ V-taper chest + thick traps
    bulge = 0.036 if char_id == "kaze" else 0.040 if char_id == "vex" else 0.026
    p_uv_rect = (0.00, 0.00, 0.50, 0.42)
    pelvis_rings = [
        (Vector((0, 0.00, 0.77)), 0.122, 0.098, None),
        (Vector((0, 0.00, 0.86)), 0.162, 0.118, None),
        (Vector((0, 0.00, 0.945)), 0.154, 0.114, None),
    ]
    add_loft(bm, uv_layer, reg_layer, 0, pelvis_rings, p_uv_rect, 0, n_seg=22, cap_bottom=True)

    t_rings = [
        (Vector((0, 0.00, 0.94)), 0.152, 0.112, None),
        (Vector((0, 0.00, 1.03)), 0.138, 0.104, None),                     # Tight heroic V-waist
        (Vector((0, 0.00, 1.15)), 0.192, 0.124, torso_deform(bulge * 0.45)),
        (Vector((0, -0.008, 1.27)), 0.236, 0.144, torso_deform(bulge)),    # Broad sculpted pecs/lats
        (Vector((0, -0.006, 1.375)), 0.242, 0.136, torso_deform(bulge)),   # Heroic shoulder span
        (Vector((0, 0.00, 1.430)), 0.172, 0.106, None),                    # Thick trapezius slope
        (Vector((0, 0.005, 1.452)), 0.088, 0.078, None),
    ]
    add_loft(bm, uv_layer, reg_layer, 0, t_rings, (0.00, 0.50, 0.50, 1.00), 0, n_seg=24, cap_bottom=True)

    # Belt / Obi at waist (Z=0.94..1.02)
    belt_rx = 0.160 if char_id != "marcus" else 0.158
    belt_rings = [
        (Vector((0, 0.00, 0.935)), belt_rx, 0.118, None),
        (Vector((0, -0.002, 0.978)), belt_rx + 0.010, 0.124, None),
        (Vector((0, 0.00, 1.020)), belt_rx * 0.96, 0.114, None),
    ]
    add_loft(bm, uv_layer, reg_layer, 0, belt_rings, (0.00, 0.42, 0.50, 0.50), 0, n_seg=24, cap_bottom=True, cap_top=True)

    # Character-specific sculpted 3D outfit layers
    if char_id == "kaze":
        for sx, tilt in [(-0.028, -0.22), (0.028, 0.22)]:
            tail = [
                (Vector((sx + tilt * 0.26, -0.134, 0.70)), 0.036, 0.010, None),
                (Vector((sx + tilt * 0.14, -0.140, 0.85)), 0.030, 0.012, None),
                (Vector((sx, -0.130, 0.97)), 0.024, 0.013, None),
            ]
            add_loft(bm, uv_layer, reg_layer, 0, tail, (0.00, 0.42, 0.50, 0.50), 0, n_seg=8, front_back_split=False, cap_bottom=True, cap_top=True)
        # Flared gi lower tunic draping below obi belt over hips
        skirt = [
            (Vector((0, 0.00, 0.77)), 0.214, 0.142, None),
            (Vector((0, 0.00, 0.86)), 0.194, 0.132, None),
            (Vector((0, 0.00, 0.95)), 0.162, 0.118, None),
        ]
        add_loft(bm, uv_layer, reg_layer, 0, skirt, (0.00, 0.50, 0.50, 0.65), 0, n_seg=22)
    elif char_id == "vex":
        armor_rings = [
            (Vector((0, -0.005, 1.015)), 0.148, 0.112, None),
            (Vector((0, -0.010, 1.24)), 0.238, 0.150, torso_deform(0.030)),
            (Vector((0, -0.010, 1.385)), 0.242, 0.142, None),
        ]
        add_loft(bm, uv_layer, reg_layer, 0, armor_rings, (0.00, 0.50, 0.50, 0.99), 0, n_seg=24, cap_bottom=True, cap_top=True)
        for side in (-1, 1):
            # Sculpted flared Saiyan shoulder pauldrons
            pad = [
                (Vector((side * 0.245, 0.0, 1.392)), 0.048, 0.088, None),
                (Vector((side * 0.188, 0.0, 1.438)), 0.062, 0.096, None),
            ]
            add_loft(bm, uv_layer, reg_layer, 0, pad, (0.03, 0.91, 0.08, 0.98), 0, n_seg=12, front_back_split=False, cap_bottom=True, cap_top=True)
    else:
        # MARCUS: Trunks-inspired broad cropped anime jacket + flared collar + crisp red tie
        for side in (-1, 1):
            flap = [
                (Vector((side * 0.152, -0.052, 1.028)), 0.064, 0.088, None),
                (Vector((side * 0.162, -0.054, 1.210)), 0.074, 0.098, None),
                (Vector((side * 0.168, -0.050, 1.385)), 0.078, 0.096, None),
            ]
            add_loft(bm, uv_layer, reg_layer, 0, flap, (0.01, 0.52, 0.06, 0.98), 0, n_seg=14, front_back_split=False, cap_bottom=True, cap_top=True)
        j_back = [
            (Vector((0, 0.046, 1.018)), 0.156, 0.084, None),
            (Vector((0, 0.042, 1.210)), 0.222, 0.098, None),
            (Vector((0, 0.036, 1.385)), 0.232, 0.096, None),
            (Vector((0, 0.016, 1.470)), 0.118, 0.090, None),
        ]
        add_loft(bm, uv_layer, reg_layer, 0, j_back, (0.26, 0.52, 0.49, 0.99), 0, n_seg=16, front_back_split=False, cap_bottom=True, cap_top=False)
        tie_rings = [
            (Vector((0.004, -0.128, 1.055)), 0.005, 0.005, None),
            (Vector((0.003, -0.136, 1.135)), 0.028, 0.006, None),
            (Vector((0, -0.148, 1.29)), 0.022, 0.007, None),
            (Vector((0, -0.124, 1.41)), 0.020, 0.009, None),
        ]
        add_loft(bm, uv_layer, reg_layer, 0, tie_rings, (0.114, 0.56, 0.136, 0.93), 0, n_seg=8, front_back_split=False, cap_bottom=True, cap_top=True)

    # 2. Sculpted Head + Ears
    add_sculpted_head_and_ears(bm, uv_layer, reg_layer, 1, 1)

    # 3. Sculpted Heroic Muscular Arms + Hands (wider deltoids & fuller biceps!)
    for side in (1, -1):
        arm_reg = 2 if side == 1 else 3
        hand_reg = 4 if side == 1 else 5
        sh = Vector((side * 0.228, 0.0, 1.360))
        arm_dir = Vector((side * 0.72, -0.06, -0.69)).normalized()
        el = sh + arm_dir * 0.255
        wr = el + arm_dir * 0.235

        def arm_ring_pt(center: Vector, rad: float, bicep_bulge: float = 0.0):
            fwd = Vector((0, -1, 0))
            perp = arm_dir.cross(fwd).normalized()
            def deform(phi: float, dx: float, dy: float, dz: float):
                p_local = fwd * (rad * math.cos(phi)) + perp * ((rad + bicep_bulge * max(0, math.cos(phi))) * math.sin(phi))
                return p_local.x, p_local.y, p_local.z
            return (center, rad, rad, deform)

        sh_in = sh - arm_dir * 0.062
        if char_id == "marcus":
            arings = [
                arm_ring_pt(sh_in, 0.068),
                arm_ring_pt(sh + arm_dir * 0.02, 0.088, 0.010),
                arm_ring_pt(sh + arm_dir * 0.14, 0.078, 0.010),
                arm_ring_pt(sh + arm_dir * 0.21, 0.080),
                arm_ring_pt(el, 0.058),
                arm_ring_pt(el + arm_dir * 0.07, 0.062, 0.010),
                arm_ring_pt(wr, 0.042),
            ]
        elif char_id == "vex":
            arings = [
                arm_ring_pt(sh_in, 0.066),
                arm_ring_pt(sh + arm_dir * 0.02, 0.086, 0.014),
                arm_ring_pt(sh + arm_dir * 0.14, 0.070, 0.012),
                arm_ring_pt(el, 0.052),
                arm_ring_pt(el + arm_dir * 0.06, 0.064, 0.008),
                arm_ring_pt(el + arm_dir * 0.15, 0.056),
                arm_ring_pt(wr, 0.046),
            ]
        else:
            arings = [
                arm_ring_pt(sh_in, 0.070),
                arm_ring_pt(sh + arm_dir * 0.02, 0.092, 0.018),
                arm_ring_pt(sh + arm_dir * 0.14, 0.076, 0.015),
                arm_ring_pt(el, 0.055),
                arm_ring_pt(el + arm_dir * 0.07, 0.066, 0.012),
                arm_ring_pt(el + arm_dir * 0.16, 0.056),
                arm_ring_pt(wr, 0.045),
            ]

        add_loft(
            bm, uv_layer, reg_layer, 0, arings,
            (0.50, 0.50, 0.75, 1.00), arm_reg, n_seg=18,
            front_back_split=False, cap_bottom=True, v_top_to_bottom=True
        )
        add_sculpted_hand(
            bm, uv_layer, reg_layer, 0, side, wr, arm_dir,
            (0.75, 0.50, 1.00, 1.00), hand_reg
        )

    # 4. Sculpted Legs / Billowing DBZ Pants & Forward-Shaped Boots
    for side in (1, -1):
        leg_reg = 6 if side == 1 else 7
        hx = side * 0.100
        fx = side * 0.120
        if char_id == "kaze":
            boot_top_z = 0.39
            leg_rings = [
                (Vector((fx, 0.00, 0.34)), 0.066, 0.070, None),
                (Vector((hx * 1.16, 0.004, 0.42)), 0.118, 0.112, None),
                (Vector((hx * 1.12, -0.008, 0.54)), 0.132, 0.126, None),
                (Vector((hx * 1.08, 0.002, 0.67)), 0.122, 0.118, None),
                (Vector((hx * 1.04, -0.004, 0.80)), 0.120, 0.116, None),
                (Vector((hx * 0.88, 0.00, 0.93)), 0.094, 0.098, None),
            ]
        elif char_id == "marcus":
            boot_top_z = 0.16
            leg_rings = [
                (Vector((fx, 0.00, 0.11)), 0.072, 0.076, None),
                (Vector((fx, 0.00, 0.20)), 0.108, 0.104, None),
                (Vector((hx * 1.12, -0.006, 0.38)), 0.122, 0.118, None),
                (Vector((hx * 1.08, 0.00, 0.56)), 0.116, 0.112, None),
                (Vector((hx * 1.04, -0.004, 0.77)), 0.114, 0.110, None),
                (Vector((hx * 0.88, 0.00, 0.93)), 0.092, 0.096, None),
            ]
        else:
            boot_top_z = 0.44
            leg_rings = [
                (Vector((fx, 0.00, 0.40)), 0.062, 0.066, None),
                (Vector((hx * 1.10, -0.006, 0.51)), 0.074, 0.078, None),
                (Vector((hx * 1.06, -0.004, 0.63)), 0.088, 0.092, None),
                (Vector((hx * 1.04, -0.008, 0.79)), 0.102, 0.104, None),
                (Vector((hx * 0.88, 0.00, 0.93)), 0.090, 0.094, None),
            ]

        add_loft(
            bm, uv_layer, reg_layer, 0, leg_rings,
            (0.00, 0.00, 0.50, 0.42), leg_reg, n_seg=18, cap_top=False
        )

        # Boot/Shoe with ankle cinch + flared top cuff + protruding sculpted toe box (-Y)
        boot_rings = [
            (Vector((fx, -0.078, 0.000)), 0.050, 0.122, None),
            (Vector((fx, -0.082, 0.016)), 0.054, 0.128, None),
            (Vector((fx, -0.064, 0.048)), 0.054, 0.114, None),
            (Vector((fx, -0.018, 0.092)), 0.052, 0.074, None),
            (Vector((fx, 0.002, max(0.115, boot_top_z * 0.56))), 0.060, 0.066, None),
            (Vector((fx, 0.002, boot_top_z)), 0.076, 0.078, None),
        ]
        add_loft(
            bm, uv_layer, reg_layer, 0, boot_rings,
            (0.50, 0.22, 0.75, 0.50), leg_reg, n_seg=18,
            front_back_split=False, cap_bottom=True, cap_top=True
        )

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{char_id}_Mesh")
    bm.to_mesh(mesh)
    mesh.materials.append(mat_body)
    mesh.materials.append(mat_face)
    obj = bpy.data.objects.new(f"{char_id}_Body", mesh)
    bpy.context.collection.objects.link(obj)
    return obj, bm


def create_accessory_obj(name: str, builder_fn, mat, armature_obj, head_bone="Head"):
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    reg_layer = bm.verts.layers.float.new("ik_region")
    builder_fn(bm, uv_layer, reg_layer)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    vg = obj.vertex_groups.new(name=head_bone)
    vg.add([v.index for v in mesh.vertices], 1.0, "REPLACE")
    mod = obj.modifiers.new(name="Armature", type="ARMATURE")
    mod.object = armature_obj
    obj.parent = armature_obj
    return obj


def build_hair_spiky(bm, uv_layer, reg_layer):
    # Full sculptural hair volume cap
    cap_rings = [
        (Vector((0, 0.012, 1.660)), 0.095, 0.110, None),
        (Vector((0, 0.008, 1.728)), 0.102, 0.120, None),
        (Vector((0, 0.016, 1.792)), 0.084, 0.098, None),
        (Vector((0, 0.018, 1.820)), 0.036, 0.042, None),
    ]
    add_loft(bm, uv_layer, reg_layer, 0, cap_rings, (0.76, 0.24, 0.99, 0.48), 1, n_seg=20, front_back_split=False, cap_top=True)

    # Dense overlapping Dragon Ball Z upward/outward flame crown locks (balanced height, zero gaps!)
    spikes = [
        # Center sweeping flame locks
        [(Vector((0.0, 0.012, 1.755)), 0.088, 0.064), (Vector((-0.012, 0.024, 1.865)), 0.068, 0.048), (Vector((-0.022, 0.042, 1.955)), 0.032, 0.024), (Vector((-0.018, 0.056, 2.02)), 0.006, 0.006)],
        [(Vector((-0.048, 0.012, 1.750)), 0.084, 0.060), (Vector((-0.090, 0.026, 1.855)), 0.064, 0.044), (Vector((-0.128, 0.044, 1.945)), 0.032, 0.024), (Vector((-0.148, 0.062, 1.995)), 0.006, 0.006)],
        [(Vector((0.048, 0.012, 1.750)), 0.084, 0.060), (Vector((0.090, 0.026, 1.855)), 0.064, 0.044), (Vector((0.128, 0.044, 1.945)), 0.032, 0.024), (Vector((0.148, 0.062, 1.995)), 0.006, 0.006)],
        # Broad mid-upper flare locks
        [(Vector((-0.068, 0.014, 1.732)), 0.080, 0.058), (Vector((-0.138, 0.030, 1.815)), 0.058, 0.042), (Vector((-0.192, 0.048, 1.882)), 0.030, 0.020), (Vector((-0.228, 0.062, 1.925)), 0.005, 0.005)],
        [(Vector((0.068, 0.014, 1.732)), 0.080, 0.058), (Vector((0.138, 0.030, 1.815)), 0.058, 0.042), (Vector((0.192, 0.048, 1.882)), 0.030, 0.020), (Vector((0.228, 0.062, 1.925)), 0.005, 0.005)],
        # Outer ear-level curving locks
        [(Vector((-0.080, 0.020, 1.695)), 0.068, 0.050), (Vector((-0.146, 0.036, 1.742)), 0.048, 0.034), (Vector((-0.200, 0.052, 1.778)), 0.022, 0.016), (Vector((-0.228, 0.064, 1.800)), 0.005, 0.005)],
        [(Vector((0.080, 0.020, 1.695)), 0.068, 0.050), (Vector((0.146, 0.036, 1.742)), 0.048, 0.034), (Vector((0.200, 0.052, 1.778)), 0.022, 0.016), (Vector((0.228, 0.064, 1.800)), 0.005, 0.005)],
        # Rear layered volume locks (fills silhouette from front & side)
        [(Vector((-0.030, 0.060, 1.74)), 0.076, 0.054), (Vector((-0.055, 0.115, 1.82)), 0.056, 0.040), (Vector((-0.075, 0.165, 1.89)), 0.008, 0.008)],
        [(Vector((0.030, 0.060, 1.74)), 0.076, 0.054), (Vector((0.055, 0.115, 1.82)), 0.056, 0.040), (Vector((0.075, 0.165, 1.89)), 0.008, 0.008)],
        [(Vector((-0.055, 0.068, 1.66)), 0.064, 0.046), (Vector((-0.112, 0.122, 1.65)), 0.044, 0.032), (Vector((-0.160, 0.162, 1.61)), 0.006, 0.006)],
        [(Vector((0.055, 0.068, 1.66)), 0.064, 0.046), (Vector((0.112, 0.122, 1.65)), 0.044, 0.032), (Vector((0.160, 0.162, 1.61)), 0.006, 0.006)],
        # Sharp layered DBZ forehead bangs framing the brows
        [(Vector((-0.064, -0.044, 1.750)), 0.040, 0.026), (Vector((-0.082, -0.088, 1.696)), 0.028, 0.018), (Vector((-0.070, -0.098, 1.635)), 0.004, 0.004)],
        [(Vector((-0.028, -0.058, 1.762)), 0.036, 0.024), (Vector((-0.032, -0.100, 1.712)), 0.024, 0.016), (Vector((-0.020, -0.104, 1.665)), 0.004, 0.004)],
        [(Vector((0.002, -0.064, 1.765)), 0.032, 0.022), (Vector((0.000, -0.104, 1.716)), 0.022, 0.015), (Vector((0.004, -0.106, 1.674)), 0.004, 0.004)],
        [(Vector((0.032, -0.058, 1.762)), 0.036, 0.024), (Vector((0.036, -0.100, 1.712)), 0.024, 0.016), (Vector((0.024, -0.104, 1.665)), 0.004, 0.004)],
        [(Vector((0.064, -0.044, 1.750)), 0.040, 0.026), (Vector((0.082, -0.088, 1.696)), 0.028, 0.018), (Vector((0.070, -0.098, 1.635)), 0.004, 0.004)],
    ]
    for sp in spikes:
        add_curved_hair_blade(bm, uv_layer, 0, sp, (0.76, 0.24, 0.99, 0.48))


def build_hair_slick(bm, uv_layer, reg_layer):
    # Trunks-inspired broad, smooth parted anime hair hugging skull and flaring gently outward at temples
    cap_rings = [
        (Vector((0, 0.014, 1.660)), 0.096, 0.112, None),
        (Vector((0, 0.006, 1.734)), 0.104, 0.122, None),
        (Vector((0, 0.014, 1.792)), 0.090, 0.106, None),
        (Vector((0, 0.022, 1.820)), 0.048, 0.058, None),
    ]
    add_loft(bm, uv_layer, reg_layer, 0, cap_rings, (0.76, 0.24, 0.99, 0.48), 1, n_seg=20, front_back_split=False, cap_top=True)
    sweeps = [
        # Broad side-parted horizontal/outward crown sweeps (no bunny ears!)
        [(Vector((-0.012, -0.042, 1.770)), 0.058, 0.038), (Vector((-0.072, -0.018, 1.798)), 0.060, 0.038), (Vector((-0.128, 0.028, 1.772)), 0.036, 0.024), (Vector((-0.156, 0.065, 1.730)), 0.006, 0.006)],
        [(Vector((0.012, -0.042, 1.770)), 0.058, 0.038), (Vector((0.072, -0.018, 1.798)), 0.060, 0.038), (Vector((0.128, 0.028, 1.772)), 0.036, 0.024), (Vector((0.156, 0.065, 1.730)), 0.006, 0.006)],
        # Lower temple fan locks curving outward & down
        [(Vector((-0.048, -0.024, 1.745)), 0.052, 0.034), (Vector((-0.110, 0.012, 1.742)), 0.044, 0.028), (Vector((-0.146, 0.048, 1.685)), 0.006, 0.006)],
        [(Vector((0.048, -0.024, 1.745)), 0.052, 0.034), (Vector((0.110, 0.012, 1.742)), 0.044, 0.028), (Vector((0.146, 0.048, 1.685)), 0.006, 0.006)],
        # Crisp parted anime bangs framing forehead
        [(Vector((-0.046, -0.052, 1.756)), 0.038, 0.024), (Vector((-0.066, -0.094, 1.702)), 0.024, 0.016), (Vector((-0.056, -0.100, 1.652)), 0.004, 0.004)],
        [(Vector((0.046, -0.052, 1.756)), 0.038, 0.024), (Vector((0.066, -0.094, 1.702)), 0.024, 0.016), (Vector((0.056, -0.100, 1.652)), 0.004, 0.004)],
    ]
    for sw in sweeps:
        add_curved_hair_blade(bm, uv_layer, 0, sw, (0.76, 0.24, 0.99, 0.48))


def build_hair_ponytail(bm, uv_layer, reg_layer):
    build_hair_slick(bm, uv_layer, reg_layer)
    tail_rings = [
        (Vector((0, 0.220, 1.46)), 0.012, 0.012, None),
        (Vector((0, 0.205, 1.59)), 0.030, 0.028, None),
        (Vector((0, 0.165, 1.70)), 0.036, 0.034, None),
        (Vector((0, 0.105, 1.73)), 0.026, 0.026, None),
    ]
    add_loft(bm, uv_layer, reg_layer, 0, tail_rings, (0.76, 0.24, 0.99, 0.48), 1, n_seg=10, front_back_split=False, cap_bottom=True, cap_top=True)


def build_acc_headband(bm, uv_layer, reg_layer):
    band = [
        (Vector((0, -0.004, 1.705)), 0.095, 0.112, None),
        (Vector((0, -0.004, 1.738)), 0.094, 0.110, None),
    ]
    add_loft(bm, uv_layer, reg_layer, 0, band, (0.51, 0.02, 0.74, 0.20), 1, n_seg=22, front_back_split=False, cap_bottom=True, cap_top=True)
    for sx, dz in [(-0.02, 0.02), (0.02, -0.03)]:
        add_curved_hair_blade(
            bm, uv_layer, 0,
            [
                (Vector((sx, 0.105, 1.720)), 0.016, 0.006),
                (Vector((sx * 2.5, 0.23, 1.70 + dz)), 0.018, 0.005),
                (Vector((sx * 4.0, 0.36, 1.65 + dz * 1.4)), 0.008, 0.004),
            ],
            (0.51, 0.02, 0.74, 0.20)
        )


def build_acc_glasses(bm, uv_layer, reg_layer):
    for side in (-1, 1):
        cx = side * 0.034
        y_f = -0.115
        bars = [
            [(Vector((cx - 0.024, y_f, 1.674)), 0.0035, 0.0035), (Vector((cx + 0.024, y_f, 1.674)), 0.0035, 0.0035)],
            [(Vector((cx - 0.024, y_f, 1.648)), 0.0028, 0.0028), (Vector((cx + 0.024, y_f, 1.648)), 0.0028, 0.0028)],
            [(Vector((cx - 0.024, y_f, 1.674)), 0.0028, 0.0028), (Vector((cx - 0.024, y_f, 1.648)), 0.0028, 0.0028)],
            [(Vector((cx + 0.024, y_f, 1.674)), 0.0028, 0.0028), (Vector((cx + 0.024, y_f, 1.648)), 0.0028, 0.0028)],
            [(Vector((side * 0.062, y_f, 1.668)), 0.0028, 0.0028), (Vector((side * 0.088, 0.015, 1.664)), 0.0028, 0.0028)],
        ]
        for b in bars:
            add_curved_hair_blade(bm, uv_layer, 0, b, (0.76, 0.02, 0.86, 0.20))
    add_curved_hair_blade(bm, uv_layer, 0, [(Vector((-0.012, -0.116, 1.668)), 0.003, 0.003), (Vector((0.012, -0.116, 1.668)), 0.003, 0.003)], (0.76, 0.02, 0.86, 0.20))


def build_acc_beard(bm, uv_layer, reg_layer):
    b_rings = [
        (Vector((0, -0.020, 1.518)), 0.052, 0.058, None),
        (Vector((0, -0.024, 1.560)), 0.068, 0.072, None),
        (Vector((0, -0.022, 1.596)), 0.074, 0.066, None),
    ]
    add_loft(bm, uv_layer, reg_layer, 0, b_rings, (0.76, 0.24, 0.99, 0.48), 1, n_seg=14, front_back_split=False, cap_bottom=True, cap_top=True)


def build_acc_onimask(bm, uv_layer, reg_layer):
    def mask_deform(phi: float, dx: float, dy: float, dz: float):
        c = math.cos(phi)
        if c < 0:
            dy = min(dy, 0.010)
        elif abs(phi) < 0.35:
            dy -= 0.016 * math.cos(phi / 0.35 * 0.5 * math.pi)
        return dx, dy, dz

    m_rings = [
        (Vector((0, -0.008, 1.498)), 0.064, 0.088, mask_deform),
        (Vector((0, -0.012, 1.562)), 0.084, 0.098, mask_deform),
        (Vector((0, -0.010, 1.622)), 0.090, 0.102, mask_deform),
    ]
    add_loft(bm, uv_layer, reg_layer, 0, m_rings, (0.51, 0.02, 0.74, 0.21), 1, n_seg=18, front_back_split=False, cap_bottom=True, cap_top=True)


def create_armature(char_id: str):
    arm_data = bpy.data.armatures.new(f"{char_id}_ArmatureData")
    arm_obj = bpy.data.objects.new(f"{char_id}_Armature", arm_data)
    bpy.context.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    def bone(name, head, tail, parent=None):
        b = eb.new(name)
        b.head = Vector(head)
        b.tail = Vector(tail)
        if parent:
            b.parent = eb[parent]
        return b

    bone("Hips", (0, 0, 0.90), (0, 0, 1.01))
    bone("Spine", (0, 0, 1.01), (0, 0, 1.18), "Hips")
    bone("Chest", (0, 0, 1.18), (0, 0, 1.43), "Spine")
    bone("Neck", (0, 0, 1.43), (0, 0, 1.52), "Chest")
    bone("Head", (0, 0, 1.52), (0, 0, 1.79), "Neck")

    for side_tag, s in [("L", 1), ("R", -1)]:
        sh = Vector((s * 0.228, 0.0, 1.360))
        arm_dir = Vector((s * 0.72, -0.06, -0.69)).normalized()
        el = sh + arm_dir * 0.255
        wr = el + arm_dir * 0.235
        tip = wr + arm_dir * 0.13
        bone(f"Shoulder_{side_tag}", (s * 0.08, 0, 1.36), tuple(sh), "Chest")
        bone(f"UpperArm_{side_tag}", tuple(sh), tuple(el), f"Shoulder_{side_tag}")
        bone(f"Forearm_{side_tag}", tuple(el), tuple(wr), f"UpperArm_{side_tag}")
        bone(f"Hand_{side_tag}", tuple(wr), tuple(tip), f"Forearm_{side_tag}")

        hx = s * 0.100
        fx = s * 0.120
        bone(f"Thigh_{side_tag}", (hx, 0, 0.90), (fx, 0, 0.51), "Hips")
        bone(f"Shin_{side_tag}", (fx, 0, 0.51), (fx, 0, 0.09), f"Thigh_{side_tag}")
        bone(f"Foot_{side_tag}", (fx, 0, 0.09), (fx, -0.15, 0.02), f"Shin_{side_tag}")

    bpy.ops.object.mode_set(mode="OBJECT")
    return arm_obj


def assign_smooth_weights(obj, bm: bmesh.types.BMesh, armature_obj):
    for b in armature_obj.data.bones:
        obj.vertex_groups.new(name=b.name)

    reg_layer = bm.verts.layers.float.get("ik_region")
    arm_dir_L = Vector((0.72, -0.06, -0.69)).normalized()
    arm_dir_R = Vector((-0.72, -0.06, -0.69)).normalized()
    sh_L = Vector((0.228, 0.0, 1.360))
    sh_R = Vector((-0.228, 0.0, 1.360))

    def smooth01(t):
        t = max(0.0, min(1.0, t))
        return t * t * (3.0 - 2.0 * t)

    for v in bm.verts:
        reg = int(round(v[reg_layer])) if reg_layer else 0
        p = v.co
        w: dict[str, float] = {}

        if reg == 1:
            if p.z < 1.46:
                t = smooth01((p.z - 1.41) / 0.05)
                w["Chest"] = 1.0 - t
                w["Neck"] = t
            elif p.z < 1.53:
                t = smooth01((p.z - 1.46) / 0.07)
                w["Neck"] = 1.0 - t
                w["Head"] = t
            else:
                w["Head"] = 1.0
        elif reg == 0:
            if p.z < 0.96:
                w["Hips"] = 1.0
            elif p.z < 1.06:
                t = smooth01((p.z - 0.96) / 0.10)
                w["Hips"] = 1.0 - t
                w["Spine"] = t
            elif p.z < 1.18:
                t = smooth01((p.z - 1.06) / 0.12)
                w["Spine"] = 1.0 - t
                w["Chest"] = t
            else:
                w["Chest"] = 1.0
        elif reg in (2, 3):
            sfx = "L" if reg == 2 else "R"
            sh = sh_L if reg == 2 else sh_R
            adir = arm_dir_L if reg == 2 else arm_dir_R
            d = (p - sh).dot(adir)
            if d < 0.03:
                t = smooth01((d + 0.04) / 0.07)
                w["Chest"] = 1.0 - t
                w[f"UpperArm_{sfx}"] = t
            elif d < 0.23:
                w[f"UpperArm_{sfx}"] = 1.0
            elif d < 0.28:
                t = smooth01((d - 0.23) / 0.05)
                w[f"UpperArm_{sfx}"] = 1.0 - t
                w[f"Forearm_{sfx}"] = t
            elif d < 0.46:
                w[f"Forearm_{sfx}"] = 1.0
            else:
                t = smooth01((d - 0.46) / 0.05)
                w[f"Forearm_{sfx}"] = 1.0 - t
                w[f"Hand_{sfx}"] = t
        elif reg in (4, 5):
            sfx = "L" if reg == 4 else "R"
            w[f"Hand_{sfx}"] = 1.0
        elif reg in (6, 7):
            sfx = "L" if reg == 6 else "R"
            if p.z > 0.91:
                w["Hips"] = 1.0
            elif p.z > 0.84:
                t = smooth01((0.91 - p.z) / 0.07)
                w["Hips"] = 1.0 - t
                w[f"Thigh_{sfx}"] = t
            elif p.z > 0.54:
                w[f"Thigh_{sfx}"] = 1.0
            elif p.z > 0.47:
                t = smooth01((0.54 - p.z) / 0.07)
                w[f"Thigh_{sfx}"] = 1.0 - t
                w[f"Shin_{sfx}"] = t
            elif p.z > 0.13:
                w[f"Shin_{sfx}"] = 1.0
            elif p.z > 0.07:
                t = smooth01((0.13 - p.z) / 0.06)
                w[f"Shin_{sfx}"] = 1.0 - t
                w[f"Foot_{sfx}"] = t
            else:
                w[f"Foot_{sfx}"] = 1.0

        for bname, weight in w.items():
            if weight > 0.001:
                obj.vertex_groups[bname].add([v.index], weight, "REPLACE")

    # Apply level-1 Catmull-Clark Subdivision BEFORE Armature for anime-smooth curves in exported .glb!
    sub = obj.modifiers.new(name="Subsurf", type="SUBSURF")
    sub.levels = 1
    sub.render_levels = 1
    sub.uv_smooth = "PRESERVE_CORNERS"
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier="Subsurf")

    mod = obj.modifiers.new(name="Armature", type="ARMATURE")
    mod.object = armature_obj
    obj.parent = armature_obj


def build_fighter(char_id: str, x_offset: float = 0.0, export_glb: bool = True):
    mat_body = create_material(f"Mat_Body_{char_id}", os.path.join(TEX_DIR, f"{char_id}_body.png"))
    mat_face = create_material(f"Mat_Face_{char_id}", os.path.join(TEX_DIR, f"{char_id}_face.png"))

    arm_obj = create_armature(char_id)
    body_obj, bm = build_fighter_mesh(char_id, mat_body, mat_face)
    assign_smooth_weights(body_obj, bm, arm_obj)
    bm.free()

    hairs = {
        "Hair_SPIKY": build_hair_spiky,
        "Hair_SLICK": build_hair_slick,
        "Hair_PONYTAIL": build_hair_ponytail,
    }
    default_hair = "Hair_SPIKY" if char_id in ("kaze", "vex") else "Hair_SLICK"
    created_objs = [arm_obj, body_obj]
    preview_vis: list[tuple[object, bool]] = []

    for hname, hfn in hairs.items():
        hobj = create_accessory_obj(hname, hfn, mat_body, arm_obj)
        created_objs.append(hobj)
        preview_vis.append((hobj, hname == default_hair))

    accs = [
        ("Acc_Headband", build_acc_headband, char_id == "kaze"),
        ("Acc_Glasses", build_acc_glasses, char_id == "marcus"),
        ("Acc_Beard", build_acc_beard, False),
        ("Acc_OniMask", build_acc_onimask, char_id == "vex"),
    ]
    for aname, afn, vis in accs:
        aobj = create_accessory_obj(aname, afn, mat_body, arm_obj)
        created_objs.append(aobj)
        preview_vis.append((aobj, vis))

    if export_glb:
        bpy.ops.object.select_all(action="DESELECT")
        for o in created_objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = arm_obj
        out_path = os.path.join(OUT_MODELS, f"{char_id}.glb")
        bpy.ops.export_scene.gltf(
            filepath=out_path,
            export_format="GLB",
            use_selection=True,
            use_visible=False,
            use_renderable=False,
            export_yup=True,
            export_skins=True,
            export_texcoords=True,
            export_normals=True,
            export_materials="EXPORT",
            export_animations=False,
        )
        print(f"Exported {out_path} ({os.path.getsize(out_path) // 1024} KB)")

    for o, vis in preview_vis:
        o.hide_viewport = not vis
        o.hide_render = not vis

    arm_obj.location.x = x_offset
    return created_objs


def render_preview():
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.use_denoising = False
    scene.cycles.samples = 12
    scene.render.resolution_x = 1200
    scene.render.resolution_y = 640
    scene.render.filepath = PREVIEW_PNG

    world = bpy.data.worlds.new("PreviewWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.04, 0.045, 0.06, 1.0)
        bg.inputs[1].default_value = 1.0

    sun_data = bpy.data.lights.new("Sun", type="SUN")
    sun_data.energy = 3.2
    sun = bpy.data.objects.new("Sun", sun_data)
    sun.rotation_euler = (math.radians(55), math.radians(-18), math.radians(22))
    bpy.context.collection.objects.link(sun)

    fill_data = bpy.data.lights.new("Fill", type="AREA")
    fill_data.energy = 80.0
    fill_data.size = 4.0
    fill = bpy.data.objects.new("Fill", fill_data)
    fill.location = (0, -3.5, 1.5)
    fill.rotation_euler = (math.radians(82), 0, 0)
    bpy.context.collection.objects.link(fill)

    cam_data = bpy.data.cameras.new("Cam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = 4.45
    cam = bpy.data.objects.new("Cam", cam_data)
    cam.location = (0, -4.5, 1.00)
    cam.rotation_euler = (math.radians(90), 0, 0)
    bpy.context.collection.objects.link(cam)
    scene.camera = cam

    os.makedirs(os.path.dirname(PREVIEW_PNG), exist_ok=True)
    bpy.ops.render.render(write_still=True)
    print("Saved preview:", PREVIEW_PNG)


def main():
    os.makedirs(OUT_MODELS, exist_ok=True)
    # Export each fighter from an isolated scene so node names NEVER acquire .001 / .002 suffixes
    for cid in ("kaze", "vex", "marcus"):
        clear_scene()
        build_fighter(cid, x_offset=0.0, export_glb=True)

    # Now build all 3 side-by-side solely for the preview render
    clear_scene()
    build_fighter("kaze", x_offset=-1.25, export_glb=False)
    build_fighter("vex", x_offset=0.0, export_glb=False)
    build_fighter("marcus", x_offset=1.25, export_glb=False)
    render_preview()


if __name__ == "__main__":
    main()
