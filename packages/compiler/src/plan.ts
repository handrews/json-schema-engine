// Compilation planner (M6.2): classifies every reachable schema node as a
// static (compilable) or interpreted (trampoline) unit, using ONLY public
// core APIs and analyze() facts — never keyword names (D1). Conservative by
// design: anything uncertain falls back to the interpreter, which is always
// correct.

import {
  UnresolvableRefError,
  schemaLocation,
  type Engine,
  type JsonValue,
  type LowerMessageHelper,
  type SchemaRef,
  type SchemaRegistry,
  type StaticFacts,
  type SubschemaApplication,
} from "@json-schema-engine/core";

/** Why a unit is interpreted rather than compiled. */
export type FallbackCause =
  // a dynamic-reference site the plan cannot resolve: its anchor binds more
  // declarers than `maxDynamicWinners` lets it specialize, or the keyword
  // declares no `resolution` fact
  | "dynamic"
  | "unlowerable" // a keyword without lower(), or unevaluated* without static coverage
  | "cycle" // participates in a possible in-place cycle
  | "nonSchema"; // ref-into-data; the interpreter's D19 backstop reports it

/** Static evaluated-name coverage for one schema object (slice: own-node trio only). */
export interface StaticNameCoverage {
  names: readonly string[];
  patterns: readonly string[];
  coversAllNames: boolean;
  prefixCount: number;
  coversAllIndexes: boolean;
}

/**
 * A `$dynamicRef` or `$recursiveRef` application discharged at plan time:
 * its target was the same under every dynamic scope that can reach the
 * site, so it compiles as a static edge (ADR 0004).
 */
export interface DynamicResolution {
  /**
   * The resource that wins the outermost-first scope walk on every reaching
   * path — the one declaring the `$dynamicAnchor`, or the one whose root
   * declares `$recursiveAnchor: true` — or `null` when the reference
   * resolves lexically (for `$dynamicRef`: its fragment is absent, empty, or
   * a pointer, or the lexical target's resource declares no bookending
   * anchor; for `$recursiveRef`: its fragment is non-empty, or the lexical
   * target's root has no recursive anchor).
   */
  winner: string | null;
}

/** Which rebinding a site performs: `$dynamicRef` (by anchor name) or 2019-09 `$recursiveRef`. */
export type AnchorKind = "dynamic" | "recursive";

/**
 * One split anchor bound on the way to a unit: the first resource on the
 * path that declares it. For `kind: "recursive"` the anchor is the sentinel
 * `"$recursiveAnchor"` (the 2019-09 rebinding has no name).
 */
export interface DynamicBinding {
  kind: AnchorKind;
  anchor: string;
  winner: string;
}

/**
 * A unit's dynamic context: one {@link DynamicBinding} per split anchor
 * already bound on the path, sorted by kind then anchor. Empty when the
 * plan split nothing, and for units above every declaring resource.
 */
export type DynamicContext = readonly DynamicBinding[];

/**
 * An anchor the plan specialized: its sites resolve from each unit's
 * {@link DynamicContext}, and `winners` are the declaring resources some
 * unit bound, sorted.
 */
export interface SplitAnchor {
  kind: AnchorKind;
  anchor: string;
  winners: string[];
}

/** Declaring resources a split anchor may bind before it is capped. */
export const DEFAULT_MAX_DYNAMIC_WINNERS = 16;

/** One application edge out of a unit, resolved at plan time. */
export interface PlannedApplication {
  keyword: string;
  app: SubschemaApplication;
  targetKey: string;
  /** present when `app.resolution` (dynamic or recursive) was discharged statically */
  dynamic?: DynamicResolution;
}

export interface PlannedUnit {
  /**
   * The unit's identity in the plan: its schema location, followed by its
   * {@link context} when that is not empty (`|dynamic:<anchor>=<winner>` or
   * `|recursive=<winner>` per binding; `|` cannot appear raw in a URI).
   * Several units may share one location; read the location from `ref`.
   */
  key: string;
  /** shared by every unit at this location */
  ref: SchemaRef;
  /** the first declarer bound for every split anchor on the way here */
  context: DynamicContext;
  kind: "static" | "interpreted";
  cause?: FallbackCause;
  /** static units: resolved outgoing application edges (keyword order preserved) */
  edges: PlannedApplication[];
  /** static coverage for this schema object, when computable (slice rule) */
  coverage: StaticNameCoverage | null;
  /**
   * Consumer compiled with RUNTIME evaluated-set tracking instead of the
   * interpreter (COMPILED-CONSUMERS.md phase B): a flag-mode consumer whose
   * evaluated coverage is dynamic (static licensing failed), or ANY list-mode
   * consumer (list plans never static-license — see PlanOptions.output).
   * `coverage` stays null; the unit's body threads a runtime coverage channel
   * through its in-place closure (its {@link inRegion} members) and its
   * consumer keywords read it. Never set together with {@link inRegion}
   * (nested tracked consumers island).
   */
  tracking?: boolean;
  /**
   * A static unit in some tracked unit's in-place coverage region: reachable
   * from a tracked (or region) unit via in-place edges. Emitted with a second
   * calling convention (a trailing coverage channel) so its producers'
   * post-success coverage flows to the consumer (COMPILED-CONSUMERS.md phase B).
   */
  inRegion?: boolean;
  /** true when any apply path from this unit can reach an interpreted unit */
  reachesInterpreted: boolean;
  /** number of planned edges targeting this unit (D9 inline licensing) */
  useCount: number;
}

export interface CompilationPlan {
  rootKey: string;
  units: Map<string, PlannedUnit>;
  /** every regex source any static unit tests (pattern + coverage patterns) */
  patterns: string[];
  /** every format name any static unit's asserting `format` tests */
  formats: string[];
  /**
   * The message-formatting helpers some list-mode error calls, in first-use
   * order; filled during serialization (like late coverage patterns) and
   * bound by the prologue. Empty for every flag artifact.
   */
  messageHelpers: LowerMessageHelper[];
  /** interpreted units in stable order; index = target-table slot */
  targets: PlannedUnit[];
  /** anchors whose sites were specialized per dynamic context, sorted */
  splitAnchors: SplitAnchor[];
}

const locationOf = (ref: SchemaRef): string =>
  schemaLocation(ref.baseUri, ref.pointer);

const NO_CONTEXT: DynamicContext = [];
const NO_CHAIN: ReadonlyMap<string, string> = new Map();

const unitKey = (ref: SchemaRef, context: DynamicContext): string => {
  let key = locationOf(ref);
  for (const b of context) {
    key +=
      b.kind === "dynamic"
        ? `|dynamic:${b.anchor}=${b.winner}`
        : `|recursive=${b.winner}`;
  }
  return key;
};

const isObj = (v: JsonValue): v is Record<string, JsonValue> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

// --- Dynamic-reference sites (ADR 0004) --------------------------------
//
// A `$dynamicRef` whose fragment names a bookended `$dynamicAnchor` resolves
// to the outermost resource in the dynamic scope declaring that anchor; a
// 2019-09 `$recursiveRef` that rebinds resolves to the root of the outermost
// resource whose root declares `$recursiveAnchor: true` (the same walk with
// one unnamed anchor). In an artifact the scope at a compiled site is the
// chain of unit base URIs from the artifact root (the trampoline is one-way,
// so compiled sites are reached only through compiled ancestors), which is a
// per-root dataflow over the unit graph: settleDynamicSites computes, per
// anchor (each `$dynamicAnchor` name, and the recursive flag), the set of
// possible outermost declarers on arrival at each unit, and a site whose
// set maps to one target compiles as a static edge. Resolving a site adds
// its target's subtree — new paths that can reach other sites — so the plan
// is built in rounds: each round rebuilds from scratch under the current
// decisions, then re-settles every site it met.
//
// A site whose set maps to several targets is path-dependent. Its anchor is
// then SPLIT: a unit's identity becomes its location plus a dynamic context
// (the first declarer bound so far for each split anchor), so the units
// below each declaring resource are planned once per winner and every
// copy's site resolves exactly, from its own context. Copies share one
// SchemaRef and report one location; nothing downstream of the plan knows
// they are copies. `maxDynamicWinners` caps the declarers a split anchor
// may bind, since each adds a copy of everything below it; past the cap the
// anchor is capped for good and its path-dependent sites island, as every
// such site did before specialization (and still does at a cap of 0).
//
// Termination: a site moves only unknown → resolved → unstable (reset once,
// when its anchor splits), and an anchor only unsplit → split → capped.

/** A site's decision, carried across rounds. */
type SiteState =
  | { kind: "resolved"; target: SchemaRef; winner: string | null }
  | { kind: "unstable" };

// The 2019-09 rebinding has no anchor name; one sentinel keys its dataflow.
const RECURSIVE_ANCHOR = "$recursiveAnchor";

/** The dataflow an anchor belongs to: one per anchor name, one for recursion. */
const anchorId = (kind: AnchorKind, anchor: string): string =>
  kind === "dynamic" ? `d:${anchor}` : "r";

/** How one anchor binds. */
interface AnchorRules {
  kind: AnchorKind;
  anchor: string;
  /** whether a resource declares the anchor */
  declares: (resourceUri: string) => boolean;
  /** where a winning declarer's declaration lands */
  targetOf: (winner: string) => SchemaRef;
}

const anchorRules = (
  registry: SchemaRegistry,
  kind: AnchorKind,
  anchor: string,
): AnchorRules =>
  kind === "dynamic"
    ? {
        kind,
        anchor,
        declares: (uri) => registry.dynamicAnchor(uri, anchor) !== undefined,
        targetOf: (winner) => registry.dynamicAnchor(winner, anchor)!,
      }
    : {
        kind,
        anchor,
        declares: (uri) => registry.hasRecursiveRoot(uri),
        targetOf: (winner) => registry.rootRef(winner),
      };

/**
 * Plan-wide anchor decisions, owned by buildPlan: an anchor is unsplit (its
 * sites are decided one by one), split (its sites resolve from the unit
 * context), or capped (never to be split). Each step is permanent.
 */
interface Splits {
  cap: number;
  /** the split anchors, by {@link anchorId} */
  rules: Map<string, AnchorRules>;
  capped: Set<string>;
}

const boundWinner = (
  context: DynamicContext,
  kind: AnchorKind,
  anchor: string,
): string | null => {
  for (const b of context) {
    if (b.kind === kind && b.anchor === anchor) return b.winner;
  }
  return null;
};

const compareText = (a: string, b: string): number =>
  a < b ? -1 : a > b ? 1 : 0;

/**
 * The context inside `ref`: the outermost-first rule applied forward. Every
 * split anchor still unbound binds to this unit's resource if that resource
 * declares it; a bound winner is never replaced.
 */
function enter(
  context: DynamicContext,
  ref: SchemaRef,
  splits: Splits,
): DynamicContext {
  if (splits.rules.size === 0) return context;
  let added: DynamicBinding[] | undefined;
  for (const rules of splits.rules.values()) {
    if (boundWinner(context, rules.kind, rules.anchor) !== null) continue;
    if (!rules.declares(ref.baseUri)) continue;
    (added ??= []).push({
      kind: rules.kind,
      anchor: rules.anchor,
      winner: ref.baseUri,
    });
  }
  if (added === undefined) return context;
  return [...context, ...added].sort(
    (a, b) => compareText(a.kind, b.kind) || compareText(a.anchor, b.anchor),
  );
}

/** A site of an unsplit anchor met in a round: what settling needs to decide it. */
interface RoundSite {
  key: string;
  /** key of the unit holding the keyword: the scope walk starts from its arrival set */
  unit: string;
  kind: AnchorKind;
  anchor: string;
  lexical: SchemaRef;
}

// A unit key may itself hold `|`, so a site key is not split back apart.
const siteKey = (unit: string, keyword: string, ref: string): string =>
  `${unit}|${keyword}|${ref}`;

type EdgeResolution =
  | {
      kind: "resolved";
      target: SchemaRef;
      dynamic?: DynamicResolution;
      site?: RoundSite;
    }
  | { kind: "unresolvable" } // UnresolvableRefError: lazy-failure parity
  | { kind: "unstable" } // dynamic site not provably scope-independent
  | { kind: "pending"; site: RoundSite }; // dynamic site not yet decided this build

/**
 * Resolves one application's target the way the interpreter would: lexically
 * for `$ref` and child positions, and for a `$dynamicRef` or `$recursiveRef`
 * through the shared registry prelude, then from the unit's context when the
 * anchor is split and from the current round's site decisions otherwise. A
 * dynamic-scope keyword without a `resolution` fact never gets here: the
 * planner islands it first.
 */
function resolveEdge(
  registry: SchemaRegistry,
  from: SchemaRef,
  context: DynamicContext,
  keyword: string,
  app: SubschemaApplication,
  sites: ReadonlyMap<string, SiteState>,
  splits: Splits,
): EdgeResolution {
  try {
    if (app.ref === undefined) {
      return {
        kind: "resolved",
        target: registry.child(from, [app.sibling ?? keyword, ...app.path]),
      };
    }
    if (app.resolution === undefined) {
      return {
        kind: "resolved",
        target: registry.resolveRef(app.ref, from.baseUri),
      };
    }
    let anchor: string;
    let lexical: SchemaRef;
    if (app.resolution === "dynamic") {
      const reference = registry.dynamicReference(app.ref, from.baseUri);
      if (reference.anchor === null) {
        return {
          kind: "resolved",
          target: reference.lexical,
          dynamic: { winner: null },
        };
      }
      anchor = reference.anchor;
      lexical = reference.lexical;
    } else {
      const reference = registry.recursiveReference(app.ref, from.baseUri);
      if (!reference.rebinds) {
        return {
          kind: "resolved",
          target: reference.lexical,
          dynamic: { winner: null },
        };
      }
      anchor = RECURSIVE_ANCHOR;
      lexical = reference.lexical;
    }
    const rules = splits.rules.get(anchorId(app.resolution, anchor));
    if (rules !== undefined) {
      // A split anchor: the context names the winner exactly.
      const winner = boundWinner(context, app.resolution, anchor);
      return {
        kind: "resolved",
        target: winner === null ? lexical : rules.targetOf(winner),
        dynamic: { winner },
      };
    }
    const unit = unitKey(from, context);
    const site: RoundSite = {
      key: siteKey(unit, keyword, app.ref),
      unit,
      kind: app.resolution,
      anchor,
      lexical,
    };
    const state = sites.get(site.key);
    if (state === undefined) return { kind: "pending", site };
    if (state.kind === "unstable") return { kind: "unstable" };
    return {
      kind: "resolved",
      target: state.target,
      dynamic: { winner: state.winner },
      site,
    };
  } catch (err) {
    if (err instanceof UnresolvableRefError) return { kind: "unresolvable" };
    throw err;
  }
}

/**
 * The per-anchor dataflow: for every unit, the set of resources that can be
 * the outermost declarer (per `decl`) when evaluation arrives at it (`null`
 * = none so far). Seeded at the root, propagated along every static edge
 * (in-place or child, conditional or not — an over-approximation of real
 * paths, so it only ever errs toward "unstable"), joined by union, to a
 * fixpoint. Over a graph with copies, each copy has its own arrival set.
 */
function outermostDeclarers(
  plan: CompilationPlan,
  declares: (resourceUri: string) => boolean,
): Map<string, Set<string | null>> {
  const decl = (u: PlannedUnit): string | null =>
    declares(u.ref.baseUri) ? u.ref.baseUri : null;
  const arrival = new Map<string, Set<string | null>>();
  const root = plan.units.get(plan.rootKey)!;
  arrival.set(root.key, new Set([decl(root)]));
  const work = [root.key];
  while (work.length > 0) {
    const u = plan.units.get(work.pop()!)!;
    if (u.kind !== "static") continue;
    const here = arrival.get(u.key)!;
    for (const edge of u.edges) {
      const v = plan.units.get(edge.targetKey)!;
      let there = arrival.get(v.key);
      if (there === undefined) {
        there = new Set();
        arrival.set(v.key, there);
      }
      const own = decl(v);
      let grew = false;
      for (const w of here) {
        const c = w ?? own;
        if (!there.has(c)) {
          there.add(c);
          grew = true;
        }
      }
      if (grew) work.push(v.key);
    }
  }
  return arrival;
}

/** Per split anchor ({@link anchorId}), every declarer some unit's context binds. */
function boundWinners(
  units: ReadonlyMap<string, PlannedUnit>,
): Map<string, Set<string>> {
  const bound = new Map<string, Set<string>>();
  for (const unit of units.values()) {
    for (const b of unit.context) {
      const id = anchorId(b.kind, b.anchor);
      let set = bound.get(id);
      if (set === undefined) bound.set(id, (set = new Set()));
      set.add(b.winner);
    }
  }
  return bound;
}

/**
 * Specializes an anchor whose site has several targets, unless the cap
 * forbids it — then the anchor is capped for good.
 */
function split(
  splits: Splits,
  rules: AnchorRules,
  winners: ReadonlySet<string | null>,
): boolean {
  const id = anchorId(rules.kind, rules.anchor);
  let distinct = 0;
  for (const winner of winners) if (winner !== null) distinct++;
  if (splits.capped.has(id) || distinct > splits.cap) {
    splits.capped.add(id);
    return false;
  }
  splits.rules.set(id, rules);
  return true;
}

/**
 * Re-derives every site the round met from the round's graph. Returns
 * whether a decision or an anchor's state changed (another round is
 * needed). A site whose arrival set maps to one target resolves to it.
 * Several targets, or a decision whose target moved as the graph grew,
 * split the anchor (dropping its sites' decisions: the next round resolves
 * them from unit contexts) or, when the cap forbids that, leave the site
 * unstable — permanently.
 */
function settleDynamicSites(
  registry: SchemaRegistry,
  plan: CompilationPlan,
  seen: ReadonlyMap<string, RoundSite>,
  sites: Map<string, SiteState>,
  splits: Splits,
): boolean {
  const buckets = new Map<string, RoundSite[]>();
  for (const site of seen.values()) {
    const bucket = anchorId(site.kind, site.anchor);
    const list = buckets.get(bucket) ?? [];
    list.push(site);
    buckets.set(bucket, list);
  }
  let changed = false;
  for (const list of buckets.values()) {
    // Every site in a bucket shares the anchor's rules.
    const rules = anchorRules(registry, list[0]!.kind, list[0]!.anchor);
    const arrival = outermostDeclarers(plan, rules.declares);
    for (const site of list) {
      const set = arrival.get(site.unit);
      // Unreachable through static edges this round (an ancestor islanded
      // after the unit was planned): nothing depends on the decision.
      if (set === undefined || set.size === 0) continue;
      const targets = new Map<string, SiteState & { kind: "resolved" }>();
      for (const winner of set) {
        const target = winner === null ? site.lexical : rules.targetOf(winner);
        targets.set(locationOf(target), { kind: "resolved", target, winner });
      }
      const prev = sites.get(site.key);
      if (prev?.kind === "unstable") continue;
      if (targets.size === 1) {
        const [only] = targets.values();
        if (prev === undefined) {
          sites.set(site.key, only!);
          changed = true;
          continue;
        }
        if (locationOf(prev.target) === locationOf(only!.target)) continue;
      }
      changed = true;
      if (split(splits, rules, set)) {
        for (const other of list) sites.delete(other.key);
        break;
      }
      sites.set(site.key, { kind: "unstable" });
    }
  }
  // The cap holds across rounds: an anchor split on one site's winners may
  // bind more declarers once its copies are planned.
  const bound = boundWinners(plan.units);
  for (const id of [...splits.rules.keys()]) {
    if ((bound.get(id)?.size ?? 0) > splits.cap) {
      splits.rules.delete(id);
      splits.capped.add(id);
      changed = true;
    }
  }
  return changed;
}

/**
 * Build the compilation plan for one registered root schema. The walk mirrors
 * the registration walk's position logic by construction: descent uses the
 * same analyze() facts and the same registry.child pointer navigation.
 */
/** Options for {@link buildPlan}. */
export interface PlanOptions {
  /**
   * The artifact's output mode. Static-coverage licensing for unevaluated*
   * consumers is sound for "flag" only: coverage models the parent-SUCCESS
   * path, but when a contributor (e.g. prefixItems inside an allOf branch)
   * FAILS, the interpreter drops its annotations and unevaluated* reports
   * additional errors. That difference is verdict-invisible — the failing
   * contributor already fails the parent — but list output must reproduce
   * the interpreter's error units exactly. So "list" plans NEVER static-
   * license a consumer: every consumer is compiled with runtime coverage
   * tracking (`tracking`), which reproduces the drop-on-failure behavior by
   * construction (a failed application's channel span truncates, so the sweep
   * covers less). "flag" keeps the static-coverage fast path.
   */
  output?: "flag" | "list";
  /**
   * How many declaring resources one path-dependent `$dynamicAnchor` (or
   * the 2019-09 recursive anchor) may bind before the planner stops
   * specializing it. A `$dynamicRef` whose target depends on the path
   * compiles by planning the units below each declaring resource once per
   * declarer, so each one adds a copy of that subtree to the artifact. Past
   * the limit, and always at `0`, such a site is evaluated by the
   * interpreter instead (cause `"dynamic"`). Default
   * {@link DEFAULT_MAX_DYNAMIC_WINNERS}.
   */
  maxDynamicWinners?: number;
}

export function buildPlan(
  engine: Engine,
  schemaUri: string,
  options: PlanOptions = {},
): CompilationPlan {
  const cap = options.maxDynamicWinners ?? DEFAULT_MAX_DYNAMIC_WINNERS;
  if (!Number.isInteger(cap) || cap < 0) {
    throw new RangeError("maxDynamicWinners must be a non-negative integer");
  }
  const registry = engine.registry;
  const rootRef = registry.rootRef(schemaUri);
  // Rounds: see "Dynamic-reference sites" above. A schema without dynamic
  // sites settles in one round.
  const sites = new Map<string, SiteState>();
  const splits: Splits = { cap, rules: new Map(), capped: new Set() };
  for (;;) {
    const round = planRound(registry, rootRef, options, sites, splits);
    if (!settleDynamicSites(registry, round.plan, round.sites, sites, splits)) {
      const bound = boundWinners(round.plan.units);
      round.plan.splitAnchors = [...splits.rules.entries()]
        .map(([id, rules]) => ({
          kind: rules.kind,
          anchor: rules.anchor,
          winners: [...(bound.get(id) ?? [])].sort(compareText),
        }))
        .sort(
          (a, b) =>
            compareText(a.kind, b.kind) || compareText(a.anchor, b.anchor),
        );
      return round.plan;
    }
  }
}

function planRound(
  registry: SchemaRegistry,
  rootRef: SchemaRef,
  options: PlanOptions,
  sites: ReadonlyMap<string, SiteState>,
  splits: Splits,
): { plan: CompilationPlan; sites: Map<string, RoundSite> } {
  const units = new Map<string, PlannedUnit>();
  const patterns = new Set<string>();
  const formats = new Set<string>();
  const roundSites = new Map<string, RoundSite>();
  // One SchemaRef per location, shared by every copy of it.
  const refs = new Map<string, SchemaRef>();

  // `context` is the entry context (the caller applied `enter`).
  // inPlaceChain: the units connected to the current edge via consecutive
  // in-place applications, as location → unit key — a back-edge to a
  // location on this chain is an in-place cycle (same-cursor re-entry,
  // InfiniteLoopError class), whatever context it would be entered in, since
  // the interpreter's guard keys on location; the unit on the chain must
  // stay interpreted. A descending edge resets the chain.
  const plan = (
    found: SchemaRef,
    context: DynamicContext,
    inPlaceChain: ReadonlyMap<string, string>,
  ): PlannedUnit => {
    const location = locationOf(found);
    let ref = refs.get(location);
    if (ref === undefined) refs.set(location, (ref = found));
    const key = unitKey(ref, context);
    const existing = units.get(key);
    if (existing) return existing;

    const unit: PlannedUnit = {
      key,
      ref,
      context,
      kind: "static",
      edges: [],
      coverage: null,
      reachesInterpreted: false,
      useCount: 0,
    };
    units.set(key, unit);

    const node = ref.node;
    if (typeof node === "boolean") return unit; // trivially static

    if (!isObj(node)) {
      unit.kind = "interpreted";
      unit.cause = "nonSchema"; // interpreter D19 backstop reports it lazily
      return unit;
    }

    // No dialect allowlist: keyword facts are the compiler's whole window
    // into semantics (D1), so a dialect compiles exactly when every present
    // keyword lowers — the per-keyword check below. That is what lets a
    // dialect PACKAGE (draft-04, future OAS dialects) become compilable
    // purely by shipping lower() on its behaviors; the only dialect-LEVEL
    // semantic the planner must mirror is refIgnoresSiblings, handled
    // generically here.
    const dialect = registry.dialectFor(ref.baseUri);

    // draft-07/06 (D18, engine.ts:397): a $ref makes every sibling keyword
    // act as if absent — plan/lower ONLY $ref, exactly as applySchemaAtDepth
    // skips every non-$ref entry when refOnly. Without this, a draft-07
    // $ref-with-siblings unit would compile both the ref AND the siblings,
    // a real divergence from the interpreter (unreachable before this
    // milestone, since every legacy unit was interpreted regardless).
    const refOnly = dialect.refIgnoresSiblings && Object.hasOwn(node, "$ref");

    // Gather per-keyword facts; classify the node.
    interface KeywordPlan {
      name: string;
      facts: StaticFacts;
    }
    const present: KeywordPlan[] = [];
    // Dynamic applications are resolved here, before any child is planned,
    // so an unstable site islands the node at the same point the old
    // unconditional island did — never with half-planned children.
    const preResolved = new Map<SubschemaApplication, EdgeResolution>();
    let consumerPresent = false;
    for (const entry of dialect.ordered) {
      if (refOnly && entry.name !== "$ref") continue;
      if (!Object.hasOwn(node, entry.name)) continue;
      const behavior = entry.behavior;
      const value = node[entry.name]!;
      const facts = behavior.analyze?.(value, { schema: node }) ?? {};
      if (facts.dynamicScopeSensitive) {
        const apps = facts.applications ?? [];
        if (
          apps.length === 0 ||
          apps.some((a) => a.ref === undefined || a.resolution === undefined)
        ) {
          // A dynamic-scope keyword whose applications carry no
          // `resolution` the planner can discharge: the island it always was.
          unit.kind = "interpreted";
          unit.cause = "dynamic";
          return unit;
        }
        for (const app of apps) {
          const r = resolveEdge(
            registry,
            ref,
            context,
            entry.name,
            app,
            sites,
            splits,
          );
          if (r.kind === "unstable") {
            unit.kind = "interpreted";
            unit.cause = "dynamic";
            return unit;
          }
          if (r.kind === "unresolvable") {
            // Lazy-failure parity, as for an unresolvable $ref below.
            unit.kind = "interpreted";
            unit.cause = "unlowerable";
            return unit;
          }
          if (r.site !== undefined) roundSites.set(r.site.key, r.site);
          preResolved.set(app, r);
        }
      }
      if (typeof behavior.lower !== "function") {
        unit.kind = "interpreted";
        unit.cause = "unlowerable";
        return unit;
      }
      // A coverage consumer (unevaluated*) declares `consumes` AND an
      // evaluated-coverage fact; a keyword consuming other dependency data
      // (then/else reading if's outcome) needs no channel.
      if (
        (facts.consumes?.length ?? 0) > 0 &&
        (facts.evaluatesNames !== undefined ||
          facts.evaluatesIndexes !== undefined)
      ) {
        consumerPresent = true;
      }
      for (const rx of facts.regexes ?? []) patterns.add(rx);
      for (const fmt of facts.formats ?? []) formats.add(fmt);
      present.push({ name: entry.name, facts });
    }
    // Unknown keywords: annotations, elided in flag mode.

    // Consumer licensing (D9a): a consumer lowers only when its coverage
    // kind is statically known — from this object's own contributors plus,
    // transitively, unconditional asserting in-place applications (allOf
    // conjuncts, $ref chains). Anything runtime-conditional (anyOf/oneOf/
    // if/dependentSchemas branches, if's condition, dynamic references,
    // cycles) makes that coverage kind dynamic and the node interpreted.
    if (consumerPresent) {
      if (options.output === "list") {
        // See PlanOptions.output: list mode NEVER static-licenses. Static
        // coverage models only the parent-SUCCESS path (the M6.6 finding) —
        // a FAILING contributor's dropped annotations make the interpreter
        // emit additional unevaluated* errors, verdict-invisible but list-
        // visible. Runtime tracking reproduces that by construction: the
        // failed application's channel span truncates and the consumer sweep
        // then covers less. So every list consumer is tracked; the unit stays
        // static and CONTINUES to edge resolution (its tracked body needs
        // planned in-place edges to thread the channel), and the region
        // fixpoint below threads its in-place closure.
        unit.tracking = true;
      } else {
        // Flag mode: static-coverage licensing is sound (verdict-only), so a
        // consumer whose coverage kind is statically known keeps the fast path.
        const halves = coverageHalves(
          registry,
          ref,
          context,
          new Set(),
          true,
          sites,
          splits,
        );
        const needsNames = present.some(
          (k) => (k.facts.consumes?.length ?? 0) > 0 && k.facts.evaluatesNames,
        );
        const needsIndexes = present.some(
          (k) =>
            (k.facts.consumes?.length ?? 0) > 0 && k.facts.evaluatesIndexes,
        );
        if (
          (needsNames && halves.name === null) ||
          (needsIndexes && halves.index === null)
        ) {
          // Static licensing failed. FLAG mode compiles the consumer anyway,
          // with runtime evaluated-set tracking (coverage stays null); the
          // unit stays static and CONTINUES to edge resolution / child
          // planning like any static unit — its tracked body needs planned
          // in-place edges to thread the coverage channel through. The region
          // membership of those edges is computed after the walk (below).
          unit.tracking = true;
        } else {
          unit.coverage = {
            names: halves.name ? [...halves.name.names] : [],
            patterns: halves.name ? halves.name.patterns : [],
            coversAllNames: halves.name?.all ?? false,
            prefixCount: halves.index?.prefix ?? 0,
            coversAllIndexes: halves.index?.all ?? false,
          };
          for (const pat of unit.coverage.patterns) patterns.add(pat);
        }
      }
    }

    // Resolve application edges; plan children.
    for (const { name, facts } of present) {
      for (const app of facts.applications ?? []) {
        const r =
          preResolved.get(app) ??
          resolveEdge(registry, ref, context, name, app, sites, splits);
        if (r.kind === "pending") continue; // decided by settling; no edge yet
        if (r.kind === "unresolvable" || r.kind === "unstable") {
          // Lazy-failure parity: the interpreter throws only when the
          // reference is actually followed, so the whole node falls back.
          // (An unstable dynamic site was islanded above; this arm is the
          // unresolvable $ref/child case.)
          unit.kind = "interpreted";
          unit.cause = r.kind === "unstable" ? "dynamic" : "unlowerable";
          unit.edges = [];
          return unit;
        }
        const target = r.target;
        const targetContext = enter(context, target, splits);
        const edge: PlannedApplication =
          r.dynamic === undefined
            ? { keyword: name, app, targetKey: unitKey(target, targetContext) }
            : {
                keyword: name,
                app,
                targetKey: unitKey(target, targetContext),
                dynamic: r.dynamic,
              };
        if (app.mode === "inPlace") {
          const targetLocation = locationOf(target);
          const onChain =
            targetLocation === location
              ? key
              : inPlaceChain.get(targetLocation);
          if (onChain !== undefined) {
            // In-place cycle: same-cursor re-entry. The interpreter's
            // seen-set gives exact InfiniteLoopError parity. The unit that
            // islands is the one on this path, which the edge then names:
            // a copy of the location in another context is not re-entered.
            const t = units.get(onChain)!;
            t.kind = "interpreted";
            t.cause = "cycle";
            t.edges = [];
            edge.targetKey = onChain;
            unit.edges.push(edge);
            continue;
          }
          plan(target, targetContext, new Map(inPlaceChain).set(location, key));
        } else {
          plan(target, targetContext, NO_CHAIN);
        }
        unit.edges.push(edge);
      }
    }
    return unit;
  };

  const root = plan(rootRef, enter(NO_CONTEXT, rootRef, splits), NO_CHAIN);

  // Coverage-region fixpoint (COMPILED-CONSUMERS.md phase B). A tracked
  // consumer's coverage comes from its own producers AND, recursively, its
  // asserting in-place applications; each static unit in that in-place closure
  // must report its post-success coverage through the runtime channel, so it
  // gets the second (channel-threaded) calling convention (inRegion). Seeded
  // by tracked units, propagated through in-place edges of static units.
  //
  // Exception — a nested tracked consumer reached inside the closure: threading
  // one unit's channel through another's consumer is a v1 non-goal, so it is
  // re-classified interpreted and becomes an ISLAND. The parent then trampolines
  // it (fragCov) and folds its harvested root coverage — no nested channel.
  // Islands and already-interpreted targets reached by region edges stay
  // interpreted. A consumer-bearing STATIC-coverage unit stays a normal region
  // member (its produces flow like any producer's).
  const regionStack = [...units.values()]
    .filter((u) => u.tracking)
    .map((u) => u.key);
  while (regionStack.length > 0) {
    const u = units.get(regionStack.pop()!)!;
    if (u.kind !== "static") continue; // a seed islanded by another seed
    for (const edge of u.edges) {
      if (edge.app.mode !== "inPlace") continue;
      const m = units.get(edge.targetKey)!;
      if (m.kind !== "static") continue; // island target: stays interpreted
      // Boolean subschemas contribute no coverage and fold to a literal at the
      // call site — never a channel-threaded member.
      if (typeof m.ref.node === "boolean") continue;
      if (m.tracking) {
        // Nested tracked consumer: island it (v1 nested-channel simplification).
        m.kind = "interpreted";
        m.cause = "unlowerable";
        m.edges = [];
        delete m.tracking;
        continue;
      }
      if (!m.inRegion) {
        m.inRegion = true;
        regionStack.push(m.key);
      }
    }
  }

  // reachesInterpreted fixpoint over the edge graph.
  let changed = true;
  while (changed) {
    changed = false;
    for (const unit of units.values()) {
      if (unit.kind === "interpreted" || unit.reachesInterpreted) continue;
      for (const edge of unit.edges) {
        const t = units.get(edge.targetKey)!;
        if (t.kind === "interpreted" || t.reachesInterpreted) {
          unit.reachesInterpreted = true;
          changed = true;
          break;
        }
      }
    }
  }

  for (const unit of units.values()) {
    if (unit.kind !== "static") continue;
    for (const edge of unit.edges) units.get(edge.targetKey)!.useCount++;
  }

  const targets = [...units.values()].filter((u) => u.kind === "interpreted");
  return {
    plan: {
      rootKey: root.key,
      units,
      patterns: [...patterns],
      formats: [...formats],
      messageHelpers: [],
      targets,
      splitAnchors: [],
    },
    sites: roundSites,
  };
}

/** Per-kind static coverage: null = dynamic (statically unknowable). */
interface CoverageHalves {
  name: { names: Set<string>; patterns: string[]; all: boolean } | null;
  index: { prefix: number; all: boolean } | null;
}

/**
 * The evaluated-coverage a schema node contributes at its own cursor (D9a),
 * including — transitively — unconditional asserting in-place applications.
 * `excludeConsumers` is true only for the licensing node itself: a
 * consumer's own coverage fact describes the state AFTER it runs. Inside
 * transitive targets, consumer facts count (post-success contribution).
 * Facts come from analyze() and are valid regardless of which tier
 * evaluates the target, so contribution is independent of compilability.
 * A dynamic-reference edge resolves from `context` when its anchor is
 * split, so each copy of a consumer is licensed against its own coverage.
 */
function coverageHalves(
  registry: SchemaRegistry,
  ref: SchemaRef,
  context: DynamicContext,
  visiting: Set<string>,
  excludeConsumers: boolean,
  sites: ReadonlyMap<string, SiteState>,
  splits: Splits,
): CoverageHalves {
  const key = unitKey(ref, context);
  if (visiting.has(key)) return { name: null, index: null }; // cycle
  visiting.add(key);
  try {
    const node = ref.node;
    if (typeof node === "boolean") {
      // Contributes nothing; `false` fails the parent, making coverage moot.
      return {
        name: { names: new Set(), patterns: [], all: false },
        index: { prefix: 0, all: false },
      };
    }
    if (!isObj(node)) return { name: null, index: null };
    // Coverage comes from analyze() facts alone, dialect-agnostic (D1) —
    // the keyword-author contract is that evaluates* facts are complete.
    const dialect = registry.dialectFor(ref.baseUri);
    // Same $ref-only reading as buildPlan's refOnly (engine.ts:397): a
    // draft-07/06 sibling contributes nothing when $ref is present.
    const refOnly = dialect.refIgnoresSiblings && Object.hasOwn(node, "$ref");

    const acc: CoverageHalves = {
      name: { names: new Set(), patterns: [], all: false },
      index: { prefix: 0, all: false },
    };
    const fold = (h: CoverageHalves): void => {
      if (acc.name && h.name) {
        for (const n of h.name.names) acc.name.names.add(n);
        acc.name.patterns.push(...h.name.patterns);
        acc.name.all ||= h.name.all;
      } else acc.name = null;
      if (acc.index && h.index) {
        acc.index.prefix = Math.max(acc.index.prefix, h.index.prefix);
        acc.index.all ||= h.index.all;
      } else acc.index = null;
    };

    for (const entry of dialect.ordered) {
      if (refOnly && entry.name !== "$ref") continue;
      if (!Object.hasOwn(node, entry.name)) continue;
      const value = node[entry.name]!;
      const facts = entry.behavior.analyze?.(value, { schema: node }) ?? {};
      const isConsumer = (facts.consumes?.length ?? 0) > 0;
      if (!(excludeConsumers && isConsumer)) {
        if (acc.name && facts.evaluatesNames) {
          const c = facts.evaluatesNames;
          if (c.kind === "dynamic") acc.name = null;
          else if (c.kind === "all") acc.name.all = true;
          else if (c.kind === "names")
            for (const n of c.names) acc.name.names.add(n);
          else acc.name.patterns.push(...c.patterns);
        }
        if (acc.index && facts.evaluatesIndexes) {
          const c = facts.evaluatesIndexes;
          if (c.kind === "dynamic") acc.index = null;
          else if (c.kind === "prefix")
            acc.index.prefix = Math.max(acc.index.prefix, c.count);
          // allFrom's start is bounded by this node's own prefix
          // contribution (items starts after sibling prefixItems), so the
          // per-node union covers everything.
          else acc.index.all = true;
        }
      }
      for (const app of facts.applications ?? []) {
        if (app.mode !== "inPlace") continue; // child cursors: no contribution here
        if (app.inverted) continue; // never survives the parent-success path
        if (app.conditional || !app.asserts) {
          // Runtime-conditional contribution (branching, or if's condition
          // merging only on its own success): statically unknowable.
          return { name: null, index: null };
        }
        // A dynamic site resolves the way the plan resolves it — a pending
        // or unstable site is statically unknowable, like an unresolvable ref.
        const r = resolveEdge(
          registry,
          ref,
          context,
          entry.name,
          app,
          sites,
          splits,
        );
        if (r.kind !== "resolved") return { name: null, index: null };
        fold(
          coverageHalves(
            registry,
            r.target,
            enter(context, r.target, splits),
            visiting,
            false,
            sites,
            splits,
          ),
        );
      }
      if (!acc.name && !acc.index) return acc; // both dynamic already
    }
    return acc;
  } finally {
    visiting.delete(key);
  }
}
