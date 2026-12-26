# D5 scope and evidence

Basis: D3(2).pdf functional requirements and D4(7).pdf §§4.2–4.5. The goal is a lightweight initial development prototype. This mapping is for developer planning, not a claim of completed D5 requirements.

| D3 | Current source | Validation still needed |
| --- | --- | --- |
| FR-01 | React cockpit, basic Three.js road, simulated controls | Build completed; inspect actual browser rendering |
| FR-02 | Manual/autonomous backend mode and UI controls | Verify real browser connection |
| FR-03 | Server keeps gaze selection disabled in both modes until valid calibration is available | Full gaze selection after calibration is deferred |
| FR-04 | Single-camera capture and both landmark detectors | Models bundled and loaded; actual webcam pending |
| FR-05 | Calibration interface message, no validated calibration | Deferred |
| FR-06 | Uncalibrated iris ratio/direction preview | Webcam and full four-target mapping deferred |
| FR-07, FR-08 | Dwell setting preserved in session schema | Full dwell algorithm deferred |
| FR-09, FR-10 | D4 rule classifier and media command mapping | Live camera trials and frontend playback-state validation |
| FR-11 | UI feedback and WebSocket acknowledgement | Real browser feedback check |
| FR-12 | Event schema, JSONL persistence, MySQL adapter, estimated clock-aligned timing | Live end-to-end trials and MySQL configuration |
| FR-13 | D4 frame metadata and event fields preserved | Shared seven-field export and joint integration deferred |
| FR-14, FR-15 | Not included in current implementation | Deferred |

## Meaningful evidence to capture after local setup

1. Cockpit UI with road scene, media, vehicle, navigation and climate row.
2. Manual and Autonomous mode state.
3. Local camera status, face/hand detection and numerical gaze ratio preview.
4. Gesture action feedback with media volume or track value before/after.
5. A real WebSocket command in browser network tools.
6. Actual InteractionEvent data, clearly stating local JSONL or MySQL.
7. Actual pilot functional test table. Do not claim the D3 performance targets were met without formal experiments.

## Known limitations

- The frontend build and static serving succeeded. Actual browser rendering still needs validation.
- Official camera task models are included. Python vision packages are installed by SETUP.command on the Mac.
- Gaze is uncalibrated and non-actuating, intentionally respecting mode safeguards.
- Capture loop is single-stream and processes frames sequentially. D4 latest-frame buffering is future work.
- D4 gesture thresholds are initial pilot values. Gesture state machine, cooldown, and handling rest/gaps need live tuning.
- Backend is localhost-only and intended for one active demo session, not a production multi-client service. Trial endpoints, full reconnect recovery and shared export are deferred.
- A browser acknowledgement estimates visible feedback timing using animation frames and a round-trip clock alignment. This is not a validated performance measurement. Invalid clock samples do not receive numeric latency.
- Local JSONL is a development adapter, not the final MySQL database. The MySQL adapter and schema are untested against a real server here. Setup includes local initialization and a read-only schema check.
- No real vehicle actuation, actual music playback, backup video, researcher test manager or formal SUS evaluation is included.
