# Setup verification record

Development machine: isolated Linux x86_64 environment; target computer: Apple Silicon MacBook Air M4 / macOS Sequoia.

Verified:
- React/Vite/Three.js dependency install and production build succeeded; platform-specific Apple Silicon packages exist in the npm lockfile.
- FastAPI GET / and GET /api/health and the compiled JS asset returned successfully.
- Ten backend tests passed (synthetic trajectories and local API/WS tests, not real webcam accuracy).
- Official MediaPipe task files downloaded and hashed; Face Landmarker and Hand Landmarker both successfully instantiated on the development machine.
- Apple Silicon Python 3.11 wheels were checked through pip target resolution.
- MySQL 8.4.13.1 macOS 15 ARM64 TAR archive and Node v22.24.0 macOS ARM64 archive endpoints returned successful HEAD responses. The installer verifies the vendors' published MD5/SHA256 checksums, respectively, before extraction.
- Bash syntax checks passed.

Not verified:
- The complete macOS setup and launch script cannot be executed on the isolated Linux machine.
- Real MySQL initialization, authentication and writes need local execution. SETUP.command verifies database connection and all three expected tables.
- Browser rendering on the Mac and actual webcam recognition. A cloud Playwright test was attempted; the local Chromium executable was absent and obtaining the browser binary failed. No successful visual browser test is claimed.
- No gaze selection accuracy, hand gesture accuracy, or physical performance experiments were performed.
- The installer is designed for the user's Apple Silicon macOS system and does not create a global system service.

Source URLs (official vendor):
- Python runtime installer: https://docs.astral.sh/uv/reference/installer/
- uv storage: https://docs.astral.sh/uv/reference/storage/
- Node: https://nodejs.org/download/release/latest-v22.x/
- MySQL: https://dev.mysql.com/downloads/mysql/8.4.html
- MySQL macOS TAR archive installation: https://dev.mysql.com/doc/refman/8.4/en/macos-installation.html
- Face model: https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task
- Hand model: https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task
- Model documentation: https://developers.google.com/edge/mediapipe/solutions/vision/face_landmarker and https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker
