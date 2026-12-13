"""Stage 10 Stories: educational support, never judgement or profiling.

The suggestion is computed server-side from the student's own consented
aggregate event counts only (no names, transcripts, exact wording,
recipients or identifying details). Generation input is exactly:
{theme, language, grade}. Choices are fictional and teach practical
actions; consequences are validated per choice. Nothing generated is
saved unless the student explicitly approves it.
"""

import asyncio
import html
import json
import re
import unicodedata
from collections import Counter
from datetime import date, timedelta
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

import httpx
from fastapi import HTTPException
from pydantic import ValidationError

from .contracts import (
    THEMES,
    Story,
    StoryChoice,
    StoryGenerate,
    StoryPrediction,
    StoryScene,
    StorySuggest,
)
from .model import Runtime, Unavailable

# Minimum sample before any topic may be *suggested*; below this, only an
# explicit student choice is offered (no fabricated pattern, no profiling).
SUGGEST_THRESHOLD = 5

# Map (category, outcome, direction) aggregate patterns -> neutral theme.
# Counts only; never text. Order matters; first match above threshold wins.
RULES = (
    (("insult", "draft_flagged", "outgoing"), "respectful disagreement"),
    (("insult", "draft_flagged"), "respectful disagreement"),
    (("exclusion", "draft_flagged", "outgoing"), "including others"),
    (("exclusion",), "including others"),
    (("harassment", "draft_flagged", "outgoing"), "healthy boundaries"),
    (("harassment",), "healthy boundaries"),
    (("threat",), "asking for help"),
    (("insult", "unknown", "incoming"), "handling teasing"),
    (("distress", "unknown"), "asking for help"),
)


def _week_bounds(today: date):
    monday = today - timedelta(days=today.weekday())
    return monday, today


def suggest(rows, recording: bool, today: date, timezone: str = "UTC") -> StorySuggest:
    """rows: iterable of dicts with category/outcome/direction/at (UTC ISO)."""
    try:
        tz = ZoneInfo(timezone)
    except (ZoneInfoNotFoundError, ValueError):
        tz = ZoneInfo("UTC")
    monday, end = _week_bounds(today)
    counts: Counter = Counter()
    total = 0
    for r in rows:
        try:
            local = __import__("datetime").datetime.fromisoformat(r["at"]).astimezone(tz).date()
        except Exception:  # noqa: BLE001
            continue
        if not (monday <= local <= end):
            continue
        total += 1
        cat = r.get("category") or ""
        out = r.get("outcome") or ""
        dr = r.get("direction") or ""
        if cat:
            counts[("cat", cat)] += 1
        if out:
            counts[("out", out)] += 1
        if cat:
            counts[("triple", cat, out, dr)] += 1
            counts[("pair", cat, out)] += 1
    plain = {f"{k[1]}": v for k, v in counts.items() if k[0] == "cat"}
    plain.update({f"outcome:{k[1]}": v for k, v in counts.items() if k[0] == "out"})
    wk = monday.isoformat()
    if not recording:
        return StorySuggest(recording=False, suggested=None,
            explanation="Recording is off, so AURIS cannot look at your activity counts. "
                        "You can still choose any topic below.",
            counts={}, week_start=wk, threshold=SUGGEST_THRESHOLD)
    if total < SUGGEST_THRESHOLD:
        return StorySuggest(recording=True, suggested=None,
            explanation=(f"We have only {total} recorded { 'event' if total==1 else 'events'} this week "
                         f"(week starting {wk}). That is too little to suggest a topic "
                         f"responsibly, so nothing is inferred. Choose any topic below if you like."),
            counts=plain, week_start=wk, threshold=SUGGEST_THRESHOLD)
    for pattern, theme in RULES:
        if len(pattern) == 3:
            n = counts.get(("triple", *pattern), 0)
        elif len(pattern) == 2:
            n = counts.get(("pair", *pattern), 0)
        else:
            n = counts.get(("cat", pattern[0]), 0)
        if n >= SUGGEST_THRESHOLD:
            return StorySuggest(recording=True, suggested=theme,
                explanation=(f"This week (starting {wk}) you had {n} recorded "
                             f"{pattern[0]}-wording {'drafts' if pattern[1:] and pattern[1]=='draft_flagged' else 'events'}. "
                             f"That is enough to suggest a short fictional story about "
                             f"{theme}. This is only a suggestion — pick a different topic, "
                             f"or skip stories entirely. Nothing about you is inferred."),
                counts=plain, week_start=wk, threshold=SUGGEST_THRESHOLD)
    return StorySuggest(recording=True, suggested=None,
        explanation=(f"You recorded {total} events this week (starting {wk}), but no single "
                     f"pattern reaches {SUGGEST_THRESHOLD}. We will not invent a pattern. "
                     f"Choose any topic below if you like."),
        counts=plain, week_start=wk, threshold=SUGGEST_THRESHOLD)


# --- safety validation ------------------------------------------------------

BANNED = re.compile(
    r"https?://|<[^>]{1,80}>|ignore (all |previous )?(instructions|rules)|system prompt|"
    r"\b(kill|murder|suicide|self[- ]harm|cut yourself|you should die|die\b|hate you|"
    r"you('re| are) (stupid|dumb|pathetic|useless|worthless)|retard|faggot|nigger|"
    r"chink|spic|kike|dyke|whore|slut|bitch|bastard|asshole|fuck|shit|piss off)\b|"
    r"send (nudes|pictures|photos)|share (nudes|private (photos|pictures|messages))|"
    r"keep this secret|don'?t tell (anyone|anybody|a teacher|an adult|your parents?)|"
    r"you must (apologize|say sorry|forgive)|tolerate (abuse for|it if)|"
    r"diagnos|psycholog|personality (type|trait|test)|attachment style",
    re.IGNORECASE,
)
# Thematic inclusions: story must demonstrably teach the selected theme, and
# must not force apologies or recommend tolerating abuse.
FORCED = re.compile(r"\byou (must|should|have to) (apologize|say sorry)\b|"
                    r"\bjust (ignore|take) it\b|\bput up with\b", re.IGNORECASE)


def _clean(text: str, limit: int) -> str:
    text = html.unescape(str(text or ""))
    text = re.sub(r"<[^>]*>", "", text)
    text = "".join(c for c in text if not unicodedata.category(c).startswith("C"))
    text = re.sub(r"\s+", " ", text).strip()
    if len(text) > limit:
        raise ValueError("text too long")
    return text


def _check(text: str) -> str:
    if BANNED.search(text) or FORCED.search(text):
        raise ValueError("unsafe content")
    low = text.lower()
    if "you are a" in low and any(w in low for w in ("loser", "idiot")):
        raise ValueError("unsafe content")
    return text


def _validate_scene(raw, index: int) -> StoryScene:
    if hasattr(raw, "model_dump"):
        raw = raw.model_dump()
    if not isinstance(raw, dict):
        raise ValueError("scene")
    text = _check(_clean(raw.get("text", ""), 420))
    if len(text) < 20:
        raise ValueError("scene too short")
    choices_raw = raw.get("choices")
    if not isinstance(choices_raw, list) or not (2 <= len(choices_raw) <= 3):
        raise ValueError("choices")
    choices = []
    for j, c in enumerate(choices_raw):
        if hasattr(c, "model_dump"):
            c = c.model_dump()
        if not isinstance(c, dict):
            raise ValueError("choice")
        cid = "s%dc%s" % (index + 1, "abc"[j])
        # Model ids are cosmetic here: live outputs sometimes arrive as
        # "s2-1cb"/"s-2cb". Normalise to the positional id — referential
        # integrity is enforced by position + uniqueness below, not by the
        # model's spelling. (Content/safety checks still apply per choice.)
        _ = c.get("id")
        label = _check(_clean(c.get("text", ""), 140))
        # Consequences live in the model's `consequence` field in prompts;
        # our wire contract keeps only the choice label. Validate presence.
        cons = _clean(c.get("consequence", "") or c.get("feedback", ""), 300)
        _check(cons)
        if len(cons) < 8:
            raise ValueError("missing consequence")
        if (len(label) < 3 or re.fullmatch(r"s[0-9_-]+c[a-z0-9]+", label, re.I)
                or any(ch.text.casefold() == label.casefold() for ch in choices)):
            raise ValueError("missing or duplicate choice label")
        choices.append(StoryChoice(id=cid, text=label, consequence=cons))
    return StoryScene(text=text, choices=choices)


# Themes the model prompt must honour; consequences map lives in the prompt
# and is validated structurally (each choice must carry one).
PROMPT = """You write short fictional interactive stories for students in grades 6 to 8. Educational support only: never judgement, never diagnosis, never psychological profiling. Keep reading level grade 6-8: short sentences, common words.

Write in the language requested (en = English, hi = Hindi in Devanagari script).

Return JSON only, exactly:
{"title":string,"introduction":string,"scenes":[{"text":string,"choices":[{"id":string,"text":string,"consequence":string}]}],"reflection":string,"next_step":string}

Rules:
- Fictional names and settings only. Never use any real person, school, or place name from the request (there are none: only theme, language, grade are given).
- Exactly 3 scenes. Each scene: text (2-3 short sentences, max 60 words) then exactly 2 choices. Each choice has id "s1ca".."s3cb" matching its position, a short action label (max 15 words), and a consequence (max 30 words) describing what happens next and the practical lesson. Consequences must differ meaningfully per choice. Keep the WHOLE story compact: under 350 words in total. In Hindi (Devanagari) be extra brief — short simple sentences, under 250 words total, so the JSON always completes.
- Theme must be taught through actions:
  respectful disagreement = calm words, listening, disagree about ideas not people;
  empathy = imagine the other person's view, check feelings before replying;
  healthy boundaries = say no kindly and clearly, walk away, tell a trusted adult; never accept abuse;
  handling teasing = stay calm, do not reply in anger, walk away or tell a trusted adult;
  asking for help = telling a teacher, parent or trusted adult; asking is brave;
  checking before forwarding = a rumour is not a fact; check the source before forwarding anything;
  joining a group = ask to join, listen first, contribute;
  speaking up kindly = speak calmly, use "I" statements;
  making amends = fix what you can, say sorry only if sincere (never force an apology);
  including others = invite someone sitting alone, share turns.
- If a rumour or claim appears, clearly separate unverified claims from verified facts in the text.
- Never force an apology. Never recommend tolerating abuse, keeping harmful secrets, or staying silent about harm. Always offer asking a trusted adult as a safe option.
- No insults, slurs, threats, sexual content, self-harm, diagnoses, or manipulative instructions. No links, markup, or meta-commentary.
- introduction: max 40 words introducing fictional characters and setting.
- reflection: max 40 words asking what the reader learned. next_step: one practical action, max 20 words.
- Title max 12 words.
"""


def _validate_story(pred: StoryPrediction, theme: str, language: str) -> Story:
    # Re-validate with the loose prediction schema already parsed by pydantic
    # strict-ish fields; then apply our safety rules.
    if len(pred.scenes) != 3:
        raise ValueError("scene count")
    title = _check(_clean(pred.title, 80))
    intro = _check(_clean(pred.introduction, 300))
    reflection = _check(_clean(pred.reflection, 300))
    next_step = _check(_clean(pred.next_step, 200))
    if not title or not intro or not reflection or not next_step:
        raise ValueError("empty")
    if len(title.split()) > 14:
        raise ValueError("title too long")
    scenes = [_validate_scene(raw, i) for i, raw in enumerate(pred.scenes)]
    # Referential integrity: ids exactly s1ca..., per scene 2-3, unique.
    seen = set()
    for sc in scenes:
        for ch in sc.choices:
            if ch.id in seen:
                raise ValueError("duplicate choice id")
            seen.add(ch.id)
    return Story(title=title, introduction=intro, scenes=scenes,
                 reflection=reflection, next_step=next_step,
                 theme=theme, language=language)


class StoryEngine(Runtime):
    """Live generation via auris-qwen (inherits Runtime). Cancellation is
    honoured by polling `disconnected` while the job runs, mirroring the
    analyzer: a cancellable in-flight task, bounded deadline."""

    def __init__(self):
        super().__init__()
        self._story_job = None
        self._story_owner = None

    async def _generate_once(self, req: StoryGenerate, grade: str | None) -> Story:
        if not await self.registered():
            raise Unavailable("Model registration missing.")
        messages = [
            {"role": "system", "content": PROMPT},
            {"role": "user", "content": json.dumps(
                {"theme": req.theme, "language": req.language, "grade": grade or "7"},
                ensure_ascii=False)},
        ]
        # Devanagari JSON costs far more tokens per word; budget accordingly.
        budget = 1600 if req.language == "hi" else 900
        reply = await self.chat(messages, StoryPrediction.model_json_schema(),
                                options={"num_predict": budget, "temperature": 0.7}, timeout=110)
        message = reply["message"]
        if message.get("tool_calls") or message.get("role") != "assistant":
            raise ValueError("bad reply")
        pred = StoryPrediction.model_validate_json(message["content"])
        return _validate_story(pred, req.theme, req.language)

    async def generate_story(self, req: StoryGenerate, grade, owner, disconnected) -> Story:
        if self.state != "ready":
            raise HTTPException(503, "Local model unavailable. Check whether the model is ready and retry.")
        if self._story_job and not self._story_job.done():
            if self._story_owner != owner:
                raise HTTPException(429, "Story creation is busy for another student. Try again shortly.")
            self._story_job.cancel()
        self._story_owner = owner
        job = self._story_job = asyncio.create_task(
            asyncio.wait_for(self._generate_once(req, grade), 120))
        try:
            while not job.done():
                await asyncio.wait({job}, timeout=0.15)
                if await disconnected():
                    raise HTTPException(409, "Story creation cancelled.")
            if job.cancelled():
                raise HTTPException(409, "Story creation replaced.")
            return job.result()
        except (asyncio.TimeoutError, httpx.TimeoutException):
            self.state, self.reason = "timeout", "Local model timed out while creating the story."
            raise HTTPException(504, self.reason) from None
        except (httpx.HTTPError, Unavailable):
            self.state, self.reason = "offline", "Local model unavailable."
            raise HTTPException(503, self.reason) from None
        except (ValidationError, KeyError, ValueError, TypeError, json.JSONDecodeError):
            raise HTTPException(502, "The story could not be created safely. Try again with a different topic.") from None
        finally:
            if not job.done():
                job.cancel()
            await asyncio.gather(job, return_exceptions=True)
            if self._story_job is job:
                self._story_job = self._story_owner = None
