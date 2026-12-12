import re
from urllib.parse import urlsplit

from sqlmodel import Session, select

from app.models.tables import Notice

# Specific domain phrases mapped to official INEC notice URL slugs/keywords.
# Never invent matches outside seeded rows in public.notices.
_NOTICE_SIGNALS: tuple[tuple[str, tuple[str, ...]], ...] = (
    (
        "voting hours",
        ("voting hours", "8:30", "2:30", "close at 12", "closing time", "12 noon"),
    ),
    (
        "bvas accreditation",
        ("bvas", "pvc", "permanent voter card", "manual accreditation"),
    ),
    (
        "locator",
        ("relocat", "moved polling unit", "shifted polling", "flyer"),
    ),
    (
        "ec8a",
        ("ec8a", "result sheet", "paste", "presiding officer sign"),
    ),
    (
        "anti-vote-buying",
        ("vote buying", "cash inducement", "sharing cash", "sharing money", "buy votes"),
    ),
    (
        "priority voter access",
        ("priority access", "disability", "disabilities", "elderly", "pregnant"),
    ),
)

_STOPWORDS = {
    "about",
    "after",
    "all",
    "and",
    "are",
    "before",
    "being",
    "for",
    "from",
    "have",
    "inec",
    "near",
    "not",
    "notice",
    "official",
    "only",
    "polling",
    "report",
    "that",
    "the",
    "this",
    "unit",
    "units",
    "vote",
    "voter",
    "voters",
    "voting",
    "with",
}


def recorded_source(notice: Notice | None) -> tuple[str | None, str | None]:
    """Return (url, domain) exactly as saved, or (None, None) if there is no usable web link."""
    url = (notice.source_url or "").strip() if notice else ""
    try:
        parts = urlsplit(url)
        domain = parts.hostname
    except ValueError:
        return None, None
    if parts.scheme not in ("http", "https") or not domain:
        return None, None
    return url, domain


def _significant_words(text: str) -> set[str]:
    words = set(re.findall(r"[a-z0-9]{4,}", text.lower()))
    return words - _STOPWORDS


def match_official_notice(session: Session, text: str) -> Notice | None:
    """Compare report text against seeded notices; return Notice or None (unverified)."""
    lowered = text.lower().strip()
    if not lowered:
        return None

    notices = session.exec(select(Notice)).all()
    if not notices:
        return None

    # 1. Domain phrase check anchored to actual notice records
    for slug_hint, phrases in _NOTICE_SIGNALS:
        if any(phrase in lowered for phrase in phrases):
            for notice in notices:
                haystack = f"{notice.title} {notice.source_url}".lower()
                if slug_hint in haystack or any(p in notice.body_text.lower() for p in phrases):
                    return notice

    # 2. High-confidence token overlap (>= 4 significant non-stopword tokens)
    text_words = _significant_words(lowered)
    best_notice: Notice | None = None
    best_overlap = 0
    for notice in notices:
        notice_words = _significant_words(f"{notice.title} {notice.body_text}")
        overlap = len(text_words & notice_words)
        if overlap >= 4 and overlap > best_overlap:
            best_overlap = overlap
            best_notice = notice

    return best_notice
