#!/usr/bin/env python3
"""
High-density mechanical reference photo extractor for Blender 1:1 Toyota Avensis T25 (2AD-FHV) Atlas.
Downloads 720p stream to /tmp, extracts crisp evenly-spaced + scene-diverse HD JPG frames, deletes temp mp4.
"""
import concurrent.futures
import json
import os
import pathlib
import shutil
import subprocess
import sys
import time

ATLAS_ROOT = pathlib.Path("/home/elxan/avensis-2ad-fhv-simulator/docs/blender-reference-atlas")
TMP_ROOT = pathlib.Path("/tmp/avensis_atlas_tmp")
TMP_ROOT.mkdir(parents=True, exist_ok=True)

BATCHES = {
    "chassis": [
        # 01-underbody-unibody-chassis
        ("01-underbody-unibody-chassis", "MDkmHJ6j9bg", "avensis_t250_lift_inspect", 30),
        ("01-underbody-unibody-chassis", "tmRIs4k-FY4", "avensis_t25_exhaust_underbody", 28),
        ("01-underbody-unibody-chassis", "ZN3ACXebwkM", "avensis_susp_underbody_check", 24),
        ("01-underbody-unibody-chassis", "wVt9buNeYfI", "avensis_t25_ivar_repair", 30),
        # 02-front-suspension-subframe-steering
        ("02-front-suspension-subframe-steering", "nIG9Z6FX7LI", "autodoc_t25_front_arm", 36),
        ("02-front-suspension-subframe-steering", "cB7h1734egE", "autodoc_t25_front_swaylink", 30),
        ("02-front-suspension-subframe-steering", "e6p2I-V0fA8", "t25_front_macpherson_strut", 32),
        ("02-front-suspension-subframe-steering", "sdPD7Ssn9ec", "t25_d4d_front_bearing_knuckle", 28),
        ("02-front-suspension-subframe-steering", "51HSJkioY-s", "t25_d4d_front_hub_liam", 22),
        ("02-front-suspension-subframe-steering", "0F5w3MwuTBY", "t25_diesel_hps_steering_rack", 20),
        ("02-front-suspension-subframe-steering", "fNbBlxWWH0Y", "t25_295mm_front_caliper", 12),
        ("02-front-suspension-subframe-steering", "vN4C4ZGW-Hk", "t25_diesel_front_strut_mount", 16),
        # 03-rear-suspension-subframe-brakes
        ("03-rear-suspension-subframe-brakes", "RoEBI66N2ls", "autodoc_t25_rear_brakes", 34),
        ("03-rear-suspension-subframe-brakes", "HaQPCL6F_aM", "bildeler_t25_rear_shock_spring", 36),
        ("03-rear-suspension-subframe-brakes", "7lwrEhDm2BQ", "mb_t25_rear_shock_spring", 36),
        ("03-rear-suspension-subframe-brakes", "eYfNpWpvAQA", "mb_22dcat_rear_hub_wishbone", 44),
        ("03-rear-suspension-subframe-brakes", "kQTO0sjBCws", "toyota_rear_subframe_drop", 14),
    ],
    "powertrain": [
        # 04-engine-2ad-fhv-core-timing
        ("04-engine-2ad-fhv-core-timing", "BFqeoRbFG3Y", "tm32_01_2adfhv_before_teardown", 18),
        ("04-engine-2ad-fhv-core-timing", "r0a_LYz3V7Q", "tm32_02_2adfhv_teardown", 20),
        ("04-engine-2ad-fhv-core-timing", "pkNZgVoj6tY", "tm32_03_2adfhv_teardown", 20),
        ("04-engine-2ad-fhv-core-timing", "9lc8KhThQ14", "tm32_04_2adfhv_teardown", 18),
        ("04-engine-2ad-fhv-core-timing", "eK1iVMf_A94", "tm32_05_2adfhv_350k", 14),
        ("04-engine-2ad-fhv-core-timing", "bMc85uoCagw", "tm32_08_2adfhv_bare_block", 18),
        ("04-engine-2ad-fhv-core-timing", "f_RyUEq8aPs", "tm32_14_2adfhv_assembly", 24),
        ("04-engine-2ad-fhv-core-timing", "bleH9VQ-NjU", "tm32_17_2adfhv_assembly", 24),
        ("04-engine-2ad-fhv-core-timing", "IU1ZauurcbE", "cmt_22d4d_timing_chain", 32),
        ("04-engine-2ad-fhv-core-timing", "NkXIUP6r9f4", "cmt_22d4d_cylinder_head", 30),
        ("04-engine-2ad-fhv-core-timing", "PNv6kwJZEUM", "gold_dcat_engine_disassembly", 32),
        ("04-engine-2ad-fhv-core-timing", "hux6XCYJR3Q", "finn_22_serpentine_belt", 26),
        # 05-gearbox-ea60-clutch-cv-axles
        ("05-gearbox-ea60-clutch-cv-axles", "y362tNb_pzo", "m2_ea60_gearbox_teardown", 32),
        ("05-gearbox-ea60-clutch-cv-axles", "HoDHwlT0VuI", "pmw_t25_clutch_gearbox", 28),
        ("05-gearbox-ea60-clutch-cv-axles", "tYws6y3saSo", "ruslan_t25_clutch_subframe", 32),
        ("05-gearbox-ea60-clutch-cv-axles", "bzJWesgGxNs", "florida_t25_right_cv_axle", 32),
        ("05-gearbox-ea60-clutch-cv-axles", "o7DcoUKLpF0", "finn_22_6spd_gearbox_underside", 20),
        ("05-gearbox-ea60-clutch-cv-axles", "l4puV-ZnMOg", "peters_t250_22_ea6_gearbox", 24),
        # 06-turbo-intercooler-egr-intake
        ("06-turbo-intercooler-egr-intake", "DPAMFMIPVFE", "2adfhv_177hp_intake_egr", 32),
        ("06-turbo-intercooler-egr-intake", "pA_xbPHOPmg", "t25_22dcat_egr_removal", 26),
        ("06-turbo-intercooler-egr-intake", "7FKg8fccmO0", "t25_intercooler_pipes", 18),
        ("06-turbo-intercooler-egr-intake", "sjlZlb-Suvk", "t25_turbo_teardown", 28),
        ("06-turbo-intercooler-egr-intake", "nkrT_7cDoXI", "2ad_vnt_turbo_bench_360", 16),
        # 07-exhaust-dpnr-5th-injector
        ("07-exhaust-dpnr-5th-injector", "8vhA2UUHovY", "mb_22dcat_5th_inj_dpnr", 32),
        ("07-exhaust-dpnr-5th-injector", "SmKJIHax1vY", "22_177hp_5th_injector_exhaust", 26),
        ("07-exhaust-dpnr-5th-injector", "2LqRFpemprQ", "t25_dpf_diff_pressure_pipes", 24),
        ("07-exhaust-dpnr-5th-injector", "kJPzQNXkRbg", "22dcat_dpf_cat_underside", 26),
        # 08-fuel-hp3-injectors-cooling-aux
        ("08-fuel-hp3-injectors-cooling-aux", "pfX6oLti6-A", "mb_22dcat_piezo_injectors_rail", 30),
        ("08-fuel-hp3-injectors-cooling-aux", "Yv1e_uy5wB4", "t25_22d4d_water_pump", 24),
        ("08-fuel-hp3-injectors-cooling-aux", "mrunXWXe720", "t25_22d_cooling_radiator", 24),
        ("08-fuel-hp3-injectors-cooling-aux", "sC-bJVZerrw", "t25_d4d_thermostat_housing", 22),
        ("08-fuel-hp3-injectors-cooling-aux", "Tao6GmJLtO8", "t25_22d_alternator", 24),
        ("08-fuel-hp3-injectors-cooling-aux", "EGtDR7JFO2Y", "bildeler_t25_d4d_starter", 22),
        ("08-fuel-hp3-injectors-cooling-aux", "EG6uUd_zuUU", "t25_22dcat_starter", 16),
    ],
}


def get_duration(mp4_path: pathlib.Path) -> float:
    out = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            str(mp4_path),
        ],
        text=True,
    ).strip()
    return float(out)


def process_one(item):
    folder, vid, slug, target_frames = item
    out_dir = ATLAS_ROOT / folder
    out_dir.mkdir(parents=True, exist_ok=True)

    # Check if already extracted
    existing = sorted(out_dir.glob(f"yt_{vid}_{slug}_*.jpg"))
    if len(existing) >= max(8, target_frames // 2):
        return {"vid": vid, "slug": slug, "folder": folder, "status": "cached", "frames": len(existing)}

    tmp_file = TMP_ROOT / f"{vid}.mp4"
    url = f"https://www.youtube.com/watch?v={vid}"
    t0 = time.time()
    try:
        # Video-only 720p (much faster download since we only extract high-res visual frames!)
        cmd = [
            "yt-dlp",
            "-q",
            "--no-warnings",
            "--no-playlist",
            "--socket-timeout",
            "20",
            "--retries",
            "2",
            "-f",
            "bestvideo[height<=720][vcodec^=avc1]/best[height<=720][ext=mp4]/bestvideo[height<=720][ext=mp4]/best[height<=720]/worst",
            "-o",
            str(tmp_file),
            url,
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=240)
        # yt-dlp might save with another ext if fallback used
        if not tmp_file.exists():
            matches = list(TMP_ROOT.glob(f"{vid}.*"))
            if matches:
                tmp_file = matches[0]
            else:
                return {
                    "vid": vid,
                    "slug": slug,
                    "folder": folder,
                    "status": "dl_fail",
                    "err": (res.stderr or res.stdout)[-180:],
                    "frames": 0,
                }

        dur = max(5.0, get_duration(tmp_file))
        # Skip first 3% & last 3% (intros/outros) when video > 45s
        start_s = 3.0 if dur > 45 else 0.5
        end_s = max(start_s + 2.0, dur - (4.0 if dur > 45 else 0.5))
        step = (end_s - start_s) / max(1, target_frames)

        # Ultra-fast keyframe-seeking extraction (50x faster than decoding every frame on i5-3230M!)
        for idx in range(target_frames):
            ts = start_s + idx * step
            out_img = out_dir / f"yt_{vid}_{slug}_{idx + 1:03d}.jpg"
            ff_cmd = [
                "ffmpeg",
                "-y",
                "-v",
                "error",
                "-ss",
                f"{ts:.2f}",
                "-i",
                str(tmp_file),
                "-frames:v",
                "1",
                "-vf",
                "scale='min(1280,iw)':-2",
                "-q:v",
                "2",
                str(out_img),
            ]
            subprocess.run(ff_cmd, timeout=25)
        frames = len(list(out_dir.glob(f"yt_{vid}_{slug}_*.jpg")))
        return {
            "vid": vid,
            "slug": slug,
            "folder": folder,
            "status": "ok",
            "duration_s": round(dur, 1),
            "frames": frames,
            "elapsed_s": round(time.time() - t0, 1),
        }
    except Exception as e:
        return {"vid": vid, "slug": slug, "folder": folder, "status": "err", "err": str(e)[:180], "frames": 0}
    finally:
        for f in TMP_ROOT.glob(f"{vid}.*"):
            try:
                f.unlink()
            except Exception:
                pass


def main():
    batch_name = sys.argv[1] if len(sys.argv) > 1 else "chassis"
    items = BATCHES[batch_name]
    print(f"Starting batch '{batch_name}': {len(items)} videos...", flush=True)
    results = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as ex:
        for r in ex.map(process_one, items):
            results.append(r)
            print(
                f"  [{r['status']:7}] {r['folder']}/{r['vid']} ({r['slug']}) -> {r['frames']} frames"
                + (f" ({r.get('elapsed_s', 0)}s)" if r["status"] == "ok" else f" {r.get('err','')}"),
                flush=True,
            )

    manifest_path = ATLAS_ROOT / f"manifest_{batch_name}.json"
    manifest_path.write_text(json.dumps(results, indent=2, ensure_ascii=False))
    total_frames = sum(r["frames"] for r in results)
    ok_cnt = sum(1 for r in results if r["status"] in ("ok", "cached"))
    print(f"Batch '{batch_name}' DONE: {ok_cnt}/{len(items)} videos, {total_frames} frames total.", flush=True)


if __name__ == "__main__":
    main()
