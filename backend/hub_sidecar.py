"""PyInstaller entrypoint for the architecture-specific Hub sidecar.

Freezes the same dual-listener hub (loopback always; opted-in LAN TLS
listener when AURIS_LAN_ADDR is set by the Tauri shell). Ollama stays a
separate, user-installed loopback service — never bundled, never
downloaded. The frozen binary keeps `app/migrations/*.sql` as data
files (see scripts/build-sidecar.mjs) and discovers the local GGUF
portably (AURIS_MODEL_DIR -> beside exe -> Resources/models -> user
data dir); see app/model.py.
"""

import os
import sys

# PyInstaller onefile/--onedir executables report sys.executable inside
# the bundle; the Store lives in the per-user Hub data dir regardless.
if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from hub import serve

    os.umask(0o077)
    try:
        serve()
    except RuntimeError as exc:
        if str(exc) == "Hub schema newer than application":
            sys.exit(78)
        raise
