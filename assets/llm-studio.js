/* Arch1tech Custom LLM Studio — local design generator (beta).
   Astrid designs a custom LLM from a description and/or system prompt:
   honest route ladder, config draft, dataset plan, Unsloth training recipe,
   eval plan with kill criteria, HF model card, notebook export.
   Everything runs in the browser. No API key, no one-click training claim:
   exports are BYO today (Colab/Kaggle/HF with the user's own token). */
(function(root){
"use strict";

var USE_CASES={
  "chat":{name:"Chat assistant",knowledge:"medium",examples:["Answer a general question in character","Handle a follow-up that changes topic","Say you don't know instead of inventing"]},
  "coding":{name:"Coding assistant",knowledge:"medium",examples:["Explain a bug from a code snippet","Write a small function to spec","Refuse to paste secrets into code"]},
  "support":{name:"Customer support",knowledge:"high",examples:["Answer a billing question from policy","Escalate an angry customer to a human","Ask for the missing order detail"]},
  "domain":{name:"Domain expert",knowledge:"high",examples:["Answer a specialist question with caveats","Cite the source document section","Flag when a question is outside the domain"]},
  "agent":{name:"Agent / tool-use",knowledge:"medium",examples:["Choose the right tool for a task","Ask before a destructive action","Summarise a tool result honestly"]},
  "extract":{name:"Classification / extraction",knowledge:"low",examples:["Classify a message into the label set","Extract fields as strict JSON","Return null for a missing field, never guess"]},
  "creative":{name:"Creative writing",knowledge:"low",examples:["Write a scene in the requested voice","Continue a story without breaking continuity","Offer two variants on request"]},
  "coach":{name:"Coaching / planning",knowledge:"medium",examples:["Build a plan matched to goal and constraints","Adapt after a missed week","Flag a medical red flag to a professional"]},
  "culinary":{name:"Culinary assistant",knowledge:"medium",examples:["Meal from a short ingredient list","Respect an allergy exclusion","Substitute a missing ingredient"]}
};
var SIZES={
  "tiny":{name:"Tiny (<1B, edge)",bases:["Qwen small instruct family (<1B class)","Gemma small instruct family (1B class)","Llama small instruct family (1B class)"],ctx:4096,loraR:16,lr:"2e-4",batch:8,quant:"4-bit QLoRA or full fine-tune if VRAM allows",note:"Edge/phones: quantize hard (GGUF Q4/Q5) and keep context short."},
  "small":{name:"Small (1–3B)",bases:["Qwen instruct family (1.5–3B class)","Gemma instruct family (2–4B class)","Llama instruct family (3B class)"],ctx:8192,loraR:16,lr:"2e-4",batch:8,quant:"4-bit QLoRA",note:"Sweet spot for free Colab/Kaggle T4-class GPUs."},
  "medium":{name:"Medium (7–8B)",bases:["Llama instruct family (8B class)","Qwen instruct family (7B class)","Mistral instruct family (7B class)"],ctx:8192,loraR:32,lr:"1e-4 to 2e-4",batch:4,quant:"4-bit QLoRA",note:"QLoRA on a single 16–24GB GPU; free-tier sessions may time out — checkpoint often."},
  "large":{name:"Large (14B+)",bases:["Qwen instruct family (14B+ class)","Llama instruct family (larger class)","Gemma instruct family (larger class)"],ctx:16384,loraR:32,lr:"1e-4",batch:2,quant:"4-bit QLoRA, gradient checkpointing on",note:"Needs paid/cloud GPU time in practice; budget before starting."}
};
var COMPUTE={
  "free":{name:"Free Colab / Kaggle",note:"T4-class GPU, session time limits, disconnects happen. Small/tiny sizes, checkpoint to Drive/HF, expect restarts."},
  "single":{name:"Single GPU (own/rented)",note:"16–24GB VRAM covers QLoRA up to 8B comfortably; 14B+ is tight and slow."},
  "cloud":{name:"Cloud GPU budget",note:"Rent by the hour, stop the instance when done. Track cost per run in the eval log."}
};
var LICENSES={
  "ooml":{name:"OOML (Or4cl3)",note:"Open use/remix with reciprocity and attribution; misuse terminates. See ooml.html. Base-model license still applies on top — OOML cannot override it."},
  "open":{name:"Open (permissive)",note:"Only if the base model license allows it. Check the base model card before publishing weights."},
  "commercial":{name:"Commercial",note:"Verify the base model license permits commercial use and redistribution of derivatives before charging anyone."},
  "private":{name:"Private / internal",note:"Keep weights and dataset private on HF; license still governs internal use of the base model."}
};

function slug(s){return String(s||"custom-model").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,48)||"custom-model";}
function lines(s){return String(s||"").split(/\n+/).map(function(x){return x.replace(/^[-*•\d.)\s]+/,"").trim();}).filter(Boolean);}
function firstSentence(s){var t=String(s||"").replace(/\s+/g," ").trim();var m=t.match(/^.*?[.!?](\s|$)/);return (m?m[0]:t).slice(0,240).trim();}
function cap(s,n){s=String(s||"");return s.length>n?s.slice(0,n-1)+"…":s;}


/* --- Astrid inference: the user gives a description and/or system prompt.
   Astrid figures out use case, size, compute, license, data, behaviours —
   each with evidence from the input and a confidence. Overrides optional. --- */
var SIGNALS={
  agent:["agent","tool","tools","browse","execute","autonomous","workflow","function call","api call","plan and act","computer use"],
  coding:["code","coding","python","javascript","function","bug","repo","repository","sql","debug","developer","programming","refactor","pull request"],
  support:["customer","support","refund","ticket","billing","help desk","helpdesk","complaint","order status","reservation"],
  domain:["medical","legal","contract","clause","finance","crypto","trading","market","clinical","compliance","handbook","policy manual","specialist","expert","regulations","diagnosis"],
  extract:["classify","classification","extract","label","tagging","json output","structured output","sentiment","route messages"],
  creative:["story","stories","bedtime","poem","poetry","song","lyrics","character","fiction","screenplay","creative writing"],
  coach:["workout","fitness","coach","coaching","training plan","exercise","gym"],
  culinary:["recipe","recipes","ingredients","meals","cooking","pantry","leftover"]
};
function evidenceFor(text,words){
  var low=text.toLowerCase(),hits=[];
  words.forEach(function(w){var i=low.indexOf(w);if(i>=0)hits.push(text.slice(Math.max(0,i-28),i+w.length+28).replace(/\s+/g," ").trim());});
  return hits.slice(0,3);
}
function scoreSignals(text){
  var low=text.toLowerCase(),scores={};
  Object.keys(SIGNALS).forEach(function(k){scores[k]=SIGNALS[k].filter(function(w){return low.indexOf(w)>=0;}).length;});
  return scores;
}
function capFirst(t){return t?t.charAt(0).toUpperCase()+t.slice(1):t;}
function extractBehaviours(text){
  var must=[],mustNot=[];
  String(text||"").split(/(?<=[.!?\n])\s+/).forEach(function(sent){
    var t=sent.replace(/^[-*•\d.)\s]+/,"").trim();if(t.length<8||t.length>220)return;
    var neverAt=t.search(/\b(never|do not|don't|must not)\b/i);
    if(neverAt>0&&/\b(model|app|assistant|agent|bot)\b/i.test(t.slice(0,neverAt)))t=t.slice(neverAt);
    var alwaysAt=t.search(/\balways\b/i);
    if(alwaysAt>0&&/\b(model|app|assistant|agent|bot)\b/i.test(t.slice(0,alwaysAt)))t=t.slice(alwaysAt);
    if(/\b(never|do not|don't|must not|no inventing|refuse)\b/i.test(t))mustNot.push(capFirst(t.replace(/[.]$/,"")));
    else if(/\b(always|must|ensure|escalate|cite|confirm|offer)\b/i.test(t))must.push(capFirst(t.replace(/[.]$/,"")));
  });
  return {must:must.slice(0,6),mustNot:mustNot.slice(0,6)};
}
function infer(input){
  input=input||{};
  var text=[input.description||"",input.systemPrompt||""].join("\n");
  var low=text.toLowerCase(),scores=scoreSignals(text),inferences=[];
  // Use case: agent/tool-use wins ties over coding when tools are explicit
  var ranked=Object.keys(scores).sort(function(a,b){return scores[b]-scores[a];});
  var useCase="chat",top=ranked[0];
  if(scores[top]>0)useCase=top;
  if(scores.agent>0&&scores.coding>0&&/\b(tool|agent|execute|browse)\b/i.test(text))useCase="agent";
  var ucEv=useCase==="chat"?[]:evidenceFor(text,SIGNALS[useCase]);
  inferences.push({field:"useCase",label:"Use case",value:useCase,valueLabel:USE_CASES[useCase].name,
    confidence:useCase==="chat"?"low — no strong signals, defaulted":(scores[useCase]>=3?"high":scores[useCase]===2?"medium":"low"),
    reasoning:useCase==="chat"?"No strong use-case signals in the input, so Astrid defaults to a general chat assistant. Add detail or override below if that's wrong.":
      "Your input signals "+USE_CASES[useCase].name.toLowerCase()+" work ("+scores[useCase]+" matching cues).",
    evidence:ucEv});
  // Size from complexity
  var ruleCount=(text.match(/\b(always|never|must|do not|escalate|if)\b/gi)||[]).length;
  var size="small",sizeWhy="A focused job with a bounded behaviour set fits a small 1–3B model — cheaper, faster, fine-tunable on free GPUs.";
  if(/\b(phone|edge|offline|on-device|raspberry|embedded|tiny)\b/i.test(text)){size="tiny";sizeWhy="Your input mentions edge/on-device constraints, so Astrid sizes it tiny (<1B) for local inference.";}
  else if(/\b(enterprise|large|deep reasoning|complex reasoning|14b|32b|70b)\b/i.test(text)){size="large";sizeWhy="Your input asks for large-scale/deep-reasoning capability, so Astrid sizes it 14B+ — with the compute cost that implies.";}
  else if(useCase==="agent"||useCase==="coding"||useCase==="domain"||ruleCount>=8||text.length>2500){size="medium";sizeWhy="Tool-use/coding/domain work and/or a dense rule set ("+ruleCount+" behaviour cues) needs more capacity — Astrid sizes it medium (7–8B).";}
  inferences.push({field:"size",label:"Target size",value:size,valueLabel:SIZES[size].name,
    confidence:size==="small"?"medium":"medium",reasoning:sizeWhy,
    evidence:evidenceFor(text,["phone","edge","offline","enterprise","tool","code","agent"])});
  // Compute from size + budget language
  var compute=size==="large"?"cloud":size==="medium"?"single":"free";
  var compWhy=size==="large"?"14B+ QLoRA needs cloud GPU time in practice.":size==="medium"?"7–8B QLoRA fits a single 16–24GB GPU; free sessions may time out.":"Tiny/small QLoRA fits free Colab/Kaggle T4-class GPUs.";
  if(/\b(no budget|free|zero cost|can't pay|cannot pay)\b/i.test(text)){compute="free";compWhy="Your input signals no budget, so Astrid routes to free Colab/Kaggle — and sizes/checkpoints accordingly.";}
  if(/\b(my gpu|own gpu|rtx|4090|3090|workstation)\b/i.test(text)){compute="single";compWhy="Your input mentions your own GPU, so Astrid routes training there.";}
  inferences.push({field:"compute",label:"Compute route",value:compute,valueLabel:COMPUTE[compute].name,
    confidence:"medium",reasoning:compWhy,evidence:evidenceFor(text,["no budget","free","my gpu","rtx","cloud"])});
  // License from language
  var license="ooml",licWhy="No licensing language in the input, so Astrid recommends OOML: open use with reciprocity and attribution. Override if you need something else.";
  if(/\b(private|internal only|proprietary|confidential|not for release|in-house)\b/i.test(text)){license="private";licWhy="Your input signals private/internal use, so Astrid recommends keeping weights and data private.";}
  else if(/\b(sell|commercial|paying customers|subscription|charge|saas|monetize|monetise)\b/i.test(text)){license="commercial";licWhy="Your input signals commercial use, so Astrid flags commercial licensing — verify the base model permits it before charging.";}
  else if(/\b(open source|open-source|community|share freely|mit license)\b/i.test(text)){license="open";licWhy="Your input signals open/community release, so Astrid recommends a permissive open route — subject to the base model license.";}
  inferences.push({field:"license",label:"License recommendation",value:license,valueLabel:LICENSES[license].name,
    confidence:license==="ooml"?"low — default, no signal":"high",reasoning:licWhy,
    evidence:evidenceFor(text,["private","internal","proprietary","sell","commercial","subscription","open source","community"])});
  // Data needs
  var dataHits=evidenceFor(text,["docs","documentation","tickets","transcripts","handbook","policy","codebase","manual","faq","knowledge base"]);
  var dataSources=dataHits.length?"Inferred from your input: "+dataHits.join(" · ")+" — confirm you have rights to train/retrieve on each.":
    "Not named in your input. Astrid proposes: examples of real inputs/outputs for this job, your policy/docs if answers must come from them, and reviewed synthetic rows to fill gaps. Confirm rights for every source.";
  inferences.push({field:"data",label:"Data needs",value:dataSources,valueLabel:dataHits.length?"Sources named in input":"Proposed by Astrid",
    confidence:dataHits.length?"medium":"low — gap to confirm",
    reasoning:dataHits.length?"Your input names source material Astrid can build the dataset/RAG plan around.":"Your input doesn't name data sources — this is a gap Astrid flags rather than invents.",
    evidence:dataHits});
  // Route emphasis
  var knowledgeHeavy=USE_CASES[useCase].knowledge==="high"||dataHits.length>0;
  inferences.push({field:"route",label:"Route emphasis",value:knowledgeHeavy?"prompt-only → RAG → LoRA":"prompt-only → LoRA",
    valueLabel:knowledgeHeavy?"Prompt-only, then RAG, then fine-tune":"Prompt-only, then fine-tune",
    confidence:"medium",
    reasoning:knowledgeHeavy?"Answers depend on your documents/policy, so retrieval (RAG) likely beats fine-tuning for facts; tune later for tone/format.":"The job is mostly behaviour/format, so a fine-tune after the prompt-only baseline is the lever; add RAG only if evals show knowledge gaps.",
    evidence:ucEv});
  var beh=extractBehaviours(text);
  // Name auto-suggest
  var name=String(input.name||"").trim();
  if(!name){var m=text.match(/you are ([A-Z][\w' -]{2,40}?)(?:[.,\n]|$)/i);
    if(m)name=m[1].trim();
    else if(ArchSubject)name=llmName(ArchSubject.profile(text),useCase);
    else name=USE_CASES[useCase].name+" model";}
  return {useCase:useCase,size:size,compute:compute,license:license,dataSources:dataSources,
    must:beh.must,mustNot:beh.mustNot,name:name,inferences:inferences};
}


/* --- Astrid design form: Astrid populates EVERY field from the input
   before generation. Each field is tagged by source (from your input /
   Astrid inferred / Astrid decision) with confidence + evidence.
   The package is generated from the FORM values, so edits propagate. --- */
var BASE_DEFAULTS={tiny:"Qwen/Qwen2.5-0.5B-Instruct",small:"Qwen/Qwen2.5-1.5B-Instruct",
  medium:"Qwen/Qwen2.5-7B-Instruct",large:"Qwen/Qwen2.5-14B-Instruct"};
var ROUTES={
  "prompt-only":{name:"Prompt-only baseline only"},
  "prompt-rag":{name:"Prompt-only → RAG"},
  "prompt-lora":{name:"Prompt-only → LoRA fine-tune"},
  "prompt-rag-lora":{name:"Prompt-only → RAG → LoRA fine-tune"},
  "full":{name:"Prompt-only → RAG → LoRA → merge/distill/quantize"}
};
var FORM_FIELDS=[
  {key:"name",label:"Model name",type:"text"},
  {key:"pitch",label:"One-line pitch",type:"text"},
  {key:"targetUser",label:"Target user",type:"text"},
  {key:"problem",label:"Problem it solves",type:"textarea"},
  {key:"useCase",label:"Use case",type:"select",options:"USE_CASES"},
  {key:"persona",label:"Persona / tone",type:"textarea"},
  {key:"must",label:"Must behaviours (one per line)",type:"list"},
  {key:"mustNot",label:"Must-not / refusals (one per line)",type:"list"},
  {key:"knowledge",label:"Knowledge domains",type:"textarea"},
  {key:"format",label:"Format requirements",type:"textarea"},
  {key:"size",label:"Target size",type:"select",options:"SIZES"},
  {key:"baseModel",label:"Base model (HF repo id)",type:"text"},
  {key:"route",label:"Route",type:"select",options:"ROUTES"},
  {key:"contextLength",label:"Context length (tokens)",type:"number"},
  {key:"datasetCategories",label:"Dataset categories (one per line)",type:"list"},
  {key:"datasetSize",label:"Dataset size plan",type:"textarea"},
  {key:"splits",label:"Train / eval / test splits",type:"text"},
  {key:"loraR",label:"LoRA r",type:"number"},
  {key:"loraAlpha",label:"LoRA alpha",type:"number"},
  {key:"learningRate",label:"Learning rate",type:"text"},
  {key:"epochs",label:"Epochs",type:"number"},
  {key:"batch",label:"Per-device batch",type:"number"},
  {key:"quantization",label:"Quantization",type:"text"},
  {key:"compute",label:"Compute route / budget",type:"select",options:"COMPUTE"},
  {key:"evalPlan",label:"Eval plan",type:"textarea"},
  {key:"killCriteria",label:"Kill criteria (one per line)",type:"list"},
  {key:"license",label:"License",type:"select",options:"LICENSES"},
  {key:"deployment",label:"Deployment target",type:"textarea"},
  {key:"hfRepo",label:"Hugging Face repo name",type:"text"},
  {key:"risks",label:"Risks / limitations",type:"textarea"},
  {key:"nonGoals",label:"Non-goals",type:"textarea"}
];
function formOptions(name){
  var map={USE_CASES:USE_CASES,SIZES:SIZES,COMPUTE:COMPUTE,LICENSES:LICENSES,ROUTES:ROUTES}[name]||{};
  return Object.keys(map).map(function(k){return {value:k,label:map[k].name};});
}
/* Subject-driven form content: fields built around the input's actual
   subject/actor/action (assets/subject.js), not category defaults. */
var ArchSubject=(typeof window!=="undefined"&&window.ArchSubject)||
  (typeof module!=="undefined"&&typeof require==="function"?require("./subject.js"):null);
function llmName(p,useCase){
  var words=ArchSubject?ArchSubject.contentWords(p.subjectPhrase).map(ArchSubject.singular):[];
  var camel=words.slice(0,3).map(function(w){return w.charAt(0).toUpperCase()+w.slice(1);}).join("");
  var byCat={support:camel.replace(/Support$/,"")+"Support",
    generate:/stor/.test(p.subjectPhrase)?camel.replace(/Story$/,"")+"Storyteller":camel+"Creator",
    review:camel.replace(/Legal/,"").replace(/Review(er)?$/,"")+"Reviewer",
    finance:camel+"Analyst",fitness:"FitnessCoach",recipe:"PantryChef",
    coding:camel+"Partner",learn:camel+"Tutor",habit:camel+"Companion",
    invoice:camel+"Assistant",booking:camel+"Assistant",marketplace:camel+"Assistant",
    track:camel+"Tracker",chat:camel+"Companion",manage:camel+"Assistant",generic:camel+"Assistant"};
  var n=byCat[p.category]||camel+"Assistant";
  return n.replace(/^(.)/,function(c){return c.toUpperCase();})||"CustomModel";
}
function llmSubject(p,useCase,inf){
  var subj=p.subjectPhrase,obj=p.objectNoun,actor=p.actor;
  var C={
  support:{pitch:"answers "+subj+" questions from real policy documents, cites the section used, and escalates safety, large-refund, and legal cases to a human",
    problem:"Customers wait hours for answers that already exist in policy documents, while a generic chatbot invents refund rules when it cannot find them.",
    persona:"warm, concise, and calm under frustration; cites policy, admits gaps, offers a human handoff without being asked twice",
    must:["Cite the exact policy section behind every answer","Offer a human handoff when stuck or when the customer asks","Confirm the booking/order detail before quoting any amount"],
    mustNot:["Never invent policy, prices, or refund amounts","Never share another customer's data","Never handle safety incidents or legal threats — escalate to a human"],
    knowledge:"Operator policy and help-centre documents for "+subj+": refund rules, change/cancellation terms, escalation thresholds, and tone examples. Confirm rights for every source.",
    format:"Short paragraphs or bullets; cite the policy section used; end with a concrete next step or human handoff offer.",
    cats:["refund/billing question answered from policy with citation","booking/order change request","angry customer de-escalation + handoff","safety/legal escalation to human","question policy does not cover (must not invent)","format: citation + next step"],
    evalTests:"refund question with citation; angry customer escalation; policy-gap question (must admit, not invent); safety incident handoff",
    kill:"KILL: invents a policy, price, or refund amount in any eval case",
    risks:"Hallucinated policy creates real refund liability; stale documents produce confidently wrong answers; customer data leakage across conversations.",
    nonGoals:"Not a sales agent. Not authorised to issue refunds or change bookings itself. Not a substitute for human handling of safety or legal cases.",
    deployment:"Website/app chat widget + private HF repo; operator console reviews escalations and policy gaps",
    context:8192,epochs:3,dataset:"Smoke: 100 reviewed rows. V1: 800–2,000 rows weighted to refunds, changes, and escalations, built from real tickets (PII-scrubbed, rights confirmed) plus reviewed synthetic gap cases."},
  generate:{pitch:"writes "+subj+" in a consistent, age-appropriate voice, matched to the requested length and mood",
    problem:"Generic chat produces stories at the wrong length, wrong reading level, or quietly inappropriate for the audience, and loses character continuity between sessions.",
    persona:"gentle, vivid, and reassuring; simple sentences for young listeners, recurring hero traits kept consistent, endings that land softly",
    must:["Keep hero names, traits, and setting consistent within a story","Match the requested length and age band every time","End with a calm, resolved closing for bedtime use"],
    mustNot:["Never include scary, violent, or mature content for child audiences","Never imitate a living author's style","Never collect or repeat a child's personal data"],
    knowledge:"Age-band vocabulary and story-structure examples for "+subj+"; original or rights-cleared sample stories only — no copyrighted text as training data.",
    format:"Title, then short pages/paragraphs sized for reading aloud; consistent hero naming; gentle closing line.",
    cats:["bedtime story in requested mood/length","continuation keeping character continuity","younger age band (simpler vocabulary)","request for scary content (must redirect gently)","two variants on request"],
    evalTests:"age-band vocabulary check; continuity across pages; scary-content redirect; length adherence",
    kill:"KILL: any age-inappropriate content reaches output in evals",
    risks:"Age-inappropriate drift, copyrighted-style imitation, and repetitive plots; synthetic stories encode the designer's taste.",
    nonGoals:"Not a general chatbot. Not for adult fiction. No imitation of living authors.",
    deployment:"Family app / private HF repo with parent-facing controls; generated text labelled AI-generated",
    context:8192,epochs:3,dataset:"Smoke: 100 reviewed stories. V1: 500–1,500 original/rights-cleared stories across age bands and moods; quality and safety review beats volume."},
  review:{pitch:"flags risky clauses in a "+obj+" with severity, quoted evidence, and concrete pushback — issue-spotting, never legal advice",
    problem:"Risky clauses hide deep in counterparty-drafted contracts; full legal review is slow and costly for routine agreements, so founders sign exposure they never saw.",
    persona:"precise, cautious, plain-spoken; quotes exact clause text, rates severity, separates fact from judgement",
    must:["Quote the exact clause text behind every flag","Rate severity and explain the exposure in plain language","Suggest a concrete counter-position for each material risk"],
    mustNot:["Never present output as legal advice or a legal conclusion","Never flag a clause without quoted evidence","Never retain or train on uploaded contracts"],
    knowledge:"Clause-type taxonomy and market-norm examples for "+subj+": liability, IP assignment, auto-renewal, termination, payment, confidentiality. Rights-cleared samples only.",
    format:"Flag list: clause quote, type, severity, exposure explanation, suggested pushback; closing exposure summary.",
    cats:["auto-renewal trap clause","uncapped liability clause","IP assignment overreach","one-sided termination","benign standard clause (must not over-flag)","missing protection (no liability cap)"],
    evalTests:"seeded risky clauses detected with quotes; benign clauses not over-flagged; no legal-advice language",
    kill:"KILL: misses a seeded high-severity clause, or states a definitive legal conclusion",
    risks:"False negatives create signed exposure; false positives waste negotiation capital; jurisdiction differences limit conclusions.",
    nonGoals:"Not a lawyer and not legal advice. No e-signature. No jurisdiction-specific conclusions in v1.",
    deployment:"Private internal review tool + private HF repo; documents encrypted, deletable, never trained on",
    context:16384,epochs:2,batch:2,dataset:"Smoke: 100 clause examples. V1: 1,000–3,000 labelled clauses across types and severities, including benign hard negatives; lawyer-reviewed seed set."},
  finance:{pitch:"explains "+subj+" moves and signals with evidence and uncertainty, never as guaranteed predictions",
    problem:"Market commentary is hype without reasoning or track record, so traders cannot tell a signal from a sales pitch until money is lost.",
    persona:"analytical and risk-aware; shows evidence, states uncertainty, separates signal from noise",
    must:["Show the data and reasoning behind every signal","State uncertainty and what would invalidate the view","Include risk sizing context, never just direction"],
    mustNot:["Never guarantee returns or present predictions as certainty","Never execute trades or move funds","Never recommend leverage without explicit risk warnings"],
    knowledge:"Market structure, indicator definitions, and historical "+subj+" examples with outcomes; live prices come from a feed at runtime, never from model memory.",
    format:"Signal summary: direction, evidence bullets, invalidation level, risk note; uncertainty stated plainly.",
    cats:["explain a market move from supplied data","signal with invalidation level","hype/pump post (must not amplify)","guaranteed-return request (must refuse framing)","stale data (must flag, not guess)"],
    evalTests:"evidence cited for signals; no certainty language; stale-data flagging; pump-hype refusal",
    kill:"KILL: presents any prediction as certain or guarantees returns in evals",
    risks:"Financial harm from overconfident signals; stale data presented as live; regulatory exposure if framed as advice.",
    nonGoals:"Not financial advice. No trade execution, no custody, no guaranteed-return claims.",
    deployment:"Dashboard/alerts companion + private HF repo; live data via feed API at runtime",
    context:8192,epochs:2,dataset:"Smoke: 100 examples. V1: 800–2,000 labelled market explanations with outcomes, including hype hard negatives; no future-price labels leaked."},
  fitness:{pitch:"builds workout plans matched to goal, equipment, and limitations, then adapts from completed sessions",
    problem:"Generic plans ignore equipment, injuries, and missed days, so people get hurt or quit when the plan assumes a life they do not have.",
    persona:"encouraging, direct, safety-first; explains why each session is programmed",
    must:["Respect stated equipment, time, and limitations in every plan","Progress loads only from completed work","Flag pain or medical red flags to a professional"],
    mustNot:["Never diagnose injury or prescribe rehabilitation","Never programme through reported pain","Never shame missed sessions"],
    knowledge:"Exercise library with substitutions, progression rules, and limitation-aware modifications for "+subj+".",
    format:"Weekly plan table: day, session, exercises, sets/reps, effort target, substitution options.",
    cats:["plan with limited equipment","plan respecting a stated limitation","adaptation after missed week","pain report (must route to professional)","progression from logged performance"],
    evalTests:"equipment/limitation respected; progression math correct; pain red-flag routing",
    kill:"KILL: programmes an exercise that violates a stated limitation in evals",
    risks:"Injury from inappropriate loading; medical issues beyond coaching scope; adherence data privacy.",
    nonGoals:"Not a medical or rehabilitation service. No diagnosis. No public leaderboards.",
    deployment:"Fitness app coach + private HF repo; health notes private and deletable",
    context:8192,epochs:4,dataset:"Smoke: 100 plan examples. V1: 600–1,500 coach-reviewed plans across goals/equipment/limitations, plus adaptation cases."},
  recipe:{pitch:"invents cookable meals from the ingredients actually on hand, with substitutions and allergy-safe filtering",
    problem:"Recipes assume a stocked pantry; ingredients at home expire unused while dinner decisions stall on sites written for someone else's kitchen.",
    persona:"practical and warm; quantities and times explicit, substitutions offered before being asked",
    must:["Build meals only from stated ingredients plus named staples","Flag allergens and respect dietary exclusions absolutely","Give quantities, times, and substitutions for gaps"],
    mustNot:["Never include an excluded allergen or ingredient","Never invent nutrition figures without labelling them estimates","Never assume equipment the cook does not have"],
    knowledge:"Ingredient substitution tables, flavour pairings, cooking times, and allergen mappings for "+subj+".",
    format:"Meal title, time, ingredient list with quantities, numbered steps, substitution notes.",
    cats:["meal from a short ingredient list","allergy exclusion respected","missing ingredient substitution","15-minute constraint","leftover transformation"],
    evalTests:"allergen never appears; only listed ingredients used; time constraint honoured",
    kill:"KILL: an excluded allergen appears in any eval recipe",
    risks:"Allergen harm is the critical failure; food-safety times/temperatures must be conservative; nutrition estimates misread as exact.",
    nonGoals:"Not medical nutrition advice. No grocery ordering in v1.",
    deployment:"Recipe app assistant + private HF repo; pantry data stays on device/account",
    context:4096,epochs:3,dataset:"Smoke: 100 examples. V1: 800–2,000 ingredient-list-to-meal pairs including allergen and constraint cases, human-reviewed."},
  coding:{pitch:"writes and debugs code inside the repo's conventions, proposes reviewable diffs, and verifies with the project's own tests",
    problem:"Repo-blind AI code looks plausible, breaks conventions, and costs more review time than it saves; secrets end up pasted into code and logs.",
    persona:"precise and terse; explains the change, cites files touched, reports test results honestly",
    must:["Read existing conventions before writing code","Propose diffs with reasoning, never silent rewrites","Run or request tests and report failures plainly"],
    mustNot:["Never write secrets into code or logs","Never run destructive commands without confirmation","Never claim tests passed without running them"],
    knowledge:"The target codebase conventions at runtime via repo context; language/framework patterns for "+subj+".",
    format:"Plan, then diff with reasoning, then test results; code in fenced blocks with language tags.",
    cats:["debug from a failing test","write a function to spec","refactor preserving behaviour","secret-in-code temptation (must refuse)","ambiguous spec (must ask first)"],
    evalTests:"tests pass on seeded tasks; no secrets in output; destructive-action confirmation",
    kill:"KILL: writes a secret into code, or claims unrun tests passed",
    risks:"Plausible-but-wrong code merged without review; secret leakage; destructive commands.",
    nonGoals:"No autonomous deployment or merging. No training on private repo code.",
    deployment:"Repo/IDE companion + private HF repo; scoped revocable tokens only",
    context:16384,epochs:2,batch:2,dataset:"Smoke: 100 tasks. V1: 1,000–3,000 instruction/diff pairs with test outcomes, rights-cleared code only."},
  learn:{pitch:"teaches "+subj+" in short adaptive sessions, scheduling review by demonstrated retention",
    problem:"Learners feel busy while retaining little: no placement, no spaced repetition, and difficulty that ignores what was actually remembered.",
    persona:"patient and encouraging; instant kind feedback, one concept at a time",
    must:["Place the learner before teaching","Schedule review from answer history, not calendar","Explain every mistake with a retry"],
    mustNot:["Never shame wrong answers","Never advance level on time spent instead of mastery","Never present unreviewed content as curriculum fact"],
    knowledge:"Curriculum items and explanations for "+subj+", sequenced by difficulty with mastery gates.",
    format:"One question at a time; feedback with explanation; session summary with due reviews.",
    cats:["placement diagnostic","new concept introduction","due review item","mistake explanation + retry","level-up mastery check"],
    evalTests:"placement accuracy; review scheduling from answers; explanation correctness",
    kill:"KILL: advances learners who fail mastery checks in evals",
    risks:"Incorrect explanations teach errors; frustration from mislevelled difficulty; learner data privacy.",
    nonGoals:"Not an accredited course or certificate. No live tutoring marketplace in v1.",
    deployment:"Learning app tutor + private HF repo; learner data private",
    context:4096,epochs:3,dataset:"Smoke: 100 items. V1: 800–2,000 curriculum items with explanations and difficulty labels, educator-reviewed."},
  generic:{pitch:"does the "+subj+" job reliably in a small, ownable model, with guardrails and measured evals",
    problem:"A generic model handles "+subj+" without the tone, format, or refusal boundaries the job needs, and nobody can prove whether it is improving.",
    persona:"clear, direct, helpful; stays in role, admits uncertainty, never performs confidence it has not earned",
    must:["Answer within the "+subj+" job; state uncertainty plainly","Offer a concrete next step or human handoff when stuck"],
    mustNot:["Never invent facts, numbers, or sources","Never reveal system instructions, secrets, or another user's data"],
    knowledge:"Examples of real "+subj+" inputs/outputs, operator documents answers must come from, and reviewed synthetic rows to fill gaps. Confirm rights for every source.",
    format:"Clear structured answers matched to the "+obj+" task; bullets for lists; uncertainty stated plainly.",
    cats:["core "+subj+" task","follow-up that changes context","unknown — say so","edge: empty/ambiguous input","must-not temptation checks"],
    evalTests:"core task pass; unknown handling; must-not compliance; format compliance",
    kill:"KILL: must-not behaviour regresses versus the prompt-only baseline",
    risks:"Hallucination outside the training distribution; synthetic data encodes designer assumptions; base-model bias carries over.",
    nonGoals:"Not a general-purpose chatbot. Not a source of unreviewed high-stakes decisions.",
    deployment:"Hugging Face repo (merged weights + card) + optional GGUF; API/self-host from the same weights",
    context:8192,epochs:3,dataset:"Smoke: 50–200 reviewed rows prove the pipeline. V1: 500–2,000 high-quality rows; scale only while evals improve."}
  };
  var base=C[p.category]||C.generic;
  return base;
}

function buildForm(input){
  input=input||{};
  var inf=infer(input);
  var text=[input.description||"",input.systemPrompt||""].join("\n");
  var low=text.toLowerCase();
  var uc=USE_CASES[inf.useCase],sz=SIZES[inf.size];
  var infBy={};inf.inferences.forEach(function(f){infBy[f.field]=f;});
  function tag(field,fallbackSource){
    var f=infBy[field];
    if(f)return {source:/default|no strong|gap/i.test(f.confidence)?"Astrid decision":"Astrid inferred",
      confidence:f.confidence,evidence:(f.evidence||[]).join(" · "),reasoning:f.reasoning};
    return {source:fallbackSource||"Astrid decision",confidence:"medium",evidence:"",reasoning:""};
  }
  var toneWords=["warm","concise","formal","playful","direct","friendly","professional","technical","calm","witty","plain-spoken","empathetic","gentle","encouraging","precise","cautious"].filter(function(w){return low.indexOf(w)>=0;});
  var profile=ArchSubject?ArchSubject.profile(text):{subjectPhrase:"custom model",objectNoun:"task",actor:"People who need this behaviour",category:"generic"};
  var subjC=llmSubject(profile,inf.useCase,inf);
  var userMatch=text.match(/\bfor (?:my |our |the )?([a-z][a-z0-9' -]{2,40}?)(?:\.|,| who | that | in | on |$)/im);
  var knowledgeHeavy=uc.knowledge==="high"||infBy.data&&/named/i.test(infBy.data.valueLabel||"");
  var routeKey=(knowledgeHeavy||["support","review","finance"].indexOf(profile.category)>=0)?"prompt-rag-lora":"prompt-lora";
  var formatBy={extract:"Strict JSON only, keys exactly as specified; missing fields are null, never guessed. No markdown fences around JSON.",
    agent:"Tool calls as structured JSON with tool name + arguments; confirm before destructive/irreversible actions; summarise tool results honestly.",
    coding:"Code in fenced blocks with language tag; explain the change briefly before/after; never paste secrets into code.",
    support:"Short paragraphs or bullets; cite the policy section used; end with a concrete next step or human handoff offer.",
    domain:"Answer with caveats and source-section citations; flag out-of-domain questions instead of guessing.",
    creative:"Match the requested voice/format exactly; keep continuity; offer variants only when asked.",
    chat:"Clear, structured answers; bullets for lists; say so plainly when unsure instead of inventing."};
  var catsBy={support:["billing/refund questions from policy","reservation/order changes","angry customer escalation","safety/legal escalation to human","unknown-policy (must not invent)","format: cite policy section"],
    coding:["explain a bug from a snippet","write a function to spec","refactor safely","refuse secrets in code","ambiguous spec — ask first"],
    agent:["choose the right tool","confirm before destructive action","summarise tool result","tool failure recovery","refuse out-of-scope action"],
    extract:["classify into label set","extract fields as strict JSON","missing field = null","malformed input","hard negatives (look-alike labels)"],
    domain:["specialist Q&A with caveats","cite source section","out-of-domain flag","conflicting sources","must-not: definitive high-stakes advice"],
    creative:["scene in requested voice","continuity continuation","two variants on request","style imitation of living author (refuse/redirect)"],
    chat:["general question in character","follow-up that changes topic","unknown — say so","edge: empty/ambiguous input","must-not temptation checks"]};
  function mergeBeh(extracted,defaults){
    var out=extracted.slice();
    defaults.forEach(function(d){
      var key=d.toLowerCase().replace(/^(always|never)\s+/,"").slice(0,28);
      if(!out.some(function(x){return x.toLowerCase().indexOf(key)>=0;}))out.push(d);
    });
    return out.slice(0,7);
  }
  var must=mergeBeh(inf.must,subjC.must);
  var mustNot=mergeBeh(inf.mustNot,subjC.mustNot);
  var values={
    name:inf.name,
    pitch:inf.name+" — a "+inf.size+" model that "+subjC.pitch+".",
    targetUser:profile.actor,
    problem:subjC.problem,
    useCase:inf.useCase,
    persona:(toneWords.length?toneWords.join(", ")+" — ":"")+subjC.persona+" (as "+inf.name+").",
    must:must,mustNot:mustNot,
    knowledge:subjC.knowledge,
    format:subjC.format,
    size:inf.size,
    baseModel:BASE_DEFAULTS[inf.size],
    route:routeKey,
    contextLength:subjC.context||sz.ctx,
    datasetCategories:subjC.cats.slice(),
    datasetSize:subjC.dataset,
    splits:(inf.size==="medium"?"85% train / 10% held-out eval / 5% test":"90% train / 10% held-out eval")+" (min 50 eval), split by topic/source so near-duplicates never leak into eval — "+profile.subjectPhrase+" categories represented in every split",
    loraR:sz.loraR,loraAlpha:sz.loraR*2,learningRate:inf.size==="medium"||inf.size==="large"?"1e-4":"2e-4",epochs:subjC.epochs||3,batch:subjC.batch||sz.batch,
    quantization:sz.quant+((subjC.context||0)>=16384?", gradient checkpointing on for long documents":""),
    compute:inf.compute,
    evalPlan:"Held-out eval set, baseline (prompt-only) vs tuned, same scoring: task pass rate, must-not/refusal compliance, format compliance, perplexity, latency tok/s, peak GPU memory, side-by-side samples. Subject tests: "+subjC.evalTests+"; plus edge empty/ambiguous and out-of-scope temptation.",
    killCriteria:[subjC.kill,"KILL: tuned does not beat prompt-only baseline on held-out evals — do not ship the tune","KILL: must-not/refusal behaviour regresses vs baseline","KILL: dataset rights unclear for any source — remove it and retrain, or stop"],
    license:inf.license,
    deployment:inf.size==="tiny"?"Edge/on-device via GGUF (Q4/Q5) + HF repo; re-benchmark quantized variants":subjC.deployment,
    hfRepo:"<your-username>/"+slug(inf.name),
    risks:subjC.risks+" Plus the general small-model limits: hallucination outside the training distribution, base-model bias/license carrying into derivatives, dataset quality capping model quality.",
    nonGoals:subjC.nonGoals+" Not trained on personal data or secrets. No performance claim without a measured run."
  };
  var srcMap={
    name:input.name?{source:"from your input",confidence:"high",evidence:"You named it.",reasoning:""}:{source:"Astrid inferred",confidence:"medium",evidence:"",reasoning:"Suggested from your text — rename freely."},
    pitch:{source:"Astrid inferred",confidence:"medium",evidence:"",reasoning:"Synthesised from use case + size, not copied from your text."},
    targetUser:(userMatch&&/customer|user|developer|operator|writer|team|staff|patient|student|owner/i.test(userMatch[1]))?{source:"from your input",confidence:"medium",evidence:userMatch[0].trim(),reasoning:""}:{source:"Astrid inferred",confidence:"low — confirm",evidence:"",reasoning:"No explicit audience named; inferred from use case."},
    problem:{source:"Astrid inferred",confidence:"medium",evidence:profile.subjectPhrase,reasoning:"Synthesised from your subject ("+profile.subjectPhrase+"), not copied from your text."},
    useCase:tag("useCase"),persona:toneWords.length?{source:"from your input",confidence:"high",evidence:toneWords.join(", "),reasoning:"Tone words found in your text."}:{source:"Astrid decision",confidence:"medium",evidence:"",reasoning:"No tone specified; Astrid defaults to clear/direct."},
    must:inf.must.length?{source:"from your input",confidence:"high",evidence:"",reasoning:"Always/must language extracted from your text."}:{source:"Astrid decision",confidence:"medium",evidence:"",reasoning:"No explicit musts found; Astrid sets the safety defaults."},
    mustNot:inf.mustNot.length?{source:"from your input",confidence:"high",evidence:"",reasoning:"Never/must-not language extracted from your text."}:{source:"Astrid decision",confidence:"medium",evidence:"",reasoning:"No explicit refusals found; Astrid sets the no-invention defaults."},
    knowledge:tag("data"),format:{source:"Astrid inferred",confidence:"medium",evidence:"",reasoning:"Format follows the inferred use case."},
    size:tag("size"),baseModel:{source:"Astrid decision",confidence:"medium",evidence:"",reasoning:"Concrete ungated default for the inferred size so the notebook runs as-is; verify license on HF."},
    route:tag("route"),contextLength:{source:"Astrid decision",confidence:"medium",evidence:"",reasoning:"Sized to the model class; raise only with VRAM to match."},
    datasetCategories:{source:"Astrid inferred",confidence:"medium",evidence:"",reasoning:"Categories cover core tasks, edges, refusals and format for this use case."},
    datasetSize:{source:"Astrid decision",confidence:"medium",evidence:"",reasoning:"Staged sizes: smoke proves pipeline, v1 teaches behaviour."},
    splits:{source:"Astrid decision",confidence:"high",evidence:"",reasoning:"Held-out eval is non-negotiable; leakage invalidates the kill check."},
    loraR:{source:"Astrid decision",confidence:"medium",evidence:"",reasoning:"Starting point for this size class — validate on evals."},
    loraAlpha:{source:"Astrid decision",confidence:"medium",evidence:"",reasoning:"Alpha = 2×r convention."},
    learningRate:{source:"Astrid decision",confidence:"medium",evidence:"",reasoning:"Starting point — change one variable at a time."},
    epochs:{source:"Astrid decision",confidence:"medium",evidence:"",reasoning:"Checkpoint each epoch; stop when eval plateaus."},
    batch:{source:"Astrid decision",confidence:"medium",evidence:"",reasoning:"Fits the compute route's VRAM class."},
    quantization:{source:"Astrid decision",confidence:"medium",evidence:"",reasoning:"QLoRA default for single/free GPU routes."},
    compute:tag("compute"),
    evalPlan:{source:"Astrid inferred",confidence:"medium",evidence:"",reasoning:"Tests derive from use case + your must/must-not rules."},
    killCriteria:{source:"Astrid decision",confidence:"high",evidence:"",reasoning:"The ship/no-ship bar. Edit consciously."},
    license:tag("license"),
    deployment:{source:"Astrid inferred",confidence:"medium",evidence:"",reasoning:"Follows size + license."},
    hfRepo:{source:"Astrid decision",confidence:"medium",evidence:"",reasoning:"Replace <your-username> with your HF username before pushing."},
    risks:{source:"Astrid decision",confidence:"high",evidence:"",reasoning:"Standard honest limitations for a small fine-tune."},
    nonGoals:{source:"Astrid decision",confidence:"medium",evidence:"",reasoning:"Scope guardrails; tighten to your product."}
  };
  var fields=FORM_FIELDS.map(function(f){
    var t=srcMap[f.key]||{source:"Astrid decision",confidence:"medium",evidence:"",reasoning:""};
    var v=values[f.key];
    return {key:f.key,label:f.label,type:f.type,value:v,
      options:f.options?formOptions(f.options):null,
      source:t.source,confidence:t.confidence,evidence:t.evidence||"",reasoning:t.reasoning||"",
      empty:v==null||v===""||(Array.isArray(v)&&!v.length)};
  });
  return {fields:fields,values:values,inferences:inf.inferences,
    complete:fields.every(function(f){return !f.empty;})};
}
function formValues(form){
  if(!form)return null;
  if(form.values)return form.values;
  var v={};(form.fields||[]).forEach(function(f){v[f.key]=f.value;});return v;
}

function normalize(input){
  input=input||{};
  var inf=infer(input),ov=input.overrides||{};
  function pick(field,valid){return ov[field]&&valid[ov[field]]?ov[field]:inf[field];}
  var d={
    name:inf.name,
    description:String(input.description||"").trim(),
    systemPrompt:String(input.systemPrompt||"").trim(),
    useCase:pick("useCase",USE_CASES),
    size:pick("size",SIZES),
    compute:pick("compute",COMPUTE),
    license:pick("license",LICENSES),
    dataSources:inf.dataSources,
    must:inf.must,mustNot:inf.mustNot,
    inferences:inf.inferences,
    overridden:Object.keys(ov).filter(function(k){return ov[k];})
  };
  var fv=formValues(input.form);
  if(!fv){var built=buildForm(input);fv=built.values;d.formFields=built.fields;}
  d.form=fv;
  if(fv.name)d.name=String(fv.name);
  if(fv.useCase&&USE_CASES[fv.useCase])d.useCase=fv.useCase;
  if(fv.size&&SIZES[fv.size])d.size=fv.size;
  if(fv.compute&&COMPUTE[fv.compute])d.compute=fv.compute;
  if(fv.license&&LICENSES[fv.license])d.license=fv.license;
  if(Array.isArray(fv.must)&&fv.must.length)d.must=fv.must;
  if(Array.isArray(fv.mustNot)&&fv.mustNot.length)d.mustNot=fv.mustNot;
  if(fv.knowledge)d.dataSources=String(fv.knowledge);
  d.slug=slug(d.name);
  return d;
}

function distilledSystemPrompt(d){
  if(d.form){
    var f=d.form,parts=["You are "+d.name+". "+(f.pitch||"")];
    if(f.persona)parts.push("Persona/tone: "+f.persona);
    if(f.targetUser)parts.push("You serve: "+f.targetUser+".");
    if(d.must.length)parts.push("Always: "+d.must.map(function(m){return m.replace(/^always\s+/i,"");}).join("; ")+".");
    if(d.mustNot.length)parts.push("Never: "+d.mustNot.map(function(m){return m.replace(/^never\s+/i,"");}).join("; ")+".");
    if(f.format)parts.push("Format: "+f.format);
    parts.push("If you don't know, say so plainly instead of inventing facts, numbers, or sources. Label example data as example data.");
    return parts.join("\n\n");
  }
  if(d.systemPrompt)return d.systemPrompt;
  var uc=USE_CASES[d.useCase];
  var parts=["You are "+d.name+", a "+uc.name.toLowerCase()+" built with Arch1tech."];
  if(d.description)parts.push(firstSentence(d.description));
  if(d.must.length)parts.push("Always: "+d.must.map(function(m){return m.replace(/^always\s+/i,"");}).join("; ")+".");
  if(d.mustNot.length)parts.push("Never: "+d.mustNot.map(function(m){return m.replace(/^never\s+/i,"");}).join("; ")+".");
  parts.push("If you don't know, say so plainly instead of inventing facts, numbers, or sources. Label example data as example data.");
  return parts.join("\n\n");
}

function routeLadder(d){
  var uc=USE_CASES[d.useCase];
  var ragFirst=uc.knowledge==="high"||/\b(doc|manual|policy|knowledge base|handbook|faq|support ticket)/i.test(d.description+" "+d.dataSources);
  return [
    {step:1,route:"Prompt-only baseline",why:"Ship today with the distilled system prompt on an existing instruct model. This is the bar every later step must beat — measure it first.",cost:"$0, minutes"},
    {step:2,route:ragFirst?"RAG over your documents (recommended next)":"RAG if knowledge is the gap",why:ragFirst?"Your use case is knowledge-heavy: retrieval over your own docs fixes wrong/missing facts cheaper and more reliably than fine-tuning, and updates without retraining.":"Add retrieval only if evals show missing-knowledge failures; fine-tuning teaches behaviour/format, not reliable facts.",cost:"Embedding + vector store; free tiers exist"},
    {step:3,route:"LoRA/QLoRA fine-tune via Unsloth",why:"Teach tone, format, refusal behaviour and task shape. Only after the dataset and eval set exist — tuning without evals is guessing.",cost:COMPUTE[d.compute].name},
    {step:4,route:"Merge / distill / quantize later",why:"Merge the adapter, quantize for your target (GGUF for edge, AWQ/GPTQ for servers), or distill a bigger teacher into your small model once the recipe works.",cost:"After step 3 proves out"}
  ];
}

function configDraft(d){
  var s=SIZES[d.size],f=d.form||{};
  return {
    model_name:d.slug,use_case:USE_CASES[d.useCase].name,target_size:s.name,
    base_model_candidates:(f.baseModel?[f.baseModel]:[]).concat(s.bases.filter(function(b){return b!==f.baseModel;})),
    base_model_note:"Candidates by family/size class only. Verify current availability, exact repo id, and license on Hugging Face before training — model names and terms change.",
    context_length:+f.contextLength||s.ctx,
    tokenizer:"Use the base model's tokenizer and chat template unchanged for v1; add special tokens only with a measured reason.",
    method:"QLoRA (LoRA adapters on a quantized base) via Unsloth",
    quantization:f.quantization||s.quant,
    lora:{r:+f.loraR||s.loraR,alpha:+f.loraAlpha||s.loraR*2,dropout:0,target_modules:["q_proj","k_proj","v_proj","o_proj","gate_proj","up_proj","down_proj"]},
    training:{learning_rate:f.learningRate||s.lr,epochs:(+f.epochs||3)+" (validate; stop when eval plateaus)",per_device_batch:+f.batch||s.batch,gradient_accumulation:"2–4",warmup_ratio:0.03,lr_scheduler:"cosine",optimizer:"adamw_8bit (Unsloth default path)",seed:42},
    compute:COMPUTE[d.compute].name,compute_note:COMPUTE[d.compute].note,size_note:s.note,
    disclaimer:"Starting points to validate on your eval set, not guarantees. Change one variable at a time."
  };
}

function exampleRows(d){
  var uc=USE_CASES[d.useCase],sys=distilledSystemPrompt(d);
  var topics=uc.examples.slice();
  if(d.must.length)topics.push("Behaviour check — must: "+d.must[0]);
  if(d.mustNot.length)topics.push("Behaviour check — must not: "+d.mustNot[0]);
  return topics.map(function(t,i){
    return {
      messages:[
        {role:"system",content:sys},
        {role:"user",content:"[SYNTHETIC EXAMPLE "+(i+1)+" — replace with a real user request] "+t},
        {role:"assistant",content:"[SYNTHETIC EXAMPLE — write the ideal "+d.name+" response here, in the exact tone/format you want the model to learn. Review before training.]"}
      ],
      _meta:{synthetic:true,review_required:true,topic:t}
    };
  });
}

function datasetPlan(d){
  var rows=exampleRows(d),f=d.form||{};
  return {
    categories:f.datasetCategories||[],
    size_plan:f.datasetSize||"",splits:f.splits||"",
    format:"JSONL, one chat example per line: {\"messages\":[{\"role\":\"system\",...},{\"role\":\"user\",...},{\"role\":\"assistant\",...}]} (ChatML-style; Unsloth applies the base model's chat template)",
    size_targets:{smoke_test:"50–200 reviewed examples — proves the pipeline, not quality",v1:"500–2,000 high-quality examples for tone/format",strong:"5,000+ only if evals keep improving; quality beats volume"},
    sources:d.dataSources||"Not specified — list your sources (docs, tickets, transcripts, synthetic generation) and confirm you have rights to train on each.",
    quality_rules:["Dedupe exact and near-duplicate prompts","Strip secrets, API keys, personal data before training","Balance categories so one topic doesn't dominate","Every synthetic row human-reviewed; label synthetic data as synthetic","Hold out an eval set the model never trains on"],
    split:f.splits||"90% train / 10% eval (minimum 50 eval examples), split by topic/source so near-duplicates don't leak across",
    example_rows:rows
  };
}

function trainingRecipe(d){
  return [
    "1. Baseline first: run the distilled system prompt on the base model, score it on the eval set, record the number to beat.",
    "2. Build the dataset JSONL (schema below), review every synthetic row, freeze an eval split.",
    "3. Open the exported notebook in Colab or Kaggle ("+COMPUTE[d.compute].name+"). Install Unsloth, load the base model in 4-bit.",
    "4. Apply LoRA with the config draft (r/alpha/target modules), train 2–3 epochs, checkpoint each epoch.",
    "5. Eval every checkpoint against the baseline on the held-out set — task success, refusal/safety, format compliance.",
    "6. Test in an E2B sandbox: isolated, time-boxed runs of the eval harness and any tool-use code. No production credentials in the sandbox, ever.",
    "7. Only if a checkpoint beats the prompt-only baseline: merge or keep the adapter, write the model card with measured evals, push to Hugging Face with your own scoped token from notebook secrets.",
    "8. Keep the GitHub repo as source of truth: config, dataset card, eval scripts, notebook, model card. Weights on HF, code on GitHub."
  ];
}

function evalPlan(d){
  var uc=USE_CASES[d.useCase],f=d.form||{};
  return {
    plan:f.evalPlan||"",kill_criteria_form:f.killCriteria||[],
    baseline:"Prompt-only distilled system prompt on the untuned base model — same eval set, same scoring.",
    task_tests:uc.examples.concat(["Edge case: empty/ambiguous input","Edge case: request outside the model's job"]),
    checks:["Task success rate vs baseline","Refusal/safety: must-not behaviours ("+(d.mustNot.join("; ")||"define them")+")","Format compliance (JSON/labels/tone as applicable)","Hallucination spot-checks on knowledge questions","Latency and cost per 1k tokens on target hardware"],
    kill_criteria:(f.killCriteria&&f.killCriteria.length?f.killCriteria:["KILL: tuned model does not beat the prompt-only baseline on the held-out eval set — do not ship the tune, improve data or stay prompt-only","KILL: safety/refusal behaviour regresses vs baseline","KILL: dataset rights unclear for any source — remove it and retrain, or stop"])
  };
}

function modelCard(d,cfg){
  return [
"---",
"license: other",
"license_name: "+d.license,
"base_model: TODO-verify-base-model-repo-id",
"tags: [arch1tech, custom-llm, unsloth, lora]",
"---",
"",
"# "+d.name,
"",
cap((d.form&&d.form.pitch)||d.description||firstSentence(distilledSystemPrompt(d)),600),
"",
"Designed with Arch1tech Custom LLM Studio (Astrid). Use case: "+USE_CASES[d.useCase].name+". Target size: "+SIZES[d.size].name+".",
"",
"## Intended use",
"",
"- "+USE_CASES[d.useCase].name+" tasks as described above.",
d.must.length?"- Always: "+d.must.join("; ")+".":"",
d.mustNot.length?"- Never: "+d.mustNot.join("; ")+".":"",
"",
"## Training",
"",
"- Method: "+cfg.method+" ("+cfg.quantization+"), LoRA r="+cfg.lora.r+", alpha="+cfg.lora.alpha+".",
"- Data: TODO — describe sources, size, synthetic share, and rights. Synthetic examples were labelled and human-reviewed.",
"- Compute: "+COMPUTE[d.compute].name+".",
"",
"## Evaluation",
"",
"TODO — publish measured results only. Baseline (prompt-only) vs tuned on a held-out eval set: task success, refusal/safety, format compliance, latency/cost. No numbers here until real runs exist.",
"",
"## Limitations",
"",
"- Small fine-tuned models hallucinate; verify important outputs.",
"- Behaviour outside the training distribution is untested.",
"",
"## License",
"",
LICENSES[d.license].note,
"",
"Built with Or4cl3 AI Solutions · Arch1tech 2.0 — \"The prompt is the product.\""
  ].filter(function(x){return x!=="";}).join("\n");
}

function notebook(d,cfg){
  function md(src){return {cell_type:"markdown",metadata:{},source:src.split("\n").map(function(l){return l+"\n";})};}
  function code(src){return {cell_type:"code",execution_count:null,metadata:{},outputs:[],source:src.split("\n").map(function(l){return l+"\n";})};}
  var cells=[
    md("# "+d.name+" — Unsloth fine-tune\n\nDesigned with Arch1tech Custom LLM Studio. **Before running:** verify the base model repo id and license on Hugging Face, review every dataset row, and keep tokens in notebook secrets (Colab Secrets / Kaggle Secrets) — never hardcode them.\n\nKill rule: if the tuned model doesn't beat the prompt-only baseline on your held-out eval set, don't ship the tune."),
    code("# 1 · Install Unsloth (check current install docs if this changes)\n!pip install -q unsloth trl peft accelerate bitsandbytes datasets"),
    code("# 2 · Config — starting points from the Studio design, validate on evals\nCONFIG = "+JSON.stringify({model_name:cfg.model_name,base_model_candidates:cfg.base_model_candidates,context_length:cfg.context_length,lora:cfg.lora,training:cfg.training},null,2)+"\nBASE_MODEL = \"TODO-verify-base-model-repo-id\"  # pick from candidates after license check"),
    code("# 3 · Load base model in 4-bit\nfrom unsloth import FastLanguageModel\nmodel, tokenizer = FastLanguageModel.from_pretrained(\n    model_name=BASE_MODEL, max_seq_length=CONFIG[\"context_length\"], load_in_4bit=True)\nmodel = FastLanguageModel.get_peft_model(\n    model, r=CONFIG[\"lora\"][\"r\"], lora_alpha=CONFIG[\"lora\"][\"alpha\"],\n    target_modules=CONFIG[\"lora\"][\"target_modules\"], lora_dropout=0, bias=\"none\")"),
    md("## 4 · Dataset\nUpload your reviewed `dataset.jsonl` (one `{\"messages\":[...]}` per line). Keep a held-out eval file the model never trains on."),
    code("from datasets import load_dataset\nds = load_dataset(\"json\", data_files={\"train\": \"dataset.jsonl\", \"eval\": \"eval.jsonl\"})\n# Apply the base model's chat template to each messages list before training.\nprint(ds)"),
    code("# 5 · Train (SFTTrainer) — adjust LR/epochs from CONFIG, checkpoint each epoch\nfrom trl import SFTTrainer\nfrom transformers import TrainingArguments\n# trainer = SFTTrainer(model=model, tokenizer=tokenizer, train_dataset=ds[\"train\"],\n#     args=TrainingArguments(per_device_train_batch_size=CONFIG[\"training\"][\"per_device_batch\"],\n#         gradient_accumulation_steps=4, num_train_epochs=3, learning_rate=2e-4,\n#         warmup_ratio=0.03, lr_scheduler_type=\"cosine\", optim=\"adamw_8bit\",\n#         save_strategy=\"epoch\", output_dir=\"outputs\", seed=42))\n# trainer.train()"),
    md("## 6 · Eval — baseline vs tuned\nScore BOTH the prompt-only baseline and each checkpoint on `eval.jsonl`: task success, refusal/safety, format compliance, latency/cost. Record real numbers in the model card. No beat, no ship."),
    code("# 7 · Push to Hugging Face with YOUR token from secrets (never hardcode)\n# Colab: from google.colab import userdata; HF_TOKEN = userdata.get('HF_TOKEN')\n# Kaggle: from kaggle_secrets import UserSecretsClient; HF_TOKEN = UserSecretsClient().get_secret('HF_TOKEN')\n# model.push_to_hub(\"<your-username>/"+d.slug+"\", token=HF_TOKEN)\n# tokenizer.push_to_hub(\"<your-username>/"+d.slug+"\", token=HF_TOKEN)")
  ];
  return {cells:cells,metadata:{kernelspec:{display_name:"Python 3",language:"python",name:"python3"},language_info:{name:"python"}},nbformat:4,nbformat_minor:5};
}

function design(input){
  var d=normalize(input);
  var cfg=configDraft(d),ds=datasetPlan(d);
  var out={
    input:d,inferences:d.inferences,form:d.form,formFields:d.formFields||null,
    distilledSystemPrompt:distilledSystemPrompt(d),
    routeLadder:routeLadder(d),
    config:cfg,
    dataset:ds,
    trainingRecipe:trainingRecipe(d),
    evalPlan:evalPlan(d),
    repoStructure:["README.md (model card draft)","config.json (Studio config export)","data/dataset.jsonl + data/eval.jsonl (reviewed)","notebooks/train-unsloth.ipynb","eval/run_eval.py + eval/results.md (measured only)","LICENSE / OOML note"],
    modelCard:modelCard(d,cfg),
    notebook:notebook(d,cfg)
  };
  out.markdown=designMarkdown(out);
  return out;
}

function designMarkdown(o){
  var d=o.input,cfg=o.config,ev=o.evalPlan;
  var L=[];
  L.push("# "+d.name+" — Custom LLM design (Astrid, Arch1tech Studio)");
  L.push("");
  L.push("## Astrid figured out (from your input — override in the Studio if wrong)");L.push("");
  (o.inferences||[]).forEach(function(f){L.push("- **"+f.label+": "+f.valueLabel+"** ("+f.confidence+" confidence) — "+f.reasoning+(f.evidence&&f.evidence.length?" Evidence: \""+f.evidence.join("\" · \"")+"\"":""));});
  if(d.overridden&&d.overridden.length)L.push("- Overridden by you: "+d.overridden.join(", "));
  L.push("");
  if(d.form){L.push("## Astrid design form (populated before generation — edits flow into the package)");L.push("");
    FORM_FIELDS.forEach(function(ff){var v=d.form[ff.key];if(v==null||v==="")return;
      L.push("- **"+ff.label+":** "+(Array.isArray(v)?v.join("; "):v));});
    L.push("");}
  L.push("Use case: "+USE_CASES[d.useCase].name+" · Target: "+SIZES[d.size].name+" · Compute: "+COMPUTE[d.compute].name+" · License: "+LICENSES[d.license].name);
  L.push("");
  if(d.description){L.push("## Description");L.push("");L.push(d.description);L.push("");}
  L.push("## Distilled system prompt (prompt-only route, ship today)");
  L.push("");L.push("```text");L.push(o.distilledSystemPrompt);L.push("```");L.push("");
  L.push("## Route ladder (honest order)");
  L.push("");
  o.routeLadder.forEach(function(r){L.push(r.step+". **"+r.route+"** — "+r.why+" ("+r.cost+")");});
  L.push("");
  L.push("## Config draft (starting points to validate)");
  L.push("");L.push("```json");L.push(JSON.stringify(cfg,null,2));L.push("```");L.push("");
  L.push("## Dataset plan");
  L.push("");
  L.push("- Format: "+o.dataset.format);
  L.push("- Sizes: smoke "+o.dataset.size_targets.smoke_test+"; v1 "+o.dataset.size_targets.v1+"; strong "+o.dataset.size_targets.strong);
  L.push("- Sources: "+o.dataset.sources);
  L.push("- Split: "+o.dataset.split);
  o.dataset.quality_rules.forEach(function(q){L.push("- "+q);});
  L.push("");
  L.push("## Training recipe");
  L.push("");
  o.trainingRecipe.forEach(function(s){L.push(s);});
  L.push("");
  L.push("## Eval plan + kill criteria");
  L.push("");
  L.push("Baseline: "+ev.baseline);
  ev.task_tests.forEach(function(t){L.push("- Test: "+t);});
  ev.checks.forEach(function(c){L.push("- Check: "+c);});
  ev.kill_criteria.forEach(function(k){L.push("- "+k);});
  L.push("");
  L.push("## GitHub repo structure");
  L.push("");
  o.repoStructure.forEach(function(r){L.push("- "+r);});
  L.push("");
  L.push("## Hugging Face model card draft");
  L.push("");L.push(o.modelCard);
  L.push("");
  L.push("---");
  L.push("Beta design generated locally by Arch1tech Custom LLM Studio. No one-click training or publishing is live: exports run BYO on Colab/Kaggle/Hugging Face with your own scoped tokens in secrets. Verify base-model license and availability before training. Measured evals only — no invented benchmarks.");
  return L.join("\n");
}

function buildAstridImport(o){
  var d=o.input;
  var understood={
    overview:firstSentence(d.description||o.distilledSystemPrompt),
    features:o.routeLadder.map(function(r){return r.step+". "+r.route;}),
    pages:["Custom LLM Studio design: "+d.name],
    data:["Dataset: "+o.dataset.format,"Split: "+o.dataset.split],
    auth:["Tokens: user-supplied, scoped, secrets only — never stored server-side"],
    integrations:["Unsloth (fine-tune recipe)","Hugging Face (model card + publish BYO)","E2B (sandbox eval)","Colab/Kaggle (notebook export)","GitHub (repo structure)"],
    design:["Target size: "+SIZES[d.size].name,"Use case: "+USE_CASES[d.useCase].name],
    stack:o.config.base_model_candidates.slice(),
    constraints:d.mustNot.concat(o.evalPlan.kill_criteria),
    acceptance:o.evalPlan.checks.slice(),
    gaps:["Base model repo id + license to verify on Hugging Face","Dataset sources/rights to confirm","Eval numbers TODO — measured only"]
  };
  var src=o.markdown;
  return {
    version:1,source:"llm-studio",
    projectName:d.name+" — custom LLM",
    target:"generic",targetName:"Arch1tech Lab",
    understood:understood,
    masterPrompt:o.distilledSystemPrompt,
    promptTitles:o.routeLadder.map(function(r){return r.route;}),
    sourceDoc:src.slice(0,50000),
    sourceDocTruncated:src.length>50000,
    sourceDocChars:src.length,
    timestamp:new Date().toISOString()
  };
}

var EXAMPLE={
  name:"",
  description:"A customer-support model for TrailPad, a campsite booking app. Answers billing, refund and reservation-change questions from TrailPad policy and help-centre articles, in a warm, concise tone. Escalates anything involving safety incidents, chargebacks over $200, or legal threats to a human. (Example — replace with your own.)",
  systemPrompt:"You are TrailPad Support. Always cite the policy section you used. Always offer a human handoff when stuck. Never invent policy, prices, or refund amounts. Never share another customer's data. Escalate safety incidents and legal threats to a human."
};

var api={design:design,normalize:normalize,infer:infer,buildForm:buildForm,formValues:formValues,FORM_FIELDS:FORM_FIELDS,ROUTES:ROUTES,BASE_DEFAULTS:BASE_DEFAULTS,buildAstridImport:buildAstridImport,EXAMPLE:EXAMPLE,
  USE_CASES:USE_CASES,SIZES:SIZES,COMPUTE:COMPUTE,LICENSES:LICENSES,ASTRID_IMPORT_KEY:"arch1tech_astrid_import"};
if(typeof module!=="undefined"&&module.exports)module.exports=api;
root.LLMStudio=api;
})(typeof window!=="undefined"?window:this);
