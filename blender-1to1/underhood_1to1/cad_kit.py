"""
Studio 1:1 Metric BMesh CAD Kit for Toyota Avensis T25 (ADT251) 2AD-FHV 2.2 D-CAT Under-Hood Engine Bay.
Uses exact 1:100mm simulator coordinates via S(sx, sy, sz) -> Blender Z-up meters (sx*0.1, -sz*0.1, sy*0.1),
which glTF export (export_yup=True) maps to (sx*0.1, sy*0.1, sz*0.1) -> Three.js *10 = exact (sx, sy, sz)!
"""
import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector, Matrix, Quaternion, Euler

PARENT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

import avensis_cad_lib as base_cad
from avensis_cad_lib import (
    S,
    ensure_collection,
    clear_collection_objects,
    catmull_rom_chain,
    parallel_transport_frames,
    sweep_profile_along_path,
    profile_rounded_box,
    profile_circle,
    add_oriented_cylinder,
    add_hollow_tube_segment,
    add_corrugated_bellows,
    add_beveled_box,
    add_toothed_gear,
)

# Extended Studio Automotive PBR Material Library (100% glTF 2.0 Metallic-Roughness)
STUDIO_MAT_SPECS = {
    "MAT_Cast_Aluminum": ((0.70, 0.73, 0.76, 1.0), 0.86, 0.36),
    "MAT_Cast_Aluminum_Bright": ((0.80, 0.83, 0.86, 1.0), 0.90, 0.26),
    "MAT_Cast_Aluminum_Dark": ((0.46, 0.49, 0.52, 1.0), 0.82, 0.44),
    "MAT_Machined_Steel": ((0.84, 0.87, 0.90, 1.0), 0.96, 0.18),
    "MAT_Zinc_Silver": ((0.76, 0.79, 0.82, 1.0), 0.91, 0.24),
    "MAT_Zinc_Gold": ((0.82, 0.65, 0.24, 1.0), 0.89, 0.27),
    "MAT_Zinc_Olive": ((0.42, 0.45, 0.34, 1.0), 0.84, 0.32),
    "MAT_Cast_Iron_Dark": ((0.18, 0.165, 0.155, 1.0), 0.74, 0.64),
    "MAT_Cast_Iron_Exhaust": ((0.27, 0.21, 0.17, 1.0), 0.72, 0.62),
    "MAT_Heat_Stainless": ((0.64, 0.56, 0.46, 1.0), 0.88, 0.30),
    "MAT_Stainless_Bellows": ((0.74, 0.72, 0.68, 1.0), 0.92, 0.25),
    "MAT_Heat_Shield_Alu": ((0.78, 0.80, 0.82, 1.0), 0.90, 0.28),
    "MAT_PA66_Black": ((0.065, 0.070, 0.078, 1.0), 0.05, 0.52),
    "MAT_PA66_Cover_Grey": ((0.13, 0.14, 0.155, 1.0), 0.08, 0.48),
    "MAT_EPDM_Rubber": ((0.045, 0.048, 0.052, 1.0), 0.02, 0.86),
    "MAT_Braided_Mesh": ((0.11, 0.115, 0.125, 1.0), 0.16, 0.72),
    "MAT_Thermo_Wrap_White": ((0.82, 0.80, 0.76, 1.0), 0.02, 0.84),
    "MAT_Connector_Grey": ((0.36, 0.39, 0.42, 1.0), 0.04, 0.54),
    "MAT_Connector_Brown": ((0.38, 0.22, 0.14, 1.0), 0.04, 0.52),
    "MAT_Copper": ((0.80, 0.42, 0.21, 1.0), 0.95, 0.24),
    "MAT_Brass": ((0.82, 0.66, 0.24, 1.0), 0.92, 0.24),
    "MAT_Cap_Yellow": ((0.94, 0.78, 0.09, 1.0), 0.04, 0.38),
    "MAT_Cap_Blue": ((0.11, 0.42, 0.85, 1.0), 0.04, 0.36),
    "MAT_Cap_Red": ((0.78, 0.12, 0.12, 1.0), 0.04, 0.36),
    "MAT_Label_White": ((0.90, 0.91, 0.92, 1.0), 0.02, 0.46),
    "MAT_Body_Paint": ((0.106, 0.231, 0.435, 1.0), 0.82, 0.18),
    "MAT_Firewall_Felt": ((0.06, 0.062, 0.068, 1.0), 0.0, 0.95),
    "MAT_Coolant_Translucent": ((0.86, 0.84, 0.80, 0.46), 0.0, 0.32),
    "MAT_SLLC_Pink_Fluid": ((0.88, 0.18, 0.38, 0.62), 0.0, 0.18),
    "MAT_Brake_DOT4_Tank": ((0.88, 0.86, 0.78, 0.48), 0.0, 0.30),
    "MAT_Washer_Translucent": ((0.76, 0.84, 0.92, 0.45), 0.0, 0.30),
    "MAT_PAS_Amber": ((0.12, 0.125, 0.135, 1.0), 0.04, 0.50),
    "MAT_Wire_Red": ((0.76, 0.14, 0.14, 1.0), 0.05, 0.55),
    "MAT_Battery_Label": ((0.16, 0.38, 0.72, 1.0), 0.05, 0.42),
}


def get_studio_mat(name: str) -> bpy.types.Material:
    mat = bpy.data.materials.get(name)
    if mat is not None:
        return mat
    rgba, metallic, roughness = STUDIO_MAT_SPECS.get(name, ((0.55, 0.58, 0.62, 1.0), 0.7, 0.35))
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (rgba[0], rgba[1], rgba[2], 1.0)
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
        if len(rgba) == 4 and rgba[3] < 0.99:
            bsdf.inputs["Alpha"].default_value = rgba[3]
            if hasattr(mat, "blend_method"):
                mat.blend_method = "BLEND"
    mat.diffuse_color = rgba
    return mat


def make_part_mesh(
    part_id: str,
    role: str,
    bm: bmesh.types.BMesh,
    col: bpy.types.Collection,
    mat_name: str,
    smooth_angle_deg: float = 36.0,
) -> bpy.types.Object:
    """Create a named Blender mesh object using the strict PART__<partId>__<role> convention."""
    name = f"PART__{part_id}__{role}"
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    angle_rad = math.radians(smooth_angle_deg)
    for poly in mesh.polygons:
        poly.use_smooth = True
    if hasattr(mesh, "set_sharp_from_angle"):
        mesh.set_sharp_from_angle(angle=angle_rad)

    mesh.materials.append(get_studio_mat(mat_name))
    obj = bpy.data.objects.new(name, mesh)
    col.objects.link(obj)
    return obj


def sim_dir(dx: float, dy: float, dz: float) -> Vector:
    """Convert a simulator-space direction vector (dx, dy_up, dz_front) to Blender Z-up vector."""
    v = Vector((dx, -dz, dy))
    return v.normalized() if v.length > 1e-8 else Vector((0, 0, 1))


def add_sim_box(
    bm: bmesh.types.BMesh,
    center_sim: tuple[float, float, float],
    size_sim: tuple[float, float, float],
    rot_blender_euler: tuple[float, float, float] = (0.0, 0.0, 0.0),
    bevel_sim: float = 0.05,
):
    """Add a beveled box using 1:100mm simulator coordinates & sizes (sx, sy_height, sz_depth)."""
    sx, sy, sz = size_sim
    # Blender size=(X, Y_depth, Z_height)
    add_beveled_box(bm, S(*center_sim), (sx * 0.1, sz * 0.1, sy * 0.1), rot_blender_euler, bevel_sim * 0.1)


def add_sim_cyl(
    bm: bmesh.types.BMesh,
    p0_sim: tuple[float, float, float],
    p1_sim: tuple[float, float, float],
    r0_sim: float,
    r1_sim: float = None,
    segs: int = 24,
    cap: bool = True,
):
    add_oriented_cylinder(
        bm, S(*p0_sim), S(*p1_sim), r0_sim * 0.1, (r0_sim if r1_sim is None else r1_sim) * 0.1, segs=segs, cap=cap
    )


def add_sim_hollow(
    bm: bmesh.types.BMesh,
    p0_sim: tuple[float, float, float],
    p1_sim: tuple[float, float, float],
    r_out_sim: float,
    r_in_sim: float,
    segs: int = 24,
):
    add_hollow_tube_segment(bm, S(*p0_sim), S(*p1_sim), r_out_sim * 0.1, r_in_sim * 0.1, segs=segs)


def add_sim_flange_bolt(
    bm: bmesh.types.BMesh,
    pos_sim: tuple[float, float, float],
    normal_sim: tuple[float, float, float] = (0, 1, 0),
    head_r_mm: float = 6.0,
    head_h_mm: float = 6.5,
    flange_r_mm: float = 8.5,
):
    n = sim_dir(*normal_sim)
    p = S(*pos_sim)
    hr = head_r_mm * 0.001
    hh = head_h_mm * 0.001
    fr = flange_r_mm * 0.001
    add_oriented_cylinder(bm, p, p + n * (hh * 0.30), fr, fr, segs=16, cap=True)
    add_oriented_cylinder(bm, p + n * (hh * 0.30), p + n * hh, hr, hr * 0.95, segs=6, cap=True)


def add_sim_hex_nut(
    bm: bmesh.types.BMesh,
    pos_sim: tuple[float, float, float],
    axis_sim: tuple[float, float, float],
    across_flats_mm: float = 17.0,
    length_mm: float = 14.0,
):
    n = sim_dir(*axis_sim)
    p = S(*pos_sim)
    r = (across_flats_mm * 0.5 / math.cos(math.pi / 6.0)) * 0.001
    hl = length_mm * 0.0005
    add_oriented_cylinder(bm, p - n * hl, p + n * hl, r, r, segs=6, cap=True)


def add_sim_banjo(
    bm_steel: bmesh.types.BMesh,
    bm_bolt: bmesh.types.BMesh,
    pos_sim: tuple[float, float, float],
    axis_sim: tuple[float, float, float] = (0, 1, 0),
    outer_r_mm: float = 9.0,
    thick_mm: float = 10.0,
    bolt_af_mm: float = 12.0,
):
    n = sim_dir(*axis_sim)
    p = S(*pos_sim)
    r_o = outer_r_mm * 0.001
    ht = thick_mm * 0.0005
    add_oriented_cylinder(bm_steel, p - n * ht, p + n * ht, r_o, r_o, segs=18, cap=True)
    bolt_r = (bolt_af_mm * 0.5 / math.cos(math.pi / 6.0)) * 0.001
    add_oriented_cylinder(bm_bolt, p + n * ht, p + n * (ht + 0.007), bolt_r, bolt_r * 0.95, segs=6, cap=True)
    add_oriented_cylinder(bm_bolt, p - n * (ht + 0.002), p + n * (ht + 0.001), r_o * 0.85, r_o * 0.85, segs=16, cap=True)


def add_sim_tube_path(
    bm: bmesh.types.BMesh,
    pts_sim: list[tuple[float, float, float]],
    radius_mm: float,
    segs: int = 16,
    samples_per_seg: int = 8,
    cap_ends: bool = True,
) -> list[Vector]:
    vec_pts = [S(*p) for p in pts_sim]
    chain = catmull_rom_chain(vec_pts, samples_per_seg=samples_per_seg)
    sweep_profile_along_path(bm, chain, profile_circle(radius_mm * 0.001, segs), cap_ends=cap_ends)
    return chain


def add_sim_corrugated_path(
    bm: bmesh.types.BMesh,
    pts_sim: list[tuple[float, float, float]],
    base_r_mm: float,
    rib_amp_mm: float = 2.6,
    ribs_total: int = 10,
    segs: int = 20,
    u_start: float = 0.08,
    u_end: float = 0.92,
) -> list[Vector]:
    """Sweep a smooth tube with realistic sinusoidal hydroformed corrugation ribs between [u_start, u_end]."""
    vec_pts = [S(*p) for p in pts_sim]
    steps = max(48, ribs_total * 6)
    raw = catmull_rom_chain(vec_pts, samples_per_seg=max(6, steps // max(1, len(pts_sim) - 1)))
    frames = parallel_transport_frames(raw)
    base_r = base_r_mm * 0.001
    amp = rib_amp_mm * 0.001
    total = max(1, len(raw) - 1)

    rings = []
    for i, (pt, (t, n_vec, b_vec)) in enumerate(zip(raw, frames)):
        u = i / total
        r = base_r
        if u_start < u < u_end:
            un = (u - u_start) / (u_end - u_start)
            r = base_r + amp * (0.5 + 0.5 * math.sin(un * ribs_total * math.pi * 2.0))
        ring = []
        for k in range(segs):
            a = 2.0 * math.pi * k / segs
            pos = pt + (b_vec * math.cos(a) + n_vec * math.sin(a)) * r
            ring.append(bm.verts.new(pos))
        rings.append(ring)

    for r_idx in range(len(rings) - 1):
        r0, r1 = rings[r_idx], rings[r_idx + 1]
        for k in range(segs):
            kn = (k + 1) % segs
            bm.faces.new((r0[k], r0[kn], r1[kn], r1[k]))
    if len(rings) >= 2:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    return raw


def add_spring_clamp_on_chain(
    bm_clamp: bmesh.types.BMesh,
    chain: list[Vector],
    u: float,
    pipe_r_mm: float,
    band_w_mm: float = 8.0,
):
    """OEM Toyota constant-tension spring hose clamp with twin pinch ears."""
    idx = max(1, min(len(chain) - 2, int(u * (len(chain) - 1))))
    pt = chain[idx]
    tan = (chain[idx + 1] - chain[idx - 1]).normalized()
    r = (pipe_r_mm + 1.4) * 0.001
    hw = band_w_mm * 0.0005
    add_hollow_tube_segment(bm_clamp, pt - tan * hw, pt + tan * hw, r + 0.0014, r - 0.0005, segs=18)
    # Twin pinch ears sticking up/outward
    ref = Vector((0, 0, 1)) if abs(tan.z) < 0.85 else Vector((1, 0, 0))
    ear_dir = ref.cross(tan).normalized()
    side_dir = tan.cross(ear_dir).normalized()
    for s in (-1.0, 1.0):
        ep0 = pt + ear_dir * r + side_dir * (s * 0.003)
        ep1 = ep0 + ear_dir * 0.009
        add_oriented_cylinder(bm_clamp, ep0, ep1, 0.0018, 0.0018, segs=8)


def add_p_clamp_pair(
    bm_steel: bmesh.types.BMesh,
    bm_rubber: bmesh.types.BMesh,
    bm_bolt: bmesh.types.BMesh,
    center_sim: tuple[float, float, float],
    pipe_dx_sim: float = 0.09,
    rot_z_deg: float = 0.0,
):
    """Exact Toyota 23769 dual-pipe rubber-cushioned zinc-steel bridge P-clamp with central M6 flange bolt!"""
    cx, cy, cz = center_sim
    rad = math.radians(rot_z_deg)
    # Metal top & bottom stamped saddle plates
    add_beveled_box(bm_steel, S(cx, cy + 0.032, cz), (0.028, 0.012, 0.004), (0, 0, rad), 0.0012)
    add_beveled_box(bm_steel, S(cx, cy - 0.038, cz), (0.028, 0.012, 0.004), (0, 0, rad), 0.0012)
    # Rubber cushion inserts cradling both 6mm steel lines
    for s in (-1.0, 1.0):
        ox = math.cos(rad) * s * pipe_dx_sim
        oz = math.sin(rad) * s * pipe_dx_sim
        add_beveled_box(bm_rubber, S(cx + ox, cy, cz + oz), (0.010, 0.012, 0.010), (0, 0, rad), 0.002)
    # Central M6 zinc flange bolt + standoff boss down to valve cover
    add_sim_cyl(bm_steel, (cx, cy - 0.14, cz), (cx, cy - 0.04, cz), 0.055, 0.065, segs=12)
    add_sim_flange_bolt(bm_bolt, (cx, cy + 0.05, cz), (0, 1, 0), head_r_mm=5.0, head_h_mm=5.5, flange_r_mm=7.5)


def add_two_bolt_oval_flange(
    bm: bmesh.types.BMesh,
    center_sim: tuple[float, float, float],
    normal_sim: tuple[float, float, float],
    long_axis_sim: tuple[float, float, float],
    span_mm: float = 54.0,
    width_mm: float = 34.0,
    thick_mm: float = 9.0,
    bore_r_mm: float = 13.0,
):
    """Machined 2-bolt diamond/oval automotive flange (EGR pipe, 5th injector, turbo drain)."""
    n = sim_dir(*normal_sim)
    la = sim_dir(*long_axis_sim)
    wa = n.cross(la).normalized()
    la = wa.cross(n).normalized()
    c = S(*center_sim)
    ht = thick_mm * 0.0005
    # Central boss ring around bore
    add_hollow_tube_segment(bm, c - n * ht, c + n * ht, width_mm * 0.0005, bore_r_mm * 0.001, segs=22)
    # Twin bolt ears
    ear_off = (span_mm * 0.5 - 8.0) * 0.001
    for s in (-1.0, 1.0):
        ec = c + la * (s * ear_off)
        add_hollow_tube_segment(bm, ec - n * ht, ec + n * ht, 0.0095, 0.0042, segs=14)
        # Bridge web
        mid = c + la * (s * ear_off * 0.55)
        add_oriented_cylinder(bm, mid - n * ht, mid + n * ht, width_mm * 0.00036, width_mm * 0.00036, segs=12)


def add_electrical_plug(
    bm_body: bmesh.types.BMesh,
    bm_wire: bmesh.types.BMesh,
    pos_sim: tuple[float, float, float],
    size_mm: tuple[float, float, float] = (22.0, 16.0, 26.0),
    rot_blender_euler: tuple[float, float, float] = (0.0, 0.0, 0.0),
    wire_end_sim: tuple[float, float, float] = None,
):
    """Waterproof Sumitomo/Denso electrical connector with optional corrugated/twisted wire lead."""
    sx, sy, sz = size_mm
    add_beveled_box(bm_body, S(*pos_sim), (sx * 0.001, sz * 0.001, sy * 0.001), rot_blender_euler, 0.0022)
    if wire_end_sim is not None:
        mid = (
            (pos_sim[0] + wire_end_sim[0]) * 0.5,
            max(pos_sim[1], wire_end_sim[1]) + 0.06,
            (pos_sim[2] + wire_end_sim[2]) * 0.5,
        )
        add_sim_tube_path(bm_wire, [pos_sim, mid, wire_end_sim], radius_mm=2.6, segs=8, samples_per_seg=5)


def export_collection_to_glb(col_name: str, out_path: str) -> dict:
    """Export only objects in `col_name` to a clean, offline-ready glTF 2.0 .glb file."""
    col = bpy.data.collections.get(col_name)
    if col is None:
        raise RuntimeError(f"Collection not found: {col_name}")

    bpy.ops.object.select_all(action="DESELECT")
    objs = [o for o in col.objects if o.type == "MESH"]
    for o in objs:
        o.select_set(True)
    if objs:
        bpy.context.view_layer.objects.active = objs[0]

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_normals=True,
        export_materials="EXPORT",
        export_texcoords=False,
        export_cameras=False,
        export_lights=False,
    )
    size_kb = os.path.getsize(out_path) / 1024.0
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objs)
    return {
        "file": os.path.basename(out_path),
        "objects": len(objs),
        "tris": tris,
        "size_kb": round(size_kb, 1),
    }
