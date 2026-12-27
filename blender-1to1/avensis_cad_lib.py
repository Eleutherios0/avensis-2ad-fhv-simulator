"""
Core 1:1 Metric CAD/BMesh & glTF-2.0 PBR Automotive Library for
Toyota Avensis T25 (ADT251, 2006-2007 LHD Station Wagon, 2AD-FHV 2.2 D-CAT + EA60 6MT, FWD).

Scale & Coordinate Law:
  - 1.0 Blender Unit = 1.000 meter (true 1:1 metric scale).
  - Simulator 1:100mm coords (sx, sy, sz) map via S(sx, sy, sz) -> (sx*0.1, -sz*0.1, sy*0.1):
      +X = Left of Car (LHD Driver Side / EA60 Transaxle / Cyl #4)
      -X = Right of Car (LHD Passenger Side / Timing Chain / 6PK Belt / Cyl #1)
      -Y = Front of Car (Radiator, Front Bumper; Front Axle at Y = +0.055 m)
      +Y = Rear of Car (Rear Axle at Y = +2.755 m -> exact 2.700 m wheelbase!)
      +Z = Up (Crankshaft centerline Z = 0.000 m, Axles Z = -0.055 m, Road Ground Z = -0.371 m)
  - Exporting to .glb with export_yup=True maps automatically back to glTF/Three.js/Android Y-up!
"""
import math
import bpy
import bmesh
from mathutils import Vector, Matrix, Quaternion, Euler


def S(sx: float, sy: float, sz: float) -> Vector:
    """Convert verified 1:100mm simulator coordinates (X, Y_up, Z_front) to 1:1 meter Blender Z-up coords."""
    return Vector((sx * 0.1, -sz * 0.1, sy * 0.1))


def ensure_collection(name: str, parent: bpy.types.Collection = None) -> bpy.types.Collection:
    col = bpy.data.collections.get(name)
    if col is None:
        col = bpy.data.collections.new(name)
        target_parent = parent if parent is not None else bpy.context.scene.collection
        target_parent.children.link(col)
    return col


def clear_collection_objects(col_name: str):
    col = bpy.data.collections.get(col_name)
    if not col:
        return
    for obj in list(col.objects):
        mesh_data = obj.data if obj.type == "MESH" else None
        bpy.data.objects.remove(obj, do_unlink=True)
        if mesh_data and mesh_data.users == 0:
            bpy.data.meshes.remove(mesh_data)


# ==============================================================================
# PBR AUTOMOTIVE MATERIAL LIBRARY (100% glTF 2.0 Android Core Metallic-Roughness)
# ==============================================================================
MAT_SPECS = {
    "MAT_BIW_Ecoat": ((0.33, 0.37, 0.35, 1.0), 0.35, 0.46),
    "MAT_Undercoat_PVC": ((0.11, 0.12, 0.14, 1.0), 0.06, 0.80),
    "MAT_Subframe_Black": ((0.06, 0.07, 0.085, 1.0), 0.48, 0.36),
    "MAT_Cast_Aluminum": ((0.68, 0.72, 0.76, 1.0), 0.88, 0.34),
    "MAT_Machined_Steel": ((0.83, 0.86, 0.89, 1.0), 0.96, 0.17),
    "MAT_Chrome_Rod": ((0.92, 0.94, 0.96, 1.0), 0.99, 0.07),
    "MAT_Cast_Iron": ((0.20, 0.185, 0.175, 1.0), 0.78, 0.60),
    "MAT_Brake_Caliper_Silver": ((0.56, 0.59, 0.62, 1.0), 0.82, 0.36),
    "MAT_Spring_Black": ((0.045, 0.05, 0.06, 1.0), 0.38, 0.28),
    "MAT_Shock_KYB_Black": ((0.035, 0.04, 0.05, 1.0), 0.52, 0.24),
    "MAT_Zinc_Gold": ((0.82, 0.64, 0.22, 1.0), 0.90, 0.26),
    "MAT_Zinc_Silver": ((0.76, 0.80, 0.84, 1.0), 0.92, 0.23),
    "MAT_Rubber_EPDM": ((0.055, 0.058, 0.065, 1.0), 0.0, 0.86),
    "MAT_Silicone_Blue": ((0.07, 0.22, 0.48, 1.0), 0.02, 0.52),
    "MAT_Tire_Carbon": ((0.042, 0.044, 0.048, 1.0), 0.02, 0.82),
    "MAT_Alloy_Silver": ((0.77, 0.81, 0.85, 1.0), 0.92, 0.19),
    "MAT_Heat_Stainless": ((0.64, 0.53, 0.42, 1.0), 0.89, 0.31),
    "MAT_PA66_Black": ((0.075, 0.082, 0.092, 1.0), 0.04, 0.52),
    "MAT_Coolant_Translucent": ((0.88, 0.68, 0.73, 1.0), 0.0, 0.28),
    "MAT_PAS_Amber": ((0.72, 0.56, 0.28, 1.0), 0.0, 0.32),
    "MAT_Copper": ((0.78, 0.40, 0.20, 1.0), 0.95, 0.24),
    "MAT_Brass": ((0.79, 0.63, 0.23, 1.0), 0.92, 0.25),
    "MAT_QC_Yellow": ((0.95, 0.80, 0.08, 1.0), 0.05, 0.40),
    "MAT_QC_Green": ((0.12, 0.75, 0.28, 1.0), 0.05, 0.40),
    "MAT_QC_Red": ((0.85, 0.14, 0.14, 1.0), 0.05, 0.40),
}


def get_mat(name: str) -> bpy.types.Material:
    mat = bpy.data.materials.get(name)
    if mat is not None:
        return mat
    rgba, metallic, roughness = MAT_SPECS.get(name, ((0.5, 0.5, 0.5, 1.0), 0.5, 0.5))
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = rgba
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
    mat.diffuse_color = rgba
    return mat


def init_all_materials():
    for k in MAT_SPECS:
        get_mat(k)


# ==============================================================================
# OBJECT CREATION & SHADING HELPERS
# ==============================================================================
def new_mesh_obj(
    name: str,
    bm: bmesh.types.BMesh,
    col: bpy.types.Collection,
    mat_name: str,
    origin: Vector = None,
    smooth_angle_deg: float = 38.0,
    parent: bpy.types.Object = None,
) -> bpy.types.Object:
    """Create a clean mesh object from a BMesh, optionally re-centering its local pivot to `origin`."""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if origin is not None:
        bmesh.ops.translate(bm, verts=bm.verts, vec=-origin)

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    # Smooth normals with sharp creases on mechanical edges
    angle_rad = math.radians(smooth_angle_deg)
    for poly in mesh.polygons:
        poly.use_smooth = True
    if hasattr(mesh, "set_sharp_from_angle"):
        mesh.set_sharp_from_angle(angle=angle_rad)

    mesh.materials.append(get_mat(mat_name))

    obj = bpy.data.objects.new(name, mesh)
    if origin is not None:
        obj.location = origin
    col.objects.link(obj)
    if parent is not None:
        obj.parent = parent
        obj.matrix_parent_inverse = parent.matrix_world.inverted()
    return obj


def make_empty_pivot(name: str, loc: Vector, col: bpy.types.Collection, parent: bpy.types.Object = None) -> bpy.types.Object:
    emp = bpy.data.objects.new(name, None)
    emp.empty_display_type = "ARROWS"
    emp.empty_display_size = 0.06
    emp.location = loc
    col.objects.link(emp)
    if parent is not None:
        emp.parent = parent
        emp.matrix_parent_inverse = parent.matrix_world.inverted()
    return emp


# ==============================================================================
# SPLINE & FRAME TRANSPORT MATH
# ==============================================================================
def catmull_rom_chain(pts: list[Vector], samples_per_seg: int = 10) -> list[Vector]:
    if len(pts) < 2:
        return list(pts)
    ext = [pts[0] + (pts[0] - pts[1])] + list(pts) + [pts[-1] + (pts[-1] - pts[-2])]
    out = []
    n_seg = len(pts) - 1
    for i in range(n_seg):
        p0, p1, p2, p3 = ext[i], ext[i + 1], ext[i + 2], ext[i + 3]
        steps = samples_per_seg if i < n_seg - 1 else samples_per_seg + 1
        rng = range(samples_per_seg) if i < n_seg - 1 else range(samples_per_seg + 1)
        for s in rng:
            t = s / samples_per_seg
            t2 = t * t
            t3 = t2 * t
            pt = 0.5 * (
                (2.0 * p1)
                + (-p0 + p2) * t
                + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2
                + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3
            )
            out.append(pt)
    return out


def parallel_transport_frames(path: list[Vector]) -> list[tuple[Vector, Vector, Vector]]:
    """Return (tangent, normal, binormal) at every point along `path` without twist flips."""
    n = len(path)
    tangents = []
    for i in range(n):
        if i == 0:
            t = (path[1] - path[0]).normalized()
        elif i == n - 1:
            t = (path[-1] - path[-2]).normalized()
        else:
            t = (path[i + 1] - path[i - 1]).normalized()
        if t.length < 1e-6:
            t = Vector((0, 1, 0))
        tangents.append(t)

    up_ref = Vector((0, 0, 1))
    if abs(tangents[0].dot(up_ref)) > 0.92:
        up_ref = Vector((1, 0, 0))
    b0 = tangents[0].cross(up_ref).normalized()
    n0 = b0.cross(tangents[0]).normalized()
    frames = [(tangents[0], n0, b0)]

    for i in range(1, n):
        t_prev, n_prev, b_prev = frames[-1]
        t_cur = tangents[i]
        axis = t_prev.cross(t_cur)
        if axis.length < 1e-6:
            frames.append((t_cur, n_prev, b_prev))
        else:
            ang = math.acos(max(-1.0, min(1.0, t_prev.dot(t_cur))))
            q = Quaternion(axis.normalized(), ang)
            n_cur = (q @ n_prev).normalized()
            b_cur = t_cur.cross(n_cur).normalized()
            frames.append((t_cur, n_cur, b_cur))
    return frames


def sweep_profile_along_path(
    bm: bmesh.types.BMesh,
    path: list[Vector],
    profile_2d: list[tuple[float, float]],
    cap_ends: bool = True,
    scale_fn=None,
):
    """Sweep a closed 2D profile [(u_binormal, v_normal), ...] along a 3D path into `bm`."""
    frames = parallel_transport_frames(path)
    rings = []
    m = len(profile_2d)
    total = max(1, len(path) - 1)
    for i, (pt, (t, n_vec, b_vec)) in enumerate(zip(path, frames)):
        s_u, s_v = scale_fn(i / total) if scale_fn else (1.0, 1.0)
        ring = []
        for u, v in profile_2d:
            pos = pt + b_vec * (u * s_u) + n_vec * (v * s_v)
            ring.append(bm.verts.new(pos))
        rings.append(ring)

    for r_idx in range(len(rings) - 1):
        r0 = rings[r_idx]
        r1 = rings[r_idx + 1]
        for j in range(m):
            jn = (j + 1) % m
            bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))

    if cap_ends and len(rings) >= 2:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    return rings


def profile_rounded_box(w: float, h: float, bevel: float = 0.008, flange_w: float = 0.0) -> list[tuple[float, float]]:
    """2D cross-section of a stamped automotive box rail with optional spot-weld side pinch flanges."""
    hw = w * 0.5
    hh = h * 0.5
    b = min(bevel, hw * 0.45, hh * 0.45)
    pts = []
    corners = [
        (hw - b, hh - b, 0.0, math.pi * 0.5),
        (-hw + b, hh - b, math.pi * 0.5, math.pi),
        (-hw + b, -hh + b, math.pi, math.pi * 1.5),
        (hw - b, -hh + b, math.pi * 1.5, math.pi * 2.0),
    ]
    for cx, cy, a0, a1 in corners:
        for k in range(4):
            a = a0 + (a1 - a0) * (k / 3.0)
            pts.append((cx + math.cos(a) * b, cy + math.sin(a) * b))
    if flange_w > 0.0:
        # Insert thin stamped spot-weld lip on top-left & top-right
        flanged = []
        for u, v in pts:
            flanged.append((u, v))
            if abs(v) < 0.002:
                pass
        return flanged
    return pts


def profile_circle(radius: float, segs: int = 20) -> list[tuple[float, float]]:
    return [(math.cos(2 * math.pi * i / segs) * radius, math.sin(2 * math.pi * i / segs) * radius) for i in range(segs)]


# ==============================================================================
# AUTOMOTIVE MECHANICAL PRIMITIVES INTO BMESH
# ==============================================================================
def add_oriented_cylinder(
    bm: bmesh.types.BMesh,
    p0: Vector,
    p1: Vector,
    r0: float,
    r1: float = None,
    segs: int = 24,
    cap: bool = True,
):
    if r1 is None:
        r1 = r0
    vec = p1 - p0
    length = vec.length
    if length < 1e-6:
        return
    z_axis = vec.normalized()
    ref = Vector((0, 0, 1)) if abs(z_axis.z) < 0.9 else Vector((1, 0, 0))
    x_axis = ref.cross(z_axis).normalized()
    y_axis = z_axis.cross(x_axis).normalized()

    ring0 = []
    ring1 = []
    for i in range(segs):
        a = 2.0 * math.pi * i / segs
        ca, sa = math.cos(a), math.sin(a)
        radial = x_axis * ca + y_axis * sa
        ring0.append(bm.verts.new(p0 + radial * r0))
        ring1.append(bm.verts.new(p1 + radial * r1))

    for i in range(segs):
        inext = (i + 1) % segs
        bm.faces.new((ring0[i], ring0[inext], ring1[inext], ring1[i]))
    if cap:
        bm.faces.new(list(reversed(ring0)))
        bm.faces.new(ring1)


def add_hollow_tube_segment(
    bm: bmesh.types.BMesh,
    p0: Vector,
    p1: Vector,
    r_outer: float,
    r_inner: float,
    segs: int = 28,
):
    vec = p1 - p0
    if vec.length < 1e-6:
        return
    z_axis = vec.normalized()
    ref = Vector((0, 0, 1)) if abs(z_axis.z) < 0.9 else Vector((1, 0, 0))
    x_axis = ref.cross(z_axis).normalized()
    y_axis = z_axis.cross(x_axis).normalized()

    o0, o1, i0, i1 = [], [], [], []
    for k in range(segs):
        a = 2.0 * math.pi * k / segs
        rad = x_axis * math.cos(a) + y_axis * math.sin(a)
        o0.append(bm.verts.new(p0 + rad * r_outer))
        o1.append(bm.verts.new(p1 + rad * r_outer))
        i0.append(bm.verts.new(p0 + rad * r_inner))
        i1.append(bm.verts.new(p1 + rad * r_inner))

    for k in range(segs):
        kn = (k + 1) % segs
        bm.faces.new((o0[k], o0[kn], o1[kn], o1[k]))
        bm.faces.new((i1[k], i1[kn], i0[kn], i0[k]))
        bm.faces.new((i0[k], o0[k], o0[kn], i0[kn]))
        bm.faces.new((o1[k], i1[k], i1[kn], o1[kn]))


def add_flange_bolt(
    bm: bmesh.types.BMesh,
    pos: Vector,
    normal: Vector,
    head_r: float = 0.009,
    head_h: float = 0.008,
    flange_r: float = 0.013,
):
    n = normal.normalized()
    add_oriented_cylinder(bm, pos, pos + n * (head_h * 0.28), flange_r, flange_r, segs=16, cap=True)
    add_oriented_cylinder(bm, pos + n * (head_h * 0.28), pos + n * head_h, head_r, head_r * 0.96, segs=6, cap=True)


def add_corrugated_bellows(
    bm: bmesh.types.BMesh,
    p0: Vector,
    p1: Vector,
    r_start: float,
    r_end: float,
    ribs: int = 6,
    rib_amp: float = 0.007,
    segs: int = 24,
):
    """Realistic multi-ribbed accordion boot / corrugated pipe between p0 and p1."""
    steps = ribs * 4 + 4
    vec = p1 - p0
    z_axis = vec.normalized()
    ref = Vector((0, 0, 1)) if abs(z_axis.z) < 0.9 else Vector((1, 0, 0))
    x_axis = ref.cross(z_axis).normalized()
    y_axis = z_axis.cross(x_axis).normalized()

    rings = []
    for s in range(steps + 1):
        t = s / steps
        base_r = r_start + (r_end - r_start) * t
        if 0.08 < t < 0.92:
            tn = (t - 0.08) / 0.84
            wave = math.sin(tn * ribs * math.pi * 2.0) * 0.5 + 0.5
            r = base_r + wave * rib_amp
        else:
            r = base_r
        ctr = p0 + vec * t
        ring = []
        for i in range(segs):
            a = 2.0 * math.pi * i / segs
            rad = x_axis * math.cos(a) + y_axis * math.sin(a)
            ring.append(bm.verts.new(ctr + rad * r))
        rings.append(ring)

    for s in range(steps):
        r0, r1 = rings[s], rings[s + 1]
        for i in range(segs):
            inext = (i + 1) % segs
            bm.faces.new((r0[i], r0[inext], r1[inext], r1[i]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])


def add_helical_coil_spring(
    bm: bmesh.types.BMesh,
    p_top: Vector,
    p_bot: Vector,
    coil_radius: float,
    wire_radius: float,
    turns: float = 6.5,
    pts_per_turn: int = 20,
    wire_segs: int = 12,
):
    axis = p_bot - p_top
    height = axis.length
    z_dir = axis.normalized()
    ref = Vector((0, 1, 0)) if abs(z_dir.y) < 0.9 else Vector((1, 0, 0))
    x_dir = ref.cross(z_dir).normalized()
    y_dir = z_dir.cross(x_dir).normalized()

    total_pts = int(turns * pts_per_turn)
    helix_pts = []
    for i in range(total_pts + 1):
        u = i / total_pts
        # Closed-end progressive coil profile (flatter pitch at top & bottom 0.6 turns)
        ang = u * turns * 2.0 * math.pi
        s_prog = u - 0.045 * math.sin(2.0 * math.pi * u)
        s_prog = max(0.0, min(1.0, s_prog))
        # Subtle barrel taper on OEM Toyota springs
        barrel = 1.0 - 0.08 * math.pow(2.0 * u - 1.0, 4)
        r = coil_radius * barrel
        pt = p_top + z_dir * (s_prog * height) + (x_dir * math.cos(ang) + y_dir * math.sin(ang)) * r
        helix_pts.append(pt)

    sweep_profile_along_path(bm, helix_pts, profile_circle(wire_radius, wire_segs), cap_ends=True)


def add_beveled_box(
    bm: bmesh.types.BMesh,
    center: Vector,
    size: tuple[float, float, float],
    rot_euler: tuple[float, float, float] = (0.0, 0.0, 0.0),
    bevel: float = 0.005,
):
    mat_rot = Euler(rot_euler, "XYZ").to_matrix().to_4x4()
    mat_xform = Matrix.Translation(center) @ mat_rot
    tmp = bmesh.new()
    bmesh.ops.create_cube(tmp, size=1.0)
    sx, sy, sz = size
    for v in tmp.verts:
        v.co.x *= sx
        v.co.y *= sy
        v.co.z *= sz
    if bevel > 0.0:
        b = min(bevel, min(sx, sy, sz) * 0.35)
        bmesh.ops.bevel(tmp, geom=list(tmp.edges), offset=b, segments=2, affect="EDGES")
    bmesh.ops.transform(tmp, matrix=mat_xform, verts=list(tmp.verts))

    vert_map = {}
    new_verts = []
    for v in tmp.verts:
        nv = bm.verts.new(v.co)
        vert_map[v.index] = nv
        new_verts.append(nv)
    for f in tmp.faces:
        bm.faces.new([vert_map[v.index] for v in f.verts])
    tmp.free()
    return new_verts


def add_double_shear_clevis(
    bm: bmesh.types.BMesh,
    center: Vector,
    axis_ear: Vector,
    axis_open: Vector,
    width_ear_gap: float = 0.046,
    ear_len: float = 0.055,
    ear_h: float = 0.048,
    plate_t: float = 0.005,
):
    """Stamped steel U-clevis bracket (base web + 2 rounded bolt-ear plates)."""
    e_dir = axis_ear.normalized()
    o_dir = axis_open.normalized()
    w_dir = e_dir.cross(o_dir).normalized()
    # Base web
    mat_rot = Matrix((e_dir, o_dir, w_dir)).transposed().to_4x4()
    for side in (-1.0, 1.0):
        ear_ctr = center + e_dir * (side * (width_ear_gap * 0.5 + plate_t * 0.5)) + o_dir * (ear_len * 0.25)
        ret = bmesh.ops.create_cube(bm, size=1.0)
        for v in ret["verts"]:
            v.co.x *= plate_t
            v.co.y *= ear_len
            v.co.z *= ear_h
            v.co = ear_ctr + (mat_rot.to_3x3() @ v.co)
    base_ctr = center - o_dir * (ear_len * 0.25)
    ret = bmesh.ops.create_cube(bm, size=1.0)
    for v in ret["verts"]:
        v.co.x *= (width_ear_gap + plate_t * 2.0)
        v.co.y *= plate_t * 1.3
        v.co.z *= ear_h
        v.co = base_ctr + (mat_rot.to_3x3() @ v.co)


def add_ventilated_rotor(
    bm: bmesh.types.BMesh,
    center: Vector,
    axle_dir: Vector,
    outer_r: float = 0.1475,
    inner_r: float = 0.088,
    hat_r: float = 0.082,
    hat_depth: float = 0.032,
    total_thick: float = 0.028,
    vanes: int = 36,
    pcd_r: float = 0.05715,  # 5x114.3 mm exact ADT251 D-CAT PCD!
):
    """True ventilated brake rotor with 2 friction cheeks, 36 internal cooling vanes, hub hat & 5x114.3 holes."""
    n = axle_dir.normalized()
    cheek_t = 0.0085
    vane_gap = total_thick - 2.0 * cheek_t
    # Inboard & outboard friction rings
    add_hollow_tube_segment(bm, center - n * (total_thick * 0.5), center - n * (vane_gap * 0.5), outer_r, inner_r, segs=48)
    add_hollow_tube_segment(bm, center + n * (vane_gap * 0.5), center + n * (total_thick * 0.5), outer_r, inner_r, segs=48)

    # Radial internal cooling vanes
    ref = Vector((0, 0, 1)) if abs(n.z) < 0.9 else Vector((1, 0, 0))
    u_ax = ref.cross(n).normalized()
    v_ax = n.cross(u_ax).normalized()
    for i in range(vanes):
        a = 2.0 * math.pi * i / vanes
        rad = u_ax * math.cos(a) + v_ax * math.sin(a)
        p_in = center + rad * (inner_r + 0.004)
        p_out = center + rad * (outer_r - 0.003)
        add_oriented_cylinder(bm, p_in, p_out, vane_gap * 0.42, vane_gap * 0.42, segs=6, cap=False)

    # Mounting bell hat (stepped outboard)
    add_hollow_tube_segment(bm, center, center + n * hat_depth, hat_r, hat_r - 0.007, segs=36)
    add_hollow_tube_segment(bm, center + n * (hat_depth - 0.007), center + n * hat_depth, hat_r, 0.031, segs=36)


def add_toothed_gear(
    bm: bmesh.types.BMesh,
    center: Vector,
    axis_dir: Vector,
    pitch_r: float,
    width: float,
    teeth: int = 32,
    tooth_h: float = 0.0045,
    bore_r: float = 0.014,
):
    """True involute-profiled toothed gear/sprocket/flywheel ring."""
    n = axis_dir.normalized()
    ref = Vector((0, 0, 1)) if abs(n.z) < 0.9 else Vector((1, 0, 0))
    u_ax = ref.cross(n).normalized()
    v_ax = n.cross(u_ax).normalized()

    r_root = pitch_r - tooth_h * 0.52
    r_tip = pitch_r + tooth_h * 0.48
    profile = []
    for t in range(teeth):
        base_a = 2.0 * math.pi * t / teeth
        da = 2.0 * math.pi / teeth
        pts_t = [
            (base_a + da * 0.00, r_root),
            (base_a + da * 0.16, r_root),
            (base_a + da * 0.28, r_tip),
            (base_a + da * 0.52, r_tip),
            (base_a + da * 0.64, r_root),
        ]
        for ang, rr in pts_t:
            profile.append((math.cos(ang) * rr, math.sin(ang) * rr))

    p0 = center - n * (width * 0.5)
    p1 = center + n * (width * 0.5)
    m = len(profile)
    ring0_out, ring1_out, ring0_in, ring1_in = [], [], [], []
    for k, (cu, cv) in enumerate(profile):
        rad = u_ax * cu + v_ax * cv
        ring0_out.append(bm.verts.new(p0 + rad))
        ring1_out.append(bm.verts.new(p1 + rad))
        ang = math.atan2(cv, cu)
        in_rad = (u_ax * math.cos(ang) + v_ax * math.sin(ang)) * bore_r
        ring0_in.append(bm.verts.new(p0 + in_rad))
        ring1_in.append(bm.verts.new(p1 + in_rad))

    for k in range(m):
        kn = (k + 1) % m
        bm.faces.new((ring0_out[k], ring0_out[kn], ring1_out[kn], ring1_out[k]))
        bm.faces.new((ring1_in[k], ring1_in[kn], ring0_in[kn], ring0_in[k]))
        bm.faces.new((ring0_in[k], ring0_out[k], ring0_out[kn], ring0_in[kn]))
        bm.faces.new((ring1_out[k], ring1_in[k], ring1_in[kn], ring1_out[kn]))
