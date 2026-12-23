DROP TABLE IF EXISTS incident;

DROP TABLE IF EXISTS operator_history;

DROP TABLE IF EXISTS operator;

DROP TABLE IF EXISTS dispatch_config;

DROP TABLE IF EXISTS users;

CREATE TABLE users (
    user_id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password CHAR(60) NOT NULL,
    role ENUM(
        'OPERATOR',
        'ADMIN',
        'CITIZEN'
    ) NOT NULL
);

CREATE TABLE operator (
    operator_id VARCHAR(36) PRIMARY KEY,
    status ENUM(
        'OFF_DUTY',
        'AVAILABLE',
        'BUSY'
    ) NOT NULL,
    curr_location_longitude DECIMAL(9, 6),
    curr_location_latitude DECIMAL(9, 6),
    FOREIGN KEY (operator_id) REFERENCES users (user_id), -- ADDED COMMA HERE
    CONSTRAINT chk_on_duty_has_location CHECK (
        status = 'OFF_DUTY'
        OR (
            curr_location_longitude IS NOT NULL
            AND curr_location_latitude IS NOT NULL
        )
    )
);

CREATE TABLE operator_history (
    operator_id VARCHAR(36),
    start_at DATETIME(3) NOT NULL,
    end_at DATETIME(3) NOT NULL,
    status ENUM('AVAILABLE', 'BUSY') NOT NULL,
    PRIMARY KEY (operator_id, start_at),
    FOREIGN KEY (operator_id) REFERENCES operator (operator_id)
);

CREATE TABLE incident (
    incident_id VARCHAR(36) PRIMARY KEY,
    citizen_id VARCHAR(36) NOT NULL,
    operator_id VARCHAR(36),
    active_operator VARCHAR(36) GENERATED ALWAYS AS (
        IF(
            status IN ('ASSIGNED', 'ARRIVED'),
            operator_id,
            NULL
        )
    ) STORED,
    location_longitude DECIMAL(9, 6) NOT NULL,
    location_latitude DECIMAL(9, 6) NOT NULL,
    severity TINYINT NOT NULL CHECK (severity BETWEEN 1 AND 5),
    description VARCHAR(500) NOT NULL,
    status ENUM(
        'PENDING',
        'ASSIGNED',
        'ARRIVED',
        'RESOLVED'
    ) NOT NULL,
    reported_at DATETIME(3) NOT NULL,
    assigned_at DATETIME(3),
    arrived_at DATETIME(3),
    resolved_at DATETIME(3),
    FOREIGN KEY (citizen_id) REFERENCES users (user_id),
    FOREIGN KEY (operator_id) REFERENCES operator (operator_id),
    UNIQUE KEY uq_active_operator (active_operator), -- ADDED UNIQUE INDEX FOR SAFETY NET
    CONSTRAINT chk_incident_state CHECK (
        (
            status = 'PENDING'
            AND operator_id IS NULL
            AND assigned_at IS NULL
        )
        OR (
            status = 'ASSIGNED'
            AND operator_id IS NOT NULL
            AND assigned_at IS NOT NULL
            AND arrived_at IS NULL
        )
        OR (
            status = 'ARRIVED'
            AND operator_id IS NOT NULL
            AND arrived_at IS NOT NULL
            AND resolved_at IS NULL
        )
        OR (
            status = 'RESOLVED'
            AND operator_id IS NOT NULL
            AND resolved_at IS NOT NULL
        )
    )
);

-- CONFIG TABLES

CREATE TABLE dispatch_config (
    config_key VARCHAR(50) PRIMARY KEY,
    config_value DECIMAL(12, 4) NOT NULL
);

INSERT INTO dispatch_config VALUES ('AGING_RATE_PER_MIN', 0.5000);

-- admin accounts
INSERT INTO users (user_id, name, email, password, role) VALUES
('u-admin-1', 'Sara Admin', 'sara.admin@crovia.test', '$2a$10$0/mb9d2wnAvZpkWoHgqW3.gjI./aW6yuTVJT6i/DNKV4QNE59COGq', 'ADMIN'),
('u-admin-2', 'Mazen Admin', 'mazen.admin@crovia.test', '$2a$10$0/mb9d2wnAvZpkWoHgqW3.gjI./aW6yuTVJT6i/DNKV4QNE59COGq', 'ADMIN');

CREATE INDEX idx_operator_status ON operator (status);

CREATE INDEX idx_incident_status ON incident (status, reported_at);

CREATE INDEX idx_history_open ON operator_history (operator_id, end_at);