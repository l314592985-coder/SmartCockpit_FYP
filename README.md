# SmartCockpit_FYP | D5 Initial Development
LIU ZHAOHE · A207395

This is an academic simulated cockpit. No real vehicle is controlled. The target is about 25–30% of final development effort, pending local validation.

## MacBook Air M4: first installation

1. Extract this complete archive to Desktop. Use the enclosed SmartCockpit_FYP folder. If you still have an installed earlier copy containing your database, keep it and use the UI update package instead. All installed application runtimes, dependencies, models and database files will stay inside this project.
2. Open Terminal in the project folder, or open the folder in VS Code and use its integrated Terminal.
3. Run:
   ```bash
   cd ~/Desktop/SmartCockpit_FYP
   bash SETUP.command
   ```
   Initial setup downloads Python 3.11 through uv, local Node 22, npm dependencies, Python packages, and the official MySQL distribution. The two MediaPipe model bundles and initial compiled frontend are already included. Setup checks model hashes, compiles the front end, runs tests, initializes MySQL and verifies three database tables.
4. After it reports Setup complete:
   ```bash
   bash START.command
   ```
   This starts the local database and FastAPI, then opens the browser.
5. In the cockpit open **Settings**, click **Connect backend**, then **Start camera**. Grant macOS camera permission for your Terminal/VS Code if prompted. Stop camera when finished. To stop the entire project, press Control+C in the Terminal running START.command.

Do not run setup as administrator or with sudo. No new accounts, Homebrew or global MySQL installation are required. Reserve several GB of free disk space for downloads and runtimes. Internet access is needed for setup only. If macOS requests camera permission, you must grant it yourself. If setup fails, retain the terminal output and data/logs; rerun the same setup script after the issue is resolved. Do not delete the database or credentials.

## Local access addresses (after START.command)
- Cockpit: http://127.0.0.1:8000/
- API documentation: http://127.0.0.1:8000/docs
- Health: http://127.0.0.1:8000/api/health
- MySQL: 127.0.0.1:3307, database smart_cockpit. A random project-only password is generated during setup and stored in runtime/database.env with restricted permissions. Do not share this file.

No public website or external service is needed for webcam recognition or logs. These local URLs only respond while the project is running on your computer.

## What can be tested
- Full-width simulated navigation with a vehicle in the left lane. Open a secondary menu to display a 2:1 navigation and function split.
- Manual and Autonomous mode switching; gaze selection stays disabled until the future verified five-point calibration.
- Music play/pause, track metadata, local user audio import, 1% volume step, and independent driver/passenger temperature and fan controls.
- Face and iris ratio preview and dynamic hand recognition once camera access is granted.
- Gesture command transport over WebSocket, feedback and logging to local MySQL when configured.

The default demo playlist simulates playback without audio. The Music import button supports local audio files supplied by you. Camera frames are processed in memory and not saved or uploaded. The default JSONL adapter remains useful for developer tests but START.command explicitly requires MySQL; it does not silently fall back to JSONL.

## Project contents
- SETUP.command, START.command: local first-time installation and run workflow.
- frontend: React, Three.js, Vite, dependency lock and compiled production build.
- backend: Python API, camera, recognition, storage and automated tests.
- database: schema for TestSession, Trial, InteractionEvent.
- models: verified official Google MediaPipe Face and Hand Landmarker task bundles.
- scripts: project-local runtime, MySQL initialization and model/schema checks.
- docs: scope, test results, setup verification notes.
- runtime (created during setup): downloaded runtimes, archive cache, virtual Python runtime, SQL data and restricted credentials.
- data: local operational logs; no fabricated research events.

## Validation boundaries
The frontend build, route serving, model loading and synthetic API/rule tests were verified in the development environment. A live Mac camera session, physical gesture recognition quality, MySQL initialization and browser WebGL rendering must still be checked on your Mac. Official model files are downloaded from the MediaPipe model storage and are used in accordance with their model terms. See docs/SETUP_VERIFICATION.md for the exact checks and sources.
