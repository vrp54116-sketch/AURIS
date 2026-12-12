from datetime import datetime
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


class Activity(Contract):
    kind: Literal["activity"]
    platform: Platform
    direction: Direction
    result: Result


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


class Week(Contract):
    start: str
    total: int


class Check(Contract):
    text: SecretStr = Field(min_length=1, max_length=320)
    direction: Direction
    consent: StrictBool

    @model_validator(mode="after")
    def consented(self):
        if not self.consent or not self.text.get_secret_value().strip():
            raise ValueError("Consent and message required")
        return self


Category = Literal[
    "safe", "insult", "exclusion", "harassment", "threat", "distress", "uncertain"
]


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
