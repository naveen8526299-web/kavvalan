"""Comprehensive tests for KAAVAL 2.0 Trust Scan (6 checks, mismatches, location, honesty rules)."""

import os
import tempfile

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from backend.app.database.session import Base, get_db
from backend.app.services.trust_scan_service import (
    AuthorisedBeneficiaryProvider,
    BusinessRegistryProvider,
    MATCHED,
    MISMATCH,
    PARTIALLY_VERIFIED,
    SUSPICIOUS,
    UNKNOWN,
    UNVERIFIED,
    VERIFIED,
    haversine_distance_meters,
    run_trust_scan,
)
from backend.main import create_app


class _StubVerifiedBene(AuthorisedBeneficiaryProvider):
    def verify_beneficiary(self, vpa: str):
        if vpa == "annapoorna@okaxis":
            return {"beneficiary_name": "Sree Annapoorna Sweets Pvt Ltd", "is_verified_merchant": True, "source": "StubPSP"}
        return None


class _StubVerifiedBiz(BusinessRegistryProvider):
    def lookup_business(self, name: str, gstin=None):
        if "annapoorna" in name.lower():
            return {"registered_name": "Sree Annapoorna Sweets Pvt Ltd", "address": "RS Puram, Coimbatore", "category": "Restaurant"}
        return None


@pytest.fixture(scope="module")
def db_session_factory():
    tmp = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
    tmp.close()
    engine = create_engine(f"sqlite:///{tmp.name}", connect_args={"check_same_thread": False})
    Base.metadata.create_all(bind=engine)
    factory = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    yield factory
    engine.dispose()
    if os.path.exists(tmp.name):
        os.unlink(tmp.name)


@pytest.fixture(scope="module")
def client(db_session_factory):
    app = create_app()

    def _override_get_db():
        db = db_session_factory()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


def _status_map(report: dict) -> dict:
    return {c["key"]: c["status"] for c in report["checks"]}


def test_unverified_default_never_fabricates_verified_badge(client):
    r = client.post("/api/trust-scan/verify", json={
        "payload": "upi://pay?pa=unknownshop@okaxis&pn=LocalBakery&am=250&cu=INR",
        "expected_merchant_name": "LocalBakery",
        "expected_amount": 250,
    })
    assert r.status_code == 200
    data = r.json()
    statuses = _status_map(data)
    assert statuses["beneficiary_identity"] == UNVERIFIED
    assert statuses["merchant_verification"] == UNVERIFIED
    assert statuses["business_registration"] == UNVERIFIED
    assert statuses["location_match"] == UNVERIFIED
    assert statuses["qr_integrity"] == MATCHED
    assert statuses["scam_reputation"] == UNKNOWN
    assert data["merchant_profile"]["display_name_is_verified"] is False


def test_name_and_amount_mismatch_and_deceptive_qr(client):
    r = client.post("/api/trust-scan/verify", json={
        "payload": "upi://pay?pa=ramesh.kumar@okaxis&pn=PersonalUser&am=999&cu=INR&tn=Claim%20refund%20enter%20PIN",
        "expected_merchant_name": "Coimbatore Electronics",
        "expected_amount": 199,
    })
    assert r.status_code == 200
    data = r.json()
    types = {m["type"] for m in data["mismatches"]}
    assert "name_mismatch" in types
    assert "amount_mismatch" in types
    assert "suspicious_qr_payload" in types
    assert data["critical_warning"] is True
    assert _status_map(data)["qr_integrity"] == SUSPICIOUS


def test_location_match_mismatch_and_coarse_gps(client):
    r_match = client.post("/api/trust-scan/verify", json={
        "payload": "upi://pay?pa=shop@okaxis&pn=Shop&am=100&cu=INR",
        "user_lat": 11.0168,
        "user_lng": 76.9558,
        "gps_accuracy_meters": 15,
        "merchant_lat": 11.0175,
        "merchant_lng": 76.9560,
        "distance_threshold_meters": 500,
    }).json()
    assert _status_map(r_match)["location_match"] == MATCHED

    r_far = client.post("/api/trust-scan/verify", json={
        "payload": "upi://pay?pa=shop@okaxis&pn=Shop&am=100&cu=INR",
        "user_lat": 11.0168,
        "user_lng": 76.9558,
        "gps_accuracy_meters": 20,
        "merchant_lat": 11.0500,
        "merchant_lng": 76.9900,
        "distance_threshold_meters": 500,
    }).json()
    assert _status_map(r_far)["location_match"] == MISMATCH

    r_coarse = client.post("/api/trust-scan/verify", json={
        "payload": "upi://pay?pa=shop@okaxis&pn=Shop&am=100&cu=INR",
        "user_lat": 11.0168,
        "user_lng": 76.9558,
        "gps_accuracy_meters": 450,
        "merchant_lat": 11.0500,
        "merchant_lng": 76.9900,
    }).json()
    assert _status_map(r_coarse)["location_match"] == PARTIALLY_VERIFIED


def test_authorised_provider_adapter_marks_verified(db_session_factory):
    db = db_session_factory()
    try:
        report = run_trust_scan(
            db=db,
            payload="upi://pay?pa=annapoorna@okaxis&pn=Annapoorna&am=420&cu=INR",
            expected_merchant_name="Annapoorna",
            beneficiary_provider=_StubVerifiedBene(),
            business_provider=_StubVerifiedBiz(),
        )
        statuses = _status_map(report)
        assert statuses["beneficiary_identity"] == VERIFIED
        assert statuses["merchant_verification"] == VERIFIED
        assert statuses["business_registration"] == VERIFIED
        assert report["merchant_profile"]["is_verified_payment_merchant"] is True
    finally:
        db.close()


def test_providers_status_and_false_report_appeal(client):
    p = client.get("/api/trust-scan/providers")
    assert p.status_code == 200
    assert p.json()["beneficiary_verification"]["configured"] is False
    assert p.json()["business_gst_registration"]["configured"] is False

    appeal = client.post("/api/trust-scan/appeal", json={
        "identifier": "honestshop@okaxis",
        "reason": "This is our registered family bakery in RS Puram and not a scam account.",
    })
    assert appeal.status_code == 201
    assert appeal.json()["status"] == "pending"


def test_haversine_sanity():
    d = haversine_distance_meters(11.0168, 76.9558, 11.0168, 76.9558)
    assert d == pytest.approx(0.0, abs=0.1)
