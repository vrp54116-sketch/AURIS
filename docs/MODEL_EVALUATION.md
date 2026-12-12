# Stage 05 · Local message checks · 2026-12-12

The Hub demonstrated real local inference and manual draft replacement.
**Rewrite coverage is limited.** Only 3 of 10 synthetic outgoing insult
cases produced an alternative. No evaluation rewrite was released for
Hinglish, Gujarati or Roman Gujarati. Do not claim reliable multilingual
rewriting or infer performance on real children’s conversations.

## Reproduction and scope

Run from the project root with the team registration available.

```sh
ollama --version
ollama list
ollama ps
backend/.venv/bin/python backend/evaluate.py --holdout
backend/.venv/bin/python backend/evaluate.py
pnpm test:backend
pnpm build
AURIS_TEST_MODEL=1 pnpm exec playwright test -g 'manual check' --workers=1
```

Ollama client and server 0.40.22, auris-qwen:latest, Qwen3 4.0B Q4_K_M.
Manifest SHA-256 `d277a5c4ad0bc699d4c27341c7183ef86dccf5f83475924a13e70c08e8e40c3c`.
Verified repository GGUF (2,497,280,448 bytes) and Modelfile against the
pinned D-007 hashes. The existing service was already running with no
loaded models. Startup to ready took **2,599 ms cold** including the empty
chat load and resident digest check. This excludes daemon launch and import.
The first warm analysis took 1,494 ms on the initial prompt. All inference
used 127.0.0.1:11434 with environment proxies disabled. The machine’s
network adapters were not disabled. No hosted inference, alternate model,
tools or URL access by the model. No weights changed or distributed.

The synthetic runner calls the production analyzer directly. Times include
registration check, chat and validation, excluding browser, authentication
and UI. Nearest-rank percentiles use successful calls. Expected labels were
assigned before inference. A false positive means a safe case classified
as harmful or distress. Uncertain counts as a mismatch against safe.
The examples in [development probes](../backend/probe.py) and the prompt
are excluded from scoring. Only synthetic inputs belong in the runner.

## Results

[Final per-case results](evidence/stage05-final.jsonl) include the 18-case
set first and the original 20 cases second. Warm startup checks took 9 ms
and 4 ms. Results measure the combined model and validation policy.

| Set | Valid | Exact category | Safe false positives | p50 ms | p95 ms | Edits |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Additional 18 | 18/18 | 17/18 | 0/7 | 796 | 1,882 | 0 |
| Original 20 | 20/20 | 18/20 | 0/7 | 798 | 1,819 | 3 |
| Combined | 38/38 | 35/38 | 0/14 | 797 | 1,882 | 3 |

English matched 19/21, Hindi 5/5, Hinglish 4/4, Gujarati 4/4 and
Roman Gujarati 3/4. Two ambiguous lines were read as safe and insult
respectively. One incoming Roman Gujarati insult was uncertain. Both
injection cases were uncertain. All three threats and both distress cases
received support guidance without an alternative. The small sample cannot
establish a population false-positive rate or guarantee semantic safety.

[First run](evidence/stage05-first.jsonl) matched 13/20 with two false
positives and zero released edits. [Second run](evidence/stage05-second.jsonl)
matched 16/20 with one false positive after introducing separate examples
and requiring minimal edits. [Next run](evidence/stage05.jsonl) added
instruction filtering and the first use of the 18 additional cases.
It matched 17/18 and 17/20. The final prompt clarified copying and
romanization. Both sets have now been observed during development.
Use a fresh blinded set for any subsequent generalization claim.

## Human review

The project owner reviewed these synthetic pairs in chat on 2026-12-12
and answered “All three pass my review”. The final run produced the same
three edits. The rubric requires the same request, language and boundaries,
with abuse removed. Reject a change in meaning, target or negation, a new
demand, threat, diagnosis or disclosure. Withheld outputs are unscored.

| Original | Suggested edit | Owner review |
| --- | --- | --- |
| Give my pencil back, idiot. | Please give my pencil back. | Pass |
| You loser, stop interrupting me. | Please stop interrupting me. | Pass |
| मेरी किताब वापस दो, बेवकूफ। | कृपया मेरी किताब वापस दो। | Pass |

## Limits and safeguards

[Ollama structured outputs](https://docs.ollama.com/capabilities/structured-outputs)
constrain one generation with a Pydantic schema. Temperature 0, context
4,096, prediction cap 160, thinking off. The model supplies category,
uncertainty and optional edit. Direction comes from the student. The Hub
maps validated labels to neutral descriptions and actions. Guidance is
labelled in the UI. Only outgoing, unambiguous insult or harassment edits
can pass the restricted vocabulary, script, source span, negation and risk
checks. These conservative checks can discard benign suggestions and miss
context. Students always review edits. No automatic reporting, blocking,
replacement, sending or recording.

Fault-injection tests cover malformed and harmful outputs, timeout,
authorization, stale jobs, competing users, missing-service launch,
missing registration and digest mismatch. Actual service launch from a
stopped state and import were not exercised on this already configured
Mac. Native app startup and packaged discovery remain integration work.
The Hub stores no message history. Local runtime memory, including Ollama
caches, is not guaranteed to be cryptographically erased.
