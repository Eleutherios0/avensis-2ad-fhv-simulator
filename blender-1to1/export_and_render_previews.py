"""
QA Verification, Master .blend + Android glTF 2.0 (.glb) Exporter &
8-Angle Studio Cycles + OpenImageDenoise Photoreal Preview Renderer for
Toyota Avensis T25 (ADT251, 2AD-FHV 2.2 D-CAT + EA60 6MT, 1:1 Metric Scale).
"""
import json
import math
import os
import pathlib
import bpy
from mathutils import Vector

OUT_DIR = pathlib.Path("/home/elxan/avensis-2ad-fhv-simulator/blender-1to1")
EXPORT_DIR = OUT_DIR / "exports"
PREVIEW_DIR = OUT_DIR / "previews"


def run_qa_audit() -> dict:
    bpy.context.view_layer.update()
    root_col = bpy.data.collections.get("Avensis_T25_2AD_FHV_1to1")
    mesh_objs = [o for o in root_col.all_objects if o.type == "MESH"]

    nan_count = 0
    empty_meshes = []
    total_verts = 0
    total_faces = 0
    total_tris = 0

    g_min = Vector((1e9, 1e9, 1e9))
    g_max = Vector((-1e9, -1e9, -1e9))

    for obj in mesh_objs:
        me = obj.data
        nv = len(me.vertices)
        nf = len(me.polygons)
        if nv == 0 or nf == 0:
            empty_meshes.append(obj.name)
        total_verts += nv
        total_faces += nf
        total_tris += sum(len(p.vertices) - 2 for p in me.polygons)
        mw = obj.matrix_world
        for v in me.vertices:
            w = mw @ v.co
            if math.isnan(w.x) or math.isnan(w.y) or math.isnan(w.z):
                nan_count += 1
            else:
                g_min.x = min(g_min.x, w.x)
                g_min.y = min(g_min.y, w.y)
                g_min.z = min(g_min.z, w.z)
                g_max.x = max(g_max.x, w.x)
                g_max.y = max(g_max.y, w.y)
                g_max.z = max(g_max.z, w.z)

    fl = bpy.data.objects["Wheel_FL_AlloyRim_5x114"].location
    fr = bpy.data.objects["Wheel_FR_AlloyRim_5x114"].location
    rl = bpy.data.objects["Wheel_RL_AlloyRim_5x114"].location
    f_rot = bpy.data.objects["Brake_Front_L_Rotor295mm_Hub5x114"].dimensions
    r_rot = bpy.data.objects["Brake_Rear_L_Rotor280mm_DrumInHat"].dimensions

    audit = {
        "mesh_object_count": len(mesh_objs),
        "collections": [c.name for c in root_col.children],
        "total_vertices": total_verts,
        "total_polygons": total_faces,
        "total_triangles": total_tris,
        "nan_vertices": nan_count,
        "empty_meshes": empty_meshes,
        "wheelbase_m": round(abs(rl.y - fl.y), 4),
        "track_width_m": round(abs(fl.x - fr.x), 4),
        "front_rotor_od_mm": round(max(f_rot.y, f_rot.z) * 1000.0, 1),
        "rear_rotor_od_mm": round(max(r_rot.y, r_rot.z) * 1000.0, 1),
        "overall_bbox_m": {
            "width_x": round(g_max.x - g_min.x, 3),
            "length_y": round(g_max.y - g_min.y, 3),
            "height_z": round(g_max.z - g_min.z, 3),
            "min_z_ground": round(g_min.z, 4),
        },
    }
    assert nan_count == 0, f"Found {nan_count} NaN vertices!"
    assert len(empty_meshes) == 0, f"Found empty meshes: {empty_meshes}"
    assert abs(audit["wheelbase_m"] - 2.700) < 0.002, f"Wheelbase drift: {audit['wheelbase_m']}"
    assert abs(audit["track_width_m"] - 1.516) < 0.002, f"Track drift: {audit['track_width_m']}"
    assert abs(audit["front_rotor_od_mm"] - 295.0) < 1.5, f"Front rotor OD drift: {audit['front_rotor_od_mm']}"
    assert abs(audit["rear_rotor_od_mm"] - 280.0) < 1.5, f"Rear rotor OD drift: {audit['rear_rotor_od_mm']}"

    (OUT_DIR / "qa_audit_report.json").write_text(json.dumps(audit, indent=2))
    return audit


def save_blend_and_export_glbs() -> dict:
    EXPORT_DIR.mkdir(parents=True, exist_ok=True)
    pub_models = pathlib.Path("/home/elxan/avensis-2ad-fhv-simulator/public/models")
    pub_models.mkdir(parents=True, exist_ok=True)

    root_col = bpy.data.collections["Avensis_T25_2AD_FHV_1to1"]

    # Ensure only model objects are exported (before adding studio lights/floor/camera)
    for o in bpy.context.scene.objects:
        o.select_set(False)
    for o in root_col.all_objects:
        if o.type in ("MESH", "EMPTY"):
            o.select_set(True)

    full_glb = EXPORT_DIR / "Avensis_T25_2AD_FHV_Complete_1to1.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(full_glb),
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
    )

    # Also export modular subsystem GLBs for flexible Android APK loading!
    sub_exports = {}
    for child_col in root_col.children:
        for o in bpy.context.scene.objects:
            o.select_set(False)
        for o in child_col.all_objects:
            if o.type in ("MESH", "EMPTY"):
                o.select_set(True)
        sub_path = EXPORT_DIR / f"{child_col.name}.glb"
        bpy.ops.export_scene.gltf(
            filepath=str(sub_path),
            export_format="GLB",
            use_selection=True,
            export_yup=True,
            export_apply=True,
            export_materials="EXPORT",
        )
        sub_exports[child_col.name] = round(sub_path.stat().st_size / (1024 * 1024), 2)

    # Copy complete GLB into public/models for Capacitor Android / Web simulator availability
    import shutil
    shutil.copy2(full_glb, pub_models / "Avensis_T25_2AD_FHV_Complete_1to1.glb")

    blend_path = OUT_DIR / "Avensis_T25_2AD_FHV_Complete_1to1.blend"
    bpy.ops.wm.save_as_mainfile(filepath=str(blend_path))

    return {
        "blend_file": str(blend_path),
        "blend_mb": round(blend_path.stat().st_size / (1024 * 1024), 2),
        "complete_glb": str(full_glb),
        "complete_glb_mb": round(full_glb.stat().st_size / (1024 * 1024), 2),
        "subsystem_glbs_mb": sub_exports,
    }


def _look_at(cam_obj: bpy.types.Object, pos: tuple[float, float, float], target: tuple[float, float, float]):
    p = Vector(pos)
    t = Vector(target)
    cam_obj.location = p
    direction = (t - p).normalized()
    rot_quat = direction.to_track_quat("-Z", "Y")
    cam_obj.rotation_mode = "XYZ"
    cam_obj.rotation_euler = rot_quat.to_euler("XYZ")


def setup_studio_and_render_previews() -> list[str]:
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    scene = bpy.context.scene

    # Cycles CPU + Embree + OpenImageDenoise (crisp metallic/automotive studio renders on headless Linux!)
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 22
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.035
    scene.cycles.use_denoising = True
    if hasattr(scene.cycles, "denoiser"):
        try:
            scene.cycles.denoiser = "OPENIMAGEDENOISE"
        except Exception:
            pass
    scene.cycles.max_bounces = 4
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 2
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 800
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"

    # Procedural High-Contrast Automotive Studio HDRI Dome (makes machined steel, aluminum, copper & gold bolts gleam!)
    world = scene.world
    if world is None:
        world = bpy.data.worlds.new("StudioWorld")
        scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    n_out = nt.nodes.new("ShaderNodeOutputWorld")
    n_bg = nt.nodes.new("ShaderNodeBackground")
    n_tc = nt.nodes.new("ShaderNodeTexCoord")
    n_sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    n_ramp = nt.nodes.new("ShaderNodeValToRGB")
    n_ramp.color_ramp.elements[0].position = 0.35
    n_ramp.color_ramp.elements[0].color = (0.045, 0.052, 0.068, 1.0)
    n_ramp.color_ramp.elements[1].position = 0.78
    n_ramp.color_ramp.elements[1].color = (0.52, 0.58, 0.68, 1.0)
    n_bg.inputs["Strength"].default_value = 1.25
    nt.links.new(n_tc.outputs["Generated"], n_sep.inputs["Vector"])
    nt.links.new(n_sep.outputs["Z"], n_ramp.inputs["Fac"])
    nt.links.new(n_ramp.outputs["Color"], n_bg.inputs["Color"])
    nt.links.new(n_bg.outputs["Background"], n_out.inputs["Surface"])

    studio_col = bpy.data.collections.get("99_Studio_Camera_Lights")
    if studio_col is None:
        studio_col = bpy.data.collections.new("99_Studio_Camera_Lights")
        scene.collection.children.link(studio_col)
    for o in list(studio_col.objects):
        bpy.data.objects.remove(o, do_unlink=True)

    # 3-Point Automotive Softbox Area Lights + Underbody Fill Light!
    light_specs = [
        ("Key_Softbox_TopFront", (3.8, -3.5, 3.6), (1.3, 1.4, 1.35), 480.0, 3.5),
        ("Rim_Softbox_RearRight", (-4.2, 4.6, 2.8), (0.5, 1.4, 1.35), 420.0, 3.5),
        ("Fill_Softbox_SideLeft", (4.8, 1.5, 1.4), (0.0, 0.0, 1.35), 300.0, 3.0),
        ("Underbody_Lift_Light_1", (1.6, 0.6, -2.4), (0.0, 0.0, 0.0), 320.0, 3.2),
        ("Underbody_Lift_Light_2", (-1.6, 2.2, -2.4), (0.0, 0.0, 0.0), 320.0, 3.2),
    ]
    for lname, lpos, ltarget, power, lsize in light_specs:
        ldata = bpy.data.lights.new(name=lname, type="AREA")
        ldata.energy = power
        ldata.size = lsize
        ldata.color = (0.98, 0.99, 1.0)
        lobj = bpy.data.objects.new(name=lname, object_data=ldata)
        studio_col.objects.link(lobj)
        _look_at(lobj, lpos, ltarget)

    # Subtle matte dark studio floor grid pad at exact Tire Contact Plane Z = -0.373 m (hidden during underbody shot!)
    import bmesh
    import avensis_cad_lib as cad
    bm_flr = bmesh.new()
    cad.add_beveled_box(bm_flr, Vector((0.0, 1.45, -0.379)), (3.4, 6.2, 0.010), bevel=0.002)
    floor_obj = cad.new_mesh_obj("Studio_Floor_Pad", bm_flr, studio_col, "MAT_Undercoat_PVC")

    cam_data = bpy.data.cameras.new("StudioCam")
    cam_data.lens = 36.0
    cam_data.clip_start = 0.02
    cam_data.clip_end = 50.0
    cam_obj = bpy.data.objects.new("StudioCam", cam_data)
    studio_col.objects.link(cam_obj)
    scene.camera = cam_obj

    shots = [
        # 1. Full 1:1 Hero 3/4 Front-Left View
        {
            "file": "preview_01_full_3quarter_hero.png",
            "pos": (3.15, -2.35, 1.45),
            "target": (0.0, 1.32, -0.02),
            "lens": 34.0,
            "show_floor": True,
            "hide_objs": [],
            "only_cols": None,
        },
        # 2. Complete 2-Post Lift Underbody View (looking up at Subframes, EA60, Sump, Exhaust, Fuel Tank & Rear IRS!)
        {
            "file": "preview_02_underbody_lift_view.png",
            "pos": (-2.05, -0.85, -2.15),
            "target": (0.0, 1.55, -0.14),
            "lens": 30.0,
            "show_floor": False,
            "hide_objs": [],
            "only_cols": None,
        },
        # 3. Close-Up Front MacPherson, L-Arm (Vertical Rear Boss!), HPS Steering Rack & 295mm Brake (Wheel_FL hidden!)
        {
            "file": "preview_03_front_macpherson_hps_295mm.png",
            "pos": (1.58, -0.72, 0.24),
            "target": (0.56, 0.08, 0.04),
            "lens": 34.0,
            "show_floor": True,
            "hide_objs": ["Wheel_FL_Tire_205_55R16", "Wheel_FL_AlloyRim_5x114"],
            "only_cols": None,
        },
        # 4. Close-Up Rear 4-Link Double-Wishbone IRS, Coaxial Coil-Over & 280mm Drum-in-Hat Brake (Wheel_RL + Trunk hidden!)
        {
            "file": "preview_04_rear_4link_coaxial_irs.png",
            "pos": (1.42, 3.62, 0.24),
            "target": (0.48, 2.75, -0.02),
            "lens": 36.0,
            "show_floor": True,
            "hide_objs": ["Wheel_RL_Tire_205_55R16", "Wheel_RL_AlloyRim_5x114", "BIW_Rear_Wheelhouses_Trunk_SpareWell"],
            "only_cols": None,
        },
        # 5. Open-Hood 2AD-FHV 2.2 D-CAT Engine Bay Top-Front View
        {
            "file": "preview_05_engine_bay_2ad_fhv_top.png",
            "pos": (0.35, -1.22, 0.96),
            "target": (0.04, 0.02, 0.20),
            "lens": 32.0,
            "show_floor": True,
            "hide_objs": [],
            "only_cols": None,
        },
        # 6. Naked Kinematic Powertrain & Internal Cutaway (Crank, Rods, Pistons, Chains, DMF/Clutch, EA60 3-Shaft Gears, Open Diff & CV Axles!)
        {
            "file": "preview_06_powertrain_cutaway_internals.png",
            "pos": (0.95, -1.05, 0.52),
            "target": (0.14, 0.02, 0.04),
            "lens": 35.0,
            "show_floor": False,
            "hide_objs": [
                "Engine_2AD_Aluminum_CylinderBlock",
                "Engine_2AD_16V_DOHC_CylinderHead",
                "Engine_2AD_ValveCover_OilCap",
                "Engine_2AD_TimingChain_Cover",
                "EA60_6Speed_Transaxle_Case",
            ],
            "only_cols": [
                "04_Engine_2AD_FHV_Core_BeltDrive",
                "05_EA60_Transaxle_Clutch_CV_Axles",
                "07_Fuel_HP3_CommonRail_Piezo",
            ],
        },
        # 7. Rear Hot-Side 2AD-FHV View (4-to-1 Manifold, Horizontal Water-Cooled EGR Cooler, IHI RHF4V VNT Turbo, 5th Inj & DPNR!)
        {
            "file": "preview_07_rear_turbo_egr_cooler_dpnr.png",
            "pos": (-0.75, 0.92, 0.46),
            "target": (-0.02, 0.16, 0.18),
            "lens": 34.0,
            "show_floor": False,
            "hide_objs": ["BIW_StrutTowers_Firewall_Bulkhead"],
            "only_cols": [
                "04_Engine_2AD_FHV_Core_BeltDrive",
                "05_EA60_Transaxle_Clutch_CV_Axles",
                "06_Turbo_Intercooler_EGR_Intake",
                "07_Fuel_HP3_CommonRail_Piezo",
                "08_Exhaust_DPNR_5thInjector",
            ],
        },
        # 8. Pure Monocoque Body-in-White (BIW) Structural Steel Frame Only
        {
            "file": "preview_08_bare_unibody_biw_frame.png",
            "pos": (2.95, -2.15, 1.55),
            "target": (0.0, 1.42, 0.02),
            "lens": 34.0,
            "show_floor": True,
            "hide_objs": [],
            "only_cols": ["01_Unibody_BIW_Chassis"],
        },
    ]

    root_col = bpy.data.collections["Avensis_T25_2AD_FHV_1to1"]
    rendered = []

    for shot in shots:
        floor_obj.hide_render = not shot["show_floor"]
        for c in root_col.children:
            col_vis = True if shot["only_cols"] is None else (c.name in shot["only_cols"])
            c.hide_render = not col_vis
            for o in c.objects:
                o.hide_render = (not col_vis) or (o.name in shot["hide_objs"])

        cam_data.lens = shot["lens"]
        _look_at(cam_obj, shot["pos"], shot["target"])
        out_file = PREVIEW_DIR / shot["file"]
        scene.render.filepath = str(out_file)
        bpy.ops.render.render(write_still=True)
        rendered.append(str(out_file))

    # Restore full render visibility on everything before re-saving final .blend
    floor_obj.hide_render = False
    for c in root_col.children:
        c.hide_render = False
        for o in c.objects:
            o.hide_render = False

    bpy.ops.wm.save_as_mainfile(filepath=str(OUT_DIR / "Avensis_T25_2AD_FHV_Complete_1to1.blend"))
    return rendered
