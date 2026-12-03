from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_health():
    res = client.get("/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert data["mode"] in ("live-gemini", "demo-fallback")


def test_score_and_categorize_lead():
    lead = {
        "name": "Marcus Vance",
        "email": "mvance@kestrel.io",
        "phone": "+1-415-555-0199",
        "company": "Kestrel Aerospace",
        "source": "Inbound API",
        "industry": "Aerospace",
        "notes": "Security review passed; 18 LEO satellites telemetry routing.",
        "dealValue": 420000,
        "status": "QUALIFIED",
    }
    score_res = client.post("/ai/score-lead", json=lead)
    assert score_res.status_code == 200
    score_data = score_res.json()
    assert 0 <= score_data["score"] <= 100
    assert score_data["priority"] in ("HIGH", "MEDIUM", "LOW")

    cat_res = client.post("/ai/categorize-lead", json=lead)
    assert cat_res.status_code == 200
    assert cat_res.json()["category"]


def test_duplicate_detection():
    res = client.post(
        "/ai/detect-duplicates",
        json={
            "candidates": [
                {"rowIndex": 0, "name": "Marcus", "email": "mvance@kestrel.io", "company": "Kestrel"},
                {"rowIndex": 1, "name": "New Person", "email": "new@acme.io", "company": "Acme Corp"},
            ],
            "existing": [
                {"id": "1", "code": "LD-1042", "name": "Marcus Vance", "email": "mvance@kestrel.io", "company": "Kestrel Aerospace"}
            ],
        },
    )
    assert res.status_code == 200
    matches = res.json()["matches"]
    assert len(matches) == 1
    assert matches[0]["rowIndex"] == 0
    assert matches[0]["matchedLeadCode"] == "LD-1042"


def test_followup_generation_and_recommendation():
    lead = {
        "name": "Sora Takahashi",
        "email": "sora@vanguard.ai",
        "company": "Vanguard Robotics",
        "status": "QUALIFIED",
        "dealValue": 285000,
    }
    gen = client.post("/ai/generate-followup", json={"lead": lead, "taskTitle": "Confirm API burst", "channel": "Email", "history": []})
    assert gen.status_code == 200
    assert "Vanguard Robotics" in gen.json()["messageDraft"]

    rec = client.post("/ai/recommend-followup", json=lead)
    assert rec.status_code == 200
    assert rec.json()["recommendedDaysFromNow"] >= 1


def test_query_classify_and_response():
    q = {
        "customerName": "Sora Takahashi",
        "subject": "Urgent payment invoice & 429 webhook error",
        "message": "Our billing card failed and webhook burst hit 429 asap!",
    }
    cl = client.post("/ai/classify-query", json=q)
    assert cl.status_code == 200
    cl_data = cl.json()
    assert cl_data["category"] in ("PAYMENT", "TECHNICAL", "REFUND", "ORDER", "DELIVERY", "PRODUCT", "ACCOUNT", "GENERAL")
    assert cl_data["priority"] == "HIGH"

    resp = client.post("/ai/generate-response", json={**q, "category": cl_data["category"], "priority": cl_data["priority"]})
    assert resp.status_code == 200
    assert len(resp.json()["responseDraft"]) > 20


def test_report_summary_and_insights():
    metrics = {
        "period": "weekly",
        "metrics": {
            "totalLeads": 8,
            "qualifiedLeads": 2,
            "convertedLeads": 2,
            "conversionRate": 25.0,
            "overdueFollowUps": 1,
            "completedFollowUps": 1,
            "totalQueries": 4,
            "resolvedQueries": 1,
            "highPriorityQueries": 2,
            "pendingApprovals": 3,
        },
    }
    rep = client.post("/ai/summarize-report", json=metrics)
    assert rep.status_code == 200
    assert "8" in rep.json()["executiveSummary"]

    ins = client.post("/ai/generate-insights", json=metrics)
    assert ins.status_code == 200
    assert len(ins.json()["recommendations"]) >= 1
