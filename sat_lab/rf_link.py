"""Satellite RF Link Budget (Friis Transmission, Rain Fade & Shannon Capacity)."""

from __future__ import annotations

import math
from typing import Dict

R_EARTH_KM = 6371.0
C_LIGHT_MS = 299792458.0
K_BOLTZMANN_DB = -228.6  # dBW / (K * Hz)


def slant_range_km(altitude_km: float, elevation_deg: float) -> float:
    """Exact geometric slant range from ground station to satellite at elevation angle."""
    el = math.radians(max(0.0, min(90.0, elevation_deg)))
    re = R_EARTH_KM
    h = max(120.0, altitude_km)
    return math.sqrt((re * math.sin(el)) ** 2 + 2.0 * re * h + h * h) - re * math.sin(el)


def free_space_path_loss_db(distance_km: float, freq_ghz: float) -> float:
    """Free-space path loss FSPL (dB) = 92.45 + 20 log10(d_km) + 20 log10(f_GHz)."""
    d = max(0.01, distance_km)
    f = max(0.01, freq_ghz)
    return 92.45 + 20.0 * math.log10(d) + 20.0 * math.log10(f)


def rain_attenuation_db(freq_ghz: float, rain_mm_hr: float, elevation_deg: float) -> float:
    """Simplified ITU-R style tropical rain fade model (significant above 8 GHz)."""
    if rain_mm_hr <= 0.0 or freq_ghz < 1.0:
        return 0.0
    # Specific attenuation gamma_R ~ k * R^alpha scaled smoothly with frequency
    k = 0.000045 * (freq_ghz ** 2.15)
    alpha = 1.05
    sin_el = max(0.15, math.sin(math.radians(max(5.0, elevation_deg))))
    effective_path_km = 4.5 / sin_el  # tropical freezing height ~4.5 km in Malaysia
    return min(35.0, k * (rain_mm_hr ** alpha) * effective_path_km)


def compute_link_budget(
    altitude_km: float = 550.0,
    elevation_deg: float = 35.0,
    freq_ghz: float = 8.2,
    tx_power_w: float = 10.0,
    tx_gain_dbi: float = 16.0,
    rx_gain_dbi: float = 32.0,
    bandwidth_mhz: float = 20.0,
    rain_mm_hr: float = 15.0,
    system_temp_k: float = 290.0,
    required_snr_db: float = 8.0,
) -> Dict[str, float]:
    """Compute complete satellite downlink RF budget, SNR, link margin & Shannon capacity."""
    d_km = slant_range_km(altitude_km, elevation_deg)
    tx_dbw = 10.0 * math.log10(max(0.01, tx_power_w))
    fspl = free_space_path_loss_db(d_km, freq_ghz)
    rain_loss = rain_attenuation_db(freq_ghz, rain_mm_hr, elevation_deg)
    misc_loss = 1.8  # pointing + polarization + atmospheric gas

    prx_dbw = tx_dbw + tx_gain_dbi + rx_gain_dbi - fspl - rain_loss - misc_loss
    bw_hz = max(1e3, bandwidth_mhz * 1e6)
    noise_dbw = K_BOLTZMANN_DB + 10.0 * math.log10(system_temp_k) + 10.0 * math.log10(bw_hz)
    snr_db = prx_dbw - noise_dbw
    margin_db = snr_db - required_snr_db

    snr_linear = 10.0 ** (snr_db / 10.0)
    shannon_mbps = (bw_hz * math.log2(1.0 + max(0.0, snr_linear))) / 1e6

    return {
        "slant_range_km": round(d_km, 2),
        "tx_power_dbw": round(tx_dbw, 2),
        "fspl_db": round(fspl, 2),
        "rain_loss_db": round(rain_loss, 2),
        "misc_loss_db": misc_loss,
        "rx_power_dbw": round(prx_dbw, 2),
        "noise_floor_dbw": round(noise_dbw, 2),
        "snr_db": round(snr_db, 2),
        "margin_db": round(margin_db, 2),
        "shannon_mbps": round(shannon_mbps, 2),
    }
