/**
 * 3D Space Orbit Visualizer (Draggable Earth Globe + Multi-Shell Orbital Rings),
 * 2D World & Malaysia (Shah Alam) Ground-Track Map, and 3-Hour Elevation Pass Graph.
 * Supports All Orbits & All 8 Satellites (LEO + MEO + GEO) + per-satellite toggles.
 */

const R_EARTH = 6371;
const MU = 398600.4418;
const OMEGA_E = 7.2921159e-5;
const SHAH_ALAM = { lat: 3.0738, lon: 101.5183, name: "Shah Alam, MY" };

const SAT_PRESETS = {
  iss: { name: "ISS", regime: "LEO", alt: 420, inc: 51.6, raan: 101.5, phaseOffset: 0, color: "#38bdf8" },
  starlink: { name: "Starlink", regime: "LEO", alt: 550, inc: 53.0, raan: 138.0, phaseOffset: 1650, color: "#60a5fa" },
  razak: { name: "RazakSAT", regime: "LEO", alt: 685, inc: 9.0, raan: 101.5, phaseOffset: 900, color: "#34d399" },
  noaa: { name: "NOAA-20", regime: "LEO", alt: 830, inc: 98.7, raan: 101.5, phaseOffset: 2400, color: "#a78bfa" },
  tiangong: { name: "Tiangong", regime: "LEO", alt: 390, inc: 41.5, raan: 74.0, phaseOffset: 3100, color: "#f472b6" },
  gps: { name: "GPS III", regime: "MEO", alt: 20200, inc: 55.0, raan: 101.5, phaseOffset: 6500, color: "#fb923c" },
  galileo: { name: "Galileo", regime: "MEO", alt: 23222, inc: 56.0, raan: 215.0, phaseOffset: 14200, color: "#2dd4bf" },
  measat: { name: "MEASAT-3d", regime: "GEO", alt: 35786, inc: 0.1, raan: 91.5, phaseOffset: 0, color: "#facc15" },
};

const ALL_KEYS = Object.keys(SAT_PRESETS);

const CONTINENTS = [
  [[99.8,6.5],[102.2,6.2],[103.8,1.3],[102.2,2.1],[100.3,4.8],[99.8,6.5]],
  [[109.0,1.5],[114.5,4.2],[118.8,5.8],[117.5,1.0],[114.8,-3.2],[110.2,-2.5],[109.0,1.5]],
  [[95.3,5.5],[99.5,2.2],[105.5,-5.8],[103.5,-5.2],[97.5,1.0],[95.3,5.5]],
  [[-9,37],[0,43],[12,45],[28,41],[42,42],[56,26],[68,24],[77,8],[88,22],[100,14],[108,21],[121,31],[130,35],[142,45],[165,64],[130,72],[85,73],[42,68],[15,69],[4,52],[-9,43],[-9,37]],
  [[-17,15],[-5,35],[11,37],[32,31],[43,12],[51,11],[40,-10],[33,-26],[20,-35],[12,-16],[9,4],[-8,5],[-17,15]],
  [[114,-22],[129,-14],[142,-11],[153,-28],[147,-38],[135,-34],[115,-34],[114,-22]],
  [[-166,65],[-138,60],[-124,49],[-117,32],[-104,19],[-84,10],[-82,25],[-75,36],[-60,46],[-65,60],[-95,68],[-135,70],[-166,65]],
  [[-79,9],[-62,10],[-35,-6],[-40,-22],[-58,-38],[-68,-54],[-75,-46],[-71,-18],[-81,-4],[-79,9]],
];

function periodSec(alt) {
  const r = R_EARTH + alt;
  return 2 * Math.PI * Math.sqrt((r * r * r) / MU);
}

function orbitVel(alt) {
  return Math.sqrt(MU / (R_EARTH + alt));
}

function footprintKm(alt, minElDeg = 10) {
  const r = R_EARTH + alt;
  const el = (minElDeg * Math.PI) / 180;
  const rho = Math.asin((R_EARTH / r) * Math.cos(el));
  return Math.max(0, R_EARTH * (Math.PI / 2 - el - rho));
}

function subSatPoint(alt, incDeg, raanDeg, tSec) {
  if (alt >= 35500 && incDeg < 1.0) {
    return { lat: Math.sin((2 * Math.PI * tSec) / 86164) * incDeg, lon: raanDeg };
  }
  const T = periodSec(alt);
  const u = (2 * Math.PI * tSec) / T;
  const inc = (incDeg * Math.PI) / 180;
  const raan = (raanDeg * Math.PI) / 180;

  const x = Math.cos(raan) * Math.cos(u) - Math.sin(raan) * Math.sin(u) * Math.cos(inc);
  const y = Math.sin(raan) * Math.cos(u) + Math.cos(raan) * Math.sin(u) * Math.cos(inc);
  const z = Math.sin(u) * Math.sin(inc);

  const lat = (Math.asin(Math.max(-1, Math.min(1, z))) * 180) / Math.PI;
  let lon = ((Math.atan2(y, x) - OMEGA_E * tSec) * 180) / Math.PI;
  lon = ((((lon + 180) % 360) + 360) % 360) - 180;
  return { lat, lon };
}

function elevationDeg(satLat, satLon, alt) {
  const lat1 = (SHAH_ALAM.lat * Math.PI) / 180;
  const lon1 = (SHAH_ALAM.lon * Math.PI) / 180;
  const lat2 = (satLat * Math.PI) / 180;
  const lon2 = (satLon * Math.PI) / 180;
  const cosG = Math.max(
    -1,
    Math.min(1, Math.sin(lat1) * Math.sin(lat2) + Math.cos(lat1) * Math.cos(lat2) * Math.cos(lon2 - lon1))
  );
  const g = Math.acos(cosG);
  const r = R_EARTH + alt;
  const sinG = Math.sin(g);
  if (sinG < 1e-8) return cosG > 0 ? 90 : -90;
  return (Math.atan2(r * cosG - R_EARTH, r * sinG) * 180) / Math.PI;
}

export function initOrbitsLab() {
  const presetSel = document.getElementById("sat-preset");
  const allBtn = document.getElementById("btn-all-orbits");
  const chipBar = document.getElementById("sat-toggle-bar");
  const allLegend = document.getElementById("all-orbit-legend");
  const altSlider = document.getElementById("orb-alt");
  const incSlider = document.getElementById("orb-inc");
  const raanSlider = document.getElementById("orb-raan");
  const warpSlider = document.getElementById("orb-warp");
  const playBtn = document.getElementById("orbit-play");

  const altVal = document.getElementById("orb-alt-val");
  const incVal = document.getElementById("orb-inc-val");
  const raanVal = document.getElementById("orb-raan-val");
  const warpVal = document.getElementById("orb-warp-val");

  const kpiRegime = document.getElementById("kpi-regime");
  const kpiPeriod = document.getElementById("kpi-period");
  const kpiVel = document.getElementById("kpi-vel");
  const kpiFoot = document.getElementById("kpi-foot");
  const kpiEl = document.getElementById("kpi-el");
  const kpiSubpt = document.getElementById("kpi-subpt");
  const kpiLosCard = document.getElementById("kpi-los-card");
  const kpiLos = document.getElementById("kpi-los");
  const kpiLosSub = document.getElementById("kpi-los-sub");
  const globeBadge = document.getElementById("globe-regime-badge");
  const passSummary = document.getElementById("pass-summary");

  const globeCanvas = document.getElementById("orbit-3d-canvas");
  const mapCanvas = document.getElementById("groundtrack-canvas");
  const elevCanvas = document.getElementById("elevation-graph-canvas");

  let yaw = (-101.5 * Math.PI) / 180;
  let pitch = 0.28;
  let dragging = false;
  let lastMouse = null;

  globeCanvas.addEventListener("mousedown", (e) => {
    dragging = true;
    lastMouse = { x: e.clientX, y: e.clientY };
  });
  window.addEventListener("mousemove", (e) => {
    if (!dragging || !lastMouse) return;
    yaw += (e.clientX - lastMouse.x) * 0.01;
    pitch = Math.max(-1.25, Math.min(1.25, pitch + (e.clientY - lastMouse.y) * 0.01));
    lastMouse = { x: e.clientX, y: e.clientY };
  });
  window.addEventListener("mouseup", () => {
    dragging = false;
  });

  const stars3D = Array.from({ length: 95 }, () => ({
    x: Math.random() * globeCanvas.width,
    y: Math.random() * globeCanvas.height,
    r: 0.5 + Math.random() * 1.2,
    a: 0.2 + Math.random() * 0.5,
  }));

  let simTimeSec = 0;
  let running = true;
  let selectedKeys = new Set(ALL_KEYS);
  let customSingle = false;
  let activeSats = [];

  function renderChips() {
    chipBar.innerHTML = "";
    const quickGroups = [
      { id: "all", label: "All Sats (8)" },
      { id: "leo", label: "LEO" },
      { id: "meo", label: "MEO" },
      { id: "geo", label: "GEO" },
    ];
    for (const g of quickGroups) {
      const btn = document.createElement("button");
      const isMatch =
        (g.id === "all" && selectedKeys.size === ALL_KEYS.length) ||
        (g.id === "leo" && selectedKeys.size === 5 && [...selectedKeys].every((k) => SAT_PRESETS[k].regime === "LEO")) ||
        (g.id === "meo" && selectedKeys.size === 2 && [...selectedKeys].every((k) => SAT_PRESETS[k].regime === "MEO")) ||
        (g.id === "geo" && selectedKeys.size === 1 && selectedKeys.has("measat"));
      btn.className = "sat-chip" + (isMatch ? " active" : "");
      btn.textContent = g.label;
      btn.addEventListener("click", () => {
        presetSel.value = g.id;
        applySelection(g.id);
      });
      chipBar.appendChild(btn);
    }

    // Individual satellite toggles
    for (const key of ALL_KEYS) {
      const s = SAT_PRESETS[key];
      const btn = document.createElement("button");
      btn.className = "sat-chip" + (selectedKeys.has(key) ? " active" : "");
      btn.innerHTML = `<i class="ldot" style="background:${s.color}"></i>${s.name}`;
      btn.title = `Toggle ${s.name} (${s.regime} · ${s.alt} km)`;
      btn.addEventListener("click", () => {
        customSingle = false;
        if (selectedKeys.has(key) && selectedKeys.size > 1) {
          selectedKeys.delete(key);
        } else {
          selectedKeys.add(key);
        }
        syncDropdown();
        rebuildTracks();
      });
      chipBar.appendChild(btn);
    }
  }

  function syncDropdown() {
    if (selectedKeys.size === ALL_KEYS.length) presetSel.value = "all";
    else if (selectedKeys.size === 1) presetSel.value = [...selectedKeys][0];
    else if ([...selectedKeys].every((k) => SAT_PRESETS[k].regime === "LEO") && selectedKeys.size === 5) presetSel.value = "leo";
    else if ([...selectedKeys].every((k) => SAT_PRESETS[k].regime === "MEO") && selectedKeys.size === 2) presetSel.value = "meo";
  }

  function getActiveSatSpecs() {
    if (customSingle && selectedKeys.size === 1) {
      const k = [...selectedKeys][0];
      const pr = SAT_PRESETS[k] || SAT_PRESETS.iss;
      return [{
        ...pr,
        key: k,
        alt: parseFloat(altSlider.value),
        inc: parseFloat(incSlider.value),
        raan: parseFloat(raanSlider.value),
        phaseOffset: 0,
      }];
    }
    return ALL_KEYS.filter((k) => selectedKeys.has(k)).map((k) => ({ ...SAT_PRESETS[k], key: k }));
  }

  function rebuildTracks() {
    const warp = parseFloat(warpSlider.value);
    warpVal.textContent = `${warp}×`;
    renderChips();

    const specs = getActiveSatSpecs();
    const multi = specs.length > 1;
    allLegend.innerHTML = specs
      .map((s) => `<span><i class="ldot" style="background:${s.color}"></i>${s.name}</span>`)
      .join("");
    allLegend.classList.toggle("hidden", !multi);
    allBtn.textContent = selectedKeys.size === ALL_KEYS.length ? "Focus ISS" : "All Sats (8)";

    const N = 220;
    activeSats = specs.map((spec) => {
      const track = [];
      let maxEl = -90;
      let visCount = 0;
      for (let i = 0; i <= N; i++) {
        const tMin = (i / N) * 180;
        const pt = subSatPoint(spec.alt, spec.inc, spec.raan, tMin * 60 + (spec.phaseOffset || 0));
        const el = elevationDeg(pt.lat, pt.lon, spec.alt);
        if (el > maxEl) maxEl = el;
        if (el >= 10) visCount++;
        track.push({ tMin, lat: pt.lat, lon: pt.lon, el });
      }
      return { ...spec, track, maxEl, visPct: (visCount / N) * 100 };
    });

    if (multi) {
      const regimes = [...new Set(activeSats.map((s) => (s.alt < 2000 ? "LEO" : s.alt < 35000 ? "MEO" : "GEO")))];
      const alts = activeSats.map((s) => s.alt);
      const minAlt = Math.min(...alts);
      const maxAlt = Math.max(...alts);
      altVal.textContent = `${Math.round(minAlt).toLocaleString()}–${Math.round(maxAlt).toLocaleString()} km`;
      incVal.textContent = "Multi-Inc";
      raanVal.textContent = "Multi-Plane";
      kpiRegime.textContent = regimes.join("+");
      globeBadge.textContent = `${activeSats.length} Satellites Active`;
      kpiPeriod.textContent = `T = ${(periodSec(minAlt) / 60).toFixed(0)}m–${(periodSec(maxAlt) / 60).toFixed(0)}m`;
      kpiVel.textContent = `${orbitVel(maxAlt).toFixed(2)}–${orbitVel(minAlt).toFixed(2)} km/s`;
      kpiFoot.textContent = `${Math.round(footprintKm(minAlt)).toLocaleString()}–${Math.round(footprintKm(maxAlt)).toLocaleString()} km`;
      passSummary.textContent = `${activeSats.length} orbits overlaid over Shah Alam`;
    } else {
      const s = activeSats[0];
      const regime = s.alt < 2000 ? "LEO" : s.alt < 35000 ? "MEO" : "GEO";
      altSlider.value = String(s.alt);
      incSlider.value = String(s.inc);
      raanSlider.value = String(s.raan);
      altVal.textContent = `${Math.round(s.alt).toLocaleString()} km`;
      incVal.textContent = `${s.inc.toFixed(1)}°`;
      raanVal.textContent = `${s.raan.toFixed(1)}°`;
      kpiRegime.textContent = regime;
      globeBadge.textContent = `${s.name} · ${regime}`;
      kpiPeriod.textContent = `T = ${(periodSec(s.alt) / 60).toFixed(1)} min`;
      kpiVel.textContent = `${orbitVel(s.alt).toFixed(2)} km/s`;
      kpiFoot.textContent = `${Math.round(footprintKm(s.alt)).toLocaleString()} km`;
      passSummary.textContent = `3-Hr Max Elevation: ${s.maxEl.toFixed(1)}° · Visible (>10°): ${s.visPct.toFixed(1)}%`;
    }
    drawElevationGraph();
  }

  function project3D(latDeg, lonDeg, rScale, R, cx, cy) {
    const lat = (latDeg * Math.PI) / 180;
    const lon = (lonDeg * Math.PI) / 180 + yaw;
    const x0 = Math.cos(lat) * Math.sin(lon) * rScale;
    const y0 = Math.sin(lat) * rScale;
    const z0 = Math.cos(lat) * Math.cos(lon) * rScale;

    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const y1 = y0 * cp - z0 * sp;
    const z1 = y0 * sp + z0 * cp;

    return { x: cx + x0 * R, y: cy - y1 * R, z: z1 };
  }

  function orbitRingScale(alt) {
    if (alt < 1500) return 1.10 + (alt / 1500) * 0.16;
    if (alt < 25000) return 1.48 + ((alt - 20000) / 5000) * 0.12;
    return 1.84;
  }

  function drawGlobe(liveStates) {
    const ctx = globeCanvas.getContext("2d");
    const w = globeCanvas.width;
    const h = globeCanvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const multi = liveStates.length > 1;
    const R = multi ? 92 : 104;

    ctx.clearRect(0, 0, w, h);

    for (const s of stars3D) {
      ctx.fillStyle = `rgba(210,230,255,${s.a})`;
      ctx.fillRect(s.x, s.y, s.r, s.r);
    }

    const satRings = liveStates.map((st) => {
      const rScale = orbitRingScale(st.sat.alt);
      const pts = [];
      if (st.sat.alt >= 35500 && st.sat.inc < 1.0) {
        for (let k = 0; k <= 96; k++) {
          pts.push(project3D(0, -180 + (k / 96) * 360, rScale, R, cx, cy));
        }
      } else {
        const T = periodSec(st.sat.alt);
        for (let k = 0; k <= 96; k++) {
          const pt = subSatPoint(
            st.sat.alt,
            st.sat.inc,
            st.sat.raan,
            simTimeSec + (st.sat.phaseOffset || 0) + (k / 96) * T
          );
          pts.push(project3D(pt.lat, pt.lon, rScale, R, cx, cy));
        }
      }
      return { st, rScale, pts };
    });

    // 1. Back halves of rings
    for (const { st, pts } of satRings) {
      ctx.strokeStyle = st.sat.color;
      ctx.globalAlpha = 0.22;
      ctx.lineWidth = multi ? 1.2 : 1.7;
      for (let k = 0; k < pts.length - 1; k++) {
        if (pts[k].z < 0 && pts[k + 1].z < 0) {
          ctx.beginPath();
          ctx.moveTo(pts[k].x, pts[k].y);
          ctx.lineTo(pts[k + 1].x, pts[k + 1].y);
          ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;

    // 2. Earth
    const atmo = ctx.createRadialGradient(cx, cy, R * 0.85, cx, cy, R * 1.18);
    atmo.addColorStop(0, "rgba(56, 189, 248, 0.0)");
    atmo.addColorStop(0.75, "rgba(56, 189, 248, 0.25)");
    atmo.addColorStop(1, "rgba(56, 189, 248, 0.0)");
    ctx.fillStyle = atmo;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 1.18, 0, Math.PI * 2);
    ctx.fill();

    const earthGrad = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.35, R * 0.12, cx, cy, R);
    earthGrad.addColorStop(0, "#13406b");
    earthGrad.addColorStop(0.6, "#0a2240");
    earthGrad.addColorStop(1, "#040d1d");
    ctx.fillStyle = earthGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
    ctx.lineWidth = 0.8;
    for (const lat of [-60, -30, 0, 30, 60]) {
      ctx.beginPath();
      let started = false;
      for (let lon = -180; lon <= 180; lon += 10) {
        const q = project3D(lat, lon, 1, R, cx, cy);
        if (q.z > 0) {
          if (!started) { ctx.moveTo(q.x, q.y); started = true; } else ctx.lineTo(q.x, q.y);
        } else started = false;
      }
      ctx.stroke();
    }

    ctx.strokeStyle = "rgba(52, 211, 153, 0.62)";
    ctx.fillStyle = "rgba(16, 185, 129, 0.18)";
    ctx.lineWidth = 1.1;
    for (const poly of CONTINENTS) {
      ctx.beginPath();
      let visible = 0;
      let started = false;
      for (const [lon, lat] of poly) {
        const q = project3D(lat, lon, 1, R, cx, cy);
        if (q.z > 0.02) {
          visible++;
          if (!started) { ctx.moveTo(q.x, q.y); started = true; } else ctx.lineTo(q.x, q.y);
        } else started = false;
      }
      if (visible >= 2) {
        ctx.fill();
        ctx.stroke();
      }
    }

    const gs3D = project3D(SHAH_ALAM.lat, SHAH_ALAM.lon, 1.01, R, cx, cy);
    if (gs3D.z > 0) {
      ctx.fillStyle = "#34d399";
      ctx.shadowColor = "#34d399";
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(gs3D.x, gs3D.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.font = '600 10px "Inter", sans-serif';
      ctx.fillStyle = "#a7f3d0";
      ctx.fillText("Shah Alam", gs3D.x + 7, gs3D.y + 3);
    }

    // 3. Front halves of rings
    for (const { st, pts } of satRings) {
      ctx.strokeStyle = st.sat.color;
      ctx.globalAlpha = multi ? 0.72 : 0.95;
      ctx.lineWidth = multi ? 1.5 : 2.2;
      for (let k = 0; k < pts.length - 1; k++) {
        if (pts[k].z >= 0 || pts[k + 1].z >= 0) {
          ctx.beginPath();
          ctx.moveTo(pts[k].x, pts[k].y);
          ctx.lineTo(pts[k + 1].x, pts[k + 1].y);
          ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;

    // 4. Satellites + RF beams
    for (const { st, rScale } of satRings) {
      const sat3D = project3D(st.pt.lat, st.pt.lon, rScale, R, cx, cy);
      if (st.el >= 10 && gs3D.z > 0) {
        ctx.strokeStyle = st.sat.color;
        ctx.globalAlpha = 0.65;
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(sat3D.x, sat3D.y);
        ctx.lineTo(gs3D.x, gs3D.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }

      ctx.save();
      ctx.translate(sat3D.x, sat3D.y);
      ctx.fillStyle = st.sat.color;
      ctx.fillRect(-8, -2, 16, 4);
      ctx.fillStyle = "#ffffff";
      ctx.shadowColor = st.sat.color;
      ctx.shadowBlur = 9;
      ctx.beginPath();
      ctx.arc(0, 0, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      if (multi) {
        ctx.font = '600 9px "JetBrains Mono", monospace';
        ctx.fillStyle = st.sat.color;
        ctx.fillText(st.sat.name, 10, 3);
      }
      ctx.restore();
    }
  }

  function drawGroundTrack(liveStates) {
    const ctx = mapCanvas.getContext("2d");
    const w = mapCanvas.width;
    const h = mapCanvas.height;
    const multi = liveStates.length > 1;
    ctx.clearRect(0, 0, w, h);

    const toX = (lon) => ((lon + 180) / 360) * w;
    const toY = (lat) => ((90 - lat) / 180) * h;

    ctx.strokeStyle = "rgba(148, 163, 184, 0.12)";
    ctx.lineWidth = 1;
    for (let lon = -150; lon <= 150; lon += 30) {
      const x = toX(lon);
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let lat = -60; lat <= 60; lat += 30) {
      const y = toY(lat);
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    ctx.strokeStyle = "rgba(56, 189, 248, 0.22)";
    ctx.beginPath(); ctx.moveTo(0, toY(0)); ctx.lineTo(w, toY(0)); ctx.stroke();

    ctx.fillStyle = "rgba(16, 185, 129, 0.15)";
    ctx.strokeStyle = "rgba(52, 211, 153, 0.5)";
    ctx.lineWidth = 1.2;
    for (const poly of CONTINENTS) {
      ctx.beginPath();
      poly.forEach(([lon, lat], idx) => {
        if (idx === 0) ctx.moveTo(toX(lon), toY(lat));
        else ctx.lineTo(toX(lon), toY(lat));
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    for (const st of liveStates) {
      ctx.strokeStyle = st.sat.color;
      ctx.globalAlpha = multi ? 0.56 : 0.85;
      ctx.lineWidth = multi ? 1.35 : 2.1;
      ctx.beginPath();
      for (let i = 0; i < st.sat.track.length; i++) {
        const pt = st.sat.track[i];
        const prev = i > 0 ? st.sat.track[i - 1] : null;
        if (!prev || Math.abs(pt.lon - prev.lon) > 120) {
          ctx.moveTo(toX(pt.lon), toY(pt.lat));
        } else {
          ctx.lineTo(toX(pt.lon), toY(pt.lat));
        }
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    for (const st of liveStates) {
      const sx = toX(st.pt.lon);
      const sy = toY(st.pt.lat);
      const footDeg = (footprintKm(st.sat.alt) / R_EARTH) * (180 / Math.PI);
      const rx = Math.min(w * 0.42, (footDeg / 360) * w);
      const ry = Math.min(h * 0.45, (footDeg / 180) * h);

      ctx.fillStyle = st.sat.color;
      ctx.globalAlpha = multi ? 0.06 : 0.16;
      ctx.beginPath();
      ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = st.sat.color;
      ctx.globalAlpha = multi ? 0.45 : 0.9;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.globalAlpha = 1;

      ctx.fillStyle = st.sat.color;
      ctx.beginPath();
      ctx.arc(sx, sy, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 1.4;
      ctx.stroke();

      if (multi) {
        ctx.font = '700 9.5px "JetBrains Mono", monospace';
        ctx.fillStyle = st.sat.color;
        ctx.fillText(st.sat.name, sx + 7, sy + 3);
      }
    }

    const gx = toX(SHAH_ALAM.lon);
    const gy = toY(SHAH_ALAM.lat);
    ctx.fillStyle = "#34d399";
    ctx.shadowColor = "#34d399";
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(gx, gy, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.font = '700 11px "Inter", sans-serif';
    ctx.fillStyle = "#a7f3d0";
    ctx.fillText("🇲🇾 Shah Alam", gx + 8, gy - 6);
  }

  function drawElevationGraph() {
    const ctx = elevCanvas.getContext("2d");
    const w = elevCanvas.width;
    const h = elevCanvas.height;
    const multi = activeSats.length > 1;
    ctx.clearRect(0, 0, w, h);

    const padL = 46, padR = 16, padT = 16, padB = 28;
    const pw = w - padL - padR, ph = h - padT - padB;
    const toX = (tMin) => padL + (tMin / 180) * pw;
    const toY = (el) => padT + ((90 - Math.max(-20, el)) / 110) * ph;

    const y10 = toY(10);
    ctx.strokeStyle = "rgba(52, 211, 153, 0.55)";
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(padL, y10); ctx.lineTo(w - padR, y10); ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "#8ea5c4";
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.textAlign = "right";
    for (const v of [90, 45, 10, 0]) {
      ctx.fillText(`${v}°`, padL - 6, toY(v) + 3);
    }
    ctx.textAlign = "center";
    for (let m = 0; m <= 180; m += 30) {
      ctx.fillText(`+${m}m`, toX(m), h - 8);
    }

    for (const sat of activeSats) {
      if (!multi) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(padL, padT, pw, y10 - padT);
        ctx.clip();
        ctx.beginPath();
        ctx.moveTo(toX(0), y10);
        for (const pt of sat.track) ctx.lineTo(toX(pt.tMin), toY(pt.el));
        ctx.lineTo(toX(180), y10);
        ctx.closePath();
        ctx.fillStyle = "rgba(52, 211, 153, 0.24)";
        ctx.fill();
        ctx.restore();
      }

      ctx.beginPath();
      sat.track.forEach((pt, idx) => {
        const x = toX(pt.tMin);
        const y = toY(pt.el);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = sat.color;
      ctx.lineWidth = multi ? 1.75 : 2.3;
      ctx.stroke();
    }

    const curMin = (simTimeSec / 60) % 180;
    const cx = toX(curMin);
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(cx, padT); ctx.lineTo(cx, h - padB); ctx.stroke();
  }

  function tick() {
    const warp = parseFloat(warpSlider.value);
    if (running) {
      simTimeSec += 0.016 * warp * 6;
    }

    const liveStates = activeSats.map((sat) => {
      const pt = subSatPoint(sat.alt, sat.inc, sat.raan, simTimeSec + (sat.phaseOffset || 0));
      const el = elevationDeg(pt.lat, pt.lon, sat.alt);
      return { sat, pt, el };
    });

    if (liveStates.length > 1) {
      const visible = liveStates.filter((s) => s.el >= 10);
      const best = liveStates.reduce((a, b) => (b.el > a.el ? b : a), liveStates[0]);
      kpiEl.textContent = `${best.el.toFixed(1)}°`;
      kpiSubpt.textContent = `Highest: ${best.sat.name}`;
      kpiLosCard.className = "card kpi-card " + (visible.length > 0 ? "ok-card" : "");
      kpiLos.textContent = `${visible.length} / ${liveStates.length} IN VIEW`;
      kpiLos.className = "kpi-value mono " + (visible.length > 0 ? "emerald-txt" : "muted");
      kpiLosSub.textContent = visible.length > 0 ? visible.map((v) => v.sat.name).join(", ") : "Waiting for AOS > 10°";
    } else if (liveStates.length === 1) {
      const st = liveStates[0];
      kpiEl.textContent = `${st.el.toFixed(1)}°`;
      kpiSubpt.textContent = `${st.pt.lat.toFixed(1)}°N, ${st.pt.lon.toFixed(1)}°E`;
      const inView = st.el >= 10;
      kpiLosCard.className = "card kpi-card " + (inView ? "ok-card" : "");
      kpiLos.textContent = inView ? "IN VIEW (AOS)" : "OUT OF VIEW";
      kpiLos.className = "kpi-value mono " + (inView ? "emerald-txt" : "muted");
      kpiLosSub.textContent = inView ? "Active downlink over Shah Alam!" : "Below 10° horizon mask";
    }

    drawGlobe(liveStates);
    drawGroundTrack(liveStates);
    drawElevationGraph();
    requestAnimationFrame(tick);
  }

  function applySelection(val) {
    customSingle = false;
    if (val === "all") {
      selectedKeys = new Set(ALL_KEYS);
    } else if (val === "leo") {
      selectedKeys = new Set(ALL_KEYS.filter((k) => SAT_PRESETS[k].regime === "LEO"));
    } else if (val === "meo") {
      selectedKeys = new Set(ALL_KEYS.filter((k) => SAT_PRESETS[k].regime === "MEO"));
    } else if (val === "geo") {
      selectedKeys = new Set(["measat"]);
    } else if (SAT_PRESETS[val]) {
      selectedKeys = new Set([val]);
      const pr = SAT_PRESETS[val];
      altSlider.value = String(pr.alt);
      incSlider.value = String(pr.inc);
      raanSlider.value = String(pr.raan);
    }
    simTimeSec = 0;
    rebuildTracks();
  }

  presetSel.addEventListener("change", () => applySelection(presetSel.value));

  allBtn.addEventListener("click", () => {
    if (selectedKeys.size === ALL_KEYS.length) {
      presetSel.value = "iss";
      applySelection("iss");
    } else {
      presetSel.value = "all";
      applySelection("all");
    }
  });

  [altSlider, incSlider, raanSlider].forEach((el) => {
    el.addEventListener("input", () => {
      if (selectedKeys.size !== 1) {
        selectedKeys = new Set(["iss"]);
        presetSel.value = "iss";
      }
      customSingle = true;
      rebuildTracks();
    });
  });

  warpSlider.addEventListener("input", () => {
    warpVal.textContent = `${warpSlider.value}×`;
  });

  playBtn.addEventListener("click", () => {
    running = !running;
    playBtn.textContent = running ? "Pause Orbit" : "Resume Orbit";
  });

  presetSel.value = "all";
  applySelection("all");
  tick();
}
