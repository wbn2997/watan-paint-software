from fastapi.testclient import TestClient


def test_database_health_does_not_expose_credentials(client: TestClient) -> None:
    response = client.get("/health/db")
    assert response.status_code in {200, 503}
    payload = response.json()
    serialized = str(payload).lower()
    assert "password" not in serialized
    assert "database_url" not in serialized
    assert "postgresql://" not in serialized
    assert "psycopg2" not in serialized
    assert "connected" in payload
    assert payload["database"] == "postgresql"
