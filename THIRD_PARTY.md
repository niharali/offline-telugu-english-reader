# Third-party sources and notices

The source checkout includes the reader, a synthetic test notice, and upstream notices. The one-time installer obtains external engines and models and verifies their exact bytes before use. Source URLs and SHA-256 values are in [dependencies.lock.json](dependencies.lock.json).

| Component | Source | Notices in this repository |
| --- | --- | --- |
| Tesseract.js 7.0.0 | [Browser wrapper and worker](https://github.com/naptha/tesseract.js) | licenses/Tesseract_js_LICENSE.txt and the two minified bundle notices |
| tesseract.js-core 7.0.0 | [WebAssembly engine](https://github.com/naptha/tesseract.js-core) | licenses/Tesseract_core_LICENSE.txt |
| tessdata_fast English and Telugu | [Pinned upstream revision](https://github.com/tesseract-ocr/tessdata_fast/tree/87416418657359cb625c412a48b6e1d6d41c29bd) | licenses/tessdata_fast_LICENSE.txt and licenses/English_model.txt |
| Echogarden eSpeak NG Emscripten 0.3.5 | [Distribution revision](https://github.com/echogarden-project/espeak-ng-emscripten/tree/ea36b43595facf07f1c5dc487b9f0de3340c1b5e) and [source fork](https://github.com/echogarden-project/espeak-ng/tree/fork) | licenses/eSpeak_GPL3.txt, licenses/eSpeak_package.json and licenses/eSpeak_build.md |

The npm release identifies GPL-3.0 and supplies a build recipe pointing to a moving source branch. Its manifest supplies no exact C/C++ commit or Emscripten version. The speech executable and voice data are fetched from the publisher at setup time. Anyone preparing a separate distribution of prebuilt dependencies should confirm the corresponding source and preserve the relevant upstream notices.

The English and Telugu model files are gzipped locally. The speech worker joins the split voice data in memory. These transformations preserve the underlying model and voice bytes. The third-party notices apply to their respective components. The maintainer has yet to select a license for the original application code.
