"""
GLB Builder #2: 2ad_fhv_intake_egr_fuel.glb
Photo-verified Front Intake, Vertical Diesel Throttle, Front EGR Valve & Pipe (25611-26010),
MAP + White Gas Filter, Glow Plugs + Busbar, Low-Tucked Common Rail (23810-0R010),
Denso HP3 + SCV, Cam Vacuum Pump, and 4-Hose Firewall Fuel Filter Station!
"""
import math
import os
import bpy
import bmesh

import cad_kit as ck

CYL_X = (-1.44, -0.48, 0.48, 1.44)
RAIL_Y = 3.30
RAIL_Z = 0.74


def build_intake_egr_fuel(export_path: str = None) -> dict:
    col_name = "UH_02_Intake_EGR_Fuel"
    ck.clear_collection_objects(col_name)
    col = ck.ensure_collection(col_name)

    # =========================================================================
    # 1. CAST-ALUMINUM ONE-PIECE BOX-PLENUM INTAKE MANIFOLD (17120-26030, DPAMFMIPVFE_008!)
    # =========================================================================
    bm_im = bmesh.new()
    # Continuous scalloped mounting flange covering all 8 head intake ports (Z=0.76..0.86)
    ck.add_sim_box(bm_im, (-0.02, 2.79, 0.81), (3.44, 0.48, 0.11), bevel_sim=0.03)
    # One-piece die-cast aluminum box plenum extending forward (Z=0.84..1.40)
    ck.add_sim_box(bm_im, (-0.08, 2.81, 1.13), (3.28, 0.42, 0.56), bevel_sim=0.08)
    # Cast exterior reinforcing ribs across top & front of plenum
    for rx in (-1.02, -0.05, 0.92):
        ck.add_sim_box(bm_im, (rx, 2.82, 1.16), (0.09, 0.46, 0.52), bevel_sim=0.02)
    # -X front downward-curving throttle throat neck leading cleanly to Vertical Diesel Throttle at [-1.52, 2.56, 1.52]
    ck.add_sim_tube_path(
        bm_im,
        [(-1.26, 2.80, 1.24), (-1.48, 2.74, 1.48), (-1.52, 2.56, 1.52)],
        radius_mm=31.0,
        segs=24,
        samples_per_seg=6,
    )
    # 4-bolt rectangular cast EGR mounting pad on front face of manifold at [-1.12, 2.86, 1.41]
    ck.add_sim_box(bm_im, (-1.12, 2.86, 1.41), (0.46, 0.36, 0.10), bevel_sim=0.03)
    ck.make_part_mesh("intake_manifold", "cast_box_plenum", bm_im, col, "MAT_Cast_Aluminum")

    # 9 Perimeter M8 Mounting Flange Bolts (5 top, 4 bottom — exact DPAMFMIPVFE_008 pattern!)
    bm_im_b = bmesh.new()
    for bx in (-1.62, -0.82, 0.0, 0.82, 1.62):
        ck.add_sim_flange_bolt(bm_im_b, (bx, 3.01, 0.86), (0, 0, 1), 5.0, 6.0, 8.0)
    for bx in (-1.48, -0.52, 0.48, 1.48):
        ck.add_sim_flange_bolt(bm_im_b, (bx, 2.58, 0.86), (0, 0, 1), 5.0, 6.0, 8.0)
    ck.make_part_mesh("intake_manifold", "flange_bolts", bm_im_b, col, "MAT_Zinc_Silver")

    # =========================================================================
    # 2. VERTICAL DOWNWARD ELECTRONIC DIESEL THROTTLE (26100-0R010, DPAMFMIPVFE_014 & ig_buscapiezas_008!)
    # =========================================================================
    bm_th_alu = bmesh.new()
    # Vertical cylindrical throttle bore from Y=2.56 down to Y=2.12 at [-1.52, 2.34, 1.52]
    ck.add_sim_cyl(bm_th_alu, (-1.52, 2.56, 1.52), (-1.52, 2.12, 1.52), 0.28, 0.27, 28)
    # Top 4-bolt square flange mating flush to manifold throat
    ck.add_sim_box(bm_th_alu, (-1.52, 2.54, 1.52), (0.64, 0.08, 0.64), bevel_sim=0.04)
    for dx in (-0.24, 0.24):
        for dz in (-0.24, 0.24):
            ck.add_sim_flange_bolt(bm_th_alu, (-1.52 + dx, 2.50, 1.52 + dz), (0, -1, 0), 4.5, 5.5, 7.0)
    ck.make_part_mesh("diesel_throttle", "cast_housing", bm_th_alu, col, "MAT_Cast_Aluminum_Bright")

    # Black PA66 Denso DC actuator cover on -X side + Plug #1 (side) + Hidden Plug #2 (rear/bottom P0488!)
    bm_th_blk = bmesh.new()
    ck.add_sim_box(bm_th_blk, (-1.82, 2.34, 1.54), (0.24, 0.42, 0.46), bevel_sim=0.05)
    ck.add_electrical_plug(bm_th_blk, bm_th_blk, (-1.94, 2.40, 1.66), (18, 18, 22))
    ck.make_part_mesh("diesel_throttle", "actuator_cover", bm_th_blk, col, "MAT_PA66_Black")

    bm_th_p2 = bmesh.new()
    ck.add_electrical_plug(bm_th_p2, bm_th_p2, (-1.52, 2.22, 1.24), (20, 16, 22))
    ck.make_part_mesh("diesel_throttle", "hidden_p0488_plug", bm_th_p2, col, "MAT_Connector_Grey")

    # =========================================================================
    # 3. FRONT 25620-26090 DUAL-VALVE LINEAR-SOLENOID EGR VALVE (yt_b3iAK_1553k_1/2/3!)
    # =========================================================================
    bm_egr_alu = bmesh.new()
    # 4-ear rectangular mounting flange & valve body at [-1.12, 2.86, 1.48..1.72]
    ck.add_sim_box(bm_egr_alu, (-1.12, 2.86, 1.54), (0.48, 0.36, 0.16), bevel_sim=0.04)
    ck.add_sim_box(bm_egr_alu, (-1.08, 2.86, 1.66), (0.36, 0.34, 0.24), bevel_sim=0.05)
    # Horizontal machined cylinder collar extending +X to meet black linear solenoid cap
    ck.add_sim_cyl(bm_egr_alu, (-0.96, 2.86, 1.66), (-0.72, 2.86, 1.66), 0.19, 0.19, 26)
    # Top 2-stud flat mounting pad receiving the 90° EGR pipe elbow at Y=3.04
    ck.add_sim_box(bm_egr_alu, (-1.12, 3.03, 1.62), (0.44, 0.06, 0.28), bevel_sim=0.03)
    # 4 perimeter flange bolts/studs
    for dx in (-0.19, 0.19):
        for dy in (-0.13, 0.13):
            ck.add_sim_flange_bolt(bm_egr_alu, (-1.12 + dx, 2.86 + dy, 1.63), (0, 0, 1), 4.5, 6.0, 7.0)
    ck.make_part_mesh("egr_valve", "cast_valve_body", bm_egr_alu, col, "MAT_Cast_Aluminum")

    # Iconic Horizontal Black Cylindrical Linear-Solenoid Cap (+X side) + 5-Pin Downward-Front Plug!
    bm_egr_sol = bmesh.new()
    ck.add_sim_cyl(bm_egr_sol, (-0.72, 2.86, 1.66), (-0.34, 2.86, 1.66), 0.205, 0.195, 28)
    ck.add_sim_box(bm_egr_sol, (-0.42, 2.70, 1.76), (0.16, 0.22, 0.20), (0.35, 0, 0), bevel_sim=0.03)
    ck.make_part_mesh("egr_valve", "linear_solenoid_cap", bm_egr_sol, col, "MAT_PA66_Black")

    # =========================================================================
    # 4. FRONT CORRUGATED STAINLESS EGR PIPE (25611-26010) + 90° CAST ELBOW + WOVEN COLLAR
    #    Bolts 0.00mm FLUSH to Front (+Z, +X) Cylinder Head Port [1.82, 2.86, 0.76] — ZERO rear wrap!
    # =========================================================================
    bm_ep_elbow = bmesh.new()
    # Dark cast-stainless 90° downward elbow bolted atop EGR valve with 2x M8 flange nuts (b3iAK_1553k_1!)
    ck.add_sim_box(bm_ep_elbow, (-1.12, 3.07, 1.62), (0.44, 0.055, 0.26), bevel_sim=0.025)
    ck.add_sim_tube_path(
        bm_ep_elbow,
        [(-1.12, 3.07, 1.62), (-1.12, 3.22, 1.62), (-0.92, 3.26, 1.62)],
        radius_mm=15.0,
        segs=20,
        samples_per_seg=6,
    )
    ck.make_part_mesh("front_egr_pipe_bellows", "cast_90deg_elbow", bm_ep_elbow, col, "MAT_Cast_Iron_Exhaust")

    bm_ep_nuts = bmesh.new()
    ck.add_sim_flange_bolt(bm_ep_nuts, (-1.28, 3.10, 1.62), (0, 1, 0), 5.5, 6.5, 8.5)
    ck.add_sim_flange_bolt(bm_ep_nuts, (-0.96, 3.10, 1.62), (0, 1, 0), 5.5, 6.5, 8.5)
    ck.add_sim_flange_bolt(bm_ep_nuts, (1.76, 3.02, 0.84), (0, 0, 1), 5.5, 6.5, 8.5)
    ck.add_sim_flange_bolt(bm_ep_nuts, (1.88, 2.70, 0.84), (0, 0, 1), 5.5, 6.5, 8.5)
    ck.make_part_mesh("front_egr_pipe_bellows", "flange_nuts", bm_ep_nuts, col, "MAT_Zinc_Silver")

    # Main stainless pipe + 7-rib hydroformed bellows + 2-bolt front head flange at [1.82, 2.86, 0.80]!
    bm_ep = bmesh.new()
    egr_pipe_pts = [
        (-0.92, 3.26, 1.62),
        (-0.12, 3.25, 1.62),
        (0.75, 3.20, 1.58),
        (1.52, 3.08, 1.44),
        (1.80, 2.94, 1.18),
        (1.82, 2.86, 0.80),
    ]
    ck.add_sim_corrugated_path(
        bm_ep, egr_pipe_pts, base_r_mm=13.2, rib_amp_mm=3.2, ribs_total=8, segs=22, u_start=0.52, u_end=0.78
    )
    ck.add_two_bolt_oval_flange(bm_ep, (1.82, 2.86, 0.80), (0, 0, 1), (0.35, 1.0, 0), 52.0, 34.0, 8.0, 13.0)
    ck.make_part_mesh("front_egr_pipe_bellows", "corrugated_stainless_pipe", bm_ep, col, "MAT_Stainless_Bellows")

    # Woven stainless wire-mesh damping collar right beside bellows (exact detail in yt_b3iAK_1553k_1!)
    bm_ep_mesh = bmesh.new()
    ck.add_sim_tube_path(
        bm_ep_mesh, [(0.42, 3.22, 1.60), (0.78, 3.20, 1.58)], radius_mm=16.5, segs=20, samples_per_seg=4
    )
    ck.make_part_mesh("front_egr_pipe_bellows", "wire_mesh_collar", bm_ep_mesh, col, "MAT_Braided_Mesh")

    # =========================================================================
    # 5. MAP SENSOR (89421-20200) + WHITE GAS FILTER (90917-11036) + GLOW PLUGS & BUSBAR
    # =========================================================================
    bm_map = bmesh.new()
    ck.add_sim_box(bm_map, (-1.42, 3.22, 1.44), (0.28, 0.20, 0.22), bevel_sim=0.03)
    ck.add_sim_cyl(bm_map, (-1.42, 3.12, 1.44), (-1.42, 3.04, 1.44), 0.035, 0.035, 12)
    ck.make_part_mesh("map_sensor_filter", "denso_map_body", bm_map, col, "MAT_PA66_Black")

    bm_mf = bmesh.new()
    ck.add_sim_cyl(bm_mf, (-1.54, 3.10, 1.56), (-1.54, 2.94, 1.56), 0.085, 0.085, 20)
    ck.make_part_mesh("map_sensor_filter", "white_gas_filter", bm_mf, col, "MAT_Label_White")

    bm_mh = bmesh.new()
    ck.add_sim_tube_path(
        bm_mh, [(-1.42, 3.06, 1.44), (-1.54, 3.12, 1.56)], radius_mm=3.2, segs=10, samples_per_seg=4
    )
    ck.add_sim_tube_path(
        bm_mh, [(-1.54, 2.94, 1.56), (-1.48, 2.86, 1.38)], radius_mm=3.2, segs=10, samples_per_seg=4
    )
    ck.make_part_mesh("map_sensor_filter", "vacuum_hoses", bm_mh, col, "MAT_EPDM_Rubber")

    # 4x Ceramic Glow Plugs + Single Metal Power Busbar along front-upper head (c3ky4c_q1HA!)
    bm_glw = bmesh.new()
    bm_bus = bmesh.new()
    for cx in CYL_X:
        ck.add_sim_cyl(bm_glw, (cx + 0.16, 2.88, 0.60), (cx + 0.16, 3.16, 0.72), 0.042, 0.032, 14)
        ck.add_sim_hex_nut(bm_bus, (cx + 0.16, 3.17, 0.73), (0, 0.9, 0.4), across_flats_mm=8.0, length_mm=6.0)
    ck.add_sim_box(bm_bus, (0.16, 3.15, 0.72), (3.08, 0.055, 0.025), bevel_sim=0.008)
    ck.make_part_mesh("glow_plugs_busbar", "glow_plug_stems", bm_glw, col, "MAT_Zinc_Silver")
    ck.make_part_mesh("glow_plugs_busbar", "copper_power_busbar", bm_bus, col, "MAT_Copper")

    # =========================================================================
    # 6. LOW-TUCKED FORGED COMMON RAIL (23810-0R010, RAIL_Y=3.30, RAIL_Z=0.74, ad_rail.png!)
    # =========================================================================
    bm_rail = bmesh.new()
    # Forged high-pressure accumulator tube
    ck.add_sim_cyl(bm_rail, (-1.62, RAIL_Y, RAIL_Z), (1.72, RAIL_Y, RAIL_Z), 0.115, 0.115, 28)
    # 2 forged mounting feet bolting rail solidly down to front cylinder head ledge
    for fx in (-1.02, 0.72):
        ck.add_sim_box(bm_rail, (fx, RAIL_Y - 0.14, RAIL_Z - 0.02), (0.20, 0.22, 0.22), bevel_sim=0.03)
    # 5 Upward-Angled Radial M14 Outlet/Inlet Bosses (4 injectors + Port #4 HP3 feed = ad_rail.png #2 & #3!)
    for px in (-1.36, -0.52, 0.42, 0.96, 1.42):
        ck.add_sim_cyl(bm_rail, (px, RAIL_Y + 0.02, RAIL_Z), (px, RAIL_Y + 0.13, RAIL_Z - 0.06), 0.065, 0.058, 16)
    ck.make_part_mesh("common_rail", "forged_rail_body", bm_rail, col, "MAT_Cast_Iron_Dark")

    # -X Axial End: FRP Sensor (89458-20020) & +X Axial End: Electronic PRD Solenoid Valve
    bm_frp = bmesh.new()
    ck.add_sim_hex_nut(bm_frp, (-1.70, RAIL_Y, RAIL_Z), (1, 0, 0), across_flats_mm=27.0, length_mm=18.0)
    ck.add_sim_hex_nut(bm_frp, (1.80, RAIL_Y, RAIL_Z), (1, 0, 0), across_flats_mm=27.0, length_mm=20.0)
    ck.make_part_mesh("common_rail", "frp_prd_hex", bm_frp, col, "MAT_Zinc_Gold")

    bm_prd = bmesh.new()
    ck.add_sim_cyl(bm_prd, (-1.78, RAIL_Y, RAIL_Z), (-1.94, RAIL_Y, RAIL_Z), 0.075, 0.070, 18)
    ck.add_sim_cyl(bm_prd, (1.88, RAIL_Y, RAIL_Z), (2.10, RAIL_Y, RAIL_Z), 0.095, 0.090, 20)
    ck.make_part_mesh("common_rail", "frp_prd_connectors", bm_prd, col, "MAT_PA66_Black")

    # =========================================================================
    # 7. CAM-DRIVEN DENSO HP3 SUPPLY PUMP (22100-0R020) + SCV + VACUUM PUMP (29300-26010)
    # =========================================================================
    bm_hp3 = bmesh.new()
    # Main radial-piston cast housing mounted flush on +X intake-cam end [2.15, 3.22, 0.42]
    ck.add_sim_cyl(bm_hp3, (1.98, 3.22, 0.42), (2.56, 3.22, 0.42), 0.36, 0.32, 26)
    # 3 Radial plunger heads (top, front-lower, rear-lower)
    ck.add_sim_box(bm_hp3, (2.28, 3.52, 0.42), (0.30, 0.22, 0.30), bevel_sim=0.04)
    ck.add_sim_box(bm_hp3, (2.28, 3.02, 0.68), (0.28, 0.22, 0.24), (0.7, 0, 0), bevel_sim=0.04)
    ck.add_sim_box(bm_hp3, (2.28, 3.02, 0.16), (0.28, 0.22, 0.24), (-0.7, 0, 0), bevel_sim=0.04)
    # High-pressure outlet spigot meeting Builder #1 Pipe #5 [2.12, 3.48, 0.46]!
    ck.add_sim_cyl(bm_hp3, (2.22, 3.48, 0.44), (2.10, 3.48, 0.46), 0.068, 0.062, 16)
    ck.make_part_mesh("hp_pump_scv", "hp3_cast_body", bm_hp3, col, "MAT_Cast_Aluminum")

    # Silver/Zinc SCV Solenoid (04226-0L010) pointing +X toward battery/airbox + Fuel Temp Sensor!
    bm_scv = bmesh.new()
    ck.add_sim_cyl(bm_scv, (2.48, 3.16, 0.56), (2.82, 3.16, 0.56), 0.115, 0.105, 22)
    ck.add_sim_box(bm_scv, (2.52, 3.16, 0.56), (0.06, 0.34, 0.22), bevel_sim=0.02)
    ck.add_sim_cyl(bm_scv, (2.30, 3.04, 0.12), (2.30, 2.86, 0.12), 0.055, 0.050, 6)
    ck.make_part_mesh("hp_pump_scv", "scv_solenoid_steel", bm_scv, col, "MAT_Zinc_Silver")

    bm_scv_p = bmesh.new()
    ck.add_electrical_plug(bm_scv_p, bm_scv_p, (2.86, 3.16, 0.56), (22, 18, 22))
    ck.make_part_mesh("hp_pump_scv", "scv_plug", bm_scv_p, col, "MAT_Connector_Grey")

    # Curved steel fuel inlet/overflow banjo pipes on HP3 (ad_tnvd-1.png #5 & #11)
    bm_hp3_p = bmesh.new()
    bm_hp3_b = bmesh.new()
    ck.add_sim_banjo(bm_hp3_p, bm_hp3_b, (2.42, 3.44, 0.18), (0, 1, 0), outer_r_mm=9.0, thick_mm=10.0, bolt_af_mm=14.0)
    ck.add_sim_tube_path(bm_hp3_p, [(2.42, 3.44, 0.18), (2.54, 3.42, -0.08), (2.54, 3.26, -0.22)], radius_mm=4.2, segs=12)
    ck.make_part_mesh("hp_pump_scv", "hp3_banjo_pipes", bm_hp3_p, col, "MAT_Zinc_Silver")
    ck.make_part_mesh("hp_pump_scv", "hp3_banjo_bolts", bm_hp3_b, col, "MAT_Zinc_Gold")

    # Cam-Driven Vane Vacuum Pump (29300-26010) on +X Exhaust Cam End [2.08, 3.38, -0.36]
    bm_vp = bmesh.new()
    ck.add_sim_cyl(bm_vp, (1.96, 3.38, -0.36), (2.44, 3.38, -0.36), 0.31, 0.29, 26)
    # Rear cover bolts + vacuum outlet spigot
    for a in (0.4, 2.0, 3.6, 5.2):
        ck.add_sim_flange_bolt(
            bm_vp, (2.45, 3.38 + math.cos(a) * 0.24, -0.36 + math.sin(a) * 0.24), (1, 0, 0), 4.0, 5.0, 6.5
        )
    ck.add_sim_cyl(bm_vp, (2.22, 3.44, -0.62), (2.22, 3.44, -0.82), 0.062, 0.058, 16)
    ck.make_part_mesh("vacuum_pump", "cast_vacuum_pump", bm_vp, col, "MAT_Cast_Aluminum_Bright")

    # =========================================================================
    # 8. FIREWALL 4-HOSE DIESEL FUEL FILTER STATION (23300-26060) + HAND PRIMER ("ЛЯГУШКА")
    # =========================================================================
    fx, fy, fz = 2.55, 2.75, -1.75
    bm_ff_alu = bmesh.new()
    # Cast top head + firewall mounting bracket
    ck.add_sim_cyl(bm_ff_alu, (fx, fy + 0.28, fz), (fx, fy + 0.44, fz), 0.30, 0.28, 26)
    ck.add_sim_box(bm_ff_alu, (fx, fy + 0.28, fz - 0.58), (0.34, 0.46, 0.96), bevel_sim=0.04)
    # 4 Steel hose barbs on top head
    for dx, dz in ((-0.09, -0.09), (0.09, -0.09), (-0.09, 0.09), (0.09, 0.09)):
        ck.add_sim_cyl(bm_ff_alu, (fx + dx, fy + 0.42, fz + dz), (fx + dx, fy + 0.56, fz + dz), 0.032, 0.032, 12)
    ck.make_part_mesh("fuel_filter", "cast_head_bracket", bm_ff_alu, col, "MAT_Cast_Aluminum")

    bm_ff_can = bmesh.new()
    # Black spin-on filter housing + black diaphragm hand-primer plunger button on top!
    ck.add_sim_cyl(bm_ff_can, (fx, fy - 0.34, fz), (fx, fy + 0.28, fz), 0.27, 0.28, 28)
    ck.add_sim_cyl(bm_ff_can, (fx, fy + 0.44, fz), (fx, fy + 0.58, fz), 0.16, 0.15, 24)
    ck.make_part_mesh("fuel_filter", "filter_can_and_primer", bm_ff_can, col, "MAT_PA66_Black")

    bm_ff_sed = bmesh.new()
    ck.add_sim_cyl(bm_ff_sed, (fx, fy - 0.34, fz), (fx, fy - 0.48, fz), 0.09, 0.075, 18)
    ck.make_part_mesh("fuel_filter", "water_sedimenter", bm_ff_sed, col, "MAT_Label_White")

    # Molded EPDM Fuel Filter -> HP3 Supply Hose ('DO NOT KINK FUEL') + Tank Supply/Return Hoses + Spring Clamps!
    bm_ff_h = bmesh.new()
    bm_ff_cl = bmesh.new()
    c_sup = ck.add_sim_tube_path(
        bm_ff_h,
        [(fx + 0.09, fy + 0.52, fz + 0.09), (2.78, 3.36, -0.95), (2.72, 3.32, -0.22), (2.54, 3.26, -0.22)],
        radius_mm=5.2,
        segs=12,
    )
    c_t1 = ck.add_sim_tube_path(
        bm_ff_h, [(fx + 0.09, fy + 0.52, fz - 0.09), (2.68, 3.15, -2.55), (2.62, 1.85, -2.95)], radius_mm=5.0, segs=12
    )
    c_t2 = ck.add_sim_tube_path(
        bm_ff_h, [(fx - 0.09, fy + 0.52, fz - 0.09), (2.42, 3.12, -2.55), (2.38, 1.85, -2.95)], radius_mm=4.6, segs=12
    )
    for ch, r_mm in ((c_sup, 5.2), (c_t1, 5.0), (c_t2, 4.6)):
        ck.add_spring_clamp_on_chain(bm_ff_cl, ch, 0.06, r_mm)
        ck.add_spring_clamp_on_chain(bm_ff_cl, ch, 0.94, r_mm)
    ck.make_part_mesh("fuel_filter", "epdm_fuel_hoses", bm_ff_h, col, "MAT_EPDM_Rubber")
    ck.make_part_mesh("fuel_filter", "hose_spring_clamps", bm_ff_cl, col, "MAT_Zinc_Silver")

    bpy.context.view_layer.update()
    if export_path:
        return ck.export_collection_to_glb(col_name, export_path)
    return {"collection": col_name, "objects": len(col.objects)}


if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True)
    out = os.path.abspath(
        os.path.join(os.path.dirname(__file__), "..", "..", "public", "models", "2ad_fhv_intake_egr_fuel.glb")
    )
    print("BUILD_2:", build_intake_egr_fuel(out))
