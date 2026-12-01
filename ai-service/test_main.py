from fastapi.testclient import TestClient
from main import app

c = TestClient(app)

def test_at_risk_rules():
    r = c.post("/analytics", json={"total_lessons": 4, "learners": [
        {"email": "a@x.com", "completed": 4, "best_score": 90, "days_enrolled": 2},
        {"email": "b@x.com", "completed": 1, "best_score": None, "days_enrolled": 9}]})
    assert r.status_code == 200 and r.json()["at_risk"] == ["b@x.com"]

def test_invalid_input():
    assert c.post("/analytics", json={"total_lessons": -1, "learners": []}).status_code == 422

def test_empty_course():
    assert c.post("/analytics", json={"total_lessons": 0, "learners": []}).json()["avg_completion_pct"] == 0
