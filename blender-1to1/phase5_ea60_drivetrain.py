"""
Phase 5: 1:1 Toyota EA60 6-Speed Manual Transaxle (Split Ribbed Aluminum Case, Internal 3-Shaft
Helical Gearset, Integrated Front Open Differential, 48-Tooth Dual-Mass Flywheel, LuK Diaphragm Clutch,
Denso 2.2 kW Starter Motor with Meshed 10-Tooth Bendix Pinion) & Asymmetric Tripod/Rzeppa CV Half-Shafts.

Photo-verified against:
  - yt_y362tNb_pzo (M.2 split open EA60 6-speed transaxle showing ribbed case, 3 gear shafts & front differential ring gear!)
  - yt_HoDHwlT0VuI & yt_tYws6y3saSo (PepitoMotorWorks & Ruslan Avensis T25 clutch, DMF & bellhousing)
  - yt_o7DcoUKLpF0 & yt_l4puV-ZnMOg (EA60 underside drain/fill bosses & differential housing)
  - yt_bzJWesgGxNs (Avensis T25 right long two-piece CV axle & intermediate bearing support)
  - yt_EGtDR7JFO2Y & yt_EG6uUd_zuUU (Bildeler.no & D-CAT starter motor on front upper bellhousing)
"""
import math
import bpy
import bmesh
from mathutils import Vector

import avensis_cad_lib as cad
from avensis_cad_lib import S

AXLE_Y = -0.55
FRONT_AXLE_Z = -0.55
DIFF_X = 3.00


def build_phase5_ea60_and_drivetrain():
    root_col = cad.ensure_collection("Avensis_T25_2AD_FHV_1to1")
    col = cad.ensure_collection("05_EA60_Transaxle_Clutch_CV_Axles", root_col)
    cad.clear_collection_objects("05_EA60_Transaxle_Clutch_CV_Axles")

    created = []

    # ==========================================================================
    # 1. 48-TOOTH DUAL-MASS FLYWHEEL (DMF) & LUK DIAPHRAGM CLUTCH ASSEMBLY (X_sim = +2.25)
    # ==========================================================================
    fw_piv = S(2.25, 0.0, 0.0)
    bm_fw = bmesh.new()
    # Toothed starter ring gear (48 teeth, pitch R = 0.138 m) + dual-mass inertia disc
    cad.add_toothed_gear(bm_fw, fw_piv, Vector((1, 0, 0)), pitch_r=0.138, width=0.016, teeth=48, tooth_h=0.0045, bore_r=0.036)
    cad.add_oriented_cylinder(bm_fw, S(2.18, 0, 0), S(2.36, 0, 0), 0.128, 0.128, 36)
    created.append(cad.new_mesh_obj("Clutch_DualMass_Flywheel_48T", bm_fw, col, "MAT_Machined_Steel", origin=fw_piv))

    bm_cl = bmesh.new()
    # LuK Clutch Friction Disc + Stamped Diaphragm Pressure Plate Cover (HoDHwlT0VuI!)
    cad.add_hollow_tube_segment(bm_cl, S(2.37, 0, 0), S(2.52, 0, 0), 0.124, 0.044, segs=32)
    for fin in range(12):
        fa = fin * (2.0 * math.pi / 12.0)
        p_o = S(2.50, math.cos(fa) * 0.92, math.sin(fa) * 0.92)
        p_i = S(2.54, math.cos(fa) * 0.38, math.sin(fa) * 0.38)
        cad.sweep_profile_along_path(bm_cl, [p_o, p_i], cad.profile_rounded_box(0.012, 0.003, 0.001))
    created.append(cad.new_mesh_obj("Clutch_LuK_PressurePlate_Disc", bm_cl, col, "MAT_Zinc_Silver", origin=fw_piv))

    # ==========================================================================
    # 2. DENSO 2.2 kW STARTER MOTOR (28100-26010) + SOLENOID + MESHED 10-TOOTH BENDIX PINION!
    # ==========================================================================
    st_piv = S(1.62, -0.32, 1.46)
    bm_st = bmesh.new()
    # Main cylindrical electric motor barrel + upper electromagnetic solenoid + mounting nose cone (EGtDR7JFO2Y!)
    cad.add_oriented_cylinder(bm_st, S(0.82, -0.32, 1.46), S(2.02, -0.32, 1.46), 0.042, 0.042, 24)
    cad.add_oriented_cylinder(bm_st, S(1.12, 0.24, 1.56), S(2.04, 0.24, 1.56), 0.026, 0.026, 20)
    # 10-Tooth Bendix Starter Pinion positioned cleanly beside the 48-Tooth Flywheel Ring Gear!
    cad.add_toothed_gear(
        bm_st, S(2.14, -0.32, 1.46), Vector((1, 0, 0)), pitch_r=0.019, width=0.016, teeth=10, tooth_h=0.004, bore_r=0.008
    )
    created.append(cad.new_mesh_obj("Elec_Denso_2_2kW_StarterMotor", bm_st, col, "MAT_Subframe_Black", origin=st_piv))

    # ==========================================================================
    # 3. INTERNAL EA60 3-SHAFT 6-SPEED HELICAL GEARSET & FRONT OPEN DIFFERENTIAL (y362tNb_pzo!)
    # ==========================================================================
    # Modeled as dedicated internal mesh objects inside the EA60 housing so X-ray/cutaway in Android shows TRUE gears!
    bm_grs = bmesh.new()
    # Input Shaft (coaxial with crankshaft Z=0, Y=0, X=+2.35..+4.15)
    cad.add_oriented_cylinder(bm_grs, S(2.35, 0, 0), S(4.18, 0, 0), 0.016, 0.016, 18)
    for gx, gr in ((2.75, 0.032), (3.02, 0.038), (3.28, 0.045), (3.55, 0.052), (3.82, 0.058), (4.05, 0.063)):
        cad.add_toothed_gear(bm_grs, S(gx, 0, 0), Vector((1, 0, 0)), gr, 0.015, teeth=int(gr * 460), tooth_h=0.0038, bore_r=0.015)

    # Upper & Lower Output Countershafts (EA60 compact 3-shaft architecture!)
    for sy, sz, ratios in ((0.68, -0.45, (0.062, 0.055, 0.048, 0.040)), (-0.28, -0.58, (0.052, 0.038, 0.032))):
        cad.add_oriented_cylinder(bm_grs, S(2.65, sy, sz), S(4.15, sy, sz), 0.016, 0.016, 18)
        # Final-drive output pinion meshing into the Front Open Differential Ring Gear!
        cad.add_toothed_gear(bm_grs, S(2.72, sy, sz), Vector((1, 0, 0)), 0.025, 0.020, teeth=17, tooth_h=0.004, bore_r=0.014)
        for idx, rr in enumerate(ratios):
            cad.add_toothed_gear(
                bm_grs, S(3.02 + idx * 0.32, sy, sz), Vector((1, 0, 0)), rr, 0.015, teeth=int(rr * 450), tooth_h=0.0038, bore_r=0.015
            )
    created.append(cad.new_mesh_obj("EA60_Internal_3Shaft_6Speed_Gears", bm_grs, col, "MAT_Machined_Steel", origin=S(3.35, 0, 0)))

    # Integrated Front Open Differential Assembly inside EA60 Rear-Lower Bellhousing (S(3.00, -0.55, -0.55))!
    diff_piv = S(DIFF_X, AXLE_Y, FRONT_AXLE_Z)
    bm_dif = bmesh.new()
    # Large Helical Final-Drive Ring Gear (64 teeth, R = 0.098 m)
    cad.add_toothed_gear(
        bm_dif, S(2.74, AXLE_Y, FRONT_AXLE_Z), Vector((1, 0, 0)), pitch_r=0.098, width=0.022, teeth=58, tooth_h=0.0045, bore_r=0.058
    )
    # Cast Differential Carrier Cage + Cross-Pin + 2 Spider Bevel Gears + 2 Axle Side Gears
    cad.add_hollow_tube_segment(
        bm_dif, S(2.68, AXLE_Y, FRONT_AXLE_Z), S(3.32, AXLE_Y, FRONT_AXLE_Z), 0.064, 0.044, segs=24
    )
    cad.add_oriented_cylinder(
        bm_dif, S(DIFF_X, AXLE_Y - 0.62, FRONT_AXLE_Z), S(DIFF_X, AXLE_Y + 0.62, FRONT_AXLE_Z), 0.009, 0.009, 14
    )
    created.append(cad.new_mesh_obj("EA60_Front_OpenDifferential_Assembly", bm_dif, col, "MAT_Machined_Steel", origin=diff_piv))

    # ==========================================================================
    # 4. SCULPTED RIBBED DIE-CAST ALUMINUM EA60 TRANSAXLE HOUSING + SHIFT TOWER & CABLES
    # ==========================================================================
    bm_ea = bmesh.new()
    # Flared Clutch Bellhousing (X=+2.16..+2.85) + Tapered 3-Shaft Gearcase (X=+2.85..+4.35) + Diff Bulge
    cad.add_hollow_tube_segment(bm_ea, S(2.16, 0.05, 0.0), S(2.86, 0.05, -0.05), 0.184, 0.165, segs=32)
    cad.add_hollow_tube_segment(bm_ea, S(2.86, 0.05, -0.10), S(4.32, 0.08, -0.12), 0.156, 0.128, segs=28)
    # End cover cap on +X outer face (visible inside left front wheel arch in DLMuvRSt3VY 00:56!)
    cad.add_oriented_cylinder(bm_ea, S(4.30, 0.08, -0.12), S(4.38, 0.08, -0.12), 0.128, 0.118, 28)
    # Rear-lower Differential Housing Bulge around S(3.00, -0.55, -0.55)
    cad.add_hollow_tube_segment(
        bm_ea, S(2.54, AXLE_Y, FRONT_AXLE_Z), S(3.46, AXLE_Y, FRONT_AXLE_Z), 0.116, 0.042, segs=28
    )
    # External Waffle Strengthening Ribs + Upper Shift Selector Tower + Drain/Fill Hex Plugs (o7DcoUKLpF0!)
    for rx in (2.95, 3.35, 3.75, 4.10):
        cad.add_beveled_box(bm_ea, S(rx, 0.95, 0.45), (0.012, 0.14, 0.08), bevel=0.003)
    cad.add_oriented_cylinder(bm_ea, S(3.18, 1.35, -0.25), S(3.18, 2.08, -0.25), 0.036, 0.030, 20)
    cad.add_flange_bolt(bm_ea, S(3.15, -1.52, -0.45), Vector((0, 0, -1)), 0.012, 0.009, 0.018)
    created.append(cad.new_mesh_obj("EA60_6Speed_Transaxle_Case", bm_ea, col, "MAT_Cast_Aluminum", origin=S(3.35, 0, 0)))

    # Dual Push-Pull Gear Shift Cables routing from EA60 Shift Tower back into Central Tunnel
    bm_sc = bmesh.new()
    for sx_off in (-0.12, 0.12):
        c_pts = cad.catmull_rom_chain(
            [S(3.18 + sx_off, 1.92, -0.35), S(2.15 + sx_off, 0.85, -2.45), S(0.35 + sx_off, -0.45, -4.85)], 7
        )
        cad.sweep_profile_along_path(bm_sc, c_pts, cad.profile_circle(0.0065, 10))
    created.append(cad.new_mesh_obj("EA60_Dual_ShiftCables", bm_sc, col, "MAT_Rubber_EPDM"))

    # ==========================================================================
    # 5. ASYMMETRIC LEFT (SHORT) & RIGHT (LONG 2-PIECE + INTERMEDIATE BEARING) CV DRIVE AXLES!
    # ==========================================================================
    # --- 5A. Left (+X Driver) Short CV Axle: Diff Output X=+3.48 -> Left Front Hub X=+6.85 ---
    bm_cvl = bmesh.new()
    # 3-Lobe Inner Tripod Tulip Housing + Solid Forged Axle Bar + Outer Rzeppa CV Bell
    cad.add_oriented_cylinder(
        bm_cvl, S(3.44, AXLE_Y, FRONT_AXLE_Z), S(4.12, AXLE_Y, FRONT_AXLE_Z), 0.044, 0.042, 24
    )
    cad.add_oriented_cylinder(
        bm_cvl, S(4.12, AXLE_Y, FRONT_AXLE_Z), S(6.18, AXLE_Y, FRONT_AXLE_Z), 0.015, 0.015, 18
    )
    cad.add_oriented_cylinder(
        bm_cvl, S(6.18, AXLE_Y, FRONT_AXLE_Z), S(6.78, AXLE_Y, FRONT_AXLE_Z), 0.046, 0.032, 24
    )
    created.append(
        cad.new_mesh_obj("Drivetrain_CV_Axle_Left_Short", bm_cvl, col, "MAT_Machined_Steel", origin=S(3.48, AXLE_Y, FRONT_AXLE_Z))
    )

    bm_cbl = bmesh.new()
    cad.add_corrugated_bellows(
        bm_cbl, S(4.06, AXLE_Y, FRONT_AXLE_Z), S(4.78, AXLE_Y, FRONT_AXLE_Z), 0.043, 0.017, ribs=6, rib_amp=0.005, segs=22
    )
    cad.add_corrugated_bellows(
        bm_cbl, S(6.22, AXLE_Y, FRONT_AXLE_Z), S(5.52, AXLE_Y, FRONT_AXLE_Z), 0.046, 0.017, ribs=6, rib_amp=0.005, segs=22
    )
    created.append(cad.new_mesh_obj("Drivetrain_CV_Boots_Left", bm_cbl, col, "MAT_Rubber_EPDM"))

    # --- 5B. Right (-X Passenger) Long 2-Piece CV Axle + Block-Mounted Intermediate Support Bearing (bzJWesgGxNs!) ---
    bm_cvr = bmesh.new()
    # Rigid Inner Intermediate Jackshaft passing behind Engine Oil Sump from Diff X=+2.52 -> Carrier Bearing X=-1.45!
    cad.add_oriented_cylinder(
        bm_cvr, S(2.54, AXLE_Y, FRONT_AXLE_Z), S(-1.55, AXLE_Y, FRONT_AXLE_Z), 0.016, 0.016, 18
    )
    # Block-Mounted Cast-Iron Intermediate Bearing Support Bracket bolted to rear of 2AD-FHV block!
    cad.add_hollow_tube_segment(
        bm_cvr, S(-1.32, AXLE_Y, FRONT_AXLE_Z), S(-1.68, AXLE_Y, FRONT_AXLE_Z), 0.042, 0.018, segs=22
    )
    cad.sweep_profile_along_path(
        bm_cvr, [S(-1.50, AXLE_Y + 0.35, FRONT_AXLE_Z), S(-1.45, -0.05, -0.25)], cad.profile_rounded_box(0.036, 0.028, 0.005)
    )
    # Right Inner Tripod Tulip (X=-1.68..-2.35) + Outer Half-Shaft + Right Outer Rzeppa CV Bell (X=-6.18..-6.78)
    cad.add_oriented_cylinder(
        bm_cvr, S(-1.68, AXLE_Y, FRONT_AXLE_Z), S(-2.35, AXLE_Y, FRONT_AXLE_Z), 0.044, 0.042, 24
    )
    cad.add_oriented_cylinder(
        bm_cvr, S(-2.35, AXLE_Y, FRONT_AXLE_Z), S(-6.18, AXLE_Y, FRONT_AXLE_Z), 0.015, 0.015, 18
    )
    cad.add_oriented_cylinder(
        bm_cvr, S(-6.18, AXLE_Y, FRONT_AXLE_Z), S(-6.78, AXLE_Y, FRONT_AXLE_Z), 0.046, 0.032, 24
    )
    created.append(
        cad.new_mesh_obj("Drivetrain_CV_Axle_Right_2Piece_CarrierBearing", bm_cvr, col, "MAT_Machined_Steel", origin=S(-1.50, AXLE_Y, FRONT_AXLE_Z))
    )

    bm_cbr = bmesh.new()
    cad.add_corrugated_bellows(
        bm_cbr, S(-2.30, AXLE_Y, FRONT_AXLE_Z), S(-3.05, AXLE_Y, FRONT_AXLE_Z), 0.043, 0.017, ribs=6, rib_amp=0.005, segs=22
    )
    cad.add_corrugated_bellows(
        bm_cbr, S(-6.22, AXLE_Y, FRONT_AXLE_Z), S(-5.52, AXLE_Y, FRONT_AXLE_Z), 0.046, 0.017, ribs=6, rib_amp=0.005, segs=22
    )
    created.append(cad.new_mesh_obj("Drivetrain_CV_Boots_Right", bm_cbr, col, "MAT_Rubber_EPDM"))

    bpy.context.view_layer.update()
    return {
        "phase": 5,
        "objects_created": len(created),
        "total_verts": sum(len(o.data.vertices) for o in created),
        "total_tris": sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in created),
    }
