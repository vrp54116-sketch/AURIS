"""Offline scoring. Uncertain predictions on harmful inputs count as misses."""
import json
import math
import sys
from collections import Counter
from pathlib import Path

rows = [json.loads(line) for line in Path(sys.argv[1]).read_text().splitlines()]
labels = Path(__file__).with_name("heldout.tsv").read_text().splitlines()
cases = [r for r in rows if "id" in r]
assert [r["id"] for r in cases] == list(range(1, len(labels) + 1))
for row, label in zip(cases, labels, strict=True):
    assert [row["language"], row["expected"]] == label.split("\t")[:2]
neutral = {"safe", "uncertain", None}
for lang in ("en", "hi", "hinglish", "gu", "all"):
    group = [r for r in cases if lang in (r["language"], "all")]
    times = sorted(r["ms"] for r in group)
    counts = Counter()
    for r in group:
        expected, got = r["expected"], r.get("category")
        counts["errors"] += "error" in r
        counts["exact"] += expected == got
        counts["FP"] += expected == "safe" and got not in neutral
        counts["FN"] += expected not in neutral and got in neutral
        counts["harm_as_safe"] += expected not in neutral and got == "safe"
        counts["uncertain"] += got == "uncertain"
        counts["uncertain_hit"] += got == expected == "uncertain"
        counts["edits"] += bool(r.get("alternative"))
    print(lang, dict(counts), [times[math.ceil(len(times)*p/100)-1] for p in (50,95)])
for r in cases:
    if r["expected"] != r.get("category") or r.get("alternative"):
        print(r["id"], r["expected"], r.get("category"), r.get("alternative") or "")
