"use strict";
const { isObject: h_obj, isInteger: h_int, jsonEqual: h_eq, canonicalKey: h_ck, codePointLength: h_cpl, escapeSegment: h_esc, isMultipleOf: h_mof, hasDuplicateItems: h_dup, firstDuplicatePair: h_fdp, frag: h_frag, fragList: h_fragl, tooDeep: h_deep } = R;
const h_maxd = R.maxDepth;
const h_s0 = [];
const h_hop = Object.prototype.hasOwnProperty;
const { missingNames: h_miss, labeledNames: h_lnames, typedPreview: h_tprev, apparentType: h_atype } = R.messageHelpers;
const h_covN = R.foldNameCoverage, h_covI = R.foldIndexCoverage;
function u0(v, d, s, ep, ip, errs) { if (d >= h_maxd) h_deep(); d++;
const g0 = (typeof v === "object" && v !== null && !Array.isArray(v));
let ok = true;
if ((g0 && ("taxonomy" in v))) { if (!u1(v["taxonomy"], d, h_s0, ep + "/properties/taxonomy", ip + "/taxonomy", errs)) { ok = false; } }
if ((g0 && ("phylogeny" in v))) { if (!u9(v["phylogeny"], d, h_s0, ep + "/properties/phylogeny", ip + "/phylogeny", errs)) { ok = false; } }
if (g0) {  }
return ok; }
function u1(v, d, s, ep, ip, errs) { if (d >= h_maxd) h_deep(); d++;
let ok = true;
if (!u2(v, d, h_s0, ep + "/$ref", ip, errs)) { ok = false; }
return ok; }
function u2(v, d, s, ep, ip, errs) { if (d >= h_maxd) h_deep(); d++;
const g3 = (typeof v === "object" && v !== null && !Array.isArray(v));
let ok = true;
const ev = [];
const m0 = ev.length; if (!u3c(v, d, h_s0, ep + "/$ref", ip, errs, ev)) { ok = false; ev.length = m0; }
let k1 = true;
const n2 = new Set();
if ((g3 && ("rank" in v))) { n2.add("rank"); if (!u7(v["rank"], d, h_s0, ep + "/properties/rank", ip + "/rank", errs)) { ok = false; k1 = false; } }
if (g3) { if (k1) { ev.push([...n2]); } }
if ((g3 && (!(("rank" in v))))) { ok = false; errs.push({ evaluationPath: ep + "/required", schemaLocation: "https://codegen.example/taxonomyTree#/required", inputLocation: ip, error: ("missing required " + String(h_lnames(h_miss(v, ["rank"]), "property", "properties"))), keyword: "required", vocabulary: "https://json-schema.org/draft/2020-12/vocab/validation", params: { "missing": h_miss(v, ["rank"]) } }); }
let k4 = true;
const n5 = new Set();
if (g3) { const f6 = h_covN(ev);
const b2 = []; for (const b1 in v) { if (!(f6.has(b1))) { b2.push(b1); } } if (b2.length) { ok = false; k4 = false; errs.push({ evaluationPath: ep + "/unevaluatedProperties", schemaLocation: "https://codegen.example/taxonomyTree#/unevaluatedProperties", inputLocation: ip, error: ("unevaluated " + String(h_lnames(b2, "property", "properties")) + " not allowed"), keyword: "unevaluatedProperties", vocabulary: "https://json-schema.org/draft/2020-12/vocab/unevaluated", params: { "properties": b2 } }); }
if (k4) { ev.push([...n5]); } }
return ok; }
function u3(v, d, s, ep, ip, errs) { if (d >= h_maxd) h_deep(); d++;
const g0 = (typeof v === "object" && v !== null && !Array.isArray(v));
let ok = true;
if ((g0 && ("name" in v))) { if (!u4(v["name"], d, h_s0, ep + "/properties/name", ip + "/name", errs)) { ok = false; } }
if ((g0 && ("children" in v))) { if (!u5(v["children"], d, h_s0, ep + "/properties/children", ip + "/children", errs)) { ok = false; } }
if (g0) {  }
if (!(g0)) { ok = false; errs.push({ evaluationPath: ep + "/type", schemaLocation: "https://codegen.example/tree#/type", inputLocation: ip, error: ("expected object, got " + String(h_tprev(v))), keyword: "type", vocabulary: "https://json-schema.org/draft/2020-12/vocab/validation", params: { "expected": ["object"], "actual": h_atype(v), "value": v } }); }
return ok; }
function u3c(v, d, s, ep, ip, errs, ev) { if (d >= h_maxd) h_deep(); d++;
const g2 = (typeof v === "object" && v !== null && !Array.isArray(v));
let ok = true;
let k0 = true;
const n1 = new Set();
if ((g2 && ("name" in v))) { n1.add("name"); if (!u4(v["name"], d, h_s0, ep + "/properties/name", ip + "/name", errs)) { ok = false; k0 = false; } }
if ((g2 && ("children" in v))) { n1.add("children"); if (!u5(v["children"], d, h_s0, ep + "/properties/children", ip + "/children", errs)) { ok = false; k0 = false; } }
if (g2) { if (k0) { ev.push([...n1]); } }
if (!(g2)) { ok = false; errs.push({ evaluationPath: ep + "/type", schemaLocation: "https://codegen.example/tree#/type", inputLocation: ip, error: ("expected object, got " + String(h_tprev(v))), keyword: "type", vocabulary: "https://json-schema.org/draft/2020-12/vocab/validation", params: { "expected": ["object"], "actual": h_atype(v), "value": v } }); }
return ok; }
function u4(v, d, s, ep, ip, errs) { let ok = true;
if (!((typeof v === "string"))) { ok = false; errs.push({ evaluationPath: ep + "/type", schemaLocation: "https://codegen.example/tree#/properties/name/type", inputLocation: ip, error: ("expected string, got " + String(h_tprev(v))), keyword: "type", vocabulary: "https://json-schema.org/draft/2020-12/vocab/validation", params: { "expected": ["string"], "actual": h_atype(v), "value": v } }); }
return ok; }
function u5(v, d, s, ep, ip, errs) { if (d >= h_maxd) h_deep(); d++;
let ok = true;
if (Array.isArray(v)) { for (let b0 = 0; b0 < v.length; b0++) { if (!u6(v[b0], d, h_s0, ep + "/items", ip + "/" + h_esc(String(b0)), errs)) { ok = false; } } }

if (!(Array.isArray(v))) { ok = false; errs.push({ evaluationPath: ep + "/type", schemaLocation: "https://codegen.example/tree#/properties/children/type", inputLocation: ip, error: ("expected array, got " + String(h_tprev(v))), keyword: "type", vocabulary: "https://json-schema.org/draft/2020-12/vocab/validation", params: { "expected": ["array"], "actual": h_atype(v), "value": v } }); }
return ok; }
function u6(v, d, s, ep, ip, errs) { if (d >= h_maxd) h_deep(); d++;
let ok = true;
if (!u2(v, d, h_s0, ep + "/$dynamicRef", ip, errs)) { ok = false; }
return ok; }
function u7(v, d, s, ep, ip, errs) { let ok = true;
if (!((typeof v === "string"))) { ok = false; errs.push({ evaluationPath: ep + "/type", schemaLocation: "https://codegen.example/taxonomyTree#/properties/rank/type", inputLocation: ip, error: ("expected string, got " + String(h_tprev(v))), keyword: "type", vocabulary: "https://json-schema.org/draft/2020-12/vocab/validation", params: { "expected": ["string"], "actual": h_atype(v), "value": v } }); }
return ok; }
function u8(v, d, s, ep, ip, errs) { errs.push({ evaluationPath: ep, schemaLocation: "https://codegen.example/taxonomyTree#/unevaluatedProperties", inputLocation: ip, error: "schema is false", params: {} }); return false; }
function u9(v, d, s, ep, ip, errs) { if (d >= h_maxd) h_deep(); d++;
let ok = true;
if (!u10(v, d, h_s0, ep + "/$ref", ip, errs)) { ok = false; }
return ok; }
function u10(v, d, s, ep, ip, errs) { if (d >= h_maxd) h_deep(); d++;
const g3 = (typeof v === "object" && v !== null && !Array.isArray(v));
let ok = true;
const ev = [];
const m0 = ev.length; if (!u11c(v, d, h_s0, ep + "/$ref", ip, errs, ev)) { ok = false; ev.length = m0; }
let k1 = true;
const n2 = new Set();
if ((g3 && ("support" in v))) { n2.add("support"); if (!u15(v["support"], d, h_s0, ep + "/properties/support", ip + "/support", errs)) { ok = false; k1 = false; } }
if (g3) { if (k1) { ev.push([...n2]); } }
let k4 = true;
const n5 = new Set();
if (g3) { const f6 = h_covN(ev);
const b2 = []; for (const b1 in v) { if (!(f6.has(b1))) { b2.push(b1); } } if (b2.length) { ok = false; k4 = false; errs.push({ evaluationPath: ep + "/unevaluatedProperties", schemaLocation: "https://codegen.example/phylogenyTree#/unevaluatedProperties", inputLocation: ip, error: ("unevaluated " + String(h_lnames(b2, "property", "properties")) + " not allowed"), keyword: "unevaluatedProperties", vocabulary: "https://json-schema.org/draft/2020-12/vocab/unevaluated", params: { "properties": b2 } }); }
if (k4) { ev.push([...n5]); } }
return ok; }
function u11(v, d, s, ep, ip, errs) { if (d >= h_maxd) h_deep(); d++;
const g0 = (typeof v === "object" && v !== null && !Array.isArray(v));
let ok = true;
if ((g0 && ("name" in v))) { if (!u12(v["name"], d, h_s0, ep + "/properties/name", ip + "/name", errs)) { ok = false; } }
if ((g0 && ("children" in v))) { if (!u13(v["children"], d, h_s0, ep + "/properties/children", ip + "/children", errs)) { ok = false; } }
if (g0) {  }
if (!(g0)) { ok = false; errs.push({ evaluationPath: ep + "/type", schemaLocation: "https://codegen.example/tree#/type", inputLocation: ip, error: ("expected object, got " + String(h_tprev(v))), keyword: "type", vocabulary: "https://json-schema.org/draft/2020-12/vocab/validation", params: { "expected": ["object"], "actual": h_atype(v), "value": v } }); }
return ok; }
function u11c(v, d, s, ep, ip, errs, ev) { if (d >= h_maxd) h_deep(); d++;
const g2 = (typeof v === "object" && v !== null && !Array.isArray(v));
let ok = true;
let k0 = true;
const n1 = new Set();
if ((g2 && ("name" in v))) { n1.add("name"); if (!u12(v["name"], d, h_s0, ep + "/properties/name", ip + "/name", errs)) { ok = false; k0 = false; } }
if ((g2 && ("children" in v))) { n1.add("children"); if (!u13(v["children"], d, h_s0, ep + "/properties/children", ip + "/children", errs)) { ok = false; k0 = false; } }
if (g2) { if (k0) { ev.push([...n1]); } }
if (!(g2)) { ok = false; errs.push({ evaluationPath: ep + "/type", schemaLocation: "https://codegen.example/tree#/type", inputLocation: ip, error: ("expected object, got " + String(h_tprev(v))), keyword: "type", vocabulary: "https://json-schema.org/draft/2020-12/vocab/validation", params: { "expected": ["object"], "actual": h_atype(v), "value": v } }); }
return ok; }
function u12(v, d, s, ep, ip, errs) { let ok = true;
if (!((typeof v === "string"))) { ok = false; errs.push({ evaluationPath: ep + "/type", schemaLocation: "https://codegen.example/tree#/properties/name/type", inputLocation: ip, error: ("expected string, got " + String(h_tprev(v))), keyword: "type", vocabulary: "https://json-schema.org/draft/2020-12/vocab/validation", params: { "expected": ["string"], "actual": h_atype(v), "value": v } }); }
return ok; }
function u13(v, d, s, ep, ip, errs) { if (d >= h_maxd) h_deep(); d++;
let ok = true;
if (Array.isArray(v)) { for (let b0 = 0; b0 < v.length; b0++) { if (!u14(v[b0], d, h_s0, ep + "/items", ip + "/" + h_esc(String(b0)), errs)) { ok = false; } } }

if (!(Array.isArray(v))) { ok = false; errs.push({ evaluationPath: ep + "/type", schemaLocation: "https://codegen.example/tree#/properties/children/type", inputLocation: ip, error: ("expected array, got " + String(h_tprev(v))), keyword: "type", vocabulary: "https://json-schema.org/draft/2020-12/vocab/validation", params: { "expected": ["array"], "actual": h_atype(v), "value": v } }); }
return ok; }
function u14(v, d, s, ep, ip, errs) { if (d >= h_maxd) h_deep(); d++;
let ok = true;
if (!u10(v, d, h_s0, ep + "/$dynamicRef", ip, errs)) { ok = false; }
return ok; }
function u15(v, d, s, ep, ip, errs) { let ok = true;
if (!((typeof v === "number"))) { ok = false; errs.push({ evaluationPath: ep + "/type", schemaLocation: "https://codegen.example/phylogenyTree#/properties/support/type", inputLocation: ip, error: ("expected number, got " + String(h_tprev(v))), keyword: "type", vocabulary: "https://json-schema.org/draft/2020-12/vocab/validation", params: { "expected": ["number"], "actual": h_atype(v), "value": v } }); }
return ok; }
function u16(v, d, s, ep, ip, errs) { errs.push({ evaluationPath: ep, schemaLocation: "https://codegen.example/phylogenyTree#/unevaluatedProperties", inputLocation: ip, error: "schema is false", params: {} }); return false; }
return function evaluateList(v) { const errs = []; const ok = u0(v, 0, h_s0, "", "", errs); return { valid: ok, errors: errs }; };
