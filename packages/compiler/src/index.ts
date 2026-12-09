// @json-schema-engine/compiler public API (M6.2 vertical slice): compile a registered
// schema into a specialized flag-mode validator. Static subschemas become
// emitted JS; dynamic islands and every fallback cause trampoline to the
// interpreter through core's evaluateFragment, so the compiled artifact is
// exactly as correct as the interpreter — never less complete.

import {
  DEFAULT_MAX_DEPTH,
  OutputOptionsError,
  assembleResult,
  pruneRecordFree,
  renderBasic,
  resolveOutputDemand,
  rethrowStackOverflow,
  schemaLocation,
  type AnnotationSelection,
  type AnnotationUnit,
  type BasicOutputDocument,
  type Engine,
  type ErrorUnit,
  type EvaluateOptions,
  type JsonValue,
  type Result,
  type ResultFor,
} from "@json-schema-engine/core";
import { buildPlan, type CompilationPlan } from "./plan.js";
import { serializePlan } from "./serialize/index.js";
import { finishTrace, makeRuntime } from "./runtime.js";
import {
  instantiate,
  instantiateList,
  instantiateListAnn,
  instantiateTrace,
  type CompiledValidate,
} from "./runtime-compile.js";

export type {
  CompilationPlan,
  PlannedUnit,
  PlannedApplication,
  DynamicResolution,
  FallbackCause,
  AnchorKind,
  DynamicBinding,
  DynamicContext,
  SplitAnchor,
  PlanOptions,
} from "./plan.js";
export { buildPlan, DEFAULT_MAX_DYNAMIC_WINNERS } from "./plan.js";
export { explainCompilation } from "./explain.js";
export type { CompilationExplanation, ResolvedDynamicSite } from "./explain.js";
export { serializePlan } from "./serialize/index.js";
export { emitStandalone, StandaloneUnsupportedError } from "./standalone.js";
export type { StandaloneOptions } from "./standalone.js";

/** Options for {@link compileValidator}. */
export interface CompileOptions {
  /** depth bound shared between compiled nesting and fragments; default core's */
  maxDepth?: number;
  /**
   * Disable the D9 optimizations (inlining, plain-data fast paths). Exists
   * so the differential fuzzer referees both configurations; not a
   * user-facing tuning knob.
   */
  conservative?: boolean;
  /**
   * How many declaring resources a path-dependent `$dynamicRef` or
   * `$recursiveRef` anchor may bind before the planner stops specializing
   * it and leaves its sites to the interpreter; `0` never specializes
   * ({@link PlanOptions.maxDynamicWinners}). Default 16.
   */
  maxDynamicWinners?: number;
}

/** Options for {@link compileList}. */
export interface ListCompileOptions extends CompileOptions {
  /**
   * Include `keyword`, `vocabulary`, and structured `params` on each error
   * unit, matching the interpreter's `errorParams` option on `list` output
   * (D13).
   */
  errorParams?: boolean;
  /**
   * Which annotations to collect, matching the interpreter's `annotations`
   * option: `true` or a selection makes `evaluateList` return an
   * `annotations` array on valid instances and `basic()` render the Basic
   * document's annotation side. A selection's allow/deny lists are
   * specialized into the artifact at compile time; its `keep` predicate runs
   * at evaluation.
   */
  annotations?: boolean | AnnotationSelection;
}

/** A compiled list-mode result: interpreter-exact flat error units, plus annotations when collected. */
export interface CompiledListResult {
  valid: boolean;
  errors: ErrorUnit[];
  /**
   * Present on valid instances when compiled with `annotations` (absent on
   * invalid ones, matching `Engine.evaluate`'s valid-only annotation
   * contract); always absent otherwise.
   */
  annotations?: AnnotationUnit[];
}

/** A compiled list-mode artifact (see {@link compileList}). */
export interface CompiledListArtifact {
  /** evaluate with full error collection ({@link CompiledListResult}) */
  evaluateList(instance: JsonValue): CompiledListResult;
  /**
   * The same result as the Basic document (IETF draft-03 §13.4.2), matching
   * `Engine.evaluate(uri, x, { output: "basic" }).outputDocument`: the flat
   * `errors` array on invalid instances; on valid instances compiled with
   * `annotations`, the selected annotations, present only when non-empty.
   */
  basic(instance: JsonValue): BasicOutputDocument;
  plan: CompilationPlan;
  source: string;
}

/** A compiled artifact: the validator plus its plan and source (inspection/tests). */
export interface CompiledArtifact {
  validate: CompiledValidate;
  plan: CompilationPlan;
  source: string;
}

/**
 * Options for {@link compileEvaluator}: the flat surface's controls
 * (`errorParams`, the annotation selection) and the level, fixed when the
 * evaluator is compiled.
 */
export interface EvaluatorCompileOptions extends ListCompileOptions {
  /**
   * Retain irrelevant records (draft-03 §12.2) so the artifact can serve
   * the verbose level: `output: "verbose"`, and `list`/`hierarchical` with
   * `verbose: true`. A retaining artifact serves the relevant level too;
   * the retention costs a copy per dropped record and nothing on the
   * emitted source, which is identical at both levels.
   */
  verbose?: boolean;
}

/**
 * The render-time choices of {@link CompiledEvaluator.evaluate}: format,
 * level, and trace. The controls fixed at compile time are rejected here
 * with {@link OutputOptionsError} rather than ignored.
 */
export type EvaluatorOptions = Pick<
  EvaluateOptions,
  "output" | "verbose" | "trace"
>;

/**
 * A compiled evaluator (see {@link compileEvaluator}): every output format
 * from one recorded application tree, with `Engine.evaluate`'s result for
 * the same instance and options.
 */
export interface CompiledEvaluator {
  evaluate<O extends EvaluatorOptions>(
    instance: JsonValue,
    options?: O,
  ): ResultFor<O>;
  plan: CompilationPlan;
  source: string;
}

// Emitted code counts its own depth against `maxDepth`, but with the limit
// set above what the stack holds the overflow is native. Every artifact
// converts it, as the interpreter does.
const COMPILED_RUN = "compiled evaluation";

/**
 * Compile a registered schema into a flag-mode validator. The artifact
 * binds to a snapshot of the engine's schema and dialect registries taken at
 * compile time, plus the engine's pattern cache: schemas registered,
 * re-registered, or given a new dialect later are invisible to it, and a
 * reference unresolved at compile time stays unresolved for it (E1).
 */
export function compileValidator(
  engine: Engine,
  schemaUri: string,
  options: CompileOptions = {},
): CompiledArtifact {
  const plan = buildPlan(engine, schemaUri, {
    maxDynamicWinners: options.maxDynamicWinners,
  });
  // Compilation is synchronous, so the plan (built from the live registry)
  // and this snapshot see one state; the artifact's islands never see a
  // later registration.
  const registry = engine.registry.snapshot();
  const source = serializePlan(plan, registry, {
    flags: options.conservative
      ? { inline: false, plainData: false }
      : { inline: true, plainData: true },
  });
  const runtime = makeRuntime(
    registry,
    engine.patternCache,
    plan.patterns,
    options.maxDepth ?? DEFAULT_MAX_DEPTH,
    false,
    undefined,
    engine.formats,
    plan.formats,
  );
  const maxDepth = options.maxDepth ?? DEFAULT_MAX_DEPTH;
  const validate = instantiate(
    source,
    runtime,
    plan.targets.map((t) => t.ref),
  );
  return {
    validate: (instance: JsonValue) => {
      try {
        return validate(instance);
      } catch (err) {
        rethrowStackOverflow(err, COMPILED_RUN, maxDepth);
      }
    },
    plan,
    source,
  };
}

/**
 * Compile a registered schema into a list-output validator (D9e): flat,
 * interpreter-exact error units — the same elements
 * `Engine.evaluate(uri, x, { output: "list" }).errors` yields, in the same
 * order (list artifacts never short-circuit; every branch runs, DESIGN §7).
 * Error-unit objects materialize only on failure paths. Binds to registry
 * snapshots exactly like {@link compileValidator}.
 */
export function compileList(
  engine: Engine,
  schemaUri: string,
  options: ListCompileOptions = {},
): CompiledListArtifact {
  const selection = options.annotations ?? false;
  const collect = selection !== false;
  const errorParams = options.errorParams ?? false;
  const plan = buildPlan(engine, schemaUri, {
    output: "list",
    maxDynamicWinners: options.maxDynamicWinners,
  });
  const registry = engine.registry.snapshot();
  const source = serializePlan(plan, registry, {
    flags: options.conservative
      ? { inline: false, plainData: false }
      : { inline: true, plainData: true },
    output: "list",
    listParams: errorParams,
    annotate: collect ? { selection } : undefined,
  });
  const runtime = makeRuntime(
    registry,
    engine.patternCache,
    plan.patterns,
    options.maxDepth ?? DEFAULT_MAX_DEPTH,
    errorParams,
    collect ? { selection } : undefined,
    engine.formats,
    plan.formats,
  );
  const targets = plan.targets.map((t) => t.ref);
  const root = registry.rootRef(schemaUri);
  const rootLocation = schemaLocation(root.baseUri, root.pointer);
  const keep = typeof selection === "object" ? selection.keep : undefined;

  const maxDepth = options.maxDepth ?? DEFAULT_MAX_DEPTH;
  if (!collect) {
    const rawList = instantiateList<ErrorUnit>(source, runtime, targets);
    const evaluateList = (instance: JsonValue): CompiledListResult => {
      try {
        return rawList(instance);
      } catch (err) {
        rethrowStackOverflow(err, COMPILED_RUN, maxDepth);
      }
    };
    return {
      evaluateList,
      basic: (instance) => {
        const { valid, errors } = evaluateList(instance);
        return renderBasic(valid, rootLocation, errors, []);
      },
      plan,
      source,
    };
  }

  // The emitted evaluator returns the raw (static-list-filtered) annotation
  // array; the wrapper applies `keep` (over the native unit, as the
  // interpreter does) and the valid-only presence rule, matching
  // `Engine.evaluate`'s Result.annotations; `basic()` renders that same
  // flat surface through core's renderer.
  const rawEval = instantiateListAnn<ErrorUnit>(source, runtime, targets);
  const evaluateList = (instance: JsonValue): CompiledListResult => {
    let r;
    try {
      r = rawEval(instance);
    } catch (err) {
      rethrowStackOverflow(err, COMPILED_RUN, maxDepth);
    }
    if (!r.valid) return { valid: false, errors: r.errors };
    const anns = keep ? r.annotations.filter(keep) : r.annotations;
    return { valid: true, errors: r.errors, annotations: anns };
  };
  return {
    evaluateList,
    basic: (instance) => {
      const r = evaluateList(instance);
      return renderBasic(r.valid, rootLocation, r.errors, r.annotations ?? []);
    },
    plan,
    source,
  };
}

/**
 * Compile a registered schema into an evaluator that renders every output
 * format: a list artifact that also records each application's node —
 * locations, keyword verdicts, and the records it raised — into core's
 * located tree, so the documents render through the same code as the
 * interpreter's. Format, level, and `trace` are chosen per evaluation; the
 * annotation selection, `errorParams`, and whether irrelevant records are
 * retained (`verbose`) are fixed here (D5). Without retention the records
 * are discarded at the cut and a verbose-level request throws
 * {@link OutputOptionsError}. Binds to registry snapshots exactly like
 * {@link compileValidator}.
 */
export function compileEvaluator(
  engine: Engine,
  schemaUri: string,
  options: EvaluatorCompileOptions = {},
): CompiledEvaluator {
  const selection = options.annotations ?? false;
  const collect = selection !== false;
  const errorParams = options.errorParams ?? false;
  const retain = options.verbose ?? false;
  const plan = buildPlan(engine, schemaUri, {
    output: "list",
    maxDynamicWinners: options.maxDynamicWinners,
  });
  const registry = engine.registry.snapshot();
  const source = serializePlan(plan, registry, {
    flags: options.conservative
      ? { inline: false, plainData: false }
      : { inline: true, plainData: true },
    output: "list",
    listParams: errorParams,
    annotate: collect ? { selection } : undefined,
    trace: true,
  });
  const runtime = makeRuntime(
    registry,
    engine.patternCache,
    plan.patterns,
    options.maxDepth ?? DEFAULT_MAX_DEPTH,
    errorParams,
    collect ? { selection } : undefined,
    engine.formats,
    plan.formats,
    true,
    retain,
  );
  const run = instantiateTrace(
    source,
    runtime,
    plan.targets.map((t) => t.ref),
  );
  const root = registry.rootRef(schemaUri);
  const rootLocation = schemaLocation(root.baseUri, root.pointer);
  const keep = typeof selection === "object" ? selection.keep : undefined;
  const maxDepth = options.maxDepth ?? DEFAULT_MAX_DEPTH;

  const evaluate = (
    instance: JsonValue,
    evaluateOptions: EvaluatorOptions = {},
  ): Result => {
    // The controls fixed at compile time are rejected, not ignored (ADR
    // 0003: every combination is supported or refused).
    for (const fixed of ["annotations", "errorParams", "positions"]) {
      if (fixed in evaluateOptions) {
        throw new OutputOptionsError(
          `'${fixed}' is fixed when the evaluator is compiled`,
        );
      }
    }
    // The compiled selection stands in for the option; `flag` is admitted
    // whatever the selection, since it renders no records.
    const demand = {
      ...resolveOutputDemand({
        output: evaluateOptions.output,
        verbose: evaluateOptions.verbose,
        trace: evaluateOptions.trace,
      }),
      annotations: selection,
    };
    if (demand.verbose && !retain) {
      throw new OutputOptionsError(
        "the verbose level needs an evaluator compiled with verbose: true",
      );
    }
    let st;
    try {
      st = run(instance);
    } catch (err) {
      rethrowStackOverflow(err, COMPILED_RUN, maxDepth);
    }
    if (demand.format === "flag") return { valid: st.valid };
    const { units, root: node } = finishTrace(st, keep, demand.verbose);
    // `detailed` builds its keyword-level tree over every application and
    // then condenses the record-free ones away: pruning them first costs
    // one walk and saves the rest (2-3x on the harness corpora). The tree
    // is already built by the emitted code, so for `hierarchical`/`list`,
    // whose renderer drops a unit with nothing to report as cheaply as the
    // walk would, the walk is pure overhead; the interpreter, which builds
    // its tree afterwards, prunes while building instead. The verbose
    // level and `trace` take every application.
    // The emitted code spends about one frame per application; the
    // renderers spend more, so a run can finish with a tree the stack
    // cannot walk.
    try {
      if (
        demand.format === "detailed" &&
        !demand.verbose &&
        evaluateOptions.trace !== true
      ) {
        pruneRecordFree(node);
      }
      return assembleResult(
        demand,
        st.valid,
        units,
        node,
        rootLocation,
        evaluateOptions.trace === true,
      );
    } catch (err) {
      rethrowStackOverflow(err, "assembling the output", maxDepth);
    }
  };
  return {
    evaluate: evaluate as CompiledEvaluator["evaluate"],
    plan,
    source,
  };
}
