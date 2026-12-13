from datetime import datetime, timezone
from types import SimpleNamespace
from typing import Any
from uuid import uuid4

import pytest
from fastapi import APIRouter
from fastapi.testclient import TestClient

from app.core.auth import (
    AdminUser,
    ObserverUser,
    ReporterUser,
    extract_user_out,
    get_supabase_client,
)
from app.main import app


class FakeSupabaseAuth:
    """In-memory stand-in for supabase.auth verifying Step 3 JWT & role flows.

    auto_approve=True acts as if the team had already approved every observer, so tests
    about reports need no admin step. The approval tests switch it off.
    """

    def __init__(self, auto_approve: bool = True) -> None:
        self.auto_approve = auto_approve
        self.users_by_email: dict[str, dict[str, Any]] = {}
        self.users_by_token: dict[str, SimpleNamespace] = {}

        class _Admin:
            def __init__(self, parent: "FakeSupabaseAuth") -> None:
                self._parent = parent

            async def create_user(self, attrs: dict[str, Any]) -> SimpleNamespace:
                email = attrs["email"].lower()
                if email in self._parent.users_by_email:
                    raise ValueError("User already registered")
                app_metadata = dict(attrs.get("app_metadata", {"role": "voter"}))
                if (
                    self._parent.auto_approve
                    and app_metadata.get("observer_status") == "pending"
                ):
                    app_metadata |= {"role": "observer", "observer_status": "approved"}
                sb_user = SimpleNamespace(
                    id=str(uuid4()),
                    email=email,
                    app_metadata=app_metadata,
                    user_metadata=attrs.get("user_metadata", {}),
                    created_at=datetime.now(timezone.utc),
                )
                self._parent.users_by_email[email] = {
                    "password": attrs["password"],
                    "user": sb_user,
                }
                return SimpleNamespace(user=sb_user)

            async def get_user_by_id(self, user_id: str) -> SimpleNamespace:
                for record in self._parent.users_by_email.values():
                    if str(record["user"].id) == str(user_id):
                        return SimpleNamespace(user=record["user"])
                raise ValueError("User not found")

            async def update_user_by_id(
                self, uid: str, attributes: dict[str, Any]
            ) -> SimpleNamespace:
                user = (await self.get_user_by_id(uid)).user
                if "password" in attributes:
                    self._parent.users_by_email[user.email]["password"] = attributes[
                        "password"
                    ]
                user.user_metadata = {
                    **user.user_metadata,
                    **attributes.get("user_metadata", {}),
                }
                # Supabase merges app_metadata key by key
                user.app_metadata = {
                    **user.app_metadata,
                    **attributes.get("app_metadata", {}),
                }
                return SimpleNamespace(user=user)

            async def list_users(
                self, page: int = 1, per_page: int = 50
            ) -> list[SimpleNamespace]:
                users = [r["user"] for r in self._parent.users_by_email.values()]
                return users[(page - 1) * per_page : page * per_page]

        self.admin = _Admin(self)

    async def sign_in_with_password(self, creds: dict[str, str]) -> SimpleNamespace:
        email = creds["email"].lower()
        record = self.users_by_email.get(email)
        if not record or record["password"] != creds["password"]:
            raise ValueError("Invalid login credentials")
        sb_user = record["user"]
        token = f"jwt-{sb_user.id}-{sb_user.app_metadata.get('role', 'voter')}"
        self.users_by_token[token] = sb_user
        return SimpleNamespace(
            user=sb_user,
            session=SimpleNamespace(access_token=token),
        )

    async def sign_out(self, options: dict[str, str] | None = None) -> None:
        pass

    async def get_user(self, jwt: str) -> SimpleNamespace:
        sb_user = self.users_by_token.get(jwt)
        if not sb_user:
            raise ValueError("Invalid JWT")
        return SimpleNamespace(user=sb_user)


class FakeSupabaseClient:
    def __init__(self, auto_approve: bool = True) -> None:
        self.auth = FakeSupabaseAuth(auto_approve)


# Mount temporary role-check routes onto a test router for role isolation checks
_probe_router = APIRouter(prefix="/__test_auth", tags=["test"], include_in_schema=False)


@_probe_router.get("/report-slot")
async def _probe_reporter(user: ReporterUser) -> dict[str, str]:
    return {"id": user.id, "role": user.role}


@_probe_router.get("/confirm-slot")
async def _probe_observer(user: ObserverUser) -> dict[str, str]:
    return {"id": user.id, "role": user.role}


@_probe_router.get("/admin-slot")
async def _probe_admin(user: AdminUser) -> dict[str, str]:
    return {"id": user.id, "role": user.role}


app.include_router(_probe_router)


@pytest.fixture()
def fake_supabase() -> FakeSupabaseClient:
    fake = FakeSupabaseClient()

    async def _override() -> FakeSupabaseClient:
        return fake

    app.dependency_overrides[get_supabase_client] = _override
    yield fake
    app.dependency_overrides.pop(get_supabase_client, None)


def test_unauthenticated_rejected(client: TestClient, fake_supabase: FakeSupabaseClient) -> None:
    res = client.get("/auth/me")
    assert res.status_code == 401
    assert res.json()["code"] == "UNAUTHORIZED"

    bad = client.get("/auth/me", headers={"Authorization": "Bearer forged-token"})
    assert bad.status_code == 401
    assert bad.json()["code"] == "UNAUTHORIZED"


def test_signup_login_and_two_account_role_isolation(
    client: TestClient, fake_supabase: FakeSupabaseClient
) -> None:
    # 1. Admin self-signup is blocked
    admin_attempt = client.post(
        "/auth/signup",
        json={"email": "hacker@pollsentry.ng", "password": "Password123!", "role": "admin"},
    )
    assert admin_attempt.status_code == 400
    assert admin_attempt.json()["code"] == "ROLE_NOT_ALLOWED"

    # 2. Account A signs up as voter
    voter_signup = client.post(
        "/auth/signup",
        json={
            "email": "voter@pollsentry.ng",
            "password": "Password123!",
            "role": "voter",
            "polling_unit_code": "FCT/AMAC/01/001",
        },
    )
    assert voter_signup.status_code == 201
    voter_data = voter_signup.json()
    assert voter_data["user"]["role"] == "voter"
    voter_token = voter_data["access_token"]

    # Duplicate email returns 409
    dup = client.post(
        "/auth/signup",
        json={"email": "voter@pollsentry.ng", "password": "Password123!", "role": "voter"},
    )
    assert dup.status_code == 409
    assert dup.json()["code"] == "EMAIL_ALREADY_EXISTS"

    # 3. Account B signs up as observer
    obs_signup = client.post(
        "/auth/signup",
        json={
            "email": "observer1@pollsentry.ng",
            "password": "Password123!",
            "role": "observer",
        },
    )
    assert obs_signup.status_code == 201
    obs_token = obs_signup.json()["access_token"]

    # 4. Login works and wrong password fails with 401
    bad_login = client.post(
        "/auth/login",
        json={"email": "voter@pollsentry.ng", "password": "wrong-password"},
    )
    assert bad_login.status_code == 401
    assert bad_login.json()["code"] == "INVALID_CREDENTIALS"

    good_login = client.post(
        "/auth/login",
        json={"email": "observer1@pollsentry.ng", "password": "Password123!"},
    )
    assert good_login.status_code == 200
    assert good_login.json()["user"]["email"] == "observer1@pollsentry.ng"

    # 5. Two accounts stay strictly isolated:
    # Voter token -> /auth/me returns voter, can report, CANNOT confirm (observer) or admin
    me_voter = client.get("/auth/me", headers={"Authorization": f"Bearer {voter_token}"})
    assert me_voter.status_code == 200
    assert me_voter.json()["email"] == "voter@pollsentry.ng"

    assert (
        client.get(
            "/__test_auth/report-slot",
            headers={"Authorization": f"Bearer {voter_token}"},
        ).status_code
        == 200
    )
    voter_confirm = client.get(
        "/__test_auth/confirm-slot",
        headers={"Authorization": f"Bearer {voter_token}"},
    )
    assert voter_confirm.status_code == 403
    assert voter_confirm.json()["code"] == "ROLE_NOT_ALLOWED"

    # Observer token -> /auth/me returns observer, can report & confirm, CANNOT admin
    me_obs = client.get("/auth/me", headers={"Authorization": f"Bearer {obs_token}"})
    assert me_obs.status_code == 200
    assert me_obs.json()["email"] == "observer1@pollsentry.ng"

    assert (
        client.get(
            "/__test_auth/confirm-slot",
            headers={"Authorization": f"Bearer {obs_token}"},
        ).status_code
        == 200
    )
    obs_admin = client.get(
        "/__test_auth/admin-slot",
        headers={"Authorization": f"Bearer {obs_token}"},
    )
    assert obs_admin.status_code == 403
    assert obs_admin.json()["code"] == "ROLE_NOT_ALLOWED"


def test_user_metadata_cannot_escalate_role() -> None:
    """Supabase security rule: ignore user_metadata for role authorization."""
    sb_user = SimpleNamespace(
        id="user-1",
        email="voter@pollsentry.ng",
        app_metadata={"role": "voter"},
        user_metadata={"role": "admin"},
        created_at=datetime.now(timezone.utc),
    )
    user = extract_user_out(sb_user)
    assert user.role == "voter"


def test_name_at_signup_and_change_name(
    client: TestClient, fake_supabase: FakeSupabaseClient
) -> None:
    signup = client.post(
        "/auth/signup",
        json={
            "email": "named@pollsentry.ng",
            "password": "Password123!",
            "full_name": "  Ada Obi ",
        },
    )
    assert signup.status_code == 201
    assert signup.json()["user"]["full_name"] == "Ada Obi"
    headers = {"Authorization": f"Bearer {signup.json()['access_token']}"}

    # Role, email and unit in the body are ignored: only the name can change
    changed = client.patch(
        "/auth/me",
        headers=headers,
        json={"full_name": "Ada Ọbị", "role": "admin", "email": "x@y.ng"},
    )
    assert changed.status_code == 200
    assert changed.json()["full_name"] == "Ada Ọbị"
    assert changed.json()["role"] == "voter"
    assert changed.json()["email"] == "named@pollsentry.ng"
    assert client.get("/auth/me", headers=headers).json()["full_name"] == "Ada Ọbị"

    assert client.patch("/auth/me", headers=headers, json={"full_name": " "}).status_code == 422
    assert client.patch("/auth/me", json={"full_name": "No Login"}).status_code == 401


def test_signup_without_name_still_works(
    client: TestClient, fake_supabase: FakeSupabaseClient
) -> None:
    res = client.post(
        "/auth/signup",
        json={"email": "noname@pollsentry.ng", "password": "Password123!"},
    )
    assert res.status_code == 201
    assert res.json()["user"]["full_name"] is None
