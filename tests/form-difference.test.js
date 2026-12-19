/* Regression test: Astrid's forms must materially differ per input.
   Bug (2026-12-19): form fields populated with the same answers regardless
   of input — generic fallback template + category defaults dominated.
   Run: node tests/form-difference.test.js   (exit 1 on failure) */
"use strict";
const fs = require("fs"), path = require("path");
const V = require("../assets/vibecodeai.js");
const L = require("../assets/llm-studio.js");
let failures = 0;
function check(name, cond, detail) {
  console.log((cond ? "PASS " : "FAIL ") + name + (detail ? " — " + detail : ""));
  if (!cond) failures++;
}
function identicalRatio(a, b) {
  const keys = Object.keys(a);
  const same = keys.filter(k => JSON.stringify(a[k]) === JSON.stringify(b[k]));
  return { ratio: same.length / keys.length, same };
}
function pairwise(label, forms) {
  let worst = 0, worstPair = "";
  for (let i = 0; i < forms.length; i++) for (let j = i + 1; j < forms.length; j++) {
    const r = identicalRatio(forms[i].fields, forms[j].fields);
    if (r.ratio > worst) { worst = r.ratio; worstPair = forms[i].label + " vs " + forms[j].label + " identical: " + r.same.join(","); }
  }
  check(label + ": every pair <40% identical fields", worst < 0.40,
    "worst pair " + Math.round(worst * 100) + "% (" + worstPair + ")");
}

/* ---- VibeCodeAI form ---- */
const vibeInputs = [
  "an app for tracking ferret feeding schedules with reminders",
  "a booking app for a dental clinic with patient appointments",
  "a crypto trading bot dashboard with price alerts",
  "a children story generator with illustrations",
  "a legal contract reviewer that flags risky clauses",
  "a fitness coach app with workout plans",
  "a recipe app that suggests meals from ingredients you have",
  "an app for plumbers to send invoices",
  "a marketplace for handmade candles",
  "a habit tracker for quitting smoking"
];
const vibeForms = vibeInputs.map(input => {
  const s = V.synthesize(V.parseDoc(input), input, {});
  check("vibe form complete: " + input.slice(0, 44), s.emptyFields.length === 0, s.name);
  check("vibe name is subject-built: " + s.name, s.name !== "Untitled Product");
  const fields = {};
  ["name","pitch","targetUser","problem","journey","features","screens","components",
   "entities","auth","integrations","design","constraints","nonGoals","acceptance","buildOrder"]
    .forEach(k => fields[k] = s[k]);
  return { label: s.name, fields, spec: s, input };
});
pairwise("VibeCodeAI", vibeForms);
const vibeNames = new Set(vibeForms.map(f => f.spec.name));
check("VibeCodeAI: all names distinct", vibeNames.size === vibeForms.length, [...vibeNames].join(", "));
/* subject nouns must actually appear in the form */
[["dental", /dental|patient|appointment/i], ["crypto", /crypto|signal|trading/i],
 ["story", /story|hero|age/i], ["contract", /contract|clause/i],
 ["recipe", /pantry|ingredient|meal/i], ["invoice", /invoice|client/i]
].forEach(([tag, re], i) => {
  const f = vibeForms[[1,2,3,4,6,7][i]];
  check("VibeCodeAI subject present (" + tag + ")",
    re.test(f.spec.pitch + " " + f.spec.features.map(x => x.name + x.behaviour).join(" ")));
});
/* overlap guard still holds on a short input + pack builds */
const pack = V.buildPack(V.parseDoc(vibeInputs[1]), { target: "lovable", rawText: vibeInputs[1] });
check("VibeCodeAI pack overlap guard", pack.overlap.after === 0, JSON.stringify(pack.overlap));
check("VibeCodeAI pack has no placeholder brackets", !/\[(describe|whatever|insert)/i.test(pack.prompts[0].body));

/* example TDD regression: parsed features/screens/entities preserved */
const example = ["# TrailPad — Guided Hike Booking","","## Overview",
"TrailPad lets small guiding companies take bookings for guided hikes without spreadsheets. Hikers browse upcoming hikes, book seats, and pay online. Guides manage capacity, waivers, and day-of check-in from their phone.","","## Features",
"- Browse upcoming hikes with difficulty, distance, and seats remaining","- Book seats for a hike and pay by card",
"- Digital waiver signing before checkout completes","- Guide dashboard: create hikes, set capacity, view bookings",
"- Day-of check-in list with QR code per booking","- Email confirmation and reminder the day before","","## Pages",
"- Home / hike listings","- Hike detail","- Checkout","- My bookings","- Guide dashboard","- Check-in","","## Data Model",
"- Hike: id, title, date, trailhead, difficulty, distance_km, capacity, price_cents, guide_id",
"- Booking: id, hike_id, hiker_name, email, seats, status, waiver_signed_at, qr_code",
"- Guide: id, name, email, bio, photo_url"].join("\n");
const exSpec = V.synthesize(V.parseDoc(example), example, { projectName: "TrailPad" });
check("Example TDD regression 6/6/3",
  exSpec.features.length === 6 && exSpec.screens.length === 6 && exSpec.entities.length === 3,
  exSpec.features.length + "/" + exSpec.screens.length + "/" + exSpec.entities.length);

/* ---- LLM Studio form ---- */
const llmInputs = [
  "a customer support model for a campsite booking app that answers refund questions",
  "a model that writes childrens bedtime stories in a gentle voice",
  "a legal contract review model that flags risky clauses and never gives legal advice",
  "a crypto trading signal model that explains market moves",
  "a fitness coaching model that builds workout plans",
  "a recipe model that invents meals from leftover ingredients",
  "a coding agent that writes and debugs Python"
];
const llmForms = llmInputs.map(input => {
  const form = L.buildForm({ description: input, systemPrompt: "" });
  const v = L.formValues(form);
  check("llm form complete: " + input.slice(0, 44), form.complete && form.fields.length === 31, v.name);
  check("llm problem is synthesised, not raw input: " + v.name, v.problem !== input);
  return { label: v.name, fields: v };
});
pairwise("LLM Studio", llmForms);
const llmNames = new Set(llmForms.map(f => f.label));
check("LLM Studio: all names distinct", llmNames.size === llmForms.length, [...llmNames].join(", "));
/* edit propagation still works */
const edited = L.buildForm({ description: llmInputs[0], systemPrompt: "" });
edited.values.name = "EditedName"; edited.values.loraR = 64;
const design = L.design({ description: llmInputs[0], systemPrompt: "", form: edited });
check("LLM edit propagation", design.input.name === "EditedName" && design.markdown.includes("EditedName"));

/* ---- provider purge: no hard-coded provider anywhere in site files ---- */
const banned = "gro" + "q";
const root = path.join(__dirname, "..");
let hits = [];
(function walk(dir) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach(e => {
    if (e.name === ".git" || e.name === "tests") return;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(html|js|md|xml|txt|json)$/.test(e.name) &&
             fs.readFileSync(p, "utf8").toLowerCase().includes(banned)) hits.push(p);
  });
})(root);
check("provider purge: zero mentions in site files", hits.length === 0, hits.join(", "));

/* teacher mode: no default endpoint/model/key assumed */
const DG = require("../assets/dataset-generator.js");
(async () => {
  for (const [label, opts] of [["no key", {}],
      ["no endpoint", { apiKey: "k", model: "m" }],
      ["no model", { apiKey: "k", endpoint: "https://example.com/v1/chat/completions" }]]) {
    let rejected = false;
    try { await DG.generateTeacher({ description: llmInputs[0] }, opts); }
    catch (e) { rejected = true; }
    check("teacher rejects " + label, rejected);
  }
  console.log(failures ? "\n" + failures + " FAILURE(S)" : "\nALL PASS");
  process.exit(failures ? 1 : 0);
})();
