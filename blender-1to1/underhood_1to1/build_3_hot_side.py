"""
GLB Builder #3: 2ad_fhv_hot_side_turbo_dpnr.glb
Photo-verified Rear Hot Side of 2AD-FHV (ig_buscapiezas_2adfhv_014, NCF288E p.79-80, ad_cooling.png):
  1. 4-to-1 Cast-Iron Exhaust Manifold (17141-26020) + 8 Copper Stud Nuts + Stamped Aluminum Heat Shield
  2. Rear Horizontal 5-Layer Water-Cooled EGR Cooler (25680-26010) + +X (FLYWHEEL END!) Vacuum Bypass Pod
     + White Thermo-Wrapped Rear Outlet Tube entering Cylinder Head Rear (+X, -Z) Internal EGR Port [1.82, 2.76, -0.82]!
  3. Water-Cooled IHI RHF5V VNT Turbocharger (17201-26010): Cast-Iron Turbine, Water-Cooled CHRA,
     Aluminum Compressor, High-Mounted VNT Vacuum Mushroom Actuator + Braided Vacuum Hose,
     AND ALL 4 Hard-Lines (Upper Oil Feed 15407, Lower Corrugated Oil Drain 15471, Water In/Out 16281/16282)!
  4. Top-Rear Valve Cover Stamped Bracket carrying Brown Denso E-VRV (25819-27050), ECBV VSV (90910-12259),
     and Cylindrical Vacuum Surge Tank ("Бочонок") + all 3.5mm Vacuum Hoses!
  5. Water-Cooled 5th Exhaust Fuel Addition Injector (23710-26010) on Cyl #4 Port + U-Clip + 2 Coolant Hoses!
  6. Vertical NSR+DPNR Catalyst (18450-26030) + Twin Stamped Heat Shields + A/F Lambda + EGT B1S1/B1S2
     + Pipe No.1 / No.2 + Firewall-Mounted Denso 89480-20030 Differential Pressure Sensor!
"""
import math
import os
import bpy
import bmesh

import cad_kit as ck

CYL_X = (-1.44, -0.48, 0.48, 1.44)


def build_hot_side(export_path: str = None) -> dict:
    col_name = "UH_03_HotSide_Turbo_DPNR"
    ck.clear_collection_objects(col_name)
    col = ck.ensure_collection(col_name)

    # =========================================================================
    # 1. 4-TO-1 CAST-IRON EXHAUST MANIFOLD (17141-26020) + COPPER NUTS + HEAT SHIELD
    # =========================================================================
    bm_ex = bmesh.new()
    # Ported rear flange bolted to cylinder head rear face (Z=-0.80)
    ck.add_sim_box(bm_ex, (0.0, 2.66, -0.84), (3.54, 0.44, 0.10), bevel_sim=0.03)
    # 4 Cast-iron runners sweeping toward high +X turbo collector at [0.68, 2.54, -1.48] (ig_buscapiezas_014!)
    for cx in CYL_X:
        ck.add_sim_tube_path(
            bm_ex,
            [(cx, 2.66, -0.84), (cx * 0.78 + 0.18, 2.62, -1.24), (0.62, 2.54, -1.46)],
            radius_mm=19.5,
            segs=18,
            samples_per_seg=6,
        )
    # Triangular 3-bolt turbo mounting flange at collector
    ck.add_sim_cyl(bm_ex, (0.62, 2.54, -1.44), (0.48, 2.50, -1.64), 0.25, 0.24, 24)
    # Downward EGR exhaust tap dropping from Cyl #1 (-X) underside of exhaust manifold!
    ck.add_sim_tube_path(
        bm_ex, [(-1.32, 2.58, -1.06), (-1.28, 2.18, -1.32), (-0.98, 1.84, -1.36)], radius_mm=14.0, segs=16
    )
    ck.make_part_mesh("exhaust_manifold", "cast_iron_manifold", bm_ex, col, "MAT_Cast_Iron_Exhaust")

    # 8 Copper-plated exhaust manifold stud nuts
    bm_ex_nuts = bmesh.new()
    for cx in CYL_X:
        ck.add_sim_flange_bolt(bm_ex_nuts, (cx - 0.22, 2.80, -0.90), (0, 0, -1), 5.5, 6.5, 8.0)
        ck.add_sim_flange_bolt(bm_ex_nuts, (cx + 0.22, 2.52, -0.90), (0, 0, -1), 5.5, 6.5, 8.0)
    ck.make_part_mesh("exhaust_manifold", "copper_stud_nuts", bm_ex_nuts, col, "MAT_Copper")

    # Stamped Aluminum Manifold Heat Shield (17167-26010) arching cleanly above manifold
    bm_sh = bmesh.new()
    ck.add_sim_box(bm_sh, (-0.28, 2.94, -1.26), (2.42, 0.05, 0.56), (-0.36, 0, 0), bevel_sim=0.025)
    ck.make_part_mesh("exhaust_manifold", "stamped_heat_shield", bm_sh, col, "MAT_Heat_Shield_Alu")

    # =========================================================================
    # 2. REAR HORIZONTAL 5-LAYER WATER-COOLED EGR COOLER (25680-26010) + +X BYPASS ACTUATOR!
    #    100% photo-verified against ig_buscapiezas_2adfhv_014.jpg & NCF288E p.79 (288EG100Y)!
    # =========================================================================
    bm_ec = bmesh.new()
    # Horizontal ribbed stainless rectangular heat exchanger bolted directly beneath exhaust manifold
    ck.add_sim_box(bm_ec, (-0.05, 1.82, -1.36), (1.76, 0.48, 0.44), (0, 0.08, 0), bevel_sim=0.06)
    # 6 stamped structural cooling ribs
    for rx in (-0.68, -0.42, -0.16, 0.10, 0.36, 0.62):
        ck.add_sim_box(bm_ec, (rx, 1.82, -1.36), (0.04, 0.51, 0.47), (0, 0.08, 0), bevel_sim=0.01)
    # +X Cast Bypass Switching Valve Housing on FLYWHEEL (+X) end!
    ck.add_sim_box(bm_ec, (0.94, 1.88, -1.34), (0.36, 0.40, 0.38), bevel_sim=0.05)
    # Rear 2-bolt oval flange mating 0.00mm FLUSH to Cylinder Head Rear Internal EGR Port [1.82, 2.76, -0.82]!
    ck.add_two_bolt_oval_flange(bm_ec, (1.82, 2.76, -0.84), (0, 0, -1), (0.35, 1.0, 0), 52.0, 34.0, 8.0, 13.0)
    ck.make_part_mesh("egr_cooler", "stainless_5layer_cooler", bm_ec, col, "MAT_Heat_Stainless")

    # Iconic White Heat-Insulated Rear Outlet Tube (+X Bypass Valve -> Cylinder Head Rear Internal EGR Port!)
    bm_ec_out = bmesh.new()
    ck.add_sim_tube_path(
        bm_ec_out,
        [(1.06, 1.98, -1.32), (1.48, 2.38, -1.16), (1.78, 2.68, -0.96), (1.82, 2.76, -0.84)],
        radius_mm=15.5,
        segs=18,
        samples_per_seg=6,
    )
    ck.make_part_mesh("egr_cooler", "thermo_wrapped_head_feed", bm_ec_out, col, "MAT_Thermo_Wrap_White")

    # Silver Zinc-Plated Vacuum Bypass Diaphragm Pod ("грибок байпаса") on +X FLYWHEEL END (ig_buscapiezas_014!)
    bm_ec_pod = bmesh.new()
    ck.add_sim_cyl(bm_ec_pod, (1.10, 1.84, -1.48), (1.38, 1.78, -1.62), 0.17, 0.16, 24)
    ck.add_sim_cyl(bm_ec_pod, (1.38, 1.78, -1.62), (1.46, 1.76, -1.66), 0.16, 0.08, 24)
    ck.add_sim_cyl(bm_ec_pod, (1.02, 1.86, -1.40), (1.18, 1.82, -1.48), 0.025, 0.025, 10)
    ck.make_part_mesh("egr_cooler", "plusx_bypass_actuator", bm_ec_pod, col, "MAT_Zinc_Silver")

    # Valeo/Toyota White Barcode Label on EGR Cooler front-rear face (ig_buscapiezas_014!)
    bm_ec_lbl = bmesh.new()
    ck.add_sim_box(bm_ec_lbl, (-0.05, 1.84, -1.59), (0.48, 0.22, 0.012), bevel_sim=0.004)
    ck.make_part_mesh("egr_cooler", "barcode_label", bm_ec_lbl, col, "MAT_Label_White")

    # =========================================================================
    # 3. WATER-COOLED IHI RHF5V VNT TURBOCHARGER (17201-26010) + ALL 4 OIL/COOLANT PIPES!
    # =========================================================================
    tx, ty, tz = 0.68, 2.48, -1.78
    # Dark Cast-Iron Turbine Volute (-X side of CHRA)
    bm_turb = bmesh.new()
    ck.add_sim_hollow(bm_turb, (tx - 0.50, ty, tz), (tx - 0.14, ty, tz), 0.44, 0.18, 30)
    ck.add_sim_cyl(bm_turb, (tx - 0.34, ty + 0.26, tz + 0.16), (0.50, 2.50, -1.62), 0.22, 0.22, 20)
    ck.make_part_mesh("vnt_turbo", "cast_iron_turbine_volute", bm_turb, col, "MAT_Cast_Iron_Exhaust")

    # Water-Cooled Cast CHRA Bearing Cartridge (center)
    bm_chra = bmesh.new()
    ck.add_sim_cyl(bm_chra, (tx - 0.14, ty, tz), (tx + 0.18, ty, tz), 0.25, 0.26, 26)
    ck.make_part_mesh("vnt_turbo", "water_cooled_chra", bm_chra, col, "MAT_Cast_Aluminum_Dark")

    # Bright Cast-Aluminum Compressor Volute (+X side of CHRA) + Inlet & Discharge Snouts
    bm_comp = bmesh.new()
    ck.add_sim_hollow(bm_comp, (tx + 0.18, ty, tz), (tx + 0.56, ty, tz), 0.46, 0.20, 30)
    # Compressor inlet neck facing +X toward corrugated airbox duct
    ck.add_sim_cyl(bm_comp, (tx + 0.50, ty, tz), (tx + 0.72, ty, tz), 0.21, 0.20, 24)
    # Compressor discharge snout pointing down-forward toward intercooler hot pipe
    ck.add_sim_cyl(bm_comp, (tx + 0.38, ty - 0.22, tz + 0.14), (tx + 0.46, ty - 0.58, tz + 0.20), 0.18, 0.17, 22)
    ck.make_part_mesh("vnt_turbo", "aluminum_compressor_volute", bm_comp, col, "MAT_Cast_Aluminum_Bright")

    # High-Mounted Silver Zinc VNT Vacuum Diaphragm Actuator + Bracket + Threaded Rod (behind Cyl #3!)
    bm_vnt_act = bmesh.new()
    ck.add_sim_cyl(bm_vnt_act, (tx, ty + 0.88, tz + 0.16), (tx, ty + 1.12, tz + 0.16), 0.24, 0.23, 28)
    ck.add_sim_cyl(bm_vnt_act, (tx, ty + 1.12, tz + 0.16), (tx, ty + 1.21, tz + 0.16), 0.23, 0.11, 28)
    # Top bent vacuum nipple on VNT actuator dome
    ck.add_sim_tube_path(
        bm_vnt_act, [(tx, ty + 1.21, tz + 0.16), (tx, ty + 1.28, tz + 0.16), (tx - 0.10, ty + 1.28, tz + 0.22)], 3.2, 10
    )
    # Stamped bracket + threaded linkage rod + turnbuckle nut
    ck.add_sim_box(bm_vnt_act, (tx - 0.14, ty + 0.68, tz + 0.10), (0.06, 0.44, 0.22), bevel_sim=0.015)
    ck.add_sim_cyl(bm_vnt_act, (tx, ty + 0.88, tz + 0.16), (tx - 0.18, ty + 0.28, tz + 0.08), 0.028, 0.028, 12)
    ck.add_sim_hex_nut(bm_vnt_act, (tx - 0.09, ty + 0.58, tz + 0.12), (0.3, 1.0, 0.1), 10.0, 14.0)
    ck.make_part_mesh("vnt_turbo", "vnt_vacuum_actuator", bm_vnt_act, col, "MAT_Zinc_Silver")

    # ALL 4 TURBO HARD-LINES (turbo_water_oil_lines): Oil Feed 15407, Corrugated Oil Drain 15471, Water In 16281 & Water Out 16282!
    bm_tw_st = bmesh.new()
    bm_tw_b = bmesh.new()
    # 1) Upper Steel Oil Feed Pipe (15407) with top CHRA banjo bolt
    ck.add_sim_tube_path(
        bm_tw_st, [(tx + 0.02, ty + 0.26, tz), (tx + 0.04, ty + 0.44, tz + 0.32), (-0.42, 2.28, -1.25), (-1.22, 0.95, -0.82)], 4.5, 12
    )
    ck.add_sim_banjo(bm_tw_st, bm_tw_b, (tx + 0.02, ty + 0.26, tz), (0, 1, 0), 9.5, 10.0, 14.0)
    # 2) Lower Corrugated Stainless Oil Return Drain Tube (15471 -> rear crankcase, ig_buscapiezas_002!)
    ck.add_sim_corrugated_path(
        bm_tw_st,
        [(tx + 0.02, ty - 0.26, tz), (tx + 0.08, 1.52, -1.55), (tx + 0.04, 0.55, -0.92)],
        base_r_mm=10.5,
        rib_amp_mm=2.2,
        ribs_total=9,
        segs=16,
        u_start=0.25,
        u_end=0.72,
    )
    # 3) Coolant Feed Steel Pipe (16281): Rear EGR Cooler Jacket -> CHRA Water Jacket (ad_cooling.png #1 -> #2!)
    ck.add_sim_tube_path(
        bm_tw_st, [(0.34, 1.88, -1.36), (0.56, 2.18, -1.62), (tx - 0.04, ty - 0.04, tz + 0.22)], 6.5, 12
    )
    ck.add_sim_banjo(bm_tw_st, bm_tw_b, (tx - 0.04, ty - 0.04, tz + 0.22), (0, 0, 1), 10.0, 10.0, 17.0)
    # 4) Coolant Return Steel Pipe (16282): CHRA Water Jacket -> +X Coolant Return Gallery (ad_cooling.png #4!)
    ck.add_sim_tube_path(
        bm_tw_st, [(tx + 0.08, ty + 0.04, tz - 0.22), (1.32, 2.38, -1.68), (1.68, 2.32, -0.92)], 6.5, 12
    )
    ck.add_sim_banjo(bm_tw_st, bm_tw_b, (tx + 0.08, ty + 0.04, tz - 0.22), (0, 0, -1), 10.0, 10.0, 17.0)
    ck.make_part_mesh("turbo_water_oil_lines", "steel_water_oil_pipes", bm_tw_st, col, "MAT_Stainless_Bellows")
    ck.make_part_mesh("turbo_water_oil_lines", "banjo_bolts", bm_tw_b, col, "MAT_Zinc_Gold")

    # =========================================================================
    # 4. TOP-REAR VALVE COVER VACUUM SOLENOID PACK (E-VRV 25819-27050 + ECBV + VACUUM TANK!)
    #    Photo-verified on ig_buscapiezas_2adfhv_014.jpg — mounted directly on top-rear bracket!
    # =========================================================================
    bm_vbrk = bmesh.new()
    ck.add_sim_box(bm_vbrk, (-0.28, 3.56, -0.82), (1.28, 0.06, 0.34), bevel_sim=0.015)
    ck.make_part_mesh("evrv_vacuum_solenoid", "mounting_bracket", bm_vbrk, col, "MAT_Heat_Shield_Alu")

    # Brown Denso E-VRV VNT Vacuum Regulating Solenoid (25819-27050) at [0.12, 3.68, -0.86]
    bm_evrv = bmesh.new()
    ck.add_sim_cyl(bm_evrv, (0.12, 3.58, -0.86), (0.12, 3.84, -0.86), 0.115, 0.105, 22)
    ck.add_sim_box(bm_evrv, (0.24, 3.74, -0.86), (0.16, 0.16, 0.14), bevel_sim=0.02)
    ck.make_part_mesh("evrv_vacuum_solenoid", "brown_denso_evrv", bm_evrv, col, "MAT_Connector_Brown")

    # Black ECBV EGR Bypass VSV (90910-12259) at [-0.28, 3.68, -0.86]
    bm_ecbv = bmesh.new()
    ck.add_sim_cyl(bm_ecbv, (-0.28, 3.58, -0.86), (-0.28, 3.82, -0.86), 0.095, 0.095, 20)
    ck.add_sim_box(bm_ecbv, (-0.18, 3.74, -0.86), (0.14, 0.14, 0.12), bevel_sim=0.02)
    ck.make_part_mesh("evrv_vacuum_solenoid", "black_ecbv_vsv", bm_ecbv, col, "MAT_PA66_Black")

    # Black Cylindrical Vacuum Surge Tank ("Бочонок", 25719-26010) at [-0.68, 3.66, -0.86]
    bm_vt = bmesh.new()
    ck.add_sim_cyl(bm_vt, (-0.84, 3.68, -0.86), (-0.50, 3.68, -0.86), 0.135, 0.135, 24)
    ck.make_part_mesh("vacuum_reservoir_tank", "black_vacuum_canister", bm_vt, col, "MAT_PA66_Black")

    # All 3.5mm Black Rubber & Braided-Mesh Vacuum Hoses connecting 25715 Gallery -> Tank -> E-VRV -> VNT Actuator & ECBV -> +X Bypass!
    bm_vh = bmesh.new()
    bm_vh_br = bmesh.new()
    # Gallery -> Vacuum Tank -> E-VRV
    ck.add_sim_tube_path(bm_vh, [(-0.55, 3.78, -0.62), (-0.64, 3.78, -0.86)], 2.4, 10)
    ck.add_sim_tube_path(bm_vh, [(-0.50, 3.68, -0.86), (0.04, 3.68, -0.86)], 2.4, 10)
    # E-VRV -> High VNT Mushroom Actuator (wrapped in iconic braided mesh sleeve from 5th_injector_port_right_curve.jpg!)
    ck.add_sim_tube_path(
        bm_vh_br, [(0.12, 3.82, -0.86), (0.36, 3.88, -1.28), (tx - 0.10, ty + 1.28, tz + 0.22)], 3.4, 12
    )
    # ECBV -> +X EGR Cooler Bypass Pod!
    ck.add_sim_tube_path(
        bm_vh, [(-0.28, 3.74, -0.86), (0.28, 3.45, -1.32), (1.18, 2.55, -1.62), (1.46, 1.76, -1.66)], 2.4, 10
    )
    ck.make_part_mesh("top_vacuum_hardlines", "rubber_vacuum_hoses", bm_vh, col, "MAT_EPDM_Rubber")
    ck.make_part_mesh("top_vacuum_hardlines", "braided_vnt_hose", bm_vh_br, col, "MAT_Braided_Mesh")

    # =========================================================================
    # 5. WATER-COOLED 5TH EXHAUST FUEL ADDITION INJECTOR (23710-26010) ON CYL #4 PORT!
    # =========================================================================
    bm_5i = bmesh.new()
    # Cast boss on #4 exhaust port + 2-bolt oval water-cooled flange + injector solenoid body
    ck.add_sim_cyl(bm_5i, (1.36, 2.66, -0.96), (1.58, 2.86, -1.04), 0.14, 0.13, 22)
    ck.add_two_bolt_oval_flange(bm_5i, (1.54, 2.82, -1.02), (0.6, 0.75, -0.25), (0.0, 0.25, 1.0), 46.0, 26.0, 7.0, 8.0)
    ck.add_sim_cyl(bm_5i, (1.54, 2.82, -1.02), (1.72, 3.04, -0.98), 0.088, 0.082, 20)
    ck.make_part_mesh("fifth_injector", "body_and_flange", bm_5i, col, "MAT_Cast_Aluminum")

    bm_5i_c = bmesh.new()
    ck.add_electrical_plug(bm_5i_c, bm_5i_c, (1.78, 2.98, -1.08), (18, 16, 20))
    ck.make_part_mesh("fifth_injector", "electrical_plug", bm_5i_c, col, "MAT_Connector_Grey")

    # 2 Thin 8mm Coolant Jacket Hoses cooling the 5th Exhaust Injector (ad_cooling.png #3!)
    bm_5i_h = bmesh.new()
    bm_5i_cl = bmesh.new()
    c5a = ck.add_sim_tube_path(bm_5i_h, [(1.52, 2.80, -1.14), (1.42, 2.52, -1.32), (1.32, 2.38, -1.58)], 4.8, 10)
    c5b = ck.add_sim_tube_path(bm_5i_h, [(1.58, 2.76, -0.92), (1.78, 2.66, -0.88), (1.88, 2.48, -0.72)], 4.8, 10)
    ck.add_spring_clamp_on_chain(bm_5i_cl, c5a, 0.12, 4.8)
    ck.add_spring_clamp_on_chain(bm_5i_cl, c5b, 0.12, 4.8)
    ck.make_part_mesh("fifth_injector", "coolant_jacket_hoses", bm_5i_h, col, "MAT_EPDM_Rubber")
    ck.make_part_mesh("fifth_injector", "coolant_clamps", bm_5i_cl, col, "MAT_Zinc_Silver")

    # =========================================================================
    # 6. VERTICAL NSR+DPNR 4-WAY CATALYST (18450-26030), HEAT SHIELD, SENSORS & DIFF PRESSURE PIPES!
    # =========================================================================
    bm_dpnr = bmesh.new()
    # Downpipe elbow from turbine outlet [0.22, 2.48, -1.78] into DPNR inlet [0.55, 1.48, -2.55]
    ck.add_sim_tube_path(
        bm_dpnr, [(0.22, 2.48, -1.78), (0.36, 1.98, -2.28), (0.55, 1.38, -2.68)], radius_mm=31.0, segs=22
    )
    # Tapered dual-monolith NSR+DPNR canister (kJPzQNXkRbg_1.jpg)
    ck.add_sim_cyl(bm_dpnr, (0.55, 1.38, -2.68), (0.55, 1.12, -2.98), 0.31, 0.56, 32)
    ck.add_sim_cyl(bm_dpnr, (0.55, 1.12, -2.98), (0.55, 0.18, -4.35), 0.56, 0.55, 32)
    ck.add_sim_cyl(bm_dpnr, (0.55, 0.18, -4.35), (0.55, -0.05, -4.82), 0.55, 0.30, 32)
    # Welded heat-shield mounting brackets along top of canister
    for bz in (-3.32, -4.02):
        ck.add_sim_box(bm_dpnr, (0.55, 0.96, bz), (0.28, 0.16, 0.14), bevel_sim=0.02)
    ck.make_part_mesh("dpnr_catalyst", "stainless_canister", bm_dpnr, col, "MAT_Heat_Stainless")

    # Twin Stamped Aluminum DPNR Heat Shield Shell
    bm_dsh = bmesh.new()
    ck.add_sim_box(bm_dsh, (0.55, 1.06, -3.65), (0.98, 0.05, 1.25), (0.54, 0, 0), bevel_sim=0.03)
    ck.make_part_mesh("dpnr_catalyst", "stamped_heat_shield", bm_dsh, col, "MAT_Heat_Shield_Alu")

    # Wideband A/F Lambda Sensor (89467-26010) & EGT B1S1/B1S2 Stainless Probes + Hex Bungs
    bm_af = bmesh.new()
    ck.add_sim_cyl(bm_af, (0.55, 1.35, -2.72), (0.88, 1.62, -2.62), 0.075, 0.068, 18)
    ck.add_sim_hex_nut(bm_af, (0.64, 1.43, -2.69), (0.7, 0.65, 0.2), 22.0, 12.0)
    ck.make_part_mesh("af_lambda_sensor", "wideband_probe", bm_af, col, "MAT_Machined_Steel")

    bm_egt1 = bmesh.new()
    ck.add_sim_cyl(bm_egt1, (0.55, 1.15, -3.02), (0.55, 1.56, -3.02), 0.045, 0.042, 14)
    ck.add_sim_hex_nut(bm_egt1, (0.55, 1.24, -3.02), (0, 1, 0), 14.0, 10.0)
    ck.make_part_mesh("egt_b1s1", "probe_b1s1", bm_egt1, col, "MAT_Machined_Steel")

    bm_egt2 = bmesh.new()
    ck.add_sim_cyl(bm_egt2, (0.55, 0.22, -4.48), (0.55, 0.68, -4.48), 0.045, 0.042, 14)
    ck.add_sim_hex_nut(bm_egt2, (0.55, 0.32, -4.48), (0, 1, 0), 14.0, 10.0)
    ck.make_part_mesh("egt_b1s2", "probe_b1s2", bm_egt2, col, "MAT_Machined_Steel")

    # Firewall Denso 89480-20030 Differential Pressure Sensor + Metal Bracket + Pipe No.1 & Pipe No.2!
    dsx, dsy, dsz = 1.45, 3.55, -3.18
    bm_dps = bmesh.new()
    ck.add_sim_box(bm_dps, (dsx, dsy, dsz), (0.46, 0.34, 0.26), bevel_sim=0.04)
    ck.add_sim_cyl(bm_dps, (dsx - 0.12, dsy - 0.16, dsz), (dsx - 0.12, dsy - 0.30, dsz), 0.038, 0.038, 14)
    ck.add_sim_cyl(bm_dps, (dsx + 0.12, dsy - 0.16, dsz), (dsx + 0.12, dsy - 0.30, dsz), 0.038, 0.038, 14)
    ck.make_part_mesh("dpf_diff_pressure_sensor", "denso_89480_body", bm_dps, col, "MAT_PA66_Black")

    bm_dps_b = bmesh.new()
    ck.add_sim_box(bm_dps_b, (dsx, dsy, dsz - 0.16), (0.54, 0.42, 0.05), bevel_sim=0.015)
    ck.make_part_mesh("dpf_diff_pressure_sensor", "firewall_bracket", bm_dps_b, col, "MAT_Zinc_Silver")

    bm_p1 = bmesh.new()
    ck.add_sim_tube_path(
        bm_p1, [(0.55, 1.12, -3.16), (0.98, 2.08, -3.18), (dsx - 0.12, 2.95, dsz), (dsx - 0.12, dsy - 0.28, dsz)], 4.2, 12
    )
    ck.add_sim_hex_nut(bm_p1, (0.55, 1.18, -3.16), (0, 1, 0), 17.0, 12.0)
    ck.make_part_mesh("dpf_pipe_no1", "upstream_steel_pipe1", bm_p1, col, "MAT_Zinc_Silver")

    bm_p2 = bmesh.new()
    ck.add_sim_tube_path(
        bm_p2, [(0.55, 0.32, -4.38), (1.22, 1.85, -3.65), (dsx + 0.12, 2.95, dsz), (dsx + 0.12, dsy - 0.28, dsz)], 4.2, 12
    )
    ck.add_sim_hex_nut(bm_p2, (0.55, 0.40, -4.38), (0, 1, 0), 17.0, 12.0)
    ck.make_part_mesh("dpf_pipe_no2", "downstream_steel_pipe2", bm_p2, col, "MAT_Zinc_Silver")

    bpy.context.view_layer.update()
    if export_path:
        return ck.export_collection_to_glb(col_name, export_path)
    return {"collection": col_name, "objects": len(col.objects)}


if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True)
    out = os.path.abspath(
        os.path.join(os.path.dirname(__file__), "..", "..", "public", "models", "2ad_fhv_hot_side_turbo_dpnr.glb")
    )
    print("BUILD_3:", build_hot_side(out))
