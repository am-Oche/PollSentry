from app.schemas.reports import AlertTranslations, ProblemCategory

_CATEGORY_LABELS: dict[str, dict[str, str]] = {
    "pcm": {
        "vote_buying": "dem dey share money for vote",
        "violence_intimidation": "wahala or threat dey happen",
        "missing_materials": "voting materials never complete",
        "late_start": "voting start late",
        "fake_inec_notice": "fake INEC paper dey circulate",
        "other": "one election matter happen",
    },
    "ha": {
        "vote_buying": "ana raba kudi don sayen kuri'a",
        "violence_intimidation": "akwai tashin hankali ko barazana",
        "missing_materials": "kayan zabe ba su cika ba",
        "late_start": "zabe bai fara da wuri ba",
        "fake_inec_notice": "akwai takardar sanarwar INEC ta karya",
        "other": "an samu matsalar zabe",
    },
    "yo": {
        "vote_buying": "won n pin owo fun ibo rira",
        "violence_intimidation": "wahala tabi ideruba wa",
        "missing_materials": "awon ohun elo idibo ko pe",
        "late_start": "idibo ko bere ni asiko",
        "fake_inec_notice": "iwe iroyin INEC ayederu wa nita",
        "other": "oro kan sele lori idibo",
    },
    "ig": {
        "vote_buying": "a na-ekesa ego iji zuta votu",
        "violence_intimidation": "nsogbu ma obu egwu na-eme",
        "missing_materials": "ngwa ntuli aka ezughi oke",
        "late_start": "ntuli aka ebighi n'oge",
        "fake_inec_notice": "akwukwo ozi INEC adigboroja di",
        "other": "otu nsogbu ntuli aka mere",
    },
    "en": {
        "vote_buying": "vote buying was reported",
        "violence_intimidation": "intimidation or disruption was reported",
        "missing_materials": "voting materials are missing",
        "late_start": "voting started late",
        "fake_inec_notice": "an unverified notice is circulating",
        "other": "an incident was reported",
    },
}


def build_alert_translations(
    polling_unit_name: str,
    category: ProblemCategory | str,
    action_guidance: str | None = None,
) -> AlertTranslations:
    """Build fixed-shape calm alert messages in Pidgin (default) and Nigerian languages."""
    cat = category if category in _CATEGORY_LABELS["pcm"] else "other"
    guidance_pcm = (
        action_guidance.strip()
        if action_guidance and action_guidance.strip()
        else "Go vote, or wait for INEC official."
    )
    return AlertTranslations(
        pcm=(
            f"Abeg, for {polling_unit_name}, dem say {_CATEGORY_LABELS['pcm'][cat]}. "
            f"No fear, no fight. {guidance_pcm}"
        ),
        ha=(
            f"Don Allah, a {polling_unit_name}, an bayar da rahoton "
            f"{_CATEGORY_LABELS['ha'][cat]}. Kada ku ji tsoro, kada ku yi fada. "
            "Ku je ku kada kuri'a ko ku jira jami'in INEC."
        ),
        yo=(
            f"Jowo, ni {polling_unit_name}, won ni {_CATEGORY_LABELS['yo'][cat]}. "
            "Ma beru, ma ja. Lo dibo re tabi ki o duro de osise INEC."
        ),
        ig=(
            f"Biko, na {polling_unit_name}, a koro na {_CATEGORY_LABELS['ig'][cat]}. "
            "Atula egwu, alula ogu. Gaa tuo votu gi ma obu chere onye oru INEC."
        ),
        en=(
            f"Notice for {polling_unit_name}: {_CATEGORY_LABELS['en'][cat]}. "
            "Stay calm and avoid conflict. Proceed to vote or wait for an INEC official."
        ),
    )


def build_all_clear_translations(polling_unit_name: str) -> AlertTranslations:
    """Build calm 5-language All-Clear messages without redirecting voters away from their polling unit.

    # DRAFT: native speakers have not checked these translations yet (pcm, ha, yo, ig).
    """
    return AlertTranslations(
        # DRAFT: native speakers have not checked these translations yet
        pcm=(
            f"All clear for {polling_unit_name}. Voting don start back. "
            "You fit come back to your polling unit."
        ),
        # DRAFT: native speakers have not checked these translations yet
        ha=(
            f"Komai ya daidaita a {polling_unit_name}. An ci gaba da kada kuri'a. "
            "Kuna iya komawa rumfar zabenku."
        ),
        # DRAFT: native speakers have not checked these translations yet
        yo=(
            f"Ohun gbogbo ti pada si deede ni {polling_unit_name}. Idibo ti tun bere. "
            "E le pada si ibudo idibo yin."
        ),
        # DRAFT: native speakers have not checked these translations yet
        ig=(
            f"Ihe niile adila mma na {polling_unit_name}. Ntuli aka amalitela ozo. "
            "I nwere ike ilaghachi n'ebe ntuli aka gi."
        ),
        en=(
            f"All clear at {polling_unit_name}. Voting has resumed. "
            "You can return to your polling unit."
        ),
    )
