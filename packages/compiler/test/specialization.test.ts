// Specialization of path-dependent `$dynamicRef` / `$recursiveRef` sites
// (ADR 0004's amendment; backlog E14). A site whose target depends on the
// path used to island. The planner now splits its anchor: a unit is keyed by
// its location plus a dynamic context — the first declaring resource bound
// so far for each split anchor — so the units below each declarer are
// planned once per declarer and every copy's site is a static edge.
//
//  - the extensible tree (a base re-declared by two extensions, both
//    closing their properties) plans one copy per extension, in both
//    dialects, and every surface agrees with the interpreter;
//  - a decision made in an early round is re-derived when a later round
//    adds a winner;
//  - a consumer above a split in-place site is licensed per copy;
//  - `maxDynamicWinners` bounds it, and 0 is the planner without it.

import { describe, it, expect } from "vitest";
import {
  createEngine,
  schemaLocation,
  type Engine,
  type JsonValue,
  type SchemaRef,
} from "@json-schema-engine/core";
import {
  buildPlan,
  compileEvaluator,
  compileList,
  compileValidator,
  emitStandalone,
  explainCompilation,
  type AnchorKind,
  type CompilationPlan,
} from "@json-schema-engine/compiler";
import { DYNAMIC_SEEDS, RECURSIVE_SEEDS } from "@json-schema-engine/test-kit";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";

const DIALECT_2019 = "https://json-schema.org/draft/2019-09/schema";

const locationOf = (ref: SchemaRef): string =>
  schemaLocation(ref.baseUri, ref.pointer);

const TREES = [
  {
    dialect: "2020-12",
    seed: DYNAMIC_SEEDS.extensibleTree,
    base: "https://dyn.example/extensible",
    kind: "dynamic",
    anchor: "tree",
    engine: () => createEngine(),
  },
  {
    dialect: "2019-09",
    seed: RECURSIVE_SEEDS.extensibleTree,
    base: "https://rec.example/extensible",
    kind: "recursive",
    anchor: "$recursiveAnchor",
    engine: () => createEngine({ defaultDialect: DIALECT_2019 }),
  },
] as const satisfies readonly {
  dialect: string;
  seed: { schema: JsonValue };
  base: string;
  kind: AnchorKind;
  anchor: string;
  engine: () => Engine;
}[];

describe("the extensible tree plans one copy per extension", () => {
  for (const tree of TREES) {
    for (const output of ["flag", "list"] as const) {
      it(`${tree.dialect}, ${output} plan`, () => {
        const engine = tree.engine();
        const uri = engine.registerSchema(tree.seed.schema, `${tree.base}/x`);
        const plan = buildPlan(engine, uri, { output });
        const taxonomy = `${tree.base}/taxonomyTree`;
        const phylogeny = `${tree.base}/phylogenyTree`;

        expect(plan.targets).toHaveLength(0);
        expect(plan.splitAnchors).toEqual([
          {
            kind: tree.kind,
            anchor: tree.anchor,
            winners: [phylogeny, taxonomy],
          },
        ]);

        // Every unit of the shared base exists twice, once per extension,
        // and the two share one SchemaRef.
        const byLocation = new Map<string, typeof units>();
        const units = [...plan.units.values()];
        for (const unit of units) {
          const list = byLocation.get(locationOf(unit.ref)) ?? [];
          list.push(unit);
          byLocation.set(locationOf(unit.ref), list);
        }
        let baseLocations = 0;
        for (const [location, copies] of byLocation) {
          if (!location.startsWith(`${tree.base}/tree#`)) {
            expect(copies, location).toHaveLength(1);
            continue;
          }
          baseLocations++;
          expect(copies, location).toHaveLength(2);
          expect(copies[0]!.ref, location).toBe(copies[1]!.ref);
          expect(
            copies.map((c) => c.context.map((b) => b.winner)).sort(),
            location,
          ).toEqual([[phylogeny], [taxonomy]]);
        }
        expect(baseLocations).toBeGreaterThan(0);

        // Only the units above both extensions carry no context.
        for (const unit of units) {
          const above = locationOf(unit.ref).startsWith(`${tree.base}/root#`);
          expect(unit.context.length === 0, unit.key).toBe(above);
          if (!above) {
            expect(unit.key, unit.key).toBe(
              locationOf(unit.ref) +
                (tree.kind === "dynamic"
                  ? `|dynamic:${tree.anchor}=${unit.context[0]!.winner}`
                  : `|recursive=${unit.context[0]!.winner}`),
            );
          }
        }
        const explanation = explainCompilation(plan);
        expect(explanation.specializedUnits).toBe(
          units.filter((u) => u.context.length > 0).length,
        );
        expect(explanation.splitAnchors).toEqual(plan.splitAnchors);

        // Each copy's site resolves to the extension its context names.
        const sites = explanation.resolvedDynamicSites.filter(
          (s) => s.winner !== null,
        );
        expect(sites.length).toBe(2);
        for (const site of sites) {
          const unit = plan.units.get(site.unit)!;
          expect(site.winner).toBe(unit.context[0]!.winner);
          expect(site.targetLocation).toBe(`${site.winner}#`);
          expect(site.location).toBe(locationOf(unit.ref));
          expect(plan.units.get(site.target)!.context).toEqual(unit.context);
        }
      });
    }

    it(`${tree.dialect}: every surface agrees with the interpreter`, async () => {
      const engine = tree.engine();
      const uri = engine.registerSchema(tree.seed.schema, `${tree.base}/x`);
      const flag = compileValidator(engine, uri);
      const conservative = compileValidator(engine, uri, {
        conservative: true,
      });
      const list = compileList(engine, uri, {
        errorParams: true,
        annotations: true,
      });
      const evaluator = compileEvaluator(engine, uri, {
        errorParams: true,
        annotations: true,
        verbose: true,
      });
      const dir = mkdtempSync(join(tmpdir(), "jse-specialized-"));
      try {
        const file = join(dir, "tree.mjs");
        writeFileSync(file, emitStandalone(engine, uri));
        const standalone = (
          (await import(pathToFileURL(file).href)) as {
            default: (x: JsonValue) => boolean;
          }
        ).default;
        for (const t of tree.seed.tests) {
          expect(engine.evaluate(uri, t.data).valid, t.description).toBe(
            t.valid,
          );
          expect(flag.validate(t.data), t.description).toBe(t.valid);
          expect(conservative.validate(t.data), t.description).toBe(t.valid);
          expect(standalone(t.data), t.description).toBe(t.valid);
          const expected = engine.evaluate(uri, t.data, {
            output: "list",
            errorParams: true,
            annotations: true,
          });
          const got = list.evaluateList(t.data);
          expect(got.errors, t.description).toEqual(expected.errors ?? []);
          expect(got.annotations, t.description).toEqual(expected.annotations);
          const renderings = [
            { output: "list", verbose: false },
            { output: "list", verbose: true },
            { output: "hierarchical", verbose: false },
            { output: "hierarchical", verbose: true },
            { output: "detailed" },
            { output: "verbose" },
          ] as const;
          for (const rendering of renderings) {
            const options = { ...rendering, trace: true };
            expect(
              evaluator.evaluate(t.data, options),
              `${t.description} / ${JSON.stringify(rendering)}`,
            ).toEqual(
              engine.evaluate(uri, t.data, {
                ...options,
                errorParams: true,
                annotations: true,
              }),
            );
          }
        }
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    });
  }
});

describe("decisions are re-derived as the plan grows", () => {
  const seed = DYNAMIC_SEEDS.staleDecision;
  const R1 = "https://dyn.example/stale/r1";
  const R2 = "https://dyn.example/stale/r2";

  it("a site resolved before its second winner appeared is split, not kept", () => {
    const engine = createEngine();
    const uri = engine.registerSchema(seed.schema, "https://dyn.example/s");
    const plan = buildPlan(engine, uri);
    expect(plan.targets).toHaveLength(0);
    expect(plan.splitAnchors).toEqual([
      { kind: "dynamic", anchor: "x", winners: [R1, R2] },
    ]);
    const flag = compileValidator(engine, uri);
    for (const t of seed.tests) {
      expect(flag.validate(t.data), t.description).toBe(t.valid);
      expect(engine.evaluate(uri, t.data).valid, t.description).toBe(t.valid);
    }
  });

  it("without specialization the site islands, and still agrees", () => {
    const engine = createEngine();
    const uri = engine.registerSchema(seed.schema, "https://dyn.example/s0");
    const flag = compileValidator(engine, uri, { maxDynamicWinners: 0 });
    expect(explainCompilation(flag.plan).causes).toEqual({ dynamic: 1 });
    expect(flag.plan.splitAnchors).toEqual([]);
    for (const t of seed.tests) {
      expect(flag.validate(t.data), t.description).toBe(t.valid);
    }
  });
});

describe("coverage is licensed per copy", () => {
  // The consumer sits above an in-place site of a split anchor: what
  // `unevaluatedProperties` may assume evaluated differs by declarer, so
  // each copy carries its own static coverage and none needs runtime
  // tracking.
  const SCHEMA = {
    $id: "https://cov.example/root",
    $defs: {
      shared: {
        $id: "shared",
        $defs: { fallback: { $dynamicAnchor: "shape" } },
        allOf: [{ $dynamicRef: "#shape" }],
        unevaluatedProperties: false,
      },
      a: {
        $id: "a",
        $defs: {
          shape: { $dynamicAnchor: "shape", properties: { a: true } },
        },
        $ref: "shared",
      },
      b: {
        $id: "b",
        $defs: {
          shape: { $dynamicAnchor: "shape", properties: { b: true } },
        },
        $ref: "shared",
      },
    },
    properties: { a: { $ref: "a" }, b: { $ref: "b" } },
  };

  it("each copy of the consumer has its own static coverage", () => {
    const engine = createEngine();
    const uri = engine.registerSchema(SCHEMA, "https://cov.example/x");
    const flag = compileValidator(engine, uri);
    const explanation = explainCompilation(flag.plan);
    expect(explanation.interpretedUnits).toBe(0);
    expect(explanation.trackingUnits).toBe(0);
    const consumers = [...flag.plan.units.values()].filter(
      (u) => locationOf(u.ref) === "https://cov.example/shared#",
    );
    expect(
      consumers
        .map((u) => [u.context[0]!.winner, u.coverage?.names])
        .sort((x, y) => String(x[0]).localeCompare(String(y[0]))),
    ).toEqual([
      ["https://cov.example/a", ["a"]],
      ["https://cov.example/b", ["b"]],
    ]);
    const cases: [JsonValue, boolean][] = [
      [{ a: { a: 1 } }, true],
      [{ a: { b: 1 } }, false],
      [{ b: { b: 1 } }, true],
      [{ b: { a: 1 } }, false],
      [{ a: { a: 1 }, b: { b: 1 } }, true],
    ];
    for (const [instance, valid] of cases) {
      expect(flag.validate(instance), JSON.stringify(instance)).toBe(valid);
      expect(engine.evaluate(uri, instance).valid).toBe(valid);
    }
  });

  it("an evaluator plan tracks each copy separately", () => {
    const engine = createEngine();
    const uri = engine.registerSchema(SCHEMA, "https://cov.example/y");
    const plan = buildPlan(engine, uri, { output: "list" });
    expect(plan.targets).toHaveLength(0);
    const tracked = [...plan.units.values()].filter((u) => u.tracking);
    expect(tracked.map((u) => u.context[0]!.winner).sort()).toEqual([
      "https://cov.example/a",
      "https://cov.example/b",
    ]);
    const evaluator = compileEvaluator(engine, uri, { errorParams: true });
    const instances: JsonValue[] = [{ a: { b: 1 } }, { b: { b: 1, c: 2 } }];
    for (const instance of instances) {
      expect(
        evaluator.evaluate(instance, { output: "hierarchical", trace: true }),
      ).toEqual(
        engine.evaluate(uri, instance, {
          output: "hierarchical",
          errorParams: true,
          trace: true,
        }),
      );
    }
  });
});

describe("maxDynamicWinners bounds specialization", () => {
  const seed = DYNAMIC_SEEDS.unstableTwoPaths;
  const planAt = (maxDynamicWinners?: number): CompilationPlan => {
    const engine = createEngine();
    const uri = engine.registerSchema(seed.schema, "https://cap.example/x");
    return buildPlan(engine, uri, { maxDynamicWinners });
  };
  const islands = (plan: CompilationPlan): number =>
    plan.targets.filter((t) => t.cause === "dynamic").length;

  it("two declarers need a cap of two", () => {
    for (const cap of [0, 1]) {
      const plan = planAt(cap);
      expect(islands(plan), `cap ${String(cap)}`).toBeGreaterThan(0);
      expect(plan.splitAnchors, `cap ${String(cap)}`).toEqual([]);
      for (const unit of plan.units.values()) {
        expect(unit.context, unit.key).toEqual([]);
        expect(unit.key).toBe(locationOf(unit.ref));
      }
    }
    for (const cap of [2, undefined]) {
      const plan = planAt(cap);
      expect(islands(plan), `cap ${String(cap)}`).toBe(0);
      expect(plan.splitAnchors[0]!.winners, `cap ${String(cap)}`).toHaveLength(
        2,
      );
    }
  });

  it("rejects a cap that is not a non-negative integer", () => {
    expect(() => planAt(-1)).toThrow(RangeError);
    expect(() => planAt(1.5)).toThrow(RangeError);
  });

  it("every entry point takes the option", () => {
    const engine = createEngine();
    const uri = engine.registerSchema(seed.schema, "https://cap.example/y");
    const off = { maxDynamicWinners: 0 };
    expect(islands(compileValidator(engine, uri, off).plan)).toBeGreaterThan(0);
    expect(islands(compileList(engine, uri, off).plan)).toBeGreaterThan(0);
    expect(islands(compileEvaluator(engine, uri, off).plan)).toBeGreaterThan(0);
    expect(islands(compileValidator(engine, uri).plan)).toBe(0);
    expect(islands(compileList(engine, uri).plan)).toBe(0);
    expect(islands(compileEvaluator(engine, uri).plan)).toBe(0);
  });
});
