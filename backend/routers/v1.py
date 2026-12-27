"""The public developer API, authenticated with an API key (step 5.1: key check only;
try-ons over the API come in step 5.3)."""

from fastapi import APIRouter, Depends

from common import SuccessResponse
from core.api_key_auth import get_api_key
from db.models import ApiKey
from models.api_keys import ApiAccount

router = APIRouter()


@router.get("/account", response_model=SuccessResponse[ApiAccount])
async def account(key: ApiKey = Depends(get_api_key)):
    """Check that a key works, and see the credits it can spend (the same wallet as the website)."""
    return SuccessResponse(data=ApiAccount(credit_balance=key.user.credit_balance, key_name=key.name))
