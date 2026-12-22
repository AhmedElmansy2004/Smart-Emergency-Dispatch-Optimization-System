BASE_URL = "http://localhost:8080"

NUM_OF_CITIZENS = 50

# ~2x2 km box in Alexandria (0.020 deg lat ~ 2.2 km, 0.021 deg lng ~ 2.0 km)
LAT_MIN = 31.23221
LAT_MAX = 31.25221
LNG_MIN = 29.97225
LNG_MAX = 29.99325

OPERATOR_SPEED = 120  # (km/h)

UPDATE_INTERVAL_MIN = 2  # (sec)
UPDATE_INTERVAL_MAX = 3  # (sec)

ON_SCENE_MIN = 0  # (sec)
ON_SCENE_MAX = 2  # (sec)

SMOKE = {
    "simulated_operators": 10,
    "incidents": 10,
    "time_window": 5,  # (sec)
}

BASELINE = {
    "simulated_operators": 100,
    "incidents": 1000,
    "time_window": 5 * 60,  # (sec)
}

STRESS = {
    "simulated_operators": 500,
    "incidents": 5000,
    "time_window": 5 * 60,  # (sec)
}

SPIKE = {
    "simulated_operators": 1000,
    "incidents": 1000,
    "time_window": 30,  # (sec)
}
