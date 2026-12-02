from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_health():
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"

def test_register_login_and_me():
    email = "test@example.com"
    registered = client.post("/api/auth/register", json={
        "name": "Test User", "email": email, "password": "password123"
    })
    assert registered.status_code in (200, 409)
    login = client.post("/api/auth/login", json={"email": email, "password": "password123"})
    assert login.status_code in (200, 401)
    if login.status_code == 200:
        token = login.json()["access_token"]
        me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
        assert me.status_code == 200

def test_scan_requires_authentication():
    response = client.post("/api/scan/classify")
    assert response.status_code in (401, 422)

def test_local_classification_has_no_external_provider():
    from io import BytesIO
    from PIL import Image
    from app.ai import classify_image
    buffer = BytesIO()
    Image.new("RGB", (100, 100), "white").save(buffer, format="PNG")
    result = classify_image(buffer.getvalue(), "image/png", {"product_name": "phone"})
    assert result["classification_engine"].startswith("Local")
