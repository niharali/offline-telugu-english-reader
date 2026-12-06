# Dependencies

| Component | Version or revision | Purpose |
| --- | --- | --- |
| Python | 3.9 or newer | Standard-library dependency installer and local web server |
| Desktop browser | Current Chromium-based browser with WebAssembly, module workers and service workers | OCR, audio, offline cache |
| Tesseract.js | 7.0.0 | Browser API and OCR worker |
| tesseract.js-core | 7.0.0 | LSTM runtime and WebAssembly engine |
| tessdata_fast | 87416418657359cb625c412a48b6e1d6d41c29bd | Telugu and English trained models |
| @echogarden/espeak-ng-emscripten | 0.3.5 | Local speech synthesis and voice data |
| Python Playwright | See requirements-test.txt | Optional automated browser test |

The application and its installer require no pip or npm packages, cloud account, API key or GPU. Run `python3 setup_assets.py` once where the upstream download addresses are accessible. The installer prepares about 30 MiB of runtime assets. Allow additional space for temporary installation files and browser caching.

[dependencies.lock.json](dependencies.lock.json) lists all seven source files, their URLs and SHA-256 values. It also records hashes for the 14 installed assets. Model hashes refer to the decompressed trained data. The eSpeak voice file is divided into seven 4,000,000-byte chunks (the last chunk is shorter) for browser caching.

Use `python3 setup_assets.py --check` to verify an installation without network access. If you already have the seven exact upstream files, put them under the names in the lock file in one folder, and run `python3 setup_assets.py --from-dir PATH_TO_FOLDER`. To move the app to an offline computer for your own use, copy the prepared application folder, including vendor and models. See [third-party notices](THIRD_PARTY.md) before redistributing installed dependencies.
