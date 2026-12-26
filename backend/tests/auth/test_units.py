from services import rate_limit
from services.passwords import hash_password, verify_password
from services.rate_limit import MemoryRateLimiter


def test_password_hash_round_trip():
    hashed = hash_password("s3cret-password")
    assert hashed != "s3cret-password"
    assert verify_password(hashed, "s3cret-password")
    assert not verify_password(hashed, "other-password")


def test_missing_or_broken_hash_never_matches():
    assert not verify_password(None, "senexa-dummy-password")  # even the dummy's own password
    assert not verify_password("not-a-hash", "anything")


async def test_memory_rate_limiter_resets_after_window(monkeypatch):
    now = [1000.0]
    monkeypatch.setattr(rate_limit.time, "monotonic", lambda: now[0])
    limiter = MemoryRateLimiter()

    assert await limiter.hit("k", 2, 60) is None
    assert await limiter.hit("k", 2, 60) is None
    assert await limiter.hit("k", 2, 60) == 60
    now[0] += 61
    assert await limiter.hit("k", 2, 60) is None
