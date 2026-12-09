// E1 regression (DESIGN.md deferred register): a compiled artifact binds to
// a snapshot of both registries, so registrations after compilation cannot
// change what its interpreted islands resolve — a reference unresolved at
// compile time stays unresolved for that artifact while a new artifact sees
// the target. The interpreter itself keeps reading the live registry.

import { describe, it, expect } from "vitest";
import {
  createEngine,
  UnresolvableRefError,
  type KeywordBehavior,
} from "@json-schema-engine/core";
import {
  compileEvaluator,
  compileList,
  compileValidator,
} from "@json-schema-engine/compiler";

const CORE = "https://json-schema.org/draft/2020-12/vocab/core";

describe("artifacts bind to a registry snapshot", () => {
  it("a reference unresolved at compile time stays unresolved for the artifact", () => {
    const engine = createEngine();
    const uri = engine.registerSchema(
      { properties: { p: { $ref: "https://snap.example/target" } } },
      "https://snap.example/root",
    );
    const flag = compileValidator(engine, uri);
    const list = compileList(engine, uri);
    const evaluator = compileEvaluator(engine, uri);
    // The unresolvable $ref makes its unit an interpreted island.
    expect(flag.plan.targets.length).toBeGreaterThan(0);
    expect(flag.validate({})).toBe(true);
    expect(() => flag.validate({ p: 1 })).toThrow(UnresolvableRefError);
    expect(() => list.evaluateList({ p: 1 })).toThrow(UnresolvableRefError);
    expect(() => evaluator.evaluate({ p: 1 }, { output: "list" })).toThrow(
      UnresolvableRefError,
    );

    engine.registerSchema({ type: "string" }, "https://snap.example/target");
    expect(() => flag.validate({ p: 1 })).toThrow(UnresolvableRefError);
    expect(() => list.evaluateList({ p: 1 })).toThrow(UnresolvableRefError);
    // The old evaluator, like the old flag/list artifacts, still resolves
    // against the snapshot it was compiled against.
    expect(() => evaluator.evaluate({ p: 1 }, { output: "list" })).toThrow(
      UnresolvableRefError,
    );
    // The interpreter, not an artifact, sees the live registry.
    expect(engine.evaluate(uri, { p: 1 }).valid).toBe(false);

    const flag2 = compileValidator(engine, uri);
    const list2 = compileList(engine, uri);
    const evaluator2 = compileEvaluator(engine, uri);
    expect(flag2.validate({ p: 1 })).toBe(false);
    expect(flag2.validate({ p: "s" })).toBe(true);
    expect(
      list2.evaluateList({ p: 1 }).errors.map((e) => e.evaluationPath),
    ).toEqual(["/properties/p/$ref/type"]);
    // A NEW evaluator sees the later registration, matching the new list
    // artifact exactly.
    expect(
      (evaluator2.evaluate({ p: 1 }, { output: "list" }).errors ?? []).map(
        (e) => e.evaluationPath,
      ),
    ).toEqual(["/properties/p/$ref/type"]);
    expect(() => flag.validate({ p: 1 })).toThrow(UnresolvableRefError);
  });

  it("keeps the resource it was compiled against when the source re-registers it", () => {
    const engine = createEngine();
    engine.registerSchema({ type: "string" }, "https://snap.example/t");
    // A $dynamicRef with no anchor fragment resolves lexically at plan time
    // (ADR 0004): a static edge that binds to the snapshot like a $ref.
    const uri = engine.registerSchema(
      { properties: { p: { $dynamicRef: "https://snap.example/t" } } },
      "https://snap.example/root2",
    );
    const flag = compileValidator(engine, uri);
    const list = compileList(engine, uri);
    const evaluator = compileEvaluator(engine, uri);
    expect(flag.plan.targets).toHaveLength(0);
    expect(flag.validate({ p: "s" })).toBe(true);
    expect(flag.validate({ p: 1 })).toBe(false);
    expect(evaluator.evaluate({ p: "s" }, { output: "list" }).valid).toBe(true);
    expect(evaluator.evaluate({ p: 1 }, { output: "list" }).valid).toBe(false);

    engine.unregisterSchema("https://snap.example/t");
    engine.registerSchema({ type: "integer" }, "https://snap.example/t");
    expect(flag.validate({ p: "s" })).toBe(true);
    expect(flag.validate({ p: 1 })).toBe(false);
    expect(list.evaluateList({ p: 1 }).errors).toHaveLength(1);
    // The old evaluator keeps the old dynamic target, like the old flag/list
    // artifacts.
    expect(evaluator.evaluate({ p: "s" }, { output: "list" }).valid).toBe(true);
    expect(
      evaluator.evaluate({ p: 1 }, { output: "list" }).errors,
    ).toHaveLength(1);
    expect(engine.evaluate(uri, { p: 1 }).valid).toBe(true);
    const flag2 = compileValidator(engine, uri);
    expect(flag2.validate({ p: "s" })).toBe(false);
    expect(flag2.validate({ p: 1 })).toBe(true);
    // A NEW evaluator sees the re-registered target.
    const evaluator2 = compileEvaluator(engine, uri);
    expect(evaluator2.evaluate({ p: "s" }, { output: "list" }).valid).toBe(
      false,
    );
    expect(evaluator2.evaluate({ p: 1 }, { output: "list" }).valid).toBe(true);
  });

  it("an unstable $dynamicRef island binds to the snapshot too", () => {
    // Two declaring resources around a shared site: with specialization
    // off the site islands and resolves at evaluation time, against the
    // artifact's frozen view. (Specialized, it resolves at compile time,
    // which the same assertions hold for.)
    const engine = createEngine();
    engine.registerSchema(
      {
        $id: "https://snap.example/n-a",
        $ref: "https://snap.example/n-shared",
        $defs: { item: { $dynamicAnchor: "n", type: "string" } },
      },
      "https://snap.example/n-a",
    );
    engine.registerSchema(
      {
        $id: "https://snap.example/n-b",
        $ref: "https://snap.example/n-shared",
        $defs: { item: { $dynamicAnchor: "n", type: "null" } },
      },
      "https://snap.example/n-b",
    );
    engine.registerSchema(
      {
        $id: "https://snap.example/n-shared",
        $defs: { bookend: { $dynamicAnchor: "n" } },
        items: { $dynamicRef: "#n" },
      },
      "https://snap.example/n-shared",
    );
    const uri = engine.registerSchema(
      {
        anyOf: [
          { $ref: "https://snap.example/n-a" },
          { $ref: "https://snap.example/n-b" },
        ],
      },
      "https://snap.example/root3",
    );
    const flag = compileValidator(engine, uri, { maxDynamicWinners: 0 });
    expect(flag.plan.targets.length).toBeGreaterThan(0);
    const specialized = compileValidator(engine, uri);
    expect(specialized.plan.targets).toHaveLength(0);
    expect(specialized.validate(["s"])).toBe(true);
    expect(specialized.validate([1])).toBe(false);
    expect(flag.validate(["s"])).toBe(true);
    expect(flag.validate([1])).toBe(false);
    engine.unregisterSchema("https://snap.example/n-a");
    engine.registerSchema(
      {
        $id: "https://snap.example/n-a",
        $ref: "https://snap.example/n-shared",
        $defs: { item: { $dynamicAnchor: "n", type: "integer" } },
      },
      "https://snap.example/n-a",
    );
    expect(flag.validate(["s"])).toBe(true);
    expect(flag.validate([1])).toBe(false);
    expect(specialized.validate(["s"])).toBe(true);
    expect(specialized.validate([1])).toBe(false);
    const flag2 = compileValidator(engine, uri);
    expect(flag2.validate(["s"])).toBe(false);
    expect(flag2.validate([1])).toBe(true);
  });

  it("keeps the dialect it was compiled against when the source re-registers it", () => {
    const VOCAB = "urn:snap:vocab";
    const DIALECT = "urn:snap:dialect";
    const engine = createEngine();
    // No lower(): the keyword's unit is an interpreted island that looks up
    // its behavior through the artifact's dialect view.
    const even: KeywordBehavior = {
      id: `${VOCAB}#even`,
      evaluate: (_value, cursor) =>
        typeof cursor.value !== "number" || cursor.value % 2 === 0,
    };
    engine.registerVocabulary(VOCAB, { even });
    engine.registerDialect(DIALECT, [CORE, VOCAB]);
    const uri = engine.registerSchema(
      { even: true },
      "https://snap.example/d",
      DIALECT,
    );
    const flag = compileValidator(engine, uri);
    const evaluator = compileEvaluator(engine, uri);
    expect(flag.plan.targets.length).toBeGreaterThan(0);
    expect(flag.validate(2)).toBe(true);
    expect(flag.validate(3)).toBe(false);
    expect(evaluator.evaluate(2, { output: "list" }).valid).toBe(true);
    expect(evaluator.evaluate(3, { output: "list" }).valid).toBe(false);

    const odd: KeywordBehavior = {
      id: `${VOCAB}#even`,
      evaluate: (_value, cursor) =>
        typeof cursor.value !== "number" || cursor.value % 2 === 1,
    };
    engine.registerVocabulary(VOCAB, { even: odd });
    engine.registerDialect(DIALECT, [CORE, VOCAB]);
    expect(flag.validate(2)).toBe(true);
    expect(flag.validate(3)).toBe(false);
    // The old evaluator keeps the old dialect behavior, like the old flag
    // artifact.
    expect(evaluator.evaluate(2, { output: "list" }).valid).toBe(true);
    expect(evaluator.evaluate(3, { output: "list" }).valid).toBe(false);
    expect(engine.evaluate(uri, 3).valid).toBe(true);
    expect(compileValidator(engine, uri).validate(3)).toBe(true);
    // A NEW evaluator sees the re-registered dialect behavior.
    expect(
      compileEvaluator(engine, uri).evaluate(3, { output: "list" }).valid,
    ).toBe(true);
  });
});
