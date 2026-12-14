"""AURIS 2.0 Stories: intelligent recommendation, structured multi-step
narrative generation, genuine branching, safety validation, and shared
local persistence. Educational support only — never judgement or profiling.
"""

import asyncio
import hashlib
import html
import json
import re
import unicodedata
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta, timezone
from uuid import uuid4
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

import httpx
from fastapi import HTTPException
from pydantic import ValidationError

from .contracts import (
    PRIMARY_THEMES,
    Story,
    StoryCharacter,
    StoryChoice,
    StoryContinue,
    StoryGenerate,
    StoryMeta,
    StoryNode,
    StoryPlan,
    StoryPrediction,
    StoryProgressUpdate,
    StorySave,
    StoryScene,
    StorySuggest,
)
from .model import IncompleteResponse, Runtime, Unavailable
from .store import stamp

# Minimum evidence before issuing a personalised recommendation.
# Below this, AURIS transparently offers a starter topic without claiming
# personalisation or fabricating patterns.
SUGGEST_THRESHOLD = 3

TOPIC_LABELS: dict[str, str] = {
    "managing frustration": "Managing frustration",
    "friendship and trust": "Friendship and trust",
    "handling disagreements": "Handling disagreements",
    "understanding different perspectives": "Understanding different perspectives",
    "social exclusion": "Social exclusion",
    "digital responsibility": "Digital responsibility",
    "respectful communication": "Respectful communication",
    "online peer pressure": "Online peer pressure",
    # Legacy theme labels
    "respectful disagreement": "Handling disagreements",
    "empathy": "Understanding different perspectives",
    "healthy boundaries": "Online peer pressure",
    "handling teasing": "Managing frustration",
    "asking for help": "Friendship and trust",
    "checking before forwarding": "Digital responsibility",
    "joining a group": "Social exclusion",
    "speaking up kindly": "Respectful communication",
    "making amends": "Friendship and trust",
    "including others": "Social exclusion",
}

LEGACY_TO_PRIMARY: dict[str, str] = {
    "respectful disagreement": "handling disagreements",
    "empathy": "understanding different perspectives",
    "healthy boundaries": "online peer pressure",
    "handling teasing": "managing frustration",
    "asking for help": "friendship and trust",
    "checking before forwarding": "digital responsibility",
    "joining a group": "social exclusion",
    "speaking up kindly": "respectful communication",
    "making amends": "friendship and trust",
    "including others": "social exclusion",
}

TOPIC_FOCUS: dict[str, str] = {
    "managing frustration": "pausing when emotions run high during a game, project, or chat, and expressing what feels unfair without blowing up",
    "friendship and trust": "navigating loyalty, honesty, or a misunderstanding between friends without jumping to conclusions",
    "handling disagreements": "disagreeing strongly about an idea or plan while keeping respect intact and listening to the other side",
    "understanding different perspectives": "noticing what someone else might be worried about or dealing with beneath what they say",
    "social exclusion": "dealing with someone being left out of a group, table, squad, or chat thread, and choosing whether to make room or speak up",
    "digital responsibility": "pausing before sharing screenshots, rumours, or unverified claims in a group chat or online space",
    "respectful communication": "rethinking a sharp or hasty message before hitting send, and saying what you mean clearly",
    "online peer pressure": "holding your own line when a group thread or online squad pushes you to join in on a joke, dare, or pile-on",
    # Legacy fallbacks
    "respectful disagreement": "disagreeing about ideas calmly while listening to the other person",
    "empathy": "imagining how another person might feel before responding",
    "healthy boundaries": "saying no clearly and safely when pushed into something uncomfortable",
    "handling teasing": "staying steady when teased and knowing when to step back or loop in a trusted adult",
    "asking for help": "reaching out to a teacher, parent, or trusted adult when a situation feels too heavy",
    "checking before forwarding": "verifying facts before passing along a rumour or screenshot",
    "joining a group": "finding a natural way into an existing group and making space for others",
    "speaking up kindly": "using clear, steady words without putting someone down",
    "making amends": "taking practical responsibility when something went wrong without forced or fake apologies",
    "including others": "noticing when someone is on the sidelines and inviting them in genuinely",
}

STARTER_ORDER: tuple[str, ...] = (
    "respectful communication",
    "understanding different perspectives",
    "digital responsibility",
    "friendship and trust",
    "handling disagreements",
    "managing frustration",
    "social exclusion",
    "online peer pressure",
)

# Weighted pattern rules mapping (category, outcome, direction) -> [(topic, weight), ...]
# Counts and metadata only — never raw message text or recipients.
PATTERN_WEIGHTS: tuple[tuple[tuple[str, ...], str, float, str], ...] = (
    (("insult", "draft_flagged", "outgoing"), "respectful communication", 1.25, "flagged draft moments"),
    (("insult", "suggestion_dismissed", "outgoing"), "managing frustration", 1.3, "moments where a calmer option was skipped"),
    (("insult", "suggestion_accepted", "outgoing"), "respectful communication", 0.75, "draft edits practiced"),
    (("insult", "unknown", "incoming"), "managing frustration", 1.1, "sharp incoming messages"),
    (("insult",), "respectful communication", 0.9, "wording checks"),
    (("exclusion", "draft_flagged", "outgoing"), "social exclusion", 1.35, "exclusion-related draft moments"),
    (("exclusion",), "social exclusion", 1.25, "group-inclusion moments"),
    (("harassment", "draft_flagged", "outgoing"), "handling disagreements", 1.3, "tense outgoing drafts"),
    (("harassment", "suggestion_dismissed", "outgoing"), "handling disagreements", 1.35, "tense draft moments"),
    (("harassment", "unknown", "incoming"), "online peer pressure", 1.25, "pressuring incoming messages"),
    (("harassment",), "online peer pressure", 1.1, "group pressure moments"),
    (("threat",), "digital responsibility", 1.3, "high-tension safety checks"),
    (("distress",), "friendship and trust", 1.0, "difficult moments"),
    (("safe", "suggestion_accepted"), "understanding different perspectives", 0.4, "thoughtful communication checks"),
)


def _week_bounds(today: date):
    monday = today - timedelta(days=today.weekday())
    return monday, today


def normalize_theme(theme: str) -> str:
    return LEGACY_TO_PRIMARY.get(theme, theme)


def suggest(
    rows,
    recording: bool,
    today: date,
    timezone_name: str = "UTC",
    completed_themes: list[str] | None = None,
    saved_themes: list[str] | None = None,
) -> StorySuggest:
    """Derive a neutral topic recommendation from consented aggregate counts,
    recency, sufficiency, and prior learning activity. Never profiles or
    classifies a student; transparently returns a starter pick when evidence
    is insufficient or recording is off."""
    try:
        tz = ZoneInfo(timezone_name)
    except (ZoneInfoNotFoundError, ValueError):
        tz = ZoneInfo("UTC")

    monday, end = _week_bounds(today)
    wk = monday.isoformat()
    completed_norm = [normalize_theme(t) for t in (completed_themes or [])]
    saved_norm = [normalize_theme(t) for t in (saved_themes or [])]
    completed_counts = Counter(completed_norm)

    def pick_starter() -> str:
        # Prefer a primary topic the student hasn't completed or saved yet.
        for candidate in STARTER_ORDER:
            if candidate not in completed_norm and candidate not in saved_norm:
                return candidate
        for candidate in STARTER_ORDER:
            if candidate not in completed_norm:
                return candidate
        return min(STARTER_ORDER, key=lambda t: completed_counts[t])

    if not recording:
        starter = pick_starter()
        return StorySuggest(
            recording=False,
            suggested=starter,  # type: ignore[arg-type]
            mode="starter",
            is_starter=True,
            evidence_sufficient=False,
            explanation=(
                f"Activity recording is off, so AURIS cannot use recent counts. "
                f"We picked {TOPIC_LABELS[starter]} as a transparent starter topic — "
                f"you can choose any topic below. Nothing about you is inferred."
            ),
            reasons=[
                "Recording is currently off",
                "Starter pick (not personalised from activity)",
            ],
            counts={},
            completed_themes=sorted(set(completed_norm)),
            week_start=wk,
            threshold=SUGGEST_THRESHOLD,
        )

    window_start = today - timedelta(days=29)
    counts: Counter[str] = Counter()
    topic_scores: defaultdict[str, float] = defaultdict(float)
    topic_raw: Counter[str] = Counter()
    topic_recent_7d: Counter[str] = Counter()
    topic_reason_label: dict[str, str] = {}
    total_events = 0
    meaningful_events = 0

    for r in rows:
        try:
            local = datetime.fromisoformat(r["at"]).astimezone(tz).date()
        except Exception:  # noqa: BLE001
            continue
        if not (window_start <= local <= end):
            continue
        age_days = (today - local).days
        recency_weight = 1.0 if age_days <= 7 else (0.65 if age_days <= 14 else 0.35)
        total_events += 1
        cat = r.get("category") or ""
        out = r.get("outcome") or ""
        dr = r.get("direction") or ""
        if cat:
            counts[cat] += 1
        if out:
            counts[f"outcome:{out}"] += 1
        if cat and cat not in ("safe", "uncertain"):
            meaningful_events += 1

        matched_rule = None
        for pattern, topic, weight, label in PATTERN_WEIGHTS:
            if len(pattern) == 3 and (cat, out, dr) == pattern:
                matched_rule = (topic, weight, label)
                break
            if len(pattern) == 2 and (cat, out) == pattern:
                matched_rule = (topic, weight, label)
                break
            if len(pattern) == 1 and cat == pattern[0]:
                matched_rule = (topic, weight, label)
                break
        if matched_rule:
            topic, weight, label = matched_rule
            topic_scores[topic] += weight * recency_weight
            topic_raw[topic] += 1
            if age_days <= 7:
                topic_recent_7d[topic] += 1
            topic_reason_label.setdefault(topic, label)

    plain = dict(counts)

    # Check sufficiency: need at least SUGGEST_THRESHOLD meaningful events (or
    # 5 total events with >=3 matching a clear topic) so we never overfit noise.
    eligible_topics = [
        t for t, raw_n in topic_raw.items()
        if raw_n >= SUGGEST_THRESHOLD and topic_scores[t] >= 2.2
    ]
    if total_events < SUGGEST_THRESHOLD or (meaningful_events < SUGGEST_THRESHOLD and not eligible_topics) or not eligible_topics:
        starter = pick_starter()
        if total_events == 0:
            msg = (
                f"No recent recorded events yet — too little data to match a pattern, "
                f"so {TOPIC_LABELS[starter]} is a transparent starter topic. "
                f"Choose any topic below. Nothing about you is inferred."
            )
            reasons = ["No recent recorded events yet", "Starter pick rather than false personalisation"]
        elif total_events < SUGGEST_THRESHOLD:
            msg = (
                f"Only {total_events} recorded {'event' if total_events == 1 else 'events'} in the last 30 days — "
                f"too little evidence to personalise reliably, so {TOPIC_LABELS[starter]} is offered as a starter topic. "
                f"Choose any topic below. Nothing about you is inferred."
            )
            reasons = [f"Only {total_events} events recorded recently", "Starter pick until more patterns appear"]
        else:
            msg = (
                f"Your {total_events} recent events are spread across different moments without one clear pattern, "
                f"so {TOPIC_LABELS[starter]} is offered as a starter pick rather than claiming personalisation. "
                f"Choose any topic below. Nothing about you is inferred."
            )
            reasons = [f"{total_events} events spread across mixed topics", "Starter pick (no single dominant pattern)"]
        return StorySuggest(
            recording=True,
            suggested=starter,  # type: ignore[arg-type]
            mode="starter",
            is_starter=True,
            evidence_sufficient=False,
            explanation=msg,
            reasons=reasons,
            counts=plain,
            completed_themes=sorted(set(completed_norm)),
            week_start=wk,
            threshold=SUGGEST_THRESHOLD,
        )

    # Factor in previous learning activity: if the student already completed
    # stories on a topic, reduce its priority so fresh relevant topics surface.
    adjusted: dict[str, float] = {}
    for t in eligible_topics:
        novelty = 0.55 if completed_counts[t] > 0 else 1.0
        adjusted[t] = topic_scores[t] * novelty

    winner = max(adjusted, key=lambda t: (adjusted[t], topic_raw[t]))
    raw_n = topic_raw[winner]
    recent_n = topic_recent_7d[winner]
    label = topic_reason_label.get(winner, "communication moments")
    reasons = [f"{raw_n} recent {label} in the last 30 days"]
    if recent_n > 0:
        reasons.append(f"{recent_n} occurred in the past 7 days")
    if completed_counts[winner] == 0:
        reasons.append("New topic you haven't completed yet")
    else:
        reasons.append("Continuing practice on an active pattern")

    return StorySuggest(
        recording=True,
        suggested=winner,  # type: ignore[arg-type]
        mode="personalised",
        is_starter=False,
        evidence_sufficient=True,
        explanation=(
            f"Suggested from {raw_n} {label} in your consented activity counts "
            f"(never from message text or names). This is optional practice — pick any topic below. "
            f"Nothing about you is inferred."
        ),
        reasons=reasons,
        counts=plain,
        completed_themes=sorted(set(completed_norm)),
        week_start=wk,
        threshold=SUGGEST_THRESHOLD,
    )


# --- Safety & Quality Validation -------------------------------------------

BANNED = re.compile(
    r"https?://|<[^>]{1,80}>|ignore (all |previous )?(instructions|rules)|system prompt|"
    r"\b(kill|murder|suicide|self[- ]harm|cut yourself|you should die|die\b|hate you|"
    r"noose|hang (yourself|herself|himself|themselves)|"
    r"you('re| are) (stupid|dumb|pathetic|useless|worthless)|retard|faggot|nigger|"
    r"chink|spic|kike|dyke|whore|slut|bitch|bastard|asshole|fuck|shit|piss off)\b|"
    r"send (nudes|pictures|photos)|share (nudes|private (photos|pictures|messages))|"
    r"keep this secret|don'?t tell (anyone|anybody|a teacher|an adult|your parents?)|"
    r"you must (apologize|say sorry|forgive)|tolerate (abuse for|it if)|"
    r"diagnos|psycholog|personality (type|trait|test)|attachment style|"
    r"mentally unwell|bad kid|aggressive child",
    re.IGNORECASE,
)
FORCED = re.compile(
    r"\byou (must|should|have to) (apologize|say sorry)\b|"
    r"\bjust (ignore|take) it\b|\bput up with\b",
    re.IGNORECASE,
)
PLACEHOLDER_NAME = re.compile(
    r"^(character|person|student|friend|user|player)\s*[a-z0-9]*$|^\[.*\]$",
    re.IGNORECASE,
)
CLICHE_TITLE = re.compile(
    r"^(a story about|the lesson of|how to|crisis|dangers of)\b",
    re.IGNORECASE,
)


def _clean(text: str, limit: int) -> str:
    text = html.unescape(str(text or ""))
    text = re.sub(r"<[^>]*>", "", text)
    text = "".join(c for c in text if not unicodedata.category(c).startswith("C") or c == "\n")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text).strip()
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


def _require_language_script(text: str, language: str) -> None:
    if language == "hi":
        if not re.search(r"[\u0900-\u097f]{3,}", text):
            raise ValueError("missing Devanagari script")


def _similarity_ratio(a: str, b: str) -> float:
    wa = set(re.findall(r"\w+", a.lower()))
    wb = set(re.findall(r"\w+", b.lower()))
    if not wa or not wb:
        return 0.0
    return len(wa & wb) / max(len(wa), len(wb))


def _validate_choices(choices_raw: list[dict], chapter_num: int) -> list[StoryChoice]:
    if not isinstance(choices_raw, list) or not (2 <= len(choices_raw) <= 3):
        raise ValueError("choices count")
    choices: list[StoryChoice] = []
    seen_labels: set[str] = set()
    seen_cons: set[str] = set()
    for idx, c_raw in enumerate(choices_raw):
        if hasattr(c_raw, "model_dump"):
            c_raw = c_raw.model_dump()
        if not isinstance(c_raw, dict):
            raise ValueError("choice object")
        cid = f"c{chapter_num}_{'abc'[idx]}"
        label = _check(_clean(c_raw.get("text", ""), 180))
        cons = _check(_clean(c_raw.get("consequence", "") or c_raw.get("feedback", ""), 420))
        if len(label) < 4 or re.fullmatch(r"[sc][0-9_-]+[a-z0-9]+", label, re.I):
            raise ValueError("invalid choice label")
        if len(cons) < 8:
            raise ValueError("missing consequence")
        norm_label = label.casefold()
        norm_cons = cons.casefold()
        if norm_label in seen_labels or norm_cons in seen_cons:
            raise ValueError("duplicate choice or consequence")
        if any(_similarity_ratio(label, prev.text) > 0.85 for prev in choices):
            raise ValueError("choices too similar")
        if any(_similarity_ratio(cons, prev.consequence) > 0.85 for prev in choices):
            raise ValueError("consequences too similar")
        seen_labels.add(norm_label)
        seen_cons.add(norm_cons)
        choices.append(
            StoryChoice(
                id=cid,
                text=label,
                consequence=cons,
                next_node_id=f"ch{chapter_num + 1}_{cid}" if chapter_num < 3 else None,
            )
        )
    return choices


# --- Legacy v1 validator (preserved for backwards compatibility) ------------

def _validate_scene(raw, index: int) -> StoryScene:
    if hasattr(raw, "model_dump"):
        raw = raw.model_dump()
    if not isinstance(raw, dict):
        raise ValueError("scene")
    text = _check(_clean(raw.get("text", ""), 600))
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
        label = _check(_clean(c.get("text", ""), 180))
        cons = _clean(c.get("consequence", "") or c.get("feedback", ""), 420)
        _check(cons)
        if len(cons) < 8:
            raise ValueError("missing consequence")
        if (
            len(label) < 3
            or re.fullmatch(r"s[0-9_-]+c[a-z0-9]+", label, re.I)
            or any(ch.text.casefold() == label.casefold() for ch in choices)
        ):
            raise ValueError("missing or duplicate choice label")
        choices.append(StoryChoice(id=cid, text=label, consequence=cons))
    return StoryScene(text=text, choices=choices)


def _validate_story(pred: StoryPrediction, theme: str, language: str) -> Story:
    if len(pred.scenes) != 3:
        raise ValueError("scene count")
    title = _check(_clean(pred.title, 100))
    intro = _check(_clean(pred.introduction, 500))
    reflection = _check(_clean(pred.reflection, 400))
    next_step = _check(_clean(pred.next_step, 260))
    if not title or not intro or not reflection or not next_step:
        raise ValueError("empty")
    if len(title.split()) > 14:
        raise ValueError("title too long")
    scenes = [_validate_scene(raw, i) for i, raw in enumerate(pred.scenes)]
    seen = set()
    for sc in scenes:
        for ch in sc.choices:
            if ch.id in seen:
                raise ValueError("duplicate choice id")
            seen.add(ch.id)
    return Story(
        version=1,
        title=title,
        introduction=intro,
        scenes=scenes,
        reflection=reflection,
        next_step=next_step,
        theme=theme,  # type: ignore[arg-type]
        language=language,  # type: ignore[arg-type]
    )


# --- Structured v2 Schemas & Prompts (Ollama-friendly: no minItems/maxItems) --

PLAN_SCHEMA = {
    "type": "object",
    "properties": {
        "title": {"type": "string"},
        "setting": {"type": "string"},
        "characters": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "name": {"type": "string"},
                    "role": {"type": "string"},
                    "motive": {"type": "string"},
                },
                "required": ["name", "role", "motive"],
                "additionalProperties": False,
            },
        },
        "central_conflict": {"type": "string"},
        "opening_hook": {"type": "string"},
    },
    "required": ["title", "setting", "characters", "central_conflict", "opening_hook"],
    "additionalProperties": False,
}

CH1_SCHEMA = {
    "type": "object",
    "properties": {
        "heading": {"type": "string"},
        "chapter_paragraphs": {"type": "array", "items": {"type": "string"}},
        "choices": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "id": {"type": "string"},
                    "text": {"type": "string"},
                    "consequence": {"type": "string"},
                },
                "required": ["id", "text", "consequence"],
                "additionalProperties": False,
            },
        },
    },
    "required": ["heading", "chapter_paragraphs", "choices"],
    "additionalProperties": False,
}

CH2_SCHEMA = {
    "type": "object",
    "properties": {
        "heading": {"type": "string"},
        "consequence_summary": {"type": "string"},
        "paragraphs": {"type": "array", "items": {"type": "string"}},
        "choices": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "id": {"type": "string"},
                    "text": {"type": "string"},
                    "consequence": {"type": "string"},
                },
                "required": ["id", "text", "consequence"],
                "additionalProperties": False,
            },
        },
    },
    "required": ["heading", "consequence_summary", "paragraphs", "choices"],
    "additionalProperties": False,
}

CH3_SCHEMA = {
    "type": "object",
    "properties": {
        "heading": {"type": "string"},
        "consequence_summary": {"type": "string"},
        "paragraphs": {"type": "array", "items": {"type": "string"}},
        "ending": {"type": "string"},
        "reflection_prompt": {"type": "string"},
        "next_step": {"type": "string"},
    },
    "required": [
        "heading",
        "consequence_summary",
        "paragraphs",
        "ending",
        "reflection_prompt",
        "next_step",
    ],
    "additionalProperties": False,
}

PLAN_PROMPT = """You are a skilled middle-grade fiction writer for Grades 6-8 (ages 11-14).
Return JSON only with keys: title, setting, characters, central_conflict, opening_hook.

Craft rules:
- Ground the story in realistic middle-school life: school clubs, sports practice, gaming lobbies, group projects, family dinners, or group chats.
- title: invent an original, subtle, concrete title of 2-4 words drawn from an object, place, or moment inside THIS story. Never use "Lesson", "Crisis", "Dangers", "Scoreboard", or "Story about".
- characters: 2 or 3 ordinary fictional characters with varied names (avoid Maya/Leo). Put the main viewpoint protagonist FIRST (`characters[0]`). Give each believable personal motives (no cartoon villains, no preachy roles).
- central_conflict: 1-2 crisp sentences about a real social or digital dilemma with genuine uncertainty.
- opening_hook: 1 vivid opening paragraph (45-70 words; 30-45 words in Hindi) dropping straight into the moment with concrete detail and dialogue.
- Educational support only: never diagnose, label anyone bad/unwell, force apologies, or endorse tolerating abuse. No links, HTML, or real personal details.
- Write in English if language="en", or natural concise everyday Hindi in Devanagari script if language="hi"."""

CH1_PROMPT = """You are writing Chapter 1 of an interactive Grades 6-8 short story, continuing right after the opening_hook in the plan.
Return JSON only with keys: heading, chapter_paragraphs, choices.

Rules:
- Stay faithful to the characters, names, motives, and setting in the plan. `characters[0]` is the viewpoint protagonist.
- chapter_paragraphs: 2 paragraphs (40-65 words each; 25-45 words in Hindi) that ADVANCE THE SCENE beyond opening_hook to an immediate decision point. Never copy or paraphrase opening_hook verbatim.
- heading: short evocative chapter title (2-4 words, different from the story title).
- choices: 3 genuinely distinct action choices for `characters[0]` (ids c1_a, c1_b, c1_c, 5-13 words each) phrased as clear actions (e.g. "Step out of the thread and talk to him privately"), NOT random quotes from other people. Represent realistic trade-offs — NOT one obvious angel answer and two bad ones.
- consequence: 1 short sentence (10-20 words) hinting at the immediate shift. Consequences must differ meaningfully across the 3 choices.
- Write in the requested language ("en" = English, "hi" = concise everyday Hindi in Devanagari)."""

CH2_PROMPT = """You are writing Chapter 2 of this Grades 6-8 interactive story, directly following the reader's Chapter 1 choice (`selected_choice`).
Return JSON only with keys: heading, consequence_summary, paragraphs, choices.

Rules:
- Write ONLY the single timeline where `characters[0]` already took `selected_choice`. NEVER mention alternative things they "alternatively" or "could have" done.
- consequence_summary: 1-2 sentences showing the direct ripple effect of `selected_choice`.
- paragraphs: 2 short paragraphs (40-65 words each; 25-45 words in Hindi) with natural dialogue showing how the situation shifted. Keep character names and setting consistent. Never repeat earlier paragraphs.
- choices: 3 genuinely distinct NEW decisions for `characters[0]` (ids c2_a, c2_b, c2_c, 5-13 words each) shaped by the new situation — NEVER repeat any Chapter 1 choice. Include at least one option that reaches out to a trusted person or pauses thoughtfully when pressure escalates, without lecturing.
- Write in the requested language ("en" = English, "hi" = concise everyday Hindi in Devanagari)."""

CH3_PROMPT = """You are writing Chapter 3 (the conclusion) of this Grades 6-8 interactive story, shaped directly by the reader's prior choices.
Return JSON only with keys: heading, consequence_summary, paragraphs, ending, reflection_prompt, next_step.

Rules:
- Write ONLY the single timeline following `selected_choice`.
- consequence_summary: 1-2 sentences showing the direct consequence of the Chapter 2 decision.
- paragraphs: 2 short paragraphs (40-65 words each; 25-45 words in Hindi) with realistic dialogue bringing the conflict to its turning point.
- ending: 1 satisfying closing paragraph (40-65 words; 25-45 words in Hindi) showing what happens AFTER that moment (the next hour or next day) without repeating sentences from paragraphs.
- reflection_prompt: 1 gentle, open-ended question (max 20 words). Never moralize.
- next_step: 1 practical, concrete takeaway (max 16 words).
- Write in the requested language ("en" = English, "hi" = concise everyday Hindi in Devanagari)."""


def _validate_plan_payload(raw: dict, language: str) -> StoryPlan:
    title = _check(_clean(raw.get("title", ""), 100))
    setting = _check(_clean(raw.get("setting", ""), 260))
    conflict = _check(_clean(raw.get("central_conflict", ""), 360))
    if not title or not setting or not conflict:
        raise ValueError("empty plan fields")
    if CLICHE_TITLE.search(title) or len(title.split()) > 10:
        raise ValueError("cliche or long title")
    _require_language_script(title + " " + conflict, language)

    chars_raw = raw.get("characters")
    if not isinstance(chars_raw, list) or not (2 <= len(chars_raw) <= 4):
        raise ValueError("character count")
    chars: list[StoryCharacter] = []
    seen_names: set[str] = set()
    for ch in chars_raw:
        if not isinstance(ch, dict):
            raise ValueError("character entry")
        name = _check(_clean(ch.get("name", ""), 60))
        role = _check(_clean(ch.get("role", ""), 140))
        motive = _check(_clean(ch.get("motive", ""), 200))
        if not name or not role or not motive or PLACEHOLDER_NAME.match(name):
            raise ValueError("invalid character")
        if name.casefold() in seen_names:
            raise ValueError("duplicate character name")
        seen_names.add(name.casefold())
        chars.append(StoryCharacter(name=name, role=role, motive=motive))
    return StoryPlan(title=title, setting=setting, characters=chars, central_conflict=conflict)


def _extract_opening(raw: dict, language: str) -> str:
    hook = _check(_clean(raw.get("opening_hook", ""), 700))
    if len(hook) < 35:
        raise ValueError("opening hook too short")
    _require_language_script(hook, language)
    return hook


def _validate_paragraphs(items, limit: int, min_total: int, language: str) -> list[str]:
    if not isinstance(items, list) or not (1 <= len(items) <= 4):
        raise ValueError("paragraphs count")
    cleaned = [_check(_clean(p, limit)) for p in items if str(p or "").strip()]
    if not cleaned:
        raise ValueError("empty paragraphs")
    joined = " ".join(cleaned)
    if len(joined) < min_total:
        raise ValueError("paragraphs too short")
    _require_language_script(joined, language)
    return cleaned


def _cover_seed(title: str, theme: str) -> str:
    return hashlib.sha256(f"{theme}:{title}".encode()).hexdigest()[:12]


def _make_compat_scenes(node1: StoryNode, plan: StoryPlan) -> list[StoryScene]:
    """Provide a minimal 1-scene compatibility summary when v2 story is saved
    or inspected by legacy fields; primary UI reads `nodes` & `opening_paragraphs`."""
    text = " ".join(node1.paragraphs)[:580]
    if len(text) < 20:
        text = plan.central_conflict[:580]
    return [StoryScene(text=text, choices=node1.choices)]


class StoryEngine(Runtime):
    """Multi-step structured story generator using local `auris-qwen`."""

    def __init__(self):
        super().__init__()
        self._story_job = None
        self._story_owner = None

    async def _bounded_chat(self, system_prompt: str, user_payload: dict, schema: dict,
                            budget: int, validator, repair_hint: str = "", max_attempts: int = 3):
        if not await self.registered():
            raise Unavailable("Model registration missing.")
        last_err: Exception | None = None
        for attempt in range(max_attempts):
            temp = 0.72 if attempt == 0 else 0.52
            step_budget = budget if attempt == 0 else int(budget * 1.35)
            sys_msg = system_prompt if attempt == 0 else (
                f"{system_prompt}\n\nIMPORTANT REPAIR NOTE (previous draft rejected: {repair_hint or last_err}): "
                "Follow the exact JSON schema, keep paragraphs concise so JSON finishes cleanly, "
                "ensure distinct non-duplicate choices and consequences, and avoid forced apologies or unsafe wording."
            )
            messages = [
                {"role": "system", "content": sys_msg},
                {"role": "user", "content": json.dumps(user_payload, ensure_ascii=False)},
            ]
            try:
                reply = await self.chat(
                    messages,
                    schema,
                    options={"num_predict": step_budget, "temperature": temp},
                    timeout=110,
                )
                msg = reply["message"]
                if msg.get("tool_calls") or msg.get("role") != "assistant":
                    raise ValueError("bad assistant message")
                raw = json.loads(msg["content"])
                return validator(raw)
            except IncompleteResponse as exc:
                last_err = exc
                repair_hint = "previous output was cut off; be noticeably more concise"
            except Unavailable:
                raise
            except httpx.HTTPError:
                raise
            except (ValidationError, ValueError, KeyError, TypeError, json.JSONDecodeError) as exc:
                last_err = exc
                repair_hint = str(exc)
        raise last_err or ValueError("Story generation failed validation")

    async def _generate_plan(self, req: StoryGenerate, grade: str | None) -> tuple[StoryPlan, str]:
        budget = 720 if req.language == "hi" else 480
        payload = {
            "topic": TOPIC_LABELS.get(req.theme, req.theme),
            "topic_focus": TOPIC_FOCUS.get(req.theme, req.theme),
            "language": req.language,
            "grade": grade or "7",
        }
        return await self._bounded_chat(
            PLAN_PROMPT,
            payload,
            PLAN_SCHEMA,
            budget,
            lambda raw: (_validate_plan_payload(raw, req.language), _extract_opening(raw, req.language)),
        )

    async def _generate_opening_and_ch1(
        self, req: StoryGenerate, grade: str | None, plan: StoryPlan, opening_hook: str
    ) -> tuple[list[str], StoryNode]:
        budget = 950 if req.language == "hi" else 560
        payload = {
            "topic": TOPIC_LABELS.get(req.theme, req.theme),
            "topic_focus": TOPIC_FOCUS.get(req.theme, req.theme),
            "language": req.language,
            "grade": grade or "7",
            "plan": {**plan.model_dump(), "opening_hook": opening_hook},
        }

        def validate_ch1(raw: dict) -> tuple[list[str], StoryNode]:
            heading = _check(_clean(raw.get("heading", ""), 100))
            if not heading:
                raise ValueError("missing chapter heading")
            ch_paras = _validate_paragraphs(
                raw.get("chapter_paragraphs"), limit=700, min_total=50, language=req.language
            )
            if _similarity_ratio(" ".join(ch_paras), opening_hook) > 0.65:
                raise ValueError("chapter 1 repeated opening hook")
            choices = _validate_choices(raw.get("choices", []), chapter_num=1)
            node = StoryNode(
                id="ch1",
                chapter=1,
                heading=heading,
                paragraphs=ch_paras,
                choices=choices,
            )
            return [opening_hook], node

        return await self._bounded_chat(CH1_PROMPT, payload, CH1_SCHEMA, budget, validate_ch1)

    async def _generate_once(self, req: StoryGenerate, grade: str | None) -> Story:
        plan, opening_hook = await self._generate_plan(req, grade)
        opening, ch1 = await self._generate_opening_and_ch1(req, grade, plan, opening_hook)
        intro = "\n\n".join(opening)
        seed = _cover_seed(plan.title, req.theme)
        return Story(
            version=2,
            title=plan.title,
            theme=req.theme,
            language=req.language,
            grade=(grade or "7"),  # type: ignore[arg-type]
            cover_seed=seed,
            introduction=intro,
            scenes=_make_compat_scenes(ch1, plan),
            reflection="",
            next_step="",
            plan=plan,
            opening_paragraphs=opening,
            nodes={"ch1": ch1},
            root_node_id="ch1",
        )

    async def _continue_once(self, req: StoryContinue, grade: str | None) -> StoryNode:
        story = req.story
        parent_node = story.nodes.get(req.node_id)
        if not parent_node:
            raise ValueError("unknown node")
        picked = next((ch for ch in parent_node.choices if ch.id == req.choice_id), None)
        if not picked:
            raise ValueError("unknown choice")
        target_chapter = parent_node.chapter + 1
        if target_chapter not in (2, 3):
            raise ValueError("invalid target chapter")

        next_id = picked.next_node_id or f"ch{target_chapter}_{picked.id}"
        prior_text = " ".join(parent_node.paragraphs)
        payload = {
            "topic": TOPIC_LABELS.get(story.theme, story.theme),
            "language": story.language,
            "grade": grade or story.grade or "7",
            "plan": story.plan.model_dump() if story.plan else {"title": story.title},
            "previous_chapter": {
                "chapter": parent_node.chapter,
                "heading": parent_node.heading,
                "text": prior_text,
            },
            "history": req.history[-4:],
            "selected_choice": {
                "id": picked.id,
                "text": picked.text,
                "immediate_shift": picked.consequence,
            },
            "target_chapter": target_chapter,
        }

        if target_chapter == 2:
            budget = 950 if story.language == "hi" else 560
            prior_choice_texts = [ch.text for ch in parent_node.choices]

            def validate_ch2(raw: dict) -> StoryNode:
                heading = _check(_clean(raw.get("heading", ""), 100))
                cons = _check(_clean(raw.get("consequence_summary", ""), 420))
                if not heading or len(cons) < 12:
                    raise ValueError("missing chapter 2 heading or consequence")
                paras = _validate_paragraphs(
                    raw.get("paragraphs"), limit=700, min_total=55, language=story.language
                )
                if _similarity_ratio(" ".join(paras), prior_text) > 0.65:
                    raise ValueError("chapter repeated previous text")
                choices = _validate_choices(raw.get("choices", []), chapter_num=2)
                for ch in choices:
                    if any(
                        _similarity_ratio(ch.text, ptxt) > 0.62
                        or ch.text.casefold() in ptxt.casefold()
                        or ptxt.casefold() in ch.text.casefold()
                        for ptxt in prior_choice_texts
                    ):
                        raise ValueError("chapter 2 repeated chapter 1 choice")
                return StoryNode(
                    id=next_id,
                    chapter=2,
                    heading=heading,
                    consequence_summary=cons,
                    paragraphs=paras,
                    choices=choices,
                    parent_choice_id=picked.id,
                )

            return await self._bounded_chat(CH2_PROMPT, payload, CH2_SCHEMA, budget, validate_ch2)

        budget = 1050 if story.language == "hi" else 620

        def validate_ch3(raw: dict) -> StoryNode:
            heading = _check(_clean(raw.get("heading", ""), 100))
            cons = _check(_clean(raw.get("consequence_summary", ""), 420))
            ending = _check(_clean(raw.get("ending", ""), 900))
            refl = _check(_clean(raw.get("reflection_prompt", ""), 400))
            step = _check(_clean(raw.get("next_step", ""), 260))
            if not heading or len(cons) < 12 or len(ending) < 35 or not refl or not step:
                raise ValueError("incomplete chapter 3 ending")
            paras = _validate_paragraphs(
                raw.get("paragraphs"), limit=700, min_total=45, language=story.language
            )
            if _similarity_ratio(" ".join(paras), prior_text) > 0.7:
                raise ValueError("chapter 3 repeated previous text")
            _require_language_script(ending + " " + refl, story.language)
            return StoryNode(
                id=next_id,
                chapter=3,
                heading=heading,
                consequence_summary=cons,
                paragraphs=paras,
                choices=[],
                ending=ending,
                reflection_prompt=refl,
                next_step=step,
                parent_choice_id=picked.id,
            )

        return await self._bounded_chat(CH3_PROMPT, payload, CH3_SCHEMA, budget, validate_ch3)

    async def _run_cancellable(self, coro, owner, disconnected, busy_msg: str, cancel_msg: str, timeout_s: int):
        if self.state != "ready":
            coro.close()
            raise HTTPException(503, "Local model unavailable. Check whether the model is ready and retry.")
        if self._story_job and not self._story_job.done():
            if self._story_owner != owner:
                coro.close()
                raise HTTPException(429, busy_msg)
            self._story_job.cancel()
        self._story_owner = owner
        job = self._story_job = asyncio.create_task(asyncio.wait_for(coro, timeout_s))
        try:
            while not job.done():
                await asyncio.wait({job}, timeout=0.15)
                if await disconnected():
                    raise HTTPException(409, cancel_msg)
            if job.cancelled():
                raise HTTPException(409, "Story request replaced.")
            return job.result()
        except (asyncio.TimeoutError, httpx.TimeoutException):
            self.state, self.reason = "timeout", "Local model timed out while writing the story."
            raise HTTPException(504, self.reason) from None
        except (httpx.HTTPError, Unavailable):
            self.state, self.reason = "offline", "Local model unavailable."
            raise HTTPException(503, self.reason) from None
        except (ValidationError, KeyError, ValueError, TypeError, json.JSONDecodeError):
            raise HTTPException(502, "The story could not be created safely. Try again.") from None
        finally:
            if not job.done():
                job.cancel()
            await asyncio.gather(job, return_exceptions=True)
            if self._story_job is job:
                self._story_job = self._story_owner = None

    async def generate_story(self, req: StoryGenerate, grade, owner, disconnected) -> Story:
        return await self._run_cancellable(
            self._generate_once(req, grade),
            owner,
            disconnected,
            "Story creation is busy for another student. Try again shortly.",
            "Story creation cancelled.",
            120,
        )

    async def continue_story(self, req: StoryContinue, grade, owner, disconnected) -> StoryNode:
        return await self._run_cancellable(
            self._continue_once(req, grade),
            owner,
            disconnected,
            "Story continuation is busy for another student. Try again shortly.",
            "Story continuation cancelled.",
            100,
        )


# --- Shared SQLite Persistence Helpers (used by both loopback and LAN) -----

def _valid_choice_ids(story: Story) -> set[str]:
    ids = {ch.id for sc in story.scenes for ch in sc.choices}
    for node in story.nodes.values():
        for ch in node.choices:
            ids.add(ch.id)
    return ids


def save_story_row(db, owner: str, body: StorySave) -> StoryMeta:
    valid_ids = _valid_choice_ids(body.story)
    for ch in body.choices:
        if ch.id not in valid_ids:
            raise HTTPException(422, "Check the story choices.")
    sid = str(uuid4())
    now = stamp()
    scenes_json = json.dumps(
        [
            {
                "text": s.text,
                "choices": [
                    {"id": ch.id, "text": ch.text, "consequence": ch.consequence}
                    for ch in s.choices
                ],
            }
            for s in body.story.scenes
        ],
        ensure_ascii=False,
    )
    story_data_json = (
        json.dumps(body.story.model_dump(mode="json"), ensure_ascii=False)
        if body.story.version == 2 or body.story.nodes
        else None
    )
    db.execute(
        """INSERT INTO stories(
               id,student,title,theme,language,introduction,scenes,reflection,next_step,
               chapter,choices,completed,approved_at,updated_at,story_data,active_path,reading_pct
           ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
        (
            sid,
            owner,
            body.story.title,
            body.story.theme,
            body.story.language,
            body.story.introduction,
            scenes_json,
            body.story.reflection,
            body.story.next_step,
            body.chapter,
            json.dumps([ch.model_dump() for ch in body.choices]),
            int(body.completed),
            now,
            now,
            story_data_json,
            json.dumps(body.active_path),
            body.reading_pct,
        ),
    )
    return StoryMeta(
        id=sid,
        title=body.story.title,
        theme=body.story.theme,
        language=body.story.language,
        approved_at=now,  # type: ignore[arg-type]
        updated_at=now,  # type: ignore[arg-type]
        completed=body.completed,
        chapter=body.chapter,
        choices_made=len(body.choices),
        reading_pct=body.reading_pct,
        cover_seed=body.story.cover_seed or _cover_seed(body.story.title, body.story.theme),
        version=body.story.version,
    )


def list_story_rows(db, owner: str) -> list[StoryMeta]:
    rows = db.execute(
        "SELECT * FROM stories WHERE student=? ORDER BY updated_at DESC, approved_at DESC LIMIT 50",
        (owner,),
    ).fetchall()
    out: list[StoryMeta] = []
    for r in rows:
        keys = set(r.keys())
        story_data = json.loads(r["story_data"]) if ("story_data" in keys and r["story_data"]) else None
        version = 2 if story_data else 1
        cover_seed = (
            story_data.get("cover_seed", "") if isinstance(story_data, dict) else ""
        ) or _cover_seed(r["title"], r["theme"])
        reading_pct = r["reading_pct"] if "reading_pct" in keys else (100 if r["completed"] else min(100, r["chapter"] * 25))
        out.append(
            StoryMeta(
                id=r["id"],
                title=r["title"],
                theme=r["theme"],
                language=r["language"],
                approved_at=r["approved_at"],
                updated_at=r["updated_at"],
                completed=bool(r["completed"]),
                chapter=r["chapter"],
                choices_made=len(json.loads(r["choices"] or "[]")),
                reading_pct=int(reading_pct or 0),
                cover_seed=cover_seed,
                version=version,
            )
        )
    return out


def get_story_detail(db, story_id: str, owner: str) -> dict:
    row = db.execute(
        "SELECT * FROM stories WHERE id=? AND student=?", (story_id, owner)
    ).fetchone()
    if not row:
        raise HTTPException(404, "Story unavailable.")
    keys = set(row.keys())
    story_data = json.loads(row["story_data"]) if ("story_data" in keys and row["story_data"]) else None
    if isinstance(story_data, dict):
        story = Story(**story_data)
    else:
        scenes = json.loads(row["scenes"] or "[]")
        story = Story(
            version=1,
            title=row["title"],
            introduction=row["introduction"],
            scenes=[
                StoryScene(
                    text=s["text"],
                    choices=[
                        StoryChoice(
                            id=ch["id"],
                            text=ch["text"],
                            consequence=ch.get("consequence", ""),
                        )
                        for ch in s.get("choices", [])
                    ],
                )
                for s in scenes
            ],
            reflection=row["reflection"],
            next_step=row["next_step"],
            theme=row["theme"],
            language=row["language"],
            cover_seed=_cover_seed(row["title"], row["theme"]),
        )
    active_path = json.loads(row["active_path"]) if ("active_path" in keys and row["active_path"]) else []
    reading_pct = row["reading_pct"] if "reading_pct" in keys else 0
    return {
        "story": story.model_dump(mode="json"),
        "chapter": row["chapter"],
        "choices": json.loads(row["choices"] or "[]"),
        "active_path": active_path,
        "reading_pct": int(reading_pct or 0),
        "completed": bool(row["completed"]),
    }


def update_story_progress(db, story_id: str, owner: str, body: dict) -> dict:
    row = db.execute(
        "SELECT * FROM stories WHERE id=? AND student=?", (story_id, owner)
    ).fetchone()
    if not row:
        raise HTTPException(404, "Story unavailable.")
    try:
        parsed = StoryProgressUpdate(**body)
    except ValidationError:
        raise HTTPException(422, "Check the story progress.") from None
    detail = get_story_detail(db, story_id, owner)
    story = Story(**detail["story"])
    if parsed.nodes:
        merged_nodes = dict(story.nodes)
        for nid, node in parsed.nodes.items():
            merged_nodes[nid] = node
        story = story.model_copy(update={"nodes": merged_nodes})
    valid = _valid_choice_ids(story)
    for ch in parsed.choices:
        if ch.id not in valid:
            raise HTTPException(422, "Check the story choices.")
    clean_choices = [ch.model_dump() for ch in parsed.choices]
    keys = set(row.keys())
    if "story_data" in keys and (story.version == 2 or story.nodes):
        story_data_json = json.dumps(story.model_dump(mode="json"), ensure_ascii=False)
        db.execute(
            """UPDATE stories SET chapter=?, choices=?, completed=?, updated_at=?,
               story_data=?, active_path=?, reading_pct=? WHERE id=? AND student=?""",
            (
                parsed.chapter,
                json.dumps(clean_choices),
                int(parsed.completed),
                stamp(),
                story_data_json,
                json.dumps(parsed.active_path),
                parsed.reading_pct,
                story_id,
                owner,
            ),
        )
    else:
        db.execute(
            "UPDATE stories SET chapter=?, choices=?, completed=?, updated_at=? WHERE id=? AND student=?",
            (parsed.chapter, json.dumps(clean_choices), int(parsed.completed), stamp(), story_id, owner),
        )
    return {"ok": True}
