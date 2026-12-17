"""Space Debris Conjunction Risk, Avoidance Delta-V & Kessler Syndrome Population Model."""

from __future__ import annotations

import math
from typing import Dict, List


def collision_probability(
    miss_distance_m: float,
    combined_radius_m: float = 15.0,
    position_sigma_m: float = 120.0,
) -> float:
    """2D isotropic Gaussian conjunction probability P_c for a close orbital pass."""
    d = max(0.0, miss_distance_m)
    sig = max(10.0, position_sigma_m)
    area_ratio = (combined_radius_m ** 2) / (2.0 * sig * sig)
    pc = area_ratio * math.exp(-(d * d) / (2.0 * sig * sig))
    return float(min(1.0, max(0.0, pc)))


def avoidance_miss_distance(
    initial_miss_m: float,
    delta_v_ms: float,
    lead_time_orbits: float = 0.5,
    altitude_km: float = 550.0,
) -> float:
    """Estimate along-track / radial separation gain from a small prograde avoidance burn.

    Clohessy-Wiltshire secular drift per orbit: delta_s ~ 3 * pi * delta_v / n
    """
    r_m = (6371.0 + altitude_km) * 1000.0
    mu_m = 3.986004418e14
    n = math.sqrt(mu_m / (r_m ** 3))
    period_s = 2.0 * math.pi / n
    drift_m = 3.0 * delta_v_ms * (lead_time_orbits * period_s)
    return float(initial_miss_m + max(0.0, drift_m))


def simulate_kessler(
    initial_debris: float = 3500.0,
    launch_rate_per_yr: float = 180.0,
    drag_decay_rate: float = 0.035,
    adr_removal_per_yr: float = 0.0,
    collision_coeff: float = 1.2e-7,
    fragments_per_collision: float = 180.0,
    years: int = 80,
) -> Dict[str, object]:
    """Simulate LEO debris population evolution N(t) under quadratic collisional cascading."""
    n = float(initial_debris)
    t_list: List[int] = [0]
    n_list: List[float] = [round(n, 1)]
    dt = 0.1
    steps_per_yr = 10

    for yr in range(1, years + 1):
        for _ in range(steps_per_yr):
            collisions = collision_coeff * n * n
            dn = launch_rate_per_yr + fragments_per_collision * collisions - drag_decay_rate * n - adr_removal_per_yr
            n = max(100.0, min(250000.0, n + dn * dt))
        t_list.append(yr)
        n_list.append(round(n, 1))

    runaway = n_list[-1] > initial_debris * 3.0
    return {
        "years": t_list,
        "debris_count": n_list,
        "final_debris": n_list[-1],
        "runaway_cascade": runaway,
    }
