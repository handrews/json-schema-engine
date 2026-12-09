"use strict";
const { isObject: h_obj, isInteger: h_int, jsonEqual: h_eq, canonicalKey: h_ck, codePointLength: h_cpl, escapeSegment: h_esc, isMultipleOf: h_mof, hasDuplicateItems: h_dup, firstDuplicatePair: h_fdp, frag: h_frag, fragList: h_fragl, tooDeep: h_deep } = R;
const h_maxd = R.maxDepth;
const h_s0 = [];
const h_hop = Object.prototype.hasOwnProperty;
const h_fragla = R.fragListAnn;
const { missingNames: h_miss, labeledNames: h_lnames, typedPreview: h_tprev, apparentType: h_atype } = R.messageHelpers;
const h_covN = R.foldNameCoverage, h_covI = R.foldIndexCoverage;
function u0(v, d, s, ep, ip, errs, anns) { if (d >= h_maxd) h_deep(); d++;
const g1 = (typeof v === "object" && v !== null && !Array.isArray(v));
let ok = true;
if ((g1 && ("taxonomy" in v))) { const m0 = anns.length; if (!u1(v["taxonomy"], d, h_s0, ep + "/properties/taxonomy", ip + "/taxonomy", errs, anns)) { ok = false; anns.length = m0; } }
if ((g1 && ("phylogeny" in v))) { const m2 = anns.length; if (!u9(v["phylogeny"], d, h_s0, ep + "/properties/phylogeny", ip + "/phylogeny", errs, anns)) { ok = false; anns.length = m2; } }
if (g1) {  }
return ok; }
function u1(v, d, s, ep, ip, errs, anns) { if (d >= h_maxd) h_deep(); d++;
let ok = true;
const m0 = anns.length; if (!u2(v, d, h_s0, ep + "/$ref", ip, errs, anns)) { ok = false; anns.length = m0; }
return ok; }
function u2(v, d, s, ep, ip, errs, anns) { if (d >= h_maxd) h_deep(); d++;
const g5 = (typeof v === "object" && v !== null && !Array.isArray(v));
let ok = true;
const ev = [];
const m0 = anns.length; const m1 = ev.length; if (!u3c(v, d, h_s0, ep + "/$ref", ip, errs, anns, ev)) { ok = false; anns.length = m0; ev.length = m1; }
let k2 = true;
const n3 = new Set();
if ((g5 && ("rank" in v))) { n3.add("rank"); const m4 = anns.length; if (!u7(v["rank"], d, h_s0, ep + "/properties/rank", ip + "/rank", errs, anns)) { ok = false; k2 = false; anns.length = m4; } }
if (g5) { if (k2) { ev.push([...n3]); } }
if ((g5 && (!(("rank" in v))))) { ok = false; errs.push({ evaluationPath: ep + "/required", schemaLocation: "https://codegen.example/taxonomyTree#/required", inputLocation: ip, error: ("missing required " + String(h_lnames(h_miss(v, ["rank"]), "property", "properties"))), keyword: "required", vocabulary: "https://json-schema.org/draft/2020-12/vocab/validation", params: { "missing": h_miss(v, ["rank"]) } }); }
let k6 = true;
const n7 = new Set();
if (g5) { const f8 = h_covN(ev);
const b2 = []; for (const b1 in v) { if (!(f8.has(b1))) { b2.push(b1); } } if (b2.length) { ok = false; k6 = false; errs.push({ evaluationPath: ep + "/unevaluatedProperties", schemaLocation: "https://codegen.example/taxonomyTree#/unevaluatedProperties", inputLocation: ip, error: ("unevaluated " + String(h_lnames(b2, "property", "properties")) + " not allowed"), keyword: "unevaluatedProperties", vocabulary: "https://json-schema.org/draft/2020-12/vocab/unevaluated", params: { "properties": b2 } }); }
if (k6) { ev.push([...n7]); } }
return ok; }
function u3(v, d, s, ep, ip, errs, anns) { if (d >= h_maxd) h_deep(); d++;
const g1 = (typeof v === "object" && v !== null && !Array.isArray(v));
let ok = true;
if ((g1 && ("name" in v))) { const m0 = anns.length; if (!u4(v["name"], d, h_s0, ep + "/properties/name", ip + "/name", errs, anns)) { ok = false; anns.length = m0; } }
if ((g1 && ("children" in v))) { const m2 = anns.length; if (!u5(v["children"], d, h_s0, ep + "/properties/children", ip + "/children", errs, anns)) { ok = false; anns.length = m2; } }
if (g1) {  }
if (!(g1)) { ok = false; errs.push({ evaluationPath: ep + "/type", schemaLocation: "https://codegen.example/tree#/type", inputLocation: ip, error: ("expected object, got " + String(h_tprev(v))), keyword: "type", vocabulary: "https://json-schema.org/draft/2020-12/vocab/validation", params: { "expected": ["object"], "actual": h_atype(v), "value": v } }); }
return ok; }
function u3c(v, d, s, ep, ip, errs, anns, ev) { if (d >= h_maxd) h_deep(); d++;
const g3 = (typeof v === "object" && v !== null && !Array.isArray(v));
let ok = true;
let k0 = true;
const n1 = new Set();
if ((g3 && ("name" in v))) { n1.add("name"); const m2 = anns.length; if (!u4(v["name"], d, h_s0, ep + "/properties/name", ip + "/name", errs, anns)) { ok = false; k0 = false; anns.length = m2; } }
if ((g3 && ("children" in v))) { n1.add("children"); const m4 = anns.length; if (!u5(v["children"], d, h_s0, ep + "/properties/children", ip + "/children", errs, anns)) { ok = false; k0 = false; anns.length = m4; } }
if (g3) { if (k0) { ev.push([...n1]); } }
if (!(g3)) { ok = false; errs.push({ evaluationPath: ep + "/type", schemaLocation: "https://codegen.example/tree#/type", inputLocation: ip, error: ("expected object, got " + String(h_tprev(v))), keyword: "type", vocabulary: "https://json-schema.org/draft/2020-12/vocab/validation", params: { "expected": ["object"], "actual": h_atype(v), "value": v } }); }
return ok; }
function u4(v, d, s, ep, ip, errs, anns) { let ok = true;
if (!((typeof v === "string"))) { ok = false; errs.push({ evaluationPath: ep + "/type", schemaLocation: "https://codegen.example/tree#/properties/name/type", inputLocation: ip, error: ("expected string, got " + String(h_tprev(v))), keyword: "type", vocabulary: "https://json-schema.org/draft/2020-12/vocab/validation", params: { "expected": ["string"], "actual": h_atype(v), "value": v } }); }
return ok; }
function u5(v, d, s, ep, ip, errs, anns) { if (d >= h_maxd) h_deep(); d++;
let ok = true;
if (Array.isArray(v)) { for (let b0 = 0; b0 < v.length; b0++) { const m0 = anns.length; if (!u6(v[b0], d, h_s0, ep + "/items", ip + "/" + h_esc(String(b0)), errs, anns)) { ok = false; anns.length = m0; } } }

if (!(Array.isArray(v))) { ok = false; errs.push({ evaluationPath: ep + "/type", schemaLocation: "https://codegen.example/tree#/properties/children/type", inputLocation: ip, error: ("expected array, got " + String(h_tprev(v))), keyword: "type", vocabulary: "https://json-schema.org/draft/2020-12/vocab/validation", params: { "expected": ["array"], "actual": h_atype(v), "value": v } }); }
return ok; }
function u6(v, d, s, ep, ip, errs, anns) { if (d >= h_maxd) h_deep(); d++;
let ok = true;
const m0 = anns.length; if (!u2(v, d, h_s0, ep + "/$dynamicRef", ip, errs, anns)) { ok = false; anns.length = m0; }
return ok; }
function u7(v, d, s, ep, ip, errs, anns) { let ok = true;
if (!((typeof v === "string"))) { ok = false; errs.push({ evaluationPath: ep + "/type", schemaLocation: "https://codegen.example/taxonomyTree#/properties/rank/type", inputLocation: ip, error: ("expected string, got " + String(h_tprev(v))), keyword: "type", vocabulary: "https://json-schema.org/draft/2020-12/vocab/validation", params: { "expected": ["string"], "actual": h_atype(v), "value": v } }); }
return ok; }
function u8(v, d, s, ep, ip, errs, anns) { errs.push({ evaluationPath: ep, schemaLocation: "https://codegen.example/taxonomyTree#/unevaluatedProperties", inputLocation: ip, error: "schema is false", params: {} }); return false; }
function u9(v, d, s, ep, ip, errs, anns) { if (d >= h_maxd) h_deep(); d++;
let ok = true;
const m0 = anns.length; if (!u10(v, d, h_s0, ep + "/$ref", ip, errs, anns)) { ok = false; anns.length = m0; }
return ok; }
function u10(v, d, s, ep, ip, errs, anns) { if (d >= h_maxd) h_deep(); d++;
const g5 = (typeof v === "object" && v !== null && !Array.isArray(v));
let ok = true;
const ev = [];
const m0 = anns.length; const m1 = ev.length; if (!u11c(v, d, h_s0, ep + "/$ref", ip, errs, anns, ev)) { ok = false; anns.length = m0; ev.length = m1; }
let k2 = true;
const n3 = new Set();
if ((g5 && ("support" in v))) { n3.add("support"); const m4 = anns.length; if (!u15(v["support"], d, h_s0, ep + "/properties/support", ip + "/support", errs, anns)) { ok = false; k2 = false; anns.length = m4; } }
if (g5) { if (k2) { ev.push([...n3]); } }
let k6 = true;
const n7 = new Set();
if (g5) { const f8 = h_covN(ev);
const b2 = []; for (const b1 in v) { if (!(f8.has(b1))) { b2.push(b1); } } if (b2.length) { ok = false; k6 = false; errs.push({ evaluationPath: ep + "/unevaluatedProperties", schemaLocation: "https://codegen.example/phylogenyTree#/unevaluatedProperties", inputLocation: ip, error: ("unevaluated " + String(h_lnames(b2, "property", "properties")) + " not allowed"), keyword: "unevaluatedProperties", vocabulary: "https://json-schema.org/draft/2020-12/vocab/unevaluated", params: { "properties": b2 } }); }
if (k6) { ev.push([...n7]); } }
return ok; }
function u11(v, d, s, ep, ip, errs, anns) { if (d >= h_maxd) h_deep(); d++;
const g1 = (typeof v === "object" && v !== null && !Array.isArray(v));
let ok = true;
if ((g1 && ("name" in v))) { const m0 = anns.length; if (!u12(v["name"], d, h_s0, ep + "/properties/name", ip + "/name", errs, anns)) { ok = false; anns.length = m0; } }
if ((g1 && ("children" in v))) { const m2 = anns.length; if (!u13(v["children"], d, h_s0, ep + "/properties/children", ip + "/children", errs, anns)) { ok = false; anns.length = m2; } }
if (g1) {  }
if (!(g1)) { ok = false; errs.push({ evaluationPath: ep + "/type", schemaLocation: "https://codegen.example/tree#/type", inputLocation: ip, error: ("expected object, got " + String(h_tprev(v))), keyword: "type", vocabulary: "https://json-schema.org/draft/2020-12/vocab/validation", params: { "expected": ["object"], "actual": h_atype(v), "value": v } }); }
return ok; }
function u11c(v, d, s, ep, ip, errs, anns, ev) { if (d >= h_maxd) h_deep(); d++;
const g3 = (typeof v === "object" && v !== null && !Array.isArray(v));
let ok = true;
let k0 = true;
const n1 = new Set();
if ((g3 && ("name" in v))) { n1.add("name"); const m2 = anns.length; if (!u12(v["name"], d, h_s0, ep + "/properties/name", ip + "/name", errs, anns)) { ok = false; k0 = false; anns.length = m2; } }
if ((g3 && ("children" in v))) { n1.add("children"); const m4 = anns.length; if (!u13(v["children"], d, h_s0, ep + "/properties/children", ip + "/children", errs, anns)) { ok = false; k0 = false; anns.length = m4; } }
if (g3) { if (k0) { ev.push([...n1]); } }
if (!(g3)) { ok = false; errs.push({ evaluationPath: ep + "/type", schemaLocation: "https://codegen.example/tree#/type", inputLocation: ip, error: ("expected object, got " + String(h_tprev(v))), keyword: "type", vocabulary: "https://json-schema.org/draft/2020-12/vocab/validation", params: { "expected": ["object"], "actual": h_atype(v), "value": v } }); }
return ok; }
function u12(v, d, s, ep, ip, errs, anns) { let ok = true;
if (!((typeof v === "string"))) { ok = false; errs.push({ evaluationPath: ep + "/type", schemaLocation: "https://codegen.example/tree#/properties/name/type", inputLocation: ip, error: ("expected string, got " + String(h_tprev(v))), keyword: "type", vocabulary: "https://json-schema.org/draft/2020-12/vocab/validation", params: { "expected": ["string"], "actual": h_atype(v), "value": v } }); }
return ok; }
function u13(v, d, s, ep, ip, errs, anns) { if (d >= h_maxd) h_deep(); d++;
let ok = true;
if (Array.isArray(v)) { for (let b0 = 0; b0 < v.length; b0++) { const m0 = anns.length; if (!u14(v[b0], d, h_s0, ep + "/items", ip + "/" + h_esc(String(b0)), errs, anns)) { ok = false; anns.length = m0; } } }

if (!(Array.isArray(v))) { ok = false; errs.push({ evaluationPath: ep + "/type", schemaLocation: "https://codegen.example/tree#/properties/children/type", inputLocation: ip, error: ("expected array, got " + String(h_tprev(v))), keyword: "type", vocabulary: "https://json-schema.org/draft/2020-12/vocab/validation", params: { "expected": ["array"], "actual": h_atype(v), "value": v } }); }
return ok; }
function u14(v, d, s, ep, ip, errs, anns) { if (d >= h_maxd) h_deep(); d++;
let ok = true;
const m0 = anns.length; if (!u10(v, d, h_s0, ep + "/$dynamicRef", ip, errs, anns)) { ok = false; anns.length = m0; }
return ok; }
function u15(v, d, s, ep, ip, errs, anns) { let ok = true;
if (!((typeof v === "number"))) { ok = false; errs.push({ evaluationPath: ep + "/type", schemaLocation: "https://codegen.example/phylogenyTree#/properties/support/type", inputLocation: ip, error: ("expected number, got " + String(h_tprev(v))), keyword: "type", vocabulary: "https://json-schema.org/draft/2020-12/vocab/validation", params: { "expected": ["number"], "actual": h_atype(v), "value": v } }); }
return ok; }
function u16(v, d, s, ep, ip, errs, anns) { errs.push({ evaluationPath: ep, schemaLocation: "https://codegen.example/phylogenyTree#/unevaluatedProperties", inputLocation: ip, error: "schema is false", params: {} }); return false; }
return function evaluateList(v) { const errs = []; const anns = []; const ok = u0(v, 0, h_s0, "", "", errs, anns); return { valid: ok, errors: errs, annotations: anns }; };
