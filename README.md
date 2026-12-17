# SatOps Studio

An interactive **Satellite Operations, Space Debris & Malaysia Ground-Track Mission Control Studio** pairing a **tested Python/NumPy orbital mechanics library** with a **zero-build 3D/2D interactive Web Studio**.

## Modules Included

### 1. 3D Space Orbit Visualizer & Malaysia (Shah Alam) Ground-Track
- **Draggable 3D Earth & Space Orbit Globe** showing LEO, MEO, and GEO orbital rings, live atmospheric rim lighting, continents, the **Shah Alam, Malaysia (`3.07°N, 101.52°E`)** ground station beacon, and active RF downlink beams when satellites rise above 10° elevation.
- **2D World & Malaysia Ground-Track Map** plotting sinusoidal 3-orbit ground tracks accounting for Earth's sidereal rotation $\omega_E$ plus live coverage footprints.
- **3-Hour Elevation Angle Pass Graph** highlighting usable AOS → Max Elevation → LOS communication windows over Shah Alam.
- Mission presets: **ISS**, **RazakSAT-EO (Malaysia Near-Equatorial)**, **NOAA-20 Sun-Synchronous**, **GPS III (MEO)**, and **MEASAT-3d (GEO 91.5°E)**.

### 2. Space Debris Conjunction Radar & Kessler Syndrome Simulator
- Live **LEO Orbital Shell Collision Radar** tracking close-approach orbital debris and computing 2D Gaussian conjunction probability ($P_c$) and miss distance.
- Fire a thruster **Collision Avoidance Maneuver ($\Delta v$)** to visibly lift the satellite's orbital ring and drop collision risk from `RED ALERT` to `SAFE PASSAGE`.
- **80-Year Kessler Syndrome Projection Graph** modeling quadratic collisional cascading vs. launch rate, atmospheric drag deorbiting, and Active Debris Removal (ADR).

### 3. Satellite RF Link Budget, Tropical Rain Fade & Doppler Lab
- Complete Friis transmission link budget for **S-Band**, **X-Band**, **Ku-Band (MEASAT)**, and **Ka-Band** downlinks into Shah Alam, including **Malaysian tropical monsoon rain attenuation**.
- **RF Power Waterfall Graph**, **Shannon Channel Capacity (Mbps)**, and **Overhead Pass Doppler S-Curve** ($\Delta f(t) = -f_0 \dot{\rho}/c$).

---

## Quickstart

```bash
# Launch interactive Web Studio (http://127.0.0.1:8083)
python app.py

# Run Python/NumPy CLI demo
python -m sat_lab.cli

# Run unit & integration tests
python -m unittest discover -s tests -v
```
