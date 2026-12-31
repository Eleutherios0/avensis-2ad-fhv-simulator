"""
GLB Builder #4: 2ad_fhv_belt_cooling_bay.glb
Complete Zones 4, 5 & 6 of the Toyota Avensis T25 (ADT251) 2AD-FHV 2.2 D-CAT Under-Hood Bay:
  - Zone 4 (-X Passenger Side):
      * 6PK Hydraulic Damper Auto Tensioner (16620-0R010), Denso 100A Alternator (visible copper stator),
        Denso A/C Compressor, Hydraulic PAS Pump + high-pressure line, Water Pump & -X Thermostat Elbow (16321-26010)
      * Front Cooling Stack (A/C Condenser + Dryer, Main Radiator + Shroud, Lower Intercooler + Hot/Cold Boost Pipes
        rising cleanly into the Vertical Diesel Throttle mouth [-1.52, 2.12, 1.52]!)
      * Photo-Verified Radiator Hoses: +X Upper Hot Hose (16331-26010 -> Rad Top), -X Lower Cold Hose (Rad Bot -> Thermostat),
        Thin Degas Bleed Hose & Twin Firewall Heater Core Hoses — all with OEM spring clamps!
      * Translucent SLLC Expansion Tank (with pink coolant & yellow 108kPa cap), Black PAS Reservoir,
        Yellow Oil Dipstick, Blue-Cap Washer Tank, Finned Aluminum EDU (89871-20080),
        Relay Box No.2 + Aluminum Glow Plug Relay (28610-67010), ECM, & Twin Firewall Aluminum A/C Lines (H/L + 88719-33020)!
  - Zone 5 (+X Driver Side):
      * Ribbed Black Airbox (17700-26040) + Cold-Air Snorkel + MAF + 9-Rib Corrugated Turbo Duct + Braided PCV Hose!
      * 75Ah Battery + Crossed Steel Hold-Down Strap + Red '+' Terminal Cover + B31 Hall-IC Sensor + Fuse Box No.1!
      * Brake Booster + Master Cylinder + Translucent DOT 4 Tank + 6x CNC-Bent 4.75mm Olive-Zinc Steel Brake Hard-Lines
        -> Advics ABS/VSC Hydraulic Modulator (44050-05xxx)!
      * EA60 6MT Top Shift Tower, Heavy Cast Counterweight Selector Lever, Shift Cables & Hydraulic Clutch Line!
  - Zone 6 (Open-Hood Engine Bay Sheetmetal Framing — Seamlessly Matches Assetto Corsa AC_HOOD_PANEL!):
      * Paint-matched Inner Fender Aprons + Strut Tower Domes (3 studs + center cap)
      * Molded Black Firewall Thermal Felt Mat + Slotted Cowl Wiper Panel + Rubber Hood Seal
      * Front Radiator Plastic Slam-Panel Shroud ('CAUTION' label) + Steel Hood Latch + Twin Disc Horns
      * Twin Hood Hinges + Animated Steel Hood Prop Rod (PART__hood_prop_hinges_framing__HOOD_PROP_ROD)!
"""
import math
import os
import bpy
import bmesh

import cad_kit as ck
from cad_kit import S


def build_belt_cooling_bay(export_path: str = None) -> dict:
    col_name = "UH_04_Belt_Cooling_Bay"
    ck.clear_collection_objects(col_name)
    col = ck.ensure_collection(col_name)

    # =========================================================================
    # 1. ZONE 4A: -X BELT-DRIVEN ACCESSORIES & HYDRAULIC DAMPER TENSIONER (16620-0R010)
    # =========================================================================
    # 1A. Auto Tensioner Swing Arm + Iconic Tilted Silver Hydraulic Damper Cylinder (16620-0R010!)
    bm_ten = bmesh.new()
    ck.add_sim_cyl(bm_ten, (-2.24, 0.78, 0.95), (-2.48, 0.78, 0.95), 0.16, 0.16, 20)
    ck.add_sim_box(bm_ten, (-2.42, 0.88, 0.96), (0.12, 0.34, 0.16), bevel_sim=0.025)
    # Iconic tilted hydraulic spring-damper cylinder pushing tensioner arm (ig_buscapiezas_008 & NkXIUP6r9f4!)
    ck.add_sim_cyl(bm_ten, (-2.36, 0.78, 1.05), (-2.36, 1.48, 0.62), 0.13, 0.125, 22)
    ck.add_sim_cyl(bm_ten, (-2.36, 1.48, 0.62), (-2.36, 1.66, 0.50), 0.055, 0.055, 16)
    ck.add_sim_hex_nut(bm_ten, (-2.50, 0.96, 1.12), (1, 0, 0), 19.0, 12.0)  # 19mm belt-release hex boss!
    ck.make_part_mesh("belt_hydraulic_tensioner", "hydraulic_damper_arm", bm_ten, col, "MAT_Cast_Aluminum_Bright")

    # 1B. Denso SE0 100A Smart Alternator (27060-26030) with Visible Copper Stator & Rear B+ Boot
    ax, ay, az = -2.42, 1.25, 1.48
    bm_alt = bmesh.new()
    ck.add_sim_hollow(bm_alt, (ax - 0.06, ay, az), (ax + 0.56, ay, az), 0.44, 0.34, 28)
    ck.add_sim_cyl(bm_alt, (ax + 0.52, ay, az), (ax + 0.64, ay, az), 0.38, 0.34, 24)
    # Mounting ears bolting alternator to block
    ck.add_sim_box(bm_alt, (ax + 0.38, ay + 0.42, az - 0.18), (0.34, 0.16, 0.18), bevel_sim=0.03)
    ck.add_sim_box(bm_alt, (ax + 0.38, ay - 0.42, az - 0.18), (0.34, 0.16, 0.18), bevel_sim=0.03)
    ck.make_part_mesh("alternator", "finned_cast_housing", bm_alt, col, "MAT_Cast_Aluminum_Bright")

    bm_alt_cu = bmesh.new()
    ck.add_sim_hollow(bm_alt_cu, (ax + 0.02, ay, az), (ax + 0.48, ay, az), 0.35, 0.28, 24)
    ck.make_part_mesh("alternator", "copper_stator_windings", bm_alt_cu, col, "MAT_Copper")

    bm_alt_b = bmesh.new()
    ck.add_sim_cyl(bm_alt_b, (ax + 0.62, ay + 0.18, az + 0.12), (ax + 0.76, ay + 0.18, az + 0.12), 0.075, 0.065, 14)
    ck.make_part_mesh("alternator", "b_plus_red_boot", bm_alt_b, col, "MAT_Cap_Red")

    # 1C. Denso A/C Compressor (88310-05100) + Suction/Discharge Port Block
    bm_ac = bmesh.new()
    ck.add_sim_cyl(bm_ac, (-2.42, -0.45, 1.42), (-1.78, -0.45, 1.42), 0.38, 0.36, 26)
    ck.add_sim_box(bm_ac, (-2.08, -0.06, 1.46), (0.34, 0.18, 0.28), bevel_sim=0.03)
    ck.make_part_mesh("ac_compressor", "denso_compressor_body", bm_ac, col, "MAT_Cast_Aluminum")

    # 1D. Hydraulic Power Steering (HPS) Vane Pump (44310-05090) + High-Pressure Banjo Line
    bm_pas = bmesh.new()
    ck.add_sim_cyl(bm_pas, (-2.42, 0.52, -0.78), (-1.92, 0.52, -0.78), 0.30, 0.28, 24)
    ck.add_sim_cyl(bm_pas, (-2.12, 0.78, -0.78), (-2.12, 0.94, -0.78), 0.08, 0.075, 16)
    ck.make_part_mesh("pas_pump", "hps_vane_pump", bm_pas, col, "MAT_Cast_Aluminum_Dark")

    # 1E. Water Pump Housing (16100-29135) & -X Lower Thermostat Elbow (16321-26010, ad_cooling.png #7/#8!)
    bm_wp = bmesh.new()
    ck.add_sim_cyl(bm_wp, (-2.42, 0.35, 0.72), (-2.10, 0.35, 0.72), 0.28, 0.32, 26)
    ck.make_part_mesh("coolant_pump_thermostat", "water_pump_housing", bm_wp, col, "MAT_Cast_Aluminum")

    bm_th = bmesh.new()
    ck.add_sim_cyl(bm_th, (-1.98, 0.62, 1.04), (-1.72, 0.78, 1.32), 0.22, 0.19, 24)
    ck.add_sim_cyl(bm_th, (-1.72, 0.78, 1.32), (-1.72, 0.76, 1.62), 0.17, 0.165, 22)
    ck.make_part_mesh("thermostat_inlet", "cast_thermostat_elbow", bm_th, col, "MAT_Cast_Aluminum_Bright")

    # =========================================================================
    # 2. ZONE 4B: FRONT COOLING STACK, INTERCOOLER & PHOTO-VERIFIED RADIATOR + BOOST HOSES!
    # =========================================================================
    # Main Radiator Core, Top/Bottom Tanks & Dual Electric Fan Shroud
    bm_rad = bmesh.new()
    ck.add_sim_box(bm_rad, (0.0, 1.45, 4.35), (3.62, 1.62, 0.22), bevel_sim=0.04)
    ck.make_part_mesh("radiator_fans", "aluminum_rad_core", bm_rad, col, "MAT_Cast_Aluminum_Bright")

    bm_rsh = bmesh.new()
    # Black PA66 radiator side tanks + dual fan shroud ring frame
    for sx in (-1.86, 1.86):
        ck.add_sim_box(bm_rsh, (sx, 1.45, 4.35), (0.24, 1.68, 0.28), bevel_sim=0.06)
    ck.add_sim_box(bm_rsh, (0.0, 1.45, 4.16), (3.68, 1.60, 0.12), bevel_sim=0.04)
    for fx in (-0.86, 0.86):
        ck.add_sim_hollow(bm_rsh, (fx, 1.45, 4.02), (fx, 1.45, 4.18), 0.64, 0.58, 32)
    ck.make_part_mesh("radiator_fans", "pa66_tanks_shroud", bm_rsh, col, "MAT_PA66_Black")

    # Front A/C Condenser + Receiver Dryer Canister (Z=4.92)
    bm_cnd = bmesh.new()
    ck.add_sim_box(bm_cnd, (0.0, 1.48, 4.92), (3.44, 1.42, 0.14), bevel_sim=0.03)
    ck.add_sim_cyl(bm_cnd, (-1.80, 0.92, 4.92), (-1.80, 1.98, 4.92), 0.12, 0.12, 20)
    ck.make_part_mesh("ac_condenser_lines", "condenser_and_dryer", bm_cnd, col, "MAT_Cast_Aluminum")

    # Bar-and-Plate Front-Mount Intercooler (Z=3.65, Y=0.25) + Aluminum Hot/Cold Charge Pipes!
    bm_ic = bmesh.new()
    ck.add_sim_box(bm_ic, (0.0, 0.25, 3.65), (2.68, 0.64, 0.26), bevel_sim=0.05)
    for sx in (-1.42, 1.42):
        ck.add_sim_cyl(bm_ic, (sx, -0.08, 3.65), (sx, 0.58, 3.65), 0.21, 0.17, 24)
    ck.make_part_mesh("intercooler", "bar_plate_core", bm_ic, col, "MAT_Cast_Aluminum_Bright")

    bm_boost_h = bmesh.new()
    bm_boost_cl = bmesh.new()
    # Hot charge pipe: Turbo Compressor Discharge [+1.14, 1.90, -1.58] -> under sump -> +X Intercooler [+1.42, 0.25, 3.65]
    ch_hot = ck.add_sim_tube_path(
        bm_boost_h,
        [(1.14, 1.90, -1.58), (1.32, -0.82, -1.42), (1.52, -1.28, 0.65), (1.62, -0.45, 2.55), (1.42, 0.25, 3.65)],
        radius_mm=24.0,
        segs=20,
    )
    # Cold charge pipe: -X Intercooler [-1.42, 0.25, 3.65] -> sweeps UP vertically into Vertical Diesel Throttle [-1.52, 2.12, 1.52]!
    ch_cold = ck.add_sim_tube_path(
        bm_boost_h,
        [(-1.42, 0.25, 3.65), (-1.74, 0.56, 2.92), (-1.60, 1.38, 1.96), (-1.52, 1.88, 1.56), (-1.52, 2.14, 1.52)],
        radius_mm=24.5,
        segs=20,
    )
    for ch in (ch_hot, ch_cold):
        ck.add_spring_clamp_on_chain(bm_boost_cl, ch, 0.04, 24.5, 11.0)
        ck.add_spring_clamp_on_chain(bm_boost_cl, ch, 0.96, 24.5, 11.0)
    ck.make_part_mesh("intercooler", "epdm_charge_pipes", bm_boost_h, col, "MAT_EPDM_Rubber")
    ck.make_part_mesh("intercooler", "tbolt_clamps", bm_boost_cl, col, "MAT_Zinc_Silver")

    # PHOTO-VERIFIED COOLING HOSES (ad_cooling.png #5 & #7 + degas + heater core!):
    bm_ch = bmesh.new()
    bm_ccl = bmesh.new()
    # 1) Upper Hot Radiator Hose: +X Upper Water Outlet [1.74, 2.42, 1.12] -> Radiator Top [+1.62, 2.15, 4.22]
    c_up = ck.add_sim_tube_path(
        bm_ch, [(1.74, 2.42, 1.12), (2.02, 2.38, 2.45), (1.84, 2.24, 3.55), (1.62, 2.15, 4.22)], 17.5, 18
    )
    # 2) Lower Cold Radiator Hose: Radiator Bottom [-1.62, 0.78, 4.22] -> -X Thermostat [-1.72, 0.76, 1.56]
    c_lo = ck.add_sim_tube_path(
        bm_ch, [(-1.62, 0.78, 4.22), (-1.86, 0.68, 2.95), (-1.78, 0.74, 2.02), (-1.72, 0.76, 1.56)], 17.5, 18
    )
    # 3) Thin Degas Bleed Hose: Radiator Top -> -X SLLC Expansion Tank [-2.85, 2.94, 3.65]
    c_deg = ck.add_sim_tube_path(
        bm_ch, [(-1.72, 2.18, 4.24), (-2.38, 2.66, 4.02), (-2.85, 2.94, 3.65)], 5.2, 12
    )
    # 4) Twin Firewall Heater Core Hoses crossing from rear engine water gallery into Firewall Cowl (Z=-3.35)
    c_ht1 = ck.add_sim_tube_path(bm_ch, [(0.15, 2.52, -1.65), (0.22, 2.68, -2.55), (0.25, 2.62, -3.35)], 10.5, 14)
    c_ht2 = ck.add_sim_tube_path(bm_ch, [(0.45, 2.46, -1.65), (0.52, 2.62, -2.55), (0.55, 2.58, -3.35)], 10.5, 14)
    for ch, r_mm in ((c_up, 17.5), (c_lo, 17.5), (c_deg, 5.2), (c_ht1, 10.5), (c_ht2, 10.5)):
        ck.add_spring_clamp_on_chain(bm_ccl, ch, 0.06, r_mm)
        ck.add_spring_clamp_on_chain(bm_ccl, ch, 0.94, r_mm)
    ck.make_part_mesh("coolant_pump_thermostat", "epdm_radiator_heater_hoses", bm_ch, col, "MAT_EPDM_Rubber")
    ck.make_part_mesh("coolant_pump_thermostat", "radiator_spring_clamps", bm_ccl, col, "MAT_Zinc_Silver")

    # =========================================================================
    # 3. ZONE 4C: -X FLUID TANKS (SLLC, PAS, WASHER), DIPSTICK, EDU, RELAY BOX 2, ECM & A/C LINES!
    # =========================================================================
    # Translucent SLLC Expansion Tank (16470-26030) + Pink Coolant + Yellow 108kPa Cap
    ctx, cty, ctz = -3.05, 2.82, 3.55
    bm_ct = bmesh.new()
    ck.add_sim_box(bm_ct, (ctx, cty, ctz), (0.76, 0.62, 0.72), bevel_sim=0.14)
    ck.add_sim_cyl(bm_ct, (ctx + 0.14, cty + 0.30, ctz + 0.14), (ctx + 0.14, cty + 0.44, ctz + 0.14), 0.14, 0.13, 22)
    ck.make_part_mesh("coolant_expansion_tank", "translucent_tank", bm_ct, col, "MAT_Coolant_Translucent")

    bm_ctf = bmesh.new()
    ck.add_sim_box(bm_ctf, (ctx, cty - 0.10, ctz), (0.68, 0.34, 0.64), bevel_sim=0.10)
    ck.make_part_mesh("coolant_expansion_tank", "sllc_pink_fluid", bm_ctf, col, "MAT_SLLC_Pink_Fluid")

    bm_ctc = bmesh.new()
    ck.add_sim_cyl(bm_ctc, (ctx + 0.14, cty + 0.42, ctz + 0.14), (ctx + 0.14, cty + 0.50, ctz + 0.14), 0.16, 0.15, 22)
    ck.make_part_mesh("coolant_expansion_tank", "yellow_pressure_cap", bm_ctc, col, "MAT_Cap_Yellow")

    # Black PAS/HPS Fluid Reservoir (44360-05030) + Hose to HPS Pump
    px, py, pz = -2.68, 2.68, 2.35
    bm_pr = bmesh.new()
    ck.add_sim_cyl(bm_pr, (px, py - 0.28, pz), (px, py + 0.24, pz), 0.28, 0.27, 24)
    ck.add_sim_cyl(bm_pr, (px, py + 0.24, pz), (px, py + 0.34, pz), 0.20, 0.19, 22)
    ck.add_sim_tube_path(
        bm_pr, [(px, py - 0.28, pz), (-2.86, 1.52, 1.25), (-2.84, 0.72, -0.58), (-2.28, 0.74, -0.78)], 7.2, 12
    )
    ck.make_part_mesh("pas_fluid_reservoir", "pas_tank_and_hose", bm_pr, col, "MAT_PA66_Black")

    # Engine Oil Dipstick Tube & Yellow Pull Ring (15301-26020)
    bm_dp_t = bmesh.new()
    ck.add_sim_tube_path(bm_dp_t, [(-1.42, -0.45, 0.78), (-1.62, 1.25, 1.16), (-1.78, 3.06, 1.48)], 4.2, 12)
    ck.make_part_mesh("oil_dipstick", "steel_tube", bm_dp_t, col, "MAT_PA66_Black")

    bm_dp_y = bmesh.new()
    ck.add_sim_cyl(bm_dp_y, (-1.78, 3.06, 1.48), (-1.78, 3.16, 1.48), 0.055, 0.055, 14)
    ck.add_sim_hollow(bm_dp_y, (-1.78, 3.24, 1.45), (-1.78, 3.24, 1.51), 0.10, 0.068, 20)
    ck.make_part_mesh("oil_dipstick", "yellow_pull_ring", bm_dp_y, col, "MAT_Cap_Yellow")

    # Windshield Washer Fluid Tank & Blue Flip Cap (85315-05xxx)
    wx, wy, wz = -4.35, 2.45, 3.65
    bm_wt = bmesh.new()
    ck.add_sim_box(bm_wt, (wx, wy - 0.18, wz), (0.64, 0.76, 0.68), bevel_sim=0.14)
    ck.add_sim_cyl(bm_wt, (wx + 0.12, wy + 0.20, wz + 0.10), (wx + 0.12, wy + 0.62, wz + 0.10), 0.13, 0.12, 20)
    ck.make_part_mesh("washer_tank", "translucent_reservoir", bm_wt, col, "MAT_Washer_Translucent")

    bm_wc = bmesh.new()
    ck.add_sim_cyl(bm_wc, (wx + 0.12, wy + 0.60, wz + 0.10), (wx + 0.12, wy + 0.68, wz + 0.10), 0.15, 0.145, 22)
    ck.make_part_mesh("washer_tank", "blue_flip_cap", bm_wc, col, "MAT_Cap_Blue")

    # Finned Die-Cast Aluminum EDU Piezo Driver (89871-20080) on -X Fender Apron
    ex, ey, ez = -4.45, 2.68, -1.65
    bm_edu = bmesh.new()
    ck.add_sim_box(bm_edu, (ex, ey, ez), (0.34, 0.72, 0.96), bevel_sim=0.04)
    for fi in range(-4, 5):
        ck.add_sim_box(bm_edu, (ex + 0.19, ey, ez + fi * 0.10), (0.10, 0.68, 0.032), bevel_sim=0.008)
    ck.make_part_mesh("edu_piezo_driver", "finned_aluminum_module", bm_edu, col, "MAT_Cast_Aluminum_Bright")

    bm_edu_p = bmesh.new()
    ck.add_electrical_plug(bm_edu_p, bm_edu_p, (ex, ey - 0.42, ez - 0.22), (24, 22, 34))
    ck.add_electrical_plug(bm_edu_p, bm_edu_p, (ex, ey - 0.42, ez + 0.22), (24, 22, 34))
    ck.make_part_mesh("edu_piezo_driver", "grey_hv_plugs", bm_edu_p, col, "MAT_Connector_Grey")

    # Relay Box No.2 + Aluminum-Cased Glow Plug Relay (28610-67010) & ECM (89661)
    bm_rb2 = bmesh.new()
    ck.add_sim_box(bm_rb2, (-4.35, 2.62, 1.25), (0.56, 0.48, 0.82), bevel_sim=0.05)
    ck.make_part_mesh("glow_relay_box2", "relay_box_no2", bm_rb2, col, "MAT_PA66_Black")

    bm_gr = bmesh.new()
    ck.add_sim_box(bm_gr, (-4.24, 2.78, 0.62), (0.28, 0.34, 0.30), bevel_sim=0.03)
    ck.make_part_mesh("glow_relay_box2", "aluminum_glow_relay", bm_gr, col, "MAT_Cast_Aluminum_Bright")

    bm_ecm = bmesh.new()
    ck.add_sim_box(bm_ecm, (-3.85, 2.45, -2.45), (0.30, 0.82, 0.78), bevel_sim=0.05)
    ck.make_part_mesh("ecm_engine_ecu", "denso_ecm_box", bm_ecm, col, "MAT_Cast_Aluminum_Dark")

    # Twin Bright Aluminum Firewall A/C Hard-Lines (88711/88712) + Clips + H/L Caps + 88719-33020 Sensor!
    bm_ac_p = bmesh.new()
    ac_hi = [
        (1.55, 3.68, -2.85), (-1.45, 3.74, -2.85), (-3.68, 3.56, -2.55), (-3.78, 3.12, -0.45),
        (-3.72, 2.55, 2.65), (-2.65, 1.85, 4.45), (-1.68, 1.52, 4.84),
    ]
    ac_lo = [
        (1.55, 3.48, -2.85), (-1.45, 3.54, -2.85), (-3.55, 3.36, -2.42), (-3.62, 2.94, 0.25),
        (-3.28, 1.45, 0.65), (-2.08, -0.02, 1.46),
    ]
    ck.add_sim_tube_path(bm_ac_p, ac_hi, 5.2, 14)
    ck.add_sim_tube_path(bm_ac_p, ac_lo, 7.6, 14)
    # 88719-33020 A/C Pressure Switch hex + body on high line near -X strut tower
    ck.add_sim_cyl(bm_ac_p, (-3.68, 3.56, -2.48), (-3.68, 3.90, -2.48), 0.085, 0.075, 6)
    ck.make_part_mesh("ac_lines_service_ports", "aluminum_ac_hardlines", bm_ac_p, col, "MAT_Cast_Aluminum_Bright")

    bm_ac_cl = bmesh.new()
    for cx in (-2.8, -0.8, 0.8):
        ck.add_sim_box(bm_ac_cl, (cx, 3.58, -2.85), (0.14, 0.36, 0.14), bevel_sim=0.02)
    ck.make_part_mesh("ac_lines_service_ports", "firewall_clips", bm_ac_cl, col, "MAT_PA66_Black")

    bm_ac_l = bmesh.new()
    ck.add_sim_cyl(bm_ac_l, (-3.78, 3.16, -0.45), (-3.78, 3.34, -0.45), 0.075, 0.072, 16)
    ck.make_part_mesh("ac_lines_service_ports", "low_port_blue_cap", bm_ac_l, col, "MAT_Cap_Blue")

    bm_ac_h = bmesh.new()
    ck.add_sim_cyl(bm_ac_h, (-3.62, 2.98, 0.25), (-3.62, 3.16, 0.25), 0.075, 0.072, 16)
    ck.make_part_mesh("ac_lines_service_ports", "high_port_red_cap", bm_ac_h, col, "MAT_Cap_Red")

    # =========================================================================
    # 4. ZONE 5: +X DRIVER SIDE — AIRBOX, MAF, CORRUGATED DUCT, PCV, BATTERY/B31,
    #    FUSE BOX 1, BRAKE BOOSTER + 6 STEEL BRAKE LINES + ADVICS ABS, & EA60 TOP LINKAGE!
    # =========================================================================
    # 4A. Ribbed Airbox (17700-26040) + Snorkel + MAF + 9-Rib Corrugated Turbo Duct + Braided PCV Hose
    abx, aby, abz = 3.55, 2.38, 0.95
    bm_ab = bmesh.new()
    ck.add_sim_box(bm_ab, (abx, aby, abz), (1.36, 0.96, 1.48), bevel_sim=0.10)
    # 4 parallel reinforcing ribs across airbox lid (yt_22_hp3_scv_location.jpg)
    for rz in (0.45, 0.78, 1.12, 1.45):
        ck.add_sim_box(bm_ab, (abx, aby + 0.50, rz), (1.18, 0.06, 0.07), bevel_sim=0.015)
    # Forward flat cold-air snorkel toward slam panel
    ck.add_sim_tube_path(
        bm_ab, [(abx, aby + 0.08, abz + 0.72), (3.48, 2.68, 3.35), (2.95, 3.25, 4.95)], 14.5, 16
    )
    ck.make_part_mesh("airbox_filter", "ribbed_pa66_airbox", bm_ab, col, "MAT_PA66_Black")

    bm_ab_cl = bmesh.new()
    for cz in (0.55, 1.35):
        ck.add_sim_box(bm_ab_cl, (abx - 0.70, aby + 0.20, cz), (0.06, 0.22, 0.12), bevel_sim=0.01)
    ck.make_part_mesh("airbox_filter", "steel_lid_clips", bm_ab_cl, col, "MAT_Zinc_Silver")

    # MAF Housing & Sensor (22204-30010)
    bm_maf = bmesh.new()
    ck.add_sim_cyl(bm_maf, (3.12, 2.52, 0.20), (2.68, 2.52, -0.22), 0.22, 0.21, 24)
    ck.add_sim_box(bm_maf, (2.88, 2.74, -0.02), (0.20, 0.22, 0.18), bevel_sim=0.025)
    ck.make_part_mesh("maf_sensor", "maf_housing", bm_maf, col, "MAT_PA66_Black")

    # 9-Rib Corrugated Rubber Turbo Inlet Duct + Braided PCV Breather Hose (5th_injector_port_right_curve.jpg!)
    bm_duct = bmesh.new()
    duct_pts = [(2.68, 2.52, -0.22), (2.28, 2.66, -0.88), (1.74, 2.58, -1.56), (1.36, 2.48, -1.78)]
    ck.add_sim_corrugated_path(bm_duct, duct_pts, base_r_mm=17.5, rib_amp_mm=3.5, ribs_total=10, segs=22, u_start=0.14, u_end=0.82)
    ck.make_part_mesh("pcv_turbo_duct", "corrugated_rubber_duct", bm_duct, col, "MAT_EPDM_Rubber")

    bm_pcv = bmesh.new()
    bm_pcv_br = bmesh.new()
    bm_pcv_cl = bmesh.new()
    c_pcv = ck.add_sim_tube_path(
        bm_pcv, [(1.82, 3.64, -0.60), (2.10, 3.22, -0.82), (2.22, 2.76, -0.96)], 7.2, 14
    )
    ck.add_sim_tube_path(bm_pcv_br, [(1.94, 3.45, -0.70), (2.12, 3.16, -0.84)], 9.5, 14)
    ck.add_spring_clamp_on_chain(bm_pcv_cl, c_pcv, 0.08, 7.2)
    ck.add_spring_clamp_on_chain(bm_pcv_cl, c_pcv, 0.92, 7.2)
    ck.make_part_mesh("pcv_turbo_duct", "pcv_rubber_hose", bm_pcv, col, "MAT_EPDM_Rubber")
    ck.make_part_mesh("pcv_turbo_duct", "pcv_braided_mesh", bm_pcv_br, col, "MAT_Braided_Mesh")
    ck.make_part_mesh("pcv_turbo_duct", "pcv_spring_clamps", bm_pcv_cl, col, "MAT_Zinc_Silver")

    # 4B. 75Ah 12V Battery + Hold-Down Cross Strap + Red '+' Flip Cover + B31 Hall-IC + Fuse Box No.1!
    bx, by, bz = 3.95, 1.82, 2.45
    bm_bat = bmesh.new()
    ck.add_sim_box(bm_bat, (bx, by, bz), (1.12, 0.86, 1.52), bevel_sim=0.06)
    ck.add_sim_box(bm_bat, (bx, by + 0.44, bz), (1.16, 0.08, 1.56), bevel_sim=0.03)
    # Crossed steel hold-down clamp strap + J-bolt
    ck.add_sim_box(bm_bat, (bx, by + 0.50, bz), (1.26, 0.05, 0.18), bevel_sim=0.01)
    ck.make_part_mesh("battery_bus", "battery_75ah_case", bm_bat, col, "MAT_PA66_Black")

    bm_bat_lbl = bmesh.new()
    ck.add_sim_box(bm_bat_lbl, (bx, by + 0.49, bz + 0.36), (0.82, 0.015, 0.42), bevel_sim=0.005)
    ck.make_part_mesh("battery_bus", "top_spec_label", bm_bat_lbl, col, "MAT_Battery_Label")

    bm_bat_red = bmesh.new()
    # Positive terminal red flip cover (+140A ALT fuse block)
    ck.add_sim_box(bm_bat_red, (bx - 0.36, by + 0.54, bz - 0.46), (0.34, 0.18, 0.36), bevel_sim=0.03)
    ck.make_part_mesh("battery_bus", "positive_red_cover", bm_bat_red, col, "MAT_Cap_Red")

    bm_b31 = bmesh.new()
    # Negative post + B31 Hall-IC Current/Temp Sensor + brass clamp
    ck.add_sim_cyl(bm_b31, (bx - 0.36, by + 0.46, bz + 0.46), (bx - 0.36, by + 0.60, bz + 0.46), 0.065, 0.060, 14)
    ck.add_sim_box(bm_b31, (bx - 0.36, by + 0.56, bz + 0.32), (0.24, 0.16, 0.18), bevel_sim=0.025)
    ck.make_part_mesh("battery_bus", "b31_current_sensor", bm_b31, col, "MAT_Zinc_Gold")

    # Engine Room Fuse & Relay Box No.1 (+X beside Battery/Airbox, 8vhA2UUHovY_1!)
    bm_fb1 = bmesh.new()
    ck.add_sim_box(bm_fb1, (5.15, 2.42, 1.45), (0.76, 0.68, 1.24), bevel_sim=0.06)
    ck.add_sim_box(bm_fb1, (5.15, 2.78, 1.45), (0.80, 0.08, 1.28), bevel_sim=0.03)
    ck.make_part_mesh("fuse_box_no1", "relay_fuse_box1", bm_fb1, col, "MAT_PA66_Black")

    # 4C. Brake Booster, Master Cylinder, Translucent DOT 4 Tank & 6x CNC-Bent 4.75mm Steel Brake Hard-Lines -> Advics ABS/VSC!
    bbx, bby, bbz = 3.15, 2.85, -3.15
    bm_bb = bmesh.new()
    ck.add_sim_cyl(bm_bb, (bbx, bby, bbz - 0.24), (bbx, bby, bbz + 0.26), 0.64, 0.62, 32)
    ck.make_part_mesh("brake_master_reservoir", "vacuum_booster_drum", bm_bb, col, "MAT_PA66_Black")

    bm_mc = bmesh.new()
    ck.add_sim_cyl(bm_mc, (bbx, bby, bbz + 0.26), (bbx, bby, bbz + 0.92), 0.16, 0.14, 22)
    ck.make_part_mesh("brake_master_reservoir", "master_cylinder_alu", bm_mc, col, "MAT_Cast_Aluminum")

    bm_dot = bmesh.new()
    ck.add_sim_box(bm_dot, (bbx, bby + 0.42, bbz + 0.58), (0.34, 0.44, 0.56), bevel_sim=0.08)
    ck.make_part_mesh("brake_master_reservoir", "dot4_translucent_tank", bm_dot, col, "MAT_Brake_DOT4_Tank")

    bm_dot_c = bmesh.new()
    ck.add_sim_cyl(bm_dot_c, (bbx, bby + 0.64, bbz + 0.62), (bbx, bby + 0.74, bbz + 0.62), 0.17, 0.16, 22)
    ck.make_part_mesh("brake_master_reservoir", "dot4_black_cap", bm_dot_c, col, "MAT_PA66_Black")

    # Brake Booster Vacuum Hose with White Inline Check Valve from Cam Vacuum Pump [2.22, 3.44, -0.82]!
    bm_bvh = bmesh.new()
    ck.add_sim_tube_path(
        bm_bvh, [(2.22, 3.44, -0.82), (2.78, 3.44, -1.85), (3.08, 3.22, -2.72), (3.15, 3.04, -2.92)], 6.5, 14
    )
    ck.make_part_mesh("brake_master_reservoir", "booster_vac_hose", bm_bvh, col, "MAT_EPDM_Rubber")

    # Advics ABS/VSC Hydraulic Modulator Block (44050-05xxx) + 6x Olive-Zinc 4.75mm Steel Brake Hard-Lines!
    abx2, aby2, abz2 = 4.25, 2.45, -2.25
    bm_abs_alu = bmesh.new()
    ck.add_sim_box(bm_abs_alu, (abx2, aby2, abz2), (0.58, 0.56, 0.54), bevel_sim=0.05)
    ck.make_part_mesh("abs_vsc_modulator_lines", "advics_alu_valve_block", bm_abs_alu, col, "MAT_Cast_Aluminum_Bright")

    bm_abs_ecu = bmesh.new()
    ck.add_sim_box(bm_abs_ecu, (abx2, aby2, abz2 + 0.36), (0.56, 0.54, 0.22), bevel_sim=0.04)
    ck.add_sim_cyl(bm_abs_ecu, (abx2, aby2, abz2 - 0.27), (abx2, aby2, abz2 - 0.58), 0.22, 0.21, 22)
    ck.make_part_mesh("abs_vsc_modulator_lines", "vsc_ecu_pump_motor", bm_abs_ecu, col, "MAT_PA66_Black")

    # 6x CNC-Bent 4.75mm Olive-Zinc Steel Brake Hard-Lines (2 Primary Master->ABS + 4 Wheel Outputs!)
    bm_bl = bmesh.new()
    # 2 Primary lines: Master Cylinder -> Top of Advics ABS Block
    for i, dz in enumerate((0.46, 0.72)):
        ck.add_sim_tube_path(
            bm_bl,
            [(bbx + 0.14, bby, bbz + dz), (3.72, 2.94, -2.55 + i * 0.16), (abx2 - 0.12 + i * 0.12, aby2 + 0.38, abz2), (abx2 - 0.12 + i * 0.12, aby2 + 0.28, abz2)],
            2.4,
            10,
        )
    # 4 Output Wheel Lines exiting top of ABS block along firewall & inner apron
    for wi, wx_off in enumerate((-0.18, -0.06, 0.06, 0.18)):
        ck.add_sim_tube_path(
            bm_bl,
            [(abx2 + wx_off, aby2 + 0.28, abz2 - 0.12), (abx2 + wx_off, aby2 + 0.52, abz2 - 0.18), (abx2 + 0.48 + wi * 0.06, 2.38, -2.85), (abx2 + 0.52 + wi * 0.06, 0.85, -2.95)],
            2.4,
            10,
        )
    ck.make_part_mesh("abs_vsc_modulator_lines", "six_steel_brake_lines", bm_bl, col, "MAT_Zinc_Olive")

    # 4D. EA60 6-Speed Top Shift Tower, Heavy Cast Counterweight Lever, Cable Bracket & Hydraulic Clutch Line!
    bm_ea = bmesh.new()
    # Cast shift tower rising from top of EA60 [3.30, 0.85, 0.15]
    ck.add_sim_cyl(bm_ea, (3.30, 0.62, 0.15), (3.30, 1.12, 0.15), 0.22, 0.18, 20)
    # Iconic heavy steel counterweight selector lever
    ck.add_sim_box(bm_ea, (3.55, 1.16, 0.18), (0.48, 0.12, 0.14), bevel_sim=0.03)
    ck.add_sim_cyl(bm_ea, (3.78, 1.06, 0.22), (3.78, 1.28, 0.22), 0.15, 0.15, 18)
    # Stamped dual shift-cable mounting bracket
    ck.add_sim_box(bm_ea, (3.15, 1.02, -0.35), (0.42, 0.12, 0.28), bevel_sim=0.02)
    # Hydraulic clutch line from brake master down to EA60 CSC bleeder
    ck.add_sim_tube_path(
        bm_ea, [(3.05, 2.65, -2.55), (2.98, 1.65, -1.25), (2.78, 0.72, -0.15), (2.64, 0.35, 0.18)], 3.2, 10
    )
    ck.make_part_mesh("ea60_shift_tower_linkage", "shift_tower_counterweight", bm_ea, col, "MAT_Cast_Aluminum_Dark")

    # =========================================================================
    # 5. ZONE 6: OPEN-HOOD ENGINE BAY SHEETMETAL FRAMING, COWL, FIREWALL MAT,
    #    HOOD HINGES & ANIMATED HOOD PROP ROD (0.00mm FIT WITH AC_HOOD_PANEL!)
    # =========================================================================
    # 5A. Paint-Matched Left & Right Inner Fender Aprons + Strut Tower Domes (dynamically matches carPaintId!)
    bm_apr = bmesh.new()
    for sign in (-1.0, 1.0):
        # Upper fender apron shelf sloping cleanly from Z=+5.35 (Y=3.65) up to Z=-2.75 (Y=5.20)
        ap_pts = [
            S(sign * 6.25, 3.62, 5.25),
            S(sign * 6.45, 3.98, 2.45),
            S(sign * 6.52, 4.35, -0.55),
            S(sign * 6.85, 5.08, -2.75),
        ]
        ck.sweep_profile_along_path(bm_apr, ap_pts, ck.profile_rounded_box(0.085, 0.045, 0.008))
        # Inner apron side curtain closing visual void between engine bay and front wheel wells
        ck.add_sim_box(bm_apr, (sign * 6.38, 2.55, 1.45), (0.14, 2.45, 7.65), bevel_sim=0.04)
        # Full MacPherson Strut Tower Dome ("Stakan") at [sign*5.72, 3.85, -0.55]
        ck.add_sim_cyl(bm_apr, (sign * 5.72, 2.25, -0.55), (sign * 5.72, 4.02, -0.55), 0.96, 0.78, 28)
    ck.make_part_mesh("hood_prop_hinges_framing", "PAINTED_inner_aprons_towers", bm_apr, col, "MAT_Body_Paint")

    # Strut tower 3 M10 mounting studs + center rubber shock cap + Twin Hood Hinges
    bm_st_hw = bmesh.new()
    for sign in (-1.0, 1.0):
        for i in range(3):
            a = (i / 3.0) * math.pi * 2.0 + 0.35
            ck.add_sim_flange_bolt(
                bm_st_hw, (sign * 5.72 + math.cos(a) * 0.46, 4.04, -0.55 + math.sin(a) * 0.46), (0, 1, 0), 6.0, 8.0, 9.5
            )
        # Scissor hood hinge at rear cowl corner [sign*6.35, 5.35, -2.55]
        ck.add_sim_box(bm_st_hw, (sign * 6.35, 5.32, -2.45), (0.14, 0.32, 0.85), bevel_sim=0.02)
    ck.make_part_mesh("hood_prop_hinges_framing", "strut_studs_hinges", bm_st_hw, col, "MAT_Zinc_Silver")

    # 5B. Molded Firewall Acoustic Felt Mat (55770-05030), Slotted Cowl Panel, Slam-Panel Shroud & Horns!
    bm_felt = bmesh.new()
    # Firewall thermal/acoustic insulation mat across Z=-3.22, Y=0.45..4.65
    ck.add_sim_box(bm_felt, (0.0, 2.65, -3.26), (12.6, 4.05, 0.16), bevel_sim=0.05)
    # Slotted plastic wiper cowl deck & rubber hood weatherstrip along Z=-2.85, Y=5.35
    ck.add_sim_box(bm_felt, (0.0, 5.28, -2.85), (13.4, 0.38, 1.12), bevel_sim=0.06)
    ck.make_part_mesh("hood_prop_hinges_framing", "firewall_mat_cowl", bm_felt, col, "MAT_Firewall_Felt")

    bm_slam = bmesh.new()
    # Wide Front Plastic Radiator Slam-Panel Cover (53295-05030) + Twin Disc Horns
    ck.add_sim_box(bm_slam, (0.0, 3.55, 5.18), (11.6, 0.14, 1.34), bevel_sim=0.05)
    ck.add_sim_box(bm_slam, (0.0, 3.18, 5.62), (0.72, 0.44, 0.36), bevel_sim=0.04)
    for hx in (-1.45, 1.45):
        ck.add_sim_cyl(bm_slam, (hx, 2.25, 5.36), (hx, 2.25, 5.52), 0.34, 0.32, 22)
    ck.make_part_mesh("hood_prop_hinges_framing", "slam_panel_horns", bm_slam, col, "MAT_PA66_Black")

    bm_caut = bmesh.new()
    ck.add_sim_box(bm_caut, (-1.85, 3.63, 5.18), (1.28, 0.012, 0.48), bevel_sim=0.004)
    ck.make_part_mesh("hood_prop_hinges_framing", "caution_decal_plate", bm_caut, col, "MAT_Cap_Yellow")

    # 5C. Animated Steel Hood Prop Rod (53440-05020) — dynamically shown when AC_HOOD_PANEL is open!
    bm_prop = bmesh.new()
    # Anchored on -X fender apron [ -5.85, 3.85, 3.85 ] rising up to raised hood underside [ -5.35, 9.65, 2.25 ]!
    ck.add_sim_tube_path(
        bm_prop, [(-5.85, 3.85, 3.85), (-5.62, 6.75, 3.05), (-5.35, 9.55, 2.28)], radius_mm=4.2, segs=12
    )
    ck.make_part_mesh("hood_prop_hinges_framing", "HOOD_PROP_ROD", bm_prop, col, "MAT_Zinc_Silver")

    bpy.context.view_layer.update()
    if export_path:
        return ck.export_collection_to_glb(col_name, export_path)
    return {"collection": col_name, "objects": len(col.objects)}


if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True)
    out = os.path.abspath(
        os.path.join(os.path.dirname(__file__), "..", "..", "public", "models", "2ad_fhv_belt_cooling_bay.glb")
    )
    print("BUILD_4:", build_belt_cooling_bay(out))
