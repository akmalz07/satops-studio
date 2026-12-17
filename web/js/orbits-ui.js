/**
 * 3D Space Orbit Visualizer (Draggable Earth Globe + Orbital Rings),
 * 2D World & Malaysia (Shah Alam) Ground-Track Map, and 3-Hour Elevation Pass Graph.
 */

const R_EARTH = 6371;
const MU = 398600.4418;
const OMEGA_E = 7.2921159e-5;
const SHAH_ALAM = { lat: 3.0738, lon: 101.5183, name: "Shah Alam, MY" };

const SAT_PRESETS = {
  iss: { name: "ISS", alt: 420, inc: 51.6, raan: 101.5, color: "#38bdf8" },
  razak: { name: "RazakSAT-EO", alt: 685, inc: 9.0, raan: 101.5, color: "#34d399" },
  noaa: { name: "NOAA-20", alt: 830, inc: 98.7, raan: 101.5, color: "#a78bfa" },
  gps: { name: "GPS III", alt: 20200, inc: 55.0, raan: 101.5, color: "#f59e0b" },
  measat: { name: "MEASAT-3d", alt: 35786, inc: 0.1, raan: 91.5, color: "#fbbf24" },
};

// Lightweight stylized world continent outlines [lon, lat] for crisp zero-dependency 2D & 3D rendering
const CONTINENTS = [
  // Peninsular Malaysia & Sumatra / Borneo / Java (extra detail for SE Asia!)
  [[99.8,6.5],[102.2,6.2],[103.8,1.3],[102.2,2.1],[100.3,4.8],[99.8,6.5]],
  [[109.0,1.5],[114.5,4.2],[118.8,5.8],[117.5,1.0],[114.8,-3.2],[110.2,-2.5],[109.0,1.5]],
  [[95.3,5.5],[99.5,2.2],[105.5,-5.8],[103.5,-5.2],[97.5,1.0],[95.3,5.5]],
  // Eurasia
  [[-9,37],[0,43],[12,45],[28,41],[42,42],[56,26],[68,24],[77,8],[88,22],[100,14],[108,21],[121,31],[130,35],[142,45],[165,64],[130,72],[85,73],[42,68],[15,69],[4,52],[-9,43],[-9,37]],
  // Africa
  [[-17,15],[-5,35],[11,37],[32,31],[43,12],[51,11],[40,-10],[33,-26],[20,-35],[12,-16],[9,4],[-8,5],[-17,15]],
  // Australia
  [[114,-22],[129,-14],[142,-11],[153,-28],[147,-38],[135,-34],[115,-34],[114,-22]],
  // North America
  [[-166,65],[-138,60],[-124,49],[-117,32],[-104,19],[-84,10],[-82,25],[-75,36],[-60,46],[-65,60],[-95,68],[-135,70],[-166,65]],
  // South America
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
  // Geostationary special lock near raanDeg longitude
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

  // 3D Globe camera angles centered on Malaysia (~101.5°E)
  let yaw = (-101.5 * Math.PI) / 180;
  let pitch = 0.24;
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

  const stars3D = Array.from({ length: 85 }, () => ({
    x: Math.random() * globeCanvas.width,
    y: Math.random() * globeCanvas.height,
    r: 0.5 + Math.random() * 1.2,
    a: 0.2 + Math.random() * 0.5,
  }));

  let simTimeSec = 0;
  let running = true;
  let trackCache = [];

  function getParams() {
    const alt = parseFloat(altSlider.value);
    const inc = parseFloat(incSlider.value);
    const raan = parseFloat(raanSlider.value);
    const warp = parseFloat(warpSlider.value);
    const regime = alt < 2000 ? "LEO" : alt < 35000 ? "MEO" : "GEO";
    return { alt, inc, raan, warp, regime };
  }

  function rebuildTrack() {
    const p = getParams();
    altVal.textContent = `${Math.round(p.alt).toLocaleString()} km`;
    incVal.textContent = `${p.inc.toFixed(1)}°`;
    raanVal.textContent = `${p.raan.toFixed(1)}°`;
    warpVal.textContent = `${p.warp}×`;

    const Tmin = periodSec(p.alt) / 60;
    kpiRegime.textContent = p.regime;
    globeBadge.textContent = `${p.regime} · ${Math.round(p.alt).toLocaleString()} km`;
    kpiPeriod.textContent = `T = ${Tmin.toFixed(1)} min`;
    kpiVel.textContent = `${orbitVel(p.alt).toFixed(2)} km/s`;
    kpiFoot.textContent = `${Math.round(footprintKm(p.alt)).toLocaleString()} km`;

    // Precompute 180-minute ground track & elevation profile
    trackCache = [];
    let maxEl = -90;
    let visCount = 0;
    const N = 240;
    for (let i = 0; i <= N; i++) {
      const tMin = (i / N) * 180;
      const pt = subSatPoint(p.alt, p.inc, p.raan, tMin * 60);
      const el = elevationDeg(pt.lat, pt.lon, p.alt);
      if (el > maxEl) maxEl = el;
      if (el >= 10) visCount++;
      trackCache.push({ tMin, lat: pt.lat, lon: pt.lon, el });
    }
    passSummary.textContent = `3-Hr Max Elevation: ${maxEl.toFixed(1)}° · Visible Time (>10°): ${((visCount / N) * 100).toFixed(1)}%`;
    drawElevationGraph();
  }

  // 3D sphere projection helper (lat/lon in deg, radius scale)
  function project3D(latDeg, lonDeg, rScale, R, cx, cy) {
    const lat = (latDeg * Math.PI) / 180;
    const lon = (lonDeg * Math.PI) / 180 + yaw;
    const x0 = Math.cos(lat) * Math.sin(lon) * rScale;
    const y0 = Math.sin(lat) * rScale;
    const z0 = Math.cos(lat) * Math.cos(lon) * rScale;

    // Tilt by pitch around X axis
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const y1 = y0 * cp - z0 * sp;
    const z1 = y0 * sp + z0 * cp;

    return { x: cx + x0 * R, y: cy - y1 * R, z: z1 };
  }

  function drawGlobe(p, curPt, curEl) {
    const ctx = globeCanvas.getContext("2d");
    const w = globeCanvas.width;
    const h = globeCanvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const R = 104;

    ctx.clearRect(0, 0, w, h);

    // Space stars
    for (const s of stars3D) {
      ctx.fillStyle = `rgba(210,230,255,${s.a})`;
      ctx.fillRect(s.x, s.y, s.r, s.r);
    }

    // Visual orbital radius (log-compressed so LEO, MEO & GEO all fit beautifully on screen!)
    const orbitRScale = 1.0 + 0.16 * Math.log10(1 + p.alt / 180);

    // Compute 3D orbital ring points (in rotating ECEF-instantaneous view)
    const ringPts = [];
    const T = periodSec(p.alt);
    for (let k = 0; k <= 96; k++) {
      const pt = subSatPoint(p.alt, p.inc, p.raan, simTimeSec + (k / 96) * T);
      ringPts.push(project3D(pt.lat, pt.lon, orbitRScale, R, cx, cy));
    }

    // Draw BACK half of orbital ring (behind Earth)
    ctx.strokeStyle = "rgba(56, 189, 248, 0.3)";
    ctx.lineWidth = 1.6;
    for (let k = 0; k < ringPts.length - 1; k++) {
      if (ringPts[k].z < 0 && ringPts[k + 1].z < 0) {
        ctx.beginPath();
        ctx.moveTo(ringPts[k].x, ringPts[k].y);
        ctx.lineTo(ringPts[k + 1].x, ringPts[k + 1].y);
        ctx.stroke();
      }
    }

    // Atmospheric rim glow
    const atmo = ctx.createRadialGradient(cx, cy, R * 0.85, cx, cy, R * 1.18);
    atmo.addColorStop(0, "rgba(56, 189, 248, 0.0)");
    atmo.addColorStop(0.75, "rgba(56, 189, 248, 0.25)");
    atmo.addColorStop(1, "rgba(56, 189, 248, 0.0)");
    ctx.fillStyle = atmo;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 1.18, 0, Math.PI * 2);
    ctx.fill();

    // Earth ocean sphere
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

    // Graticule (equator + meridians)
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

    // Continents on front hemisphere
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

    // Shah Alam Ground Station 3D Beacon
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

    // Draw FRONT half of orbital ring
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2.1;
    for (let k = 0; k < ringPts.length - 1; k++) {
      if (ringPts[k].z >= 0 || ringPts[k + 1].z >= 0) {
        ctx.beginPath();
        ctx.moveTo(ringPts[k].x, ringPts[k].y);
        ctx.lineTo(ringPts[k + 1].x, ringPts[k + 1].y);
        ctx.stroke();
      }
    }

    // Satellite 3D marker & RF beam to Shah Alam when in view
    const sat3D = project3D(curPt.lat, curPt.lon, orbitRScale, R, cx, cy);
    if (curEl >= 10 && gs3D.z > 0) {
      ctx.strokeStyle = "rgba(52, 211, 153, 0.85)";
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sat3D.x, sat3D.y);
      ctx.lineTo(gs3D.x, gs3D.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Satellite icon (solar wings + gold core)
    ctx.save();
    ctx.translate(sat3D.x, sat3D.y);
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(-11, -2.5, 22, 5);
    ctx.fillStyle = "#f59e0b";
    ctx.shadowColor = "#f59e0b";
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(0, 0, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawGroundTrack(p, curPt, curEl) {
    const ctx = mapCanvas.getContext("2d");
    const w = mapCanvas.width;
    const h = mapCanvas.height;
    ctx.clearRect(0, 0, w, h);

    const toX = (lon) => ((lon + 180) / 360) * w;
    const toY = (lat) => ((90 - lat) / 180) * h;

    // Grid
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
    // Equator highlight
    ctx.strokeStyle = "rgba(56, 189, 248, 0.22)";
    ctx.beginPath(); ctx.moveTo(0, toY(0)); ctx.lineTo(w, toY(0)); ctx.stroke();

    // Continents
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

    // Sinusoidal 3-hour ground track (break line on ±180° date-line wrap)
    ctx.strokeStyle = "rgba(56, 189, 248, 0.8)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < trackCache.length; i++) {
      const pt = trackCache[i];
      const prev = i > 0 ? trackCache[i - 1] : null;
      if (!prev || Math.abs(pt.lon - prev.lon) > 120) {
        ctx.moveTo(toX(pt.lon), toY(pt.lat));
      } else {
        ctx.lineTo(toX(pt.lon), toY(pt.lat));
      }
    }
    ctx.stroke();

    // Coverage footprint circle around live satellite
    const sx = toX(curPt.lon);
    const sy = toY(curPt.lat);
    const footDeg = (footprintKm(p.alt) / R_EARTH) * (180 / Math.PI);
    const rx = (footDeg / 360) * w;
    const ry = (footDeg / 180) * h;

    ctx.fillStyle = curEl >= 10 ? "rgba(52, 211, 153, 0.16)" : "rgba(56, 189, 248, 0.14)";
    ctx.strokeStyle = curEl >= 10 ? "#34d399" : "#38bdf8";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(sx, sy, Math.min(w * 0.42, rx), Math.min(h * 0.45, ry), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Shah Alam Ground Station Pin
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

    // Live satellite dot
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.arc(sx, sy, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }

  function drawElevationGraph() {
    const ctx = elevCanvas.getContext("2d");
    const w = elevCanvas.width;
    const h = elevCanvas.height;
    ctx.clearRect(0, 0, w, h);

    const padL = 46, padR = 16, padT = 16, padB = 28;
    const pw = w - padL - padR, ph = h - padT - padB;
    const toX = (tMin) => padL + (tMin / 180) * pw;
    const toY = (el) => padT + ((90 - Math.max(-20, el)) / 110) * ph;

    // Horizon 10° mask line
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

    // Fill visible pass lobes (>10°)
    ctx.save();
    ctx.beginPath();
    ctx.rect(padL, padT, pw, y10 - padT);
    ctx.clip();
    ctx.beginPath();
    ctx.moveTo(toX(0), y10);
    for (const pt of trackCache) ctx.lineTo(toX(pt.tMin), toY(pt.el));
    ctx.lineTo(toX(180), y10);
    ctx.closePath();
    ctx.fillStyle = "rgba(52, 211, 153, 0.25)";
    ctx.fill();
    ctx.restore();

    // Elevation curve
    ctx.beginPath();
    trackCache.forEach((pt, idx) => {
      const x = toX(pt.tMin);
      const y = toY(pt.el);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Live simulation time cursor
    const curMin = (simTimeSec / 60) % 180;
    const cx = toX(curMin);
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(cx, padT); ctx.lineTo(cx, h - padB); ctx.stroke();
  }

  function tick() {
    const p = getParams();
    if (running) {
      simTimeSec += 0.016 * p.warp * 6;
    }
    const curPt = subSatPoint(p.alt, p.inc, p.raan, simTimeSec);
    const curEl = elevationDeg(curPt.lat, curPt.lon, p.alt);

    kpiEl.textContent = `${curEl.toFixed(1)}°`;
    kpiSubpt.textContent = `${curPt.lat.toFixed(1)}°N, ${curPt.lon.toFixed(1)}°E`;

    const inView = curEl >= 10;
    kpiLosCard.className = "card kpi-card " + (inView ? "ok-card" : "");
    kpiLos.textContent = inView ? "IN VIEW (AOS)" : "OUT OF VIEW";
    kpiLos.className = "kpi-value mono " + (inView ? "emerald-txt" : "muted");
    kpiLosSub.textContent = inView ? "Active downlink over Shah Alam!" : "Below 10° horizon mask";

    drawGlobe(p, curPt, curEl);
    drawGroundTrack(p, curPt, curEl);
    drawElevationGraph();
    requestAnimationFrame(tick);
  }

  presetSel.addEventListener("change", () => {
    const pr = SAT_PRESETS[presetSel.value];
    if (!pr) return;
    altSlider.value = String(pr.alt);
    incSlider.value = String(pr.inc);
    raanSlider.value = String(pr.raan);
    simTimeSec = 0;
    rebuildTrack();
  });

  [altSlider, incSlider, raanSlider, warpSlider].forEach((el) => {
    el.addEventListener("input", rebuildTrack);
  });

  playBtn.addEventListener("click", () => {
    running = !running;
    playBtn.textContent = running ? "Pause Orbit" : "Resume Orbit";
  });

  rebuildTrack();
  tick();
}
