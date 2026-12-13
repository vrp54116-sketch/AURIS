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
Platform = Literal["chat_lab", "discord", "manual"]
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


class Sharing(Contract):
    enabled: StrictBool
    outcomes: StrictBool | None = None
    platform: StrictBool | None = None
    direction: StrictBool | None = None
    safety: StrictBool | None = None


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
    category: Category
    uncertain: StrictBool
    alternative: str = Field(max_length=200)


class Analysis(Contract):
    category: Category
    uncertain: bool
    direction: Direction
    explanation: str
    alternative: str | None
    action: Literal["review", "pause", "seek_support", "consider_edit"]
