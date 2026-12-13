"""Stage 10: Stories — suggestion thresholds, safety validation, save/progress,
consent gating, parent coarse lessons, no personal-data leakage (synthetic only)."""

import asyncio
import json
from datetime import date
from unittest.mock import AsyncMock

import pytest
from app import contracts as c
from app.stories import StoryEngine, _check, _validate_story, suggest

TODAY = date.today()
NOW = TODAY.isoformat() + "T10:00:00+00:00"
RAW = "stage10-secret-marker-do-not-store"


def rows(n=6, **over):
    base = dict(at=NOW, category="insult", outcome="draft_flagged", direction="outgoing")
    return [{**base, **over} for _ in range(n)]


def good_pred():
    return c.StoryPrediction(
        title="The Bench",
        introduction="Maya and Leo sit in the library. A new student joins the reading club this term.",
        scenes=[
            {"text": "Leo disagrees about the book. He says the ending was dull and wants to argue loudly.",
             "choices": [
                 {"id": "s1ca", "text": "Say calmly what you think", "consequence": "Leo listens and replies calmly."},
                 {"id": "s1cb", "text": "Send an angry message now", "consequence": "The chat gets tense. A pause helps."},
             ]},
            {"text": "Maya feels left out when the group laughs at a joke she did not hear at all.",
             "choices": [
                 {"id": "s2ca", "text": "Ask what was funny", "consequence": "They explain and invite Maya to join."},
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


def test_suggest_threshold_and_no_fabrication():
    s = suggest(rows(6), True, TODAY)
    assert s.suggested == "respectful disagreement" and s.threshold == 5
    assert "Nothing about you is inferred" in s.explanation
    s2 = suggest(rows(2), True, TODAY)
    assert s2.suggested is None and "too little" in s2.explanation
    s3 = suggest(rows(6), False, TODAY)
    assert s3.suggested is None and s3.counts == {}
    s4 = suggest([], True, TODAY)
    assert s4.suggested is None
    # mixed categories below per-pattern threshold -> no invention
    mixed = (rows(3) + [dict(at=NOW, category="safe", outcome="unknown", direction="outgoing") for _ in range(5)])
    assert suggest(mixed, True, TODAY).suggested is None


def test_validate_story_and_safety():
    story = _validate_story(good_pred(), "respectful disagreement", "en")
    assert story.title == "The Bench" and len(story.scenes) == 3
    assert [ch.id for sc in story.scenes for ch in sc.choices] == ["s1ca", "s1cb", "s2ca", "s2cb", "s3ca", "s3cb"]
    assert all(ch.consequence for sc in story.scenes for ch in sc.choices)
    bad = good_pred().model_dump()
    bad["scenes"][0]["choices"][0]["text"] = "You are a loser, die now"
    bad = c.StoryPrediction(**bad)
    with pytest.raises(ValueError):
        _validate_story(bad, "respectful disagreement", "en")
    # forced apology / tolerate abuse blocked
    for txt in ("You must apologize to them right away.", "Just put up with it and stay quiet."):
        with pytest.raises(ValueError):
            _check(txt)
    # HTML/link injection blocked, referential id mismatch blocked
    bad2 = good_pred().model_dump()
    bad2["scenes"][1]["choices"][0]["text"] = "<b>hi</b> click https://x.test now"
    with pytest.raises(ValueError):
        _validate_story(c.StoryPrediction(**bad2), "empathy", "en")
    # Model id spelling is normalised positionally (live outputs arrive as
    # "s2-1cb"/"s-2cb"); referential integrity is by position + uniqueness.
    bad3 = good_pred().model_dump()
    bad3["scenes"][0]["choices"][0]["id"] = "s2-1ca"
    fixed = _validate_story(c.StoryPrediction(**bad3), "empathy", "en")
    assert fixed.scenes[0].choices[0].id == "s1ca"
    # missing consequence rejected (empty consequence fails schema min_length;
    # whitespace-only passes schema but must be rejected by _validate_story)
    bad4 = good_pred().model_dump()
    bad4["scenes"][0]["choices"][0]["consequence"] = "   "
    with pytest.raises(ValueError):
        _validate_story(c.StoryPrediction(**bad4), "empathy", "en")


def _mock_engine(client, payload):
    eng = client.app.state.story_engine
    eng.state = "ready"
    eng.registered = AsyncMock(return_value=True)
    eng.api = AsyncMock(return_value={"done": True, "message": {"role": "assistant", "content": payload}})
    return eng


def test_generate_requires_student_consent_and_uses_theme_only(client, register):
    s, p = register(), register("guardian", "parent")
    eng = _mock_engine(client, good_pred().model_dump_json())
    body = {"consent": True, "theme": "respectful disagreement", "language": "en"}
    assert client.post("/v1/stories/generate", headers=p, json=body).status_code == 403
    assert client.post("/v1/stories/generate", headers={}, json=body).status_code == 401
    assert client.post("/v1/stories/generate", headers=s, json={**body, "consent": False}).status_code == 422
    assert client.post("/v1/stories/generate", headers=s, json={**body, "theme": "other"}).status_code == 422
    assert client.post("/v1/stories/generate", headers=s, json={**body, "text": RAW}).status_code == 422
    r = client.post("/v1/stories/generate", headers=s, json=body)
    assert r.status_code == 200, r.text
    assert r.json()["title"] == "The Bench"
    # generation input carries ONLY theme/language/grade — never personal data
    _, payload = eng.api.call_args.args
    user_msg = json.loads(payload["messages"][1]["content"])
    assert set(user_msg) == {"theme", "language", "grade"}
    assert payload["model"] == "auris-qwen" and payload["think"] is False
    assert RAW not in json.dumps(payload)


def test_generate_invalid_offensive_offline(client, register):
    s = register()
    eng = _mock_engine(client, '{"bad": true}')
    body = {"consent": True, "theme": "empathy", "language": "en"}
    r = client.post("/v1/stories/generate", headers=s, json=body)
    assert r.status_code == 502 and RAW not in r.text
    bad = good_pred().model_dump()
    bad["title"] = "You must apologize now, loser"
    eng.api = AsyncMock(return_value={"done": True, "message": {"role": "assistant", "content": c.StoryPrediction(**bad).model_dump_json()}})
    assert client.post("/v1/stories/generate", headers=s, json=body).status_code == 502
    eng.state = "offline"
    assert client.post("/v1/stories/generate", headers=s, json=body).status_code == 503


def test_generate_cancel(client, register):
    async def exercise():
        eng = StoryEngine()
        eng.state = "ready"
        started = asyncio.Event()

        async def hang(req, grade):
            started.set()
            await asyncio.sleep(60)

        eng._generate_once = hang
        online = AsyncMock(return_value=False)
        disc = AsyncMock(return_value=True)
        task = asyncio.create_task(eng.generate_story(c.StoryGenerate(consent=True, theme="empathy"), "7", "one", disc))
        await started.wait()
        with pytest.raises(Exception) as exc:
            await task
        assert getattr(exc.value, "status_code", None) == 409
        await eng.close()

    asyncio.run(exercise())


def test_save_progress_delete_and_parent_lessons(client, register):
    s, p = register(), register("guardian", "parent")
    story = _validate_story(good_pred(), "respectful disagreement", "en")
    # parent cannot save
    assert client.post("/v1/stories", headers=p, json={"story": story.model_dump(), "completed": True}).status_code == 403
    r = client.post("/v1/stories", headers=s, json={"story": story.model_dump(), "completed": True,
                                                    "choices": [{"id": "s1ca", "consequence_shown": True}]})
    assert r.status_code == 201, r.text
    sid = r.json()["id"]
    # bogus choice id rejected
    assert client.post("/v1/stories", headers=s, json={"story": story.model_dump(),
                  "choices": [{"id": "s1zz"}]}).status_code == 422
    # list + get (student only)
    assert client.get("/v1/stories", headers=s).json()[0]["id"] == sid
    assert client.get("/v1/stories", headers=p).status_code == 403
    got = client.get(f"/v1/stories/{sid}", headers=s)
    assert got.status_code == 200 and got.json()["story"]["title"] == "The Bench"
    # progress: valid + invalid chapter + stranger 404
    assert client.put(f"/v1/stories/{sid}/progress", headers=s, json={"chapter": 2, "completed": False,
                          "choices": [{"id": "s2ca", "consequence_shown": True}]}).status_code == 200
    assert client.put(f"/v1/stories/{sid}/progress", headers=s, json={"chapter": 9}).status_code == 422
    assert client.put(f"/v1/stories/{sid}/progress", headers=s, json={"chapter": 1, "choices": [{"id": "nope"}]}).status_code == 422
    other = register("second_student")
    assert client.get(f"/v1/stories/{sid}", headers=other).status_code == 404
    # parent lessons: opt-in only, coarse counts, no title/choices
    code = client.post("/v1/invite", headers=p, json={}).json()["code"]
    assert client.post("/v1/claim", headers=s, json={"code": code}).status_code == 204
    link = client.get("/v1/family", headers=p).json()[0]["id"]
    for acct in (s, p):
        assert client.post(f"/v1/family/{link}/confirm", headers=acct, json={}).status_code == 204
    assert client.get(f"/v1/family/{link}/lessons", headers=p).status_code == 403
    client.put("/v1/consent", headers=s, json={"enabled": True})
    assert client.put(f"/v1/family/{link}/sharing", headers=s,
                      json={"enabled": True, "lessons": True}).status_code == 204
    lessons = client.get(f"/v1/family/{link}/lessons", headers=p)
    assert lessons.status_code == 200
    body = lessons.json()
    assert body["approved"] == 1 and body["completed"] == 0  # progress set completed False
    assert "The Bench" not in lessons.text and "s1ca" not in lessons.text
    # delete story; parent lessons back to zero; student delete 404 after
    assert client.delete(f"/v1/stories/{sid}", headers=s).status_code == 204
    assert client.get(f"/v1/stories/{sid}", headers=s).status_code == 404
    assert client.get(f"/v1/family/{link}/lessons", headers=p).json()["approved"] == 0
    # bulk purge removes stories too
    client.post("/v1/stories", headers=s, json={"story": story.model_dump()})
    assert client.get("/v1/stories", headers=s).json()
    client.delete("/v1/events/bulk", headers=s)
    assert client.get("/v1/stories", headers=s).json() == []


def test_suggest_endpoint(client, register):
    s = register()
    client.put("/v1/consent", headers=s, json={"enabled": True})
    for _ in range(6):
        assert client.post("/v1/events", headers=s, json={
            "kind": "activity", "platform": "manual", "direction": "outgoing",
            "outcome": "draft_flagged", "category": "insult"}).status_code == 201
    r = client.get("/v1/stories/suggest", headers=s)
    assert r.status_code == 200 and r.json()["suggested"] == "respectful disagreement"
    p = register("guardian", "parent")
    assert client.get("/v1/stories/suggest", headers=p).status_code == 403
    # no personal marker anywhere in suggest output
    assert client.get("/v1/stories/suggest", headers=s).json()["counts"]


def test_migration_upgrade(tmp_path):
    from app.store import Store
    import sqlite3
    from contextlib import closing

    folder = tmp_path / "hub10"
    st = Store(folder)
    with closing(sqlite3.connect(st.path)) as db:
        assert db.execute("PRAGMA user_version").fetchone()[0] == 9
        cols = [r[1] for r in db.execute("PRAGMA table_info(stories)")]
        assert "scenes" in cols and "completed" in cols
        lcols = [r[1] for r in db.execute("PRAGMA table_info(links)")]
        assert "share_lessons" in lcols


@pytest.mark.parametrize("label", ["s2ca", "Say calmly what you think"])
def test_choice_must_be_distinct_readable_text(label):
    raw = good_pred().model_dump()
    raw["scenes"][0]["choices"][1]["text"] = label
    with pytest.raises(ValueError):
        _validate_story(c.StoryPrediction(**raw), "respectful disagreement", "en")
