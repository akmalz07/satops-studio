"""Unit tests verifying orbital mechanics, space debris collision physics & RF link budgets."""

import unittest

from sat_lab.debris import avoidance_miss_distance, collision_probability, simulate_kessler
from sat_lab.orbits import (
    elevation_from_station,
    ground_track,
    orbital_period_min,
    orbital_velocity_kms,
)
from sat_lab.rf_link import compute_link_budget, free_space_path_loss_db, slant_range_km


class TestOrbitalMechanics(unittest.TestCase):
    def test_iss_and_geo_orbital_periods(self) -> None:
        # ISS at 420 km ~ 92.9 min, v ~ 7.66 km/s
        self.assertAlmostEqual(orbital_period_min(420.0), 92.9, delta=0.5)
        self.assertAlmostEqual(orbital_velocity_kms(420.0), 7.66, delta=0.05)
        # GEO at 35,786 km ~ 1436.1 min (1 sidereal day)
        self.assertAlmostEqual(orbital_period_min(35786.0), 1436.1, delta=2.0)

    def test_overhead_zenith_elevation(self) -> None:
        el = elevation_from_station(3.0738, 101.5183, 550.0, 3.0738, 101.5183)
        self.assertAlmostEqual(el, 90.0, places=3)

    def test_ground_track_generates_valid_ranges(self) -> None:
        gt = ground_track(altitude_km=685.0, inclination_deg=9.0, duration_min=120, n_points=100)
        self.assertEqual(len(gt["lats"]), 100)
        self.assertLessEqual(max(abs(x) for x in gt["lats"]), 9.1)


class TestSpaceDebris(unittest.TestCase):
    def test_avoidance_burn_reduces_collision_risk(self) -> None:
        pc_init = collision_probability(80.0)
        miss_after = avoidance_miss_distance(80.0, delta_v_ms=0.25)
        pc_after = collision_probability(miss_after)
        self.assertGreater(miss_after, 1000.0)
        self.assertLess(pc_after, pc_init * 1e-4)

    def test_kessler_mitigation_prevents_runaway(self) -> None:
        cascade = simulate_kessler(initial_debris=5000, launch_rate_per_yr=250, drag_decay_rate=0.02, adr_removal_per_yr=0)
        mitigated = simulate_kessler(initial_debris=2500, launch_rate_per_yr=60, drag_decay_rate=0.08, adr_removal_per_yr=80)
        self.assertTrue(cascade["runaway_cascade"])
        self.assertFalse(mitigated["runaway_cascade"])


class TestRFLinkBudget(unittest.TestCase):
    def test_slant_range_and_fspl(self) -> None:
        self.assertAlmostEqual(slant_range_km(550.0, 90.0), 550.0, places=2)
        self.assertGreater(slant_range_km(550.0, 10.0), 1800.0)
        fspl = free_space_path_loss_db(550.0, 8.2)
        self.assertGreater(fspl, 160.0)
        self.assertLess(fspl, 175.0)

    def test_tropical_rain_degrades_ku_band_margin(self) -> None:
        clear = compute_link_budget(altitude_km=550, elevation_deg=30, freq_ghz=12.5, rain_mm_hr=0)
        monsoon = compute_link_budget(altitude_km=550, elevation_deg=30, freq_ghz=12.5, rain_mm_hr=60)
        self.assertGreater(monsoon["rain_loss_db"], 3.0)
        self.assertLess(monsoon["margin_db"], clear["margin_db"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
