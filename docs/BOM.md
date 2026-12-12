# Bill of materials (scaffold)

> **Status: scaffold only — `BLOCKED_PENDING_APPROVAL`.** No purchases,
> installs, or costs have been incurred for this project. Figures below are
> limited to caps/targets stated in the kit; the team must itemise actuals
> (owned equipment separately from new spend) before submission.

## Budget constraints stated by the kit

- "The project budget cap is ₹5,000 and a bill of materials is expected."
  (`TECHFEST-CHECK.md`)
- Stage 15 (`15-final-gate.txt`): "`docs/BOM.md` (actual itemised costs and
  owned equipment separately; budget limit ₹5,000, target ₹0 additional)".
- Fixed decision: "No hosted APIs, remote database, paid services or cloud
  account required for the prototype. Use only local assets."
  (`README.md`) — "Avoid paid signing accounts or store submissions"
  (Stage 14); unsigned/ad-hoc local builds disclosed, no paid Developer ID
  assumed.

## Itemised record (actuals)

| Item | Kind | Cost incurred | Notes |
|---|---|---|---|
| Existing Mac (Apple M4, 16 GB — see ENVIRONMENT_INVENTORY.md) | Owned equipment | ₹0 additional | Pre-owned by the team; not a project purchase |
| Chrome, Xcode (present), Node/pnpm, Python, Rust toolchains | Existing local software | ₹0 additional | Already installed on the inventory machine at scaffold time |
| Android SDK/NDK, platform-tools (present via Homebrew cmdline-tools) | Existing local software | ₹0 additional | Already installed; see ENVIRONMENT_INVENTORY.md |
| Ollama 0.40.22 + `auris-qwen` (local Qwen3-4B GGUF) | Local software/model | ₹0 spent | Team-provided existing file; **no model download** and no cloud API (team config 2026-12-12). Weights git-excluded, preserved untouched; licence/provenance to be recorded by team |
| Liquid Glass upstream components | Open-source dependency | ₹0 spent | Not cloned yet; licence to be verified at Stage 01/02 (`docs/ATTRIBUTIONS.md`) |
| Hosted APIs / cloud / paid services | — | ₹0 | Excluded by fixed decision; none used |
| Android device for testing | Team equipment | _to be recorded by team if acquired/used_ | No device purchased for this scaffold |
| Competition travel, printing, misc. | — | _none recorded_ | Team to itemise |

**Total additional spend recorded: ₹0.** No paid service has been used, no
privileged install approved, and no purchase made by an agent. The team
must replace "_to be recorded_" rows with actuals and keep the total within
the ₹5,000 cap before calling the BOM final.

Recovery note (2026-12-12): Stage 01 preparation used only
pre-existing owned tools + free open-source dependencies and the
team-provided local model. **Additional spend remains ₹0.** No paid
service, signing account, or cloud API was used.
