/**
 * SatOps Studio main entry point.
 */

import { initOrbitsLab } from "./orbits-ui.js?v=2";
import { initDebrisLab } from "./debris-ui.js?v=2";
import { initRFLinkLab } from "./rflink-ui.js?v=2";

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
