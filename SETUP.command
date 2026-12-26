#!/bin/bash
set -Eeuo pipefail
source "$(cd "$(dirname "$0")" && pwd)/scripts/local-env.sh"
source "$ROOT/scripts/mysql-local.sh"
check_platform
trap 'stop_mysql' EXIT
trap 'echo "Setup stopped at line $LINENO. See Terminal output and data/logs. You can rerun SETUP.command without deleting your database." >&2' ERR
cd "$ROOT"
echo "Smart Cockpit local installation (Apple Silicon macOS)"
echo "Project: $ROOT"
echo "All runtimes and database files will be stored here. Internet access is needed for first installation."
if [[ ! -x "$RUNTIME/uv/uv" ]]; then
 download "https://astral.sh/uv/install.sh" "$DOWNLOADS/uv-install.sh"
 /bin/sh "$DOWNLOADS/uv-install.sh"
fi
"$RUNTIME/uv/uv" python install 3.11 --no-bin
if [[ ! -x "$ROOT/backend/.venv/bin/python" ]]; then
 "$RUNTIME/uv/uv" venv --python 3.11 --managed-python "$ROOT/backend/.venv"
fi
"$RUNTIME/uv/uv" pip install --python "$ROOT/backend/.venv/bin/python" -r "$ROOT/backend/requirements.txt" -r "$ROOT/backend/requirements-core.txt"
"$ROOT/backend/.venv/bin/python" -c 'import cv2, mediapipe, mysql.connector, fastapi; print("Python vision and backend imports verified.")'
node_version=v22.24.0
node_package="node-${node_version}-darwin-arm64.tar.gz"
if [[ ! -x "$RUNTIME/node/bin/node" ]]; then
 download "https://nodejs.org/dist/$node_version/$node_package" "$DOWNLOADS/$node_package"
 download "https://nodejs.org/dist/$node_version/SHASUMS256.txt" "$DOWNLOADS/node-SHASUMS256.txt"
 (cd "$DOWNLOADS"; grep "  $node_package\$" node-SHASUMS256.txt | shasum -a 256 -c -)
 mkdir -p "$RUNTIME/node"
 tar -xzf "$DOWNLOADS/$node_package" --strip-components=1 -C "$RUNTIME/node"
fi
node --version
(cd "$ROOT/frontend"; if [[ -f package-lock.json ]];then npm ci --no-audit --no-fund;else npm install --no-audit --no-fund;fi; npm run build)
download "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task" "$ROOT/models/face_landmarker.task"
download "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task" "$ROOT/models/hand_landmarker.task"
(cd "$ROOT/models"; shasum -a 256 -c SHA256SUMS.txt)
"$ROOT/backend/.venv/bin/python" "$ROOT/scripts/verify_models.py"
(cd "$ROOT/backend"; "$ROOT/backend/.venv/bin/python" -m unittest discover -s tests -v) 2>&1 | tee "$LOGS/setup-tests.txt"
setup_mysql
date > "$RUNTIME/setup-complete"
echo "Setup complete. Run START.command next."
