"""
Phase 1: 1:1 Monocoque Unibody Body-in-White (BIW) Structural Chassis for
LHD Toyota Avensis T25 Station Wagon (ADT251, 2006-2007, 2AD-FHV 2.2 D-CAT).

Photo-verified against:
  - ig50 (@antikor_tsentr24 2-post lift full stripped wheelhouses, lonjerons, rocker sills, fuel tank, filler pipes, floorpan line channel)
  - ig01 (@elimyandi_zaqatala 2008 T25 Wagon trunk deck & circular spare-wheel well)
  - ig20 (@nusretkaryagdi58 T25 rear underbody spare pan & subframe zone)
  - ig42 (@projekat_d T25 Estate radiator core support & dual horns)
  - ig18 (@bir.otomotiv lateral aluminum heater-core bulkhead pipes)
  - DLMuvRSt3VY & yt_vN4C4ZGW-Hk (Front MacPherson 3-stud strut towers & cowl bulkhead)
"""
import math
import bpy
import bmesh
from mathutils import Vector

import avensis_cad_lib as cad
from avensis_cad_lib import S


def build_phase1_unibody():
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0

    # Clean default Cube/Light/Camera safely WITHOUT read_factory_settings()!
    for default_name in ("Cube", "Light", "Camera"):
        obj = bpy.data.objects.get(default_name)
        if obj is not None:
            data = obj.data
            bpy.data.objects.remove(obj, do_unlink=True)

    cad.init_all_materials()

    root_col = cad.ensure_collection("Avensis_T25_2AD_FHV_1to1")
    col = cad.ensure_collection("01_Unibody_BIW_Chassis", root_col)
    cad.clear_collection_objects("01_Unibody_BIW_Chassis")

    created = []

    # ==========================================================================
    # 1. CONTINUOUS LEFT (+X) & RIGHT (-X) BOX-SECTION MAIN LONJERON RAILS
    # ==========================================================================
    bm_rails = bmesh.new()
    rail_prof = cad.profile_rounded_box(0.062, 0.072, bevel=0.008)
    for sign in (-1.0, 1.0):
        ctrl = [
            S(sign * 4.92, 0.55, 6.28),    # Front crush-can weld flange
            S(sign * 4.92, 0.55, 2.20),    # Front subframe forward mount zone
            S(sign * 4.92, 0.55, -0.55),   # Beside MacPherson tower & engine/gearbox mount
            S(sign * 4.92, 0.22, -2.55),   # Approaching firewall toe-board
            S(sign * 4.55, -1.18, -4.15),  # Diving smoothly under firewall
            S(sign * 4.35, -1.72, -6.40),  # Main underbody floor rail front
            S(sign * 4.35, -1.72, -14.50), # Main underbody floor rail mid
            S(sign * 4.35, -1.72, -20.60), # Rear seat heelboard kick-up
            S(sign * 4.52, -0.55, -23.20), # Arching up over 60L saddle fuel tank
            S(sign * 4.55, 0.72, -25.80),  # Above rear subframe front mount
            S(sign * 4.55, 0.92, -29.20),  # Above rear subframe rear mount
            S(sign * 4.48, 0.92, -35.85),  # Rear crash beam flange
        ]
        path = cad.catmull_rom_chain(ctrl, samples_per_seg=8)
        cad.sweep_profile_along_path(bm_rails, path, rail_prof, cap_ends=True)

        # Welded Engine/Gearbox Mount Pedestals on Front Lonjerons
        if sign < 0:
            # Right (-X) Hydraulic Engine Mount Chassis Bracket (X=-2.65.. -4.92, Y=+1.65, Z=0)
            cad.add_beveled_box(bm_rails, S(-4.35, 1.12, 0.0), (0.14, 0.14, 0.085), bevel=0.008)
        else:
            # Left (+X) EA60 Gearbox Mount Chassis Pedestal under Battery Tray (X=+4.35..+4.92, Y=+0.95, Z=0)
            cad.add_beveled_box(bm_rails, S(4.62, 0.86, 0.0), (0.12, 0.15, 0.055), bevel=0.008)

        # 4 Rear Subframe Vertical Drop-Boss Mounting Columns (X=±4.15, Z_sim=-27.55±1.48)
        for z_off in (-1.48, 1.48):
            p_top = S(sign * 4.32, 0.76, -27.55 + z_off)
            p_bot = S(sign * 4.15, -0.82, -27.55 + z_off)
            cad.add_oriented_cylinder(bm_rails, p_bot, p_top, 0.036, 0.032, segs=20)
            cad.add_flange_bolt(bm_rails, p_bot, Vector((0, 0, -1)), 0.011, 0.010, 0.018)

    created.append(cad.new_mesh_obj("BIW_Main_Lonjeron_Rails", bm_rails, col, "MAT_BIW_Ecoat"))

    # ==========================================================================
    # 2. FRONT CRASH BEAM, RIBBED CRUSH CANS & RADIATOR CORE SUPPORT ("TELEVIZOR") + DUAL HORNS
    # ==========================================================================
    bm_front = bmesh.new()
    crash_pts = cad.catmull_rom_chain(
        [S(-6.25, 0.55, 6.85), S(-3.5, 0.55, 7.28), S(0.0, 0.55, 7.42), S(3.5, 0.55, 7.28), S(6.25, 0.55, 6.85)],
        samples_per_seg=8,
    )
    cad.sweep_profile_along_path(bm_front, crash_pts, cad.profile_rounded_box(0.056, 0.088, 0.008), cap_ends=True)
    for sign in (-1.0, 1.0):
        # Ribbed Crush Cans bridging Lonjeron (Z=6.28) to Front Crash Beam (Z=7.08)
        cad.add_corrugated_bellows(
            bm_front, S(sign * 4.92, 0.55, 6.22), S(sign * 4.92, 0.55, 7.08), 0.038, 0.038, ribs=3, rib_amp=0.004, segs=16
        )

    # Radiator Core Support ("Televizor") at Z_sim = +5.38
    rad_top = cad.catmull_rom_chain(
        [S(-5.65, 3.62, 5.25), S(-2.8, 3.74, 5.42), S(0.0, 3.78, 5.48), S(2.8, 3.74, 5.42), S(5.65, 3.62, 5.25)],
        samples_per_seg=7,
    )
    cad.sweep_profile_along_path(bm_front, rad_top, cad.profile_rounded_box(0.042, 0.038, 0.006), cap_ends=True)
    rad_bot = cad.catmull_rom_chain([S(-5.15, -1.55, 5.28), S(0.0, -1.55, 5.38), S(5.15, -1.55, 5.28)], 8)
    cad.sweep_profile_along_path(bm_front, rad_bot, cad.profile_rounded_box(0.044, 0.042, 0.006), cap_ends=True)
    for sign in (-1.0, 1.0):
        cad.add_beveled_box(bm_front, S(sign * 5.22, 1.04, 5.28), (0.040, 0.042, 0.525), bevel=0.005)
    # Center Hood-Latch Vertical Post + Dual Trumpet Horns (photo-verified ig42 @projekat_d!)
    cad.add_beveled_box(bm_front, S(0.0, 1.10, 5.44), (0.028, 0.028, 0.535), bevel=0.004)
    cad.add_beveled_box(bm_front, S(0.0, 3.66, 5.52), (0.095, 0.045, 0.065), bevel=0.006)
    for h_sign in (-1.0, 1.0):
        h_pos = S(h_sign * 1.15, 2.85, 5.62)
        cad.add_oriented_cylinder(bm_front, h_pos, h_pos + Vector((0, -0.036, 0)), 0.042, 0.046, segs=24)

    created.append(cad.new_mesh_obj("BIW_Front_CrashBeam_RadiatorSupport", bm_front, col, "MAT_Subframe_Black"))

    # ==========================================================================
    # 3. FRONT MACPHERSON STRUT TOWERS ("STAKANLAR"), APRON RAILS & FIREWALL BULKHEAD
    # ==========================================================================
    bm_towers = bmesh.new()
    for sign in (-1.0, 1.0):
        # Upper Fender Apron Rail (Radiator Support Top -> Strut Tower Crown -> A-Pillar Base)
        apron_pts = cad.catmull_rom_chain(
            [
                S(sign * 5.42, 3.62, 5.25),
                S(sign * 6.08, 3.92, 2.45),
                S(sign * 6.28, 4.02, -0.55),
                S(sign * 7.25, 4.42, -3.35),
            ],
            samples_per_seg=8,
        )
        cad.sweep_profile_along_path(bm_towers, apron_pts, cad.profile_rounded_box(0.038, 0.042, 0.006), cap_ends=True)

        # Sculpted Open-Wheelhouse MacPherson Strut Tower Cup (Y_sim = 2.85 .. 3.94 — leaves full coil spring & damper 100% visible!)
        tower_top = S(sign * 5.92, 3.94, -0.55)
        tower_bot = S(sign * 5.84, 2.92, -0.55)
        cad.add_hollow_tube_segment(bm_towers, tower_bot, tower_top, 0.118, 0.102, segs=32)
        # Stamped top crown ring with central bearing opening (R=0.044 m) — DLMuvRSt3VY 00:42!
        cad.add_hollow_tube_segment(bm_towers, tower_top - Vector((0, 0, 0.012)), tower_top + Vector((0, 0, 0.006)), 0.118, 0.044, segs=32)
        # Inner sheet-metal apron wall (inboard side only X=±5.05, connecting strut tower crown down to main lonjeron!)
        cad.add_beveled_box(bm_towers, S(sign * 5.18, 2.25, -0.55), (0.016, 0.24, 0.30), bevel=0.004)
        cad.add_beveled_box(bm_towers, S(sign * 5.42, 3.25, -0.55), (0.085, 0.048, 0.095), bevel=0.006)

    # Stamped Steel Firewall Bulkhead (Z_sim = -3.35 -> Bl_Y = +0.335 m) + Wiper Cowl Plenum + DPNR Tunnel Arch
    cad.add_beveled_box(bm_towers, S(-4.15, 2.15, -3.35), (0.66, 0.018, 0.52), bevel=0.004)
    cad.add_beveled_box(bm_towers, S(4.15, 2.15, -3.35), (0.66, 0.018, 0.52), bevel=0.004)
    cad.add_beveled_box(bm_towers, S(0.0, 3.55, -3.35), (0.34, 0.018, 0.25), bevel=0.004)
    # Recessed DPNR / Exhaust Central Firewall Tunnel Arch
    cad.add_hollow_tube_segment(bm_towers, S(0.35, -1.35, -3.15), S(0.35, 1.95, -3.65), 0.18, 0.162, segs=24)
    cowl_pts = cad.catmull_rom_chain([S(-7.55, 4.78, -3.35), S(0.0, 4.92, -3.35), S(7.55, 4.78, -3.35)], 10)
    cad.sweep_profile_along_path(bm_towers, cowl_pts, cad.profile_rounded_box(0.060, 0.052, 0.007), cap_ends=True)

    created.append(cad.new_mesh_obj("BIW_StrutTowers_Firewall_Bulkhead", bm_towers, col, "MAT_BIW_Ecoat"))

    # ==========================================================================
    # 4. UNDERBODY FLOORPAN, EXHAUST TUNNEL, ROCKER SILLS ("POROQLAR"), JACKING PADS & LINE CHANNEL
    # ==========================================================================
    bm_floor = bmesh.new()
    # Left & Right Stamped Floorpan Panels (X_sim = ±1.65 .. ±7.55) leaving an OPEN 330mm central underside exhaust tunnel!
    for sign in (-1.0, 1.0):
        cad.add_beveled_box(bm_floor, S(sign * 4.65, -1.46, -12.0), (0.58, 1.72, 0.010), bevel=0.003)
        # Longitudinal floorpan stiffening ribs (seen in ig50 00:49!)
        for rx in (2.6, 3.6, 5.4, 6.4):
            cad.add_beveled_box(bm_floor, S(sign * rx, -1.51, -12.0), (0.032, 1.56, 0.012), bevel=0.004)
        # Heavy Box-Section Rocker Sills ("Poroqlar") + Pinch-Weld Seam + Front & Rear Jacking Pads (DLMuvRSt3VY 00:05!)
        sill_pts = cad.catmull_rom_chain(
            [S(sign * 7.72, -1.62, -3.05), S(sign * 7.82, -1.66, -13.8), S(sign * 7.72, -1.58, -24.35)], 10
        )
        cad.sweep_profile_along_path(bm_floor, sill_pts, cad.profile_rounded_box(0.082, 0.096, 0.010), cap_ends=True)
        # Vertical pinch-weld flange underneath rocker sill
        cad.add_beveled_box(bm_floor, S(sign * 7.76, -2.18, -13.7), (0.006, 2.08, 0.026), bevel=0.001)
        for jz in (-5.2, -22.2):
            cad.add_beveled_box(bm_floor, S(sign * 7.76, -2.24, jz), (0.034, 0.085, 0.024), bevel=0.004)

        # Outrigger Torque-Box Braces & 3 Transverse Floor Crossmembers (stopping cleanly outside central exhaust tunnel!)
        cad.add_beveled_box(bm_floor, S(sign * 6.05, -1.68, -4.35), (0.35, 0.062, 0.046), bevel=0.006)
        for cz in (-8.2, -13.8, -18.8):
            cad.add_beveled_box(bm_floor, S(sign * 4.72, -1.58, cz), (0.56, 0.052, 0.038), bevel=0.005)

        # Tunnel side walls rising from Floorpan (Y=-1.46) up to Tunnel Roof (Y=-0.52)
        cad.add_beveled_box(bm_floor, S(sign * 1.68, -0.98, -12.0), (0.012, 1.72, 0.096), bevel=0.002)

        # Welded Underbody Rear Trailing-Arm Double-Shear Chassis Pocket at exact S(sign*6.55, -0.62, -23.27)
        cad.add_double_shear_clevis(
            bm_floor,
            S(sign * 6.55, -0.62, -23.27),
            Vector((1, 0, 0)),
            Vector((0, 1, 0)),
            width_ear_gap=0.054,
            ear_len=0.068,
            ear_h=0.064,
            plate_t=0.006,
        )

    # Raised Central Exhaust Tunnel Roof Only (OPEN underneath so DPNR->DOC->Resonator exhaust line is 100% visible from underbody!)
    cad.add_beveled_box(bm_floor, S(0.0, -0.50, -12.0), (0.34, 1.72, 0.012), bevel=0.003)
    # Rear Seat Step-Up Heelboard Bulkhead (Z_sim = -20.6, arched over central exhaust pipe!)
    for sign in (-1.0, 1.0):
        cad.add_beveled_box(bm_floor, S(sign * 4.65, -0.52, -20.6), (0.58, 0.022, 0.190), bevel=0.004)
    cad.add_beveled_box(bm_floor, S(0.0, 0.05, -20.6), (0.36, 0.022, 0.082), bevel=0.004)

    created.append(cad.new_mesh_obj("BIW_Underbody_Floorpan_RockerSills", bm_floor, col, "MAT_Undercoat_PVC"))

    # Underbody Black Plastic Fuel/Brake Line Guard Channel (photo-verified ig50 01:17!)
    bm_chan = bmesh.new()
    cad.add_beveled_box(bm_chan, S(2.85, -1.60, -12.2), (0.065, 1.66, 0.022), bevel=0.003)
    created.append(cad.new_mesh_obj("BIW_Underbody_LineGuard_Channel", bm_chan, col, "MAT_PA66_Black"))

    # ==========================================================================
    # 5. REAR COAXIAL WHEELHOUSE TOWERS, TRUNK DECK, CIRCULAR SPARE-WHEEL WELL & REAR CRASH BEAM
    # ==========================================================================
    bm_rear = bmesh.new()
    for sign in (-1.0, 1.0):
        # Sculpted Rear Inner Wheelhouse Arch crowning at Coaxial Rear Coil-Over Tower S(sign*5.65, 2.38, -27.55)
        wh_pts = cad.catmull_rom_chain(
            [
                S(sign * 6.55, -0.45, -23.40),
                S(sign * 6.08, 1.55, -25.30),
                S(sign * 5.65, 2.46, -27.55),
                S(sign * 6.02, 1.75, -30.70),
                S(sign * 5.45, 0.92, -32.75),
            ],
            samples_per_seg=8,
        )
        cad.sweep_profile_along_path(bm_rear, wh_pts, cad.profile_rounded_box(0.056, 0.044, 0.006), cap_ends=True)
        # Rear Coaxial Coil-Over Upper Tower Cup at exact S(sign*5.65, 2.38, -27.55) (ig50 00:09 & Bildeler.no!)
        r_top = S(sign * 5.65, 2.44, -27.55)
        r_bot = S(sign * 5.65, 1.85, -27.55)
        cad.add_hollow_tube_segment(bm_rear, r_bot, r_top, 0.095, 0.078, segs=24)
        cad.add_hollow_tube_segment(bm_rear, r_top - Vector((0, 0, 0.010)), r_top + Vector((0, 0, 0.004)), 0.095, 0.028, segs=24)

    # Rear Upper Crossbeams & Wagon Trunk Deck Pan (Z_sim = -25.8 .. -35.8)
    for rcz in (-25.8, -29.4, -34.8):
        cad.add_beveled_box(bm_rear, S(0.0, 0.96, rcz), (0.94, 0.054, 0.042), bevel=0.005)
    cad.add_beveled_box(bm_rear, S(0.0, 0.84, -31.2), (1.06, 0.94, 0.010), bevel=0.003)

    # Recessed Circular Spare-Wheel Well Tub ("Zapaska Vannası" — ig01 02:40 & ig20 00:08!)
    tub_top = S(-0.35, 0.82, -32.2)
    tub_bot = S(-0.35, -0.14, -32.2)
    cad.add_hollow_tube_segment(bm_rear, tub_bot, tub_top, 0.315, 0.303, segs=40)
    cad.add_oriented_cylinder(bm_rear, tub_bot - Vector((0, 0, 0.010)), tub_bot + Vector((0, 0, 0.004)), 0.315, 0.315, segs=40)

    # Rear Crash Beam + Crush Mounts
    rcrash_pts = cad.catmull_rom_chain(
        [S(-5.95, 0.92, -36.05), S(-3.2, 0.92, -36.42), S(0.0, 0.92, -36.55), S(3.2, 0.92, -36.42), S(5.95, 0.92, -36.05)],
        samples_per_seg=8,
    )
    cad.sweep_profile_along_path(bm_rear, rcrash_pts, cad.profile_rounded_box(0.052, 0.082, 0.008), cap_ends=True)

    created.append(cad.new_mesh_obj("BIW_Rear_Wheelhouses_Trunk_SpareWell", bm_rear, col, "MAT_BIW_Ecoat"))

    # ==========================================================================
    # 6. 60L MOLDED SADDLE FUEL TANK, TWIN STEEL STRAPS & LEFT-REAR WHEELHOUSE FILLER/BREATHER PIPES (ig50!)
    # ==========================================================================
    bm_tank = bmesh.new()
    # Saddle-contoured 60L HDPE Fuel Tank tucked UNDER rear seat pan (Y_sim = -0.92, visible from underbody lift!)
    cad.add_beveled_box(bm_tank, S(-2.15, -0.92, -22.85), (0.36, 0.36, 0.155), bevel=0.032)
    cad.add_beveled_box(bm_tank, S(2.15, -0.92, -22.85), (0.36, 0.36, 0.155), bevel=0.032)
    cad.add_beveled_box(bm_tank, S(0.0, -0.64, -22.85), (0.36, 0.32, 0.095), bevel=0.024)
    # Left-rear (+X) wheelhouse fuel filler neck + twin breather pipes terminating cleanly at wheelhouse arch crown (ig50!)
    filler_pts = cad.catmull_rom_chain(
        [S(3.35, -0.65, -23.1), S(5.25, 0.35, -25.1), S(5.92, 1.95, -26.6)], 8
    )
    cad.sweep_profile_along_path(bm_tank, filler_pts, cad.profile_circle(0.021, 16), cap_ends=True)
    cad.add_oriented_cylinder(bm_tank, S(5.88, 1.92, -26.58), S(5.98, 2.02, -26.62), 0.034, 0.034, 20)
    breather_pts = cad.catmull_rom_chain(
        [S(3.25, -0.48, -23.0), S(5.15, 0.52, -25.0), S(5.84, 2.02, -26.5)], 8
    )
    cad.sweep_profile_along_path(bm_tank, breather_pts, cad.profile_circle(0.009, 12), cap_ends=True)
    created.append(cad.new_mesh_obj("Fuel_60L_SaddleTank_FillerNeck", bm_tank, col, "MAT_PA66_Black"))

    bm_straps = bmesh.new()
    for sx in (-2.15, 2.15):
        strap_pts = cad.catmull_rom_chain(
            [S(sx, -0.10, -20.95), S(sx, -1.75, -21.35), S(sx, -1.75, -24.35), S(sx, -0.05, -24.75)], 6
        )
        cad.sweep_profile_along_path(bm_straps, strap_pts, cad.profile_rounded_box(0.036, 0.005, 0.001), cap_ends=True)
    created.append(cad.new_mesh_obj("BIW_FuelTank_Steel_Straps", bm_straps, col, "MAT_Zinc_Silver"))

    bpy.context.view_layer.update()
    return {
        "phase": 1,
        "objects_created": [o.name for o in created],
        "total_verts": sum(len(o.data.vertices) for o in created),
        "total_Tris": sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in created),
    }
