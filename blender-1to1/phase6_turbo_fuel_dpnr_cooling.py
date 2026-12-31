"""
Phase 6: 1:1 Air Induction, Water-Cooled IHI RHF5V (VB13/VB15) VNT Turbocharger, Front Bar-and-Plate Intercooler,
Cast-Aluminum Intake Manifold, Photo-Verified Horizontal Water-Cooled EGR Cooler,
Denso HP3 1,800-Bar Common-Rail & 4 Piezo Injectors (23670-0R040), 5th Exhaust Injector,
Vertical DPNR 4-Way Catalyst, Differential Pressure Sensor & Pipes, Full 3.6m Underbody Exhaust
(with Real Right-Side -X Muffler Exit!), Radiator/Fan Cooling Stack, Brake Booster/ABS & 12V Bay Electricals.

Photo-verified against:
  - ig_buscapiezas_2adfhv (horizontal rectangular water-cooled EGR cooler bolted directly beneath rear 4-to-1 exhaust manifold!)
  - yt_nkrT_7cDoXI & yt_sjlZlb-Suvk & yt_EJK3mGRQ5dI (360° water-cooled IHI RHF5V VNT turbocharger scrolls, vacuum actuator & oil/coolant pipes)
  - yt_7FKg8fccmO0 (Avensis T25 front lower intercooler & charge pipes)
  - yt_DPAMFMIPVFE & yt_pA_xbPHOPmg (2AD-FHV 177hp aluminum intake manifold, diesel throttle, linear EGR valve & corrugated pipe)
  - yt_pfX6oLti6-A (MB Avensis 2.2 D-CAT 4 piezo injectors, rail, steel lines & HP3 pump)
  - yt_kJPzQNXkRbg, yt_8vhA2UUHovY & yt_2LqRFpemprQ (Removed 2.2 D-CAT DPNR canister, 5th injector & diff pressure sensor)
  - yt_7lwrEhDm2BQ & ig #56 (Exhaust pipe arching over rear double-wishbone axle to right-side -X rear oval muffler!)
  - yt_mrunXWXe720, yt_sC-bJVZerrw, yt_EGtDR7JFO2Y & ig18 (Radiator/condenser/fans, thermostat, battery bracket & heater core pipes)
"""
import math
import bpy
import bmesh
from mathutils import Vector

import avensis_cad_lib as cad
from avensis_cad_lib import S

CYL_X = (-1.44, -0.48, 0.48, 1.44)
REAR_AXLE_Z = -27.55


def build_phase6_all_subsystems():
    root_col = cad.ensure_collection("Avensis_T25_2AD_FHV_1to1")

    col_turbo = cad.ensure_collection("06_Turbo_Intercooler_EGR_Intake", root_col)
    col_fuel = cad.ensure_collection("07_Fuel_HP3_CommonRail_Piezo", root_col)
    col_exh = cad.ensure_collection("08_Exhaust_DPNR_5thInjector", root_col)
    col_cool = cad.ensure_collection("09_Cooling_Brakes_Electrical_Bay", root_col)

    for cname in (
        "06_Turbo_Intercooler_EGR_Intake",
        "07_Fuel_HP3_CommonRail_Piezo",
        "08_Exhaust_DPNR_5thInjector",
        "09_Cooling_Brakes_Electrical_Bay",
    ):
        cad.clear_collection_objects(cname)

    created = []

    # ==========================================================================
    # 1. AIR INDUCTION, IHI RHF5V WATER-COOLED VNT TURBO, INTERCOOLER, INTAKE & HORIZONTAL EGR COOLER
    # ==========================================================================
    # 1A. +X Ribbed Air Cleaner Box, Snorkel, Hot-Wire MAF Sensor & Corrugated Turbo Inlet Duct
    bm_air = bmesh.new()
    cad.add_beveled_box(bm_air, S(3.55, 2.38, 0.95), (0.215, 0.245, 0.165), bevel=0.018)
    # Top ribs on airbox lid
    for rz in (0.35, 0.75, 1.15, 1.55):
        cad.add_beveled_box(bm_air, S(3.55, 3.24, rz), (0.195, 0.012, 0.008), bevel=0.002)
    # Forward Cold-Air Intake Snorkel reaching Radiator Core Support
    snk_pts = cad.catmull_rom_chain([S(3.55, 2.48, 2.15), S(3.48, 2.85, 3.85), S(2.85, 3.45, 5.18)], 7)
    cad.sweep_profile_along_path(bm_air, snk_pts, cad.profile_rounded_box(0.085, 0.042, 0.008))
    # Hot-Wire MAF Sensor Housing on rear outlet of airbox
    cad.add_oriented_cylinder(bm_air, S(3.15, 2.52, -0.15), S(2.55, 2.48, -0.55), 0.038, 0.038, 22)
    cad.add_beveled_box(bm_air, S(2.85, 2.92, -0.35), (0.038, 0.042, 0.032), bevel=0.004)
    created.append(cad.new_mesh_obj("Intake_Airbox_Snorkel_MAF", bm_air, col_turbo, "MAT_PA66_Black"))

    bm_duct = bmesh.new()
    # Corrugated Airbox-to-Turbo Compressor Inlet Duct + Rear Valve-Cover PCV Breather Hose
    cad.add_corrugated_bellows(
        bm_duct, S(2.55, 2.48, -0.55), S(1.18, 2.18, -1.86), 0.038, 0.034, ribs=9, rib_amp=0.0045, segs=22
    )
    pcv_pts = cad.catmull_rom_chain([S(1.75, 3.55, -0.55), S(1.98, 2.95, -1.15), S(1.65, 2.38, -1.42)], 6)
    cad.sweep_profile_along_path(bm_duct, pcv_pts, cad.profile_circle(0.009, 12))
    created.append(cad.new_mesh_obj("Intake_Corrugated_TurboDuct_PCV", bm_duct, col_turbo, "MAT_Rubber_EPDM"))

    # 1B. Rear Cast-Iron 4-to-1 Exhaust Manifold & Water-Cooled IHI RHF5V VNT Turbocharger (nkrT_7cDoXI / EJK3mGRQ5dI!)
    bm_exm = bmesh.new()
    for cx in CYL_X:
        r_pts = cad.catmull_rom_chain([S(cx, 2.68, -1.18), S(cx * 0.65, 2.48, -1.68), S(0.42, 2.28, -1.88)], 6)
        cad.sweep_profile_along_path(bm_exm, r_pts, cad.profile_circle(0.022, 16))
    # Cast-iron Turbine Volute Snail at S(0.42, 2.15, -1.92)
    cad.add_hollow_tube_segment(bm_exm, S(0.20, 2.15, -1.92), S(0.56, 2.15, -1.92), 0.068, 0.024, segs=28)
    created.append(cad.new_mesh_obj("Turbo_CastIron_ExhaustManifold_TurbineVolute", bm_exm, col_turbo, "MAT_Cast_Iron"))

    bm_cmp = bmesh.new()
    # Aluminum Compressor Snail (+X side of CHRA) + VNT Vacuum/E-VRV Actuator Canister & Linkage + Oil Feed/Return
    cad.add_hollow_tube_segment(bm_cmp, S(0.56, 2.15, -1.92), S(0.96, 2.15, -1.92), 0.072, 0.028, segs=28)
    # Tangential Compressor Discharge Outlet pointing down-forward toward Intercooler hot pipe
    cad.add_oriented_cylinder(bm_cmp, S(0.82, 1.85, -1.88), S(0.92, 1.15, -1.55), 0.026, 0.025, 18)
    # VNT Actuator Canister + Control Rod
    cad.add_oriented_cylinder(bm_cmp, S(0.68, 2.88, -2.18), S(0.68, 3.32, -2.18), 0.032, 0.032, 20)
    cad.add_oriented_cylinder(bm_cmp, S(0.68, 2.88, -2.18), S(0.56, 2.25, -1.98), 0.0035, 0.0035, 10)
    # Turbo Oil Return Drain Line into Upper Crankcase
    oil_ret = cad.catmull_rom_chain([S(0.56, 1.85, -1.92), S(0.48, 0.85, -1.55), S(0.42, 0.15, -1.18)], 6)
    cad.sweep_profile_along_path(bm_cmp, oil_ret, cad.profile_circle(0.008, 12))
    # Note: 2AD-FHV OEM turbo is water-cooled IHI RHF5V (1AD-FTV uses oil-cooled RHF4V); mesh name retained for glTF compat
    created.append(cad.new_mesh_obj("Turbo_IHI_RHF4V_Compressor_VNT_Actuator", bm_cmp, col_turbo, "MAT_Cast_Aluminum"))

    # 1C. Front Bar-and-Plate Charge-Air Intercooler + Hot & Cold Boost Pipes (7FKg8fccmO0!)
    bm_ic = bmesh.new()
    # Mounted low in front of radiator at S(0.0, 0.05, 4.78)
    cad.add_beveled_box(bm_ic, S(0.0, 0.05, 4.78), (0.52, 0.068, 0.165), bevel=0.008)
    for fin_i in range(-3, 4):
        cad.add_beveled_box(bm_ic, S(0.0, 0.05 + fin_i * 0.22, 4.82), (0.48, 0.006, 0.006), bevel=0.001)
    # Left & Right Cast End Tanks + Inlet/Outlet Spigots
    for sign in (-1.0, 1.0):
        cad.add_beveled_box(bm_ic, S(sign * 2.82, 0.05, 4.78), (0.056, 0.074, 0.172), bevel=0.012)
    # Hot Boost Pipe (Turbo Compressor Outlet -> Under Gearbox/Subframe Edge -> +X Intercooler Inlet)
    hot_pts = cad.catmull_rom_chain(
        [S(0.92, 1.15, -1.55), S(1.95, -0.85, -0.85), S(2.65, -0.95, 2.25), S(2.95, 0.05, 4.65)], 10
    )
    cad.sweep_profile_along_path(bm_ic, hot_pts, cad.profile_circle(0.025, 18))
    # Cold Boost Pipe (-X Intercooler Outlet -> Up -X side -> Electronic Diesel Throttle Body at S(-1.58, 2.65, 1.92))
    cold_pts = cad.catmull_rom_chain(
        [S(-2.95, 0.05, 4.65), S(-3.15, 0.85, 3.65), S(-2.45, 2.25, 2.65), S(-1.58, 2.65, 1.92)], 10
    )
    cad.sweep_profile_along_path(bm_ic, cold_pts, cad.profile_circle(0.026, 18))
    created.append(cad.new_mesh_obj("Turbo_Front_Intercooler_BoostPipes", bm_ic, col_turbo, "MAT_Cast_Aluminum"))

    # 1D. Cast-Aluminum 4-Runner Intake Manifold, Diesel Throttle, Linear EGR Valve & PHOTO-VERIFIED Horizontal EGR Cooler!
    bm_im = bmesh.new()
    # Plenum chamber across front of cylinder head + 4 curved runners into head intake ports (DPAMFMIPVFE!)
    cad.add_beveled_box(bm_im, S(-0.05, 2.86, 1.56), (0.365, 0.086, 0.078), bevel=0.016)
    for cx in CYL_X:
        cad.sweep_profile_along_path(
            bm_im, [S(cx, 2.86, 1.48), S(cx, 2.75, 1.12)], cad.profile_rounded_box(0.044, 0.038, 0.006)
        )
    # Electronic Diesel Throttle Body (-X front throat of intake manifold)
    cad.add_oriented_cylinder(bm_im, S(-1.58, 2.65, 2.02), S(-1.25, 2.82, 1.65), 0.034, 0.034, 22)
    # Cylindrical Solenoid Linear EGR Valve mounted right beside Throttle on -X Intake Throat (pA_xbPHOPmg!)
    cad.add_oriented_cylinder(bm_im, S(-1.18, 2.95, 1.55), S(-1.18, 3.72, 1.55), 0.032, 0.030, 22)
    created.append(cad.new_mesh_obj("Intake_2AD_CastAluminum_Manifold_Throttle_EGRValve", bm_im, col_turbo, "MAT_Cast_Aluminum"))

    # PHOTO-VERIFIED (ig_buscapiezas_2adfhv!): Large Rectangular Water-Cooled EGR Cooler bolted HORIZONTALLY
    # directly underneath the rear 4-to-1 Exhaust Manifold + Corrugated Stainless EGR Crossover Pipe!
    bm_egrc = bmesh.new()
    cad.add_beveled_box(bm_egrc, S(-0.48, 1.56, -1.58), (0.245, 0.078, 0.068), bevel=0.010)
    # Vacuum EGR Bypass Diaphragm Actuator Canister on -X end of cooler
    cad.add_oriented_cylinder(bm_egrc, S(-1.85, 1.56, -1.58), S(-2.18, 1.56, -1.58), 0.026, 0.026, 18)
    # Corrugated Stainless EGR Pipe routing from Rear Horizontal EGR Cooler around -X Head to Front EGR Valve!
    egr_pipe = cad.catmull_rom_chain(
        [S(-1.62, 1.68, -1.52), S(-2.38, 2.45, -0.55), S(-2.25, 2.92, 0.85), S(-1.25, 3.05, 1.48)], 10
    )
    for idx in range(len(egr_pipe) - 1):
        cad.add_corrugated_bellows(bm_egrc, egr_pipe[idx], egr_pipe[idx + 1], 0.015, 0.015, ribs=2, rib_amp=0.0022, segs=16)
    created.append(cad.new_mesh_obj("EGR_Horizontal_WaterCooler_CorrugatedPipe", bm_egrc, col_turbo, "MAT_Heat_Stainless"))

    # 4 Glow Plugs + Copper Busbar along upper intake side of head (c3ky4c_q1HA!)
    bm_glw = bmesh.new()
    for cx in CYL_X:
        cad.add_oriented_cylinder(bm_glw, S(cx, 3.12, 0.68), S(cx, 3.56, 0.78), 0.005, 0.004, 12)
    cad.add_beveled_box(bm_glw, S(0.0, 3.54, 0.78), (0.315, 0.008, 0.004), bevel=0.001)
    created.append(cad.new_mesh_obj("Engine_2AD_4GlowPlugs_CopperBusbar", bm_glw, col_turbo, "MAT_Copper"))

    # ==========================================================================
    # 2. DENSO HP3 1,800-BAR COMMON-RAIL & 4 PIEZO INJECTORS (23670-0R040) + FUEL FILTER
    # ==========================================================================
    bm_fuel = bmesh.new()
    # +X Cam-driven Denso HP3 High-Pressure Pump + SCV Solenoid + Rear Cam-driven Vacuum Pump!
    cad.add_oriented_cylinder(bm_fuel, S(2.02, 3.22, 0.42), S(2.68, 3.22, 0.42), 0.054, 0.048, 24)
    cad.add_oriented_cylinder(bm_fuel, S(2.42, 3.22, 0.85), S(2.42, 3.22, 1.25), 0.018, 0.018, 16)  # SCV Metering Valve!
    cad.add_oriented_cylinder(bm_fuel, S(2.02, 3.38, -0.36), S(2.48, 3.38, -0.36), 0.046, 0.044, 22)  # Vacuum Pump!
    # Firewall Spin-On Diesel Fuel Filter + Black Hand-Primer Plunger (+X, -Z)
    cad.add_oriented_cylinder(bm_fuel, S(2.65, 2.25, -2.05), S(2.65, 3.35, -2.05), 0.046, 0.046, 24)
    cad.add_oriented_cylinder(bm_fuel, S(2.65, 3.35, -2.05), S(2.65, 3.62, -2.05), 0.024, 0.026, 18)
    # Forged 1,800-Bar Common-Rail Tubular Accumulator + Rail Pressure Sensor
    cad.add_oriented_cylinder(bm_fuel, S(-1.68, 3.74, 0.92), S(1.76, 3.74, 0.92), 0.017, 0.017, 20)
    # 4 Denso 23670-0R040 Piezo Injectors + Hold-Down Clamp Forks + Formed High-Pressure Steel Lines (pfX6oLti6-A!)
    for cx in CYL_X:
        cad.add_oriented_cylinder(bm_fuel, S(cx, 2.55, 0.0), S(cx, 4.02, 0.0), 0.011, 0.013, 16)
        hp_line = cad.catmull_rom_chain([S(cx, 3.74, 0.92), S(cx, 4.12, 0.52), S(cx, 3.98, 0.0)], 6)
        cad.sweep_profile_along_path(bm_fuel, hp_line, cad.profile_circle(0.0032, 10))
    # HP3-to-Rail Supply Pipe + Underbody Supply/Return Hard Lines from 60L Tank
    hp_feed = cad.catmull_rom_chain([S(2.38, 3.55, 0.42), S(2.05, 3.85, 0.85), S(1.72, 3.74, 0.92)], 6)
    cad.sweep_profile_along_path(bm_fuel, hp_feed, cad.profile_circle(0.0038, 10))
    tank_line = cad.catmull_rom_chain(
        [S(1.85, -0.35, -21.2), S(2.85, -1.56, -18.5), S(2.85, -1.56, -4.2), S(2.65, 2.25, -2.05)], 10
    )
    cad.sweep_profile_along_path(bm_fuel, tank_line, cad.profile_circle(0.0045, 10))
    created.append(cad.new_mesh_obj("Fuel_Denso_HP3_CommonRail_4PiezoInjectors", bm_fuel, col_fuel, "MAT_Machined_Steel"))

    # 4 Copper Injector Fire-Seal Washers at Injector Nozzle Tips (688k km @desguace_ruiz check point!)
    bm_fsw = bmesh.new()
    for cx in CYL_X:
        cad.add_hollow_tube_segment(bm_fsw, S(cx, 2.50, 0.0), S(cx, 2.53, 0.0), 0.0085, 0.004, segs=16)
    created.append(cad.new_mesh_obj("Fuel_Injector_Copper_FireWashers", bm_fsw, col_fuel, "MAT_Copper"))

    # ==========================================================================
    # 3. 5TH EXHAUST INJECTOR, VERTICAL DPNR CATALYST, DIFF PRESSURE PIPES & FULL 3.6m EXHAUST (-X RIGHT EXIT!)
    # ==========================================================================
    bm_dpnr = bmesh.new()
    # 5th Exhaust Fuel Injector (23670-29055) on Cyl #4 Rear Exhaust Port + Coolant Jacket (8vhA2UUHovY!)
    cad.add_oriented_cylinder(bm_dpnr, S(1.54, 2.68, -1.12), S(1.78, 3.08, -1.58), 0.014, 0.016, 16)
    # Curved Turbo-to-DPNR Downpipe Elbow + Vertical Ribbed DPNR 4-Way Catalyst Canister (kJPzQNXkRbg!)
    cad.sweep_profile_along_path(
        bm_dpnr, cad.catmull_rom_chain([S(0.22, 2.15, -1.92), S(0.45, 1.92, -2.58)], 5), cad.profile_circle(0.034, 20)
    )
    cad.add_oriented_cylinder(bm_dpnr, S(0.48, 1.88, -2.62), S(0.42, -0.35, -3.05), 0.092, 0.094, 32)
    # Upstream Pipe No.1 & Downstream Pipe No.2 rising to Firewall Denso Diff Pressure Sensor (2LqRFpemprQ!)
    for p_tap, x_off in ((S(0.52, 1.65, -2.55), -0.10), (S(0.46, -0.15, -2.98), 0.10)):
        dp_pts = cad.catmull_rom_chain([p_tap, S(1.15 + x_off, 2.15, -3.05), S(1.45 + x_off, 3.55, -3.22)], 6)
        cad.sweep_profile_along_path(bm_dpnr, dp_pts, cad.profile_circle(0.0042, 10))
    # Woven Flex Bellows -> Central Tunnel DOC Catalyst -> Central Resonator -> Arch OVER Rear Subframe -> Right (-X!) Rear Muffler!
    cad.add_corrugated_bellows(
        bm_dpnr, S(0.42, -0.35, -3.05), S(0.32, -0.88, -4.65), 0.036, 0.036, ribs=8, rib_amp=0.004, segs=20
    )
    exh_spine = cad.catmull_rom_chain(
        [
            S(0.32, -1.35, -4.65),
            S(0.20, -1.48, -8.50),    # Visibly hanging inside Open Underbody Tunnel through DOC Catalyst!
            S(0.15, -1.50, -16.80),   # Through Central Resonator (clearly visible from 2-post lift!)
            S(-0.15, -1.52, -23.40),  # Passing cleanly down central saddle notch of 60L Tank!
            S(-2.15, -0.18, REAR_AXLE_Z + 0.55),  # Arching UP AND OVER Rear Subframe (7lwrEhDm2BQ!)
            S(-2.35, -0.52, -30.80),  # Entering Right-Side Rear Oval Muffler!
        ],
        10,
    )
    cad.sweep_profile_along_path(bm_dpnr, exh_spine, cad.profile_circle(0.030, 18))
    # Underbody DOC Canister + Central Resonator + Right-Rear (-X!) Oval Muffler & Turned-Down Tailpipe (#56 & ig20!)
    cad.add_oriented_cylinder(bm_dpnr, S(0.20, -1.46, -7.40), S(0.20, -1.49, -9.60), 0.064, 0.064, 24)
    cad.add_oriented_cylinder(bm_dpnr, S(0.15, -1.50, -15.20), S(0.15, -1.50, -18.40), 0.058, 0.058, 24)
    # Right-side (-X) Rear Oval Muffler (opposite the +X Left Fuel Filler Neck!)
    cad.add_beveled_box(bm_dpnr, S(-2.45, -0.46, -32.45), (0.235, 0.44, 0.135), bevel=0.045)
    tp_pts = cad.catmull_rom_chain([S(-2.45, -0.48, -34.65), S(-2.52, -0.56, -35.65), S(-2.52, -0.74, -35.95)], 5)
    cad.sweep_profile_along_path(bm_dpnr, tp_pts, cad.profile_circle(0.028, 18))
    created.append(cad.new_mesh_obj("Exhaust_DPNR_5thInj_FullUnderbody_RightExit", bm_dpnr, col_exh, "MAT_Heat_Stainless"))

    # Firewall Denso 89480-20030 Differential Pressure Sensor Body
    bm_dps = bmesh.new()
    cad.add_beveled_box(bm_dps, S(1.45, 3.62, -3.22), (0.056, 0.032, 0.042), bevel=0.005)
    created.append(cad.new_mesh_obj("Exhaust_Denso_DiffPressure_Sensor", bm_dps, col_exh, "MAT_PA66_Black"))

    # ==========================================================================
    # 4. COOLING STACK (RADIATOR, A/C CONDENSER, DUAL FANS, THERMOSTAT, HEATER PIPES) & BAY ELECTRICALS
    # ==========================================================================
    bm_rad = bmesh.new()
    # A/C Condenser (frontmost Z=+5.10) + Aluminum Main Radiator Core (Z=+4.55)
    cad.add_beveled_box(bm_rad, S(0.0, 1.48, 5.10), (0.66, 0.022, 0.38), bevel=0.004)
    cad.add_beveled_box(bm_rad, S(0.0, 1.42, 4.55), (0.68, 0.036, 0.42), bevel=0.005)
    # -X Thermostat Elbow Housing (sC-bJVZerrw!) + Lateral Aluminum Heater-Core Firewall Pipes (ig18!)
    cad.add_oriented_cylinder(bm_rad, S(-1.72, 0.78, 1.25), S(-1.95, 0.72, 1.75), 0.028, 0.022, 18)
    for hx_off in (-0.18, 0.18):
        hp_pts = cad.catmull_rom_chain([S(-0.35 + hx_off, 2.55, -1.35), S(0.15 + hx_off, 2.65, -2.55), S(0.35 + hx_off, 2.65, -3.45)], 6)
        cad.sweep_profile_along_path(bm_rad, hp_pts, cad.profile_circle(0.010, 12))
    created.append(cad.new_mesh_obj("Cooling_Radiator_ACCondenser_Thermostat_HeaterPipes", bm_rad, col_cool, "MAT_Cast_Aluminum"))

    # Dual Electric Cooling Fans + Shroud + Upper/Lower Molded EPDM Radiator Hoses
    bm_fan = bmesh.new()
    cad.add_beveled_box(bm_fan, S(0.0, 1.42, 4.25), (0.68, 0.028, 0.41), bevel=0.006)
    for fx in (-1.72, 1.72):
        cad.add_hollow_tube_segment(bm_fan, S(fx, 1.42, 4.08), S(fx, 1.42, 4.24), 0.155, 0.145, segs=32)
        cad.add_oriented_cylinder(bm_fan, S(fx, 1.42, 4.02), S(fx, 1.42, 4.26), 0.042, 0.042, 20)
        for bi in range(7):
            ba = bi * (2.0 * math.pi / 7.0)
            p0 = S(fx + math.cos(ba) * 0.42, 1.42 + math.sin(ba) * 0.42, 4.16)
            p1 = S(fx + math.cos(ba + 0.25) * 1.42, 1.42 + math.sin(ba + 0.25) * 1.42, 4.16)
            cad.sweep_profile_along_path(bm_fan, [p0, p1], cad.profile_rounded_box(0.026, 0.004, 0.001))
    # Upper & Lower Radiator EPDM Hoses
    up_hose = cad.catmull_rom_chain([S(-1.15, 3.05, 1.15), S(-1.85, 3.15, 2.85), S(-2.45, 3.25, 4.38)], 7)
    lo_hose = cad.catmull_rom_chain([S(-1.95, 0.72, 1.75), S(-2.35, -0.35, 3.25), S(-2.55, -0.45, 4.38)], 7)
    cad.sweep_profile_along_path(bm_fan, up_hose, cad.profile_circle(0.020, 16))
    cad.sweep_profile_along_path(bm_fan, lo_hose, cad.profile_circle(0.020, 16))
    created.append(cad.new_mesh_obj("Cooling_DualFans_Shroud_RadiatorHoses", bm_fan, col_cool, "MAT_Rubber_EPDM"))

    # Translucent Pink Coolant Degas Tank (-X Radiator Support) & Amber HPS Fluid Reservoir (-X Fender)
    bm_ct = bmesh.new()
    cad.add_beveled_box(bm_ct, S(-3.05, 2.95, 3.65), (0.145, 0.165, 0.115), bevel=0.025)
    created.append(cad.new_mesh_obj("Cooling_ExpansionTank_SLLC", bm_ct, col_cool, "MAT_Coolant_Translucent"))

    bm_psr = bmesh.new()
    cad.add_oriented_cylinder(bm_psr, S(-3.15, 2.35, 2.15), S(-3.15, 3.18, 2.15), 0.046, 0.046, 22)
    created.append(cad.new_mesh_obj("Steering_HPS_FluidReservoir", bm_psr, col_cool, "MAT_PAS_Amber"))

    # Firewall LHD (+X) Vacuum Brake Booster, Tandem Master Cylinder, Advics ABS Block & 12V Battery + EDU/ECU!
    bm_brk = bmesh.new()
    cad.add_oriented_cylinder(bm_brk, S(3.25, 2.85, -3.32), S(3.25, 2.85, -2.55), 0.115, 0.112, 32)
    cad.add_oriented_cylinder(bm_brk, S(3.25, 2.85, -2.55), S(3.25, 2.85, -1.75), 0.024, 0.022, 18)
    # Advics/Denso ABS/VSC Hydraulic Modulator Block + Pump Canister (+X inner apron)
    cad.add_beveled_box(bm_brk, S(4.45, 2.45, -2.15), (0.088, 0.095, 0.092), bevel=0.008)
    cad.add_oriented_cylinder(bm_brk, S(4.45, 2.45, -1.68), S(4.45, 2.45, -1.12), 0.036, 0.036, 20)
    # Finned Aluminum High-Voltage Piezo EDU Driver (-X inner fender apron)
    cad.add_beveled_box(bm_brk, S(-4.35, 2.65, 0.45), (0.045, 0.145, 0.125), bevel=0.006)
    created.append(cad.new_mesh_obj("Brake_Booster_MasterCyl_ABSBlock_EDU", bm_brk, col_cool, "MAT_Cast_Aluminum"))

    # +X 12V Battery (75Ah D-CAT Spec) + Hold-Down Clamp Bracket (EGtDR7JFO2Y!) + B31 Hall-IC Sensor + Fuse Box
    bm_bat = bmesh.new()
    cad.add_beveled_box(bm_bat, S(4.05, 1.92, 2.65), (0.175, 0.265, 0.185), bevel=0.010)
    # Engine-room Fuse & Relay Box (+X behind battery/beside airbox) + -X ECM Box
    cad.add_beveled_box(bm_bat, S(4.85, 2.45, 0.65), (0.115, 0.245, 0.135), bevel=0.010)
    cad.add_beveled_box(bm_bat, S(-3.95, 2.55, -2.35), (0.065, 0.175, 0.155), bevel=0.008)
    created.append(cad.new_mesh_obj("Elec_12V_Battery_FuseBox_ECM", bm_bat, col_cool, "MAT_PA66_Black"))

    bm_bt = bmesh.new()
    # Positive/Negative Lead Terminals + B31 Hall-IC Current Sensor + Steel Tie-Down Strap (EGtDR7JFO2Y!)
    cad.add_oriented_cylinder(bm_bt, S(3.55, 2.85, 2.15), S(3.55, 3.05, 2.15), 0.010, 0.009, 14)
    cad.add_oriented_cylinder(bm_bt, S(3.55, 2.85, 3.15), S(3.55, 3.05, 3.15), 0.010, 0.009, 14)
    cad.add_beveled_box(bm_bt, S(3.55, 2.96, 2.02), (0.032, 0.028, 0.022), bevel=0.003)  # B31 Hall-IC!
    cad.add_beveled_box(bm_bt, S(4.05, 2.88, 2.65), (0.195, 0.024, 0.006), bevel=0.002)
    created.append(cad.new_mesh_obj("Elec_Battery_Terminals_B31Sensor_Clamp", bm_bt, col_cool, "MAT_Zinc_Gold"))

    bpy.context.view_layer.update()
    return {
        "phase": 6,
        "objects_created": len(created),
        "total_verts": sum(len(o.data.vertices) for o in created),
        "total_tris": sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in created),
    }
