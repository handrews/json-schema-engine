# Output formats

The `output` option selects a format by name. Every name renders the same
evaluation; they differ in structure, field vocabulary, and how much of the
evaluation they show.

| Name           | Source                                                                                                                                                                                       | Level                                  | Structure                                              |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- | ------------------------------------------------------ |
| `flag`         | [IETF draft-03 §13.4.1](https://www.ietf.org/archive/id/draft-ietf-jsonschema-json-schema-03.html#section-13.4.1) and the machines-oriented proposal (identical)                             | minimal                                | `{ valid }`                                            |
| `basic`        | [IETF draft-03 §13.4.2](https://www.ietf.org/archive/id/draft-ietf-jsonschema-json-schema-03.html#section-13.4.2)                                                                            | relevant                               | flat `errors` or `annotations` array of units          |
| `detailed`     | [IETF draft-03 §13.4.3](https://www.ietf.org/archive/id/draft-ietf-jsonschema-json-schema-03.html#section-13.4.3)                                                                            | relevant                               | condensed keyword-level tree                           |
| `verbose`      | [IETF draft-03 §13.4.4](https://www.ietf.org/archive/id/draft-ietf-jsonschema-json-schema-03.html#section-13.4.4)                                                                            | verbose                                | full keyword-level tree                                |
| `list`         | [machines-oriented output proposal](https://github.com/json-schema-org/json-schema-spec/blob/4f56a9900674b27804f0ec32e3b7fdfa4efad695/specs/output/jsonschema-validation-output-machines.md) | relevant; verbose with `verbose: true` | root `{ valid, details }` holding flat units           |
| `hierarchical` | [machines-oriented output proposal](https://github.com/json-schema-org/json-schema-spec/blob/4f56a9900674b27804f0ec32e3b7fdfa4efad695/specs/output/jsonschema-validation-output-machines.md) | relevant; verbose with `verbose: true` | units nested under `details` along the evaluation path |

"IETF draft-03" is `draft-ietf-jsonschema-json-schema-03`, not the 2010
JSON Schema draft-03. Output formats are under active discussion in the IETF
process and may change before the final RFC; JSE follows the two sources
above and names each format as its source does.

## Levels

- **Minimal** (`flag`): `valid` only. The default, and the cheapest.
- **Relevant** (`basic`, `detailed`, `list`, `hierarchical`): every relevant
  error and, when selected, every relevant annotation. An error from a
  subschema that rejected under a keyword that accepted anyway (the losing
  branch of a passing `anyOf`) and an annotation under a rejecting ancestor
  are irrelevant (IETF draft-03 §12.2), and nothing irrelevant becomes
  relevant again. Irrelevant records are omitted, and units left with
  nothing to report are pruned.
- **Verbose** (`verbose`; `list` and `hierarchical` with `verbose: true`):
  irrelevant results are included as well. `list` and `hierarchical` keep
  every unit and render irrelevant records under `droppedErrors` and
  `droppedAnnotations`; `Result.droppedErrors` and
  `Result.droppedAnnotations` carry the same records as flat units. How
  each document tells relevant results apart is
  [below](#telling-relevant-results-from-irrelevant-ones).

### `list`, `hierarchical`, and the machines-oriented proposal

The [machines-oriented proposal](https://github.com/json-schema-org/json-schema-spec/blob/4f56a9900674b27804f0ec32e3b7fdfa4efad695/specs/output/jsonschema-validation-output-machines.md) that defines `list` and
`hierarchical` is a proposal, not part of the ratified specification, and it
has no concept of relevance. Its `hierarchical` structure includes every
output unit, and its `list` structure SHOULD exclude units that carry no
errors or annotations. Removing anything else is optional "Output Unit
Pruning", and the proposal requires every such filtering behavior to be
configurable and disabled by default.

The fields of a unit always appear in this order: `valid`,
`instanceLocation`, `schemaLocation`, `evaluationPath`, then `errors` and
`annotations` (each followed by its `dropped…` counterpart at the verbose
level), then `details`.

The relevant and verbose levels of `list` and `hierarchical` are this
engine's mapping of draft-03 relevance onto the proposal's structures, and
the default departs from the proposal deliberately:

- At the relevant level, the default, both formats omit irrelevant
  records, and `hierarchical` prunes every unit that has no relevant error
  or annotation of its own and none below it, including valid units with
  nothing to report. Those are the proposal's two example reasons for
  pruning, applied by default.
- `verbose: true` turns both off. Every unit appears, as the proposal's
  `hierarchical` describes, and irrelevant records are kept under
  `droppedErrors` and `droppedAnnotations`. The proposal defines
  `droppedAnnotations` for a failed unit's own annotations; the engine also
  uses it on a passing unit beneath a failed one, and adds `droppedErrors`
  for irrelevant errors, which the proposal, having no relevance, would
  report under `errors`.

### Telling relevant results from irrelevant ones

A node's own `valid` does not say whether it is relevant. Under the losing
branch of a passing `oneOf`, a subschema that accepted is `valid: true` and
still irrelevant, because the branch around it rejected.

- In the `verbose` document, a node's `error` or `annotation` is relevant
  exactly when every node from the root down to it has the root's `valid`.
  The first node that differs makes itself and everything beneath it
  irrelevant. This is how draft-03 §13.4.4's recommended `valid` on every
  node identifies relevance: read along the whole path, not node by node.
- In `list` and `hierarchical` at the verbose level, every record is
  marked: `errors` and `annotations` hold relevant records,
  `droppedErrors` and `droppedAnnotations` irrelevant ones. The units
  themselves are not marked, and here `valid` along the path is not enough
  either: the keyword whose acceptance made a branch irrelevant has no unit
  of its own, so the losing branch of a passing `anyOf` under a failing
  root is `valid: false` beneath `valid: false` and still irrelevant.

```ts
import assert from "node:assert";
import { createEngine } from "@json-schema-engine/core";

const engine = createEngine();
const uri = engine.registerSchema(
  {
    oneOf: [{ required: ["a"] }, { required: ["b"], $ref: "#/$defs/fields" }],
    $defs: { fields: { title: "fields" } },
  },
  "https://example.com/one-of",
);

// verbose: the `$ref` into `fields` accepted under the rejected branch.
const verbose = engine.evaluate(
  uri,
  { a: 1 },
  { output: "verbose", annotations: true },
);
const losing = verbose.outputDocument.annotations![0]!.annotations![1]!;
assert.deepEqual([losing.keywordLocation, losing.valid], ["/oneOf/1", false]);
const ref = losing.errors![0]!;
assert.deepEqual([ref.keywordLocation, ref.valid], ["/oneOf/1/$ref", true]);
assert.deepEqual(verbose.annotations, []);
assert.deepEqual(
  verbose.droppedAnnotations?.map((a) => a.annotation),
  ["fields"],
);

// list: a failing root, and the losing branch fails with it, yet its
// error is irrelevant; only the record's marker says so.
const failing = engine.registerSchema(
  { required: ["x"], anyOf: [{ required: ["a"] }, { required: ["b"] }] },
  "https://example.com/failing",
);
const list = engine.evaluate(
  failing,
  { a: 1 },
  { output: "list", verbose: true },
);
const branch = list.outputDocument.details.find(
  (d) => d.evaluationPath === "/anyOf/1",
);
assert.equal(list.valid, false);
assert.equal(branch?.valid, false);
assert.equal(branch?.errors, undefined);
assert.ok(branch?.droppedErrors?.required);
```

Every option combination is either supported or rejected with
`OutputOptionsError` before evaluation: any record-bearing option on `flag`;
`verbose: true` on `basic` or `detailed`, which are relevant-level by
definition; `verbose: false` on `verbose`; an unknown format name.

```ts
import assert from "node:assert";
import { createEngine, OutputOptionsError } from "@json-schema-engine/core";

const engine = createEngine();
const uri = engine.registerSchema({ type: "string" }, "https://example.com/r");

assert.throws(
  () => engine.evaluate(uri, 1, { errorParams: true }),
  OutputOptionsError,
);
assert.throws(
  () => engine.evaluate(uri, 1, { output: "basic", verbose: true }),
  OutputOptionsError,
);
```

## The flat surface

Every format above minimal populates `Result.errors` on failure and
`Result.annotations` on success (when annotations are selected). These units
use the engine's own field names: `evaluationPath`, `schemaLocation`,
`inputLocation`, and `error` or `keyword`/`vocabulary`/`annotation`. The
controls `errorParams`, `positions`, and `trace` apply to this surface on any
non-flag format; `outputDocument` always has exactly its source's structure.
Compiled evaluators (`@json-schema-engine/compiler`, [below](#compiled-evaluators)) render
every format, at either level, and the trace from one recorded application
tree.

| Concept          | Flat surface            | IETF draft-03 documents           | Machines-oriented documents         |
| ---------------- | ----------------------- | --------------------------------- | ----------------------------------- |
| evaluation path  | `evaluationPath`        | `keywordLocation`                 | `evaluationPath`                    |
| schema location  | `schemaLocation`        | `absoluteKeywordLocation`         | `schemaLocation`                    |
| input location   | `inputLocation`         | `instanceLocation`                | `instanceLocation`                  |
| keyword identity | `keyword`, `vocabulary` | last segment of `keywordLocation` | keys of `errors`/`annotations` maps |

A schema location is a URI: the JSON Pointer rides in its fragment,
percent-encoded only where RFC 3986's `fragment` production requires it
(space, `"`, `%`, `#`, control and non-ASCII characters, a few others), so
an ordinary pointer reads unchanged while a property named `100%` reports
`#/properties/100%25`. The value can be pasted into a `$ref` or handed to
`Engine.locate`; `pointerFromFragment` from `@json-schema-engine/core`
decodes it for display. The evaluation path and the input location are
plain-text JSON Pointers, as their specifications require.

IETF draft-03 calls the value being validated the "input" in its evaluation
sections and the "instance" in its output section; the engine's concept is
the input location, and each document keeps the field name its source
specifies.

## Flag

```ts
import assert from "node:assert";
import { createEngine } from "@json-schema-engine/core";

const engine = createEngine();
const uri = engine.registerSchema(
  { type: "string" },
  "https://example.com/flag",
);

const result = engine.evaluate(uri, 1);
assert.deepEqual(result, { valid: false });
```

## Basic

A root unit with a flat `errors` array on failure or `annotations` array on
success. `basic` builds no evaluation trace, so it is the cheapest way to
read errors or collect annotations.

```ts
import assert from "node:assert";
import { createEngine } from "@json-schema-engine/core";

const engine = createEngine();
const uri = engine.registerSchema(
  { title: "T", properties: { n: { type: "integer" } } },
  "https://example.com/basic",
);

const bad = engine.evaluate(uri, { n: "x" }, { output: "basic" });
assert.equal(bad.valid, false);
assert.equal(bad.errors?.[0]?.inputLocation, "/n");
assert.equal(
  bad.outputDocument.errors?.[0]?.keywordLocation,
  "/properties/n/type",
);

const ok = engine.evaluate(
  uri,
  { n: 1 },
  { output: "basic", annotations: true },
);
assert.deepEqual(ok.outputDocument.annotations, [
  {
    keywordLocation: "/title",
    absoluteKeywordLocation: "https://example.com/basic#/title",
    instanceLocation: "",
    annotation: "T",
  },
]);
```

## Detailed

The condensed tree of §13.4.3: every keyword evaluation and schema
application is a node, nodes with no results are removed, and a node with a
single child is replaced by that child. Nested results sit under `errors`
(failed node) or `annotations` (successful node); leaves carry `error` or
`annotation`. This is the draft's own example.

```ts
import assert from "node:assert";
import { createEngine } from "@json-schema-engine/core";

const engine = createEngine();
const uri = engine.registerSchema(
  {
    $id: "https://example.com/polygon",
    $defs: {
      point: {
        type: "object",
        properties: { x: { type: "number" }, y: { type: "number" } },
        additionalProperties: false,
        required: ["x", "y"],
      },
    },
    type: "array",
    items: { $ref: "#/$defs/point" },
    minItems: 3,
  },
  "https://example.com/polygon",
);

const result = engine.evaluate(
  uri,
  [
    { x: 2.5, y: 1.3 },
    { x: 1, z: 6.7 },
  ],
  { output: "detailed" },
);
const root = result.outputDocument;
// `/items` and the second item's application collapse into the `$ref` node.
assert.deepEqual(
  root.errors?.map((n) => n.keywordLocation),
  ["/items/$ref", "/minItems"],
);
const point = root.errors![0]!;
assert.equal(
  point.absoluteKeywordLocation,
  "https://example.com/polygon#/$defs/point",
);
assert.equal(point.instanceLocation, "/1");
assert.deepEqual(
  point.errors?.map((n) => [n.keywordLocation, n.instanceLocation]),
  [
    ["/items/$ref/additionalProperties", "/1"],
    ["/items/$ref/required", "/1"],
  ],
);
```

## Verbose

The full keyword-level tree of §13.4.4: one node per keyword evaluation,
accepting or not, with irrelevant results included. `valid` on every node,
read along the path from the root, tells relevant results apart (see
[Telling relevant results from irrelevant ones](#telling-relevant-results-from-irrelevant-ones)).

```ts
import assert from "node:assert";
import { createEngine } from "@json-schema-engine/core";

const engine = createEngine();
const uri = engine.registerSchema(
  {
    $id: "https://example.com/polygon",
    type: "object",
    properties: { validProp: true },
    additionalProperties: false,
  },
  "https://example.com/polygon",
);

const result = engine.evaluate(
  uri,
  { validProp: 5, disallowedProp: "value" },
  { output: "verbose" },
);
assert.deepEqual(
  result.outputDocument.errors?.map((n) => [n.keywordLocation, n.valid]),
  [
    ["/properties", true],
    ["/additionalProperties", false],
    ["/type", true],
  ],
);
// The applicator reports the rejected name once, at its own location.
const disallowed = result.outputDocument.errors![1]!;
assert.equal(disallowed.instanceLocation, "");
assert.equal(
  disallowed.error,
  'additional property "disallowedProp" not allowed',
);
```

Every keyword evaluation is a node, and every schema application is a
node. For most applicators the two are distinguishable by
`keywordLocation` alone: the `properties` keyword node is `/properties`,
and the application it performs is `/properties/item`. A by-reference
applicator (`$ref`, `$dynamicRef`, `$recursiveRef`) adds no segment of its
own, so it produces two nodes with the same `keywordLocation` that differ
in `absoluteKeywordLocation`: the keyword node, whose absolute location
ends in the keyword, and beneath it the application of the referenced
schema, whose absolute location is that schema's canonical location
(§13.3.2). In `detailed`, condensation removes the keyword node whenever it
has no result of its own, which is why the draft's own example shows a
single `/items/$ref` node carrying the target's location. How by-reference
applicators appear in both structures is being re-examined for future
drafts.

```json
{
  "valid": true,
  "keywordLocation": "/properties/item/$ref",
  "absoluteKeywordLocation": "https://example.com/schema#/properties/item/$ref",
  "instanceLocation": "/item",
  "annotations": [
    {
      "valid": true,
      "keywordLocation": "/properties/item/$ref",
      "absoluteKeywordLocation": "https://example.com/schema#/$defs/named",
      "instanceLocation": "/item",
      "annotations": []
    }
  ]
}
```

## List

A root unit with `valid` and `details`, the flat list of units that report
a relevant error or annotation, as the proposal says it SHOULD be; at the
verbose level every unit is listed. Errors and annotations are keyed by
keyword name.

```ts
import assert from "node:assert";
import { createEngine } from "@json-schema-engine/core";

const engine = createEngine();
const uri = engine.registerSchema(
  { properties: { n: { type: "integer" } } },
  "https://example.com/list",
);

const result = engine.evaluate(uri, { n: "x" }, { output: "list" });
assert.equal(result.valid, false);
assert.equal(result.errors?.[0]?.inputLocation, "/n");
assert.deepEqual(Object.keys(result.outputDocument), ["valid", "details"]);
assert.equal(result.outputDocument.details.length, 1);
assert.equal(result.outputDocument.details[0]?.evaluationPath, "/properties/n");
assert.ok(result.outputDocument.details[0]?.errors?.type);
```

### Structured error params

The `errorParams` option adds `keyword`, `vocabulary`, and `params` to each
flat error unit: the failing keyword's identity and a plain-JSON object of
structured failure data, so tooling consumes the failure mechanically
instead of parsing the message string. `keyword` and `vocabulary` are absent
on a unit for a boolean `false` schema (see
[Boolean `false` schemas](#boolean-false-schemas)). Documents never carry
these fields; `compileList` and `compileEvaluator` accept the same option
and produce identical units.

```ts
import assert from "node:assert";
import { createEngine } from "@json-schema-engine/core";

const engine = createEngine();
const uri = engine.registerSchema(
  { required: ["a", "b"], enum: [1] },
  "https://example.com/params",
);

const result = engine.evaluate(
  uri,
  { a: 1 },
  { output: "list", errorParams: true },
);
const byKeyword = new Map(result.errors?.map((e) => [e.keyword, e.params]));
assert.deepEqual(byKeyword.get("required"), { missing: ["b"] });
assert.deepEqual(byKeyword.get("enum"), {
  allowedValues: [1],
  value: { a: 1 },
});
assert.equal(
  result.errors?.[0]?.vocabulary,
  "https://json-schema.org/draft/2020-12/vocab/validation",
);
```

Message text names what was wrong with what; `params` carry the same facts
in full. A message shows a value as compact JSON cut at 64 code points with
a trailing `…`, a list of names shows at most 10 then `and N more`, and a
list of indexes collapses runs of three or more (`0, 1, 3-5`); `params`
always carry the complete value, names, and indexes. A keyword reports one
error however many members failed, so `required` with two absent properties
is one unit whose `missing` lists both.

| Keyword                                                                     | `params`, in order                                                       |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `type`                                                                      | `expected` (always an array of type names), `actual`, `value`            |
| `enum`                                                                      | `allowedValues`, `value`                                                 |
| `const`                                                                     | `allowedValue`, `value`                                                  |
| `multipleOf`                                                                | `multipleOf`, `value`                                                    |
| `minimum`, `maximum`, `exclusiveMinimum`, `exclusiveMaximum`                | `limit`, `value`                                                         |
| `minLength`, `maxLength`                                                    | `limit`, `value`, `length`                                               |
| `minItems`, `maxItems`, `minProperties`, `maxProperties`                    | `limit`, `count`                                                         |
| `pattern`                                                                   | `pattern`, `value`                                                       |
| `format` under assertion                                                    | `format`, `value`                                                        |
| `required`                                                                  | `missing`: the absent names                                              |
| `dependentRequired`, and array members of `dependencies`                    | `missing`: a record from each present property to its absent requirement |
| `uniqueItems`                                                               | `duplicates`: groups of equal items, each a list of indexes              |
| `contains`                                                                  | `count`, `matched` (indexes), `minContains`, `maxContains` when set      |
| `oneOf`                                                                     | `passing`: the indexes of the matching branches                          |
| `anyOf`, `not`                                                              | `{}`                                                                     |
| `additionalProperties`, `unevaluatedProperties`                             | `properties`: the rejected names                                         |
| `properties`, `dependentSchemas`, `dependencies`, `propertyNames` (`false`) | `properties`: the rejected names                                         |
| `patternProperties` (`false`)                                               | `properties`, `patterns`                                                 |
| `items`, `additionalItems`, `unevaluatedItems` (`false`)                    | `start`, `failed`: `[first, last]` index ranges                          |
| `prefixItems`, tuple `items` (`false` members)                              | `failed`: `[first, last]` index ranges                                   |
| `allOf` (`false` members)                                                   | `failed`: the false branch indexes                                       |

`type.actual` is the instance's apparent type: `integer` for a number with
no fractional part, otherwise the JSON type. `uniqueItems` groups items by
equality and lists each group's indexes in ascending order, groups ordered
by their first index. `contains` is the draft 2019-09 and later keyword;
under draft-06 and draft-07 it reports the same `count` and `matched`
without the bounds. Custom keywords pass whatever their `ctx.error(message,
params)` or `ctx.report(describe)` call supplies (see
[Custom keywords](custom-keywords.md)). The full pin suite is
`packages/core/test/error-params.test.ts`.

### Boolean `false` schemas

A unit for a boolean `false` schema reads `schema is false`, carries no
`keyword` or `vocabulary`, and has `params` of `{}`. It appears where a
`false` schema is applied as a whole: at the root, as the target of a
`$ref`, as `then` or `else`, and as an `anyOf` or `oneOf` branch.

An applicator that holds a `false` subschema does not apply it. It reports
one error at its own location, with its own `keyword`, naming the keys,
names, or indexes the `false` subschema rejected. `additionalProperties`
reports `additional properties "b", "c" not allowed`; `properties` with
`{ "a": false }` reports `property "a" not allowed`; `items: false` after
`prefixItems` reports `items not allowed from index 1: 1-4`; `allOf` reports
`allOf branches 1-2, 4 are false`. No unit and no trace node exists for the
rejected child. `contains: false` reports only the `contains` error.

### Compiled evaluators

`compileEvaluator` compiles a schema once into an artifact that records
each application's node while it evaluates, then renders the requested
format through the same code the interpreter uses. The annotation
selection, `errorParams`, and the level (`verbose`) are fixed when the
evaluator is compiled; `output`, `verbose`, and `trace` are chosen per
evaluation. The result is the interpreter's, key for key.

```ts
import assert from "node:assert";
import { createEngine, OutputOptionsError } from "@json-schema-engine/core";
import { compileEvaluator } from "@json-schema-engine/compiler";

const engine = createEngine();
const uri = engine.registerSchema(
  {
    title: "root",
    properties: { count: { type: "integer" } },
    anyOf: [{ required: ["count"] }, { required: ["id"] }],
  },
  "https://example.com/evaluator",
);
const evaluator = compileEvaluator(engine, uri, { annotations: true });

const instance = { count: "three" };
assert.deepStrictEqual(
  evaluator.evaluate(instance, { output: "hierarchical", trace: true }),
  engine.evaluate(uri, instance, {
    output: "hierarchical",
    trace: true,
    annotations: true,
  }),
);

// The verbose level needs an evaluator that retains irrelevant records.
assert.throws(
  () => evaluator.evaluate(instance, { output: "list", verbose: true }),
  OutputOptionsError,
);
const retaining = compileEvaluator(engine, uri, {
  annotations: true,
  verbose: true,
});
const verbose = retaining.evaluate(instance, { output: "list", verbose: true });
assert.deepStrictEqual(
  verbose,
  engine.evaluate(uri, instance, {
    output: "list",
    verbose: true,
    annotations: true,
  }),
);
// The losing anyOf branch's error, kept and marked.
assert.equal(verbose.droppedErrors?.[0]?.evaluationPath, "/anyOf/1/required");
```

Every format is available: `flag`, `basic`, `list`, `hierarchical`,
`detailed`, each with or without `trace`, and on a retaining evaluator
`verbose` and the verbose level of `list` and `hierarchical`. A retaining
evaluator serves the relevant level too, at the cost of keeping the
dropped records; its emitted source is identical. A verbose-level request
on any other evaluator, and any attempt to change the compile-time controls
at evaluation, throw `OutputOptionsError`.

## Hierarchical

A tree of units nested under `details`, following the evaluation path. At
the relevant level only units that report a relevant error or annotation,
and their ancestors, appear; the proposal itself includes every unit, which
is what `verbose: true` gives, with irrelevant records marked (see
[the machines-oriented proposal](#list-hierarchical-and-the-machines-oriented-proposal)).

```ts
import assert from "node:assert";
import { createEngine } from "@json-schema-engine/core";

const engine = createEngine();
const uri = engine.registerSchema(
  {
    title: "root",
    properties: { name: { title: "the name", type: "string" } },
    anyOf: [{ required: ["name"] }, { required: ["id"] }],
  },
  "https://example.com/tree",
);

const terse = engine.evaluate(uri, { name: 3 }, { output: "hierarchical" });
assert.equal(terse.valid, false);
const nameUnit = terse.outputDocument.details?.find(
  (d) => d.instanceLocation === "/name",
);
assert.equal(nameUnit?.evaluationPath, "/properties/name");
assert.ok(nameUnit?.errors?.type.includes("string"));
// The passing anyOf makes its losing branch irrelevant: no unit for it.
assert.equal(
  terse.outputDocument.details?.some((d) => d.evaluationPath === "/anyOf/1"),
  false,
);

const verbose = engine.evaluate(
  uri,
  { name: 3 },
  { output: "hierarchical", verbose: true, annotations: true },
);
const branch = verbose.outputDocument.details?.find(
  (d) => d.evaluationPath === "/anyOf/1",
);
assert.equal(branch?.valid, false);
assert.ok(branch?.droppedErrors?.required);
const verboseName = verbose.outputDocument.details?.find(
  (d) => d.instanceLocation === "/name",
);
// The failed unit's own annotation is irrelevant too.
assert.equal(verboseName?.droppedAnnotations?.title, "the name");
assert.equal(verbose.droppedAnnotations?.length, 2);
```

## Migration from the pre-release options

| Before                                                            | Now                                                              |
| ----------------------------------------------------------------- | ---------------------------------------------------------------- |
| `{ output: "list", locations: "2020-12" }`                        | `{ output: "basic" }`                                            |
| `{ output: "hierarchical", locations: "2020-12" }`                | `{ output: "detailed" }` (§13.4.3 structure)                     |
| `{ output: "hierarchical", locations: "2020-12", verbose: true }` | `{ output: "verbose" }` (§13.4.4 structure)                      |
| `{ collectAnnotations: true }`                                    | `{ output: "basic", annotations: true }`                         |
| `{ collectAnnotations: true, retention: R }`                      | `{ output: "basic", annotations: R }`                            |
| `RetentionPolicy`                                                 | `AnnotationSelection`                                            |
| `list` document as a bare array                                   | `{ valid, details }`; units without results are excluded         |
| `instanceLocation` on `Result.errors`/`annotations`/`trace`       | `inputLocation`; documents keep `instanceLocation`               |
| `Result.errors` with 2020-12 names under `locations: "2020-12"`   | always native names; `outputDocument.errors` has the Basic names |
| `errorParams`/`trace`/`positions` ignored outside `list`          | honored on every non-flag format; rejected on `flag`             |
| `compileList(uri, { collectAnnotations, retention })`             | `compileList(uri, { annotations })`                              |
