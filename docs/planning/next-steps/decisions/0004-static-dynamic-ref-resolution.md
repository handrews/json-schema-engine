# 0004: Static resolution of `$dynamicRef` in compiled artifacts

**Status:** accepted 2026-09-21 (owner decision, on the evidence in
[the investigation](../investigations/dynamic-ref-static-resolution.md));
amended 2026-09-21 to cover `$recursiveRef` (see the amendment below).

## Context

The compiled tier classified every schema object holding `$dynamicRef` as an
interpreted island, together with its whole subtree, because the reference
resolves against the dynamic scope of the evaluation (D8). On the OpenAPI
3.1 schema that cost 20 of the compiled tier's 22 µs per document: thirteen
trampoline entries, each building a fresh interpreter state, applying two
schema objects through the interpreter's generic path, and parsing two URLs,
to evaluate a target that is a single `type` check. The same schema with its
references made static ran in 2 µs. Backlog item E4 ("island re-entry")
had asked for measured benefit before any change to the trampoline.

## Decision

The planner resolves a `$dynamicRef` site at plan time when every path that
can reach it yields the same target, and compiles that target as an
ordinary static edge, exactly like `$ref`. Sites that are not provably
stable island as before.

- **Why the resolution is decidable.** `resolveDynamic` is a pure function
  of the registry snapshot, the reference, the lexical base, and the dynamic
  scope. Its scope-independent steps (the lexical target must exist; a
  fragment-free or pointer reference and a target without a bookending
  `$dynamicAnchor` behave like `$ref`) now live on the registry
  (`SchemaRegistry.dynamicReference`) and are shared by both tiers. For the
  scope walk, the trampoline being one-way means a compiled site is reached
  only through compiled ancestors, so the dynamic scope at the site is the
  chain of unit base URIs from the artifact root, which the planner knows.
- **The analysis.** Per anchor name, a forward dataflow over the unit graph
  computes for each unit the set of resources that can be the outermost
  declarer of that anchor when evaluation arrives at it: seeded at the
  artifact root, propagated along every planned edge (in-place or child,
  conditional or not), joined by union. A site whose set maps to one target
  is stable; two or more targets is unstable. The graph over-approximates
  real paths, so the analysis errs only toward islanding. Because a
  resolved site adds its target's subtree, and so new paths, the plan is
  built in rounds: each round rebuilds from scratch under the current site
  decisions and re-settles; decisions move only unknown → resolved →
  unstable, so the loop is bounded by the number of sites.
- **Facts, not keyword names (D1).** Reference applications carry a
  `resolution` fact (`"dynamic"` for `$dynamicRef`, `"recursive"` for
  `$recursiveRef`); `$dynamicRef` lowers exactly like `$ref`, the plan
  holding the target. A dynamic-scope keyword whose applications carry no
  `resolution` the planner can discharge still islands.
- **`$recursiveRef` was excluded at first.** 2019-09's degenerate form
  kept islanding under the original decision; the amendment below brings
  it through the same analysis with `hasRecursiveRoot` in place of
  `dynamicAnchor`.
- **Diagnostics.** `explainCompilation` lists every resolved site
  (`resolvedDynamicSites`: unit, keyword, reference, target, winning
  resource) and the plan census counts them, so a regression back to
  islands is as loud as any other classification change.

## Amendment (2026-09-21): `$recursiveRef`

2019-09's `$recursiveRef` is the degenerate case of `$dynamicRef` (D8):
one unnamed flag per resource root (`$recursiveAnchor: true`) instead of a
name-keyed anchor set, and the rebinding target is always the winning
resource's root. It now goes through the same analysis:

- The scope-independent steps live on the registry
  (`SchemaRegistry.recursiveReference`: the lexical target, and whether the
  reference rebinds at all — only for an absent or empty fragment whose
  target resource has a recursive root), shared by the interpreter's
  `resolveRecursive` and the planner, so the tiers cannot drift.
- The planner's sites carry a kind: a `$dynamicRef` site keys its dataflow
  on the anchor name with `dynamicAnchor` as the declarer predicate; every
  `$recursiveRef` site shares one dataflow with `hasRecursiveRoot` as the
  predicate, and a winner maps to `rootRef(winner)`. Seeding, joining,
  rounds, and the monotone unknown → resolved → unstable decisions are
  unchanged. `$recursiveRef` lowers like `$ref`; the serializer is untouched.
- Evidence: 2019-09 plan census dynamic islands 49 → 2 (the suite's
  "multiple dynamic paths" and "dynamic destination" groups, the same
  two-declarer shape as 2020-12's one remaining island), 47 sites resolved,
  among them all 19 `$recursiveRef: "#"` sites of the 2019-09 metaschema;
  list-mode islands 56 → 9 (7 `unlowerable` nested consumers, as before).
  A recursive seed corpus (`RECURSIVE_SEEDS`) mirrors the dynamic one in the
  differential and fuzz legs; `recursive-resolution.test.ts` checks every
  planned target against the interpreter's traced target over
  `recursiveRef.json` and `unevaluated*`'s recursive groups; the 2019-09
  suite legs, the fuzz legs (2019-09 flag/list/annotations/evaluator and
  the 2020-12 legs), the produce-recipe sweep, and the spike gate are green.
- Measured: the D8 tree fixture (an extension re-entering its base's
  recursion, a three-level instance) compiled flag 2.40 → 0.034 µs per
  evaluation, the island's trampoline entries gone.
- Not changed: a resolved recursive site adds its target's subtree, so the
  2019-09 `totalUnits` and the produce-recipe sweep totals rose, exactly as
  2020-12's did under the original decision.

## Amendment (2026-12-08): specialization of path-dependent sites

A site whose target differs by path no longer islands. This supersedes the
"per-site dispatch" follow-up below, and is the design the Python engine
adopted on 2026-09-23 (its DESIGN.md D8), ported.

The schema that asked for it is an extensible recursive type: a base
`tree` declares an anchor and refers to it for its children, and two
extensions re-declare the anchor and `$ref` the base. The site inside the
base has one target under each extension, so it islanded, and every nested
node went through the interpreter.

- **Unit identity.** A unit is a schema location plus a _dynamic context_:
  for each split anchor, the first declaring resource bound on the path. A
  unit with an empty context is keyed by its location, as before; otherwise
  the key is the location followed by `|dynamic:{anchor}={winner}` or
  `|recursive={winner}` (`|` cannot appear raw in a URI). Copies of a
  location share one `SchemaRef`, so every emitted location is unchanged.
- **Splitting.** When settling finds a site with several targets, or one
  whose decision moved, it splits that site's anchor instead of marking the
  site unstable, discards the decisions made for the anchor, and plans
  again. Entering a unit binds each still-unbound split anchor its resource
  declares; a bound anchor is never overwritten, which is the "outermost
  declarer wins" rule. A site of a split anchor resolves from its unit's
  own context, so it is a static edge in every copy.
- **Every met site is re-derived each round.** A site resolved in an early
  round must not keep its winner when a later round adds a path with
  another declarer (the stale-decision case, found by the Python port and
  carried here as a seed).
- **In-place cycles and coverage** are keyed on location, not on the unit
  key, so a copy cannot hide a cycle; static coverage is computed per copy,
  since what a consumer may assume evaluated differs by declarer.
- **Bound.** `maxDynamicWinners` (default 16) caps the declaring resources
  one anchor may have. An anchor over the cap is not split and its sites
  island as in the original decision. At 0 nothing is split, and the plan
  is the one this ADR originally described: the census pins that held
  before this amendment are kept as the cap-0 pins and did not move.
- **Serializer.** Unchanged. It already keyed functions, tables and inline
  sets on the unit key and took locations from the unit's ref.

Evidence: the plan census has no `dynamic` island in either dialect
(2020-12 1 → 0 with one split anchor; 2019-09 2 → 0 with two); the
extensible tree, in both dialects, agrees with the interpreter on every
surface including a standalone module; the fuzz seed corpora run at the
default cap and at 0.

Known limit: a copy carries every anchor bound above it, including anchors
no site below it reads, so unrelated split anchors multiply copies. Pruning
the context to the anchors a subtree reads is backlog E15.

`PlannedUnit.key` and the keys an explanation reports are no longer always
locations, which is a breaking change to the plan's public shape.

## Alternatives

- **Island re-entry** (E4 as originally framed): let interpreted code call
  back into compiled units. Rejected: it breaks the one-way trampoline that
  the channel analysis relies on (DESIGN.md §7) and still pays the
  per-entry cost for the common case, which this decision removes.
- **Registry-wide rules only** (fragment class, bookending, root declares
  the anchor, unique declarer in the registry): sound and simpler, but
  scope-blind. It covers the OpenAPI schema and the metaschema as root, yet
  leaves a `$ref` into the 2020-12 metaschema from a non-declaring root
  with its ~19 `#meta` islands, and about 14 of the suite's 20 groups. The
  dataflow subsumes it and covers 19 of 20 groups plus that pattern.
- **Per-site runtime dispatch** for unstable sites (compile one target per
  possible resolution and select by the first scope entry that declares
  the anchor): deferred until a real schema needs it; the single unstable
  suite group is the only known case.
- **Interpreter-side tuning alone** (memoized URI resolution, cheaper
  fragment state): measured at 14% on the same corpus; worth doing later,
  but it leaves the trampoline in the hot path.

## Evidence

- Investigation measurements: compiled 22.2 µs as was, 2.0 µs with the
  references made static, 19.1 µs with resolution memoized; one island
  entry 2.22 µs versus 0.018 µs for the static reference.
- After the change (`bench/harness.ts`, `oas-document`): compiled flag
  45 µs → 4.0 µs per document on the hot row, 22 µs → 4.0 µs on the valid
  instance; the harness's document-equality oracle passes on every row.
- Plan census (2020-12): dynamic islands 59 → 1 (the suite's "multiple
  dynamic paths to the $dynamicRef keyword"), 58 sites resolved; 2019-09,
  draft-07, and draft-06 unchanged. The CSP check emits 350 standalone
  modules over 1197 verdicts (was 332 over 1164).
- `packages/compiler/test/dynamic-resolution.test.ts`: over every
  `dynamicRef.json` group and `unevaluated*`'s dynamic cases, the target
  the planner chose for each resolved site equals the target the interpreter
  applied, observed through its trace; a fixture corpus of stable and
  unstable shapes agrees with the interpreter on every output surface.
- Every official-suite leg, the differentials, the codegen goldens, and
  the fuzz legs (flag, list, annotations, evaluator, and the four other
  dialects) are green with zero divergence; a full 200k-case flag run was
  also clean.

## Consequences

- D8's compiler clause is amended; DESIGN.md §7's one-way invariant is
  untouched (a resolved target is a static edge, not code inside an island).
- Schemas that previously islanded on `$dynamicRef` now emit standalone
  modules and pass the CSP check; `emitStandalone` refuses only genuinely
  unstable sites.
- The codegen golden set carries both an unstable-site island and a
  statically resolved case; the island-pinned tests moved to unstable
  fixtures so the trampoline stays covered.
- The interpreter tier is unchanged in behavior and speed; its generic
  per-application cost still bounds whatever islands remain.

## Compatibility

No verdict, error, annotation, or trace output changes: every parity gate
is at zero divergence. Public additions only: `SubschemaApplication.resolution`,
`SchemaRegistry.dynamicReference`, `PlannedApplication.dynamic`,
`CompilationExplanation.resolvedDynamicSites`, and the census field.

## Follow-up work

- `$recursiveRef` through the same analysis: delivered 2026-09-21 (the
  amendment above); 2019-09 dynamic islands 49 → 2.
- The interpreter-side items in the investigation note: memoized reference
  resolution, elided scope-array copies, cached cycle keys, per-node
  present-keyword lists, memoized `child`, fragment state reuse.
  Delivered 2026-09-21 (see the note's "Delivered" section): interpreter
  flag rows 3.6–5.9× faster than at this decision, compiled rows unchanged.
- Per-site dispatch for unstable sites if a real schema needs it.
  Superseded 2026-12-08 by specialization (the amendment above).
- Re-run `bench/external` against ata-validator and json-schema-library
  and refresh the comparison document's `oas-document` rows.
