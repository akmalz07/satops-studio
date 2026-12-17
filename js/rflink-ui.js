/**
 * Satellite RF Link Budget Calculator, Malaysian Tropical Rain Fade,
 * Power Waterfall Bar Chart & Overhead Pass Doppler S-Curve Graph.
 */

const R_EARTH = 6371;
const K_BOLTZ_DB = -228.6;

const RF_PRESETS = {
  xband: { freq: 8.2, alt: 550, el: 35, tx: 10, rx: 32, rain: 15 },
  kuband: { freq: 12.5, alt: 35786, el: 68, tx: 85, rx: 46, rain: 35 },
  kaband: { freq: 20.0, alt: 550, el: 40, tx: 14, rx: 36, rain: 25 },
  sband: { freq: 2.2, alt: 685, el: 30, tx: 6, rx: 24, rain: 20 },
};

function slantRange(altKm, elDeg) {
  const el = (Math.max(0, Math.min(90, elDeg)) * Math.PI) / 180;
  return Math.sqrt((R_EARTH * Math.sin(el)) ** 2 + 2 * R_EARTH * altKm + altKm * altKm) - R_EARTH * Math.sin(el);
}

function fsplDb(distKm, freqGhz) {
  return 92.45 + 20 * Math.log10(Math.max(0.01, distKm)) + 20 * Math.log10(Math.max(0.01, freqGhz));
}

function rainLossDb(freqGhz, rainMmHr, elDeg) {
  if (rainMmHr <= 0 || freqGhz < 1) return 0;
  const k = 0.000045 * Math.pow(freqGhz, 2.15);
  const sinEl = Math.max(0.15, Math.sin((Math.max(5, elDeg) * Math.PI) / 180));
  return Math.min(35, k * Math.pow(rainMmHr, 1.05) * (4.5 / sinEl));
}

function calcBudget({ freq, alt, el, txW, rxGain, rain }) {
  const txGain = 16;
  const bwHz = 20e6;
  const reqSnr = 8.0;
  const dKm = slantRange(alt, el);
  const txDbw = 10 * Math.log10(Math.max(0.1, txW));
  const fspl = fsplDb(dKm, freq);
  const rainL = rainLossDb(freq, rain, el);
  const misc = 1.8;
  const prx = txDbw + txGain + rxGain - fspl - rainL - misc;
  const noise = K_BOLTZ_DB + 10 * Math.log10(290) + 10 * Math.log10(bwHz);
  const snr = prx - noise;
  const margin = snr - reqSnr;
  const capMbps = (bwHz * Math.log2(1 + Math.max(0, Math.pow(10, snr / 10)))) / 1e6;
  return { dKm, txDbw, txGain, rxGain, fspl, rainL, misc, prx, noise, snr, margin, capMbps };
}

export function initRFLinkLab() {
  const presetSel = document.getElementById("rf-preset");
  const freqSlider = document.getElementById("rf-freq");
  const altSlider = document.getElementById("rf-alt");
  const elSlider = document.getElementById("rf-el");
  const txSlider = document.getElementById("rf-tx");
  const rxSlider = document.getElementById("rf-rx");
  const rainSlider = document.getElementById("rf-rain");

  const freqVal = document.getElementById("rf-freq-val");
  const altVal = document.getElementById("rf-alt-val");
  const elVal = document.getElementById("rf-el-val");
  const txVal = document.getElementById("rf-tx-val");
  const rxVal = document.getElementById("rf-rx-val");
  const rainVal = document.getElementById("rf-rain-val");

  const rangeEl = document.getElementById("rf-range");
  const fsplEl = document.getElementById("rf-fspl");
  const rainLossEl = document.getElementById("rf-rain-loss");
  const snrEl = document.getElementById("rf-snr");
  const marginCard = document.getElementById("rf-margin-card");
  const marginEl = document.getElementById("rf-margin");
  const marginSub = document.getElementById("rf-margin-sub");
  const capEl = document.getElementById("rf-cap");
  const maxDopplerEl = document.getElementById("rf-max-doppler");

  const wfCanvas = document.getElementById("rf-waterfall-canvas");
  const dopCanvas = document.getElementById("rf-doppler-canvas");

  function drawWaterfall(b) {
    const ctx = wfCanvas.getContext("2d");
    const w = wfCanvas.width;
    const h = wfCanvas.height;
    ctx.clearRect(0, 0, w, h);

    const stages = [
      { label: "Tx Pwr", val: b.txDbw, color: "#f59e0b" },
      { label: "+Tx Gain", val: b.txDbw + b.txGain, color: "#38bdf8" },
      { label: "−FSPL", val: b.txDbw + b.txGain - b.fspl, color: "#fb7185" },
      { label: "−Rain", val: b.txDbw + b.txGain - b.fspl - b.rainL - b.misc, color: "#f43f5e" },
      { label: "+Rx Dish", val: b.prx, color: "#34d399" },
      { label: "Noise Flr", val: b.noise, color: "#94a3b8" },
    ];

    const padL = 48, padR = 16, padT = 22, padB = 36;
    const pw = w - padL - padR, ph = h - padT - padB;
    const minV = -220, maxV = 60;
    const toY = (v) => padT + ((maxV - Math.max(minV, Math.min(maxV, v))) / (maxV - minV)) * ph;

    // Horizontal grid
    ctx.strokeStyle = "rgba(148, 163, 184, 0.13)";
    ctx.fillStyle = "#8ea5c4";
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.textAlign = "right";
    for (const v of [50, 0, -50, -100, -150, -200]) {
      const y = toY(v);
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke();
      ctx.fillText(`${v}`, padL - 6, y + 3);
    }

    const colW = pw / stages.length;
    const y0 = toY(0);
    stages.forEach((st, idx) => {
      const x = padL + idx * colW + colW * 0.16;
      const bw = colW * 0.68;
      const y = toY(st.val);
      const top = Math.min(y, y0);
      const bh = Math.max(4, Math.abs(y - y0));

      ctx.fillStyle = st.color;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.roundRect(x, top, bw, bh, 5);
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.fillStyle = "#eef6ff";
      ctx.textAlign = "center";
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.fillText(`${st.val.toFixed(0)}`, x + bw / 2, st.val >= 0 ? top - 5 : top + bh + 12);

      ctx.fillStyle = "#8ea5c4";
      ctx.font = '600 10px "Inter", sans-serif';
      ctx.fillText(st.label, x + bw / 2, h - 10);
    });
  }

  function drawDoppler(freqGhz, altKm) {
    const ctx = dopCanvas.getContext("2d");
    const w = dopCanvas.width;
    const h = dopCanvas.height;
    ctx.clearRect(0, 0, w, h);

    const padL = 56, padR = 16, padT = 22, padB = 34;
    const pw = w - padL - padR, ph = h - padT - padB;

    // Orbital speed & max radial velocity component
    const vOrbMs = Math.sqrt(398600.4418 / (R_EARTH + altKm)) * 1000;
    const isGeo = altKm >= 35000;
    const maxShiftKhz = isGeo ? 0.05 : ((freqGhz * 1e9 * (vOrbMs * (R_EARTH / (R_EARTH + altKm)))) / 299792458) / 1000;
    maxDopplerEl.textContent = isGeo ? "GEO: ~0 kHz" : `±${maxShiftKhz.toFixed(1)} kHz`;

    const yMax = Math.max(1, maxShiftKhz * 1.2);
    const toX = (u) => padL + ((u + 1) / 2) * pw;
    const toY = (v) => padT + ((yMax - v) / (2 * yMax)) * ph;

    // Zero crossing (TCA / Max Elevation)
    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(padL, toY(0)); ctx.lineTo(w - padR, toY(0)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(toX(0), padT); ctx.lineTo(toX(0), h - padB); ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "#8ea5c4";
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.textAlign = "right";
    ctx.fillText(`+${maxShiftKhz.toFixed(0)}k`, padL - 6, padT + 10);
    ctx.fillText("0 kHz", padL - 6, toY(0) + 3);
    ctx.fillText(`-${maxShiftKhz.toFixed(0)}k`, padL - 6, h - padB);

    ctx.textAlign = "center";
    ctx.fillText("AOS (Approaching)", padL + pw * 0.18, h - 10);
    ctx.fillText("TCA (Overhead)", toX(0), h - 10);
    ctx.fillText("LOS (Receding)", padL + pw * 0.82, h - 10);

    // Classic Doppler S-curve: df(u) = -maxShift * (u / sqrt(u^2 + k^2))
    ctx.beginPath();
    const k = 0.26;
    for (let i = 0; i <= 160; i++) {
      const u = -1 + (i / 160) * 2;
      const shift = -maxShiftKhz * (u / Math.sqrt(u * u + k * k));
      const x = toX(u);
      const y = toY(shift);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = "#a78bfa";
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }

  function recompute() {
    const freq = parseFloat(freqSlider.value);
    const alt = parseFloat(altSlider.value);
    const el = parseFloat(elSlider.value);
    const txW = parseFloat(txSlider.value);
    const rxGain = parseFloat(rxSlider.value);
    const rain = parseFloat(rainSlider.value);

    freqVal.textContent = `${freq.toFixed(1)} GHz`;
    altVal.textContent = `${Math.round(alt).toLocaleString()} km`;
    elVal.textContent = `${el}°`;
    txVal.textContent = `${txW} W`;
    rxVal.textContent = `${rxGain} dBi`;
    rainVal.textContent = `${rain} mm/hr`;

    const b = calcBudget({ freq, alt, el, txW, rxGain, rain });
    rangeEl.textContent = `${Math.round(b.dKm).toLocaleString()} km`;
    fsplEl.textContent = `FSPL: ${b.fspl.toFixed(1)} dB`;
    rainLossEl.textContent = `${b.rainL.toFixed(2)} dB`;
    snrEl.textContent = `${b.snr.toFixed(1)} dB`;

    const closed = b.margin >= 0;
    marginCard.className = "card kpi-card " + (closed ? "ok-card" : "warn-card");
    marginEl.textContent = `${b.margin >= 0 ? "+" : ""}${b.margin.toFixed(1)} dB`;
    marginEl.className = "kpi-value mono " + (closed ? "emerald-txt" : "rose-txt");
    marginSub.textContent = closed ? "LINK CLOSED (Good)" : "LINK BROKEN (Fade)";
    capEl.textContent = `${b.capMbps.toFixed(1)} Mbps`;

    drawWaterfall(b);
    drawDoppler(freq, alt);
  }

  presetSel.addEventListener("change", () => {
    const pr = RF_PRESETS[presetSel.value];
    if (!pr) return;
    freqSlider.value = String(pr.freq);
    altSlider.value = String(pr.alt);
    elSlider.value = String(pr.el);
    txSlider.value = String(pr.tx);
    rxSlider.value = String(pr.rx);
    rainSlider.value = String(pr.rain);
    recompute();
  });

  [freqSlider, altSlider, elSlider, txSlider, rxSlider, rainSlider].forEach((el) => {
    el.addEventListener("input", recompute);
  });

  recompute();
}
