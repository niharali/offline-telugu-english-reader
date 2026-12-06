"""Run the reader's offline acceptance test. Requires Playwright and Chromium."""
import argparse
from array import array
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
import json
from pathlib import Path
import re
import threading
import wave

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def read_audio(page):
    expect(page.locator("#voiceStatus")).to_contain_text("Speech ready", timeout=60000)
    with page.expect_download() as pending:
        page.evaluate("""() => {
          const a = document.createElement('a');
          a.href = document.querySelector('#audio').src;
          a.download = 'speech.wav';
          a.click();
        }""")
    return Path(pending.value.path()).read_bytes()


def run(browser_path, save):
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_port}/index.html"
    try:
        with sync_playwright() as runtime:
            browser = runtime.chromium.launch(executable_path=browser_path, args=["--no-sandbox", "--disable-dev-shm-usage"])
            context = browser.new_context(viewport={"width": 1340, "height": 900})
            page = context.new_page()
            page.goto(url)
            expect(page.locator("#offline")).to_contain_text("Offline files ready", timeout=60000)
            page.reload()
            assert page.evaluate("Boolean(navigator.serviceWorker.controller)")
            context.set_offline(True)
            page.reload(wait_until="domcontentloaded")
            expect(page.locator("#offline")).to_contain_text("Offline files ready")
            page.locator("#file").set_input_files(ROOT / "samples" / "notice.png")
            page.click("#recognize")
            expect(page.locator("#status")).to_contain_text("Reading complete", timeout=90000)
            expected = (ROOT / "samples" / "notice.txt").read_text(encoding="utf8").splitlines()
            actual = [t.strip() for t in page.locator("#transcript").input_value().splitlines() if t.strip()]
            assert actual == expected, (actual, expected)
            expect(page.locator("#lineCount")).to_have_text("Line 1 of 5")
            page.click("#next")
            expect(page.locator("#activeLine")).to_have_text("LIBRARY NOTICE")
            page.click("#prev")
            expect(page.locator("#activeLine")).to_have_text(expected[0])
            page.click("#speakAll")
            wav = read_audio(page)
            with wave.open(BytesIO(wav)) as audio:
                rate = audio.getframerate()
                frames = audio.getnframes()
                assert audio.getsampwidth() == 2 and audio.getnchannels() == 1
                amplitude = max(abs(x) for x in array("h", audio.readframes(frames)))
                assert rate == 22050 and frames > rate and amplitude > 100
            if save:
                (ROOT/"evidence"/"sample-speech.wav").write_bytes(wav)
                page.screenshot(path=str(ROOT/"evidence"/"reader-desktop.png"), full_page=True)
            page.click("#next")
            expect(page.locator("#audio")).to_be_hidden()
            assert page.locator("#audio").get_attribute("src") is None
            page.click("#clear")
            expect(page.locator("#transcript")).to_have_value("")
            page.locator("#transcript").fill("ఒకటి\nTwo")
            expect(page.locator("#clear")).to_be_enabled()
            page.click("#speak")
            page.click("#clear")
            expect(page.locator("#audio")).to_be_hidden()
            expect(page.locator("#transcript")).to_have_value("")
            page.locator("#file").set_input_files({"name":"wrong.svg","mimeType":"image/svg+xml","buffer":b"<svg></svg>"})
            expect(page.locator("#status")).to_contain_text("Unsupported image format")
            expect(page.locator("#recognize")).to_be_disabled()
            evidence = {"browser":browser.version,"page":"generated notice.png","reference_lines":expected,
                        "recognized_nonblank_lines":actual,"exact_nonblank_lines":len(actual),"network":"disabled after initial asset cache; page reloaded",
                        "speech":{"sample_rate_hz":rate,"frames":frames,"duration_seconds":round(frames/rate,3),
                                  "peak_abs_pcm16":amplitude},"navigation_clear_and_format_checks":"passed"}
            if save:
                (ROOT/"evidence"/"acceptance.json").write_text(json.dumps(evidence,ensure_ascii=False,indent=2)+"\n",encoding="utf8")
            print(json.dumps(evidence,ensure_ascii=False,indent=2))
            browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chromium",help="Path to Chromium, or use Playwright's installed browser")
    parser.add_argument("--save-evidence",action="store_true",help="Replace the local evidence files with this run")
    args=parser.parse_args()
    run(args.chromium,args.save_evidence)
