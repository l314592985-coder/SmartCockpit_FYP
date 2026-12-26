CREATE DATABASE IF NOT EXISTS smart_cockpit CHARACTER SET utf8mb4;
USE smart_cockpit;
CREATE TABLE IF NOT EXISTS TestSession (
 session_id VARCHAR(36) PRIMARY KEY, participant_id VARCHAR(36) NOT NULL,
 started_at DATETIME(3) NOT NULL, ended_at DATETIME(3), driving_mode VARCHAR(16) NOT NULL,
 dwell_ms SMALLINT NOT NULL, lighting VARCHAR(16) NOT NULL, simulation_source VARCHAR(16) NOT NULL
);
CREATE TABLE IF NOT EXISTS Trial (
 trial_id VARCHAR(36) PRIMARY KEY, session_id VARCHAR(36) NOT NULL,
 trial_type VARCHAR(16) NOT NULL, expected_value VARCHAR(40), result VARCHAR(16),
 started_at DATETIME(3), ended_at DATETIME(3),
 FOREIGN KEY (session_id) REFERENCES TestSession(session_id)
);
CREATE TABLE IF NOT EXISTS InteractionEvent (
 event_id VARCHAR(36) PRIMARY KEY, session_id VARCHAR(36) NOT NULL, trial_id VARCHAR(36),
 timestamp DATETIME(3) NOT NULL, module VARCHAR(16) NOT NULL, event_type VARCHAR(24) NOT NULL,
 event_value VARCHAR(40), driving_mode VARCHAR(16) NOT NULL, result VARCHAR(16) NOT NULL,
 capture_at DATETIME(3), recognition_at DATETIME(3), feedback_at DATETIME(3),
 response_latency_ms INT, end_to_end_latency_ms INT,
 FOREIGN KEY (session_id) REFERENCES TestSession(session_id),
 FOREIGN KEY (trial_id) REFERENCES Trial(trial_id),
 INDEX idx_session_time (session_id,timestamp)
);
