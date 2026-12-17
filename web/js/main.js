/**
 * SatOps Studio main entry point.
 */

import { initOrbitsLab } from "./orbits-ui.js";
import { initDebrisLab } from "./debris-ui.js";
import { initRFLinkLab } from "./rflink-ui.js";

function activateTab(tabId) {
  document.querySelectorAll(".nav-tab").forEach((btn) => {
    const isTarget = btn.dataset.tab === tabId;
    btn.classList.toggle("active", isTarget);
    btn.setAttribute("aria-selected", String(isTarget));
  });
  document.querySelectorAll(".tab-panel").forEach((panel) => {
    panel.classList.toggle("active", panel.id === `tab-${tabId}`);
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initOrbitsLab();
  initDebrisLab();
  initRFLinkLab();

  document.querySelectorAll(".nav-tab").forEach((btn) => {
    btn.addEventListener("click", () => activateTab(btn.dataset.tab));
  });
});
