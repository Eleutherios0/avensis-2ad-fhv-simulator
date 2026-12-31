"""
GLB Builder #1: 2ad_fhv_core_dressup.glb
Builds the 1:1 photo-verified 2AD-FHV engine core housing & COMPLETE top-of-engine thin-pipe dress-up:
  1. Ribbed Open-Deck Aluminum Engine Block + Oil Sump + Front Valeo Plate Oil Cooler (15710-26010)
     + Front-Lower Cartridge Oil Filter (15620-26010) + Oil Level Sensor (89491-26080)
  2. 16V DOHC Aluminum Cylinder Head with 8 REAL INTAKE PORTS (4x2 swirl/tangential)
     + 9th Round +X INTERNAL EGR PASSAGE BORE (Z=-0.82 -> +0.76, NCF288E p.79 & DPAMFMIPVFE_001!)
     + +X Upper Water Outlet Neck (16331-26010) + ECT Sensor (89422-33030)
  3. High-Detail Die-Cast Aluminum Valve Cover (11201-26010): central injector valley, twin cam humps,
     14x perimeter M8 flange bolts, 4x rubber injector dust seals, 4x forged hold-down forks (23681),
     raised front-left Oil Filler Neck + black '710' cap (12180-26010)
  4. ALL THIN TOP-OF-ENGINE HARD-LINES ("Matorun üstündəki bütün incə borular"):
     - 4x CNC-bent 6.0mm Steel HP Injector Lines (23701..23704-26010) with #2 Oil-Cap S-Detour,
       8x 17mm yellow-marked hex union nuts, 2x Dual Rubber-Cushioned Zinc P-Clamps (23769) + 1x Center Clamp!
     - 1x 6.4mm HP3-to-Common-Rail Supply Steel Hard-Line (23801-26010) entering Rail Port #4!
     - 1x 4.5mm Olive-Zinc Brazed Steel Injector Return / Leak-Off Rail (23760-26010) + 4x Banjo Bolts!
     - 1x 5.0mm Steel 1.0 MPa 5th-Injector Feed Pipe (23711-26010) + Banjo Bolts!
     - 2x Parallel 4.0mm Rear Top Steel Vacuum Gallery Hard-Lines (25715-26010) + welded mounting tabs!
  5. Molded Black PA66 'J2' Engine Wiring Harness Trunk (82121-05xxx) + left timing-end bridge
     + 4x Grey Waterproof Piezo Plugs with Red/Black Twisted Leads + 2x Stamped Steel Cover Brackets
  6. Toggleable 'TOYOTA D-CAT' Top Acoustic Engine Cover (12601-26010, hidden by default, toggle in UI!)
"""
import math
import os
import bpy
import bmesh
from mathutils import Vector

import cad_kit as ck
from cad_kit import S

CYL_X = (-1.44, -0.48, 0.48, 1.44)
RAIL_Y = 3.30
RAIL_Z = 0.74


def build_core_dressup(export_path: str = None) -> dict:
    col_name = "UH_01_Core_DressUp"
    ck.clear_collection_objects(col_name)
    col = ck.ensure_collection(col_name)

    # =========================================================================
    # 1. RIBBED ALUMINUM CYLINDER BLOCK + TIMING COVER + OIL SUMP
    # =========================================================================
    bm_blk = bmesh.new()
    # Main aluminum block jacket (X=-2.02..+2.06, Y=0.35..2.38, Z=-0.78..+0.78)
    ck.add_sim_box(bm_blk, (0.02, 1.36, 0.0), (4.06, 2.04, 1.56), bevel_sim=0.10)
    # Cast stiffening ribs on front & rear faces between cylinders
    for rx in (-1.92, -0.96, 0.0, 0.96, 1.92):
        for sz in (-0.80, 0.80):
            ck.add_sim_box(bm_blk, (rx, 1.32, sz), (0.14, 1.72, 0.14), bevel_sim=0.03)
    # Lower aluminum crankcase ladder bedplate (Y=-0.42..+0.35)
    ck.add_sim_box(bm_blk, (0.02, -0.04, 0.0), (4.14, 0.76, 1.76), bevel_sim=0.08)
    # Cast bellhousing flange (+X end) mating flush to EA60 gearbox
    ck.add_sim_cyl(bm_blk, (2.00, 0.12, 0.0), (2.14, 0.12, 0.0), 1.42, 1.48, segs=32)
    # Cast-aluminum front timing chain cover (-X end, X=-2.04..-2.26)
    ck.add_sim_box(bm_blk, (-2.14, 1.58, 0.0), (0.26, 3.68, 1.62), bevel_sim=0.09)
    # Characteristic ribbed cam-end half-moon boss on -X top (ig_buscapiezas_008)
    ck.add_sim_cyl(bm_blk, (-2.04, 3.46, 0.0), (-2.30, 3.46, 0.0), 0.56, 0.52, segs=24)
    ck.make_part_mesh("engine_block", "cast_block", bm_blk, col, "MAT_Cast_Aluminum")

    # Block bolts & perimeter hardware
    bm_blk_bolts = bmesh.new()
    for bz in (-0.65, -0.22, 0.22, 0.65):
        for by in (0.15, 1.15, 2.25, 3.15):
            ck.add_sim_flange_bolt(bm_blk_bolts, (-2.28, by, bz), (-1, 0, 0), 5.5, 6.0, 8.0)
    ck.make_part_mesh("engine_block", "timing_cover_bolts", bm_blk_bolts, col, "MAT_Zinc_Silver")

    # Two-piece Oil Sump (upper cast alu + lower black stamped steel bowl) + Oil Level Sensor (89491-26080)
    bm_sump_u = bmesh.new()
    ck.add_sim_box(bm_sump_u, (0.02, -0.60, 0.0), (3.96, 0.42, 1.68), bevel_sim=0.07)
    ck.make_part_mesh("lubrication_system", "sump_upper_alu", bm_sump_u, col, "MAT_Cast_Aluminum_Dark")

    bm_sump_l = bmesh.new()
    ck.add_sim_box(bm_sump_l, (-0.08, -1.14, 0.06), (2.78, 0.68, 1.48), bevel_sim=0.16)
    ck.make_part_mesh("lubrication_system", "sump_lower_steel", bm_sump_l, col, "MAT_PA66_Black")

    # Square 4-bolt Oil Level Sensor on front face of lower steel sump (mb_avensis_t25_fuel_filter_bay_location.jpg)
    bm_ols = bmesh.new()
    ck.add_sim_box(bm_ols, (0.0, -0.94, 0.84), (0.34, 0.34, 0.16), bevel_sim=0.03)
    for dx in (-0.12, 0.12):
        for dy in (-0.12, 0.12):
            ck.add_sim_flange_bolt(bm_ols, (dx, -0.94 + dy, 0.92), (0, 0, 1), 4.0, 4.5, 6.0)
    ck.make_part_mesh("oil_level_sensor", "sensor_body", bm_ols, col, "MAT_Cast_Aluminum")
    bm_ols_plug = bmesh.new()
    ck.add_electrical_plug(bm_ols_plug, bm_ols_plug, (0.0, -0.78, 0.92), (18, 16, 22))
    ck.make_part_mesh("oil_level_sensor", "plug", bm_ols_plug, col, "MAT_Connector_Grey")

    # =========================================================================
    # 1B. FRONT-CENTER VALEO MULTI-PLATE WATER-COOLED OIL COOLER (15710-26010)
    #     Verified directly in yt_DPAMFMIPVFE_001.jpg & ad_cooling.png #6!
    # =========================================================================
    bm_oc = bmesh.new()
    # Multi-plate brazed aluminum stack bolted horizontally on front (+Z) of engine block below intake manifold!
    ck.add_sim_box(bm_oc, (-0.12, 1.58, 0.96), (1.38, 0.62, 0.28), bevel_sim=0.07)
    # Stacked finned cooling plates
    for pz in (0.86, 0.92, 0.98, 1.04, 1.09):
        ck.add_sim_box(bm_oc, (-0.12, 1.58, pz), (1.42, 0.64, 0.025), bevel_sim=0.01)
    # 4 corner mounting ears + bolts
    for dx in (-0.64, 0.64):
        for dy in (-0.25, 0.25):
            ck.add_sim_flange_bolt(bm_oc, (-0.12 + dx, 1.58 + dy, 1.11), (0, 0, 1), 5.0, 5.5, 7.5)
    # Cast coolant spigots on +X & -X ends of Valeo oil cooler
    ck.add_sim_cyl(bm_oc, (0.55, 1.52, 1.06), (0.82, 1.48, 1.16), 0.075, 0.075, 16)
    ck.add_sim_cyl(bm_oc, (-0.78, 1.52, 1.06), (-1.04, 1.46, 1.18), 0.075, 0.075, 16)
    ck.make_part_mesh("valeo_oil_cooler", "plate_stack", bm_oc, col, "MAT_Cast_Aluminum_Bright")

    # White Valeo barcode label plate on front face (exact landmark from DPAMFMIPVFE_001!)
    bm_oc_lbl = bmesh.new()
    ck.add_sim_box(bm_oc_lbl, (-0.16, 1.62, 1.115), (0.58, 0.24, 0.012), bevel_sim=0.005)
    ck.make_part_mesh("valeo_oil_cooler", "valeo_label", bm_oc_lbl, col, "MAT_Label_White")

    # 2 Molded EPDM coolant hoses bridging Valeo oil cooler to Thermostat (-X) & Upper Water Jacket (+X)
    bm_oc_hose = bmesh.new()
    bm_oc_clamp = bmesh.new()
    c_oc1 = ck.add_sim_tube_path(
        bm_oc_hose, [(-0.98, 1.46, 1.18), (-1.38, 1.24, 1.36), (-1.62, 0.94, 1.36)], radius_mm=9.5, segs=14
    )
    c_oc2 = ck.add_sim_tube_path(
        bm_oc_hose, [(0.78, 1.48, 1.16), (1.32, 1.62, 1.22), (1.62, 2.28, 0.98)], radius_mm=9.5, segs=14
    )
    for ch in (c_oc1, c_oc2):
        ck.add_spring_clamp_on_chain(bm_oc_clamp, ch, 0.08, 9.5)
        ck.add_spring_clamp_on_chain(bm_oc_clamp, ch, 0.92, 9.5)
    ck.make_part_mesh("valeo_oil_cooler", "coolant_hoses", bm_oc_hose, col, "MAT_EPDM_Rubber")
    ck.make_part_mesh("valeo_oil_cooler", "spring_clamps", bm_oc_clamp, col, "MAT_Zinc_Silver")

    # Front-Lower -X Vertical Cartridge Oil Filter Housing (15620-26010, 14-flute black cap!)
    bm_of = bmesh.new()
    ck.add_sim_cyl(bm_of, (-1.38, -0.04, 1.18), (-1.38, -0.70, 1.18), 0.36, 0.34, 28)
    for fi in range(14):
        a = (fi / 14.0) * math.pi * 2.0
        ck.add_sim_cyl(
            bm_of,
            (-1.38 + math.cos(a) * 0.35, -0.14, 1.18 + math.sin(a) * 0.35),
            (-1.38 + math.cos(a) * 0.34, -0.66, 1.18 + math.sin(a) * 0.34),
            0.032,
            0.032,
            8,
        )
    ck.make_part_mesh("cartridge_oil_filter", "housing_cap", bm_of, col, "MAT_PA66_Black")
    bm_of_drain = bmesh.new()
    ck.add_sim_cyl(bm_of_drain, (-1.38, -0.70, 1.18), (-1.38, -0.76, 1.18), 0.14, 0.12, 16)
    ck.make_part_mesh("cartridge_oil_filter", "drain_plug", bm_of_drain, col, "MAT_Cast_Aluminum")

    # =========================================================================
    # 2. 16V DOHC ALUMINUM CYLINDER HEAD + 8 INTAKE PORTS + INTERNAL +X EGR BORE!
    #    Verified in yt_DPAMFMIPVFE_001/006 & NCF288E p.79 (288EG100Y)!
    # =========================================================================
    bm_hd = bmesh.new()
    # Main aluminum cylinder head casting (X=-1.98..+2.02, Y=2.38..3.26, Z=-0.80..+0.76)
    ck.add_sim_box(bm_hd, (0.02, 2.82, -0.02), (4.00, 0.88, 1.56), bevel_sim=0.07)
    # Machined raised front (+Z) intake & EGR gasket pad (X=-1.78..+1.98, Y=2.56..3.04, Z=+0.76)
    ck.add_sim_box(bm_hd, (0.10, 2.80, 0.755), (3.76, 0.48, 0.04), bevel_sim=0.015)
    # Cast boss around Front (+Z, +X) 2-bolt EGR port at [1.82, 2.86, 0.76]
    ck.add_two_bolt_oval_flange(bm_hd, (1.82, 2.86, 0.78), (0, 0, 1), (0.35, 1.0, 0), 52.0, 34.0, 8.0, 13.0)
    # Cast boss around Rear (-Z, +X) 2-bolt EGR internal-gallery inlet at [1.82, 2.76, -0.82]
    ck.add_two_bolt_oval_flange(bm_hd, (1.82, 2.76, -0.82), (0, 0, -1), (0.35, 1.0, 0), 52.0, 34.0, 8.0, 13.0)
    ck.make_part_mesh("cylinder_head", "head_casting", bm_hd, col, "MAT_Cast_Aluminum")

    # 8 Distinct Dark Recessed Intake Ports (2 per cyl: tangential + helical swirl) + 9th Round EGR Port!
    bm_ports = bmesh.new()
    for cx in CYL_X:
        for dx in (-0.15, 0.15):
            ck.add_sim_box(bm_ports, (cx + dx, 2.78, 0.772), (0.20, 0.24, 0.025), bevel_sim=0.04)
    # 9th Port: Round Ø26mm EGR Front Port + Rear EGR Port + Internal Passage Sleeve (visible in X-Ray!)
    ck.add_sim_hollow(bm_ports, (1.82, 2.76, -0.84), (1.82, 2.86, 0.79), 0.145, 0.125, segs=22)
    ck.make_part_mesh("internal_head_egr_passage", "internal_egr_bore", bm_ports, col, "MAT_Cast_Iron_Dark")

    # +X Front Upper Water Outlet Neck (16331-26010, ad_cooling.png #5 & DPAMFMIPVFE_001!) + ECT Sensor!
    bm_wo = bmesh.new()
    ck.add_sim_box(bm_wo, (1.68, 2.46, 0.80), (0.44, 0.34, 0.14), bevel_sim=0.04)
    ck.add_sim_cyl(bm_wo, (1.68, 2.46, 0.82), (1.76, 2.42, 1.18), 0.175, 0.165, 24)
    ck.add_sim_flange_bolt(bm_wo, (1.50, 2.54, 0.87), (0, 0, 1), 5.0, 5.5, 7.5)
    ck.add_sim_flange_bolt(bm_wo, (1.86, 2.38, 0.87), (0, 0, 1), 5.0, 5.5, 7.5)
    ck.make_part_mesh("upper_water_outlet", "cast_neck", bm_wo, col, "MAT_Cast_Aluminum_Bright")

    bm_ect = bmesh.new()
    ck.add_sim_cyl(bm_ect, (1.74, 2.56, 0.94), (1.74, 2.78, 0.94), 0.085, 0.085, 6)
    ck.make_part_mesh("upper_water_outlet", "ect_hex", bm_ect, col, "MAT_Brass")
    bm_ect_p = bmesh.new()
    ck.add_electrical_plug(bm_ect_p, bm_ect_p, (1.74, 2.86, 0.94), (16, 18, 16))
    ck.make_part_mesh("upper_water_outlet", "ect_plug", bm_ect_p, col, "MAT_Connector_Grey")

    # =========================================================================
    # 3. DIE-CAST ALUMINUM VALVE COVER (11201-26010) + 14 M8 BOLTS + OIL CAP + INJECTOR FORKS
    #    Verified in yt_DPAMFMIPVFE_022.jpg & mb_avensis_t25_cyl1_piezo_removed.jpg!
    # =========================================================================
    bm_vc = bmesh.new()
    # Lower perimeter skirt of valve cover
    ck.add_sim_box(bm_vc, (0.0, 3.44, 0.0), (3.92, 0.36, 1.24), bevel_sim=0.07)
    # Front (Intake Cam) & Rear (Exhaust Cam) raised cast tunnels creating the central injector trough!
    ck.add_sim_box(bm_vc, (0.0, 3.68, 0.38), (3.86, 0.24, 0.44), bevel_sim=0.08)
    ck.add_sim_box(bm_vc, (0.0, 3.68, -0.38), (3.86, 0.24, 0.44), bevel_sim=0.08)
    # Transverse cast bridge ribs between cylinders & raised bosses for P-clamps
    for bx in (-1.90, -0.96, 0.0, 0.96, 1.90):
        ck.add_sim_box(bm_vc, (bx, 3.66, 0.0), (0.14, 0.22, 1.18), bevel_sim=0.04)
    # Raised cast Oil Filler Neck Tower between Cyl #1 and #2 on front cam hump (X=-0.86, Z=+0.34!)
    ck.add_sim_cyl(bm_vc, (-0.86, 3.74, 0.34), (-0.86, 4.02, 0.34), 0.22, 0.20, 26)
    # Raised rear-right PCV Breather Spigot (+X, -Z corner of valve cover)
    ck.add_sim_cyl(bm_vc, (1.68, 3.66, -0.46), (1.84, 3.64, -0.62), 0.085, 0.085, 16)
    ck.make_part_mesh("cylinder_head", "valve_cover_alu", bm_vc, col, "MAT_Cast_Aluminum_Bright")

    # 14x Perimeter M8 Zinc-Silver Flange Bolts on Valve Cover
    bm_vc_bolts = bmesh.new()
    for bx in (-1.86, -1.24, -0.62, 0.0, 0.62, 1.24, 1.86):
        ck.add_sim_flange_bolt(bm_vc_bolts, (bx, 3.79, 0.56), (0, 1, 0), 5.5, 6.0, 8.5)
        ck.add_sim_flange_bolt(bm_vc_bolts, (bx, 3.79, -0.56), (0, 1, 0), 5.5, 6.0, 8.5)
    ck.make_part_mesh("cylinder_head", "valve_cover_bolts", bm_vc_bolts, col, "MAT_Zinc_Silver")

    # Black PA66 Twist-On '710' Oil Filler Cap with Grip Bar (12180-26010)
    bm_cap = bmesh.new()
    ck.add_sim_cyl(bm_cap, (-0.86, 4.00, 0.34), (-0.86, 4.13, 0.34), 0.23, 0.22, 28)
    ck.add_sim_box(bm_cap, (-0.86, 4.15, 0.34), (0.38, 0.08, 0.07), (0, 0, 0.35), bevel_sim=0.02)
    ck.make_part_mesh("cylinder_head", "oil_filler_cap", bm_cap, col, "MAT_PA66_Black")

    # 4x Denso 23670-0R040 Piezo Injector Upper Bodies, Rubber Dust Seals, Forged Clamp Forks (23681) & M14 Bosses!
    bm_inj_steel = bmesh.new()
    bm_inj_seal = bmesh.new()
    bm_inj_fork = bmesh.new()
    bm_inj_plug = bmesh.new()
    for cx in CYL_X:
        # Rubber dust/oil seal boot seated in valve cover bore
        ck.add_sim_cyl(bm_inj_seal, (cx, 3.56, 0.0), (cx, 3.68, 0.0), 0.145, 0.125, 22)
        # Machined steel Piezo body rising out of valve cover
        ck.add_sim_cyl(bm_inj_steel, (cx, 3.55, 0.0), (cx, 3.96, 0.0), 0.088, 0.092, 22)
        # Front angled M14 HP Fuel Inlet Nipple
        ck.add_sim_cyl(bm_inj_steel, (cx, 3.86, 0.04), (cx, 3.90, 0.12), 0.048, 0.045, 16)
        # Forged steel hold-down clamp fork (23681-26010) + M8 clamp bolt
        ck.add_sim_box(bm_inj_fork, (cx + 0.12, 3.68, 0.05), (0.28, 0.075, 0.15), bevel_sim=0.02)
        ck.add_sim_flange_bolt(bm_inj_fork, (cx + 0.21, 3.72, 0.05), (0, 1, 0), 5.5, 7.0, 8.5)
        # Black/Grey top Piezo actuator cap & angled 2-pin socket facing rearward (-Z)
        ck.add_sim_box(bm_inj_plug, (cx, 4.00, -0.05), (0.14, 0.14, 0.20), (0.35, 0, 0), bevel_sim=0.025)
    ck.make_part_mesh("piezo_injectors", "upper_bodies", bm_inj_steel, col, "MAT_Machined_Steel")
    ck.make_part_mesh("piezo_injectors", "dust_seals", bm_inj_seal, col, "MAT_EPDM_Rubber")
    ck.make_part_mesh("piezo_injectors", "hold_down_forks", bm_inj_fork, col, "MAT_Cast_Iron_Dark")
    ck.make_part_mesh("piezo_injectors", "piezo_caps", bm_inj_plug, col, "MAT_PA66_Black")

    # =========================================================================
    # 4. ALL THIN TOP-OF-ENGINE HARD-LINES ("MATORUN ÜSTÜNDƏKİ İNCƏ BORULAR")!
    #    Verified millimeter-by-millimeter against yt_DPAMFMIPVFE_022.jpg,
    #    mb_avensis_t25_cyl1_piezo_removed.jpg & mb_avensis_t25_5th_injector_port_right_curve.jpg!
    # =========================================================================
    bm_hp = bmesh.new()
    bm_hp_nuts = bmesh.new()
    bm_cl_steel = bmesh.new()
    bm_cl_rub = bmesh.new()
    bm_cl_bolt = bmesh.new()

    hp_paths = [
        # Pipe #1 (23701-26010): Rail Port #1 -> Left Dual P-Clamp -> Dog-leg -> Piezo #1
        [
            (-1.36, RAIL_Y + 0.08, RAIL_Z - 0.04),
            (-1.34, 3.74, 0.56),
            (-1.35, 3.86, 0.44),
            (-1.58, 3.90, 0.28),
            (-1.56, 3.91, 0.14),
            (-1.44, 3.90, 0.10),
        ],
        # Pipe #2 (23702-26010): Rail Port #2 -> Left Dual P-Clamp -> S-Detour around Oil Filler Cap (-X side!) -> Piezo #2
        [
            (-0.52, RAIL_Y + 0.08, RAIL_Z - 0.04),
            (-0.72, 3.74, 0.58),
            (-1.17, 3.86, 0.44),
            (-1.18, 3.91, 0.24),
            (-0.72, 3.92, 0.14),
            (-0.48, 3.90, 0.10),
        ],
        # Pipe #3 (23703-26010): Rail Port #3 -> Center Clamp -> Sweeps cleanly to Piezo #3
        [
            (0.42, RAIL_Y + 0.08, RAIL_Z - 0.04),
            (0.32, 3.76, 0.56),
            (0.24, 3.87, 0.46),
            (0.26, 3.92, 0.22),
            (0.48, 3.90, 0.10),
        ],
        # Pipe #4 (23704-26010): Rail Port #5 -> Right Dual P-Clamp -> Sweeps cleanly to Piezo #4
        [
            (1.42, RAIL_Y + 0.08, RAIL_Z - 0.04),
            (1.26, 3.76, 0.56),
            (1.16, 3.87, 0.44),
            (1.34, 3.92, 0.22),
            (1.44, 3.90, 0.10),
        ],
        # Pipe #5 (23801-26010): HP3 High-Pressure Outlet (+X) -> Horizontal along front valve-cover ledge -> Rail Inlet Port #4!
        [
            (2.12, 3.48, 0.46),
            (1.88, 3.84, 0.50),
            (1.16, 3.85, 0.52),
            (0.96, 3.68, 0.62),
            (0.96, RAIL_Y + 0.08, RAIL_Z - 0.04),
        ],
    ]

    for idx, pts in enumerate(hp_paths):
        r_mm = 3.2 if idx == 4 else 3.0  # 6.4mm OD HP3 supply, 6.0mm OD injector pipes
        ck.add_sim_tube_path(bm_hp, pts, radius_mm=r_mm, segs=14, samples_per_seg=7)
        # 17mm Hex Union Nuts at BOTH ends of every high-pressure steel pipe!
        d0 = (pts[1][0] - pts[0][0], pts[1][1] - pts[0][1], pts[1][2] - pts[0][2])
        d1 = (pts[-1][0] - pts[-2][0], pts[-1][1] - pts[-2][1], pts[-1][2] - pts[-2][2])
        ck.add_sim_hex_nut(bm_hp_nuts, pts[0], d0, across_flats_mm=17.0, length_mm=14.0)
        ck.add_sim_hex_nut(bm_hp_nuts, pts[-1], d1, across_flats_mm=17.0, length_mm=14.0)

    # 3x Rubber-Cushioned Zinc-Plated Steel Bridge P-Clamps (23769) bolted to Valve Cover!
    ck.add_p_clamp_pair(bm_cl_steel, bm_cl_rub, bm_cl_bolt, (-1.26, 3.86, 0.44), pipe_dx_sim=0.09, rot_z_deg=0.0)
    ck.add_p_clamp_pair(bm_cl_steel, bm_cl_rub, bm_cl_bolt, (0.24, 3.87, 0.46), pipe_dx_sim=0.04, rot_z_deg=0.0)
    ck.add_p_clamp_pair(bm_cl_steel, bm_cl_rub, bm_cl_bolt, (1.16, 3.86, 0.48), pipe_dx_sim=0.05, rot_z_deg=90.0)

    ck.make_part_mesh("hp_injector_lines_clamps", "steel_hp_lines", bm_hp, col, "MAT_Machined_Steel")
    ck.make_part_mesh("hp_injector_lines_clamps", "union_nuts_17mm", bm_hp_nuts, col, "MAT_Zinc_Gold")
    ck.make_part_mesh("hp_injector_lines_clamps", "p_clamps_steel", bm_cl_steel, col, "MAT_Zinc_Silver")
    ck.make_part_mesh("hp_injector_lines_clamps", "p_clamps_rubber", bm_cl_rub, col, "MAT_EPDM_Rubber")
    ck.make_part_mesh("hp_injector_lines_clamps", "p_clamps_bolts", bm_cl_bolt, col, "MAT_Zinc_Silver")

    # 4B. 4.5mm Brazed Olive-Zinc Steel Injector Return / Leak-Off Rail ("Обратка", 23760-26010) + 4 Banjo Bolts!
    bm_ret = bmesh.new()
    bm_ret_bolt = bmesh.new()
    ret_pts = [
        (-1.44, 3.93, -0.07),
        (-0.96, 3.93, -0.10),
        (-0.48, 3.93, -0.07),
        (0.00, 3.93, -0.10),
        (0.48, 3.93, -0.07),
        (0.96, 3.93, -0.10),
        (1.44, 3.93, -0.07),
        (1.84, 3.84, -0.04),
        (2.04, 3.68, 0.14),
    ]
    ck.add_sim_tube_path(bm_ret, ret_pts, radius_mm=2.25, segs=12, samples_per_seg=6)
    for cx in CYL_X:
        ck.add_sim_banjo(bm_ret, bm_ret_bolt, (cx, 3.93, -0.07), (0, 1, 0), outer_r_mm=7.5, thick_mm=8.0, bolt_af_mm=10.0)
    # Plus the +X machined steel return check-valve block & spring-clamped return hose to fuel filter
    ck.add_sim_cyl(bm_ret, (1.88, 3.66, 0.14), (2.22, 3.66, 0.14), 0.085, 0.085, 16)
    ck.make_part_mesh("injector_return_rail", "steel_leakoff_rail", bm_ret, col, "MAT_Zinc_Olive")
    ck.make_part_mesh("injector_return_rail", "banjo_bolts", bm_ret_bolt, col, "MAT_Zinc_Gold")

    bm_ret_hose = bmesh.new()
    bm_ret_cl = bmesh.new()
    c_ret = ck.add_sim_tube_path(
        bm_ret_hose,
        [(2.22, 3.66, 0.14), (2.52, 3.52, -0.45), (2.50, 3.24, -1.25), (2.49, 3.09, -1.67)],
        radius_mm=4.2,
        segs=12,
    )
    ck.add_spring_clamp_on_chain(bm_ret_cl, c_ret, 0.06, 4.2)
    ck.add_spring_clamp_on_chain(bm_ret_cl, c_ret, 0.94, 4.2)
    ck.make_part_mesh("injector_return_rail", "rubber_return_hose", bm_ret_hose, col, "MAT_EPDM_Rubber")
    ck.make_part_mesh("injector_return_rail", "return_clamps", bm_ret_cl, col, "MAT_Zinc_Silver")

    # 4C. 5.0mm Steel 1.0 MPa Feed Pipe from HP3 Pump -> 5th Exhaust Injector Top Banjo (23711-26010)
    bm_5f = bmesh.new()
    bm_5f_b = bmesh.new()
    p5_pts = [
        (2.20, 3.06, 0.18),
        (2.38, 3.16, -0.28),
        (2.14, 3.18, -0.78),
        (1.68, 3.02, -0.96),
    ]
    ck.add_sim_tube_path(bm_5f, p5_pts, radius_mm=2.6, segs=12, samples_per_seg=6)
    ck.add_sim_banjo(bm_5f, bm_5f_b, p5_pts[0], (1, 0, 0), outer_r_mm=8.5, thick_mm=9.0, bolt_af_mm=14.0)
    ck.add_sim_banjo(bm_5f, bm_5f_b, p5_pts[-1], (0.5, 0.85, -0.2), outer_r_mm=8.5, thick_mm=9.0, bolt_af_mm=14.0)
    ck.make_part_mesh("fifth_injector", "hp3_1mpa_steel_line", bm_5f, col, "MAT_Zinc_Silver")
    ck.make_part_mesh("fifth_injector", "banjo_bolts", bm_5f_b, col, "MAT_Zinc_Gold")

    # 4D. Twin Parallel 4.0mm Top-Rear Steel Vacuum Gallery Hard-Lines (25715-26010) across back of Valve Cover!
    bm_vac_p = bmesh.new()
    v1_pts = [(1.92, 3.54, -0.46), (1.35, 3.78, -0.60), (0.35, 3.79, -0.62), (-0.55, 3.78, -0.62), (-1.18, 3.68, -0.64)]
    v2_pts = [(1.92, 3.47, -0.50), (1.35, 3.71, -0.64), (0.35, 3.72, -0.66), (-0.55, 3.71, -0.66), (-1.18, 3.61, -0.68)]
    ck.add_sim_tube_path(bm_vac_p, v1_pts, radius_mm=2.1, segs=10, samples_per_seg=6)
    ck.add_sim_tube_path(bm_vac_p, v2_pts, radius_mm=2.1, segs=10, samples_per_seg=6)
    # 3 Welded stamped steel mounting tabs tying twin vacuum gallery to rear valve-cover M8 bolts!
    for tx in (-0.62, 0.0, 1.24):
        ck.add_sim_box(bm_vac_p, (tx, 3.76, -0.60), (0.14, 0.14, 0.12), bevel_sim=0.015)
    ck.make_part_mesh("top_vacuum_hardlines", "twin_steel_pipes", bm_vac_p, col, "MAT_Zinc_Silver")

    # =========================================================================
    # 5. MOLDED BLACK PA66 'J2' ENGINE WIRING HARNESS TRUNK (82121-05xxx) + 4x PIEZO PLUGS + 2 COVER BRACKETS
    #    Verified in yt_DPAMFMIPVFE_022.jpg & yt_b3iAK_1553k_1.jpg!
    # =========================================================================
    bm_har = bmesh.new()
    # Main front rigid rectangular duct across front of valve cover (above Common Rail!)
    ck.add_sim_box(bm_har, (-0.15, 3.62, 0.80), (2.72, 0.24, 0.22), bevel_sim=0.04)
    # Stepped +X jog dropping down around right end of head
    ck.add_sim_box(bm_har, (1.52, 3.56, 0.84), (0.72, 0.22, 0.22), (0, 0, -0.18), bevel_sim=0.04)
    # -X wide flat black plastic timing-end bridge curving over left end of valve cover to the rear!
    ck.add_sim_box(bm_har, (-1.82, 3.68, 0.12), (0.46, 0.18, 1.38), bevel_sim=0.05)
    # Rear corrugated harness branch running behind the 4 Piezo injectors
    ck.add_sim_corrugated_path(
        bm_har,
        [(-1.72, 3.84, -0.44), (-0.96, 3.86, -0.42), (0.0, 3.86, -0.42), (0.96, 3.86, -0.42), (1.76, 3.76, -0.40)],
        base_r_mm=7.2,
        rib_amp_mm=1.6,
        ribs_total=32,
        segs=12,
    )
    # Front-right corrugated drop leg down toward battery/fuse box (clear of +X EGR front flange!)
    ck.add_sim_corrugated_path(
        bm_har, [(1.92, 3.52, 0.84), (2.22, 3.16, 0.96), (2.34, 2.55, 1.02)], base_r_mm=8.5, rib_amp_mm=1.8, ribs_total=12, segs=12
    )
    ck.make_part_mesh("engine_wiring_harness", "j2_plastic_trunk", bm_har, col, "MAT_PA66_Black")

    # Iconic White 'J2' Factory Barcode Sticker on Front Harness Trunk (DPAMFMIPVFE_022!)
    bm_j2 = bmesh.new()
    ck.add_sim_box(bm_j2, (-0.36, 3.65, 0.915), (0.72, 0.14, 0.012), bevel_sim=0.004)
    ck.make_part_mesh("engine_wiring_harness", "j2_barcode_label", bm_j2, col, "MAT_Label_White")

    # 4x Grey Waterproof Sumitomo 2-Pin Piezo Injector Connectors + Red/Black Twisted EDU High-Voltage Leads!
    bm_pplug = bmesh.new()
    bm_pwire = bmesh.new()
    for cx in CYL_X:
        ck.add_electrical_plug(
            bm_pplug,
            bm_pwire,
            (cx, 4.02, -0.15),
            size_mm=(20.0, 17.0, 24.0),
            rot_blender_euler=(0.35, 0, 0),
            wire_end_sim=(cx - 0.06, 3.88, -0.40),
        )
    ck.make_part_mesh("engine_wiring_harness", "piezo_grey_plugs", bm_pplug, col, "MAT_Connector_Grey")
    ck.make_part_mesh("engine_wiring_harness", "piezo_twisted_wires", bm_pwire, col, "MAT_Wire_Red")

    # 2x Stamped Zinc-Steel Acoustic Cover Mounting Brackets + Ball Studs (yt_b3iAK_1553k_1!)
    bm_brk = bmesh.new()
    for bx, bz in ((-0.75, 1.02), (1.05, 1.02)):
        ck.add_sim_box(bm_brk, (bx, 3.44, bz), (0.42, 0.06, 0.24), bevel_sim=0.015)
        ck.add_sim_cyl(bm_brk, (bx, 3.47, bz), (bx, 3.74, bz), 0.032, 0.032, 10)
        ck.add_sim_cyl(bm_brk, (bx, 3.74, bz), (bx, 3.82, bz), 0.058, 0.048, 14)
    ck.make_part_mesh("engine_wiring_harness", "cover_stud_brackets", bm_brk, col, "MAT_Zinc_Silver")

    # =========================================================================
    # 6. TOGGLEABLE 'TOYOTA D-CAT' TOP ACOUSTIC ENGINE COVER (12601-26010)
    #    Hidden by default (showEngineCover=false) so all thin pipes show; 1-click toggle in UI!
    # =========================================================================
    bm_cov = bmesh.new()
    # Sculpted contoured acoustic cover shell spanning X=-1.95..+1.95, Y=4.16..4.34, Z=-0.65..+1.25
    ck.add_sim_box(bm_cov, (0.0, 4.24, 0.24), (3.88, 0.16, 1.88), bevel_sim=0.08)
    # Raised central styling ribs & recessed oil-cap surround collar
    ck.add_sim_box(bm_cov, (0.28, 4.34, 0.24), (2.45, 0.06, 1.48), bevel_sim=0.04)
    ck.add_sim_hollow(bm_cov, (-0.86, 4.10, 0.34), (-0.86, 4.34, 0.34), 0.32, 0.25, 24)
    # Front skirt lip dropping over EGR pipe
    ck.add_sim_box(bm_cov, (0.0, 3.98, 1.16), (3.65, 0.36, 0.10), (0.28, 0, 0), bevel_sim=0.03)
    ck.make_part_mesh("dcat_acoustic_cover", "cover_shell", bm_cov, col, "MAT_PA66_Cover_Grey")

    # Silver Toyota emblem ring + 'D-CAT' raised badge bar on top of acoustic cover
    bm_cov_em = bmesh.new()
    ck.add_sim_hollow(bm_cov_em, (1.15, 4.37, 0.56), (1.15, 4.395, 0.56), 0.22, 0.17, 24)
    ck.add_sim_box(bm_cov_em, (0.15, 4.38, 0.56), (1.05, 0.025, 0.16), bevel_sim=0.008)
    ck.make_part_mesh("dcat_acoustic_cover", "silver_dcat_badge", bm_cov_em, col, "MAT_Cast_Aluminum_Bright")

    bpy.context.view_layer.update()
    if export_path:
        return ck.export_collection_to_glb(col_name, export_path)
    return {"collection": col_name, "objects": len(col.objects)}


if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True)
    out = os.path.abspath(
        os.path.join(os.path.dirname(__file__), "..", "..", "public", "models", "2ad_fhv_core_dressup.glb")
    )
    print("BUILD_1:", build_core_dressup(out))
