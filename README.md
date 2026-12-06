# Offline Telugu–English Document Reader

Open a photo of a printed Telugu–English notice, review the recognized text, and listen to one line or the whole page. The reader runs on your computer. After one-time setup, it can recognize and speak a newly selected page with the internet disconnected.

## Run the reader

Download this repository using **Code → Download ZIP** and extract it, or clone it with Git. Open a terminal in the extracted folder and run these commands on Windows:

```powershell
py -3 setup_assets.py
py -3 start_reader.py
```

On Linux or macOS:

```sh
python3 setup_assets.py
python3 start_reader.py
```

Use Python 3.9 or newer and a current Chromium-based desktop browser. The first command downloads and verifies the language models, OCR engine and speech engine once. The second starts the reader at <http://127.0.0.1:8731/index.html>. On Windows, you can also double-click **Start_Reader.cmd** after setup.

## Try it

1. Select **Use sample notice**, then **Read image**. The sample has five lines in Telugu and English.
2. Check or edit the result in **Review or correct the text**. **Words to check** flags some low-confidence readings, but an unflagged word can still be wrong.
3. Select **Read all**, or navigate with **Previous** and **Next** and select **Read this line aloud**. The two scripts use their respective voices.
4. Wait for **Offline files ready on this device**. Disconnect the internet and select a different local photo to try it yourself. **Clear page** clears the current image, text and audio from the reader.

For setup, implementation details, troubleshooting and test commands, see [STEPS.md](STEPS.md). For dependencies and exact versions, see [DEPENDENCIES.md](DEPENDENCIES.md) and [the lock file](dependencies.lock.json).

## Privacy and limits

The local launcher binds to loopback. Document images, transcripts and audio are processed in the browser. Only static application files and models are cached for offline use. The reader accepts upright PNG, JPEG, WebP and BMP images up to 24 MiB and 48 megapixels. Speech requests accept up to 6,000 characters. Export a PDF page as an image before opening it. Voice selection follows the script of the original text. Translation is outside the current feature set.

Recognition errors are possible, especially in handwriting, tables, small print or blurred photos. Check dates, amounts and instructions against the original. The [automated test result](evidence/acceptance.json) records offline recognition and non-silent speech on a synthetic notice. Low-vision usability and Telugu pronunciation still need evaluation with people.

## Code and third-party components

The browser interface is in [index.html](index.html), [reader.css](reader.css) and [reader.js](reader.js). [speech-worker.js](speech-worker.js) generates WAV audio locally. [sw.js](sw.js) caches static assets. The installer retrieves third-party components from their publishers and checks cryptographic hashes. See [THIRD_PARTY.md](THIRD_PARTY.md) for sources and notices. A license for the original application code is pending a maintainer decision.
