/**
 * Space Debris Conjunction Radar, Avoidance Delta-V Burn & Kessler Syndrome 80-Year Graph.
 */

function collisionProb(missM, combinedR = 15, sigmaM = 120) {
  const areaRatio = (combinedR * combinedR) / (2 * sigmaM * sigmaM);
  return Math.min(1, Math.max(0, areaRatio * Math.exp(-(missM * missM) / (2 * sigmaM * sigmaM))));
}

function avoidanceMiss(initMissM, dvMs, leadOrbits = 0.5, altKm = 550) {
  const rM = (6371 + altKm) * 1000;
  const muM = 3.986004418e14;
  const n = Math.sqrt(muM / (rM * rM * rM));
  const periodS = (2 * Math.PI) / n;
  return initMissM + 3 * dvMs * (leadOrbits * periodS);
}

function simulateKessler({ initDebris = 4200, launchRate = 200, dragRate = 0.03, adrRate = 0, years = 80 }) {
  const coeff = 1.2e-7;
  const frags = 180;
  let n = initDebris;
  const pts = [{ yr: 0, n }];
  const dt = 0.1;
  for (let yr = 1; yr <= years; yr++) {
    for (let s = 0; s < 10; s++) {
      const dn = launchRate + frags * coeff * n * n - dragRate * n - adrRate;
      n = Math.max(100, Math.min(200000, n + dn * dt));
    }
    pts.push({ yr, n });
  }
  return pts;
}

export function initDebrisLab() {
  const dvSlider = document.getElementById("deb-dv");
  const fieldSlider = document.getElementById("deb-field");
  const launchSlider = document.getElementById("deb-launch");
  const dragSlider = document.getElementById("deb-drag");
  const adrSlider = document.getElementById("deb-adr");

  const dvVal = document.getElementById("deb-dv-val");
  const fieldVal = document.getElementById("deb-field-val");
  const launchVal = document.getElementById("deb-launch-val");
  const dragVal = document.getElementById("deb-drag-val");
  const adrVal = document.getElementById("deb-adr-val");

  const statusCard = document.getElementById("deb-status-card");
  const alertEl = document.getElementById("deb-alert");
  const alertSub = document.getElementById("deb-alert-sub");
  const missEl = document.getElementById("deb-miss");
  const pcEl = document.getElementById("deb-pc");
  const kessStatusEl = document.getElementById("deb-kess-status");
  const kessFinalEl = document.getElementById("deb-kess-final");
  const radarBadge = document.getElementById("radar-mode-badge");
  const kessBadge = document.getElementById("kessler-curve-badge");

  const radarCanvas = document.getElementById("debris-radar-canvas");
  const kessCanvas = document.getElementById("kessler-graph-canvas");

  let baseMissM = 85;
  let burnExecuted = false;
  let satAngle = 0;
  let satRadiusOffset = 0;
  let targetRadiusOffset = 0;
  let debrisField = [];

  function rebuildDebrisField() {
    const count = parseInt(fieldSlider.value, 10);
    debrisField = Array.from({ length: count }, (_, idx) => ({
      r: 86 + (Math.random() - 0.5) * 74,
      ang: Math.random() * Math.PI * 2,
      spd: (idx % 3 === 0 ? -1 : 1) * (0.008 + Math.random() * 0.014),
      size: 1.8 + Math.random() * 1.8,
      threat: idx === 0,
    }));
    // Threat fragment sits right on active satellite's 118px shell moving counter-orbit
    debrisField[0] = { r: 118, ang: Math.PI, spd: -0.014, size: 4.2, threat: true };
  }

  function updateKPIsAndKessler() {
    const dv = parseFloat(dvSlider.value);
    const launch = parseFloat(launchSlider.value);
    const drag = parseFloat(dragSlider.value) / 100;
    const adr = parseFloat(adrSlider.value);

    dvVal.textContent = `${dv.toFixed(2)} m/s`;
    fieldVal.textContent = `${fieldSlider.value} obj`;
    launchVal.textContent = `${launch} /yr`;
    dragVal.textContent = `${(drag * 100).toFixed(1)}% /yr`;
    adrVal.textContent = `${adr} /yr`;

    const activeMiss = burnExecuted ? avoidanceMiss(baseMissM, dv) : baseMissM;
    const pc = collisionProb(activeMiss);
    const isDanger = pc > 1e-4;

    missEl.textContent = activeMiss >= 1000 ? `${(activeMiss / 1000).toFixed(2)} km` : `${Math.round(activeMiss)} m`;
    pcEl.textContent = pc < 1e-12 ? "< 1e-12" : pc.toExponential(2);
    pcEl.className = "kpi-value mono " + (isDanger ? "rose-txt" : "emerald-txt");

    statusCard.className = "card kpi-card " + (isDanger ? "warn-card" : "ok-card");
    alertEl.textContent = isDanger ? "RED ALERT" : "SAFE PASSAGE";
    alertEl.className = "kpi-value mono " + (isDanger ? "rose-txt" : "emerald-txt");
    alertSub.textContent = isDanger
      ? "Pc > 10⁻⁴ — Execute avoidance burn!"
      : `Burn cleared conjunction (+${Math.round(activeMiss - baseMissM)} m)`;

    radarBadge.className = "badge mono " + (isDanger ? "rose" : "emerald");
    radarBadge.textContent = isDanger ? "Conjunction Active" : "Orbit Raised · Safe";

    // Kessler curve
    const pts = simulateKessler({ launchRate: launch, dragRate: drag, adrRate: adr });
    const finalN = pts[pts.length - 1].n;
    const runaway = finalN > 14000;
    kessStatusEl.textContent = runaway ? "KESSLER CASCADE" : "STABILIZED";
    kessStatusEl.className = "kpi-value mono " + (runaway ? "rose-txt" : "emerald-txt");
    kessFinalEl.textContent = `Year 80: ${Math.round(finalN).toLocaleString()} obj`;
    kessBadge.className = "badge mono " + (runaway ? "rose" : "emerald");
    kessBadge.textContent = runaway ? "Runaway Growth" : "Sustainable LEO";

    drawKesslerGraph(pts, runaway);
  }

  function drawKesslerGraph(pts, runaway) {
    const ctx = kessCanvas.getContext("2d");
    const w = kessCanvas.width;
    const h = kessCanvas.height;
    ctx.clearRect(0, 0, w, h);

    const padL = 56, padR = 18, padT = 22, padB = 34;
    const pw = w - padL - padR, ph = h - padT - padB;
    const maxY = Math.max(12000, ...pts.map((p) => p.n)) * 1.08;

    const toX = (yr) => padL + (yr / 80) * pw;
    const toY = (v) => padT + (1 - v / maxY) * ph;

    // Grid
    ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
    ctx.fillStyle = "#8ea5c4";
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.textAlign = "right";
    for (let g = 0; g <= 4; g++) {
      const val = (g / 4) * maxY;
      const y = toY(val);
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke();
      ctx.fillText(val >= 1000 ? `${(val / 1000).toFixed(0)}k` : String(Math.round(val)), padL - 6, y + 3);
    }
    ctx.textAlign = "center";
    for (let yr = 0; yr <= 80; yr += 20) {
      ctx.fillText(`+${yr}y`, toX(yr), h - 10);
    }

    // Critical Kessler threshold line (~12,000 tracked LEO objects)
    const yCrit = toY(12000);
    if (yCrit >= padT && yCrit <= h - padB) {
      ctx.strokeStyle = "rgba(245, 158, 11, 0.65)";
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(padL, yCrit); ctx.lineTo(w - padR, yCrit); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#fcd34d";
      ctx.textAlign = "left";
      ctx.fillText("Critical Cascade Threshold", padL + 6, yCrit - 6);
    }

    // Fill area
    ctx.beginPath();
    ctx.moveTo(toX(0), h - padB);
    for (const p of pts) ctx.lineTo(toX(p.yr), toY(p.n));
    ctx.lineTo(toX(80), h - padB);
    ctx.closePath();
    ctx.fillStyle = runaway ? "rgba(251, 113, 133, 0.22)" : "rgba(52, 211, 153, 0.22)";
    ctx.fill();

    // Stroke curve
    ctx.beginPath();
    pts.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(toX(p.yr), toY(p.n));
      else ctx.lineTo(toX(p.yr), toY(p.n));
    });
    ctx.strokeStyle = runaway ? "#fb7185" : "#34d399";
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }

  function drawRadar() {
    const ctx = radarCanvas.getContext("2d");
    const w = radarCanvas.width;
    const h = radarCanvas.height;
    const cx = w / 2;
    const cy = h / 2;
    ctx.clearRect(0, 0, w, h);

    // Polar radar rings
    ctx.strokeStyle = "rgba(56, 189, 248, 0.14)";
    ctx.lineWidth = 1;
    for (const r of [75, 118, 155]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Sweeping radar cone
    const sweepAng = (performance.now() * 0.0012) % (Math.PI * 2);
    const sweepGrad = ctx.createRadialGradient(cx, cy, 46, cx, cy, 165);
    sweepGrad.addColorStop(0, "rgba(56, 189, 248, 0.0)");
    sweepGrad.addColorStop(1, "rgba(56, 189, 248, 0.12)");
    ctx.fillStyle = sweepGrad;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, 165, sweepAng - 0.45, sweepAng);
    ctx.closePath();
    ctx.fill();

    // Earth center
    const eg = ctx.createRadialGradient(cx - 12, cy - 12, 6, cx, cy, 48);
    eg.addColorStop(0, "#174b7a");
    eg.addColorStop(1, "#07172d");
    ctx.fillStyle = eg;
    ctx.beginPath();
    ctx.arc(cx, cy, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Smoothly animate satellite raising its orbit after avoidance burn
    satRadiusOffset += (targetRadiusOffset - satRadiusOffset) * 0.08;
    const activeR = 118 + satRadiusOffset;
    satAngle += 0.014;

    // Active satellite orbit circle
    ctx.strokeStyle = burnExecuted ? "rgba(52, 211, 153, 0.6)" : "rgba(56, 189, 248, 0.55)";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, cy, activeR, 0, Math.PI * 2);
    ctx.stroke();

    // Debris shell particles
    for (const d of debrisField) {
      d.ang += d.spd;
      const dx = cx + Math.cos(d.ang) * d.r;
      const dy = cy + Math.sin(d.ang) * d.r;
      ctx.fillStyle = d.threat ? "#fb7185" : "rgba(251, 113, 133, 0.58)";
      ctx.beginPath();
      ctx.arc(dx, dy, d.size, 0, Math.PI * 2);
      ctx.fill();

      if (d.threat) {
        ctx.strokeStyle = "rgba(251, 113, 133, 0.85)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(dx, dy, 10, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Active satellite
    const sx = cx + Math.cos(satAngle) * activeR;
    const sy = cy + Math.sin(satAngle) * activeR;
    ctx.fillStyle = burnExecuted ? "#34d399" : "#38bdf8";
    ctx.shadowColor = burnExecuted ? "#34d399" : "#38bdf8";
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(sx, sy, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Conjunction zone warning ring when unmitigated
    if (!burnExecuted) {
      ctx.strokeStyle = "rgba(251, 113, 133, 0.7)";
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(sx, sy, 16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    requestAnimationFrame(drawRadar);
  }

  document.getElementById("btn-fire-burn").addEventListener("click", () => {
    burnExecuted = true;
    const dv = parseFloat(dvSlider.value);
    targetRadiusOffset = Math.min(34, 12 + dv * 18);
    updateKPIsAndKessler();
  });

  document.getElementById("btn-new-conjunction").addEventListener("click", () => {
    burnExecuted = false;
    baseMissM = 45 + Math.round(Math.random() * 90);
    targetRadiusOffset = 0;
    updateKPIsAndKessler();
  });

  fieldSlider.addEventListener("input", () => {
    rebuildDebrisField();
    updateKPIsAndKessler();
  });

  [dvSlider, launchSlider, dragSlider, adrSlider].forEach((el) => {
    el.addEventListener("input", () => {
      if (burnExecuted) targetRadiusOffset = Math.min(34, 12 + parseFloat(dvSlider.value) * 18);
      updateKPIsAndKessler();
    });
  });

  rebuildDebrisField();
  updateKPIsAndKessler();
  drawRadar();
}
