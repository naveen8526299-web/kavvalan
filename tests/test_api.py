"""Integration tests for KAAVAL FastAPI REST API, database, auth, guardian, and threat workflows."""

import io
import os
import tempfile

import qrcode
import pytest
from fastapi.testclient import TestClient

# Use an isolated temporary SQLite DB for tests
_tmp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_tmp_db.close()
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp_db.name}"
os.environ["SEED_DEMO_DATA"] = "true"
os.environ["RATE_LIMIT_REQUESTS"] = "500"

from backend.app.config import get_settings
get_settings.cache_clear()

from backend.main import create_app


@pytest.fixture(scope="module")
def client():
    app = create_app()
    with TestClient(app) as c:
        yield c
    if os.path.exists(_tmp_db.name):
        os.unlink(_tmp_db.name)


def _auth_headers(client: TestClient, email: str, password: str, name: str = "Test User") -> dict:
    reg = client.post("/api/auth/register", json={"full_name": name, "email": email, "password": password})
    if reg.status_code == 201:
        token = reg.json()["access_token"]
    else:
        login = client.post("/api/auth/login", json={"email": email, "password": password})
        assert login.status_code == 200
        token = login.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_health_endpoint(client):
    r = client.get("/api/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["database"] == "connected"
    assert body["blockchain_mode"] == "mock"


def test_message_url_qr_analysis_endpoints(client):
    # Message analysis (critical scam)
    r_msg = client.post("/api/analyze/message", json={
        "message": "Your bank account will be blocked today. Enter your UPI PIN immediately to receive your refund.",
        "is_demo": True,
    })
    assert r_msg.status_code == 200
    data = r_msg.json()
    assert data["risk_level"] == "CRITICAL"
    assert data["risk_score"] >= 75
    assert data["summary_ta"]
    assert data["summary_en"]
    assert len(data["campaign_matches"]) >= 1

    # URL analysis (SSRF safe)
    r_url = client.post("/api/analyze/url", json={"url": "http://sbi-kyc-alert.xyz/update"})
    assert r_url.status_code == 200
    assert r_url.json()["metadata"]["ssrf_safe_mode"] is True
    assert r_url.json()["risk_level"] in ("HIGH", "CRITICAL")

    # QR payload analysis
    r_qr = client.post("/api/analyze/qr", json={"payload": "upi://pay?pa=shop@okaxis&pn=CampusCafe&am=120&cu=INR"})
    assert r_qr.status_code == 200
    assert r_qr.json()["metadata"]["payment_initiated"] is False
    assert r_qr.json()["risk_level"] == "LOW"

    # QR image upload decoding
    buf = io.BytesIO()
    qrcode.make("upi://pay?pa=refund@demo&pn=Desk&am=5000&cu=INR&tn=Claim%20refund%20enter%20PIN").save(buf, format="PNG")
    buf.seek(0)
    r_upload = client.post(
        "/api/analyze/qr/upload",
        files={"file": ("scam_qr.png", buf.read(), "image/png")},
    )
    assert r_upload.status_code == 200
    assert r_upload.json()["risk_level"] in ("HIGH", "CRITICAL")
    assert r_upload.json()["metadata"]["decoded_via"] == "server_image_upload"


def test_auth_scan_history_and_rbac(client):
    user_headers = _auth_headers(client, "anita@example.com", "StrongPass!23", "Anita")

    # Unauthorized history blocked
    assert client.get("/api/scans/history").status_code == 401

    # Authenticated scan saved to history
    r_scan = client.post(
        "/api/analyze/message",
        json={"message": "College meeting tomorrow at 2 PM in Hall A."},
        headers=user_headers,
    )
    assert r_scan.status_code == 200
    scan_id = r_scan.json()["scan_id"]

    hist = client.get("/api/scans/history", headers=user_headers)
    assert hist.status_code == 200
    assert any(s["id"] == scan_id for s in hist.json())

    # Toggle saved
    sv = client.post(f"/api/scans/{scan_id}/save", headers=user_headers)
    assert sv.status_code == 200
    assert sv.json()["is_saved"] is True

    # Normal user forbidden from admin analytics
    assert client.get("/api/admin/analytics", headers=user_headers).status_code == 403

    # Admin login succeeds
    admin_login = client.post("/api/auth/login", json={
        "email": get_settings().DEMO_ADMIN_EMAIL,
        "password": get_settings().DEMO_ADMIN_PASSWORD,
    })
    assert admin_login.status_code == 200
    admin_headers = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}
    analytics = client.get("/api/admin/analytics", headers=admin_headers)
    assert analytics.status_code == 200
    assert analytics.json()["total_scans"] >= 1


def test_guardian_workflow_end_to_end(client):
    parent_headers = _auth_headers(client, "parent@example.com", "ParentPass!12", "Lakshmi")
    child_headers = _auth_headers(client, "guardian@example.com", "ChildPass!12", "Karthik")

    # Invite guardian
    inv = client.post("/api/guardian/invite", json={
        "guardian_email": "guardian@example.com",
        "guardian_name": "Karthik",
        "relationship_label": "Son",
        "notify_on_high": True,
        "notify_on_critical": True,
        "consent_share_preview": True,
    }, headers=parent_headers)
    assert inv.status_code == 201
    invite_id = inv.json()["invitation_id"]

    # Guardian sees pending invite and accepts
    st = client.get("/api/guardian/status", headers=child_headers)
    assert st.status_code == 200
    assert any(i["id"] == invite_id for i in st.json()["received_invitations"])

    resp = client.post(
        f"/api/guardian/invitations/{invite_id}/respond",
        json={"action": "accept"},
        headers=child_headers,
    )
    assert resp.status_code == 200
    assert resp.json()["status"] == "accepted"

    # Parent scans a high-risk message (auto-triggers guardian alert)
    scan_r = client.post("/api/analyze/message", json={
        "message": "Urgent! Share your OTP and UPI PIN now or your bank account will be blocked today."
    }, headers=parent_headers)
    assert scan_r.status_code == 200
    assert scan_r.json()["guardian_alert_sent"] is True
    assert scan_r.json()["guardian_alert_status"] == "in_app_fallback"

    # Guardian sees alert and recommends STOP
    g_status = client.get("/api/guardian/status", headers=child_headers).json()
    incoming = [a for a in g_status["alerts"] if a["direction"] == "incoming" and a["scan_id"] == scan_r.json()["scan_id"]]
    assert len(incoming) == 1
    dec = client.post(
        f"/api/guardian/alerts/{incoming[0]['id']}/decision",
        json={"decision": "stop", "decision_note": "Call the bank directly first."},
        headers=child_headers,
    )
    assert dec.status_code == 200
    assert dec.json()["decision"] == "stop"


def test_threat_report_verification_and_blockchain_anchor(client):
    user_headers = _auth_headers(client, "reporter@example.com", "ReportPass!12", "Ravi")
    admin_login = client.post("/api/auth/login", json={
        "email": get_settings().DEMO_ADMIN_EMAIL,
        "password": get_settings().DEMO_ADMIN_PASSWORD,
    })
    admin_headers = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}

    rep = client.post("/api/reports", json={
        "category": "kyc_phishing",
        "title": "Suspicious PAN update SMS",
        "description": "Message requested urgent click on fake domain with phone 9876543210.",
        "indicator_type": "vpa",
        "indicator_value": "frauddesk99@fakebank",
        "severity": "high",
    }, headers=user_headers)
    assert rep.status_code == 201
    report_id = rep.json()["id"]
    # Raw VPA must be masked
    assert "frauddesk99@fakebank" not in rep.json()["indicator_preview_masked"]

    # Non-admin cannot verify
    assert client.post(f"/api/reports/{report_id}/verify", json={"decision": "verified"}, headers=user_headers).status_code == 403

    # Admin verifies and anchors hashed fingerprint to mock chain
    ver = client.post(f"/api/reports/{report_id}/verify", json={
        "decision": "verified",
        "review_note": "Confirmed phishing pattern.",
        "anchor_on_blockchain": True,
    }, headers=admin_headers)
    assert ver.status_code == 200
    assert ver.json()["status"] == "verified"
    assert ver.json()["blockchain_mode"] == "mock"
    assert len(ver.json()["blockchain_tx_hash"]) == 64

    threats = client.get("/api/threats").json()
    assert threats["blockchain_registry"]["chain_intact"] is True
    assert threats["blockchain_registry"]["is_simulated"] is True
