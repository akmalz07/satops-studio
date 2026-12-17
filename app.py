"""Zero-dependency HTTP & JSON API server for SatOps Studio.

Run:
    python app.py
Then open http://127.0.0.1:8083 in your browser.
"""

from __future__ import annotations

import argparse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import urllib.parse

from sat_lab.debris import avoidance_miss_distance, collision_probability, simulate_kessler
from sat_lab.orbits import ground_track
from sat_lab.rf_link import compute_link_budget

WEB_DIR = Path(__file__).resolve().parent / "web"


class SatOpsHandler(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".js": "application/javascript; charset=utf-8",
        ".mjs": "application/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".html": "text/html; charset=utf-8",
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(WEB_DIR), **kwargs)

    def _send_json(self, payload: dict, status: int = 200) -> None:
        raw = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/health":
            self._send_json({"status": "ok", "engine": "numpy-satops-studio"})
            return
        super().do_GET()

    def do_POST(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        length = int(self.headers.get("Content-Length", "0"))
        body = self.rfile.read(length) if length > 0 else b"{}"
        try:
            data = json.loads(body.decode("utf-8"))
        except json.JSONDecodeError:
            self._send_json({"error": "Invalid JSON body"}, status=400)
            return

        try:
            if parsed.path == "/api/groundtrack":
                res = ground_track(
                    altitude_km=float(data.get("altitude_km", 420.0)),
                    inclination_deg=float(data.get("inclination_deg", 51.6)),
                    raan_deg=float(data.get("raan_deg", 101.5)),
                    duration_min=float(data.get("duration_min", 180.0)),
                    n_points=int(data.get("n_points", 180)),
                )
                self._send_json(res)
                return

            if parsed.path == "/api/debris":
                miss_m = float(data.get("miss_distance_m", 95.0))
                dv = float(data.get("delta_v_ms", 0.3))
                new_miss = avoidance_miss_distance(miss_m, dv)
                kess = simulate_kessler(
                    initial_debris=float(data.get("initial_debris", 3500.0)),
                    launch_rate_per_yr=float(data.get("launch_rate", 180.0)),
                    drag_decay_rate=float(data.get("drag_rate", 0.035)),
                    adr_removal_per_yr=float(data.get("adr_rate", 0.0)),
                )
                self._send_json(
                    {
                        "pc_before": collision_probability(miss_m),
                        "miss_after_m": round(new_miss, 1),
                        "pc_after": collision_probability(new_miss),
                        "kessler": kess,
                    }
                )
                return

            if parsed.path == "/api/link":
                res = compute_link_budget(
                    altitude_km=float(data.get("altitude_km", 550.0)),
                    elevation_deg=float(data.get("elevation_deg", 35.0)),
                    freq_ghz=float(data.get("freq_ghz", 12.5)),
                    tx_power_w=float(data.get("tx_power_w", 10.0)),
                    tx_gain_dbi=float(data.get("tx_gain_dbi", 16.0)),
                    rx_gain_dbi=float(data.get("rx_gain_dbi", 32.0)),
                    rain_mm_hr=float(data.get("rain_mm_hr", 15.0)),
                )
                self._send_json(res)
                return

            self._send_json({"error": "Not found"}, status=404)
        except Exception as exc:
            self._send_json({"error": str(exc)}, status=400)


def main() -> None:
    parser = argparse.ArgumentParser(description="Run SatOps Studio web server.")
    parser.add_argument("--host", default="127.0.0.1", help="Bind address")
    parser.add_argument("--port", type=int, default=8083, help="Port number")
    args = parser.parse_args()

    os.chdir(str(Path(__file__).resolve().parent))
    server = ThreadingHTTPServer((args.host, args.port), SatOpsHandler)
    print(f"SatOps Studio running at http://{args.host}:{args.port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down SatOps Studio.")
        server.server_close()


if __name__ == "__main__":
    main()
