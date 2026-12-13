from uuid import UUID

from fastapi import APIRouter
from sqlmodel import col, select

from app.api.deps import AdminUser, SessionDep
from app.api.routes.reports import query_filtered_reports
from app.core.auth import SupabaseClientDep, extract_user_out
from app.core.errors import ApiError
from app.models.tables import ObserverCheckIn, UserAccount
from app.schemas.auth import (
    ObserverAccessRequest,
    ObserverRequestListResponse,
    ObserverRequestOut,
    UserOut,
)
from app.schemas.polling_units import (
    AdminObserverCheckInListResponse,
    AdminObserverCheckInRecordOut,
)
from app.schemas.reports import (
    AdminReportListResponse,
    ProblemCategory,
    ReportStatus,
    SecondReviewToggleRequest,
    SecondReviewToggleResponse,
    Severity,
)
from app.services.audit import append_audit_entry
from app.services.users import ensure_user_account, ensure_user_row

USERS_PER_PAGE = 200

router = APIRouter(prefix="/admin", tags=["Admin"])


@router.get("/reports", response_model=AdminReportListResponse)
async def admin_list_reports(
    session: SessionDep,
    current_user: AdminUser,  # noqa: ARG001
    status: ReportStatus | None = None,
    severity: Severity | None = None,
    category: ProblemCategory | None = None,
    lga: str | None = None,
    polling_unit_code: str | None = None,
) -> AdminReportListResponse:
    """Admin-only report listing with filters and status counts (PollSentry team only)."""
    items = query_filtered_reports(
        session,
        status=status,
        severity=severity,
        category=category,
        lga=lga,
        polling_unit_code=polling_unit_code,
        include_original=True,
    )
    status_counts = {
        "reported": 0,
        "confirmed": 0,
        "alerted": 0,
        "rejection_pending_review": 0,
        "rejected": 0,
    }
    for item in items:
        status_counts[item.status] = status_counts.get(item.status, 0) + 1
    return AdminReportListResponse(
        items=items,
        total=len(items),
        status_counts=status_counts,
    )


def _observer_request_out(user: UserOut) -> ObserverRequestOut:
    return ObserverRequestOut(
        user_id=user.id,
        email=str(user.email),
        full_name=user.full_name,
        polling_unit_code=user.polling_unit_code,
        observer_status=user.observer_status,
        created_at=user.created_at,
    )


@router.get("/observers", response_model=ObserverRequestListResponse)
async def admin_list_observers(
    current_user: AdminUser,  # noqa: ARG001
    supabase_client: SupabaseClientDep,
) -> ObserverRequestListResponse:
    """Everyone who asked to be an observer, people still waiting first."""
    people: list[UserOut] = []
    page = 1
    try:
        while True:
            users = await supabase_client.auth.admin.list_users(
                page=page, per_page=USERS_PER_PAGE
            )
            people += [extract_user_out(u) for u in users if getattr(u, "email", None)]
            if len(users) < USERS_PER_PAGE:
                break
            page += 1
    except Exception as exc:
        raise ApiError(
            502, "OBSERVER_LIST_FAILED", "Could not load the observer list. Try again."
        ) from exc

    asked = [p for p in people if p.observer_status != "none" and p.role != "admin"]
    asked.sort(key=lambda p: (p.observer_status != "pending", p.created_at))
    return ObserverRequestListResponse(
        items=[_observer_request_out(p) for p in asked], total=len(asked)
    )


@router.patch("/observers/{user_id}/access", response_model=ObserverRequestOut)
async def set_observer_access(
    user_id: UUID,
    payload: ObserverAccessRequest,
    session: SessionDep,
    current_user: AdminUser,
    supabase_client: SupabaseClientDep,
) -> ObserverRequestOut:
    """Approve or decline an observer. Only a team admin can, and only if the person asked."""
    try:
        rsp = await supabase_client.auth.admin.get_user_by_id(str(user_id))
        target = extract_user_out(rsp.user)
    except Exception as exc:
        raise ApiError(404, "USER_NOT_FOUND", "Account not found.") from exc
    if target.role == "admin" or target.observer_status == "none":
        raise ApiError(
            422, "NO_OBSERVER_REQUEST", "This person did not ask to be an observer."
        )

    approved = payload.decision == "approve"
    role = "observer" if approved else "voter"

    # Write our own record first: if Supabase then fails, nothing is kept here either
    admin_uuid = ensure_user_row(session, current_user)
    account = ensure_user_account(session, target)
    account.role = role
    if not approved:
        account.can_second_review = False
    session.add(account)
    append_audit_entry(
        session,
        report_id=None,
        actor_id=admin_uuid,
        action="OBSERVER_APPROVED" if approved else "OBSERVER_DECLINED",
        data=f"observer={user_id}",
    )
    try:
        updated = await supabase_client.auth.admin.update_user_by_id(
            str(user_id),
            {
                "app_metadata": {
                    "role": role,
                    "observer_status": "approved" if approved else "declined",
                }
            },
        )
    except Exception as exc:
        session.rollback()
        raise ApiError(
            502, "OBSERVER_UPDATE_FAILED", "Could not save this. Try again."
        ) from exc
    session.commit()
    return _observer_request_out(extract_user_out(updated.user))


@router.patch(
    "/observers/{user_id}/second-review",
    response_model=SecondReviewToggleResponse,
)
async def set_observer_second_review(
    user_id: UUID,
    payload: SecondReviewToggleRequest,
    session: SessionDep,
    current_user: AdminUser,
    supabase_client: SupabaseClientDep,
) -> SecondReviewToggleResponse:
    """Admin-only toggle granting/revoking second-review permission on an observer."""
    target = session.get(UserAccount, user_id)
    if target is None:
        try:
            rsp = await supabase_client.auth.admin.get_user_by_id(str(user_id))
            sb_user = getattr(rsp, "user", None)
        except Exception:
            sb_user = None
        if sb_user is None:
            raise ApiError(404, "USER_NOT_FOUND", "Observer account not found.")
        target = ensure_user_account(session, extract_user_out(sb_user))

    if target.role != "observer":
        raise ApiError(
            422,
            "NOT_AN_OBSERVER",
            "Second-review access can only be assigned to an observer account.",
        )

    target.can_second_review = payload.can_second_review
    session.add(target)

    admin_uuid = ensure_user_row(session, current_user)
    audit_entry = append_audit_entry(
        session,
        report_id=None,
        actor_id=admin_uuid,
        action="SECOND_REVIEW_UPDATED",
        data=f"observer={user_id}|can_second_review={payload.can_second_review}",
    )
    session.commit()
    return SecondReviewToggleResponse(
        user_id=user_id,
        can_second_review=target.can_second_review,
        audit_hash=audit_entry.hash,
    )


@router.get("/observer-checkins", response_model=AdminObserverCheckInListResponse)
async def admin_list_observer_checkins(
    session: SessionDep,
    current_user: AdminUser,  # noqa: ARG001
) -> AdminObserverCheckInListResponse:
    """Admin-only list of real observer check-ins with observer identity."""
    rows = session.exec(
        select(ObserverCheckIn, UserAccount)
        .join(UserAccount, col(ObserverCheckIn.observer_id) == col(UserAccount.id))
        .where(col(ObserverCheckIn.is_demo).is_(False))
        .order_by(col(ObserverCheckIn.checked_in_at).desc())
    ).all()

    items = [
        AdminObserverCheckInRecordOut(
            id=ci.id,
            observer_id=ci.observer_id,
            observer_email=user.email,
            polling_unit_code=ci.polling_unit_code,
            polling_unit_name=ci.polling_unit_name,
            latitude=ci.latitude,
            longitude=ci.longitude,
            checked_in_at=ci.checked_in_at,
            checked_out_at=ci.checked_out_at,
            is_active=ci.checked_out_at is None,
        )
        for ci, user in rows
    ]
    return AdminObserverCheckInListResponse(items=items, total=len(items))
