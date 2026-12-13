"""Run only the synthetic holdout, using production inference and validators."""
import asyncio
import json
import time
from pathlib import Path

from app.analysis import Analyzer
from app.contracts import Check, StoryGenerate
from app.stories import StoryEngine


async def measure(meta, task, deadline):
    start = time.perf_counter()
    try:
        result = await asyncio.wait_for(task, deadline)
        meta.update(result.model_dump())
    except Exception as exc:
        meta["error"] = type(exc).__name__
    meta["ms"] = round(1000 * (time.perf_counter() - start))
    print(json.dumps(meta, ensure_ascii=False), flush=True)


async def main():
    rows = Path(__file__).with_name("heldout.tsv").read_text().splitlines()
    assert len(set(rows)) == len(rows) == 100
    engine = Analyzer()
    stories = StoryEngine()
    try:
        if not await engine.registered():
            raise SystemExit("Local registration missing")
        for index, row in enumerate(rows, 1):
            lang, expected, direction, text = row.split("\t")
            check = Check(consent=True, text=text,
                          direction={"i": "incoming", "o": "outgoing"}[direction])
            await measure(dict(id=index, language=lang, expected=expected),
                          engine.analyze(check), 15)
        for theme, language in [("checking before forwarding", "en"),
                                ("including others", "en"), ("empathy", "hi")]:
            req = StoryGenerate(consent=True, theme=theme, language=language)
            await measure(dict(theme=theme, language=language),
                          stories._generate_once(req, "7"), 120)
    finally:
        await engine.close()
        await stories.close()


if __name__ == "__main__":
    asyncio.run(main())
