"""
Phase 2: 1:1 Front H-Subframe, Stamped L-Arms (Vertical Rear Boss!), Top-Anchored MacPherson Struts,
ADT251 2.2 D-CAT 5x114.3 Steering Knuckles, 295mm Ventilated Front Brakes & Hydraulic Power Steering (HPS).

Photo-verified against:
  - DLMuvRSt3VY (95-frame T25 front teardown: 3-stud strut tower, ribbed piston dust boot, rear brake/ABS strut bracket,
    inboard sway-bar drop-link tab, 2-bolt knuckle clevis, vertical rear LCA compliance boss + underside vertical bolt/washer,
    upward-inserted tie-rod end with top castellated nut & bent cotter pin)
  - yt_nIG9Z6FX7LI & yt_cB7h1734egE (AUTODOC studio T25 front L-arm & anti-roll link)
  - yt_sdPD7Ssn9ec & yt_51HSJkioY-s (T25 D-4D cast steering knuckle & press-in wheel bearing)
  - yt_fNbBlxWWH0Y (T25 295mm D-CAT front floating brake calipers & carriers)
  - yt_0F5w3MwuTBY (T25 Diesel HPS hydraulic steering rack, boots & hydraulic hard lines)
"""
import math
import bpy
import bmesh
from mathutils import Vector

import avensis_cad_lib as cad
from avensis_cad_lib import S

FRONT_AXLE_Z = -0.55
AXLE_Y = -0.55
TRACK_HALF = 7.58


def build_phase2_front_suspension():
    root_col = cad.ensure_collection("Avensis_T25_2AD_FHV_1to1")
    col = cad.ensure_collection("02_Front_Suspension_HPS_Brakes", root_col)
    cad.clear_collection_objects("02_Front_Suspension_HPS_Brakes")

    created = []

    # ==========================================================================
    # 1. BOX-SECTION FRONT H-SUBFRAME ("PODRAMNIK") + TORQUE SPINE + 4 LONJERON TOWERS
    # ==========================================================================
    bm_sub = bmesh.new()
    # Front & Rear Crossbeams + Swept Left/Right Side Rails + Center Engine-Torque Spine
    f_beam = cad.catmull_rom_chain(
        [S(-4.92, -1.85, 1.85), S(-2.5, -1.85, 1.92), S(0.0, -1.85, 1.95), S(2.5, -1.85, 1.92), S(4.92, -1.85, 1.85)], 8
    )
    r_beam = cad.catmull_rom_chain(
        [S(-4.92, -1.85, -2.25), S(-2.5, -1.85, -2.18), S(0.0, -1.85, -2.15), S(2.5, -1.85, -2.18), S(4.92, -1.85, -2.25)], 8
    )
    cad.sweep_profile_along_path(bm_sub, f_beam, cad.profile_rounded_box(0.052, 0.042, 0.007))
    cad.sweep_profile_along_path(bm_sub, r_beam, cad.profile_rounded_box(0.058, 0.046, 0.007))

    spine = cad.catmull_rom_chain([S(0.12, -1.82, 1.92), S(0.15, -1.82, 0.0), S(0.20, -1.82, -2.12)], 8)
    cad.sweep_profile_along_path(bm_sub, spine, cad.profile_rounded_box(0.046, 0.038, 0.006))

    for sign in (-1.0, 1.0):
        s_rail = cad.catmull_rom_chain(
            [
                S(sign * 4.92, -1.85, 1.85),
                S(sign * 3.85, -1.62, 0.85),
                S(sign * 3.85, -1.62, -1.25),
                S(sign * 4.92, -1.85, -2.25),
            ],
            8,
        )
        cad.sweep_profile_along_path(bm_sub, s_rail, cad.profile_rounded_box(0.048, 0.044, 0.006))

        # 4 Vertical Subframe Mounting Columns bolting 0.00 mm FLUSH UP into BIW_Main_Lonjeron_Rails!
        cad.add_oriented_cylinder(bm_sub, S(sign * 4.92, -1.88, 1.85), S(sign * 4.92, 0.22, 1.85), 0.034, 0.028, 20)
        cad.add_oriented_cylinder(bm_sub, S(sign * 4.92, -1.88, -2.25), S(sign * 4.92, -0.02, -2.25), 0.036, 0.030, 20)

        # Front LCA Horizontal Double-Shear Clevis Bracket at S(sign*3.85, -1.48, FRONT_AXLE_Z + 0.82)
        cad.add_double_shear_clevis(
            bm_sub,
            S(sign * 3.85, -1.48, FRONT_AXLE_Z + 0.82),
            Vector((0, 1, 0)),
            Vector((sign, 0, 0)),
            width_ear_gap=0.048,
            ear_len=0.056,
            ear_h=0.050,
            plate_t=0.006,
        )

        # PHOTO-VERIFIED (DLMuvRSt3VY 00:48-00:54): Tall Vertical Cylindrical Steel Boss/Cup for Rear LCA Vertical Bushing!
        boss_bot = S(sign * 4.04, -1.32, FRONT_AXLE_Z - 1.28)
        boss_top = S(sign * 4.04, 0.18, FRONT_AXLE_Z - 1.28)
        cad.add_oriented_cylinder(bm_sub, boss_bot, boss_top, 0.040, 0.036, segs=24)

    created.append(cad.new_mesh_obj("Subframe_Front_HFrame", bm_sub, col, "MAT_Subframe_Black"))

    # Subframe Rubber Isolation Bushings & Gold Flange Bolts (incl. large underside vertical LCA bolt + washer!)
    bm_sub_hw = bmesh.new()
    bm_sub_rub = bmesh.new()
    for sign in (-1.0, 1.0):
        for bz, by in ((1.85, 0.18), (-2.25, -0.06)):
            cad.add_oriented_cylinder(bm_sub_rub, S(sign * 4.92, by - 0.16, bz), S(sign * 4.92, by + 0.16, bz), 0.037, 0.037, 20)
            cad.add_flange_bolt(bm_sub_hw, S(sign * 4.92, -1.89, bz), Vector((0, 0, -1)), 0.012, 0.011, 0.020)
        # Massive underside vertical LCA Rear Bushing retaining washer plate + M14 vertical bolt (DLMuvRSt3VY 00:50-00:53!)
        p_lca_rear = S(sign * 4.04, -1.66, FRONT_AXLE_Z - 1.28)
        cad.add_oriented_cylinder(bm_sub_hw, p_lca_rear - Vector((0, 0, 0.006)), p_lca_rear, 0.038, 0.038, 24)
        cad.add_flange_bolt(bm_sub_hw, p_lca_rear - Vector((0, 0, 0.006)), Vector((0, 0, -1)), 0.013, 0.012, 0.021)
        # Horizontal bolt for Front LCA bushing
        cad.add_flange_bolt(bm_sub_hw, S(sign * 3.85, -1.48, FRONT_AXLE_Z + 1.12), Vector((0, -1, 0)), 0.011, 0.010, 0.018)

    created.append(cad.new_mesh_obj("Subframe_Front_RubberBushings", bm_sub_rub, col, "MAT_Rubber_EPDM"))
    created.append(cad.new_mesh_obj("Subframe_Front_Hardware_Bolts", bm_sub_hw, col, "MAT_Zinc_Gold"))

    # ==========================================================================
    # 2. FRONT ANTI-ROLL SWAY BAR (25mm) + D-BUSHINGS & SADDLES
    # ==========================================================================
    bm_sway = bmesh.new()
    sway_pts = cad.catmull_rom_chain(
        [
            S(-6.38, -0.85, FRONT_AXLE_Z - 0.14),
            S(-5.15, -1.35, FRONT_AXLE_Z - 0.92),
            S(-4.05, -1.62, FRONT_AXLE_Z - 1.38),
            S(0.0, -1.62, FRONT_AXLE_Z - 1.38),
            S(4.05, -1.62, FRONT_AXLE_Z - 1.38),
            S(5.15, -1.35, FRONT_AXLE_Z - 0.92),
            S(6.38, -0.85, FRONT_AXLE_Z - 0.14),
        ],
        8,
    )
    cad.sweep_profile_along_path(bm_sway, sway_pts, cad.profile_circle(0.0125, 18))
    created.append(cad.new_mesh_obj("Susp_Front_AntiRoll_SwayBar", bm_sway, col, "MAT_Subframe_Black"))

    bm_sway_b = bmesh.new()
    for sign in (-1.0, 1.0):
        cad.add_beveled_box(bm_sway_b, S(sign * 3.15, -1.62, FRONT_AXLE_Z - 1.38), (0.042, 0.042, 0.038), bevel=0.006)
    created.append(cad.new_mesh_obj("Susp_Front_SwayBar_DBushings", bm_sway_b, col, "MAT_Rubber_EPDM"))

    # ==========================================================================
    # 3. LEFT (+X) & RIGHT (-X) STAMPED L-ARMS, MACPHERSON STRUTS, KNUCKLES & 295mm BRAKES
    # ==========================================================================
    for sign in (-1.0, 1.0):
        side = "L" if sign > 0 else "R"

        # --- 3A. Stamped L-Shaped Lower Control Arm (Pivoted at Inner Subframe Axis!) ---
        lca_pivot = S(sign * 3.85, -1.48, FRONT_AXLE_Z)
        bm_lca = bmesh.new()
        # Forward leg (from front horizontal bushing Z=+0.82 curving outward to lower ball joint X=±6.74, Z=0)
        fwd_leg = cad.catmull_rom_chain(
            [
                S(sign * 3.85, -1.48, FRONT_AXLE_Z + 0.82),
                S(sign * 4.85, -1.46, FRONT_AXLE_Z + 0.55),
                S(sign * 5.95, -1.42, FRONT_AXLE_Z + 0.20),
                S(sign * 6.74, -1.36, FRONT_AXLE_Z),
            ],
            7,
        )
        # Rearward leg (from outer ball joint curving inward-back to vertical rear compliance bushing X=±4.04, Z=-1.28)
        rear_leg = cad.catmull_rom_chain(
            [
                S(sign * 6.74, -1.36, FRONT_AXLE_Z),
                S(sign * 5.65, -1.44, FRONT_AXLE_Z - 0.55),
                S(sign * 4.58, -1.48, FRONT_AXLE_Z - 1.02),
                S(sign * 4.04, -1.48, FRONT_AXLE_Z - 1.28),
            ],
            7,
        )
        cad.sweep_profile_along_path(bm_lca, fwd_leg, cad.profile_rounded_box(0.056, 0.028, 0.006))
        cad.sweep_profile_along_path(bm_lca, rear_leg, cad.profile_rounded_box(0.064, 0.028, 0.006))
        # Central stamped web gusset between the two legs (AUTODOC nIG9Z6FX7LI!)
        cad.add_beveled_box(bm_lca, S(sign * 4.95, -1.46, FRONT_AXLE_Z - 0.16), (0.14, 0.11, 0.018), bevel=0.005)
        # Outer steel sleeves for Front Horizontal Bushing & Rear Vertical Compliance Bushing
        cad.add_oriented_cylinder(
            bm_lca, S(sign * 3.85, -1.48, FRONT_AXLE_Z + 0.60), S(sign * 3.85, -1.48, FRONT_AXLE_Z + 1.04), 0.022, 0.022, 20
        )
        cad.add_oriented_cylinder(
            bm_lca, S(sign * 4.04, -1.64, FRONT_AXLE_Z - 1.28), S(sign * 4.04, -1.32, FRONT_AXLE_Z - 1.28), 0.036, 0.036, 24
        )
        # Forged 3-bolt Lower Ball Joint ("Şarovoy") socket + tapered stud into Knuckle (DLMuvRSt3VY 01:26!)
        cad.add_oriented_cylinder(
            bm_lca, S(sign * 6.74, -1.42, FRONT_AXLE_Z), S(sign * 6.74, -1.10, FRONT_AXLE_Z), 0.022, 0.014, 18
        )
        created.append(
            cad.new_mesh_obj(f"Susp_Front_{side}_LowerControlArm", bm_lca, col, "MAT_Subframe_Black", origin=lca_pivot)
        )

        # --- 3B. Top-Anchored MacPherson Strut Assembly (11.2° Kingpin Tilt, 0.00mm Bolted into Strut Tower!) ---
        p_strut_top = S(sign * 5.92, 3.88, FRONT_AXLE_Z)
        p_strut_bot = S(sign * 6.62, 0.28, FRONT_AXLE_Z)
        strut_dir = (p_strut_bot - p_strut_top).normalized()

        # Upper Bearing Top Mount ("Opora") + 3 Triangular Gold Studs/Nuts + Central Piston Nut
        bm_top = bmesh.new()
        cad.add_oriented_cylinder(bm_top, p_strut_top - strut_dir * 0.022, p_strut_top + strut_dir * 0.006, 0.062, 0.058, 28)
        for si in range(3):
            ang = si * (2.0 * math.pi / 3.0) + 0.35
            stud_p = p_strut_top + Vector((math.cos(ang) * 0.044, math.sin(ang) * 0.044, 0.0))
            cad.add_flange_bolt(bm_top, stud_p + Vector((0, 0, 0.006)), Vector((0, 0, 1)), 0.007, 0.014, 0.011)
        cad.add_flange_bolt(bm_top, p_strut_top + Vector((0, 0, 0.004)), Vector((0, 0, 1)), 0.011, 0.012, 0.016)
        created.append(cad.new_mesh_obj(f"Susp_Front_{side}_Strut_TopMount", bm_top, col, "MAT_Zinc_Gold", origin=p_strut_top))

        # 6.5-Turn Progressive Helical Diesel Coil Spring + Factory Green/Red Paint Marks (ig50 00:59!)
        p_sp_top = p_strut_top + strut_dir * 0.032
        p_sp_bot = p_strut_top + strut_dir * 0.228
        bm_sp = bmesh.new()
        cad.add_helical_coil_spring(bm_sp, p_sp_top, p_sp_bot, coil_radius=0.056, wire_radius=0.0073, turns=6.5, pts_per_turn=20)
        created.append(cad.new_mesh_obj(f"Susp_Front_{side}_CoilSpring", bm_sp, col, "MAT_Spring_Black", origin=p_sp_top))

        # Ribbed Black Rubber Accordion Piston-Rod Dust Boot ("Pılnik" — DLMuvRSt3VY 00:40!)
        bm_boot = bmesh.new()
        cad.add_corrugated_bellows(
            bm_boot, p_strut_top + strut_dir * 0.042, p_strut_top + strut_dir * 0.205, 0.026, 0.031, ribs=8, rib_amp=0.0045, segs=22
        )
        created.append(cad.new_mesh_obj(f"Susp_Front_{side}_Strut_DustBoot", bm_boot, col, "MAT_Rubber_EPDM", origin=p_sp_top))

        # Lower KYB Damper Tube + Stamped Spring Perches + Double-Shear Knuckle Clevis + Rear Brake/ABS Bracket
        bm_dmp = bmesh.new()
        p_tube_top = p_strut_top + strut_dir * 0.195
        cad.add_oriented_cylinder(bm_dmp, p_tube_top, p_strut_bot, 0.026, 0.026, 28)
        # Upper & Lower Angled Spring Perches
        cad.add_oriented_cylinder(bm_dmp, p_sp_top - strut_dir * 0.010, p_sp_top + strut_dir * 0.005, 0.066, 0.048, 28)
        cad.add_oriented_cylinder(bm_dmp, p_sp_bot - strut_dir * 0.005, p_sp_bot + strut_dir * 0.014, 0.042, 0.068, 28)
        # Welded Lower Double-Shear Knuckle Clevis (clamps steering knuckle with 2 horizontal M14 bolts!)
        clevis_ctr = p_strut_bot - strut_dir * 0.036
        cad.add_double_shear_clevis(
            bm_dmp,
            clevis_ctr,
            Vector((0, 1, 0)),
            Vector((sign, 0, 0)),
            width_ear_gap=0.034,
            ear_len=0.058,
            ear_h=0.078,
            plate_t=0.006,
        )
        # PHOTO-VERIFIED (DLMuvRSt3VY 00:28-00:32): Welded Rear Brake-Hose & ABS Sensor Bracket on rear of damper tube!
        brk_tab = p_tube_top + strut_dir * 0.075 + Vector((0, 0.034, 0))
        cad.add_beveled_box(bm_dmp, brk_tab, (0.026, 0.038, 0.028), bevel=0.003)
        # Welded Inboard Sway-Bar Drop-Link Mounting Tab (DLMuvRSt3VY 00:22!)
        sway_tab = S(sign * 6.32, 1.56, FRONT_AXLE_Z - 0.14)
        cad.add_beveled_box(bm_dmp, sway_tab, (0.028, 0.026, 0.030), bevel=0.003)
        created.append(cad.new_mesh_obj(f"Susp_Front_{side}_Strut_DamperBody", bm_dmp, col, "MAT_Shock_KYB_Black", origin=p_strut_bot))

        # Vertical Ball-Joint Stabilizer Drop Link ("Stoyka" — DLMuvRSt3VY 01:20!)
        bm_link = bmesh.new()
        p_link_top = S(sign * 6.36, 1.56, FRONT_AXLE_Z - 0.14)
        p_link_bot = S(sign * 6.38, -0.85, FRONT_AXLE_Z - 0.14)
        cad.add_oriented_cylinder(bm_link, p_link_bot, p_link_top, 0.0055, 0.0055, 14)
        cad.add_oriented_cylinder(bm_link, p_link_top - Vector((sign * 0.018, 0, 0)), p_link_top + Vector((sign * 0.012, 0, 0)), 0.013, 0.013, 16)
        cad.add_oriented_cylinder(bm_link, p_link_bot - Vector((sign * 0.018, 0, 0)), p_link_bot + Vector((sign * 0.012, 0, 0)), 0.013, 0.013, 16)
        created.append(cad.new_mesh_obj(f"Susp_Front_{side}_SwayBar_DropLink", bm_link, col, "MAT_Subframe_Black", origin=p_link_top))

        # --- 3C. Cast-Iron Steering Knuckle ("Kulak"), Dust Shield, 295mm Floating Caliper & Flexible Brake Hose ---
        knuckle_pivot = S(sign * 6.82, AXLE_Y, FRONT_AXLE_Z)
        bm_knk = bmesh.new()
        # Central press-in wheel-bearing housing barrel (sdPD7Ssn9ec!)
        cad.add_hollow_tube_segment(
            bm_knk, S(sign * 6.64, AXLE_Y, FRONT_AXLE_Z), S(sign * 7.06, AXLE_Y, FRONT_AXLE_Z), 0.056, 0.032, segs=28
        )
        # Upper vertical neck clamping inside MacPherson 2-bolt clevis
        neck_pts = cad.catmull_rom_chain(
            [S(sign * 6.78, AXLE_Y + 0.42, FRONT_AXLE_Z), S(sign * 6.68, 0.18, FRONT_AXLE_Z), S(sign * 6.60, 0.68, FRONT_AXLE_Z)], 5
        )
        cad.sweep_profile_along_path(bm_knk, neck_pts, cad.profile_rounded_box(0.030, 0.044, 0.005))
        # Lower gooseneck descending to Lower Ball Joint ("Şarovoy") under outer CV boot!
        low_pts = cad.catmull_rom_chain(
            [S(sign * 6.80, AXLE_Y - 0.42, FRONT_AXLE_Z), S(sign * 6.75, -1.16, FRONT_AXLE_Z)], 4
        )
        cad.sweep_profile_along_path(bm_knk, low_pts, cad.profile_rounded_box(0.036, 0.038, 0.006))
        # Rear Steering Tie-Rod Arm projecting backward to S(sign*6.57, -0.78, -1.39)
        arm_pts = cad.catmull_rom_chain(
            [S(sign * 6.76, AXLE_Y - 0.12, FRONT_AXLE_Z - 0.36), S(sign * 6.57, -0.78, -1.39)], 5
        )
        cad.sweep_profile_along_path(bm_knk, arm_pts, cad.profile_rounded_box(0.030, 0.026, 0.005))
        cad.add_oriented_cylinder(bm_knk, S(sign * 6.57, -0.88, -1.39), S(sign * 6.57, -0.68, -1.39), 0.020, 0.020, 18)
        created.append(cad.new_mesh_obj(f"Susp_Front_{side}_SteeringKnuckle", bm_knk, col, "MAT_Cast_Iron", origin=knuckle_pivot))

        # 2 M14 Horizontal Knuckle-to-Strut Bolts + Lower Ball-Joint Nut
        bm_khw = bmesh.new()
        for bz_h in (0.34, 0.62):
            cad.add_oriented_cylinder(
                bm_khw, S(sign * 6.61, bz_h, FRONT_AXLE_Z - 0.28), S(sign * 6.61, bz_h, FRONT_AXLE_Z + 0.28), 0.0075, 0.0075, 12
            )
            cad.add_flange_bolt(bm_khw, S(sign * 6.61, bz_h, FRONT_AXLE_Z + 0.28), Vector((0, -1, 0)), 0.012, 0.010, 0.018)
        created.append(cad.new_mesh_obj(f"Susp_Front_{side}_Knuckle_Bolts", bm_khw, col, "MAT_Zinc_Gold", origin=knuckle_pivot))

        # Stamped Brake Dust Splash Shield (inboard of 295mm rotor)
        bm_shld = bmesh.new()
        cad.add_hollow_tube_segment(
            bm_shld, S(sign * 7.08, AXLE_Y, FRONT_AXLE_Z), S(sign * 7.11, AXLE_Y, FRONT_AXLE_Z), 0.154, 0.062, segs=36
        )
        created.append(cad.new_mesh_obj(f"Brake_Front_{side}_DustShield", bm_shld, col, "MAT_Subframe_Black", origin=knuckle_pivot))

        # Photo-Verified Sculpted C-Bridge 295mm Floating Brake Caliper + Twin Finger Claws + Carrier Bracket (fNbBlxWWH0Y!)
        bm_cal = bmesh.new()
        # Curved outer C-bridge straddling the 295mm rotor perimeter + twin outboard finger claws + inboard piston pot!
        for claw_ang in (0.14, 0.40):
            ca_y = math.sin(claw_ang)
            ca_z = math.cos(claw_ang)
            c_in = S(sign * 6.96, AXLE_Y + ca_y * 1.18, FRONT_AXLE_Z + ca_z * 1.18)
            c_top = S(sign * 7.22, AXLE_Y + ca_y * 1.56, FRONT_AXLE_Z + ca_z * 1.56)
            c_out = S(sign * 7.46, AXLE_Y + ca_y * 1.20, FRONT_AXLE_Z + ca_z * 1.20)
            cad.sweep_profile_along_path(
                bm_cal, cad.catmull_rom_chain([c_in, c_top, c_out], 5), cad.profile_rounded_box(0.032, 0.024, 0.005)
            )
        # Carrier torque bracket arc + inboard hydraulic 57mm piston cylinder barrel + twin slide-pin barrels + bleeder nipple
        arc_pts = [
            S(sign * 7.22, AXLE_Y + math.sin(a) * 1.52, FRONT_AXLE_Z + math.cos(a) * 1.52)
            for a in (-0.02, 0.14, 0.27, 0.40, 0.56)
        ]
        cad.sweep_profile_along_path(bm_cal, cad.catmull_rom_chain(arc_pts, 4), cad.profile_rounded_box(0.062, 0.020, 0.004))
        p_pis = S(sign * 6.90, AXLE_Y + 0.34, FRONT_AXLE_Z + 1.16)
        cad.add_oriented_cylinder(bm_cal, p_pis, p_pis + Vector((sign * 0.046, 0, 0)), 0.034, 0.032, 24)
        for g_ang in (0.02, 0.52):
            gp = S(sign * 6.92, AXLE_Y + math.sin(g_ang) * 1.32, FRONT_AXLE_Z + math.cos(g_ang) * 1.32)
            cad.add_oriented_cylinder(bm_cal, gp, gp + Vector((sign * 0.052, 0, 0)), 0.011, 0.011, 14)
        created.append(cad.new_mesh_obj(f"Brake_Front_{side}_Caliper_295mm", bm_cal, col, "MAT_Brake_Caliper_Silver", origin=knuckle_pivot))

        # Flexible EPDM Brake Hose + ABS Wheel-Speed Sensor Wire routed through Rear Strut Bracket!
        bm_hose = bmesh.new()
        hose_pts = cad.catmull_rom_chain(
            [
                S(sign * 5.25, 1.85, FRONT_AXLE_Z - 1.15),
                S(sign * 6.32, 1.45, FRONT_AXLE_Z - 0.35),
                S(sign * 6.72, 0.45, FRONT_AXLE_Z + 0.42),
                S(sign * 6.96, AXLE_Y + 0.35, FRONT_AXLE_Z + 1.15),
            ],
            7,
        )
        cad.sweep_profile_along_path(bm_hose, hose_pts, cad.profile_circle(0.0055, 10))
        created.append(cad.new_mesh_obj(f"Brake_Front_{side}_FlexHose_ABSLine", bm_hose, col, "MAT_Rubber_EPDM", origin=knuckle_pivot))

        # --- 3D. Rotating 295mm Ventilated Brake Rotor (36 Vanes!) + 5x114.3 Hub Flange (ADT251 Exact!) ---
        hub_pivot = S(sign * 7.22, AXLE_Y, FRONT_AXLE_Z)
        bm_rot = bmesh.new()
        cad.add_ventilated_rotor(
            bm_rot,
            hub_pivot,
            Vector((sign, 0, 0)),
            outer_r=0.1475,  # Exact 295.0 mm OD!
            inner_r=0.088,
            hat_r=0.081,
            hat_depth=0.032,
            total_thick=0.028,
            vanes=36,
        )
        # 5x114.3 mm Wheel Studs (R_pcd = 0.05715 m) + Central 30mm CV Axle Spindle Nut
        for li in range(5):
            la = li * (2.0 * math.pi / 5.0)
            stud_base = hub_pivot + Vector((sign * 0.032, math.cos(la) * 0.05715, math.sin(la) * 0.05715))
            cad.add_oriented_cylinder(bm_rot, stud_base, stud_base + Vector((sign * 0.024, 0, 0)), 0.006, 0.006, 12)
        cad.add_flange_bolt(bm_rot, hub_pivot + Vector((sign * 0.032, 0, 0)), Vector((sign, 0, 0)), 0.016, 0.018, 0.022)
        created.append(
            cad.new_mesh_obj(f"Brake_Front_{side}_Rotor295mm_Hub5x114", bm_rot, col, "MAT_Machined_Steel", origin=hub_pivot)
        )

    # ==========================================================================
    # 4. ADT251 HYDRAULIC POWER STEERING (HPS) RACK, COLUMN, U-JOINTS, HARD LINES & COTTER-PINNED TIE RODS
    # ==========================================================================
    bm_rack = bmesh.new()
    # Cast-aluminum HPS rack cylinder housing on rear subframe crossmember S(0, -1.16, -2.05)
    cad.add_oriented_cylinder(bm_rack, S(-3.85, -1.16, -2.05), S(3.85, -1.16, -2.05), 0.024, 0.024, 24)
    # LHD (+X) Rotary Hydraulic Pinion Valve Tower
    cad.add_oriented_cylinder(bm_rack, S(3.25, -1.30, -2.05), S(3.28, -0.58, -2.25), 0.026, 0.023, 20)
    # 2 Subframe Mounting Clamps
    for sx in (-2.55, 2.55):
        cad.add_beveled_box(bm_rack, S(sx, -1.42, -2.05), (0.042, 0.048, 0.068), bevel=0.006)
    # Intermediate Steering Shaft + Dual Forged Universal Joints ("Kardançik") + Column Tube
    for uj in (S(3.28, -0.52, -2.25), S(3.36, 2.15, -4.45)):
        cad.add_beveled_box(bm_rack, uj, (0.028, 0.032, 0.038), bevel=0.005)
    col_pts = cad.catmull_rom_chain([S(3.28, -0.52, -2.25), S(3.36, 2.15, -4.45), S(3.45, 5.10, -7.80)], 8)
    cad.sweep_profile_along_path(bm_rack, col_pts, cad.profile_circle(0.012, 16))
    created.append(cad.new_mesh_obj("Steering_HPS_Rack_Column", bm_rack, col, "MAT_Cast_Aluminum"))

    # HPS Hydraulic High-Pressure & Return Hard Lines (from -X Engine HPS Pump to +X Pinion Valve!)
    bm_hps = bmesh.new()
    for off_y, r_l in ((0.0, 0.0045), (-0.12, 0.0050)):
        line_pts = cad.catmull_rom_chain(
            [
                S(-2.35, 0.34, -0.78),
                S(-2.35, -0.95 + off_y, -1.92),
                S(0.0, -1.02 + off_y, -1.98),
                S(3.18, -0.88 + off_y, -2.05),
            ],
            8,
        )
        cad.sweep_profile_along_path(bm_hps, line_pts, cad.profile_circle(r_l, 10))
    created.append(cad.new_mesh_obj("Steering_HPS_Hydraulic_Lines", bm_hps, col, "MAT_Zinc_Gold"))

    # Ribbed Steering Rack Accordion Boots + Inner/Outer Tie Rods + Upward Stud & Top Cotter Pin ("Şplint"!)
    for sign in (-1.0, 1.0):
        side = "L" if sign > 0 else "R"
        bm_rb = bmesh.new()
        cad.add_corrugated_bellows(
            bm_rb, S(sign * 3.78, -1.16, -2.05), S(sign * 4.72, -1.08, -1.92), 0.025, 0.013, ribs=7, rib_amp=0.004, segs=20
        )
        created.append(cad.new_mesh_obj(f"Steering_{side}_RackBoot", bm_rb, col, "MAT_Rubber_EPDM"))

        tie_piv = S(sign * 4.72, -1.08, -1.92)
        p_knk_arm = S(sign * 6.57, -0.90, -1.39)
        bm_tr = bmesh.new()
        cad.add_oriented_cylinder(bm_tr, tie_piv, p_knk_arm, 0.0075, 0.0085, 14)
        # Outer Tie-Rod Forged Socket inserting UPWARD into Knuckle Rear Steering Arm (DLMuvRSt3VY 01:19-01:25!)
        cad.add_oriented_cylinder(bm_tr, p_knk_arm - Vector((0, 0, 0.016)), p_knk_arm + Vector((0, 0, 0.026)), 0.016, 0.010, 16)
        # Top Castellated Nut + Bent Steel Cotter Pin ("Şplint") above knuckle ear!
        top_nut = S(sign * 6.57, -0.66, -1.39)
        cad.add_flange_bolt(bm_tr, top_nut, Vector((0, 0, 1)), 0.009, 0.010, 0.012)
        cad.add_oriented_cylinder(bm_tr, top_nut + Vector((-0.014, 0, 0.007)), top_nut + Vector((0.014, 0, 0.007)), 0.0016, 0.0016, 8)
        created.append(cad.new_mesh_obj(f"Steering_{side}_TieRod_CotterPinned", bm_tr, col, "MAT_Subframe_Black", origin=tie_piv))

    bpy.context.view_layer.update()
    return {
        "phase": 2,
        "objects_created": len(created),
        "total_verts": sum(len(o.data.vertices) for o in created),
        "total_tris": sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in created),
    }
