"""End-to-end integration tests for SatOps Studio web server, APIs, and DOM wiring."""

import json
from pathlib import Path
import re
import threading
import unittest
import urllib.request
from http.server import ThreadingHTTPServer

from app import SatOpsHandler

ROOT = Path(__file__).resolve().parent.parent


class TestSatOpsServerAndFrontend(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), SatOpsHandler)
        cls.port = cls.server.server_address[1]
        cls.opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls) -> None:
        cls.server.shutdown()
        cls.server.server_close()

    def _post(self, path: str, payload: dict) -> dict:
        req = urllib.request.Request(
            f"http://127.0.0.1:{self.port}{path}",
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with self.opener.open(req) as resp:
            self.assertEqual(resp.status, 200)
            return json.loads(resp.read().decode("utf-8"))

    def test_dom_element_ids_exist(self) -> None:
        html = (ROOT / "web" / "index.html").read_text(encoding="utf-8")
        html_ids = set(re.findall(r'id="([^"]+)"', html))
        for js_file in (ROOT / "web" / "js").glob("*.js"):
            src = js_file.read_text(encoding="utf-8")
            for target_id in re.findall(r'getElementById\("([^"]+)"\)', src):
                self.assertIn(
                    target_id,
                    html_ids,
                    f"{js_file.name} references missing HTML id '{target_id}'",
                )

    def test_static_assets_served(self) -> None:
        assets = [
            "/",
            "/styles.css",
            "/js/main.js",
            "/js/orbits-ui.js",
            "/js/debris-ui.js",
            "/js/rflink-ui.js",
            "/api/health",
        ]
        for path in assets:
            with self.opener.open(f"http://127.0.0.1:{self.port}{path}") as resp:
                self.assertEqual(resp.status, 200)
                if path.endswith(".js"):
                    self.assertIn("javascript", resp.headers.get("Content-Type", ""))
                self.assertGreater(len(resp.read()), 0)

    def test_api_endpoints(self) -> None:
        gt = self._post("/api/groundtrack", {"altitude_km": 420, "inclination_deg": 51.6})
        self.assertAlmostEqual(gt["period_min"], 92.8, delta=0.5)

        deb = self._post("/api/debris", {"miss_distance_m": 80, "delta_v_ms": 0.3})
        self.assertLess(deb["pc_after"], deb["pc_before"] * 1e-4)

        rf = self._post("/api/link", {"altitude_km": 550, "elevation_deg": 35, "freq_ghz": 8.2, "rain_mm_hr": 10})
        self.assertGreater(rf["shannon_mbps"], 10.0)


if __name__ == "__main__":
    unittest.main(verbosity=2)
