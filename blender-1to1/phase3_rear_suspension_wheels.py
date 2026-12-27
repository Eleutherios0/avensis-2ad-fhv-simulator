"""
Phase 3: 1:1 Rear 4-Link Double-Wishbone Independent Suspension (IRS), Box-Section Rear Subframe,
Photo-Verified Coaxial Rear Coil-Over Shock+Spring, ADT251 5x114.3 280mm Drum-in-Hat Rear Brakes,
Mechanical Handbrake Cables & All 4 Sculpted OEM Avensis T25 Facelift Alloy Wheels + Radial Tires.

Photo-verified against:
  - ig20 (@nusretkaryagdi58 T25 rear underbody: straight lower arm with yellow QC mark, eccentric cam bolt, toe link)
  - yt_HaQPCL6F_aM (Bildeler.no studio T25 2003-2008 coaxial rear shock+spring unit)
  - yt_7lwrEhDm2BQ (MB T25 rear shock/spring & lower arm)
  - yt_eYfNpWpvAQA (MB Avensis 2.2 D-CAT 5x114.3 rear hub carrier, 4-link joints & internal drum-in-hat parking brake)
  - yt_RoEBI66N2ls (AUTODOC studio T25 rear brake disc & caliper)
  - yt_kQTO0sjBCws (Toyota rear subframe 4-point chassis mounting)
"""
import math
import bpy
import bmesh
from mathutils import Vector

import avensis_cad_lib as cad
from avensis_cad_lib import S

FRONT_AXLE_Z = -0.55
REAR_AXLE_Z = -27.55
AXLE_Y = -0.55
TRACK_HALF = 7.58
TIRE_RADIUS = 0.316  # 205/55 R16 -> 632 mm OD
TIRE_WIDTH = 0.205
RIM_RADIUS = 0.2032  # 16" rim


def build_sculpted_wheel_and_tire(name_prefix: str, center: Vector, is_left: bool, col: bpy.types.Collection) -> list[bpy.types.Object]:
    """Build 1:1 sculpted radial treaded tire + OEM Avensis T25 Facelift 5-twin-spoke alloy wheel (5x114.3)."""
    out_sign = 1.0 if is_left else -1.0
    out_objs = []

    # 1. Contoured Radial Tire with Sidewall Bulge, Shoulder Radius & 36 Sculpted Tread Blocks
    bm_tire = bmesh.new()
    # Cross-section profile revolved 64 segments around X-axis
    hw = TIRE_WIDTH * 0.5
    r_bead = RIM_RADIUS - 0.004
    r_shld = TIRE_RADIUS - 0.014
    r_crown = TIRE_RADIUS
    prof_xr = [
        (-hw * 0.84, r_bead),
        (-hw * 0.98, r_bead + 0.036),
        (-hw * 1.03, (r_bead + r_shld) * 0.52),  # Sidewall bulge
        (-hw * 0.95, r_shld),
        (-hw * 0.62, r_crown - 0.002),
        (-hw * 0.24, r_crown),
        (hw * 0.24, r_crown),
        (hw * 0.62, r_crown - 0.002),
        (hw * 0.95, r_shld),
        (hw * 1.03, (r_bead + r_shld) * 0.52),
        (hw * 0.98, r_bead + 0.036),
        (hw * 0.84, r_bead),
        (hw * 0.74, r_bead - 0.006),
        (-hw * 0.74, r_bead - 0.006),
    ]
    segs = 64
    rings = []
    for s in range(segs):
        a = 2.0 * math.pi * s / segs
        ca, sa = math.cos(a), math.sin(a)
        ring = [bm_tire.verts.new(center + Vector((px, ca * pr, sa * pr))) for px, pr in prof_xr]
        rings.append(ring)
    m = len(prof_xr)
    for s in range(segs):
        r0, r1 = rings[s], rings[(s + 1) % segs]
        for j in range(m):
            jn = (j + 1) % m
            bm_tire.faces.new((r0[j], r0[jn], r1[jn], r1[j]))

    # Raised circumferential shoulder tread blocks (36 blocks x 2 rows) for clear rotation cues on Android!
    for s in range(36):
        a = 2.0 * math.pi * s / 36.0
        n_rad = Vector((0.0, math.cos(a), math.sin(a)))
        t_dir = Vector((0.0, -math.sin(a), math.cos(a)))
        for row_x in (-hw * 0.52, hw * 0.52):
            blk_c = center + Vector((row_x, 0, 0)) + n_rad * (r_crown + 0.0015)
            p0 = blk_c - t_dir * 0.016
            p1 = blk_c + t_dir * 0.016
            cad.add_oriented_cylinder(bm_tire, p0, p1, 0.0045, 0.0045, segs=6)

    out_objs.append(cad.new_mesh_obj(f"{name_prefix}_Tire_205_55R16", bm_tire, col, "MAT_Tire_Carbon", origin=center))

    # 2. Sculpted OEM Avensis T25 Facelift 5-Twin-Spoke (10-Spoke) Alloy Wheel + Barrel + 5x114.3 Lug Nuts
    bm_rim = bmesh.new()
    # Stepped alloy rim barrel
    cad.add_hollow_tube_segment(
        bm_rim,
        center - Vector((hw * 0.80, 0, 0)),
        center + Vector((hw * 0.80, 0, 0)),
        RIM_RADIUS,
        RIM_RADIUS - 0.011,
        segs=48,
    )
    # Outer & inner rim bead flanges
    for side_f in (-1.0, 1.0):
        fx = side_f * hw * 0.80
        cad.add_hollow_tube_segment(
            bm_rim,
            center + Vector((fx - 0.006, 0, 0)),
            center + Vector((fx + 0.006, 0, 0)),
            RIM_RADIUS + 0.010,
            RIM_RADIUS - 0.010,
            segs=48,
        )
    # Center 5x114.3 Hub Mounting Pad + Toyota Center Cap Boss
    face_x = out_sign * 0.056
    cad.add_hollow_tube_segment(
        bm_rim, center + Vector((out_sign * 0.012, 0, 0)), center + Vector((face_x, 0, 0)), 0.078, 0.032, segs=32
    )
    cad.add_oriented_cylinder(
        bm_rim, center + Vector((face_x - out_sign * 0.006, 0, 0)), center + Vector((face_x + out_sign * 0.008, 0, 0)), 0.033, 0.031, 24
    )
    # 5 Pairs of Sculpted Concave Twin Spokes (10 spokes total — exact Avensis T25 D-CAT OEM wheel!)
    spoke_prof = cad.profile_rounded_box(0.022, 0.016, bevel=0.004)
    for k in range(5):
        base_ang = k * (2.0 * math.pi / 5.0)
        for sub_off in (-0.165, 0.165):
            a_in = base_ang + sub_off * 0.72
            a_out = base_ang + sub_off * 1.05
            p_in = center + Vector((face_x - out_sign * 0.004, math.cos(a_in) * 0.068, math.sin(a_in) * 0.068))
            p_mid = center + Vector((face_x + out_sign * 0.014, math.cos((a_in + a_out) * 0.5) * 0.132, math.sin((a_in + a_out) * 0.5) * 0.132))
            p_out = center + Vector((face_x + out_sign * 0.006, math.cos(a_out) * (RIM_RADIUS - 0.008), math.sin(a_out) * (RIM_RADIUS - 0.008)))
            sp_pts = cad.catmull_rom_chain([p_in, p_mid, p_out], 5)
            cad.sweep_profile_along_path(bm_rim, sp_pts, spoke_prof)
        # Chrome 5x114.3 Lug Nut seated between spoke pairs
        lug_p = center + Vector((face_x - out_sign * 0.004, math.cos(base_ang) * 0.05715, math.sin(base_ang) * 0.05715))
        cad.add_flange_bolt(bm_rim, lug_p, Vector((out_sign, 0, 0)), 0.010, 0.015, 0.013)

    out_objs.append(cad.new_mesh_obj(f"{name_prefix}_AlloyRim_5x114", bm_rim, col, "MAT_Alloy_Silver", origin=center))
    return out_objs


def build_phase3_rear_suspension_and_wheels():
    root_col = cad.ensure_collection("Avensis_T25_2AD_FHV_1to1")
    col = cad.ensure_collection("03_Rear_Suspension_Brakes_Wheels", root_col)
    cad.clear_collection_objects("03_Rear_Suspension_Brakes_Wheels")

    created = []

    # ==========================================================================
    # 1. BOX-SECTION REAR DOUBLE-WISHBONE SUBFRAME (100% FWD — NO REAR DIFF!)
    # ==========================================================================
    bm_rsub = bmesh.new()
    rf_beam = cad.catmull_rom_chain(
        [S(-4.22, -1.02, REAR_AXLE_Z + 1.48), S(0.0, -1.06, REAR_AXLE_Z + 1.54), S(4.22, -1.02, REAR_AXLE_Z + 1.48)], 8
    )
    rr_beam = cad.catmull_rom_chain(
        [S(-4.22, -1.02, REAR_AXLE_Z - 1.48), S(0.0, -1.06, REAR_AXLE_Z - 1.54), S(4.22, -1.02, REAR_AXLE_Z - 1.48)], 8
    )
    cad.sweep_profile_along_path(bm_rsub, rf_beam, cad.profile_rounded_box(0.048, 0.042, 0.006))
    cad.sweep_profile_along_path(bm_rsub, rr_beam, cad.profile_rounded_box(0.048, 0.042, 0.006))

    for sign in (-1.0, 1.0):
        # Sculpted Side Bridge rising to Upper Camber Wishbone Mount Tower!
        s_br = cad.catmull_rom_chain(
            [
                S(sign * 4.15, -1.02, REAR_AXLE_Z + 1.48),
                S(sign * 3.82, -0.42, REAR_AXLE_Z + 0.55),
                S(sign * 3.92, 0.18, REAR_AXLE_Z - 0.08),
                S(sign * 3.82, -0.42, REAR_AXLE_Z - 0.72),
                S(sign * 4.15, -1.02, REAR_AXLE_Z - 1.48),
            ],
            8,
        )
        cad.sweep_profile_along_path(bm_rsub, s_br, cad.profile_rounded_box(0.050, 0.046, 0.006))
        # 4 Subframe Isolation Bushings bolting flush to BIW Rear Drop Bosses
        for z_off in (-1.48, 1.48):
            cad.add_oriented_cylinder(
                bm_rsub, S(sign * 4.15, -1.16, REAR_AXLE_Z + z_off), S(sign * 4.15, -0.78, REAR_AXLE_Z + z_off), 0.038, 0.038, 20
            )
        # Inner Clevises for Straight Lower Transverse Arm (with Eccentric Cam Bolt!) & Parallel Toe Link
        cad.add_double_shear_clevis(
            bm_rsub, S(sign * 2.85, -1.10, REAR_AXLE_Z), Vector((0, 1, 0)), Vector((sign, 0, 0)), 0.046, 0.052, 0.046, 0.005
        )
        cad.add_double_shear_clevis(
            bm_rsub, S(sign * 3.15, -1.08, REAR_AXLE_Z + 1.12), Vector((0, 1, 0)), Vector((sign, 0, 0)), 0.042, 0.048, 0.042, 0.005
        )

    created.append(cad.new_mesh_obj("Subframe_Rear_DoubleWishbone_Crossmember", bm_rsub, col, "MAT_Subframe_Black"))

    # Rear 19mm Anti-Roll Sway Bar
    bm_rsway = bmesh.new()
    rsway_pts = cad.catmull_rom_chain(
        [
            S(-5.95, -1.16, REAR_AXLE_Z + 0.65),
            S(-3.95, -1.24, REAR_AXLE_Z + 1.52),
            S(0.0, -1.24, REAR_AXLE_Z + 1.52),
            S(3.95, -1.24, REAR_AXLE_Z + 1.52),
            S(5.95, -1.16, REAR_AXLE_Z + 0.65),
        ],
        8,
    )
    cad.sweep_profile_along_path(bm_rsway, rsway_pts, cad.profile_circle(0.0095, 14))
    created.append(cad.new_mesh_obj("Susp_Rear_AntiRoll_SwayBar", bm_rsway, col, "MAT_Subframe_Black"))

    # ==========================================================================
    # 2. LEFT (+X) & RIGHT (-X) 4-LINK REAR DOUBLE-WISHBONE, COAXIAL COIL-OVER & DRUM-IN-HAT BRAKES
    # ==========================================================================
    for sign in (-1.0, 1.0):
        side = "L" if sign > 0 else "R"

        # --- 2A. Straight Stamped 3-Hole Lower Transverse Control Arm + Eccentric Cam Bolt (ig20 & yt_7lwrEhDm2BQ!) ---
        p_low_in = S(sign * 2.85, -1.10, REAR_AXLE_Z)
        p_low_out = S(sign * 6.62, -1.04, REAR_AXLE_Z)
        bm_rlow = bmesh.new()
        cad.sweep_profile_along_path(
            bm_rlow, cad.catmull_rom_chain([p_low_in, p_low_out], 6), cad.profile_rounded_box(0.048, 0.040, 0.006)
        )
        # Lower shock-eye clevis welded at X_sim = ±6.14
        cad.add_double_shear_clevis(
            bm_rlow, S(sign * 6.14, -0.96, REAR_AXLE_Z), Vector((0, 1, 0)), Vector((0, 0, 1)), 0.036, 0.042, 0.038, 0.005
        )
        created.append(cad.new_mesh_obj(f"Susp_Rear_{side}_LowerTransverseArm", bm_rlow, col, "MAT_Subframe_Black", origin=p_low_in))

        # Inner Eccentric Alignment Cam Bolt + Washer & Factory Yellow QC Mark (ig20 00:09!)
        bm_cam = bmesh.new()
        cad.add_oriented_cylinder(bm_cam, p_low_in - Vector((0, 0.028, 0)), p_low_in + Vector((0, 0.028, 0)), 0.018, 0.018, 20)
        cad.add_flange_bolt(bm_cam, p_low_in + Vector((0, 0.028, 0)), Vector((0, 1, 0)), 0.010, 0.010, 0.015)
        created.append(cad.new_mesh_obj(f"Susp_Rear_{side}_EccentricCamBolt", bm_cam, col, "MAT_Zinc_Silver", origin=p_low_in))

        bm_qc = bmesh.new()
        cad.add_beveled_box(bm_qc, S(sign * 4.55, -1.07, REAR_AXLE_Z - 0.25), (0.028, 0.004, 0.018), bevel=0.001)
        created.append(cad.new_mesh_obj(f"Susp_Rear_{side}_FactoryQC_Mark", bm_qc, col, "MAT_QC_Yellow", origin=p_low_in))

        # --- 2B. Wide U-Shaped Rear Upper Camber Wishbone (Coaxial Coil-Over Passes Cleanly Through Its Center!) ---
        p_up_in = S(sign * 3.92, 0.18, REAR_AXLE_Z)
        bm_rup = bmesh.new()
        # Front & Rear curved arms forming a wide horseshoe U-window around the coaxial spring at X=±5.85, Z=REAR_AXLE_Z!
        u_fwd = cad.catmull_rom_chain(
            [
                S(sign * 3.92, 0.18, REAR_AXLE_Z + 0.58),
                S(sign * 5.45, 0.22, REAR_AXLE_Z + 0.78),
                S(sign * 6.55, 0.14, REAR_AXLE_Z + 0.12),
            ],
            7,
        )
        u_rear = cad.catmull_rom_chain(
            [
                S(sign * 3.92, 0.18, REAR_AXLE_Z - 0.58),
                S(sign * 5.45, 0.22, REAR_AXLE_Z - 0.78),
                S(sign * 6.55, 0.14, REAR_AXLE_Z - 0.12),
            ],
            7,
        )
        cad.sweep_profile_along_path(bm_rup, u_fwd, cad.profile_rounded_box(0.032, 0.028, 0.005))
        cad.sweep_profile_along_path(bm_rup, u_rear, cad.profile_rounded_box(0.032, 0.028, 0.005))
        cad.add_oriented_cylinder(bm_rup, S(sign * 6.58, 0.02, REAR_AXLE_Z), S(sign * 6.58, 0.22, REAR_AXLE_Z), 0.020, 0.014, 16)
        created.append(cad.new_mesh_obj(f"Susp_Rear_{side}_UpperWishbone_U", bm_rup, col, "MAT_Subframe_Black", origin=p_up_in))

        # --- 2C. Parallel Rear Toe-Control Link with Hex Turnbuckle Adjuster ---
        p_toe_in = S(sign * 3.15, -1.08, REAR_AXLE_Z + 1.12)
        p_toe_out = S(sign * 6.56, -0.82, REAR_AXLE_Z + 0.96)
        bm_toe = bmesh.new()
        cad.add_oriented_cylinder(bm_toe, p_toe_in, p_toe_out, 0.008, 0.008, 12)
        mid_t = (p_toe_in + p_toe_out) * 0.5
        t_dir = (p_toe_out - p_toe_in).normalized()
        cad.add_oriented_cylinder(bm_toe, mid_t - t_dir * 0.055, mid_t + t_dir * 0.055, 0.013, 0.013, 6)  # Hex sleeve!
        created.append(cad.new_mesh_obj(f"Susp_Rear_{side}_ToeControlLink", bm_toe, col, "MAT_Zinc_Silver", origin=p_toe_in))

        # --- 2D. Forward Longitudinal Rear Trailing Arm (Bolted into BIW Floorpan Pocket S(±6.55,-0.62,-23.27)!) ---
        p_tr_fwd = S(sign * 6.55, -0.62, -23.27)
        p_tr_aft = S(sign * 6.66, -0.58, REAR_AXLE_Z - 0.12)
        bm_trail = bmesh.new()
        tr_pts = cad.catmull_rom_chain([p_tr_fwd, S(sign * 6.52, -0.76, -25.4), p_tr_aft], 8)
        cad.sweep_profile_along_path(bm_trail, tr_pts, cad.profile_rounded_box(0.030, 0.052, 0.006))
        cad.add_oriented_cylinder(bm_trail, p_tr_fwd - Vector((0.026, 0, 0)), p_tr_fwd + Vector((0.026, 0, 0)), 0.024, 0.024, 20)
        created.append(cad.new_mesh_obj(f"Susp_Rear_{side}_TrailingArm", bm_trail, col, "MAT_Subframe_Black", origin=p_tr_fwd))

        # --- 2E. Photo-Verified Coaxial Rear Coil-Over Shock + 7.5-Turn Spring (Bildeler.no HaQPCL6F_aM!) ---
        p_sh_top = S(sign * 5.65, 2.38, REAR_AXLE_Z)
        p_sh_bot = S(sign * 6.14, -0.96, REAR_AXLE_Z)
        sh_dir = (p_sh_bot - p_sh_top).normalized()

        bm_rsp = bmesh.new()
        cad.add_helical_coil_spring(
            bm_rsp, p_sh_top + sh_dir * 0.025, p_sh_top + sh_dir * 0.228, coil_radius=0.045, wire_radius=0.0064, turns=7.5, pts_per_turn=18
        )
        created.append(cad.new_mesh_obj(f"Susp_Rear_{side}_CoaxialSpring", bm_rsp, col, "MAT_Spring_Black", origin=p_sh_top))

        bm_rsh = bmesh.new()
        cad.add_corrugated_bellows(
            bm_rsh, p_sh_top + sh_dir * 0.035, p_sh_top + sh_dir * 0.165, 0.019, 0.022, ribs=7, rib_amp=0.003, segs=18
        )
        cad.add_oriented_cylinder(bm_rsh, p_sh_top + sh_dir * 0.155, p_sh_bot, 0.020, 0.020, 22)
        # Upper & Lower Spring Perches + Bottom Bushing Eye
        cad.add_oriented_cylinder(bm_rsh, p_sh_top + sh_dir * 0.012, p_sh_top + sh_dir * 0.026, 0.054, 0.046, 24)
        cad.add_oriented_cylinder(bm_rsh, p_sh_top + sh_dir * 0.225, p_sh_top + sh_dir * 0.238, 0.034, 0.052, 24)
        cad.add_oriented_cylinder(bm_rsh, p_sh_bot - Vector((0, 0.018, 0)), p_sh_bot + Vector((0, 0.018, 0)), 0.018, 0.018, 18)
        created.append(cad.new_mesh_obj(f"Susp_Rear_{side}_CoaxialShock", bm_rsh, col, "MAT_Shock_KYB_Black", origin=p_sh_bot))

        # --- 2F. Cast Rear 4-Ear Hub Carrier, Rear Caliper & 280mm 5x114.3 Drum-in-Hat Rotor (eYfNpWpvAQA!) ---
        rhub_piv = S(sign * 6.82, AXLE_Y, REAR_AXLE_Z)
        bm_rcar = bmesh.new()
        cad.add_hollow_tube_segment(
            bm_rcar, S(sign * 6.64, AXLE_Y, REAR_AXLE_Z), S(sign * 7.04, AXLE_Y, REAR_AXLE_Z), 0.052, 0.026, segs=26
        )
        for target_pt in (
            S(sign * 6.58, 0.08, REAR_AXLE_Z),
            S(sign * 6.62, -1.04, REAR_AXLE_Z),
            S(sign * 6.56, -0.82, REAR_AXLE_Z + 0.96),
        ):
            cad.sweep_profile_along_path(
                bm_rcar, cad.catmull_rom_chain([rhub_piv, target_pt], 4), cad.profile_rounded_box(0.028, 0.030, 0.005)
            )
        # Backing plate / Drum-in-hat dust shield
        cad.add_hollow_tube_segment(
            bm_rcar, S(sign * 7.05, AXLE_Y, REAR_AXLE_Z), S(sign * 7.08, AXLE_Y, REAR_AXLE_Z), 0.146, 0.054, segs=36
        )
        created.append(cad.new_mesh_obj(f"Susp_Rear_{side}_HubCarrier", bm_rcar, col, "MAT_Cast_Iron", origin=rhub_piv))

        # Rear Single-Piston Brake Caliper
        bm_rcal = bmesh.new()
        rcal_p = S(sign * 7.18, AXLE_Y + 0.32, REAR_AXLE_Z - 1.05)
        cad.add_beveled_box(bm_rcal, rcal_p, (0.064, 0.072, 0.098), rot_euler=(0.30, 0, 0), bevel=0.010)
        created.append(cad.new_mesh_obj(f"Brake_Rear_{side}_Caliper", bm_rcal, col, "MAT_Brake_Caliper_Silver", origin=rhub_piv))

        # Rotating 280mm Solid Rear Disc + Deep Drum-in-Hat Mechanical Parking Brake Bell + 5x114.3 Studs
        rrot_piv = S(sign * 7.20, AXLE_Y, REAR_AXLE_Z)
        bm_rrot = bmesh.new()
        cad.add_hollow_tube_segment(
            bm_rrot, rrot_piv - Vector((sign * 0.006, 0, 0)), rrot_piv + Vector((sign * 0.006, 0, 0)), 0.140, 0.092, segs=44
        )
        # Deep 170mm ID Drum-in-Hat Parking Brake Bell (AUTODOC RoEBI66N2ls & MB eYfNpWpvAQA!)
        cad.add_hollow_tube_segment(bm_rrot, rrot_piv, rrot_piv + Vector((sign * 0.044, 0, 0)), 0.094, 0.085, segs=36)
        cad.add_hollow_tube_segment(
            bm_rrot, rrot_piv + Vector((sign * 0.036, 0, 0)), rrot_piv + Vector((sign * 0.044, 0, 0)), 0.094, 0.031, segs=36
        )
        for li in range(5):
            la = li * (2.0 * math.pi / 5.0)
            sb = rrot_piv + Vector((sign * 0.044, math.cos(la) * 0.05715, math.sin(la) * 0.05715))
            cad.add_oriented_cylinder(bm_rrot, sb, sb + Vector((sign * 0.022, 0, 0)), 0.006, 0.006, 12)
        created.append(
            cad.new_mesh_obj(f"Brake_Rear_{side}_Rotor280mm_DrumInHat", bm_rrot, col, "MAT_Machined_Steel", origin=rrot_piv)
        )

        # Mechanical Parking Brake Cable (T25 reliable cable handbrake vs T27 EPB!)
        bm_hbc = bmesh.new()
        hbc_pts = cad.catmull_rom_chain(
            [
                S(0.25, -0.82, -13.5),
                S(sign * 1.45, -1.25, -20.5),
                S(sign * 4.25, -1.18, -25.2),
                S(sign * 6.85, AXLE_Y - 0.35, REAR_AXLE_Z + 0.15),
            ],
            8,
        )
        cad.sweep_profile_along_path(bm_hbc, hbc_pts, cad.profile_circle(0.005, 10))
        created.append(cad.new_mesh_obj(f"Brake_Rear_{side}_HandbrakeCable", bm_hbc, col, "MAT_Rubber_EPDM"))

    # ==========================================================================
    # 3. ALL 4 SCULPTED OEM AVENSIS T25 FACELIFT ALLOY WHEELS & RADIAL TIRES (5x114.3)
    # ==========================================================================
    wheel_specs = [
        ("Wheel_FL", S(TRACK_HALF, AXLE_Y, FRONT_AXLE_Z), True),
        ("Wheel_FR", S(-TRACK_HALF, AXLE_Y, FRONT_AXLE_Z), False),
        ("Wheel_RL", S(TRACK_HALF, AXLE_Y, REAR_AXLE_Z), True),
        ("Wheel_RR", S(-TRACK_HALF, AXLE_Y, REAR_AXLE_Z), False),
    ]
    for w_name, w_pos, is_l in wheel_specs:
        created.extend(build_sculpted_wheel_and_tire(w_name, w_pos, is_l, col))

    bpy.context.view_layer.update()
    return {
        "phase": 3,
        "objects_created": len(created),
        "total_verts": sum(len(o.data.vertices) for o in created),
        "total_tris": sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in created),
    }
