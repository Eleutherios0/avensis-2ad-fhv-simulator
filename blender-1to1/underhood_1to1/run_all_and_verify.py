"""
Master Runner, KUMPAS Geometric Sanity Verifier & 6-Angle Blender 5.3.1 CYCLES Studio QA Renderer
for all 4 Toyota Avensis T25 (2AD-FHV) Under-Hood Studio CAD GLBs!
"""
import json
import math
import os
import sys
import bpy
from mathutils import Vector

THIS_DIR = os.path.dirname(os.path.abspath(__file__))
if THIS_DIR not in sys.path:
    sys.path.insert(0, THIS_DIR)

import cad_kit as ck
from cad_kit import S
from build_1_core_dressup import build_core_dressup
from build_2_intake_egr_fuel import build_intake_egr_fuel
from build_3_hot_side import build_hot_side
from build_4_belt_cooling_bay import build_belt_cooling_bay

REPO_ROOT = os.path.abspath(os.path.join(THIS_DIR, "..", ".."))
MODELS_DIR = os.path.join(REPO_ROOT, "public", "models")
QA_DIR = os.path.join(REPO_ROOT, "blender-1to1", "previews", "underhood_1to1_qa")
os.makedirs(QA_DIR, exist_ok=True)


def run_kumpas_checks() -> dict:
    """Automated KUMPAS Measure-Before-Claim geometric verification across all 4 collections."""
    report = {
        "egr_internal_bore_check": {},
        "hood_clearance_check": {},
        "total_objects": 0,
        "total_tris": 0,
        "passed": True,
    }

    # 1. Verify Front EGR Pipe ends flush at Front (+Z, +X) Head Port [1.82, 2.86, 0.76] and NEVER wraps behind Z < 0.70!
    egr_pipe_obj = bpy.data.objects.get("PART__front_egr_pipe_bellows__corrugated_stainless_pipe")
    if egr_pipe_obj:
        zs = [-(egr_pipe_obj.matrix_world @ v.co).y * 10.0 for v in egr_pipe_obj.data.vertices]
        min_z, max_z = min(zs), max(zs)
        report["egr_internal_bore_check"] = {
            "front_egr_pipe_simZ_range": [round(min_z, 3), round(max_z, 3)],
            "zero_external_rear_wrap": min_z >= 0.72,
        }
        if min_z < 0.72:
            report["passed"] = False

    # 2. Verify NO engine component (except HOOD_PROP_ROD and AC_HOOD_PANEL) exceeds closed hood slope!
    # Closed AC_HOOD_PANEL slopes linearly from Y=4.22 at Z=+6.8 to Y=6.20 at Z=-2.6!
    max_excess_mm = -999.0
    worst_part = None
    for o in bpy.data.objects:
        if o.type != "MESH" or not o.name.startswith("PART__"):
            continue
        report["total_objects"] += 1
        report["total_tris"] += sum(len(p.vertices) - 2 for p in o.data.polygons)
        if "HOOD_PROP_ROD" in o.name or "cowl" in o.name or "hinges" in o.name:
            continue
        for v in o.data.vertices:
            w = o.matrix_world @ v.co
            sx, sy, sz = w.x * 10.0, w.z * 10.0, -w.y * 10.0
            if -2.5 <= sz <= 6.2 and abs(sx) <= 6.5:
                # Hood underside conservative envelope
                u = (sz - (-2.6)) / (6.8 - (-2.6))
                hood_y = 6.15 - u * 1.98
                excess_mm = (sy - hood_y) * 100.0
                if excess_mm > max_excess_mm:
                    max_excess_mm = excess_mm
                    worst_part = f"{o.name} @(sx={sx:.2f},sy={sy:.2f},sz={sz:.2f})"
    report["hood_clearance_check"] = {
        "max_excess_mm_above_closed_hood": round(max_excess_mm, 1),
        "closest_part": worst_part,
        "fits_under_closed_hood": max_excess_mm < 0.0,
    }
    if max_excess_mm >= 0.0:
        report["passed"] = False

    return report


def setup_studio_cycles_lighting():
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 12
    scene.cycles.use_denoising = False
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720
    scene.render.image_settings.file_format = "PNG"

    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.045, 0.055, 0.075, 1.0)
        bg.inputs["Strength"].default_value = 0.85

    # Balanced 3-point automotive studio lighting (calibrated for 1:1 metric scale!)
    lights = [
        ("KeyLight", S(4.5, 12.0, 6.5), S(0.0, 2.5, 0.0), 82.0, 2.0, (1.0, 0.98, 0.95)),
        ("FillLight", S(-8.5, 8.5, 4.5), S(0.0, 2.5, 0.0), 48.0, 2.5, (0.85, 0.93, 1.0)),
        ("RimLight", S(0.5, 9.0, -9.5), S(0.0, 2.4, -0.5), 62.0, 2.2, (1.0, 0.92, 0.84)),
    ]
    for lname, loc, tgt, energy, size, col in lights:
        ld = bpy.data.lights.new(lname, type="AREA")
        ld.energy = energy
        ld.size = size
        ld.color = col
        lo = bpy.data.objects.new(lname, ld)
        lo.location = loc
        lo.rotation_euler = (tgt - loc).to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(lo)


def render_camera(name: str, cam_sim: tuple, tgt_sim: tuple, lens: float = 42.0):
    scene = bpy.context.scene
    cd = bpy.data.cameras.new(name)
    cd.lens = lens
    co = bpy.data.objects.new(name, cd)
    loc = S(*cam_sim)
    tgt = S(*tgt_sim)
    co.location = loc
    co.rotation_euler = (tgt - loc).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(co)
    scene.camera = co
    out_png = os.path.join(QA_DIR, f"{name}.png")
    scene.render.filepath = out_png
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(co, do_unlink=True)
    bpy.data.cameras.remove(cd)
    return out_png


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)

    stats = []
    stats.append(build_core_dressup(os.path.join(MODELS_DIR, "2ad_fhv_core_dressup.glb")))
    stats.append(build_intake_egr_fuel(os.path.join(MODELS_DIR, "2ad_fhv_intake_egr_fuel.glb")))
    stats.append(build_hot_side(os.path.join(MODELS_DIR, "2ad_fhv_hot_side_turbo_dpnr.glb")))
    stats.append(build_belt_cooling_bay(os.path.join(MODELS_DIR, "2ad_fhv_belt_cooling_bay.glb")))

    kumpas = run_kumpas_checks()
    out_json = os.path.join(QA_DIR, "kumpas_underhood_report.json")
    with open(out_json, "w") as f:
        json.dump({"exports": stats, "kumpas": kumpas}, f, indent=2)
    print("EXPORT_AND_KUMPAS_JSON:", json.dumps({"exports": stats, "kumpas": kumpas}, indent=2))

    # Hide default-hidden engine cover & bay framing for bare-engine close-up shots first!
    for o in bpy.data.objects:
        if "dcat_acoustic_cover" in o.name or "hood_prop_hinges_framing" in o.name:
            o.hide_render = True

    setup_studio_cycles_lighting()
    renders = []
    # Shot 1: Top-Front Close-Up of ALL Thin Top Pipes, P-Clamps, EGR Pipe, J2 Harness & Valeo Oil Cooler!
    renders.append(render_camera("qa_01_top_thin_pipes_and_egr", (1.2, 7.6, 5.2), (0.1, 3.1, 0.35), lens=48.0))
    # Shot 2: Rear Hot Side (ig_buscapiezas_014 angle!) — Rear EGR Cooler + +X Bypass Pod + Internal Head Inlet + RHF5V + Vacuum Pack!
    renders.append(render_camera("qa_02_rear_egr_cooler_turbo", (-1.8, 4.8, -6.2), (0.2, 2.5, -1.2), lens=44.0))
    # Shot 3: +X Driver Side (HP3, 5th Injector Steel Line, Obratka Rail, Fuel Filter, Airbox, Battery, Brake Lines/ABS)
    renders.append(render_camera("qa_03_driver_plusx_fuel_abs", (7.8, 6.2, 1.5), (1.8, 2.8, -0.4), lens=38.0))
    # Shot 4: -X Passenger Side (6PK Hydraulic Damper Tensioner, Alternator, Thermostat, SLLC/PAS/Washer, EDU, A/C Lines)
    renders.append(render_camera("qa_04_passenger_minusx_belt_cooling", (-7.8, 5.4, 2.4), (-1.8, 2.0, 1.2), lens=38.0))

    # Shot 5: Full Open-Hood Integration WITH the Real Assetto Corsa Exterior Body + Bay Framing + Hood Prop Rod!
    for o in bpy.data.objects:
        if "hood_prop_hinges_framing" in o.name:
            o.hide_render = False
    ac_glb = os.path.join(MODELS_DIR, "avensis_t25_ac_body.glb")
    if os.path.exists(ac_glb):
        bpy.ops.import_scene.gltf(filepath=ac_glb)
        # Align AC body (meters, origin at ground + mid-wheelbase) to our Blender Z-up meter space:
        # Three.js placed AC body at [0, -3.71, -14.05] (scale 10) -> Blender meter offset = (0, +1.405, -0.371)!
        for o in bpy.data.objects:
            if o.parent is None and not o.name.startswith("PART__") and o.type in ("MESH", "EMPTY"):
                if o.name not in ("KeyLight", "FillLight", "RimLight"):
                    o.location += Vector((0.0, 1.405, -0.371))
            if o.name == "AC_HOOD_PANEL":
                o.rotation_euler.x = 0.92  # In Blender Z-up (-Y front), +0.92 lifts the front hood UP!
        bpy.context.view_layer.update()
        renders.append(render_camera("qa_05_open_hood_ac_body_bay", (1.2, 8.2, 11.4), (0.0, 2.9, 0.6), lens=36.0))

    print("QA_RENDERS_DONE:", renders)


if __name__ == "__main__":
    main()
