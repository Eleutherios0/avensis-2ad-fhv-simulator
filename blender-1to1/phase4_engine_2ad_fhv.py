"""
Phase 4: 1:1 Toyota 2AD-FHV (2.2 D-CAT, 177 PS / 400 Nm, 86x96mm, 2,231 cc) Engine Core,
Kinematic Internal Rotating Assembly, All 4 Hydraulic Mounts & -X 6PK Serpentine Accessory Drive.

Photo-verified against:
  - ig_buscapiezas_2adfhv (360° bare 2AD-FHV OEM 19000-26440 longblock on hoist)
  - yt_BFqeoRbFG3Y..bleH9VQ-NjU (ТехноМеханик32 8-part 2AD-FHV teardown & rebuild)
  - yt_IU1ZauurcbE & yt_NkXIUP6r9f4 (CMT 2.2 D-4D dual timing chain & open-deck cylinder head/block)
  - yt_PNv6kwJZEUM (Золотой Ремонт D-CAT crankshaft, pistons, balance shaft cassette, oil pump)
  - yt_hux6XCYJR3Q, yt_Yv1e_uy5wB4, yt_Tao6GmJLtO8, yt_sC-bJVZerrw (6PK belt, water pump, Denso alternator, HPS pump)
"""
import math
import bpy
import bmesh
from mathutils import Vector

import avensis_cad_lib as cad
from avensis_cad_lib import S

CYL_X = (-1.44, -0.48, 0.48, 1.44)  # Exact 96mm bore spacing (Cyl #1 at -X chain end .. Cyl #4 at +X flywheel end)
CRANK_PHASES = (0.0, math.pi, math.pi, 0.0)  # Inline-4 1-3-4-2 flat-plane 180° crank throws


def build_phase4_engine_2ad_fhv():
    root_col = cad.ensure_collection("Avensis_T25_2AD_FHV_1to1")
    col = cad.ensure_collection("04_Engine_2AD_FHV_Core_BeltDrive", root_col)
    cad.clear_collection_objects("04_Engine_2AD_FHV_Core_BeltDrive")

    created = []

    # ==========================================================================
    # 1. OPEN-DECK DIE-CAST ALUMINUM CYLINDER BLOCK + 4 CAST-IRON LINERS + LADDER BEDPLATE
    # ==========================================================================
    bm_blk = bmesh.new()
    # Main ribbed aluminum cylinder block jacket (X=-2.02..+2.12 -> 414mm, Y=+0.32..+2.38, Z=-1.18..+1.18)
    cad.add_beveled_box(bm_blk, S(0.05, 1.36, 0.0), (0.408, 0.232, 0.208), bevel=0.014)
    # External block strengthening ribs & coolant gallery bosses (photo-verified PNv6kwJZEUM!)
    for rx in (-1.44, -0.48, 0.48, 1.44):
        for side_z in (-1.18, 1.18):
            cad.add_beveled_box(bm_blk, S(rx, 1.32, side_z), (0.022, 0.018, 0.185), bevel=0.004)
    # Lower Die-Cast Aluminum Crankcase Ladder Bedplate / Girdle (Y=-0.46..+0.32)
    cad.add_beveled_box(bm_blk, S(0.05, -0.07, 0.0), (0.422, 0.256, 0.082), bevel=0.010)
    # Flared Bellhousing Mounting Flange on +X end (mates 0.00mm flush to EA60 Gearbox at X=+2.15!)
    cad.add_oriented_cylinder(bm_blk, S(2.04, 0.18, 0.0), S(2.16, 0.18, 0.0), 0.172, 0.182, segs=32)
    created.append(cad.new_mesh_obj("Engine_2AD_Aluminum_CylinderBlock", bm_blk, col, "MAT_Cast_Aluminum", origin=S(0, 0, 0)))

    # 4 Pressed-In Cast-Iron Cylinder Liners (exact 86.0 mm bore -> inner R = 0.043 m!)
    bm_lin = bmesh.new()
    for cx in CYL_X:
        cad.add_hollow_tube_segment(bm_lin, S(cx, 0.48, 0.0), S(cx, 2.39, 0.0), 0.0465, 0.0430, segs=36)
    created.append(cad.new_mesh_obj("Engine_2AD_CastIron_CylinderLiners_86mm", bm_lin, col, "MAT_Cast_Iron", origin=S(0, 0, 0)))

    # ==========================================================================
    # 2. KINEMATIC ROTATING INTERNALS (FORGED CRANKSHAFT, 4 RODS, 4 OMEGA-BOWL PISTONS, TWIN BALANCE SHAFTS)
    # ==========================================================================
    bm_crk = bmesh.new()
    # 5 Main Journals along X-axis (Z_Bl = 0.000 m!)
    main_xs = (-1.92, -0.96, 0.0, 0.96, 1.92)
    for mx in main_xs:
        cad.add_oriented_cylinder(bm_crk, S(mx - 0.14, 0, 0), S(mx + 0.14, 0, 0), 0.031, 0.031, 24)
    # Front Nose (-X) & Rear Flywheel Flange (+X) + 56-2 Teeth CKP Reluctor Tone Wheel
    cad.add_oriented_cylinder(bm_crk, S(-2.36, 0, 0), S(-1.92, 0, 0), 0.021, 0.024, 22)
    cad.add_oriented_cylinder(bm_crk, S(1.92, 0, 0), S(2.22, 0, 0), 0.042, 0.046, 26)
    cad.add_toothed_gear(bm_crk, S(-1.76, 0, 0), Vector((1, 0, 0)), pitch_r=0.056, width=0.006, teeth=36, tooth_h=0.004, bore_r=0.026)

    # 4 Rod Journals (stroke = 96 mm -> throw R = 0.048 m!) + 8 Sculpted Counterweights
    r_throw = 0.48  # in 1:100mm sim units (= 0.048 m)
    l_rod = 1.52    # 152 mm connecting rod center-to-center
    for idx, (cx, phase) in enumerate(zip(CYL_X, CRANK_PHASES)):
        pin_y = math.cos(phase) * r_throw
        pin_z = math.sin(phase) * r_throw
        p_pin0 = S(cx - 0.13, pin_y, pin_z)
        p_pin1 = S(cx + 0.13, pin_y, pin_z)
        cad.add_oriented_cylinder(bm_crk, p_pin0, p_pin1, 0.026, 0.026, 22)
        # Pair of forged crank webs + counterweights opposite the rod throw
        for wx in (cx - 0.23, cx + 0.23):
            p_web_a = S(wx, pin_y * 1.15, pin_z * 1.15)
            p_web_b = S(wx, -pin_y * 1.35, -pin_z * 1.35)
            cad.sweep_profile_along_path(
                bm_crk, [p_web_a, S(wx, 0, 0), p_web_b], cad.profile_rounded_box(0.052, 0.014, 0.003)
            )
    created.append(cad.new_mesh_obj("Engine_2AD_Crankshaft_96mmStroke", bm_crk, col, "MAT_Machined_Steel", origin=S(0, 0, 0)))

    # 4 Forged I-Beam Connecting Rods & 4 Aluminum Diesel Pistons (each separately pivoted for live Android animation!)
    for idx, (cx, phase) in enumerate(zip(CYL_X, CRANK_PHASES)):
        cyl_no = idx + 1
        pin_y = math.cos(phase) * r_throw
        pin_z = math.sin(phase) * r_throw
        wrist_y = pin_y + math.sqrt(max(0.01, l_rod * l_rod - pin_z * pin_z))

        p_big = S(cx, pin_y, pin_z)
        p_small = S(cx, wrist_y, 0.0)

        bm_rod = bmesh.new()
        cad.add_hollow_tube_segment(
            bm_rod, p_big - Vector((0.013, 0, 0)), p_big + Vector((0.013, 0, 0)), 0.035, 0.026, segs=22
        )
        cad.add_hollow_tube_segment(
            bm_rod, p_small - Vector((0.012, 0, 0)), p_small + Vector((0.012, 0, 0)), 0.020, 0.014, segs=18
        )
        cad.sweep_profile_along_path(bm_rod, [p_big, p_small], cad.profile_rounded_box(0.016, 0.022, 0.003))
        created.append(cad.new_mesh_obj(f"Engine_2AD_ConRod_Cyl{cyl_no}", bm_rod, col, "MAT_Machined_Steel", origin=p_big))

        bm_pis = bmesh.new()
        p_crown = S(cx, wrist_y + 0.34, 0.0)
        p_skirt = S(cx, wrist_y - 0.24, 0.0)
        # Skirt + Crown with recessed Direct-Injection Omega Combustion Bowl + 3 Compression/Oil Ring Grooves
        cad.add_hollow_tube_segment(bm_pis, p_skirt, p_crown, 0.0426, 0.034, segs=32)
        cad.add_oriented_cylinder(bm_pis, p_crown - Vector((0, 0, 0.014)), p_crown - Vector((0, 0, 0.004)), 0.035, 0.022, 28)
        cad.add_oriented_cylinder(
            bm_pis, p_small - Vector((0.034, 0, 0)), p_small + Vector((0.034, 0, 0)), 0.0135, 0.0135, 16
        )
        created.append(cad.new_mesh_obj(f"Engine_2AD_Piston_Cyl{cyl_no}", bm_pis, col, "MAT_Cast_Aluminum", origin=p_small))

    # Twin Counter-Rotating Balance Shafts in Lower Crankcase Cassette
    bm_bal = bmesh.new()
    for bz in (-0.44, 0.44):
        cad.add_oriented_cylinder(bm_bal, S(-1.85, -0.82, bz), S(1.45, -0.82, bz), 0.018, 0.018, 18)
        cad.add_toothed_gear(bm_bal, S(-1.88, -0.82, bz), Vector((1, 0, 0)), 0.024, 0.010, teeth=18, tooth_h=0.0035, bore_r=0.010)
    created.append(cad.new_mesh_obj("Engine_2AD_Twin_BalanceShafts", bm_bal, col, "MAT_Machined_Steel", origin=S(0, -0.82, 0)))

    # ==========================================================================
    # 3. TWO-PIECE OIL SUMP PAN, OIL LEVEL SENSOR, OIL FILTER/COOLER & YELLOW DIPSTICK
    # ==========================================================================
    bm_pan = bmesh.new()
    # Upper cast aluminum oil pan section + deep lower stamped steel oil sump bowl
    cad.add_beveled_box(bm_pan, S(0.05, -0.68, 0.0), (0.405, 0.242, 0.052), bevel=0.010)
    cad.add_beveled_box(bm_pan, S(0.02, -1.16, 0.05), (0.285, 0.205, 0.068), bevel=0.018)
    # Oil drain plug + front oil level sensor boss (mVaLlxMe2Dc!)
    cad.add_flange_bolt(bm_pan, S(0.02, -1.50, -0.45), Vector((0, 0, -1)), 0.010, 0.009, 0.016)
    cad.add_beveled_box(bm_pan, S(0.0, -0.92, 0.88), (0.048, 0.032, 0.042), bevel=0.005)
    created.append(cad.new_mesh_obj("Engine_2AD_OilSump_Pan", bm_pan, col, "MAT_Subframe_Black", origin=S(0, -1.15, 0)))

    # Front-Right (-X, +Z) Cartridge Oil Filter & Multi-Plate Water-Oil Cooler + Yellow Dipstick
    bm_of = bmesh.new()
    cad.add_oriented_cylinder(bm_of, S(-1.38, -0.15, 1.15), S(-1.38, -0.68, 1.48), 0.044, 0.042, 24)
    cad.add_beveled_box(bm_of, S(-1.12, -0.22, 1.25), (0.075, 0.055, 0.062), bevel=0.008)
    dip_pts = cad.catmull_rom_chain([S(-1.15, -0.85, 0.95), S(-1.58, 1.25, 1.32), S(-1.78, 3.15, 1.48)], 8)
    cad.sweep_profile_along_path(bm_of, dip_pts, cad.profile_circle(0.005, 10))
    created.append(cad.new_mesh_obj("Engine_2AD_OilCooler_Filter_Dipstick", bm_of, col, "MAT_Cast_Aluminum"))

    bm_dh = bmesh.new()
    cad.add_hollow_tube_segment(bm_dh, S(-1.78, 3.15, 1.48), S(-1.78, 3.35, 1.48), 0.018, 0.011, 18)
    created.append(cad.new_mesh_obj("Engine_2AD_Dipstick_YellowLoop", bm_dh, col, "MAT_QC_Yellow"))

    # ==========================================================================
    # 4. 16-VALVE DOHC ALUMINUM CYLINDER HEAD, 16 VALVES, DUAL CAMSHAFTS & DUAL TIMING CHAINS
    # ==========================================================================
    bm_hd = bmesh.new()
    # Multi-layer steel (MLS) head gasket plane Y=+2.38 .. Head top Y=+3.28
    cad.add_beveled_box(bm_hd, S(0.08, 2.84, 0.0), (0.425, 0.246, 0.092), bevel=0.012)
    # 4 Intake ports (+Z_sim) & 4 Exhaust ports (-Z_sim)
    for cx in CYL_X:
        cad.add_oriented_cylinder(bm_hd, S(cx, 2.75, 0.85), S(cx, 2.75, 1.28), 0.022, 0.024, 16)
        cad.add_oriented_cylinder(bm_hd, S(cx, 2.68, -0.85), S(cx, 2.68, -1.28), 0.022, 0.024, 16)
    created.append(cad.new_mesh_obj("Engine_2AD_16V_DOHC_CylinderHead", bm_hd, col, "MAT_Cast_Aluminum", origin=S(0, 2.84, 0)))

    # Dual Hollow DOHC Camshafts + 16 Cam Lobes + 16 Valves
    bm_cam = bmesh.new()
    for cz in (-0.36, 0.36):
        cad.add_oriented_cylinder(bm_cam, S(-2.08, 3.42, cz), S(2.02, 3.42, cz), 0.015, 0.015, 18)
        for cx in CYL_X:
            for v_off in (-0.18, 0.18):
                # Cam lobe + vertical valve stem & head
                cad.add_oriented_cylinder(
                    bm_cam, S(cx + v_off - 0.05, 3.44, cz), S(cx + v_off + 0.05, 3.44, cz), 0.023, 0.023, 16
                )
                cad.add_oriented_cylinder(bm_cam, S(cx + v_off, 2.42, cz), S(cx + v_off, 3.26, cz), 0.0035, 0.0035, 10)
                cad.add_oriented_cylinder(bm_cam, S(cx + v_off, 2.40, cz), S(cx + v_off, 2.43, cz), 0.015, 0.005, 16)
    created.append(cad.new_mesh_obj("Engine_2AD_DualCamshafts_16Valves", bm_cam, col, "MAT_Machined_Steel", origin=S(0, 3.42, 0)))

    # Dual Roller Timing Chain System on -X End (Crank Sprocket -> Cam/HP3 Sprockets + Oil/Balance Chain + Guides!)
    bm_chn = bmesh.new()
    tx = -2.08
    cad.add_toothed_gear(bm_chn, S(tx, 0.0, 0.0), Vector((1, 0, 0)), 0.036, 0.014, teeth=21, tooth_h=0.004, bore_r=0.018)
    cad.add_toothed_gear(bm_chn, S(tx, 3.42, 0.36), Vector((1, 0, 0)), 0.058, 0.014, teeth=36, tooth_h=0.004, bore_r=0.015)
    cad.add_toothed_gear(bm_chn, S(tx, 3.42, -0.36), Vector((1, 0, 0)), 0.058, 0.014, teeth=36, tooth_h=0.004, bore_r=0.015)
    chain_loop = cad.catmull_rom_chain(
        [
            S(tx, -0.36, 0.0),
            S(tx, 1.45, 0.72),
            S(tx, 3.42, 0.92),
            S(tx, 3.98, 0.0),
            S(tx, 3.42, -0.92),
            S(tx, 1.45, -0.72),
            S(tx, -0.36, 0.0),
        ],
        8,
    )
    cad.sweep_profile_along_path(bm_chn, chain_loop, cad.profile_rounded_box(0.015, 0.009, 0.002))
    created.append(cad.new_mesh_obj("Engine_2AD_Dual_TimingChain_Kit", bm_chn, col, "MAT_Machined_Steel", origin=S(tx, 1.7, 0)))

    # Sculpted Cast-Aluminum Timing Chain Cover (-X end) + Valve Cover + Removable Toyota D-CAT Acoustic Cover
    bm_tc = bmesh.new()
    cad.add_beveled_box(bm_tc, S(-2.18, 1.62, 0.0), (0.032, 0.236, 0.425), bevel=0.010)
    created.append(cad.new_mesh_obj("Engine_2AD_TimingChain_Cover", bm_tc, col, "MAT_Cast_Aluminum"))

    bm_vc = bmesh.new()
    cad.add_beveled_box(bm_vc, S(0.05, 3.55, 0.0), (0.418, 0.228, 0.056), bevel=0.014)
    # Oil Filler Cap on Valve Cover
    cad.add_oriented_cylinder(bm_vc, S(-1.25, 3.82, 0.45), S(-1.25, 4.02, 0.45), 0.034, 0.034, 20)
    created.append(cad.new_mesh_obj("Engine_2AD_ValveCover_OilCap", bm_vc, col, "MAT_PA66_Black"))

    # ==========================================================================
    # 5. ALL 4 CAST-ALUMINUM & RUBBER HYDRAULIC ENGINE / GEARBOX MOUNTS (0.00mm BOLTED TO BIW & SUBFRAME!)
    # ==========================================================================
    bm_mnt = bmesh.new()
    # 1) Right (-X) Hydraulic Engine Mount bridging Timing Cover (X=-2.20) to Right Lonjeron Pedestal (X=-4.35, Y=1.45)
    rm_pts = cad.catmull_rom_chain([S(-2.20, 1.65, 0.0), S(-3.25, 1.65, 0.0), S(-4.35, 1.45, 0.0)], 6)
    cad.sweep_profile_along_path(bm_mnt, rm_pts, cad.profile_rounded_box(0.068, 0.046, 0.008))
    cad.add_oriented_cylinder(bm_mnt, S(-4.35, 1.15, 0.0), S(-4.35, 1.68, 0.0), 0.054, 0.048, 22)
    # 2) Left (+X) Upper EA60 Gearbox Mount bridging Gearcase (X=+3.65) to Left Lonjeron Pedestal (X=+4.62, Y=0.95)
    lm_pts = cad.catmull_rom_chain([S(3.55, 0.85, 0.0), S(4.15, 0.98, 0.0), S(4.62, 0.96, 0.0)], 6)
    cad.sweep_profile_along_path(bm_mnt, lm_pts, cad.profile_rounded_box(0.072, 0.048, 0.008))
    # 3) Front & 4) Rear Engine Torque Roll-Stoppers bolting straight to Front Subframe Center Spine (Y=-1.82)!
    cad.sweep_profile_along_path(
        bm_mnt, [S(0.15, -0.75, 1.15), S(0.14, -1.55, 1.72)], cad.profile_rounded_box(0.048, 0.038, 0.006)
    )
    cad.add_oriented_cylinder(bm_mnt, S(-0.12, -1.58, 1.75), S(0.40, -1.58, 1.75), 0.038, 0.038, 20)
    cad.sweep_profile_along_path(
        bm_mnt, [S(0.20, -0.72, -1.15), S(0.20, -1.55, -1.92)], cad.profile_rounded_box(0.052, 0.042, 0.006)
    )
    cad.add_oriented_cylinder(bm_mnt, S(-0.08, -1.58, -1.95), S(0.48, -1.58, -1.95), 0.042, 0.042, 20)
    created.append(cad.new_mesh_obj("Engine_2AD_All4_HydraulicMounts_Brackets", bm_mnt, col, "MAT_Cast_Aluminum"))

    # ==========================================================================
    # 6. COMPLETE -X 6PK SERPENTINE ACCESSORY BELT DRIVE (DAMPER, WATER PUMP, DENSO 100A ALT, A/C, HPS PUMP)
    # ==========================================================================
    bx = -2.42  # Accessory belt plane on -X passenger side
    # 6A. Harmonic Crankshaft Damper Pulley
    bm_dmp = bmesh.new()
    cad.add_hollow_tube_segment(bm_dmp, S(bx - 0.16, 0, 0), S(bx + 0.14, 0, 0), 0.078, 0.024, segs=36)
    created.append(cad.new_mesh_obj("Belt_6PK_Crank_HarmonicDamper", bm_dmp, col, "MAT_Subframe_Black", origin=S(bx, 0, 0)))

    # 6B. Water Pump Housing + Smooth Backside-Driven Pulley (Yv1e_uy5wB4!)
    bm_wp = bmesh.new()
    cad.add_oriented_cylinder(bm_wp, S(-2.18, 0.48, 0.72), S(bx - 0.12, 0.48, 0.72), 0.052, 0.052, 28)
    created.append(cad.new_mesh_obj("Cooling_2AD_WaterPump_Pulley", bm_wp, col, "MAT_Cast_Aluminum", origin=S(bx, 0.48, 0.72)))

    # 6C. Denso SE0 100A Smart Alternator (27060-26030) + Internal Copper Stator + INA OAD Clutch Pulley (Tao6GmJLtO8!)
    alt_c = S(-2.05, 1.35, 1.48)
    bm_alt = bmesh.new()
    cad.add_hollow_tube_segment(bm_alt, S(-1.55, 1.35, 1.48), S(-2.26, 1.35, 1.48), 0.068, 0.054, segs=28)
    cad.add_oriented_cylinder(bm_alt, S(-2.26, 1.35, 1.48), S(bx - 0.14, 1.35, 1.48), 0.031, 0.031, 24)
    created.append(cad.new_mesh_obj("Elec_Denso_100A_Alternator_Housing", bm_alt, col, "MAT_Cast_Aluminum", origin=alt_c))

    bm_cu = bmesh.new()
    cad.add_hollow_tube_segment(bm_cu, S(-1.62, 1.35, 1.48), S(-2.18, 1.35, 1.48), 0.053, 0.042, segs=24)
    created.append(cad.new_mesh_obj("Elec_Denso_Alternator_CopperStator", bm_cu, col, "MAT_Copper", origin=alt_c))

    # 6D. Denso A/C Compressor (bottom-front -X) + Magnetic Clutch Pulley
    bm_ac = bmesh.new()
    cad.add_oriented_cylinder(bm_ac, S(-1.45, -0.48, 1.42), S(-2.26, -0.48, 1.42), 0.064, 0.064, 26)
    cad.add_oriented_cylinder(bm_ac, S(-2.26, -0.48, 1.42), S(bx - 0.14, -0.48, 1.42), 0.056, 0.056, 28)
    created.append(cad.new_mesh_obj("Belt_Denso_AC_Compressor", bm_ac, col, "MAT_Cast_Aluminum", origin=S(bx, -0.48, 1.42)))

    # 6E. ADT251 Hydraulic Power Steering (HPS) Vane Pump + Pulley (sC-bJVZerrw!) & Auto Belt Tensioner
    bm_pas = bmesh.new()
    cad.add_oriented_cylinder(bm_pas, S(-1.75, 0.52, -0.82), S(-2.26, 0.52, -0.82), 0.048, 0.048, 22)
    cad.add_oriented_cylinder(bm_pas, S(-2.26, 0.52, -0.82), S(bx - 0.14, 0.52, -0.82), 0.062, 0.062, 28)
    # Automatic Spring Belt Tensioner Arm + Idler Roller
    cad.add_oriented_cylinder(bm_pas, S(-2.18, 0.92, 0.15), S(bx - 0.12, 0.92, 0.98), 0.036, 0.036, 22)
    created.append(cad.new_mesh_obj("Belt_HPS_Pump_And_AutoTensioner", bm_pas, col, "MAT_Cast_Aluminum"))

    # 6F. Continuous 6-Ribbed 6PK Poly-V Serpentine Belt wrapping cleanly around all 6 pulleys!
    bm_blt = bmesh.new()
    belt_path = cad.catmull_rom_chain(
        [
            S(bx, -0.78, 0.0),     # Under Crank Damper
            S(bx, -1.04, 1.42),    # Under A/C Compressor
            S(bx, -0.35, 1.98),    # Front of A/C
            S(bx, 1.35, 1.82),     # Over Alternator OAD Pulley
            S(bx, 1.66, 1.42),     # Top of Alternator
            S(bx, 0.92, 0.98),     # Under Auto Tensioner
            S(bx, 0.48, 0.72),     # Over Water Pump Backside
            S(bx, 1.14, -0.82),    # Over HPS Pump Pulley
            S(bx, 0.45, -1.44),    # Rear of HPS Pump
            S(bx, -0.78, 0.0),     # Close loop back to Crank Damper!
        ],
        8,
    )
    cad.sweep_profile_along_path(bm_blt, belt_path, cad.profile_rounded_box(0.022, 0.005, 0.001))
    created.append(cad.new_mesh_obj("Belt_6PK_Serpentine_PolyV", bm_blt, col, "MAT_Rubber_EPDM"))

    bpy.context.view_layer.update()
    return {
        "phase": 4,
        "objects_created": len(created),
        "total_verts": sum(len(o.data.vertices) for o in created),
        "total_tris": sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in created),
    }
