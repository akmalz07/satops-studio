"""CLI demonstration for SatOps Studio (`python -m sat_lab.cli`)."""

from __future__ import annotations

from .debris import avoidance_miss_distance, collision_probability, simulate_kessler
from .orbits import ground_track
from .rf_link import compute_link_budget


def run_demo() -> None:
    print("=" * 68)
    print("  SATOPS STUDIO — Satellite Operations, Space Debris & RF Link Lab")
    print("=" * 68)

    # 1. Malaysia Ground-Track (ISS & RazakSAT-like)
    iss = ground_track(altitude_km=420.0, inclination_deg=51.6, raan_deg=101.5, duration_min=180)
    razak = ground_track(altitude_km=685.0, inclination_deg=9.0, raan_deg=101.5, duration_min=180)
    print("\n[1] Malaysia (Shah Alam) Satellite Ground-Track & Pass Windows")
    print(
        f"    ISS (420 km, 51.6 deg)       : T={iss['period_min']} min, v={iss['velocity_kms']} km/s, "
        f"Max El={iss['max_elevation_deg']} deg"
    )
    print(
        f"    Near-Eq EO (685 km, 9.0 deg) : T={razak['period_min']} min, v={razak['velocity_kms']} km/s, "
        f"Max El={razak['max_elevation_deg']} deg"
    )

    # 2. Space Debris Conjunction & Avoidance
    pc_before = collision_probability(miss_distance_m=95.0)
    new_miss = avoidance_miss_distance(initial_miss_m=95.0, delta_v_ms=0.35)
    pc_after = collision_probability(miss_distance_m=new_miss)
    kess = simulate_kessler(initial_debris=4200, launch_rate_per_yr=220, drag_decay_rate=0.025)
    print("\n[2] Space Debris Conjunction & Kessler Cascade")
    print(f"    Before Burn (95 m miss)  : Pc = {pc_before:.2e}")
    print(f"    After 0.35 m/s Burn      : Miss = {new_miss:.0f} m, Pc = {pc_after:.2e}")
    print(f"    80-yr Kessler Projection : Final Debris = {kess['final_debris']:.0f} (runaway={kess['runaway_cascade']})")

    # 3. Malaysia Tropical Rain-Fade RF Link Budget
    clear = compute_link_budget(altitude_km=550, elevation_deg=35, freq_ghz=12.5, rain_mm_hr=0)
    storm = compute_link_budget(altitude_km=550, elevation_deg=35, freq_ghz=12.5, rain_mm_hr=50)
    print("\n[3] Ku-Band Satellite Link Budget (Shah Alam Clear vs Monsoon Rain)")
    print(f"    Clear Sky (0 mm/hr) : FSPL={clear['fspl_db']} dB, Margin={clear['margin_db']} dB, Cap={clear['shannon_mbps']} Mbps")
    print(f"    Monsoon (50 mm/hr)  : Rain={storm['rain_loss_db']} dB, Margin={storm['margin_db']} dB, Cap={storm['shannon_mbps']} Mbps")
    print("\nLaunch the interactive Web Studio with: python app.py\n")


if __name__ == "__main__":
    run_demo()
