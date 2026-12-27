"""Every API error uses the same envelope, FastAPI's own errors included (step 5.5 docs)."""

from tests.api_keys.test_v1_tryons import Server, server_for
from tests.tryons.conftest import api, image_bytes, ml, storage  # noqa: F401


async def test_missing_fields_answer_with_the_error_envelope(api, outbox):
    server = await server_for(api, outbox)
    response = await server._call("POST", "/api/v1/tryons", data={"category": "kurta"})  # no person_image
    assert response.status_code == 422
    assert response.json() == {
        "status": False,
        "error": {"code": "VALIDATION_ERROR", "message": "person_image: Field required"},
    }


async def test_bad_query_values_name_the_field(api, outbox):
    server = await server_for(api, outbox)
    body = (await server.get("/api/v1/tryons?limit=500")).json()
    assert body["status"] is False and body["error"]["code"] == "VALIDATION_ERROR"
    assert body["error"]["message"].startswith("limit:")


async def test_unknown_addresses_answer_with_the_error_envelope(api, outbox):
    server = await server_for(api, outbox)
    response = await server.get("/api/v1/nothing-here")
    assert response.status_code == 404
    assert response.json() == {"status": False, "error": {"code": "NOT_FOUND", "message": "Not Found"}}
    assert (await Server("snx_live_" + "x" * 43).get("/api/v1/account")).json()["error"]["code"] == "INVALID_API_KEY"


async def test_wrong_method_answers_with_the_error_envelope(api, outbox):
    server = await server_for(api, outbox)
    response = await server._call("DELETE", "/api/v1/account")
    assert response.status_code == 405
    assert response.json()["error"]["code"] == "METHOD_NOT_ALLOWED"
