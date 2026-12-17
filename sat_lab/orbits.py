"""Circular Keplerian Orbital Mechanics, Earth Ground-Tracks & Ground-Station Visibility."""

from __future__ import annotations

import math
from typing import Dict, List, Tuple
import numpy as np

R_EARTH_KM = 6371.0
MU_EARTH = 398600.4418  # km^3 / s^2
OMEGA_EARTH_RAD_S = 7.2921159e-5  # sidereal rotation rad/s

# Shah Alam, Selangor, Malaysia default ground station
SHAH_ALAM_LAT = 3.0738
SHAH_ALAM_LON = 101.5183


def orbital_period_sec(altitude_km: float) -> float:
    r = R_EARTH_KM + max(120.0, altitude_km)
    return 2.0 * math.pi * math.sqrt((r ** 3) / MU_EARTH)


def orbital_period_min(altitude_km: float) -> float:
    return orbital_period_sec(altitude_km) / 60.0


def orbital_velocity_kms(altitude_km: float) -> float:
    r = R_EARTH_KM + max(120.0, altitude_km)
    return math.sqrt(MU_EARTH / r)


def footprint_radius_km(altitude_km: float, min_elevation_deg: float = 10.0) -> float:
    """Earth-surface coverage radius (km) visible above min_elevation_deg."""
    r = R_EARTH_KM + max(120.0, altitude_km)
    el = math.radians(min_elevation_deg)
    rho = math.asin((R_EARTH_KM / r) * math.cos(el))
    central_angle = (math.pi / 2.0) - el - rho
    return max(0.0, R_EARTH_KM * central_angle)


def subsatellite_point(
    altitude_km: float,
    inclination_deg: float,
    raan_deg: float,
    time_sec: float,
) -> Tuple[float, float]:
    """Compute sub-satellite (lat_deg, lon_deg) on rotating Earth for a circular orbit."""
    t_orb = orbital_period_sec(altitude_km)
    u = 2.0 * math.pi * (time_sec / t_orb)  # argument of latitude
    inc = math.radians(inclination_deg)
    raan = math.radians(raan_deg)

    # ECI unit vector
    x_eci = math.cos(raan) * math.cos(u) - math.sin(raan) * math.sin(u) * math.cos(inc)
    y_eci = math.sin(raan) * math.cos(u) + math.cos(raan) * math.sin(u) * math.cos(inc)
    z_eci = math.sin(u) * math.sin(inc)

    lat = math.degrees(math.asin(max(-1.0, min(1.0, z_eci))))
    lon_eci = math.atan2(y_eci, x_eci)
    lon_ecef = math.degrees(lon_eci - OMEGA_EARTH_RAD_S * time_sec)
    # Wrap to [-180, 180]
    lon_ecef = ((lon_ecef + 180.0) % 360.0) - 180.0
    return lat, lon_ecef


def elevation_from_station(
    sat_lat_deg: float,
    sat_lon_deg: float,
    altitude_km: float,
    gs_lat_deg: float = SHAH_ALAM_LAT,
    gs_lon_deg: float = SHAH_ALAM_LON,
) -> float:
    """Compute elevation angle (degrees) of satellite from a ground station."""
    lat1, lon1 = math.radians(gs_lat_deg), math.radians(gs_lon_deg)
    lat2, lon2 = math.radians(sat_lat_deg), math.radians(sat_lon_deg)
    cos_gamma = (
        math.sin(lat1) * math.sin(lat2)
        + math.cos(lat1) * math.cos(lat2) * math.cos(lon2 - lon1)
    )
    cos_gamma = max(-1.0, min(1.0, cos_gamma))
    gamma = math.acos(cos_gamma)
    r = R_EARTH_KM + altitude_km
    sin_g = math.sin(gamma)
    if sin_g < 1e-10:
        return 90.0 if cos_gamma > 0 else -90.0
    el_rad = math.atan2(r * cos_gamma - R_EARTH_KM, r * sin_g)
    return math.degrees(el_rad)


def ground_track(
    altitude_km: float = 420.0,
    inclination_deg: float = 51.6,
    raan_deg: float = 101.5,
    duration_min: float = 180.0,
    n_points: int = 240,
    gs_lat_deg: float = SHAH_ALAM_LAT,
    gs_lon_deg: float = SHAH_ALAM_LON,
) -> Dict[str, object]:
    """Generate sub-satellite ground track and Shah Alam visibility elevation curve."""
    times_min = np.linspace(0.0, duration_min, n_points)
    lats: List[float] = []
    lons: List[float] = []
    elevs: List[float] = []

    for tm in times_min:
        lat, lon = subsatellite_point(altitude_km, inclination_deg, raan_deg, float(tm) * 60.0)
        el = elevation_from_station(lat, lon, altitude_km, gs_lat_deg, gs_lon_deg)
        lats.append(round(lat, 3))
        lons.append(round(lon, 3))
        elevs.append(round(el, 2))

    max_el = max(elevs)
    visible_pct = round(100.0 * sum(1 for e in elevs if e > 10.0) / len(elevs), 2)
    return {
        "times_min": [round(float(t), 2) for t in times_min],
        "lats": lats,
        "lons": lons,
        "elevations_deg": elevs,
        "period_min": round(orbital_period_min(altitude_km), 2),
        "velocity_kms": round(orbital_velocity_kms(altitude_km), 3),
        "footprint_km": round(footprint_radius_km(altitude_km), 1),
        "max_elevation_deg": max_el,
        "visible_pct": visible_pct,
    }
