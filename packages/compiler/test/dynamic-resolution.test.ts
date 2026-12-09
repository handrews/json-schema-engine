// Static resolution of `$dynamicRef` (ADR 0004). The planner resolves a
// site at plan time when every path that can reach it yields the same
// target, and islands it otherwise. Three legs:
//   1. the fixture corpus classifies as declared, and every output surface of
//      a resolved site agrees with the interpreter;
//   2. over the official dynamicRef.json (plus unevaluated*'s dynamic cases),
//      the target the planner chose for each resolved site is the target the
//      interpreter actually applied — observed through its trace — and the
//      set of groups that still island is pinned by description;
//   3. the schemas the change was measured on plan with zero islands.

import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  createEngine,
  type Engine,
  type JsonValue,
  type TraceUnit,
} from "@json-schema-engine/core";
import {
  buildPlan,
  compileEvaluator,
  compileList,
  compileValidator,
  explainCompilation,
  DEFAULT_MAX_DYNAMIC_WINNERS,
} from "@json-schema-engine/compiler";
import {
  DYNAMIC_SEEDS,
  DYNAMIC_SEED_GROUPS,
  suiteRemotesLoader,
} from "@json-schema-engine/test-kit";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const SUITE_DIR = join(ROOT, "test-suite", "tests", "draft2020-12");
const REMOTES = join(ROOT, "test-suite", "remotes");

interface Group {
  description: string;
  schema: JsonValue;
  tests: { description: string; data: JsonValue; valid: boolean }[];
}

const readGroups = (file: string): Group[] =>
  JSON.parse(readFileSync(join(SUITE_DIR, file), "utf8")) as Group[];

/** Every `$dynamicRef` application the interpreter made: site unit → targets. */
function observedResolutions(
  engine: Engine,
  uri: string,
  instances: readonly JsonValue[],
): Map<string, Set<string>> {
  const observed = new Map<string, Set<string>>();
  const walk = (node: TraceUnit): void => {
    for (const child of node.children) {
      if (child.segments[0] === "$dynamicRef") {
        const targets = observed.get(node.schemaLocation) ?? new Set();
        targets.add(child.schemaLocation);
        observed.set(node.schemaLocation, targets);
      }
      walk(child);
    }
  };
  for (const instance of instances) {
    let trace: TraceUnit;
    try {
      trace = engine.evaluate(uri, instance, {
        output: "list",
        trace: true,
      }).trace;
    } catch {
      continue; // depth/loop cases: the verdict legs own those
    }
    walk(trace);
  }
  return observed;
}

describe("Leg 1 — fixture corpus: classification and output parity", () => {
  for (const group of DYNAMIC_SEED_GROUPS) {
    it(`${group.description}: plans as ${group.classification}`, () => {
      for (const output of ["flag", "list"] as const) {
        const engine = createEngine();
        const uri = engine.registerSchema(
          group.schema,
          "https://dyn.example/x",
        );
        const plan = buildPlan(engine, uri, { output });
        const explanation = explainCompilation(plan);
        if (group.classification === "static") {
          expect(plan.targets, output).toHaveLength(0);
          expect(
            explanation.resolvedDynamicSites.length,
            output,
          ).toBeGreaterThan(0);
        } else {
          // Path-dependent: the anchor is split and nothing is interpreted,
          // and without specialization the site islands as it always did.
          expect(plan.targets, output).toHaveLength(0);
          expect(plan.splitAnchors.length, output).toBeGreaterThan(0);
          expect(explanation.specializedUnits, output).toBeGreaterThan(0);
          const islanded = buildPlan(engine, uri, {
            output,
            maxDynamicWinners: 0,
          });
          expect(
            islanded.targets.filter((t) => t.cause === "dynamic").length,
            output,
          ).toBeGreaterThan(0);
          expect(islanded.splitAnchors, output).toEqual([]);
          expect(explainCompilation(islanded).specializedUnits, output).toBe(0);
        }
      }
    });

    // A specialized group runs both ways: copies per declarer, and the
    // island through the trampoline.
    const caps =
      group.classification === "static" ? [undefined] : [undefined, 0];
    it.each(caps)(
      `${group.description}: every surface agrees with the interpreter (maxDynamicWinners %s)`,
      (maxDynamicWinners) => {
        const engine = createEngine();
        const uri = engine.registerSchema(
          group.schema,
          "https://dyn.example/x",
        );
        const flag = compileValidator(engine, uri, { maxDynamicWinners });
        const list = compileList(engine, uri, {
          errorParams: true,
          annotations: true,
          maxDynamicWinners,
        });
        const evaluator = compileEvaluator(engine, uri, {
          errorParams: true,
          annotations: true,
          maxDynamicWinners,
        });
        for (const t of group.tests) {
          expect(flag.validate(t.data), t.description).toBe(t.valid);
          const expected = engine.evaluate(uri, t.data, {
            output: "list",
            errorParams: true,
            annotations: true,
          });
          const got = list.evaluateList(t.data);
          expect(got.valid, t.description).toBe(t.valid);
          expect(got.errors, t.description).toEqual(expected.errors ?? []);
          expect(got.annotations, t.description).toEqual(expected.annotations);
          const hier = engine.evaluate(uri, t.data, {
            output: "hierarchical",
            errorParams: true,
            annotations: true,
            trace: true,
          });
          const compiledHier = evaluator.evaluate(t.data, {
            output: "hierarchical",
            trace: true,
          });
          expect(compiledHier.outputDocument, t.description).toEqual(
            hier.outputDocument,
          );
          expect(compiledHier.trace, t.description).toEqual(hier.trace);
        }
      },
    );
  }
});

describe("Leg 2 — official suite: planned targets are the interpreter's targets", () => {
  // The groups with a site whose target depends on the path, by
  // description: specialized by default, islanded without specialization.
  const PATH_DEPENDENT = new Set([
    "multiple dynamic paths to the $dynamicRef keyword",
  ]);

  // Every dynamicRef.json group (several reach their site through a suite
  // remote, so no textual filter), plus unevaluated*'s dynamic groups.
  const cases: { file: string; group: Group; gi: number }[] = [];
  readGroups("dynamicRef.json").forEach((group, gi) => {
    cases.push({ file: "dynamicRef.json", group, gi });
  });
  for (const file of ["unevaluatedItems.json", "unevaluatedProperties.json"]) {
    readGroups(file).forEach((group, gi) => {
      if (JSON.stringify(group.schema).includes('"$dynamicRef"')) {
        cases.push({ file, group, gi });
      }
    });
  }

  it("covers the whole dynamicRef.json file plus unevaluated*'s dynamic groups", () => {
    expect(cases.filter((c) => c.file === "dynamicRef.json").length).toBe(
      readGroups("dynamicRef.json").length,
    );
    expect(cases.length).toBeGreaterThan(21);
  });

  for (const { file, group, gi } of cases) {
    it.each([DEFAULT_MAX_DYNAMIC_WINNERS, 0])(
      `${file}#${String(gi)} ${group.description} (maxDynamicWinners %i)`,
      async (maxDynamicWinners) => {
        const engine = createEngine({ loaders: [suiteRemotesLoader(REMOTES)] });
        const uri = await engine.loadSchema(
          group.schema,
          `https://dyn-suite.example/${file}/${String(gi)}`,
        );
        const plan = buildPlan(engine, uri, { maxDynamicWinners });
        const explanation = explainCompilation(plan);
        const islanded = plan.targets.some((t) => t.cause === "dynamic");
        const pathDependent = PATH_DEPENDENT.has(group.description);
        expect(islanded, "island classification").toBe(
          pathDependent && maxDynamicWinners === 0,
        );
        expect(plan.splitAnchors.length > 0, "split classification").toBe(
          pathDependent && maxDynamicWinners > 0,
        );
        const observed = observedResolutions(
          engine,
          uri,
          group.tests.map((t) => t.data),
        );
        // Copies of a unit share its location, which is all the trace
        // shows, so the planned targets are gathered per location: every
        // target the interpreter applied there is one some copy planned, and
        // a location planned once resolves to exactly that target.
        const planned = new Map<string, Set<string>>();
        for (const site of explanation.resolvedDynamicSites) {
          const targets = planned.get(site.location) ?? new Set();
          targets.add(site.targetLocation);
          planned.set(site.location, targets);
        }
        for (const [location, targets] of planned) {
          const seen = observed.get(location);
          if (seen === undefined) continue; // site not reached by these instances
          for (const target of seen) {
            expect(targets.has(target), `${location} → ${target}`).toBe(true);
          }
          if (targets.size === 1) expect([...seen]).toEqual([...targets]);
        }
        // And the compiled verdicts still match the suite.
        const flag = compileValidator(engine, uri, { maxDynamicWinners });
        for (const t of group.tests) {
          expect(flag.validate(t.data), t.description).toBe(t.valid);
        }
      },
    );
  }
});

describe("Leg 3 — the measured schemas plan with zero islands", () => {
  it("OpenAPI 3.1: four sites resolve to the root's `meta` anchor", () => {
    const schema = JSON.parse(
      readFileSync(
        join(ROOT, "bench", "corpora", "oas-3.1-schema.json"),
        "utf8",
      ),
    ) as JsonValue;
    const engine = createEngine();
    const uri = engine.registerSchema(
      schema,
      "https://spec.openapis.org/oas/3.1/schema/2025-09-15",
    );
    const explanation = explainCompilation(buildPlan(engine, uri));
    expect(explanation.interpretedUnits).toBe(0);
    expect(explanation.resolvedDynamicSites).toHaveLength(4);
    for (const site of explanation.resolvedDynamicSites) {
      expect(site.winner).toBe(
        "https://spec.openapis.org/oas/3.1/schema/2025-09-15",
      );
    }
  });

  it("the 2020-12 metaschema as root, and a plain root that $refs it", () => {
    const engine = createEngine();
    const meta = explainCompilation(
      buildPlan(engine, "https://json-schema.org/draft/2020-12/schema"),
    );
    expect(meta.interpretedUnits).toBe(0);
    expect(meta.resolvedDynamicSites.length).toBeGreaterThan(10);
    for (const site of meta.resolvedDynamicSites) {
      expect(site.winner).toBe("https://json-schema.org/draft/2020-12/schema");
    }
    const wrapperUri = engine.registerSchema(
      DYNAMIC_SEEDS.metaschemaWrapper.schema,
      "https://dyn.example/wrapper",
    );
    const wrapper = explainCompilation(buildPlan(engine, wrapperUri));
    expect(wrapper.interpretedUnits).toBe(0);
    expect(wrapper.resolvedDynamicSites.length).toBe(
      meta.resolvedDynamicSites.length,
    );
  });
});
