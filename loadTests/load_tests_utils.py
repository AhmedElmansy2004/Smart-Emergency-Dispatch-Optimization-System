import random
import time
import requests
from config import *

def log_in(name):
    res = requests.post(
        f"{BASE_URL}/api/auth/login",
        json={
            "email": f"{name}@example.com",
            "password": f"{name}2005",
        },
        timeout=10,
    )
    res.raise_for_status()
    return res.json()


def citizen_sign_up(name):
    res = requests.post(
        f"{BASE_URL}/api/auth/signup",
        json={
            "name": name,
            "email": f"{name}@example.com",
            "password": f"{name}2005",
            "role": "CITIZEN",
        },
        timeout=10,
    )
    if res.status_code == 409:  # swap if your backend returns another duplicate status (e.g., 400)
        return log_in(name)
    res.raise_for_status()
    return res.json()


def report_incident(token, lat, lng, severity, incident_num):
    start = time.perf_counter()
    try:
        res = requests.post(
            f"{BASE_URL}/api/incidents",
            headers={"Authorization": f"Bearer {token}"},
            json={
                "latitude": lat,
                "longitude": lng,
                "severity": severity,
                "description": f"incident #{incident_num}",
            },
            timeout=10,
        )
        elapsed_ms = (time.perf_counter() - start) * 1000
        success = 200 <= res.status_code < 300
        if not success:
            print(f"incident #{incident_num} failed: {res.status_code} {res.text}")
        return elapsed_ms, success
    except requests.RequestException as e:
        elapsed_ms = (time.perf_counter() - start) * 1000
        print(f"incident #{incident_num} error: {e}")
        return elapsed_ms, False