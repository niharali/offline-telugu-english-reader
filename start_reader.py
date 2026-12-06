"""Start the local document reader with a read-only loopback web server."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import webbrowser

from setup_assets import ROOT, missing_or_invalid


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8731)
    parser.add_argument("--no-browser", action="store_true")
    args = parser.parse_args()
    if missing_or_invalid(ROOT):
        parser.exit(1, "Run setup_assets.py with Python to install or repair the runtime dependencies first.\n")
    handler = partial(SimpleHTTPRequestHandler, directory=str(Path(__file__).resolve().parent))
    try:
        server = ThreadingHTTPServer(("127.0.0.1", args.port), handler)
    except OSError as error:
        raise SystemExit(f"Could not open port {args.port}: {error}. Set --port to another port.") from error
    address = f"http://127.0.0.1:{server.server_port}/index.html"
    print(f"Open {address}. Press Ctrl+C to stop.", flush=True)
    if not args.no_browser:
        webbrowser.open(address)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
