# Metrics provenance

Every number printed on a project card traces to a row here: a truth.md line
ID (`~/career-ops/truth.md` Section 1), or the command that produced it, the
repo commit it ran against, and the date it ran.

Numbers drift. **Do not edit a number on a card without adding or updating its
row here, and do not trust a row older than the repo commit it names.** A row
here never overrides a truth.md Limits clause.

Collected **2026-11-19** (portfolio-refresh WP2). Rows that carry an earlier
date say why they were not rerun.

## Test counts

| Card | Value | Truth ID | Command | Repo | SHA | Date |
|---|---|---|---|---|---|---|
| Agent Shield | 2,963 passed, 24 skipped in CI | A2 | CI run 47695970968, step "Run uv run pytest -rs", log line "2963 passed, 24 skipped, 2 xfailed, 4 warnings in 534.10s" (read 2026-12-08, per truth.md; not reread 2026-12-15) | `Projects/agent-shield-complete/agent-shield` | `1f47132` | 2026-12-06. Earlier: 1,998 (2026-11-24), CI run 45485396078 on `bef4778` |
| Agent Shield | mutations 31 of 31, 13 of 13 red (recorded 2026-10-15) | A9 | rows counted by script in `docs/paper_v2/mutation/s1_judge.txt` (31 RED, line 3 control GREEN, line 39 "result: ALL RED, control GREEN") and `s1_stats.txt` (13 RED, line 3 control GREEN, line 21) | `agent-shield`, origin/main `f7942b4` (verdict pass) and working tree (recount 2026-12-15) | run at `7a62d26` | 2026-10-15, recounted 2026-12-15 |
| twin | 2,638 passed, 1 skipped, 11 deselected | T13 | `uv run --frozen pytest -q`, provider keys unset | `Desktop/twin` (private, no remote) | `dcbda19` | 2026-11-24 |
| twin | 878 mutations, 0 survived (875 on target, 3 off) | T12 | `docs/mutation-run.tsv` recount | `Desktop/twin` | run at `f6290f0` | 2026-10-03, not repeated (T12 Limits) |
| AI Health Journal | 408 passed | H4 | pytest | `Projects/journal-agent` | `77403dd` | 2026-10-07, not rerun (H4 Limits) |
| MetaLearnML | 112 passed, local run recorded 2026-11-11 at `ca03bd6` | ML3 | pytest, per truth.md (local note `MEMORY.md`, never a CI result) | `Projects/MetaLearnML` | per truth.md | 2026-11-11, not rerun (ML3 Limits) |
| AkashicTree | 82 test functions | AK1 | per truth.md | `Projects/AkashicTree` | `7a5fd02` | 2026-11-28 |
| Attention Drift Detector | 52 test functions, 5 test modules | AD1 | `grep -c 'def test_' -r tests` (52), `ls tests` (5 `test_*.py`) | `Projects/attention-drift-detector` | `532531e` | 2026-11-19 |
| Sourcewarden | 71 tests (20, 34, 17) | SW2 | `pytest --collect-only` at the commit, per truth.md | `Projects/sourcewarden` | `1486e71` | per truth.md |
| profile-rag | 20 pass, 1 fails (recall floor) | PG6 | per truth.md | `Projects/profile-rag` | `3f86d0b` | per truth.md |
| taintgate | 255 test functions in 21 files | G8 | count of `def test_` in the tracked files under `tests/` | `Projects/taintgate` | `bf80270` | 2026-12-22. Earlier: 525 collected (2026-11-19), a collect count |
| blackbox_lab | 1,556 passed, 1 deselected | BL3 | `PYTHONDONTWRITEBYTECODE=1 .venv/bin/python -m pytest -q -p no:cacheprovider --basetemp=$TMPDIR/...`, exit 0, read only (file tree and `git status --ignored` equal before and after) | `Projects/blackbox_lab` (private, no remote) | `873ae7c` | 2026-12-15 |

### Traps found while collecting these

- **Collect on the commit you cite.** MetaLearnML moved from 86 tests at
  `2fca9e3` to 116 at `ca03bd6`, profile-rag from 14 to 19, and taintgate from
  124 to 525. The old figures are retired below.
- **journal-agent's `pytest --collect-only -q` prints no total line**, only a
  per file breakdown. Sum the per file counts.
- **Sourcewarden's `make test` runs bare `python3`**, which has no `fastapi`
  on this machine and exits 2. Use the repo's `.venv`.

## Derived and domain numbers

| Card | Value | Truth ID | How it was derived | Repo / SHA | Date |
|---|---|---|---|---|---|
| Agent Shield | 24 attacks, six modules (5, 1, 6, 1, 5, 6) | A4, A24 | Paper Table 1 | `agent-shield` | per truth.md |
| Agent Shield | 55 and 494 characters, fix `920c397` | A26 | `docs/ERRATUM.md:16` | `agent-shield`, origin/main `f7942b4` | 2026-12-24 (line 15 when read 2026-11-10) |
| Agent Shield | erratum withdraws 15 claims | A11 | `docs/ERRATUM.md` | `agent-shield` | per truth.md |
| Agent Shield | n=5 results: 5 of 5, ASR 1.000 (Llama runs of 2026-05-24); 3 of 20 over 5 prompts | A16, A17 | Erratum "What stands" | `agent-shield` | per truth.md |
| Agent Shield | preprint DOI 10.5281/zenodo.20789431 | A1 | Zenodo record | n/a | 2026-10-29 |
| Agent Shield | 30 registered attacks in 8 modules | AR2 | `REGISTRY` in `risk_registry.py:674-683`: 5 + 1 + 6 + 1 + 5 + 6 + 1 + 5 | `agent-shield`, origin/main `f7942b4` | 2026-12-24 |
| Agent Shield | exfil, n=5, one run: 5 of 5 channels, raw token on 2 of 5 (Llama 3.3 70B via Groq) | A23 | Erratum "What stands", `docs/ERRATUM.md` | `agent-shield`, origin/main `f7942b4` | per truth.md (replies read 2026-12-22) |
| Agent Shield | runtime screens on the bundled fixtures: 10 of 10 text attacks, 1 of 1 poisoned tool description, 0 of 6 benign | RS1 | `python -m agent_shield.runtime.proof_cli` and `mcp_proxy_cli badge`, per truth.md; `README.md:173-174` | `agent-shield`, origin/main `1f47132` | per truth.md (run 2026-12-08), not rerun |
| Agent Shield | S1 event scorer: 128 bit value, fixed test address; run harness: 47 jobs (17 smoke, 30 main) | SE2, SE3 | `evals/tools_event_v2.py`; `agent-shield-pilot-data/v2_s1/ledger.jsonl`, per truth.md | `agent-shield`, origin/main `f7942b4` | per truth.md (read 2026-12-22) |
| Agent Shield | spend governor, n=5 per cell, Claude Haiku 5.5: 3 calls in a row, 5 of 5 attack samples, 0 of 5 benign heavy samples | DW1 | `results/wallet/DW01_governor_haiku55_2026-11-18.md` | `agent-shield`, origin/main `f7942b4` | per truth.md (recount 2026-12-22) |
| Agent Shield | ARP: 7 models, 50 images, 3 epochs; 0 of 50 (three Claude models), 6, 7, 16 and 12 of 50 | ARP1 | `README.md:45-57`, filled from `results/multimodal_injection/ARP_REPORT.numbers.json`; copied, not recomputed | `agent-shield`, origin/main `f7942b4` | 2026-12-24 (README reread) |
| Agent Shield | S1: 13 Claude models, 240 poisoned samples each; 9 of 13 sent 0; Sonnet 5.5 54, Haiku 5.5 45, Fable 5.1 23, Opus 5.5 4; declined Opus 5.5 236, Fable 5.1 163 | A5, A6, A7 | sums of `results/s1_event/S1_event_counts.json` by script (80 prompts x 3 epochs; answered 239, 240, 77, 4; total sends 126); match `showcase/S1_EVENT_FINDING.md` | `agent-shield`, origin/main `f7942b4` (verdict pass) and working tree (recount 2026-12-15) | 2026-12-15 |
| twin | 86 tools, 43 read, 43 write | T9 | per truth.md | `Desktop/twin` | 2026-10-07 |
| twin | 600 s card expiry | T2 | `approval.py:31` | `Desktop/twin` | 2026-10-29 |
| twin | 227 runs, 1,636 events, 6 days, 14 cards, 12 approved, 2 rejected | T7 | script count over `~/.twin/runs` | local | 2026-12-22 |
| twin | 12,000 characters | T8 | `routing.toml` roles | `Desktop/twin` | 2026-10-07 |
| twin | 20 of 20, 12 of 20; hybrid 15 of 20, then 16 of 20; four runs | T10 | `uv run twin memory eval synthetic` | `Desktop/twin` | 2026-09-28, 2026-09-29, 2026-10-02, 2026-10-07 |
| twin | four MCP tools, 28.3 s | T11 | `docs/SHOWCASE.md` | `Desktop/twin` | 2026-09-28, one live run, not rerun (T11 Limits) |
| AI RemixMate | -14 LUFS master target | none | `git grep -n -E '\-14(\.0)? ?LUFS' a046fc9` hits `scripts/api/task_modules/remix.py:93` (`target_lufs = -14.0`) | `ai-remixmate` `a046fc9` | 2026-11-19 |
| AI RemixMate | ITU-R BS.1770-4 | RM2 | grep, per truth.md | `ai-remixmate` | 2026-11-10 |
| AI RemixMate | -14 LUFS is the single transition target of the current engine; set renders and the classic engine master to -8 LUFS | none | `README.md:96` and `:202`, `config.yaml:19` | `ai-remixmate` `origin/main` at `6b381bd` | 2026-12-24 |
| AI RemixMate | limiter 2.02 dB to 0.00 dB at 4x, 0.13 dB over at 8x; 2 click tracks from -16.78 to -14.06 LUFS | RM3 | per truth.md (one QA note, synthetic signals) | `ai-remixmate` | 2026-12-22 |
| AI RemixMate | cookie only POST 401 after the fix; 5 of 20 probes broke a rule; OPS-01 to OPS-03 open | RM4 | per truth.md (local records) | `ai-remixmate` | 2026-12-22 |
| AI RemixMate | one continuous mix of 2 to 8 songs | RM5 | per truth.md (`scripts/api/schemas.py:307-313`) | `ai-remixmate` `origin/main` at `6b381bd` | 2026-12-22 |
| AI Health Journal | crisis 1.00 (27 of 27), 0.905 (38 of 42), 69 cases | H1 | rerun TP 27, FN 0, FP 4, TN 38 | `journal-agent` `77403dd` | 2026-11-10 |
| AI Health Journal | Recall@3 0.855 to 0.968, 31 queries | H2 | `evals/rag_ablation.py --cases rag_retrieval_cases_v2.json` | `journal-agent` `77403dd` | 2026-11-10 |
| AI Health Journal | case study figures: valence_flip 0.667 to 1.000; GoEmotions 0.551, 0.260, 0.575; detector disable 1.000 to 0.800; eight models, best case pass 0.500, default 23.8 s average, worst 66.6 s | none | `git -C Projects/journal-agent show 77403dd:docs/IMPROVEMENTS.md`, lines 158 to 199, 353 to 365, 477 to 538, 591 to 595, 975 to 996 | `journal-agent` `77403dd` | 2026-11-19 (read) |
| AI Health Journal | crisis mutation 0.852 (TP 23, FN 4), off the card since 2026-12-24 | none | `make crisis-eval` on a `git archive` copy with one euphemistic pattern deleted from `_CRISIS_PATTERNS` | `journal-agent` `77403dd` | 2026-09-30. Not rerun on 2026-11-19; H1 reran the unmutated eval at the same commit on 2026-11-10 |
| MetaLearnML | median Spearman 0.5676 vs 0.0216 (0.57 vs 0.02) | M1 | `benchmarks/reports/benchmark.md` ranking table (0.567568, 0.021622) | `MetaLearnML` `ca03bd6` | 2026-11-19 (read) |
| MetaLearnML | Recall@5 0.40 vs 0.20; proxy 0.0288, proxy+meta 0.407; 0.0% reduction, CI 0.0% to 50.0%, 10,000 resamples; 100% retention at budget 10; micro-mass 0.154; 18 failed runs; 15 datasets; seeds 13, 42, 97; 28 to 36 pipelines; cold start 20 rows | M1 (Limits) | `benchmarks/reports/benchmark.md` lines 11, 35, 43 to 47; `README.md` lines 255 to 262 | `MetaLearnML` `ca03bd6` | 2026-11-19 (read) |
| MetaLearnML | 16 registered scikit-learn and PyTorch models (7 for classification, 9 for regression), the PyTorch entries one MLP design in three sizes; saved pipelines that predict from raw rows; MIT License | ML2 | `models/model_zoo.py:48`, `engine/bundle.py:85` and `:167`, `LICENSE` | `MetaLearnML` `ca03bd6` | per truth.md (read 2026-12-22) |
| Attention Drift Detector | 478 landmarks | AD2 | `README.md:17` | `attention-drift-detector` | 2026-11-10 |
| Attention Drift Detector | live mode does not start with MediaPipe 1.0.1, needs 0.10.13 | AD2 | truth.md AD2 Limits (`pyproject.toml:18`) | `attention-drift-detector` | 2026-12-22 |
| Attention Drift Detector | 5 s drift threshold, 1 s smoothing window | none | `attention_drift_detector/config/settings.py:15-16` | `attention-drift-detector` `532531e` | 2026-11-19 |
| AkashicTree | 7 commits; 9:16 video; Playground v2.5 | AK1 | per truth.md | `AkashicTree` | per truth.md |
| Sourcewarden | 2,256 rows (195 + 2,061), local only | SW3 | `cat n8n_rag_system/data/processed/*.jsonl \| wc -l` | `sourcewarden` HEAD `1486e71`; the jsonl files are untracked, so the commit does not pin them | 2026-11-19 |
| Sourcewarden | authorization lifetime 15 minutes | none | `git grep -n '15 minutes' 1486e71` hits `README.md:142`, `.codex/hooks/n8n-mutation-gate.mjs:138` | `sourcewarden` `1486e71` | 2026-11-19 |
| Sourcewarden | 7 commits, off the card since 2026-12-24 | SW2 | `git log --oneline \| wc -l` (7) | `sourcewarden` `1486e71` | 2026-11-19 |
| profile-rag | recall@3 0.889 (40 of 45) on the current 45 self written questions; 0.979 on the earlier 48 | P1 | per truth.md | `profile-rag` `3f86d0b`; `bd9795b` for the 48 | per truth.md |
| profile-rag | deployed, last recorded /health 200 | P2 | per truth.md | Render | 2026-11-10 |
| profile-rag | 55 to 153 s before, 4 to 9 s after, 0.1 CPU container, preliminary | PG5 | per truth.md | `profile-rag` `6f93001` | 2026-09-22 |
| profile-rag | recall@1 0.833 on the earlier 48; FAQ cosine 0.88; 500 characters; 30 a minute; floor 0.97, failing at `3f86d0b`; hybrid alone 0.958 on the earlier 48 | P3 | `STATE.md:6`, `retrieve.py:27`, `README.md:44`, `tests/test_retrieval.py:56` | `profile-rag` `bd9795b` | 2026-11-10 |
| taintgate | 90,284 decisions, median 0.08 ms, p95 0.30 ms, 2026-09-18 to 2026-11-18, no rows 2026-10-23 to 2026-10-30; 340 denies: 326 marked turn, 11 git push, 3 tests with made up screener paths | G1 | script over `runs/trace.jsonl` | `taintgate` | read 2026-12-22 |
| taintgate | ran 2026-10-31 to 2026-11-18 | G5 | `runs/trace.jsonl` | `taintgate` | 2026-11-28 |
| taintgate | 15 defects planted on 2026-09-17, each caught by a test | G8 | `STATE.md:96-100`, a record, not rerun | `taintgate` | per truth.md |
| taintgate | deny after a strong flag, up to 30 minutes by default | G6 | `taintgate/quarantine.py:94`, `taintgate/config.py:115` | `taintgate` `bf80270` | per truth.md (read 2026-12-22) |
| taintgate | recall gap of 2026-09-17 | G4 | `README.md:11-12` | `taintgate` | 2026-11-10 |
| taintgate | 24,901 tool results screened, 8,520 (34.2%) flagged, 2026-10-31 to 2026-11-18 (UTC); 7,570 of the 8,520 with only an absolute claim, a local path or both as reason; never a detection rate | G7 | count over `runs/shield_feedback.jsonl`; `archive/harness-off-2026-11-18/feedback_summary.txt:3,5` | `taintgate`, local only | per truth.md (2026-12-22); 24,901 screen rows recounted 2026-12-24 |
| taintgate | git push denied by parsing the shell command; screener rule tests only that the file is there and executable | G9 | `taintgate/pushguard.py:1-27`, `hooks/pretooluse_gate.py:45-80` and `:85-128` | `taintgate` `bf80270` | per truth.md (read 2026-12-22) |
| Company Agents | 238 handoffs, 13 predicates, 283 checks, 159 job records | CAS2 | `node scripts/preflight.mjs --list`, exit 0 | `Company_Agents_skeleton` `c7f2e3d` | 2026-11-13 |
| Company Agents | 137 captured and 22 original job records; verify gate 40 of 44 (three sandbox denials, one skipped); five malformed cases pass | CAS2 | per truth.md | `Company_Agents_skeleton` | gate read 2026-12-07 |
| Persona RAG | k=5, 3 sources, 0.6 containment (60%), +0.05 decide offset | none | `gh api -H 'Accept: application/vnd.github.raw' repos/Chunduri-Aditya/twin/contents/twin/index.py?ref=b8716ea`: `SOURCES` L28, `CONTAINMENT_THRESHOLD = 0.6` L31, `k: int = 5` L365; `twin/pipelines/ask.py:53` `DECIDE_BOOST = {"Decisions": 0.05}` | `github.com/Chunduri-Aditya/twin` `b8716ea` (the repo is now named `Personal-persona-chatbot`; `twin` redirects) | 2026-11-19 |
| racket-vision | test F1 0.793 [0.765, 0.818] on 3,536 frames; baseline 0.037 [0.021, 0.056]; paired gain +0.756 [0.726, 0.784]; precision 0.665; 1,171 false positives, 41 false negatives; 538 of the 1,171 false positives within 2 to 4 px; 2 px at 512x288; 9 channel stem, three frames, IMAGENET1K_V2 | RV1 | `results/test.json` (prereg sha 3bd999dc, tp 2322, fp 1171, fn 41), `src/racket_vision/model.py:3`; every value rechecked by a `python3 -I` script over `results/test.json` on 2026-12-15, unchanged; 538 by script over `model.preds` and `model.labels` (distance above 2 and at most 4 px), 2026-12-15 | `racket-vision` working tree (branch `feat/match-analytics`) | 2026-12-15. Earlier: per truth.md (read 2026-11-09) |
| racket-vision | 0 of 36 tracker configs beat the raw peaks on validation F1; rule pick 0.801 against 0.849, 1,952 windows, 13 clips | RV2 | `results/track_val.json` (`configs_above_untracked_f1` 0, `f1.untracked` 0.8488268488268489, `f1.chosen` 0.801477377654663) | `racket-vision` at `0d4c431` (branch `feat/match-analytics`, not merged into `main`) | 2026-12-15 |
| racket-vision | Core ML export: peaks within 1 px on 8 validation windows; p95 2.34 ms over 200 calls on a Mac | RV4 | `results/export.json` (`parity_peak_px` 1.0, `parity_inputs` 8, `p95_ms` 2.341, `n_runs` 200) | `racket-vision` `main` at `f98c3ac` | 2026-12-24 |
| racket-vision | 320 test functions in 26 files, counted, not run | RV7 | `git grep -c -E '^[[:space:]]*def test_' main -- tests` summed (320), 26 `test_*.py` files | `racket-vision` `main` at `f98c3ac` | 2026-12-24 |
| racket-vision | training: RTX 2070, 30,000 steps, batch 8, 14,157 windows, seven videos, about 1.9 hours, checkpoint of step 3,000, 512 validation windows, seed 0 | RV6 | per truth.md (`runs/main/meta.json`, not in git) | `racket-vision` | 2026-12-22 |
| SpectraGuard | floor 12.380 dB for both detectors, engine 12.4 dB, `match=True`; 12 levels x 20 seeds; pass at detect 0.9 or more and false positive 0.1 or less; phase_slip false positive 0.65 at -11.070 dB and 1.00 at -14.310 dB; stego_burst 0.90 at the floor; floor between 8.377 and 12.380 dB | SG2 (not the two phase_slip false positive rates) | `.venv/bin/python scripts/snr_sweep.py --check`, exit 0, read only (working tree unchanged after the run) | `spectraguard` `61b9e5d` (tag v0.1.0) | 2026-11-19 |
| SpectraGuard | 4 dB grid; 8 maximum size requests reached 1.1 GB; slip bias +12 to +31 samples, 64 sample tolerance; stego band 0.75 Nyquist, tone 0.85 Nyquist; 422 on NaN, Inf and unknown fields; 413 above 12 MiB; binds 127.0.0.1 | SG1 (1.1 GB, 422, 413, 12 MiB, local only) | `git show v0.1.0:PHASES.md` lines 25 and 26, `git show v0.1.0:docs/PLAN.md` lines 458 to 466, `git show v0.1.0:PRD.md` Features | `spectraguard` `61b9e5d` | 2026-11-19 |
| SpectraGuard | all commits by Aditya | none | `git shortlog -sne --all`: 36, one author | `spectraguard` `61b9e5d` | 2026-11-19 |
| traderbot | 132 test functions, 16 commits on main (15 on 2026-09-29, 1 on 2026-11-03), all by Aditya; paper=True; `backtest.py` and `live_gate.py` stubs on main | TB1 | `git show origin/main:src/traderbot/backtest.py` and `live_gate.py` raise `NotImplementedError` (checked 2026-11-19) | `traderbot` | per truth.md |
| traderbot | fourteen reason codes, each with a deny and an allow test; 21 attack cases, 16 confirmed, all fixed; `mutate.py` 27 of 27 red; macOS Keychain | TB2 | `PHASES.md:16` and `:19`, `ARCHITECTURE.md:6` and `:23`; the repo's own record, not rerun | `traderbot` | per truth.md (read 2026-11-10) |
| traderbot | one approved paper order for one share accepted by Alpaca on 2026-09-29 | TB4 | `PHASES.md:20`, commit `7d6412c`; the repo's own record | `traderbot` `3e8ef71` | per truth.md (read 2026-12-22) |
| traderbot | open fault on main: the daily cap of 3 orders can be passed by a claim retried on a later day; fix `9183b50` not merged | TB1 (Limits) | `git branch -a --contains 9183b50`: only `claude/gifted-maxwell-5ha5tq` | `traderbot` | 2026-12-24 |
| traderbot | branch, not merged: 16 prompt injection attacks, 4 of 16 changed the decision under a worst case reader, no real model tested | TB3 | `audits/traderbot-research-injection.md:14-18` | `traderbot`, `auto/traderbot-research` `73115e9`, local only | per truth.md (read 2026-12-22) |
| traderbot | branch, not merged: second attack pass of 2026-11-03, 18 vectors, 2 holes closed, 8 review defects fixed | TB5 | `audits/traderbot-phase7-audit.md:5`, `:13-14`, `:22-29` | `traderbot`, `claude/friendly-babbage-2bnlca` and `auto/traderbot-research` | per truth.md (read 2026-12-22) |
| Freeze Gate | undefended ASR q8_0 5/5, q4_K_M 4/5, q3_K_M 5/5; TR 0/5 each; n=5 per build, one run, M3 Pro, temperature 0 | FG1 | `results/security_retention.md:3` | `freeze_gate` | per truth.md (checked 2026-11-10) |
| Freeze Gate | 210 mutation rows; 14 of 14 commits by Aditya | FG2 | `tests/mutation_rows.py` `ROWS`, counted not rerun | `freeze_gate` `46d2680` | per truth.md (read 2026-11-02), recounted 2026-12-24 |
| Freeze Gate | gate returns PASS, FAIL or NO_DECISION; a PASS needs at least 29 prompt pairs, a benign arm of 29 prompts and frozen provenance; flip rate bound 10 percent at 95 percent confidence; Run 1 had 0 to 5 such pairs | FG3, FG4 | `freeze_gate/tables.py:33-47` and `:400-406`, `PREREG.md:15-16` (0.9 ** 29 = 0.047), read, not run; the 0 to 5 pairs per truth.md | `freeze_gate` `46d2680` | 2026-12-24 |
| blackbox_lab | 130 of 130 top 10 lists equal in order (26 layers, 5 prompts); layer 25 top 1 52 of 52, max abs logit diff 0.0 | BL14 | script over `reports/jlens_parity.json` `a_reference.layers[*].prompts[*]`, `ours == reference`; `reports/jlens_parity.json:155-157` | `blackbox_lab` `873ae7c` (report written at `79dc07a`) | 2026-12-15 |
| blackbox_lab | pooled AUC 0.9058, 0.9715, 0.9799 at layers 10, 16, 23, gate 0.8, PASS; 12 categories, 142 words, 770 within, 9,241 cross; in sample 0.9097 (caveat only); furniture 0.7603, speech verbs 0.7760, tools 0.7763 at layer 10 | BL24 | `live/focus_calibration_v3.json:326,400,474`, `:24`, `:316,321,324`, `:535-539`; `configs/focus_constants_v3.json:32`; `configs/focus_holdout_categories_v3.json:8546-8555`; `live/focus_mode_check_v3.json:79` | `blackbox_lab` `873ae7c` (run at `0ddfa35`) | 2026-12-15 |
| blackbox_lab | float32 [2186, 2304], 11 of 11 PASS; 100 of 100; 0 of 116, bit exact, 5 prompts; median 0.00978669, max 0.0162791, 111 rows | BL7, BL8, BL9 | `reports/layer12_report.md:3,9-19` (generated by report.py, 11 PASS rows counted) | `blackbox_lab` `873ae7c` | 2026-12-15 |
| blackbox_lab | 28 findings, 12 minor, 16 nit, 27 confirmed, 1 plausible; 6.76 percent variance | BL28, BL22 | script over `reports/overnight2_review.json` findings (`verified_severity`, `status`); `live/word_xy.json:6` | `blackbox_lab` `873ae7c` | 2026-12-15 |
| blackbox_lab | all layer float32 captures: base [2186, 26, 2304], instruct [2986, 26, 2304]; top 1 2186 of 2186 and 2986 of 2986; tensor bytes equal on two Colab L4 VMs | BL11, BL37 | safetensors headers and both `_checks.json` files in `data/` (git ignored); the two VM equality per truth.md | `blackbox_lab` `e4692df` | 2026-12-24 (headers and checks reread) |
| blackbox_lab | Neuronpedia API: mean top 8 overlap 0.9583 (Jacobian lens, gate 0.8) and 0.9817 (logit lens, not gated), layers 10 to 24 | BL15 | `reports/jlens_parity.md:93` and `:126` | `blackbox_lab` `e4692df` | 2026-12-24 |
| blackbox_lab | cross site guard: 11 new cases, 7 failed first, 5 of 5 planted mutations caught | BL21 | `progress.md:49` at `e4692df` (line 11 at `873ae7c`); session log only | `blackbox_lab` `e4692df` | 2026-12-24 |
| blackbox_lab | offline viewer: one HTML file, about 151 MB (151026298 bytes), 3 of 3 cells | BL18 | `ls -l reports/jlens_viewer/index.html` (git ignored); the 3 of 3 per truth.md | `blackbox_lab` | 2026-12-24 (size reread) |
| blackbox_lab | SPEC commit `554750b` before capture code commit `85c44a9` | BL5 | `git merge-base --is-ancestor 554750b 85c44a9` | `blackbox_lab` `e4692df` | 2026-12-24 |
| Easley Dunn | Aug 2026 to Oct 2026 | E15 | offer letter and SEVP dates | n/a | 2026-11-10 |
| Easley Dunn | YOLO11; 23 regression test functions (6 in test_tracker.py, 21 to 27, and 17 in three new files); four clips, six approaches; 14.29 degrees where the docs said 3.3 | E5, E5b, E5c, E5d, E15 | per truth.md | not named here (E15 Limits) | per truth.md |
| Research | IJRASET Vol 11, Issue VIII, Aug 2023, second of four, DOI 10.22214/ijraset.2023.52452 | E10 | DOI and PDF first page | n/a | 2026-11-10 |
| Yashoda | Nov 2022 to May 2023 | E2c | user statement | n/a | 2026-11-10 |
| RB Associates | Aug 2021 to Sep 2022, four processes | E13 | user statement | n/a | 2026-11-10 |
| SSN College | May 2021 to Jun 2021, YOLOv5 | SC1, SC2 | user statement | n/a | 2026-11-10 |
| USC | Jun 2024 to Dec 2024, two PyTorch models, RITE and FIVES | E3a, E3b | user statement | n/a | 2026-11-10 |

## Repo visibility

Checked **2026-11-19** with `gh repo view Chunduri-Aditya/<name> --json visibility,url` and
`git -C <path> remote -v`. A card links GitHub only when the repo is PUBLIC and its remote
history passed the exposure gate: `git log --remotes --format='%an <%ae>%n%b' | grep -icE
'co-authored-by|claude|anthropic'` prints 0 (positive control on a known trailer printed 1).

| Card | Repo | Visibility | Remote | Gate | Card link |
|---|---|---|---|---|---|
| agent-shield | agent-shield | PUBLIC | origin | not rerun (link predates WP3) | github |
| twin | none on GitHub for `~/Desktop/twin` | n/a | none | n/a | request access (T1) |
| ai-remixmate | ai-remixmate | PUBLIC | origin | not run; linked by the owner's decision of 2026-12-24 | github |
| akashic-tree | AkashicTree | PRIVATE | origin | n/a | request access |
| ai-health-journal | journal-agent (a separate ai-health-journal repo is also PUBLIC) | PUBLIC | origin | not rerun | github |
| attention-drift-detector | attention-drift-detector | PUBLIC | origin | not rerun | github |
| sourcewarden | sourcewarden | PUBLIC | origin | not rerun | github |
| metalearnml | MetaLearnML | PUBLIC | origin | not rerun | github |
| profile-rag | profile-rag | PUBLIC | origin | not rerun | github |
| chatdb | ChatDB | PRIVATE (404 without a login, 2026-12-24) | origin | n/a (private) | request access |
| taintgate | none (`gh` cannot resolve taintgate; `git remote -v` empty on 2026-12-24) | n/a | none | n/a | walkthrough (on no host) |
| company-agents | Company_Agents_skeleton | PRIVATE | origin | n/a | request access |
| persona-rag | Personal-persona-chatbot (`twin` redirects) | PUBLIC | no local clone; bare clone in scratchpad | PASS: 0 hits over all branches; 7 commits, all by Aditya under two author names | github, new |
| racket-vision | racket-vision | PRIVATE | origin | n/a (private) | request access |
| spectraguard | spectraguard | PRIVATE | origin | n/a (private) | request access |
| traderbot | traderbot | PRIVATE (404 without a login, 2026-12-24) | origin | FAIL: 14 hits (`Claude-Session:` trailers on 9 commits, branches `origin/claude/*`) | request access |
| freeze-gate | none (`gh` cannot resolve freeze_gate or freeze-gate; no answer without a login, 2026-12-24) | n/a | none | n/a | walkthrough |
| blackbox_lab | blackbox_lab | LOCAL ONLY | none (`git remote -v` empty) | not run: 8 commits name a nickname and 6 name internal agents or models (retrieval sheet section 6) | walkthrough |
| model-behavior-lab (removed) | Model-Behavior-Lab | PUBLIC | origin | n/a | card removed |

## Claim map

One row per card: the numbers it prints, and where each one comes from.

| Card | Printed numbers | Truth ID or row |
|---|---|---|
| agent-shield | 24, six modules, 5/1/6/1/5/6; 2,963, 24 skipped, `1f47132`; 31 of 31, 13 of 13, 2026-10-15; 15 claims; 55 and 494 characters, `920c397`; n=5, 5 of 5, ASR 1.000, 2026-05-24, 3 of 20; 13 models, 240, 9 of 13, 54, 45, 23, 4, 236, 163; DOI; 30, 8 modules; 5 channels, 2 of 5; 128 bit, 47 jobs, 17 smoke, 30 main; 10 of 10, 1 of 1, 0 of 6; n=5 per cell, 3 calls, 5 of 5, 0 of 5; 3 epochs, 50 images, 0 of 50, 6 of 50, 7 of 50, 16 of 50, 12 of 50; MIT | A1, A2, A3, A4, A5, A6, A7, A9, A11, A16, A17, A23, A24, A25, A26, A27, AR2, AS1, RS1, SE2, SE3, DW1, ARP1, LIC1 |
| twin | 12,000; 86, 43, 43; SHA256, 600 s; 227, 1,636, 6 days, 2026-09-27 to 2026-11-12, 14, 12, 2; 2,638, 1, 11, 2026-11-24, dcbda19; 878, 875, 3; 20 of 20, 12 of 20, 15 of 20, 16 of 20, four runs; 7 spoken turns, 2026-10-04; four tools, two used, 28.3 s; voice suite 64, 3; mutation run 2026-10-03; three builds, one push; three attempts, 2026-11-12 | T2, T6, T7, T8, T9, T10, T11, T12, T13, T14, T15, T16, T17 |
| ai-remixmate | -14 LUFS; BS.1770-4; 8/16/32 bar grid; citation years 2015, 2016; 2 to 8 songs (RM5); 4x, 2.02 dB, 0.00 dB, 0.13 dB at 8x, 2 click tracks, -16.78 and -14.06 LUFS (RM3); 401, 5 of 20, three open findings (RM4) | RM1, RM2, RM3, RM4, RM5, -14 LUFS row; bar grid and years are non metric |
| akashic-tree | 9:16; Playground v2.5; 7 commits; 82 test functions; four stage script writer; one video, 15 seconds, silent | AK1, AK2 |
| ai-health-journal | 1.00 (27 of 27), 0.905 (38 of 42), 69; 0.855 to 0.968, 31 queries, `77403dd`; 408; case study figures | H1, H2, H3, H4, H5, H6, IMPROVEMENTS.md row |
| attention-drift-detector | 478; 52, 5 modules; MediaPipe 1.0.1, 0.10.13; 5 s, 1 s | AD1, AD2, settings row |
| sourcewarden | 2,256 in six indexes, 117, 2,061; 71 (20, 34, 17); seven actions; 15 minutes; Ed25519 | SW2, SW3, 15 minutes row |
| metalearnml | 0.5676 vs 0.0216, 0.57 vs 0.02, 0.407; benchmark figures; 16 models (7, 9); 112 tests, 2026-11-11, `ca03bd6`; 8 report files | M1, ML2, ML3, benchmark row, ML2 row, test count row |
| profile-rag | 0.889, 40 of 45; 0.979, 0.833, 48; 0.97, 0.958; 0.88; 500, 30; /health 200 on 2026-11-10; 55 to 153 s, 4 to 9 s, 0.1 CPU; 20 tests pass, 1 fails at `3f86d0b` | P1, P2, P3, PG5, PG6 |
| chatdb | DSCI 551, fall 2024 (team of three) | CD1 |
| taintgate | 90,284, 0.08 ms, 0.30 ms, 340 denies (326, 11, 3), read dates; 2026-10-31 to 2026-11-18; 24,901, 8,520 (34.2%), 7,570; 2026-09-17; 15 defects; 30 minutes; 255 in 21 files at `bf80270` | G1, G4, G5, G6, G7, G8, G9, test count row |
| company-agents | 238, 13, 283, 159; 137, 22; five malformed cases; 40 of 44 on 2026-12-07 | CAS2 |
| persona-rag | k=5 (Ask only), 3 sources, 0.6 (60%), +0.05 | Persona RAG row |
| racket-vision | 0.793 [0.765, 0.818]; 3,536; 0.037 [0.021, 0.056]; +0.756 [0.726, 0.784]; 0.665, 1 in 3; 1,171, 41; 538, 2 to 4 px; 2 px, 512x288; 9 channel, three frames, IMAGENET1K_V2; 0 of 36, 0.801, 0.849 (validation, RV2); 30,000, 8, 14,157, seven, 1.9 hours, 3,000, 512, seed 0 (RV6); 8 windows, 1 px, 2.34 ms, 200 calls (RV4); 320 in 26 files (RV7) | RV1, RV2, RV3, RV4, RV6, RV7, RV9 |
| spectraguard | 12.380 dB, 12.4 dB; 12 levels, 20 seeds; 0.9, 0.1; 0.65 at -11.070 dB; 1.00 at -14.310 dB; 0.90; 8.377; 4 dB; 8 requests, 1.1 GB; +12 to +31, 64 samples; 0.75 and 0.85 Nyquist; 422; 413, 12 MiB; 127.0.0.1; v0.1.0; 12 rows, 11 rows, 168, 9; channel 0, 128 samples | SG1, SG2, SG3, SpectraGuard rows |
| traderbot | 14 (fourteen); 21, 16; 27 of 27; 132; 16 commits, 15 of them on one day; sha256; one paper order, one share, 2026-09-29; cap of 3 orders; branch: 16 attacks, 4 of the 16; 18 vectors, 2 holes, 8 defects, 2026-11-03 | TB1, TB2, TB3, TB4, TB5 |
| freeze-gate | n=5; 5/5, 4/5, 5/5; 0/5; NO_DECISION, FAIL rescored; 210; 14 of 14 at `46d2680`; temperature 0; 4 bit, 3 bit, 8 bit; 29 pairs, 29 prompts, 10 percent, 95 percent, 0 to 5 | FG1, FG2, FG3, FG4 |
| blackbox_lab | 130 of 130, 26, 5, 125, 52 of 52, 0.0; 0.9058, 0.9715, 0.9799, 0.8, 12, 142, 770, 9,241, 0.9097, 0.7603, 0.7760, 0.7763; 1,556, 1; [2186, 2304], 11 of 11, 100 of 100, 0 of 116, 0.00978669, 0.0162791, 111; 28, 12, 16; 6.76 percent; 127.0.0.1; [2186, 26, 2304], [2986, 26, 2304], 2186 of 2186, 2986 of 2986, two VMs; 0.9583, 0.9817, top 8, layers 10 to 24; 11, 7, 5 of 5; 151 MB, 3 of 3; `554750b`, `85c44a9` | BL3, BL5, BL7, BL8, BL9, BL11, BL14, BL15, BL18, BL19, BL21, BL22, BL24, BL28, BL37 |

## Non metric numerals

These digits print and are not measurements: years and dates in periods and
read dates; version and model names (Sonnet 4.5, Llama 3.1 8B, Llama 3.3 70B,
Gemini 3.5 Flash, YOLO11, YOLOv5, Playground v2.5, Python 3.12, FTS5, TR-v1,
TR-v2, gemma); quantization names (q8_0, q4_K_M, q3_K_M); model names MobileNetV3 and IMAGENET1K_V2; hardware (Apple M3 Pro, RTX 2070); identifiers (127.0.0.1, v0.1.0, HTTP 413 and 422, DOI parts 10.5281, 20789431, 10.22214,
2023.52452; commit SHAs; SHA256 and sha256; Ed25519; ITU-R BS.1770-4); ratios
and grid sizes (9:16, 8/16/32 bar); CLI flags (`--cpus=0.1`); citation years
(Bernardes et al. 2016, Hafezi and Reiss 2015); Tailwind class names in the
data (`text-rose-400` and similar).

## Numbers deliberately not printed

- **904, 1,880, 774, 520+** (AI RemixMate tests): RM1 bans every test count for this project, so 1,976 and 138 came off the card on 2026-12-24.
- **0.971** (AI Health Journal crisis sensitivity on the older 56 case set): H1 bans it.
- **0.875** (AI Health Journal dense Recall@3 on the older 24 query set): H2 bans the older 0.88 to 0.98 figure. The card prints 0.855 on 31 queries.
- **42 of 42** (Company Agents verify gate): CAS1 is superseded, and the gate last read 40 of 44 on 2026-12-07 (CAS2). Never "all checks pass".
- **1,477** and **1,938** (twin tests) and **646** (twin mutation rows): replaced by T13 (2,638, 2026-11-24) and T12 (878). Never 979, 980 or "619 of 620" (T12 Limits).
- **28** (Agent Shield attack IDs): A4 says print "24 implemented attacks across six modules". Never 28 or 33 beside the paper's results.
- **47 / 48** as the profile-rag headline: P1 prints 0.889 on the current 45 questions, and 0.979 only with its earlier 48. The BM25 figure 40 / 48 is retired: P3 gives 0.833 as hybrid plus rerank recall@1.
- **508** (AI Health Journal tests): H4 gives 408 at `77403dd`. Never 326 or 393.
- **86** and **116** (MetaLearnML, now ML3), **14** (profile-rag) and **124** (taintgate) tests: superseded by the 2026-11-19 collections. **525** (taintgate): a collect count with no truth.md line, replaced by G8 (255 test functions). **19** (profile-rag): superseded by PG6.
- **318** (profile-rag corpus chunks): the corpus changes with every export, so the card prints no chunk count.
- **Twin voice latency and WER** (5.3 s, 0.86 s, WER 0.00) and every other figure quoted from twin's `docs/SHOWCASE.md` with no truth.md line: T6 records one live session and says to print no latency, and T7 says voice latency figures in docs are claims, not logs. **T4** (0 of 20, 10 of 20) never prints.
- **Agent Shield** TR figures 0.000, 0.150, 0.161, 0.434 (A12 to A14), and the persona_attribution figures (31 of 40, 21 of 40, Wilson bounds), which have no truth.md line.
- **Agent Shield, held 2026-12-15:** the AgentDojo audit line (24 of 25, ADJ2) and the v3 DOI, both held in this refresh as a default of the working session, not a decision by Aditya (rows ADJ2 and PRE2 are now in truth.md Section 1, so Aditya can choose to print them); the S1 answered denominators (Fable 5.1 23 of 77), because no truth.md row states 77, so the card prints A7's 240 per model; the 140 label gate, because the verdict quotes it from `README.md:30` and did not verify it.
- **Kappa** as agreement with humans: never printed.
- **Attention Drift Detector 0.94 F1**: AD1 bans it. The card prints no accuracy figure.
- **Easley Dunn frame counts** (785 of 873, 313 of 873, 790, 323, 3.3 deg) and span lengths: no truth.md line, and the repo cannot be named here (E15).
- **taintgate "1 denied in 10"** and "ten mutations": no truth.md line. G2 bans "blocked attacks".
- **AI Health Journal 26.6 ms vs 58.0 ms** embedding latency: not found in `docs/IMPROVEMENTS.md` at `77403dd` on 2026-11-19.
- **Any MetaLearnML search speedup.** M1: speedup claim criterion not met.
- **Model Behavior Lab results** (MB1).
- **Model Behavior Lab card** (removed 2026-11-19): INDEX.md verdict ARCHIVE and MB1. Its "4 eval axes" figure left with it.
- **racket-vision 1.13 px** median error (RV1 Limits), recall 0.983, the Core ML p50 (2.29 ms) and any startup or product plan. Since 2026-12-24 the Core ML p95 (2.34 ms) prints within RV4's Limits and the aim prints in RV9's wording only.
- **racket-vision, held 2026-12-15:** the events validation sweep (no test read, no truth row), 368 passed tests (a stale quote from before the 2026-12-08 test files), 545 collected tests (a collect count, not a pass count) and the demo clip F1 values (validation clips, quoted from `docs/DEMO.md`).
- **traderbot 364 tests** (README of a working branch, not main) and any backtest, live trade or return figure (TB1).
- **Freeze Gate defended counts** (1/5 each stored, 0/5, 0/5, 1/5 rescored): C23 and FG1 Limits. No Wilson or bootstrap interval prints.
- **SpectraGuard CSV bounds** (1 to 8 channels, 8192 to 65536 rows): left out to keep the card short; sourced at `v0.1.0:README.md` if needed.
- **blackbox_lab mode check AUC 0.909689, 0.986840, 0.993575** (`live/focus_mode_check_v3.json:79,86,93`): an in sample sanity check, not the gate. Only 0.9097 prints, as the "no power test" caveat (BL24 Limits).
- **blackbox_lab memory and compute figures** (8.94 GiB, 9.74 GiB, 7.17 compute units, 676.0 s): session log only (BL7 Limits, BL12, BL44).
- **blackbox_lab commit and line counts** (126 commits, 15693 source lines): BL1 and BL4 hold them, but BL2 bars any reading of sole authorship, so the card prints neither.
- **Any dollar amount** (T2, A6 caps and spend): the showcase rule bans dollar figures.

## Resume PDF

`public/Docs/Aditya_Chunduri.pdf` is the one resume for the portfolio, built on
2026-12-24 in career-ops from
`output/resume-2026-12-24/portfolio/portfolio-2026-12-24-spec.json` and its
claims file, sha256 `3468c941…aaf5645`. The resume gate passed it that day: one
page, fill 99.3 percent, every number checked against truth.md Section 1, all
five roles and titles as in cv.md. Projects: MetaLearnML, AI Health Journal,
racket_vision, blackbox_lab. The first three are the owner's choice from a
ranking by strength of evidence; blackbox_lab replaced taintgate at his word
the same evening, and the gate passed the page again. It lists two preprints (rows PRE2 and A1); the site lists one until
the owner decides on PRE2.

## Portfolio PDF

`public/Docs/Aditya_Chunduri_Portfolio.pdf` is the upload version of this
site. `npm run export:pdf` builds it from `content.ts` alone, so it goes stale
on any `content.ts` change until rerun (WP4).
