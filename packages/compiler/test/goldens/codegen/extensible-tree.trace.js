"use strict";
const { isObject: h_obj, isInteger: h_int, jsonEqual: h_eq, canonicalKey: h_ck, codePointLength: h_cpl, escapeSegment: h_esc, isMultipleOf: h_mof, hasDuplicateItems: h_dup, firstDuplicatePair: h_fdp, frag: h_frag, fragList: h_fragl, tooDeep: h_deep } = R;
const h_maxd = R.maxDepth;
const h_s0 = [];
const h_hop = Object.prototype.hasOwnProperty;
const { traceState: h_tstate, traceNode: h_tnode, traceError: h_err, traceAnn: h_ann, cutErrors: h_cutE, cutAnns: h_cutA, fragTrace: h_fragt } = R;
const { missingNames: h_miss, labeledNames: h_lnames, typedPreview: h_tprev, apparentType: h_atype } = R.messageHelpers;
const h_covN = R.foldNameCoverage, h_covI = R.foldIndexCoverage;
function u0(v, d, s, ep, ip, st, tp) { if (d >= h_maxd) h_deep(); d++;
const tn = h_tnode(tp, ep, "https://codegen.example/extensible-tree#", ip);
const g2 = (typeof v === "object" && v !== null && !Array.isArray(v));
let ok = true;
let k0 = true;
if ((g2 && ("taxonomy" in v))) { const m1 = st.anns.length; if (!u1(v["taxonomy"], d, h_s0, ep + "/properties/taxonomy", ip + "/taxonomy", st, tn)) { ok = false; k0 = false; h_cutA(st, m1); } }
if ((g2 && ("phylogeny" in v))) { const m3 = st.anns.length; if (!u9(v["phylogeny"], d, h_s0, ep + "/properties/phylogeny", ip + "/phylogeny", st, tn)) { ok = false; k0 = false; h_cutA(st, m3); } }
if (g2) {  }
tn.keywords.push({ name: "properties", valid: k0 });
tn.valid = ok;
return ok; }
function u1(v, d, s, ep, ip, st, tp) { if (d >= h_maxd) h_deep(); d++;
const tn = h_tnode(tp, ep, "https://codegen.example/extensible-tree#/properties/taxonomy", ip);
let ok = true;
let k0 = true;
const m1 = st.anns.length; if (!u2(v, d, h_s0, ep + "/$ref", ip, st, tn)) { ok = false; k0 = false; h_cutA(st, m1); }
tn.keywords.push({ name: "$ref", valid: k0 });
tn.valid = ok;
return ok; }
function u2(v, d, s, ep, ip, st, tp) { if (d >= h_maxd) h_deep(); d++;
const tn = h_tnode(tp, ep, "https://codegen.example/taxonomyTree#", ip);
const g8 = (typeof v === "object" && v !== null && !Array.isArray(v));
let ok = true;
const ev = [];
let k0 = true, k1 = true, k2 = true, k3 = true;
const m4 = st.anns.length; const m5 = ev.length; if (!u3c(v, d, h_s0, ep + "/$ref", ip, st, tn, ev)) { ok = false; k0 = false; h_cutA(st, m4); ev.length = m5; }
tn.keywords.push({ name: "$ref", valid: k0 });
const n6 = new Set();
if ((g8 && ("rank" in v))) { n6.add("rank"); const m7 = st.anns.length; if (!u7(v["rank"], d, h_s0, ep + "/properties/rank", ip + "/rank", st, tn)) { ok = false; k1 = false; h_cutA(st, m7); } }
if (g8) { if (k1) { ev.push([...n6]); } }
tn.keywords.push({ name: "properties", valid: k1 });
if ((g8 && (!(("rank" in v))))) { ok = false; k2 = false; h_err(st, tn, { evaluationPath: ep + "/required", schemaLocation: "https://codegen.example/taxonomyTree#/required", inputLocation: ip, error: ("missing required " + String(h_lnames(h_miss(v, ["rank"]), "property", "properties"))), keyword: "required", vocabulary: "https://json-schema.org/draft/2020-12/vocab/validation", params: { "missing": h_miss(v, ["rank"]) } }); }
tn.keywords.push({ name: "required", valid: k2 });
const n9 = new Set();
if (g8) { const f10 = h_covN(ev);
const b2 = []; for (const b1 in v) { if (!(f10.has(b1))) { b2.push(b1); } } if (b2.length) { ok = false; k3 = false; h_err(st, tn, { evaluationPath: ep + "/unevaluatedProperties", schemaLocation: "https://codegen.example/taxonomyTree#/unevaluatedProperties", inputLocation: ip, error: ("unevaluated " + String(h_lnames(b2, "property", "properties")) + " not allowed"), keyword: "unevaluatedProperties", vocabulary: "https://json-schema.org/draft/2020-12/vocab/unevaluated", params: { "properties": b2 } }); }
if (k3) { ev.push([...n9]); } }
tn.keywords.push({ name: "unevaluatedProperties", valid: k3 });
tn.valid = ok;
return ok; }
function u3(v, d, s, ep, ip, st, tp) { if (d >= h_maxd) h_deep(); d++;
const tn = h_tnode(tp, ep, "https://codegen.example/tree#", ip);
const g3 = (typeof v === "object" && v !== null && !Array.isArray(v));
let ok = true;
let k0 = true, k1 = true;
if ((g3 && ("name" in v))) { const m2 = st.anns.length; if (!u4(v["name"], d, h_s0, ep + "/properties/name", ip + "/name", st, tn)) { ok = false; k0 = false; h_cutA(st, m2); } }
if ((g3 && ("children" in v))) { const m4 = st.anns.length; if (!u5(v["children"], d, h_s0, ep + "/properties/children", ip + "/children", st, tn)) { ok = false; k0 = false; h_cutA(st, m4); } }
if (g3) {  }
tn.keywords.push({ name: "properties", valid: k0 });
if (!(g3)) { ok = false; k1 = false; h_err(st, tn, { evaluationPath: ep + "/type", schemaLocation: "https://codegen.example/tree#/type", inputLocation: ip, error: ("expected object, got " + String(h_tprev(v))), keyword: "type", vocabulary: "https://json-schema.org/draft/2020-12/vocab/validation", params: { "expected": ["object"], "actual": h_atype(v), "value": v } }); }
tn.keywords.push({ name: "type", valid: k1 });
tn.valid = ok;
return ok; }
function u3c(v, d, s, ep, ip, st, tp, ev) { if (d >= h_maxd) h_deep(); d++;
const tn = h_tnode(tp, ep, "https://codegen.example/tree#", ip);
const g4 = (typeof v === "object" && v !== null && !Array.isArray(v));
let ok = true;
let k0 = true, k1 = true;
const n2 = new Set();
if ((g4 && ("name" in v))) { n2.add("name"); const m3 = st.anns.length; if (!u4(v["name"], d, h_s0, ep + "/properties/name", ip + "/name", st, tn)) { ok = false; k0 = false; h_cutA(st, m3); } }
if ((g4 && ("children" in v))) { n2.add("children"); const m5 = st.anns.length; if (!u5(v["children"], d, h_s0, ep + "/properties/children", ip + "/children", st, tn)) { ok = false; k0 = false; h_cutA(st, m5); } }
if (g4) { if (k0) { ev.push([...n2]); } }
tn.keywords.push({ name: "properties", valid: k0 });
if (!(g4)) { ok = false; k1 = false; h_err(st, tn, { evaluationPath: ep + "/type", schemaLocation: "https://codegen.example/tree#/type", inputLocation: ip, error: ("expected object, got " + String(h_tprev(v))), keyword: "type", vocabulary: "https://json-schema.org/draft/2020-12/vocab/validation", params: { "expected": ["object"], "actual": h_atype(v), "value": v } }); }
tn.keywords.push({ name: "type", valid: k1 });
tn.valid = ok;
return ok; }
function u4(v, d, s, ep, ip, st, tp) { const tn = h_tnode(tp, ep, "https://codegen.example/tree#/properties/name", ip);
let ok = true;
let k0 = true;
if (!((typeof v === "string"))) { ok = false; k0 = false; h_err(st, tn, { evaluationPath: ep + "/type", schemaLocation: "https://codegen.example/tree#/properties/name/type", inputLocation: ip, error: ("expected string, got " + String(h_tprev(v))), keyword: "type", vocabulary: "https://json-schema.org/draft/2020-12/vocab/validation", params: { "expected": ["string"], "actual": h_atype(v), "value": v } }); }
tn.keywords.push({ name: "type", valid: k0 });
tn.valid = ok;
return ok; }
function u5(v, d, s, ep, ip, st, tp) { if (d >= h_maxd) h_deep(); d++;
const tn = h_tnode(tp, ep, "https://codegen.example/tree#/properties/children", ip);
let ok = true;
let k0 = true, k1 = true;
if (Array.isArray(v)) { for (let b0 = 0; b0 < v.length; b0++) { const m2 = st.anns.length; if (!u6(v[b0], d, h_s0, ep + "/items", ip + "/" + h_esc(String(b0)), st, tn)) { ok = false; k0 = false; h_cutA(st, m2); } } }

tn.keywords.push({ name: "items", valid: k0 });
if (!(Array.isArray(v))) { ok = false; k1 = false; h_err(st, tn, { evaluationPath: ep + "/type", schemaLocation: "https://codegen.example/tree#/properties/children/type", inputLocation: ip, error: ("expected array, got " + String(h_tprev(v))), keyword: "type", vocabulary: "https://json-schema.org/draft/2020-12/vocab/validation", params: { "expected": ["array"], "actual": h_atype(v), "value": v } }); }
tn.keywords.push({ name: "type", valid: k1 });
tn.valid = ok;
return ok; }
function u6(v, d, s, ep, ip, st, tp) { if (d >= h_maxd) h_deep(); d++;
const tn = h_tnode(tp, ep, "https://codegen.example/tree#/properties/children/items", ip);
let ok = true;
let k0 = true;
const m1 = st.anns.length; if (!u2(v, d, h_s0, ep + "/$dynamicRef", ip, st, tn)) { ok = false; k0 = false; h_cutA(st, m1); }
tn.keywords.push({ name: "$dynamicRef", valid: k0 });
tn.valid = ok;
return ok; }
function u7(v, d, s, ep, ip, st, tp) { const tn = h_tnode(tp, ep, "https://codegen.example/taxonomyTree#/properties/rank", ip);
let ok = true;
let k0 = true;
if (!((typeof v === "string"))) { ok = false; k0 = false; h_err(st, tn, { evaluationPath: ep + "/type", schemaLocation: "https://codegen.example/taxonomyTree#/properties/rank/type", inputLocation: ip, error: ("expected string, got " + String(h_tprev(v))), keyword: "type", vocabulary: "https://json-schema.org/draft/2020-12/vocab/validation", params: { "expected": ["string"], "actual": h_atype(v), "value": v } }); }
tn.keywords.push({ name: "type", valid: k0 });
tn.valid = ok;
return ok; }
function u8(v, d, s, ep, ip, st, tp) { const tn = h_tnode(tp, ep, "https://codegen.example/taxonomyTree#/unevaluatedProperties", ip); tn.valid = false; h_err(st, tn, { evaluationPath: ep, schemaLocation: "https://codegen.example/taxonomyTree#/unevaluatedProperties", inputLocation: ip, error: "schema is false", params: {} }); return false; }
function u9(v, d, s, ep, ip, st, tp) { if (d >= h_maxd) h_deep(); d++;
const tn = h_tnode(tp, ep, "https://codegen.example/extensible-tree#/properties/phylogeny", ip);
let ok = true;
let k0 = true;
const m1 = st.anns.length; if (!u10(v, d, h_s0, ep + "/$ref", ip, st, tn)) { ok = false; k0 = false; h_cutA(st, m1); }
tn.keywords.push({ name: "$ref", valid: k0 });
tn.valid = ok;
return ok; }
function u10(v, d, s, ep, ip, st, tp) { if (d >= h_maxd) h_deep(); d++;
const tn = h_tnode(tp, ep, "https://codegen.example/phylogenyTree#", ip);
const g7 = (typeof v === "object" && v !== null && !Array.isArray(v));
let ok = true;
const ev = [];
let k0 = true, k1 = true, k2 = true;
const m3 = st.anns.length; const m4 = ev.length; if (!u11c(v, d, h_s0, ep + "/$ref", ip, st, tn, ev)) { ok = false; k0 = false; h_cutA(st, m3); ev.length = m4; }
tn.keywords.push({ name: "$ref", valid: k0 });
const n5 = new Set();
if ((g7 && ("support" in v))) { n5.add("support"); const m6 = st.anns.length; if (!u15(v["support"], d, h_s0, ep + "/properties/support", ip + "/support", st, tn)) { ok = false; k1 = false; h_cutA(st, m6); } }
if (g7) { if (k1) { ev.push([...n5]); } }
tn.keywords.push({ name: "properties", valid: k1 });
const n8 = new Set();
if (g7) { const f9 = h_covN(ev);
const b2 = []; for (const b1 in v) { if (!(f9.has(b1))) { b2.push(b1); } } if (b2.length) { ok = false; k2 = false; h_err(st, tn, { evaluationPath: ep + "/unevaluatedProperties", schemaLocation: "https://codegen.example/phylogenyTree#/unevaluatedProperties", inputLocation: ip, error: ("unevaluated " + String(h_lnames(b2, "property", "properties")) + " not allowed"), keyword: "unevaluatedProperties", vocabulary: "https://json-schema.org/draft/2020-12/vocab/unevaluated", params: { "properties": b2 } }); }
if (k2) { ev.push([...n8]); } }
tn.keywords.push({ name: "unevaluatedProperties", valid: k2 });
tn.valid = ok;
return ok; }
function u11(v, d, s, ep, ip, st, tp) { if (d >= h_maxd) h_deep(); d++;
const tn = h_tnode(tp, ep, "https://codegen.example/tree#", ip);
const g3 = (typeof v === "object" && v !== null && !Array.isArray(v));
let ok = true;
let k0 = true, k1 = true;
if ((g3 && ("name" in v))) { const m2 = st.anns.length; if (!u12(v["name"], d, h_s0, ep + "/properties/name", ip + "/name", st, tn)) { ok = false; k0 = false; h_cutA(st, m2); } }
if ((g3 && ("children" in v))) { const m4 = st.anns.length; if (!u13(v["children"], d, h_s0, ep + "/properties/children", ip + "/children", st, tn)) { ok = false; k0 = false; h_cutA(st, m4); } }
if (g3) {  }
tn.keywords.push({ name: "properties", valid: k0 });
if (!(g3)) { ok = false; k1 = false; h_err(st, tn, { evaluationPath: ep + "/type", schemaLocation: "https://codegen.example/tree#/type", inputLocation: ip, error: ("expected object, got " + String(h_tprev(v))), keyword: "type", vocabulary: "https://json-schema.org/draft/2020-12/vocab/validation", params: { "expected": ["object"], "actual": h_atype(v), "value": v } }); }
tn.keywords.push({ name: "type", valid: k1 });
tn.valid = ok;
return ok; }
function u11c(v, d, s, ep, ip, st, tp, ev) { if (d >= h_maxd) h_deep(); d++;
const tn = h_tnode(tp, ep, "https://codegen.example/tree#", ip);
const g4 = (typeof v === "object" && v !== null && !Array.isArray(v));
let ok = true;
let k0 = true, k1 = true;
const n2 = new Set();
if ((g4 && ("name" in v))) { n2.add("name"); const m3 = st.anns.length; if (!u12(v["name"], d, h_s0, ep + "/properties/name", ip + "/name", st, tn)) { ok = false; k0 = false; h_cutA(st, m3); } }
if ((g4 && ("children" in v))) { n2.add("children"); const m5 = st.anns.length; if (!u13(v["children"], d, h_s0, ep + "/properties/children", ip + "/children", st, tn)) { ok = false; k0 = false; h_cutA(st, m5); } }
if (g4) { if (k0) { ev.push([...n2]); } }
tn.keywords.push({ name: "properties", valid: k0 });
if (!(g4)) { ok = false; k1 = false; h_err(st, tn, { evaluationPath: ep + "/type", schemaLocation: "https://codegen.example/tree#/type", inputLocation: ip, error: ("expected object, got " + String(h_tprev(v))), keyword: "type", vocabulary: "https://json-schema.org/draft/2020-12/vocab/validation", params: { "expected": ["object"], "actual": h_atype(v), "value": v } }); }
tn.keywords.push({ name: "type", valid: k1 });
tn.valid = ok;
return ok; }
function u12(v, d, s, ep, ip, st, tp) { const tn = h_tnode(tp, ep, "https://codegen.example/tree#/properties/name", ip);
let ok = true;
let k0 = true;
if (!((typeof v === "string"))) { ok = false; k0 = false; h_err(st, tn, { evaluationPath: ep + "/type", schemaLocation: "https://codegen.example/tree#/properties/name/type", inputLocation: ip, error: ("expected string, got " + String(h_tprev(v))), keyword: "type", vocabulary: "https://json-schema.org/draft/2020-12/vocab/validation", params: { "expected": ["string"], "actual": h_atype(v), "value": v } }); }
tn.keywords.push({ name: "type", valid: k0 });
tn.valid = ok;
return ok; }
function u13(v, d, s, ep, ip, st, tp) { if (d >= h_maxd) h_deep(); d++;
const tn = h_tnode(tp, ep, "https://codegen.example/tree#/properties/children", ip);
let ok = true;
let k0 = true, k1 = true;
if (Array.isArray(v)) { for (let b0 = 0; b0 < v.length; b0++) { const m2 = st.anns.length; if (!u14(v[b0], d, h_s0, ep + "/items", ip + "/" + h_esc(String(b0)), st, tn)) { ok = false; k0 = false; h_cutA(st, m2); } } }

tn.keywords.push({ name: "items", valid: k0 });
if (!(Array.isArray(v))) { ok = false; k1 = false; h_err(st, tn, { evaluationPath: ep + "/type", schemaLocation: "https://codegen.example/tree#/properties/children/type", inputLocation: ip, error: ("expected array, got " + String(h_tprev(v))), keyword: "type", vocabulary: "https://json-schema.org/draft/2020-12/vocab/validation", params: { "expected": ["array"], "actual": h_atype(v), "value": v } }); }
tn.keywords.push({ name: "type", valid: k1 });
tn.valid = ok;
return ok; }
function u14(v, d, s, ep, ip, st, tp) { if (d >= h_maxd) h_deep(); d++;
const tn = h_tnode(tp, ep, "https://codegen.example/tree#/properties/children/items", ip);
let ok = true;
let k0 = true;
const m1 = st.anns.length; if (!u10(v, d, h_s0, ep + "/$dynamicRef", ip, st, tn)) { ok = false; k0 = false; h_cutA(st, m1); }
tn.keywords.push({ name: "$dynamicRef", valid: k0 });
tn.valid = ok;
return ok; }
function u15(v, d, s, ep, ip, st, tp) { const tn = h_tnode(tp, ep, "https://codegen.example/phylogenyTree#/properties/support", ip);
let ok = true;
let k0 = true;
if (!((typeof v === "number"))) { ok = false; k0 = false; h_err(st, tn, { evaluationPath: ep + "/type", schemaLocation: "https://codegen.example/phylogenyTree#/properties/support/type", inputLocation: ip, error: ("expected number, got " + String(h_tprev(v))), keyword: "type", vocabulary: "https://json-schema.org/draft/2020-12/vocab/validation", params: { "expected": ["number"], "actual": h_atype(v), "value": v } }); }
tn.keywords.push({ name: "type", valid: k0 });
tn.valid = ok;
return ok; }
function u16(v, d, s, ep, ip, st, tp) { const tn = h_tnode(tp, ep, "https://codegen.example/phylogenyTree#/unevaluatedProperties", ip); tn.valid = false; h_err(st, tn, { evaluationPath: ep, schemaLocation: "https://codegen.example/phylogenyTree#/unevaluatedProperties", inputLocation: ip, error: "schema is false", params: {} }); return false; }
return function evaluateTrace(v) { const st = h_tstate(); const ok = u0(v, 0, h_s0, "", "", st, st.hold); st.valid = ok; return st; };
