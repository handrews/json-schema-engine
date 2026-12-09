# Project status

The authoritative statement of what is built, what is deliberately staged
for later, and which quality gates run where. Prose elsewhere (README,
DESIGN.md milestone notes, guide pages) defers to this page when they
disagree — and a disagreement is a bug worth filing.

Last updated: 2026-10-06 (ADR 0007, informative errors, on top of
ADR 0006, per-resource dialects, on top of ADR 0005, atomic and duplicate-checked
registration with explicit `unregisterSchema`, on top of ADR 0004, static
`$dynamicRef` resolution in
the compiled tier, on top of 0.0.1 publication readiness,
on top of M9a plus the IETF draft-03 semantic
reconciliation, the output model, and the compiled tier's registry
snapshot: two-kind record channel, keyword relevance, accept-only
dependency data, formats by name with levels and orthogonal controls,
artifacts frozen at compile time).

The channel separates exact-value annotations from keyword dependency
information (DESIGN.md §4; ADR 0002), evaluation applies draft-03 §12.2
relevance, and output follows ADR 0003: six format names (`flag`, `basic`,
`detailed`, `verbose` from IETF draft-03 §13; `list`, `hierarchical` from the
machines-oriented proposal) at three levels, with annotation selection,
error params, source positions, and the trace as independent controls on
the flat `Result.errors`/`Result.annotations` surface, and a typed
`OutputOptionsError` for unsupported combinations
([guide](docs/guide/output-formats.md)). The compiled tier renders every
format at both levels from a recorded application tree
(`compileEvaluator`); the public release sequence is tracked in
[docs/planning/next-steps](docs/planning/next-steps/README.md).

The evidence for the draft-03 claim — fixtures, suite and parity results,
resource posture, benchmark context, and the known divergences — is collected
in [docs/conformance.md](docs/conformance.md).

`0.0.x` versions of `@json-schema-engine/core`, `compiler`, `formats`, and
`dialect-draft04` are being published for initial public feedback on both the
functionality and the documentation; APIs may change before 1.0 ([ADR
0001](docs/planning/next-steps/decisions/0001-first-release-scope.md)). The
downstream-project smoke (P3) passed unchanged against `65de809` on
2026-09-14; registry publication and outreach are owner-controlled.

## Built and gated

| Area                                             | State                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Interpreter (`@json-schema-engine/core`)         | Complete for draft 2020-12, 2019-09, draft-07, draft-06: evaluation, a two-kind record channel (annotations carry the keyword's own value; applicator keywords produce dependency data that never reaches output, and only when they accept), draft-03 §12.2 relevance (an accepting keyword's rejecting sub-evaluations lose their errors; `if`/`then`/`else` are separate keyword results with `if`'s outcome as dependency data), every output format at each supported level from one record set (draft-03 `detailed`/`verbose` trees included), `$dynamicRef`/`$recursiveRef`, `$vocabulary` dialects, loaders, source positions, security bounds.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Compiler (`@json-schema-engine/compiler`)        | Operational: flag-mode and list-mode artifacts, runtime evaluated-set tracking in both output modes (`unevaluated*` units compile as tracked regions instead of interpreting; flag mode keeps static-coverage licensing as its fast path, list mode always tracks — static licensing is flag-only sound), list-mode annotation collection (`compileList` `annotations` selection — interpreter-exact units and order, Basic document's annotations side included), plan-time resolution of resolution-stable `$dynamicRef` sites (ADR 0004; a per-root dataflow over the unit graph) with an interpreter trampoline for the remaining islands, over a registry snapshot taken at compile time (later registrations, re-registrations, and dialect changes never reach an artifact — E1), CSP-safe standalone emission (flag-only). Compiled output scope: every format at both levels (`compileEvaluator`); `compileValidator` and `compileList` remain the flag and flat-list artifacts. All five supported dialects compile natively (M6.6) — the gate is capability-based (a dialect compiles when its present keywords lower; `refIgnoresSiblings` mirrored generically), so dialect packages become compilable through the public surface alone. Full-suite differentials (flag + list + annotations, all dialect directories) and fuzzing (`FUZZ_ANNOTATIONS` leg included) referee both tiers. Compiled evaluators (`compileEvaluator`): the list artifact records each application's node — locations, keyword verdicts, the records it raised, islands grafted from traced fragments — and renders every format at both levels and the trace through core's renderers — a `verbose: true` artifact retains the irrelevant records (dropped errors in drop order, dropped annotations in recording order) from the same emitted source — deep-equal to the interpreter over every official-suite case in five dialects and under the `FUZZ_EVALUATOR=1` leg. |
| Formats (`@json-schema-engine/formats`)          | All standard formats from their defining RFCs, including full IDNA2008 `idn-hostname`/`idn-email`; format-assertion vocabulary and `assertFormats` configuration, both compiled (asserting-format units lower through the engine's format table; standalone emission rejects them).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| AJV adapter (`@json-schema-engine/ajv-compat`)   | Emulated AJV v8 subset with executed-AJV fixture pins; mutation trio; companions (formats parity, discriminator, ajv-errors, ajv-keywords subset now including the mutating `transform`/`dynamicDefaults` as fixpoint passes). Internals hardened (M8.6): trace-based error mapping (compiled list primary, interpreter escalation for combinator context), lifecycle pins for the covered schema-registry scenarios, typed mutation non-convergence + plain-data interpreter routing + idempotence property leg. The 2026-07-12 audit found open edge-case defects in custom-keyword `compile` timing and discriminator/ajv-errors schema discovery; scope, current divergences, and links to deferred corrections are in [packages/ajv-compat/COMPAT.md](packages/ajv-compat/COMPAT.md).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| draft-04 (`@json-schema-engine/dialect-draft04`) | Complete as a separately packaged dialect assembled through core's public surface (DESIGN.md D11/M10): official draft4 suite zero-skip in BOTH tiers (M6.6 — the package's own keywords lower through exported IR; plan census: zero interpreted units over the draft4 corpus), format leg, list-mode differential, mixed-registry coexistence with 2020-12.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Structured error params                          | Opt-in `errorParams` channel in both tiers (DESIGN.md D13; ADR 0007). A message names what was wrong with what and `params` carry the same facts in full; each keyword builds one description that both tiers realize, rendered only when an error is shown (`KeywordContext.report`). Each keyword reports once (`required` with `missing`, `uniqueItems` with `duplicates`), and an applicator reports a `false` subschema once at its own location, naming the keys it rejects; `schema is false` units remain for the root, `$ref`, `then`/`else`, and `anyOf`/`oneOf` branches. ajv-compat rebuilds AJV's shapes from these params, output unchanged.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Trace + schema-walk surface                      | Stable (promoted from `@alpha` at the M9a publication-readiness pass): `trace: true` on any non-flag output renders the evaluation trace (`Result.trace`, `TraceUnit`); `walkSchema` walks schema positions by dialect keyword facts. Both tiers: a compiled evaluator records the tree and renders it through the same code.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

## Gates and where they run

| Gate                                                                             | Where                                    | Notes                                                                                                                                                                                                                                                                                                                                              |
| -------------------------------------------------------------------------------- | ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Type check, lint, format, full test suite, API docs                              | Per-PR CI + local                        | `npm run verify` aggregates the local set.                                                                                                                                                                                                                                                                                                         |
| CSP check (standalone artifacts under `--disallow-code-generation-from-strings`) | Per-PR CI + local                        | `npm run csp:check`.                                                                                                                                                                                                                                                                                                                               |
| Fuzz differential (interpreter vs compiler, params-refereeing list mode)         | Smoke in per-PR CI; full budget local    | `npm run fuzz`; `FUZZ_LIST=1` for list mode; `FUZZ_EVALUATOR=1` for structured output (hierarchical + trace, both artifact levels); `FUZZ_DIALECT=draft7\|draft6\|draft2019-09` seeds from that dialect's suite (CI smokes those legs too).                                                                                                        |
| Oracle fixture drift (ajv-compat capture scripts vs committed fixtures)          | Per-PR CI                                | Re-runs capture against the installed AJV.                                                                                                                                                                                                                                                                                                         |
| Benchmark gate (compiled flag mode vs AJV)                                       | Local, before merging perf-relevant work | Runner variance makes CI benchmarking noisy; results recorded in DESIGN.md notes.                                                                                                                                                                                                                                                                  |
| Official-suite zero-skip discipline                                              | Per-PR CI (inside the test suite)        | The eleven full-suite dialect legs pin EXACT run counts (`exactRun`); a submodule bump is a deliberate count update. Vitest-level skips are zero repo-wide (native `.skip`/`.only` lint-banned in test files); an evaluation error fails its case directly; the runner's skip mechanism is self-tested through a recorder harness, not real skips. |
| Plan-classification census (exact static/interpreted counts per dialect)         | Per-PR CI (inside the test suite)        | `explainCompilation` + `runPlanCensus` over every suite dir, flag AND list modes — a silent static→interpreted flip is behaviorally invisible (fallback is correct) but fails these pins.                                                                                                                                                          |
| Gate self-tests (sensitivity + planted divergence + minimizer class guard)       | Per-PR CI (inside the test suite)        | The list-mode comparison, the factory routing, and the minimizer's class preservation each have tests proving they detect what they claim (FUZZ_LIST-incident lesson).                                                                                                                                                                             |
| Line/branch coverage (compiler + ajv-compat sources)                             | Per-PR CI step + local                   | `npm run coverage` (report + json-summary); thresholds only on ajv-compat's lifecycle surface (index.ts, mutate.ts) — compiler files are report-only, their gates being the suite/differential/fuzz/census stack.                                                                                                                                  |
| Publication artifacts (dist builds + offline tarball install + smoke)            | Per-PR CI + local                        | `npm run pack:check`: packs the five publishable packages, installs the tarballs into a throwaway consumer with `npm install --offline` (any registry contact fails), runs a runtime smoke per package, and type-checks a consumer against the published d.ts graph.                                                                               |
| Bowtie conformance (all five dialects through the IO-protocol harness)           | Per-PR CI job + local                    | `npm run bowtie`: builds `localhost/json-schema-engine-bowtie`, smokes it, pins EXACT per-dialect counts (1299/1259/927/839/618) with zero failures/errors/skips. Image never pushed; public bowtie.report listing requires the owner's submission (M9b).                                                                                          |
| Bench harness (real-world corpora vs ajv + hyperjump)                            | Report-only: CI artifact + local         | `npm run bench:harness` over vendored and generated corpora (bench/corpora/README.md); every output format timed per verdict partition on both tiers, compiled rows oracled by document equality; verdict oracle before timing; no thresholds — the spike bench gate stays enforced locally; `npm run bench:compare` joins two results files.      |

## Deliberately not done yet

These are staged, not overlooked. Each is gated on an explicit decision
or milestone:

- **`@json-schema-engine/ajv-compat`.** Stays `private: true` and ships in
  a follow-up release after adaptation to the record model and fixes for
  its open defects ([ADR 0001](docs/planning/next-steps/decisions/0001-first-release-scope.md));
  consumers take an `npm pack` tarball meanwhile (CONTRIBUTING).
- **Bowtie submission.** The harness (all five dialects) runs locally
  and in CI with exact pins; the PR to Bowtie and the bowtie.report
  listing are made by the owner personally (no automated PRs, ever —
  project policy).
- **ajv-compat draft-04 class.** Recorded, not built (DESIGN.md M10
  notes).
- **ADR split of DESIGN.md, corepack evaluation, the dialect/keyword authoring
  guide, explicit dialect overrides, and other recorded follow-ups:** DESIGN.md deferred
  register. (Coverage thresholds and `explainCompilation` were
  discharged 2026-07-09 by the testing-lessons hardening.)
- **Registry correctness (D8–D15 in the
  [backlog inventory](docs/planning/next-steps/backlog-inventory.md#dialects-registry-and-extension-apis)).**
  Recorded 2026-09-22 from the Python engine's P10–P14 fixes and confirmed
  here by probe. D9, D10, and D12 are delivered (ADR 0005, 2026-09-23):
  registration is all-or-nothing, duplicate `$id`s and anchors and a
  fragment-only `$id` are typed errors, and a failed fetch keeps the rest
  of the load queue. D11 is delivered (ADR 0006, 2026-09-23): `$schema`
  governs the resource it roots, the async paths assemble a dialect an
  embedded resource declares, and `validateSchemas` checks each resource
  under its own metaschema inside registration. D8 is delivered
  (2026-10-13): every `schemaLocation`/`absoluteKeywordLocation` is a
  URI whose fragment percent-encodes exactly what RFC 3986 forbids, with
  one encode/decode pair in `uri.ts`. D14 is delivered (2026-12-08): a native stack
  overflow while assembling the output, or inside a runtime-compiled
  artifact, is a `MaxDepthExceededError` like the interpreter's own. Still
  open: `locate` mishandling an anchor fragment and message-only error
  context (D13), and the data-position navigation item shared with the
  Python engine (D15). None of those is exercised by the official suite,
  which is why the gates are green.

## Known positioning facts

- Compiled **flag-mode** validation is at-or-faster than AJV on the
  benchmark gate corpus (enforced threshold: never slower).
- **List-mode / all-errors** output is slower than AJV **by design**: it
  never short-circuits and reproduces the interpreter's error units
  exactly (order included). Choose flag mode for hot paths.
- Compiled **annotation collection** runs ~40–55× faster than
  interpreted collection on the payload/migration harness corpora and
  ~11× on the consumer-rooted OAS 3.1 corpus (report-only,
  2026-09-06).
- **Consumer tracking** (2026-07-10) puts dynamic-coverage
  `unevaluated*` shapes at AJV-class speed (0.4–0.7× AJV, spec-correct
  where AJV short-circuits `anyOf` incorrectly under a consumer) and
  lifts the OAS 3.1 corpus from interpreter-parity to ~40k ops/s flag /
  ~18k list (~19×/~9×, flag ~13× ahead of Hyperjump); only genuine
  `$dynamicRef` islands stay interpreted there.
- **Static `$dynamicRef` resolution** (ADR 0004, 2026-09-21): a
  `$dynamicRef` site whose target is the same on every reaching path
  compiles as a static edge. The `oas-document` compiled flag row goes
  from 45 µs to 4.0 µs per document (45k → 250k ops/s); the 2020-12
  plan census goes from 59 dynamic islands to 1, with 58 sites resolved;
  the CSP check emits 350 modules (was 332).
- **Specialized `$dynamicRef` / `$recursiveRef` sites** (E14, ADR 0004's
  second amendment, 2026-12-08): a site whose target differs by path is
  compiled as one copy of the shared units per declaring resource instead
  of an interpreted island, bounded by `maxDynamicWinners` (default 16;
  `0` restores islanding). The plan census has no dynamic island in
  2020-12 or 2019-09 (was 1 and 2), and the CSP check emits 351 modules.
  Ported from the Python engine.
- **Polymorphic record shapes** (E12, 2026-09-07): over a wide
  `properties` schema, records whose field sets differ used to put
  compiled flag mode and AJV alike at interpreter speed, the plain-data
  presence probe going megamorphic over the differing shapes. The probe
  is now `key in obj` rather than a value load, and on the
  `records-sparse` harness corpus compiled flag runs ~232 ops/s for 2000
  records against AJV's ~44 and the interpreter's ~37 — while
  `records-uniform` holds at ~27k ops/s, unchanged. `in` was the only
  candidate measured fast on both: the own-check probes reach the same
  sparse figure but cost ~50× on uniform records.
- **Compiled structured output** (2026-09-07): `compileEvaluator` renders
  every relevant-level format from one recorded application tree. On the
  harness corpora compiled `hierarchical` runs ~5–24× the interpreter's,
  `list` with the trace ~3–6×, `detailed` ~2–4× (report-only); recording
  the tree costs about 4× the compiled flat list on the payload corpus;
  since E12 `records-sparse` shows a real compiled margin there too
  (`hierarchical` ~6×, `list` with the trace ~4×, `detailed` ~3×).
- **Compiled verbose level** (2026-09-07): a `verbose: true` evaluator
  retains the irrelevant records from the same emitted source. On the
  harness corpora compiled `list` at the verbose level runs ~5–13× the
  interpreter's and `verbose` ~3–9× (report-only); since E12
  `records-sparse` runs ~5× (`list` at the verbose level) and ~3.6×
  (`verbose`), the retention now being the dominant cost there rather
  than the presence probe.
- **Relevant-level rendering follows the records** (2026-10-13): the
  interpreter leaves record-free applications out of its located tree
  (`toRenderNode`'s `pruneEmpty`), a compiled evaluator prunes them
  before `detailed` condenses them away, path nodes cache their
  materialized path, a schema position's location string is built once,
  and the renderers allocate less per node. On the harness corpora
  (report-only, after/before ops/s): interpreter `hierarchical` and
  `list` 1.1–1.7×, `detailed` 1.2–2.2× (interpreter) and 1.2–5.5×
  (compiled, `records-sparse` the high end), `verbose` 1.1–1.3×
  (interpreter) and 1.3–2.2× (compiled); compiled `hierarchical` and
  `list` rows within ±10%. Documents are unchanged. The remaining cost
  of a large `verbose` render is the objects themselves: a third of it is
  the collector, in both this engine and the Python port.
- ajv-compat is a **migration adapter for a documented subset**, not a
  full AJV clone; divergences are enumerated in COMPAT.md and enforced
  by fixture tests and a suite-differential golden set.
