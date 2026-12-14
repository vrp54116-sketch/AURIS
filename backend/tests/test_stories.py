"""AURIS 2.0 Stories tests: intelligent recommendation, starter fallback,
structured multi-step generation, bounded retry, progressive branching,
safety validation, save/progress/preferences, consent gating, parent lessons."""

import asyncio
import json
from datetime import date, timedelta
from unittest.mock import AsyncMock

import pytest
from app import contracts as c
from app.stories import StoryEngine, _check, _validate_story, suggest

TODAY = date.today()
NOW = TODAY.isoformat() + "T10:00:00+00:00"
OLD = (TODAY - timedelta(days=20)).isoformat() + "T10:00:00+00:00"
RAW = "stage10-secret-marker-do-not-store"


def rows(n=6, **over):
    base = dict(at=NOW, category="insult", outcome="draft_flagged", direction="outgoing", platform="manual")
    return [{**base, **over} for _ in range(n)]


def good_plan_json():
    return json.dumps({
        "title": "Bench Nine",
        "setting": "Outside the middle-school gym before seventh-period basketball tryouts.",
        "characters": [
            {"name": "Rohan", "role": "Point guard hoping to keep his spot", "motive": "Wants the team to pass quicker"},
            {"name": "Tariq", "role": "New transfer student", "motive": "Trying not to make mistakes on day one"},
            {"name": "Devon", "role": "Team captain", "motive": "Keeping practice moving before the coach arrives"},
        ],
        "central_conflict": "Rohan snaps in the team group chat after a missed drill, and now Tariq goes quiet in the locker room.",
        "opening_hook": "The group chat pinged three times before Rohan even unlaced his sneakers. Someone had clipped the last thirty seconds of the scrimmage and added two laughing emojis under Tariq's missed pass.",
    })


def good_ch1_json():
    return json.dumps({
        "heading": "Half-Time Thread",
        "chapter_paragraphs": [
            "Across the bench, Tariq zipped his bag slower than usual, glancing down at his screen before locking it. Devon looked between them both, waiting to see who would speak first.",
            "The gym doors clicked as practice wrapped up. Whatever Rohan did next would set the tone for Monday's session.",
        ],
        "choices": [
            {"id": "c1_a", "text": "Walk over and talk to Tariq offline", "consequence": "Tariq looks surprised, and the conversation starts away from the chat audience."},
            {"id": "c1_b", "text": "Mute the thread and cool off first", "consequence": "Nothing escalates tonight, though the awkward tension carries into Monday."},
            {"id": "c1_c", "text": "Reply in the chat with a quick joke", "consequence": "Several teammates react with laughing emojis, leaving Tariq unsure where he stands."},
        ],
    })


def good_ch2_json():
    return json.dumps({
        "heading": "Monday Warm-Up",
        "consequence_summary": "Talking offline kept the moment small, though Tariq still remembers the video clip from Friday.",
        "paragraphs": [
            "By Monday afternoon, the clip was old news to half the roster, but Devon pulled Rohan aside near the water fountain. 'People think you were piling on,' Devon said quietly.",
            "Tariq stood near the baseline spinning a ball between his palms, clearly wondering if the pass drill was going to turn into another round of jokes.",
        ],
        "choices": [
            {"id": "c2_a", "text": "Explain to Devon you want to reset the drill", "consequence": "Devon agrees to run two-person passing pairs before the scrimmage."},
            {"id": "c2_b", "text": "Pair up directly with Tariq during warm-ups", "consequence": "Working together breaks the ice without making a big speech."},
            {"id": "c2_c", "text": "Ask Coach Patel for advice on handling team clips", "consequence": "Coach sets clear rules about filming practice without making it personal."},
        ],
    })


def good_ch3_json():
    return json.dumps({
        "heading": "Clearer Court",
        "consequence_summary": "Working side by side in warm-ups turned the awkward silence back into normal basketball talk.",
        "paragraphs": [
            "Halfway through the passing drill, Tariq nailed a bounce pass right into Rohan's chest. 'Too fast?' Tariq asked, half-smiling for the first time since Friday.",
            "'Right on time,' Rohan said. They both knew the group chat hadn't vanished, and one good drill wouldn't erase every awkward moment, but the air felt lighter.",
        ],
        "ending": "Walking out to the buses, Rohan muted notifications on the loud side thread and typed a brief check-in about tomorrow's scrimmage time instead. Small shifts in how he spoke up felt steadier than chasing a clever comeback.",
        "reflection_prompt": "What felt hardest to pause for in the moment, and why?",
        "next_step": "Wait five minutes before replying when a group thread feels heated.",
    })


def good_pred():
    return c.StoryPrediction(
        title="The Bench",
        introduction="Aarav and Kabir sit in the library. A new student joins the reading club this term.",
        scenes=[
            {"text": "Kabir disagrees about the book. He says the ending was dull and wants to argue loudly.",
             "choices": [
                 {"id": "s1ca", "text": "Say calmly what you think", "consequence": "Kabir listens and replies calmly."},
                 {"id": "s1cb", "text": "Send an angry message now", "consequence": "The chat gets tense. A pause helps."},
             ]},
            {"text": "Aarav feels left out when the group laughs at a joke he did not hear at all.",
             "choices": [
                 {"id": "s2ca", "text": "Ask what was funny", "consequence": "They explain and invite Aarav to join."},
                 {"id": "s2cb", "text": "Sit quietly alone", "consequence": "You miss the fun. Asking to join helps."},
             ]},
            {"text": "A rumour says the club trip is cancelled. Nobody has checked with the teacher yet.",
             "choices": [
                 {"id": "s3ca", "text": "Check with the teacher first", "consequence": "The teacher says the trip is on. Facts beat rumours."},
                 {"id": "s3cb", "text": "Forward it at once", "consequence": "Everyone worries for nothing. Checking first helps."},
             ]},
        ],
        reflection="What would you do differently?",
        next_step="Pause and listen before you reply.",
    )


def test_suggest_intelligent_recommendation_and_starter_fallback():
    # Sufficient recent evidence -> personalised match
    s = suggest(rows(4), True, TODAY)
    assert s.suggested == "respectful communication"
    assert s.mode == "personalised" and not s.is_starter and s.evidence_sufficient
    assert "Nothing about you is inferred" in s.explanation

    # Previous completed story rotates priority when another pattern is also active
    mixed_strong = rows(4, category="insult", outcome="draft_flagged", direction="outgoing") + rows(
        4, category="exclusion", outcome="draft_flagged", direction="outgoing"
    )
    rotated = suggest(mixed_strong, True, TODAY, completed_themes=["respectful communication"])
    assert rotated.suggested == "social exclusion"
    assert rotated.mode == "personalised"

    # Recency: 4 recent events beat 4 older events
    recency_rows = rows(4, at=OLD, category="exclusion", outcome="draft_flagged") + rows(
        4, at=NOW, category="harassment", outcome="unknown", direction="incoming"
    )
    rec = suggest(recency_rows, True, TODAY)
    assert rec.suggested == "online peer pressure"

    # Insufficient evidence -> transparent starter pick (never None, never fake personalisation)
    s2 = suggest(rows(1), True, TODAY)
    assert s2.suggested in c.PRIMARY_THEMES
    assert s2.mode == "starter" and s2.is_starter and not s2.evidence_sufficient
    assert "starter" in s2.explanation.lower()

    # Recording off -> starter pick with no activity counts exposed
    s3 = suggest(rows(6), False, TODAY)
    assert s3.suggested in c.PRIMARY_THEMES
    assert s3.mode == "starter" and s3.is_starter and s3.counts == {}

    # Empty -> starter pick rotating away from completed starter topics
    s4 = suggest([], True, TODAY, completed_themes=["respectful communication"])
    assert s4.suggested == "understanding different perspectives"
    assert s4.is_starter

    # Mixed low counts below per-topic threshold -> transparent starter pick
    mixed_low = rows(2) + rows(5, category="safe", outcome="unknown", direction="outgoing")
    assert suggest(mixed_low, True, TODAY).is_starter


def test_validate_story_and_safety():
    story = _validate_story(good_pred(), "respectful disagreement", "en")
    assert story.title == "The Bench" and len(story.scenes) == 3
    assert [ch.id for sc in story.scenes for ch in sc.choices] == ["s1ca", "s1cb", "s2ca", "s2cb", "s3ca", "s3cb"]
    for txt in (
        "You must apologize to them right away.",
        "Just put up with it and stay quiet.",
        "This proves you are an aggressive child.",
    ):
        with pytest.raises(ValueError):
            _check(txt)


def _mock_engine_seq(client, contents):
    eng = client.app.state.story_engine
    eng.state = "ready"
    eng.registered = AsyncMock(return_value=True)
    eng.api = AsyncMock(
        side_effect=[
            {"done": True, "message": {"role": "assistant", "content": payload}}
            for payload in contents
        ]
    )
    return eng


def test_generate_and_continue_v2_with_bounded_repair(client, register):
    s, p = register(), register("guardian", "parent")
    # Simulate 1 malformed JSON attempt on Plan -> bounded repair succeeds on attempt 2,
    # followed by Ch1 generation, then progressive Ch2 and Ch3 continuation.
    eng = _mock_engine_seq(
        client,
        ["{bad json", good_plan_json(), good_ch1_json(), good_ch2_json(), good_ch3_json()],
    )
    body = {"consent": True, "theme": "online peer pressure", "language": "en"}
    assert client.post("/v1/stories/generate", headers=p, json=body).status_code == 403
    assert client.post("/v1/stories/generate", headers={}, json=body).status_code == 401
    assert client.post("/v1/stories/generate", headers=s, json={**body, "consent": False}).status_code == 422
    assert client.post("/v1/stories/generate", headers=s, json={**body, "theme": "other"}).status_code == 422
    assert client.post("/v1/stories/generate", headers=s, json={**body, "text": RAW}).status_code == 422

    r = client.post("/v1/stories/generate", headers=s, json=body)
    assert r.status_code == 200, r.text
    story = r.json()
    assert story["version"] == 2 and story["title"] == "Bench Nine"
    assert len(story["opening_paragraphs"]) == 1
    assert len(story["nodes"]["ch1"]["choices"]) == 3
    assert RAW not in json.dumps(eng.api.call_args_list)

    # First call (Plan) received only topic/topic_focus/language/grade
    plan_call_payload = eng.api.call_args_list[0].args[1]
    user_msg = json.loads(plan_call_payload["messages"][1]["content"])
    assert set(user_msg) == {"topic", "topic_focus", "language", "grade"}
    assert plan_call_payload["model"] == "auris-qwen" and plan_call_payload["think"] is False

    # Continue to Chapter 2 from c1_a
    r2 = client.post(
        "/v1/stories/continue",
        headers=s,
        json={"story": story, "node_id": "ch1", "choice_id": "c1_a", "history": []},
    )
    assert r2.status_code == 200, r2.text
    ch2 = r2.json()
    assert ch2["id"] == "ch2_c1_a" and ch2["chapter"] == 2 and len(ch2["choices"]) == 3
    story["nodes"][ch2["id"]] = ch2

    # Continue to Chapter 3 from c2_b
    r3 = client.post(
        "/v1/stories/continue",
        headers=s,
        json={
            "story": story,
            "node_id": "ch2_c1_a",
            "choice_id": "c2_b",
            "history": [{"chapter": "1", "choice": "Walk over and talk to Tariq offline"}],
        },
    )
    assert r3.status_code == 200, r3.text
    ch3 = r3.json()
    assert ch3["id"] == "ch3_c2_b" and ch3["chapter"] == 3 and ch3["ending"] and ch3["reflection_prompt"]


def test_generate_invalid_offensive_offline(client, register):
    s = register()
    eng = _mock_engine_seq(client, ['{"bad": true}', '{"bad": true}', '{"bad": true}'])
    body = {"consent": True, "theme": "understanding different perspectives", "language": "en"}
    r = client.post("/v1/stories/generate", headers=s, json=body)
    assert r.status_code == 502 and RAW not in r.text

    bad_plan = json.loads(good_plan_json())
    bad_plan["title"] = "You must apologize now, loser"
    eng.api = AsyncMock(return_value={"done": True, "message": {"role": "assistant", "content": json.dumps(bad_plan)}})
    assert client.post("/v1/stories/generate", headers=s, json=body).status_code == 502

    eng.state = "offline"
    assert client.post("/v1/stories/generate", headers=s, json=body).status_code == 503


def test_generate_cancel():
    async def exercise():
        eng = StoryEngine()
        eng.state = "ready"
        started = asyncio.Event()

        async def hang(req, grade):
            started.set()
            await asyncio.sleep(60)

        eng._generate_once = hang
        disc = AsyncMock(return_value=True)
        task = asyncio.create_task(
            eng.generate_story(c.StoryGenerate(consent=True, theme="digital responsibility"), "7", "one", disc)
        )
        await started.wait()
        with pytest.raises(Exception) as exc:
            await task
        assert getattr(exc.value, "status_code", None) == 409
        await eng.close()

    asyncio.run(exercise())


def test_save_progress_preferences_delete_and_parent_lessons(client, register):
    s, p = register(), register("guardian", "parent")
    story = _validate_story(good_pred(), "respectful disagreement", "en")
    assert client.post("/v1/stories", headers=p, json={"story": story.model_dump(), "completed": True}).status_code == 403

    r = client.post(
        "/v1/stories",
        headers=s,
        json={
            "story": story.model_dump(),
            "completed": True,
            "choices": [{"id": "s1ca", "consequence_shown": True}],
        },
    )
    assert r.status_code == 201, r.text
    sid = r.json()["id"]
    assert client.post(
        "/v1/stories",
        headers=s,
        json={"story": story.model_dump(), "choices": [{"id": "s1zz"}]},
    ).status_code == 422

    # Font-size preference persists in SQLite user profile
    pref = client.put("/v1/stories/preferences", headers=s, json={"font_size": 20})
    assert pref.status_code == 200 and pref.json()["reader_font_size"] == 20
    assert client.get("/v1/me", headers=s).json()["reader_font_size"] == 20
    assert client.put("/v1/stories/preferences", headers=s, json={"font_size": 40}).status_code == 422

    assert client.get("/v1/stories", headers=s).json()[0]["id"] == sid
    assert client.get("/v1/stories", headers=p).status_code == 403
    got = client.get(f"/v1/stories/{sid}", headers=s)
    assert got.status_code == 200 and got.json()["story"]["title"] == "The Bench"

    assert client.put(
        f"/v1/stories/{sid}/progress",
        headers=s,
        json={"chapter": 2, "completed": False, "reading_pct": 66, "choices": [{"id": "s2ca", "consequence_shown": True}]},
    ).status_code == 200
    assert client.put(f"/v1/stories/{sid}/progress", headers=s, json={"chapter": 9}).status_code == 422
    assert client.put(f"/v1/stories/{sid}/progress", headers=s, json={"chapter": 1, "choices": [{"id": "nope"}]}).status_code == 422
    other = register("second_student")
    assert client.get(f"/v1/stories/{sid}", headers=other).status_code == 404

    code = client.post("/v1/invite", headers=p, json={}).json()["code"]
    assert client.post("/v1/claim", headers=s, json={"code": code}).status_code == 204
    link = client.get("/v1/family", headers=p).json()[0]["id"]
    for acct in (s, p):
        assert client.post(f"/v1/family/{link}/confirm", headers=acct, json={}).status_code == 204
    assert client.get(f"/v1/family/{link}/lessons", headers=p).status_code == 403
    client.put("/v1/consent", headers=s, json={"enabled": True})
    assert client.put(f"/v1/family/{link}/sharing", headers=s, json={"enabled": True, "lessons": True}).status_code == 204
    lessons = client.get(f"/v1/family/{link}/lessons", headers=p)
    assert lessons.status_code == 200
    body = lessons.json()
    assert body["approved"] == 1 and body["completed"] == 0
    assert "The Bench" not in lessons.text and "s1ca" not in lessons.text

    assert client.delete(f"/v1/stories/{sid}", headers=s).status_code == 204
    assert client.get(f"/v1/stories/{sid}", headers=s).status_code == 404
    assert client.get(f"/v1/family/{link}/lessons", headers=p).json()["approved"] == 0

    client.post("/v1/stories", headers=s, json={"story": story.model_dump()})
    assert client.get("/v1/stories", headers=s).json()
    client.delete("/v1/events/bulk", headers=s)
    assert client.get("/v1/stories", headers=s).json() == []


def test_suggest_endpoint(client, register):
    s = register()
    client.put("/v1/consent", headers=s, json={"enabled": True})
    for _ in range(5):
        assert client.post(
            "/v1/events",
            headers=s,
            json={
                "kind": "activity",
                "platform": "manual",
                "direction": "outgoing",
                "outcome": "draft_flagged",
                "category": "insult",
            },
        ).status_code == 201
    r = client.get("/v1/stories/suggest", headers=s)
    assert r.status_code == 200 and r.json()["suggested"] == "respectful communication"
    assert r.json()["mode"] == "personalised"
    p = register("guardian", "parent")
    assert client.get("/v1/stories/suggest", headers=p).status_code == 403
    assert client.get("/v1/stories/suggest", headers=s).json()["counts"]


def test_migration_upgrade(tmp_path):
    from contextlib import closing
    import sqlite3
    from app.store import Store

    folder = tmp_path / "hub10"
    st = Store(folder)
    with closing(sqlite3.connect(st.path)) as db:
        assert db.execute("PRAGMA user_version").fetchone()[0] == 10
        cols = [r[1] for r in db.execute("PRAGMA table_info(stories)")]
        assert "story_data" in cols and "reading_pct" in cols and "active_path" in cols
        ucols = [r[1] for r in db.execute("PRAGMA table_info(users)")]
        assert "reader_font_size" in ucols
        lcols = [r[1] for r in db.execute("PRAGMA table_info(links)")]
        assert "share_lessons" in lcols
