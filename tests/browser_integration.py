"""Browser checks for the local Fastest Reach release. Requires Playwright and Chromium."""

import argparse
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import re
from time import monotonic
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


SITE = Path(__file__).resolve().parents[1] / "site"
SENSITIVE_MARKER = "TEST-ONLY-PRIVATE-DESCRIPTION"


def submit_location(page, place):
    page.locator("#us-place").fill(place)
    page.locator("#us-place").press("Enter")


def samples(page):
    page.get_by_role("button", name="Try the practice demo").click()
    expect(page.locator('a[href^="tel:"]')).to_have_count(0)


def new_context(browser, **kwargs):
    return browser.new_context(reduced_motion="reduce", **kwargs)


@contextmanager
def tracked_page(context):
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    yield page
    assert not errors, errors


def aed_and_offline(browser, base):
    with new_context(browser, viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True) as context, tracked_page(context) as page:
        page.add_init_script("""
            window.locationRequests = 0;
            navigator.geolocation.getCurrentPosition = (_, failed) => {
              window.locationRequests += 1;
              failed({ code: 1 });
            };
        """)
        page.goto(base)
        expect(page.get_by_role("heading", name="Describe what’s happening")).to_be_visible()
        page.get_by_role("button", name="Simulate 911 call").click()
        expect(page.locator("#simulated-response")).to_contain_text("No call was placed")
        samples(page)
        page.get_by_role("button", name="AED example").click()
        expect(page.locator("#journey")).to_contain_text("Possible cardiac arrest")
        expect(page.locator("#journey")).to_contain_text("Stay with the person")
        expect(page.locator("#journey").get_by_role("link", name="How to use it")).to_have_attribute("href", "tutorial.html?from=help&practice=1#aed")
        page.get_by_role("link", name="Find nearby listings").click()
        expect(page.get_by_role("heading", name="Find AED", exact=True)).to_be_visible()
        expect(page.locator("#lookup-next")).to_be_visible()
        assert page.evaluate("window.locationRequests") == 0
        page.get_by_role("button", name="Use my location").click()
        expect(page.get_by_role("status").filter(has_text="Location permission was denied")).to_be_visible()
        submit_location(page, "11201")
        expect(page.get_by_role("heading", name="Equipment listings")).to_be_visible()
        expect(page.locator("#out")).to_contain_text("NYC Department of Health")
        expect(page.locator("#map")).to_contain_text("Interactive map unavailable")
        expect(page.locator("#near-results-link")).to_be_visible()
        page.locator("#near-results-link").focus()
        page.keyboard.press("Enter")
        assert "#results" in page.url
        page.locator("#sel").get_by_role("link", name="How to use it").click()
        expect(page.get_by_role("heading", name="Who is it for?")).to_be_visible()
        page.get_by_role("button", name="Adult or teenager").click()
        expect(page.locator("#tutorial-view")).to_contain_text("Not breathing normally")
        expect(page.locator("#tutorial-view svg")).to_be_visible()
        expect(page.locator("#tutorial-view")).to_contain_text("clinical review pending")
        expect(page.locator("#tutorial-view")).to_contain_text("American Red Cross")
        assert "img" in page.locator("#tutorial-view").aria_snapshot()
        page.evaluate("navigator.serviceWorker.ready")
        page.wait_for_function("Boolean(navigator.serviceWorker.controller)")
        context.set_offline(True)
        page.reload(wait_until="domcontentloaded")
        page.get_by_role("button", name="Adult or teenager").click()
        expect(page.locator(".tut-step .tut-text")).to_be_visible()
        expect(page.locator("#tutorial-view svg")).to_be_visible()
        page.goto(base + "find.html?item=aed&near=1")
        submit_location(page, "11201")
        expect(page.locator("#out")).to_contain_text("NYC Department of Health")
        page.goto(base + "field.html#34.056,-117.1825")
        expect(page.locator("#spot")).to_contain_text("34.05600, -117.18250")
        page.goto(base)
        expect(page.get_by_role("heading", name="Describe what’s happening")).to_be_visible()
        expect(page.locator("#observations")).to_have_value("")
        print("PASS mobile AED, explicit location request, denied location, keyboard, local map and offline practice")


def naloxone_and_empty(browser, base):
    with new_context(browser, viewport={"width": 1366, "height": 850}) as context, tracked_page(context) as page:
        page.goto(base)
        samples(page)
        page.get_by_role("button", name="Naloxone example").click()
        expect(page.locator("#journey")).to_contain_text("Possible opioid overdose")
        page.get_by_role("link", name="Find nearby listings").click()
        expect(page.get_by_role("heading", name="Find naloxone", exact=True)).to_be_visible()
        submit_location(page, "Worcester, MA")
        expect(page.locator("#out")).to_contain_text("Listed naloxone provider")
        expect(page.locator("#out")).to_contain_text("current stock unknown")
        expect(page.locator("#sel")).to_contain_text("straight line")
        expect(page.locator("#sel a[href*='directions']")).to_have_count(0)
        page.get_by_role("link", name="Back to your steps").click()
        expect(page.locator("#journey")).to_contain_text("Possible opioid overdose")
        expect(page.locator("#landmark")).to_have_value("")
        page.get_by_role("link", name="Find nearby listings").click()
        submit_location(page, "Worcester, MA")
        expect(page.locator("#out")).to_contain_text("Listed naloxone provider")
        page.locator("#sel").get_by_role("link", name="How to use it").click()
        expect(page.locator("#tutorial-view")).to_contain_text("Suspected opioid overdose")
        page.goto(base + "find.html?item=epinephrine&near=1")
        submit_location(page, "Redlands, CA")
        expect(page.locator("#out")).to_contain_text("No equipment listings matched this search")
        expect(page.locator("#lookup-next")).to_contain_text("Stay with the person")
        page.get_by_role("button", name="Show places to check").click()
        expect(page.locator("#facility-results")).to_contain_text("Facility leads")
        expect(page.locator("#out")).not_to_contain_text("Possible facility lead")
        print("PASS desktop naloxone handoff, unknown stock, exact category, empty inventory and lead isolation")


def failure_and_privacy(browser, base):
    with new_context(browser, service_workers="block") as context, tracked_page(context) as page:
        failed_model = []
        requests = []
        page.on("request", lambda request: requests.append(request.url))
        page.route("**/brain.js", lambda route: failed_model.append(route))
        page.goto(base)
        expect(page.locator("#practice-scenario")).to_be_hidden()
        page.locator("#observations").fill("An adult is unresponsive and not breathing. " + SENSITIVE_MARKER)
        page.locator("#assess").click()
        expect(page.locator(".jr-now")).to_contain_text("Call your local emergency number now")
        page.wait_for_timeout(150)
        assert len(failed_model) == 1
        failed_model[0].abort()
        page.unroute("**/brain.js")
        expect(page.locator("#journey")).to_contain_text("Automatic check unavailable")
        expect(page.get_by_role("link", name="Find nearby listings")).to_have_count(0)
        assert not any(SENSITIVE_MARKER in url for url in requests)
        assert SENSITIVE_MARKER not in page.evaluate("JSON.stringify(localStorage) + JSON.stringify(sessionStorage)")
        page.get_by_role("button", name="Edit").click()
        page.locator("#observations").fill("I feel off")
        page.locator("#assess").click()
        expect(page.locator("#journey")).to_contain_text("isn’t enough information")
        page.get_by_role("button", name="Try the practice demo").click()
        expect(page.locator("#observations")).to_have_value("")
        expect(page.locator("#journey")).to_be_hidden()

        page.evaluate('sessionStorage.setItem("fr-journey", JSON.stringify({ status: "possible", cards: [{ key: "aed", approved: true }] }))')
        page.goto(base + "index.html#journey")
        expect(page.locator("#journey")).to_be_hidden()
        assert page.evaluate('sessionStorage.getItem("fr-journey")') is None

        for category in ["aed", "naloxone", "epinephrine", "bleed", "lifering"]:
            page.goto(base + f"tutorial.html?approved={category}%40synthetic#{category}")
            expect(page.locator("#tutorial-view")).to_contain_text("Steps awaiting clinical review")
            expect(page.locator(".tut-step")).to_have_count(0)
            expect(page.get_by_role("link", name="Open the practice version")).to_be_visible()

        page.goto(base + "tutorial.html?practice=1#epinephrine")
        expect(page.locator(".tut-step")).to_have_count(0)
        page.get_by_role("button", name="A different device, or not sure").click()
        expect(page.locator("#tutorial-view")).to_contain_text("Use the label on the device")
        expect(page.locator(".tut-step")).to_have_count(0)

        page.add_init_script("""
            const original = HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
              return kind === '2d' ? null : original.call(this, kind, ...args);
            };
        """)
        page.goto(base + "first-aid.html#epinephrine")
        expect(page.locator("#library-card ol")).to_have_count(0)
        page.get_by_role("button", name="Different device or unsure").click()
        expect(page.locator("#library-card")).to_contain_text("No exact match")
        expect(page.locator("#library-card ol")).to_have_count(0)
        page.get_by_role("button", name="EpiPen Jr", exact=False).click()
        expect(page.locator("#library-card")).to_contain_text("0.15 mg")
        expect(page.locator("#library-card")).to_contain_text("3D view is unavailable")
        expect(page.locator("#library-card ol li").first).to_be_visible()
        expect(page.locator('a[href^="tel:"]')).to_have_count(0)

        page.goto(base + "guide.html")
        expect(page.locator('a[href^="tel:"]')).to_have_count(0)
        page.get_by_role("button", name="Simulate 911 call").click()
        expect(page.locator("#practice-call-status")).to_contain_text("Practice dispatcher")
        page.locator("#words").fill(SENSITIVE_MARKER)
        page.locator("#words").press("Enter")
        expect(page.locator("#log")).to_contain_text(SENSITIVE_MARKER, use_inner_text=False)
        page.locator("#logbox summary").click()
        page.get_by_role("button", name="Start over").click()
        expect(page.locator("#log")).not_to_contain_text(SENSITIVE_MARKER, use_inner_text=False)
        print("PASS delayed/failed model, privacy, practice reset, exact label and media failure")


def maps_and_field(browser, base):
    with new_context(browser, accept_downloads=True, geolocation={"latitude": 34.0561, "longitude": -117.1825},
                     permissions=["geolocation"], service_workers="block") as context, tracked_page(context) as page:
        requests = []

        def network(route):
            if route.request.url.startswith(base):
                route.continue_()
                return
            requests.append(route.request.url)
            route.abort()

        page.route("**/*", network)
        page.goto(base + "find.html?item=aed&near=1")
        basemap = page.get_by_role("combobox", name="Map detail", exact=False)
        expect(basemap).to_have_value("local", timeout=15000)
        page.get_by_role("button", name="Use my location").click()
        expect(page.locator("#location-status")).to_contain_text("current location")
        expect(page.locator("#out")).to_contain_text("Equipment listings")
        page.wait_for_timeout(900)
        assert not any("nationalmap.gov" in url or "tile.openstreetmap" in url for url in requests)
        basemap.select_option("street")
        page.wait_for_timeout(700)
        assert any("tile.openstreetmap" in url for url in requests)
        expect(page.locator("#out")).to_contain_text("Equipment listings")
        basemap.select_option("satellite")
        page.wait_for_timeout(700)
        assert any("nationalmap.gov" in url for url in requests)
        basemap.select_option("local")

        sample = {"type": "FeatureCollection", "features": [{
            "type": "Feature", "geometry": {"type": "Point", "coordinates": [-117.1825, 34.0561]},
            "properties": {"kind": "aed", "reach": "yes", "where": "Synthetic test site", "checked": "2026-12-07"},
        }]}
        page.goto(base + "field.html")
        page.locator("#import").set_input_files({
            "name": "test.geojson", "mimeType": "application/geo+json", "buffer": json.dumps(sample).encode(),
        })
        expect(page.locator("#list")).to_contain_text("Synthetic test site")
        with page.expect_download() as export:
            page.locator("#export").click()
        assert json.loads(Path(export.value.path()).read_text()) == {
            **sample, "features": [{**sample["features"][0], "properties": {**sample["features"][0]["properties"], "hours": ""}}],
        }
        page.once("dialog", lambda dialog: dialog.accept())
        page.get_by_role("button", name="Remove").press("Enter")
        expect(page.locator("#field-status")).to_have_text("Field observation removed.")
        page.reload()
        expect(page.locator("#list")).not_to_contain_text("Synthetic test site")
        print("PASS geolocation locality, opt-in street and imagery, tile failure, field export and removal")


def call_and_source_recovery(browser, base):
    with new_context(browser, service_workers="block") as context, tracked_page(context) as page:
        def static_live(route):
            url = urlsplit(route.request.url)
            if url.hostname == "fastest-reach.test":
                path = SITE / (url.path.lstrip("/") or "index.html")
                if path.is_file():
                    route.fulfill(path=path)
                    return
            route.abort()

        page.route("**/*", static_live)
        page.route("**/assets/js/help.js", lambda route: route.abort())
        page.goto("https://fastest-reach.test/")
        expect(page.get_by_role("link", name="Call 911")).to_have_attribute("href", "tel:911")
        page.unroute("**/assets/js/help.js")
        page.reload()
        page.get_by_role("button", name="Try the practice demo").click()
        expect(page.locator('a[href^="tel:"]')).to_have_count(0)
        expect(page.get_by_role("button", name="Simulate 911 call")).to_be_visible()
        page.unroute("**/*")
        page.route("**/data/regions/**", lambda route: route.fulfill(status=503, body="Test outage"))
        page.goto(base + "find.html?item=aed&near=1")
        submit_location(page, "San Diego, CA")
        expect(page.locator("#sel")).to_contain_text("Records for this area could not be loaded")
        expect(page.locator("#lookup-next")).to_contain_text("follow the dispatcher")
        page.unroute("**/data/regions/**")
        page.get_by_role("button", name="Try again").click()
        expect(page.get_by_role("heading", name="Equipment listings")).to_be_visible()
        expect(page.locator("#out")).to_contain_text("OpenStreetMap")
        page.route("**/data/regions/us-ca.json", lambda route: route.fulfill(status=503, body="Test partial outage"))
        page.reload()
        submit_location(page, "Redlands, CA")
        expect(page.locator("#out")).to_contain_text("Some nearby source data did not load")
        expect(page.get_by_role("heading", name="Equipment listings")).to_be_visible()
        page.goto(base + "results.html")
        expect(page.locator("#tests")).to_contain_text("Not passed")
        expect(page.get_by_role("heading", name="How well do scores match the 24/7 labels?")).to_be_visible()
        print("PASS live call before app scripts, practice isolation, source outage and retry, frozen Results")


def directory_and_field_regressions(browser, base):
    with new_context(browser, service_workers="block") as context, tracked_page(context) as page:
        page.add_init_script("""
            navigator.geolocation.getCurrentPosition = success => { window.locationSuccess = success; };
            Object.defineProperty(navigator, "share", { value: async payload => { window.shared = payload; } });
        """)
        page.goto(base + "field.html#34.1,")
        expect(page.locator("#add")).to_be_disabled()
        page.goto(base + "field.html?valid=1#34.056,-117.1825")
        expect(page.locator("#spot")).to_contain_text("34.05600, -117.18250")
        page.locator("#spot-here").click()
        expect(page.locator("#add")).to_be_disabled()
        page.locator("#spot-typed").fill("34.0561, -117.1825")
        page.locator("#spot-typed").press("Enter")
        page.evaluate("locationSuccess({coords:{latitude:40.5,longitude:-74.5,accuracy:10}})")
        expect(page.locator("#spot")).to_contain_text("34.05610, -117.18250")
        page.locator("#where").fill(SENSITIVE_MARKER)
        page.locator("#add").click()
        expect(page.locator("#list")).to_contain_text(SENSITIVE_MARKER)
        page.goto(base + "find.html?item=aed&near=1")
        submit_location(page, "34.0561,-117.1825")
        expect(page.locator("#sel")).to_contain_text(SENSITIVE_MARKER)
        page.locator("#share-place").click()
        shared = page.evaluate("window.shared")
        assert SENSITIVE_MARKER not in json.dumps(shared)
        assert "mlat=34.05610&mlon=-117.18250" in shared["url"]
        page.locator("#equipment-name").fill("Narcan")
        page.locator("#equipment-search button[type=submit]").click()
        expect(page.locator("#finder-heading")).to_have_text("Find naloxone")
        assert "Showing" in page.locator("#equipment-status").inner_text()
        print("PASS Field check typed and linked coordinates, late GPS isolation, private-note sharing, and Find aliases")


def remaining_pages(browser, base):
    with new_context(browser, viewport={"width": 1280, "height": 820}, service_workers="block") as context, tracked_page(context) as page:
        page.route("**/*", lambda route: route.continue_() if route.request.url.startswith(base) else route.abort())
        page.goto(base + "help.html#aed")
        expect(page.locator("#library-card ol")).to_be_visible()
        page.goto(base + "devices.html")
        page.locator("#device-name").fill("Narcan")
        page.locator("#device-matches").get_by_role("link").first.click()
        expect(page.locator("#selected-device")).to_contain_text("Naloxone")
        expect(page.locator("#selected-viewer canvas")).to_be_visible()
        page.locator("#selected-viewer canvas").press("ArrowRight")
        expect(page.locator("#selected-links").get_by_role("link", name="How to use it (practice)")).to_be_visible()

        page.goto(base + "improve.html")
        expect(page.locator(".band-table")).to_be_visible()
        assert page.locator(".band-table tbody tr").count() == 3
        for label in ["What to check", "What to open"]:
            button = page.locator("#layer").get_by_role("button", name=label, exact=False)
            button.click()
            expect(button).to_have_attribute("aria-pressed", "true")
        page.locator("#area").select_option("us-ca")
        expect(page.locator("#out")).to_contain_text("OpenStreetMap snapshot")
        for label in ["Missing hours", "Reported schedules"]:
            button = page.locator("#layer").get_by_role("button", name=label)
            button.click()
            expect(button).to_have_attribute("aria-pressed", "true")

        page.goto(base + "results.html")
        panel = page.locator("#dash-panel")
        for tab in ["Performance", "Calibration", "Simulation", "Field check"]:
            page.get_by_role("tab", name=tab).click()
            expect(panel).not_to_be_empty()
        page.get_by_role("tab", name="Field check").press("ArrowRight")
        expect(page.get_by_role("tab", name="Performance")).to_have_attribute("aria-selected", "true")
        expect(page.locator("#dc-coverage-table tbody tr").first).to_be_visible()

        page.goto(base + "about.html")
        expect(page.locator("#s-lab")).not_to_have_text("–")
        page.goto(base + "how.html")
        expect(page.locator("#cap")).not_to_be_empty()
        page.goto(base + "kit.html")
        page.locator("#states").get_by_role("button", name="Unknown").click()
        expect(page.locator("#fliptitle")).to_have_text("Unknown")
        assert page.locator("#ring a").count() > 0
        print("PASS legacy Help redirect, Devices search and rotation, Improve layers, Results tabs, About, How, and Kit")


def competition_demo(browser, base):
    with new_context(browser, viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True) as context, tracked_page(context) as page:
        page.goto(base + "about.html")
        expect(page.get_by_role("navigation", name="Main").get_by_role("link")).to_have_count(4)
        page.get_by_role("link", name="Start AED demo").click()
        expect(page.get_by_role("heading", name="Fictional AED scenario")).to_be_visible()
        expect(page.get_by_role("button", name="AED example")).to_have_attribute("aria-pressed", "true")
        expect(page.locator('a[href^="tel:"]')).to_have_count(0)
        page.get_by_role("link", name="Compare AED routes").click()
        expect(page.get_by_role("heading", name="AED route replay")).to_be_visible()
        page.get_by_role("slider", name="Simulated time").press("End")
        expect(page.locator("#replay-summary")).to_contain_text("Lifegrid returned first")
        page.locator("#scenario").select_option("event")
        page.get_by_role("slider", name="Simulated time").press("End")
        expect(page.locator("#replay-summary")).to_contain_text("Closest listing returned first")

        page.wait_for_function("Boolean(navigator.serviceWorker.controller)")
        context.set_offline(True)
        page.reload()
        expect(page.get_by_role("heading", name="AED route replay")).to_be_visible()
        page.get_by_role("link", name="AED practice").click()
        expect(page.get_by_role("heading", name="Fictional AED scenario")).to_be_visible()
        page.get_by_role("button", name="Exit practice").click()
        assert not urlsplit(page.url).query
        page.reload()
        expect(page.get_by_role("heading", name="Describe what’s happening")).to_be_visible()
        print("PASS phone-sized demo, two replay outcomes, cached playback, and practice exit")


def speech_and_notes(browser, base):
    with new_context(browser, service_workers="block") as context, tracked_page(context) as page:
        page.add_init_script("""
            class LocalRecognition {
              static async available(opts) { window.voiceOptions = opts; return "available"; }
              start() {
                window.recognitionLocal = this.processLocally;
                const result = [{ transcript: "My knee hurts", confidence: 0.95 }];
                result.isFinal = true;
                this.onresult({ resultIndex: 0, results: [result] });
              }
            }
            LocalRecognition.prototype.processLocally = false;
            window.SpeechRecognition = LocalRecognition;
        """)
        page.goto(base)
        page.locator("#speak-note").click()
        expect(page.locator("#observations")).to_have_value("My knee hurts")
        assert page.evaluate("window.voiceOptions.processLocally && window.recognitionLocal")
        page.locator("#landmark").fill("Synthetic landmark")
        expect(page.locator("#note-preview")).to_contain_text("Synthetic landmark")
        page.locator("#clear-note").click()
        expect(page.locator("#observations")).to_have_value("")
        expect(page.locator("#landmark")).to_have_value("")
        expect(page.locator("#note-preview")).to_be_hidden()
        print("PASS on-device dictation contract, dispatcher note preview and clearing")


def visual_interactions(browser, base):
    with new_context(browser, viewport={"width": 1100, "height": 750}, service_workers="block") as context, tracked_page(context) as page:
        page.route("**/*", lambda route: route.continue_() if route.request.url.startswith(base) else route.abort())
        page.goto(base + "find.html?item=aed&area=us-ca")
        basemap = page.get_by_role("combobox", name="Map detail", exact=False)
        expect(basemap).to_have_value("local")
        expect(page.locator(".stop").first).to_be_visible()
        counts = page.locator(".stop").evaluate_all("pins => [pins.length, pins.filter(p => getComputedStyle(p).visibility === 'hidden').length]")
        assert counts[0] > 1 and counts[1] > 0, counts
        tilt = page.locator("#map-tilt")
        flat = page.locator("#map-flat")
        flat.click()
        expect(flat).to_have_attribute("aria-pressed", "true")
        basemap.select_option("street")
        with page.expect_request("https://tiles.openfreemap.org/planet"):
            tilt.click()
        expect(tilt).to_have_attribute("aria-pressed", "true")
        basemap.select_option("local")

        page.goto(base + "how.html")
        expect(page.locator("#flystage canvas")).to_be_attached()
        expect(page.locator("#genie canvas")).to_be_attached()
        page.goto(base + "kit.html")
        expect(page.locator("#pile canvas")).to_be_attached()
        expect(page.locator("#flip canvas")).to_be_attached()
        page.goto(base + "about.html")
        expect(page.locator("#dust canvas")).to_have_count(0)
        expect(page.get_by_role("link", name="Start AED demo")).to_be_visible()
        print("PASS overlapping pins, opt-in building requests, WebGL illustrations on How and Kit, and text-first About")


class UpgradeHandler(SimpleHTTPRequestHandler):
    old = True

    def log_message(self, *_):
        pass

    def do_GET(self):
        if self.old and urlsplit(self.path).path == "/sw.js":
            body = b"""
                self.addEventListener('install', event => event.waitUntil(caches.open('fr-v13')));
                self.addEventListener('activate', event => event.waitUntil(clients.claim()));
            """
            self.send_response(200)
            self.send_header("Content-Type", "application/javascript")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        super().do_GET()


@contextmanager
def upgrade_server():
    UpgradeHandler.old = True
    handler = partial(UpgradeHandler, directory=str(SITE))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f"http://127.0.0.1:{server.server_port}/"
        finally:
            server.shutdown()
            thread.join()


def wait_for_value(page, script, argument=None):
    end = monotonic() + 15
    while monotonic() < end:
        if page.evaluate(script, argument):
            return
        page.wait_for_timeout(100)
    raise AssertionError(f"Timed out waiting for {script}")


def worker_upgrade(browser):
    with upgrade_server() as base, new_context(browser) as context:
        page = context.new_page()
        page.goto(base)
        page.wait_for_function("Boolean(navigator.serviceWorker.controller)")
        assert "fr-v13" in page.evaluate("caches.keys()")
        page.evaluate("caches.open('unrelated-cache')")
        UpgradeHandler.old = False
        page.evaluate("navigator.serviceWorker.ready.then(registration => registration.update())")
        wait_for_value(page, "navigator.serviceWorker.getRegistration().then(r => Boolean(r.waiting))")
        page.goto("about:blank")
        page.close()
        page = context.new_page()
        page.goto(base)
        expected = re.search(r'const CACHE = "([^"]+)"', (SITE / "sw.js").read_text()).group(1)
        wait_for_value(page, """async version => {
            const worker = navigator.serviceWorker.controller;
            const keys = await caches.keys();
            return worker?.state === 'activated' && keys.includes(version) &&
              !keys.includes('fr-v13') && keys.includes('unrelated-cache');
        }""", expected)
        assert "unrelated-cache" in page.evaluate("caches.keys()")
        print("PASS service-worker upgrade, project-cache retirement and unrelated-cache preservation")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", default="http://127.0.0.1:3000/")
    parser.add_argument("--chromium", default="/usr/bin/chromium")
    args = parser.parse_args()
    with sync_playwright() as playwright:
        with playwright.chromium.launch(executable_path=args.chromium, args=["--no-sandbox", "--disable-webgl"]) as browser:
            aed_and_offline(browser, args.base)
            naloxone_and_empty(browser, args.base)
            failure_and_privacy(browser, args.base)
            call_and_source_recovery(browser, args.base)
            worker_upgrade(browser)
            directory_and_field_regressions(browser, args.base)
            remaining_pages(browser, args.base)
            competition_demo(browser, args.base)
            speech_and_notes(browser, args.base)
        with playwright.chromium.launch(executable_path=args.chromium, args=[
            "--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
        ]) as browser:
            maps_and_field(browser, args.base)
            visual_interactions(browser, args.base)


if __name__ == "__main__":
    main()
