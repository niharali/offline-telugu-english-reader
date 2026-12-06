# Set up, run and test

## 1. Obtain the source

Use GitHub's **Code → Download ZIP**, then extract it. Alternatively run:

```sh
git clone https://github.com/niharali/offline-telugu-english-reader.git
cd offline-telugu-english-reader
```

## 2. Prepare and verify the runtime

In the project folder run the following. On Windows, use `py -3` in place of `python3`.

```sh
python3 setup_assets.py
python3 setup_assets.py --check
```

The default first installation requires internet access to retrieve pinned third-party assets. An intact installation can be checked or run offline. If a transfer fails, rerun setup. Existing files are replaced only after a complete staged set passes verification. For an installation from previously downloaded files see [DEPENDENCIES.md](DEPENDENCIES.md).

## 3. Launch and read a notice

Run `python3 start_reader.py` or double-click `Start_Reader.cmd` on Windows. Open <http://127.0.0.1:8731/index.html> in a desktop Chromium-based browser. Select **Use sample notice → Read image → Read all**. To try an edit, change one line in the transcript, navigate to that line and select **Read this line aloud**. For your own notice, choose a local page image instead. Keep the same browser profile and local address to reuse the offline cache. Stop the local server with Ctrl+C.

## 4. Reproduce the automated test

Install test-only dependencies once. These instructions use a Python virtual environment with pip.

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements-test.txt
python -m playwright install chromium
python tests/test_reader.py
```

On Windows PowerShell, activate the environment with `.venv\Scripts\Activate.ps1`. You can also invoke `.venv\Scripts\python.exe` directly. On Linux, Playwright may request system browser libraries. If Chromium is already installed, pass its executable path with `python tests/test_reader.py --chromium /path/to/chromium`. Add `--save-evidence` to regenerate the screenshot, WAV file and test JSON under `evidence/`.

The test waits for the offline cache, disables browser networking, reloads the app, recognizes a local bilingual image and checks each line against the reference. It verifies non-silent WAV samples, line navigation, clearing, text editing and rejection of unsupported images. The evidence covers automated software behavior on a synthetic page.

## 5. Understand or change the implementation

| Stage | Where to work | What happens |
| --- | --- | --- |
| Select and recognize | reader.js | Validate the image, resize it for recognition, call the local OCR worker with both models, display text and low-confidence words |
| Review and navigate | index.html, reader.css, reader.js | Edit the transcript, adjust text size and move between nonblank lines |
| Generate speech | speech-worker.js | Select a voice per script, synthesize audio, return a PCM WAV to the page |
| Start and cache | start_reader.py, sw.js | Serve loopback files and cache the application for offline reading |
| Change a dependency | setup_assets.py, dependencies.lock.json | Pin the source, update hashes and notices, rebuild assets and rerun the acceptance test |

When changing cached application code or assets, bump the cache version in `sw.js` so existing browser profiles receive the change.

## Troubleshooting

- **Port in use.** Start with `python3 start_reader.py --port 8740` and use the printed address.
- **Cache unavailable.** Open the local HTTP address through the launcher. Opening index.html as a file bypasses the service worker. Clearing browser data removes the app cache.
- **Sleep, silence or interrupted playback.** Check the device volume and use the audio player's Play button. Some browsers require a second click before playing generated audio.
- **Unclear or incorrect text.** Try an upright, evenly lit crop. Correct the transcript before reading it aloud. Speech quality and recognition fidelity are separate checks.
