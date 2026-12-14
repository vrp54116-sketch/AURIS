from datetime import date, datetime
from typing import Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    SecretStr,
    StrictBool,
    model_validator,
)

Role = Literal["student", "parent"]
Grade = Literal["6", "7", "8"]
Platform = Literal["chat_lab", "whatsapp", "instagram", "discord", "manual"]
Direction = Literal["incoming", "outgoing"]
Result = Literal["accepted", "dismissed", "unknown"]
Change = Literal["connected", "paused", "disconnected", "revoked", "unknown"]
Category = Literal[
    "safe", "insult", "exclusion", "harassment", "threat", "distress", "uncertain"
]
Outcome = Literal[
    "draft_flagged",
    "suggestion_accepted",
    "suggestion_dismissed",
    "confirmed_sent",
    "unknown",
]
OUTCOME_RESULT = {
    "suggestion_accepted": "accepted",
    "suggestion_dismissed": "dismissed",
    "draft_flagged": "unknown",
    "confirmed_sent": "unknown",
    "unknown": "unknown",
}
RESULT_OUTCOME = {
    "accepted": "suggestion_accepted",
    "dismissed": "suggestion_dismissed",
    "unknown": "unknown",
}


class Contract(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Health(Contract):
    status: Literal["ok"] = "ok"
    service: Literal["auris-backend"] = "auris-backend"
    version: Literal["v1"] = "v1"


class Password(Contract):
    password: SecretStr = Field(min_length=12, max_length=128)


class Login(Password):
    username: str = Field(pattern=r"^[a-zA-Z0-9_]{3,32}$")
    role: Role


class Registration(Login):
    grade: Grade | None = None
    consent: StrictBool

    @model_validator(mode="after")
    def validate_registration(self):
        if not self.consent or (self.role == "student") != bool(self.grade):
            raise ValueError("Check consent and grade")
        return self


class Profile(Contract):
    id: str
    username: str
    role: Role
    grade: Grade | None
    recording: bool
    accepted_at: datetime
    reader_font_size: int = 18


class ReaderPrefs(Contract):
    font_size: int = Field(ge=14, le=24)


class Session(Contract):
    token: str
    expires: datetime
    profile: Profile


class Reading(Contract):
    grade: Grade


class Consent(Contract):
    enabled: StrictBool


class Code(Contract):
    code: str = Field(pattern="^[A-F0-9]{12}$")


class Invitation(Code):
    expires: datetime


class Family(Contract):
    id: str
    name: str
    confirmed: bool
    linked: bool
    sharing: bool
    expires: datetime | None
    share_outcomes: bool = False
    share_platform: bool = False
    share_direction: bool = False
    share_safety: bool = False
    share_lessons: bool = False


class Sharing(Contract):
    enabled: StrictBool
    outcomes: StrictBool | None = None
    platform: StrictBool | None = None
    direction: StrictBool | None = None
    safety: StrictBool | None = None
    lessons: StrictBool | None = None


class Activity(Contract):
    kind: Literal["activity"]
    platform: Platform
    direction: Direction
    result: Result | None = None
    outcome: Outcome | None = None
    category: Category | None = None

    @model_validator(mode="after")
    def canonical(self):
        if self.result is None and self.outcome is None:
            raise ValueError("Outcome required")
        if self.outcome is not None:
            derived = OUTCOME_RESULT[self.outcome]
            if self.result is not None and self.result != derived:
                raise ValueError("Outcome and result disagree")
            self.result = derived  # type: ignore[assignment]
        else:
            self.outcome = RESULT_OUTCOME[self.result]  # type: ignore[index,assignment]
        return self


class Connection(Contract):
    kind: Literal["connection"]
    platform: Platform
    change: Change


class Event(Contract):
    id: str
    at: datetime
    kind: Literal["activity", "connection", "consent"]
    recording: bool
    platform: Platform | None
    direction: Direction | None
    result: Result | None
    change: Change | None
    category: Category | None = None
    outcome: Outcome | None = None


class InsightsQuery(Contract):
    start: date
    end: date
    granularity: Literal["day", "week"] = "week"
    timezone: str = Field(min_length=1, max_length=64, pattern=r"^[A-Za-z0-9_+\-/]+$")

    @model_validator(mode="after")
    def ordered(self):
        if self.end < self.start or (self.end - self.start).days > 366:
            raise ValueError("Check the date range")
        return self


class Week(Contract):
    start: str
    total: int


class Bucket(Contract):
    start: str
    end: str
    week_start: str | None = None
    total: int | None
    suppressed: bool
    by_outcome: dict[str, int] | None = None
    by_platform: dict[str, int] | None = None
    by_direction: dict[str, int] | None = None
    by_safety: dict[str, int] | None = None


class Protection(Contract):
    state: Literal["active", "paused", "unknown", "incompatible", "never_seen"]
    last_seen: datetime | None
    last_change_type: str | None
    last_change_at: datetime | None
    version: str | None
    note: str


class SummaryResponse(Contract):
    granularity: Literal["day", "week"]
    timezone: str
    start: str
    end: str
    sharing: bool
    suppressed: bool
    suppression_threshold: int
    breakdowns_shared: dict[str, bool]
    denominator: str
    retention: str
    buckets: list[Bucket]
    protection: Protection | None = None


class HelpCreate(Contract):
    text: str = Field(min_length=1, max_length=280)
    link_id: str = Field(min_length=1, max_length=64)

    @model_validator(mode="after")
    def nonempty(self):
        if not self.text.strip():
            raise ValueError("Help request text required")
        return self


class HelpRequest(Contract):
    id: str
    link_id: str
    text: str
    at: datetime
    status: Literal["open", "withdrawn"]


class HelpWithdraw(Contract):
    link_id: str = Field(min_length=1, max_length=64)


class EventDeletion(Contract):
    deleted: int
    retention_days: int


class Check(Contract):
    text: SecretStr = Field(min_length=1, max_length=320)
    direction: Direction
    consent: StrictBool

    @model_validator(mode="after")
    def consented(self):
        if not self.consent or not self.text.get_secret_value().strip():
            raise ValueError("Consent and message required")
        return self


class Prediction(Contract):
    confidence: float = Field(ge=0, le=1, strict=True)
    category: Category
    uncertain: StrictBool
    alternative: str = Field(max_length=200)


class Analysis(Contract):
    confidence: float = Field(default=0, ge=0, le=1)
    category: Category
    uncertain: bool
    direction: Direction
    explanation: str
    alternative: str | None
    action: Literal["review", "pause", "seek_support", "consider_edit"]


# --- Stage 10 / AURIS 2.0: Stories (educational support, never judgement) ---
# The suggestion is derived server-side ONLY from the student's own
# consented aggregate event counts and prior completed topics. No names,
# transcripts, exact wording, recipients or identifying details ever enter
# story generation.

PRIMARY_THEMES = (
    "managing frustration",
    "friendship and trust",
    "handling disagreements",
    "understanding different perspectives",
    "social exclusion",
    "digital responsibility",
    "respectful communication",
    "online peer pressure",
)
LEGACY_THEMES = (
    "respectful disagreement",
    "empathy",
    "healthy boundaries",
    "handling teasing",
    "asking for help",
    "checking before forwarding",
    "joining a group",
    "speaking up kindly",
    "making amends",
    "including others",
)
THEMES = PRIMARY_THEMES
ALL_THEMES = PRIMARY_THEMES + LEGACY_THEMES
StoryTheme = Literal[
    "managing frustration",
    "friendship and trust",
    "handling disagreements",
    "understanding different perspectives",
    "social exclusion",
    "digital responsibility",
    "respectful communication",
    "online peer pressure",
    "respectful disagreement",
    "empathy",
    "healthy boundaries",
    "handling teasing",
    "asking for help",
    "checking before forwarding",
    "joining a group",
    "speaking up kindly",
    "making amends",
    "including others",
]
StoryLanguage = Literal["en", "hi"]


class StorySuggest(Contract):
    """Student-only. Derived from consented aggregate counts and previous
    learning activity. When evidence is insufficient or recording is off,
    surfaces a transparent starter pick rather than claiming personalisation."""

    recording: bool
    suggested: StoryTheme | None = None
    mode: Literal["personalised", "starter"] = "starter"
    is_starter: bool = True
    evidence_sufficient: bool = False
    explanation: str = ""
    reasons: list[str] = Field(default_factory=list)
    counts: dict[str, int] = Field(default_factory=dict)
    completed_themes: list[str] = Field(default_factory=list)
    week_start: str = ""
    threshold: int = 3


class StoryGenerate(Contract):
    consent: StrictBool
    theme: StoryTheme
    language: StoryLanguage = "en"
    confirmed: StrictBool | None = None

    @model_validator(mode="after")
    def consented(self):
        if self.consent is not True:
            raise ValueError("Explicit consent is required")
        return self


class StoryCharacter(Contract):
    name: str = Field(min_length=1, max_length=60)
    role: str = Field(min_length=1, max_length=140)
    motive: str = Field(min_length=1, max_length=200)


class StoryPlan(Contract):
    title: str = Field(min_length=1, max_length=100)
    setting: str = Field(min_length=1, max_length=260)
    characters: list[StoryCharacter] = Field(min_length=2, max_length=4)
    central_conflict: str = Field(min_length=1, max_length=360)


class StoryChoice(Contract):
    id: str = Field(pattern=r"^(s[1-3]c[a-c]|c[1-3]_[a-c])$", max_length=12)
    text: str = Field(min_length=1, max_length=180)
    consequence: str = Field(default="", max_length=420)
    next_node_id: str | None = Field(default=None, max_length=32)


class StoryScene(Contract):
    text: str = Field(min_length=20, max_length=600)
    choices: list[StoryChoice] = Field(min_length=2, max_length=3)


class StoryNode(Contract):
    id: str = Field(min_length=1, max_length=32)
    chapter: int = Field(ge=1, le=3)
    heading: str = Field(min_length=1, max_length=120)
    paragraphs: list[str] = Field(default_factory=list, max_length=6)
    choices: list[StoryChoice] = Field(default_factory=list, max_length=3)
    consequence_summary: str | None = Field(default=None, max_length=420)
    ending: str | None = Field(default=None, max_length=900)
    reflection_prompt: str | None = Field(default=None, max_length=400)
    next_step: str | None = Field(default=None, max_length=260)
    parent_choice_id: str | None = Field(default=None, max_length=12)


class Story(Contract):
    """Validated generated story returned to the student (v2 branching or v1)."""

    version: Literal[1, 2] = 2
    title: str = Field(min_length=1, max_length=100)
    theme: StoryTheme
    language: StoryLanguage
    grade: Grade = "7"
    cover_seed: str = Field(default="", max_length=64)
    introduction: str = Field(default="", max_length=1600)
    scenes: list[StoryScene] = Field(default_factory=list, max_length=3)
    reflection: str = Field(default="", max_length=500)
    next_step: str = Field(default="", max_length=300)
    plan: StoryPlan | None = None
    opening_paragraphs: list[str] = Field(default_factory=list, max_length=4)
    nodes: dict[str, StoryNode] = Field(default_factory=dict)
    root_node_id: str = Field(default="ch1", max_length=32)


class StoryContinue(Contract):
    story: Story
    node_id: str = Field(min_length=1, max_length=32)
    choice_id: str = Field(pattern=r"^(s[1-3]c[a-c]|c[1-3]_[a-c])$", max_length=12)
    history: list[dict[str, str]] = Field(default_factory=list, max_length=6)


class _PredictionChoice(Contract):
    id: str = Field(default="", max_length=12)
    text: str = Field(min_length=1, max_length=180)
    consequence: str = Field(min_length=1, max_length=420)


class _PredictionScene(Contract):
    text: str = Field(min_length=1, max_length=600)
    choices: list[_PredictionChoice] = Field(min_length=2, max_length=3)


class StoryPrediction(Contract):
    """Legacy v1 structured output shape (kept for compatibility/tests)."""

    title: str = Field(max_length=100)
    introduction: str = Field(max_length=500)
    scenes: tuple[_PredictionScene, _PredictionScene, _PredictionScene]
    reflection: str = Field(max_length=400)
    next_step: str = Field(max_length=260)


class StorySaveChoice(Contract):
    id: str = Field(pattern=r"^(s[1-3]c[a-c]|c[1-3]_[a-c])$", max_length=12)
    consequence_shown: bool = False
    node_id: str | None = Field(default=None, max_length=32)


class StorySave(Contract):
    story: Story
    choices: list[StorySaveChoice] = Field(default_factory=list, max_length=12)
    active_path: list[str] = Field(default_factory=lambda: ["ch1"], max_length=12)
    chapter: int = Field(default=0, ge=0, le=4)
    reading_pct: int = Field(default=0, ge=0, le=100)
    completed: StrictBool = False
    share_lessons: StrictBool | None = None

    @model_validator(mode="after")
    def sane(self):
        return self


class StoryMeta(Contract):
    id: str
    title: str
    theme: StoryTheme
    language: StoryLanguage
    approved_at: datetime
    updated_at: datetime | None = None
    completed: bool
    chapter: int = 0
    choices_made: int = 0
    reading_pct: int = 0
    cover_seed: str = ""
    version: int = 1


class StoryProgressUpdate(Contract):
    chapter: int = Field(ge=0, le=4)
    choices: list[StorySaveChoice] = Field(default_factory=list, max_length=30)
    active_path: list[str] = Field(default_factory=list, max_length=12)
    reading_pct: int = Field(default=0, ge=0, le=100)
    completed: StrictBool = False
    nodes: dict[str, StoryNode] | None = None


class LessonCompletion(Contract):
    """Coarse completion only (no content, choices or title)."""

    student_grade: Grade | None = None
    completed: int = 0
    approved: int = 0
    period: str = "last 30 days"
    note: str = (
        "Only lesson completion counts appear here, and only when the "
        "student opted in to share them on this link. Story content and "
        "the choices a student made are never shared."
    )
