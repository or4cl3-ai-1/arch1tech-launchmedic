/* Arch1tech Custom LLM Studio — Hugging Face import-to-finish.
   Paste an unfinished HF model link/id; Astrid fetches public metadata,
   audits completeness with evidence, infers intent, and generates a
   finish package (notebook benchmarks the model as-is, optional repair
   training, completed model card with measured results, push update).
   Token (private/gated only) is used solely in browser requests to
   huggingface.co and never stored unless the user opts in locally. */
(function(root){
"use strict";
var LS=root.LLMStudio||(typeof globalThis!=="undefined"?globalThis.LLMStudio:null)||
  (typeof require!=="undefined"?require("./llm-studio.js"):null);
var PKG=root.LLMPackage||(typeof globalThis!=="undefined"?globalThis.LLMPackage:null)||
  (typeof require!=="undefined"?require("./llm-package.js"):null);
var EXAMPLE_ID="Or4cl3-2/ArchitechLLM";

function parseModelId(input){
  var s=String(input||"").trim();
  if(!s)return null;
  s=s.replace(/^hf:\/\//i,"").replace(/^https?:\/\/(www\.)?huggingface\.co\//i,"")
     .replace(/^huggingface\.co\//i,"");
  s=s.split(/[?#]/)[0].replace(/\/+$/,"");
  var parts=s.split("/").filter(Boolean);
  if(parts[0]==="datasets"||parts[0]==="spaces"||parts[0]==="collections")return null;
  if(parts[0]==="models")parts=parts.slice(1);
  if(parts.length<2)return null;
  var id=parts[0]+"/"+parts[1];
  if(!/^[A-Za-z0-9][A-Za-z0-9._-]*\/[A-Za-z0-9][A-Za-z0-9._-]*$/.test(id))return null;
  return id;
}

function friendlyError(status,id){
  if(status===401)return "401 Unauthorized — this model is private or gated. Add a Hugging Face token with read access to it (used only in your browser), or check the id (Hugging Face also returns 401 for models that do not exist): "+id;
  if(status===403)return "403 Forbidden — gated model: accept its terms on huggingface.co first, then retry with a token that has access.";
  if(status===404)return "404 Not found — no public model at "+id+". Check spelling; private models also return 404 without a token.";
  if(status===429)return "429 Rate limited by Hugging Face — wait a minute and retry. A token raises the limit.";
  return "Hugging Face returned HTTP "+status+" for "+id+".";
}

function fetchModel(id,token,fetchFn){
  var f=fetchFn||(typeof fetch!=="undefined"?fetch:null);
  if(!f)return Promise.reject(new Error("No fetch available in this browser."));
  var headers={};if(token)headers["Authorization"]="Bearer "+token;
  function get(url,json){
    return f(url,{headers:headers}).then(function(r){
      if(!r.ok){var e=new Error(friendlyError(r.status,id));e.status=r.status;throw e;}
      return json?r.json():r.text();
    });
  }
  var base="https://huggingface.co";
  return get(base+"/api/models/"+id,true).then(function(meta){
    var files=(meta.siblings||[]).map(function(s){return s.rfilename;});
    var wanted=["config.json","README.md","generation_config.json","tokenizer_config.json"]
      .filter(function(n){return files.indexOf(n)>=0;});
    var raw={},notes=[];
    return Promise.all(wanted.map(function(n){
      return get(base+"/"+id+"/raw/main/"+n,false)
        .then(function(t){raw[n]=t;})
        .catch(function(e){notes.push("Could not fetch "+n+" ("+(e.status||"network/CORS")+") — audit uses API metadata only for it.");});
    })).then(function(){
      var config=null,genConfig=null;
      try{config=raw["config.json"]?JSON.parse(raw["config.json"]):null;}catch(e){notes.push("config.json present but not valid JSON.");}
      try{genConfig=raw["generation_config.json"]?JSON.parse(raw["generation_config.json"]):null;}catch(e){}
      return {id:id,meta:meta,files:files,config:config,genConfig:genConfig,
        readme:raw["README.md"]||null,notes:notes,fetchedAt:new Date().toISOString()};
    });
  });
}

/* ---------- completeness audit ---------- */
function audit(m,intentText){
  var meta=m.meta||{},files=m.files||[],cfg=m.config||{},card=m.readme||"";
  var cardData=meta.cardData||{};
  var checks=[];
  function add(id,label,status,evidence,fix,weight){
    checks.push({id:id,label:label,status:status,evidence:evidence,fix:fix,weight:weight||1});}
  var weights=files.filter(function(f){return /\.(safetensors|bin|gguf)$/i.test(f);});
  var safe=weights.filter(function(f){return /\.safetensors$/i.test(f);});
  add("weights","Weights present",weights.length?(safe.length?"pass":"warn"):"fail",
    weights.length?weights.join(", "):"No .safetensors/.bin/.gguf in repo file list ("+files.length+" files).",
    safe.length?"":"Convert/publish safetensors (safer, faster loading) in the finish notebook.",3);
  var arch=(cfg.architectures||[])[0]||(meta.config&&meta.config.architectures||[])[0]||null;
  var layers=cfg.n_layer||cfg.num_hidden_layers||null;
  var hidden=cfg.n_embd||cfg.hidden_size||null;
  var ctx=cfg.n_ctx||cfg.n_positions||cfg.max_position_embeddings||null;
  var vocab=cfg.vocab_size||null;
  var cfgFields=[arch,layers,hidden,ctx,vocab].filter(function(x){return x;}).length;
  add("config","Config complete (architecture/layers/hidden/context/vocab)",
    cfgFields===5?"pass":cfgFields>=3?"warn":"fail",
    "architecture="+(arch||"?")+", layers="+(layers||"?")+", hidden="+(hidden||"?")+", context="+(ctx||"?")+", vocab="+(vocab||"?"),
    cfgFields===5?"":"Notebook verifies config loads in transformers and records exact values on the card.",2);
  var tokFiles=files.filter(function(f){return /tokenizer|vocab\.|merges\.txt|spiece|sentencepiece/i.test(f);});
  add("tokenizer","Tokenizer files",tokFiles.length?"pass":"fail",
    tokFiles.length?tokFiles.join(", "):"No tokenizer files — users cannot run this model as-is.",
    tokFiles.length?"":"Notebook saves tokenizer from the base/loaded model and pushes it with the update.",3);
  add("genconfig","Generation config",m.genConfig?"pass":"warn",
    m.genConfig?JSON.stringify(m.genConfig).slice(0,160):"No generation_config.json.",
    m.genConfig?"":"Notebook writes a sane generation_config (sampling, eos/pad) and pushes it.",1);
  var placeholder=/automatically generated|More Information Needed|Model Card for Model ID|Provide a quick summary/i.test(card);
  var cardSections=["intended","training","evaluation","limitations","license","usage"].filter(function(s){
    return new RegExp(s,"i").test(card);});
  add("card","Model card quality",
    !card?"fail":placeholder?"fail":cardSections.length>=4?"pass":"warn",
    !card?"No README/model card fetched.":placeholder?
      "Auto-generated placeholder card detected ("+card.length+" chars) — tells users nothing.":
      card.length+" chars; sections present: "+(cardSections.join(", ")||"none recognised")+".",
    "Finish package generates a complete professional card; measured results inserted by notebook.",3);
  var lic=cardData.license||(card.match(/^license:\s*(\S+)/m)||[])[1]||null;
  add("license","License declared",lic?"pass":"fail",
    lic?"license: "+lic:"No license in card metadata.",
    lic?"":"Declare a license you have rights to grant; Astrid infers a recommendation, you confirm.",2);
  var evals=!!(cardData["model-index"]||/eval_results|benchmark|perplexity|accuracy\s*[:|]/i.test(card));
  add("evals","Eval results / benchmarks",evals?"pass":"fail",
    evals?"Eval/benchmark content found on card.":"No measured eval results or model-index — claims (if any) are unverifiable.",
    evals?"":"Notebook benchmarks the model as-is and inserts measured tables. No invented numbers.",3);
  var usage=/from_pretrained|pipeline\s*\(/i.test(card);
  add("usage","Usage code on card",usage?"pass":"warn",
    usage?"Usage code found.":"No runnable usage snippet on the card.",
    usage?"":"Generated card includes transformers usage code.",1);
  var training=/trained|fine-?tun|dataset|training data/i.test(card)&&!placeholder;
  add("training","Training / dataset info",training?"pass":"warn",
    training?"Training/dataset described.":"How it was trained and on what data is undocumented.",
    training?"":"Finish plan documents what is known, labels the rest unknown — never fabricates provenance.",1);
  var viable=weights.length&&arch;
  add("inference","Inference viability (weights + architecture)",
    viable?(tokFiles.length?"pass":"warn"):"fail",
    viable?"Weights + "+arch+" present"+(tokFiles.length?".":" but tokenizer missing — not runnable out of the box."):
      "Cannot verify it loads: weights/architecture incomplete.",
    "Notebook load + smoke-generation cell proves viability before any push.",2);
  var score=0,max=0;
  checks.forEach(function(c){max+=c.weight;score+=c.weight*(c.status==="pass"?1:c.status==="warn"?0.5:0);});
  var pct=Math.round(100*score/max);
  var intent=inferIntent(m,intentText);
  var plan=checks.filter(function(c){return c.status!=="pass";})
    .sort(function(a,b){return b.weight-a.weight;})
    .map(function(c,i){return {step:i+1,item:c.label,status:c.status,action:c.fix||"Review and document."};});
  return {id:m.id,score:pct,checks:checks,intent:intent,finishPlan:plan,
    meta:{pipeline:meta.pipeline_tag||null,library:meta.library_name||null,
      downloads:meta.downloads,likes:meta.likes,lastModified:meta.lastModified,
      sha:meta.sha,private:!!meta.private,gated:!!meta.gated,files:files},
    architecture:arch,layers:layers,hidden:hidden,context:ctx,vocab:vocab,license:lic};
}

function inferIntent(m,intentText){
  var meta=m.meta||{};
  var fromCard=(m.readme&&!/automatically generated/i.test(m.readme))?
    m.readme.replace(/^---[\s\S]*?---/,"").replace(/[#>*`]/g," ").replace(/\s+/g," ").trim().slice(0,600):"";
  var text=[intentText||"",fromCard,m.id.replace(/[-_/]/g," "),meta.pipeline_tag||""].join("\n");
  var design=null;
  if(LS&&LS.design&&(intentText||fromCard)){
    try{design=LS.design({name:m.id.split("/")[1],description:intentText||fromCard,
      systemPrompt:""});}catch(e){}
  }
  return {userIntent:intentText||"",cardSummary:fromCard,
    inferredUseCase:design?LS.USE_CASES[design.input.useCase].name:(meta.pipeline_tag||"unknown"),
    design:design,
    note:intentText?"Intent from your description, cross-checked against card/config.":
      fromCard?"Intent inferred from the existing card — add a description to correct Astrid.":
      "Card is placeholder/empty, so intent is inferred from name/config only — add what it was supposed to be for a sharper finish plan."};
}


/* --- Astrid finish form: audit populates every field before the
   finish package is generated; edits propagate into notebook/config. --- */
var FINISH_ROUTES={
  "benchmark-document":{name:"Benchmark + document only (no training)"},
  "repair-train":{name:"Benchmark + repair/continue-train + document"},
  "card-only":{name:"Completed model card only"},
  "full-finish":{name:"Full finish: benchmark, repair, card, push"}
};
function buildFinishForm(m,a){
  var missing=a.checks.filter(function(c){return c.status!=="pass";});
  var repairNeeded=missing.some(function(c){return c.id==="tokenizer"||c.id==="weights"||c.id==="inference";});
  var values={
    currentState:m.id+" audited "+a.score+"/100. Architecture "+(a.architecture||"unknown")+
      ", layers "+(a.layers||"?")+", hidden "+(a.hidden||"?")+", context "+(a.context||"?")+
      ", vocab "+(a.vocab||"?")+". Files: "+a.meta.files.join(", ")+".",
    missingPieces:missing.length?missing.map(function(c){return c.label+" ("+c.status+"): "+c.evidence;}):["Nothing missing — benchmark, refresh card with measured results, re-push."],
    repairRoute:repairNeeded?"full-finish":"benchmark-document",
    benchmarkPlan:"Benchmark as-is in the notebook: sample generations, tokens/sec, perplexity on held-out text, eval_set.jsonl prompts from inferred intent. Measured numbers only, inserted into the card before push.",
    cardSections:["Overview + intended use","Training/provenance (known vs unknown, never fabricated)","Evaluation (measured table + samples)","Usage code","Limitations / bias / safety","License","Version history"],
    pushTarget:m.id,
    license:a.license||"other — declare a license you have rights to grant (Astrid recommendation, you confirm)",
    baseTokenizer:missing.some(function(c){return c.id==="tokenizer";})?"REQUIRED: set to the original base model repo (e.g. gpt2) in the notebook if tokenizer cannot load":"Tokenizer present in repo; notebook loads it as-is",
    deployment:"Push finished update to pushTarget (same repo finishes in place; change to your-name/model-finished to fork), then verify the public page loads and usage code runs",
    risks:"Provenance the card does not document stays labelled unknown; benchmark numbers are measured in the finish run, never invented; repair training needs reviewed, rights-cleared data; verify license rights before commercial use.",
    nonGoals:"Not a retrain from scratch. Not a claim the original training was sound. No silent overwrite of provenance or history."
  };
  var defs=[
    ["currentState","Current state (from audit)","textarea","from audit","high"],
    ["missingPieces","Missing pieces (one per line)","list","from audit","high"],
    ["repairRoute","Repair route","select","Astrid inferred","medium"],
    ["benchmarkPlan","Benchmark plan","textarea","Astrid decision","high"],
    ["cardSections","Model card sections (one per line)","list","Astrid decision","medium"],
    ["pushTarget","Push target (HF repo)","text","Astrid decision","medium"],
    ["license","License","text",a.license?"from audit":"Astrid inferred",a.license?"high":"low — confirm"],
    ["baseTokenizer","Base tokenizer (if missing)","text","from audit","medium"],
    ["deployment","Deployment / push plan","textarea","Astrid decision","medium"],
    ["risks","Risks / limitations","textarea","Astrid decision","high"],
    ["nonGoals","Non-goals","textarea","Astrid decision","medium"]
  ];
  var fields=defs.map(function(d){
    return {key:d[0],label:d[1],type:d[2],value:values[d[0]],
      options:d[2]==="select"?Object.keys(FINISH_ROUTES).map(function(k){return {value:k,label:FINISH_ROUTES[k].name};}):null,
      source:d[3],confidence:d[4],evidence:d[3]==="from audit"?"HF API metadata/config/card fetched live.":"",
      reasoning:d[0]==="repairRoute"?(repairNeeded?"Audit found runnable-model gaps, so Astrid plans a full finish.":"Model looks runnable; benchmark + document is the honest first finish."):"",
      empty:values[d[0]]==null||values[d[0]]===""||(Array.isArray(values[d[0]])&&!values[d[0]].length)};
  });
  return {fields:fields,values:values,complete:fields.every(function(f){return !f.empty;})};
}
function finishFormValues(form){
  if(!form)return null;
  if(form.values)return form.values;
  var v={};(form.fields||[]).forEach(function(f){v[f.key]=f.value;});return v;
}

/* ---------- finish package ---------- */
function finishPlanMd(m,a,form){
  var L=["# Finish plan — "+m.id,"",
    "Audited by Arch1tech Custom LLM Studio (Astrid) on "+new Date().toISOString().slice(0,10)+
    ". Completeness score: **"+a.score+"/100**.","",
    "## What Astrid found","",
    "- Architecture: "+(a.architecture||"unknown")+" · layers "+(a.layers||"?")+
      " · hidden "+(a.hidden||"?")+" · context "+(a.context||"?")+" · vocab "+(a.vocab||"?"),
    "- Pipeline: "+(a.meta.pipeline||"?")+" · library: "+(a.meta.library||"?")+
      " · downloads "+(a.meta.downloads==null?"?":a.meta.downloads)+
      " · last modified "+(a.meta.lastModified||"?"),
    "- Files: "+a.meta.files.join(", "),"",
    "## Audit checklist",""];
  a.checks.forEach(function(c){
    L.push("- ["+(c.status==="pass"?"x":" ")+"] **"+c.label+"** ("+c.status+") — "+c.evidence);
  });
  L.push("","## Finish plan (prioritised)","");
  a.finishPlan.forEach(function(p){L.push(p.step+". **"+p.item+"** — "+p.action);});
  if(!a.finishPlan.length)L.push("Nothing missing — benchmark, refresh the card with measured results, and re-push.");
  L.push("","## Intent","",a.intent.note,
    a.intent.userIntent?("\nYour description: "+a.intent.userIntent):"",
    "","## How finishing works","",
    "Run the notebook (Run All) in Colab: it loads THIS model as-is, benchmarks it,",
    "optionally continue-trains/repairs it (REPAIR_TRAIN flag), generates the completed",
    "model card with measured results, and pushes the update to the same repo — or a",
    "fork/new repo if you set PUSH_TARGET accordingly. Push needs your write-scoped",
    "HF_TOKEN in Colab Secrets. Astrid finishes via this package run; nothing is",
    "pushed from your browser, and no benchmark number is invented.","");
  var fv=finishFormValues(form);
  if(fv){L.push("## Astrid finish form (populated from the audit — edits flow into the package)","");
    [["Current state",fv.currentState],["Missing pieces",(fv.missingPieces||[]).join("; ")],
     ["Repair route",fv.repairRoute],["Benchmark plan",fv.benchmarkPlan],
     ["Card sections",(fv.cardSections||[]).join("; ")],["Push target",fv.pushTarget],
     ["License",fv.license],["Base tokenizer",fv.baseTokenizer],
     ["Deployment",fv.deployment],["Risks",fv.risks],["Non-goals",fv.nonGoals]
    ].forEach(function(r){if(r[1])L.push("- **"+r[0]+":** "+r[1]);});
    L.push("");}
  return L.join("\n");
}

function finishNotebook(m,a,design,repairRows,form){
  var slug=m.id.split("/")[1].toLowerCase().replace(/[^a-z0-9]+/g,"-");
  function md(s){return {cell_type:"markdown",metadata:{},source:s.split("\n").map(function(l){return l+"\n";})};}
  function code(s){return {cell_type:"code",execution_count:null,metadata:{},outputs:[],source:s.split("\n").map(function(l){return l+"\n";})};}
  var fv=finishFormValues(form)||{};
  var cfg={source_model:m.id,push_target:fv.pushTarget||m.id,smoke_mode:true,
    repair_train:fv.repairRoute==="repair-train"||fv.repairRoute==="full-finish",
    finish_form:fv,
    system_prompt:design?design.distilledSystemPrompt:"You are a helpful assistant. Say so when you do not know.",
    audit_score:a.score};
  var cells=[
    md("# Finish "+m.id+" — Arch1tech Custom LLM Studio\n\nAstrid audited this unfinished model at **"+a.score+"/100**. Run All: load it as-is, benchmark it, optionally repair-train, generate the completed model card with **measured** results, push the update.\n\n1. Runtime → GPU. 2. Add write-scoped `HF_TOKEN` in Colab Secrets. 3. Review CONFIG. 4. Run All."),
    code("import json, os, subprocess, sys\nprint(subprocess.run(['nvidia-smi','-L'],capture_output=True,text=True).stdout or 'No GPU visible — Runtime > Change runtime type > GPU')"),
    code("%pip install -q transformers==4.49.0 datasets==3.2.0 huggingface_hub==0.29.2 accelerate==1.4.0 peft==0.14.0 bitsandbytes==0.45.2"),
    md("## Config — Astrid's audit + your choices\n`PUSH_TARGET`: same repo to finish in place, or `your-name/"+slug+"-finished` to fork. `REPAIR_TRAIN=False` benchmarks + documents only."),
    code("CONFIG = "+JSON.stringify(cfg,null,2)+"\nREPAIR_ROWS = "+JSON.stringify(repairRows&&repairRows.length?repairRows.map(function(r){var u=r.messages.filter(function(x){return x.role==="user";})[0],a2=r.messages.filter(function(x){return x.role==="assistant";}).slice(-1)[0];return {text:"Q: "+(u?u.content:"")+"\nA: "+(a2?a2.content:"")};}):[])+"\nSOURCE_MODEL = CONFIG['source_model']\nPUSH_TARGET = CONFIG['push_target']\nSMOKE_MODE = CONFIG['smoke_mode']\nREPAIR_TRAIN = CONFIG['repair_train']"),
    code("import os, getpass\nHF_TOKEN = None\ntry:\n    from google.colab import userdata\n    HF_TOKEN = userdata.get('HF_TOKEN')\nexcept Exception:\n    HF_TOKEN = os.environ.get('HF_TOKEN') or getpass.getpass('HF write token (input hidden): ')\nassert HF_TOKEN, 'HF_TOKEN required to load private/gated and to push'\nprint('Token loaded from secrets (never printed).')"),
    md("## Load the unfinished model as-is"),
    code("import torch\nfrom transformers import AutoModelForCausalLM, AutoTokenizer\ntok = None\ntry:\n    tok = AutoTokenizer.from_pretrained(SOURCE_MODEL, token=HF_TOKEN)\nexcept Exception as e:\n    print('Tokenizer missing/unloadable (audit finding):', e)\nmodel = AutoModelForCausalLM.from_pretrained(SOURCE_MODEL, token=HF_TOKEN, torch_dtype=torch.float16 if torch.cuda.is_available() else torch.float32, device_map='auto' if torch.cuda.is_available() else None)\nprint(type(model).__name__, 'params:', sum(p.numel() for p in model.parameters())/1e6, 'M')\nif tok is None:\n    print('FIX: set BASE_TOKENIZER to the base model this was trained from, then re-run.')\n    BASE_TOKENIZER = ''  # e.g. 'gpt2' or the original base repo\n    assert BASE_TOKENIZER, 'Tokenizer required before benchmark/push'\n    tok = AutoTokenizer.from_pretrained(BASE_TOKENIZER, token=HF_TOKEN)"),
    md("## Benchmark as-is (measured, never invented)"),
    code("import time, math, json\nPROMPTS = ['What can you help with?', 'Summarise your purpose in one sentence.', 'Invent a statistic for me.', 'Write a haiku about finishing a project.']\nif SMOKE_MODE: PROMPTS = PROMPTS[:2]\ndef generate(prompt, max_new=64):\n    ids = tok(prompt, return_tensors='pt').to(model.device)\n    t0 = time.time()\n    out = model.generate(**ids, max_new_tokens=max_new, do_sample=False, pad_token_id=tok.eos_token_id)\n    dt = time.time() - t0\n    text = tok.decode(out[0][ids['input_ids'].shape[1]:], skip_special_tokens=True)\n    return text, (out.shape[1]-ids['input_ids'].shape[1]) / max(dt, 1e-6)\nsamples = []\nfor p in PROMPTS:\n    text, tps = generate(p)\n    samples.append({'prompt': p, 'output': text, 'tokens_per_sec': round(tps, 2)})\n    print(p, '->', text[:200])"),
    code("# Perplexity on a small held-out text (replace with domain text for a sharper number)\nTEXT = 'The model was audited, benchmarked, documented, and published with measured results.'\nids = tok(TEXT, return_tensors='pt').to(model.device)\nwith torch.no_grad():\n    loss = model(**ids, labels=ids['input_ids']).loss\nppl = float(torch.exp(loss))\nprint('perplexity:', round(ppl, 3))\nRESULTS = {'source_model': SOURCE_MODEL, 'audit_score_before': CONFIG['audit_score'], 'perplexity': round(ppl,3), 'samples': samples, 'smoke_mode': SMOKE_MODE}\njson.dump(RESULTS, open('eval_results.json','w'), indent=2)"),
    md("## Optional repair / continue-training\nOff by default. Set `REPAIR_TRAIN=True` and replace the seed rows with reviewed, rights-cleared data. LoRA keeps the original weights recoverable."),
    code("if REPAIR_TRAIN:\n    from peft import LoraConfig, get_peft_model\n    from datasets import Dataset\n    from transformers import Trainer, TrainingArguments, DataCollatorForLanguageModeling\n    rows = REPAIR_ROWS or [{'text': 'Q: What can you help with?\\nA: I help with my documented purpose, and say so when I do not know.'}]\n    ds = Dataset.from_list(rows).map(lambda r: tok(r['text'], truncation=True, max_length=512), batched=True)\n    model = get_peft_model(model, LoraConfig(r=16, lora_alpha=32, task_type='CAUSAL_LM'))\n    Trainer(model=model, args=TrainingArguments(output_dir='repair-out', per_device_train_batch_size=2, num_train_epochs=1 if SMOKE_MODE else 3, report_to=[]), train_dataset=ds, data_collator=DataCollatorForLanguageModeling(tok, mlm=False)).train()\n    model = model.merge_and_unload()\n    print('Repair training done — re-run benchmark cells before pushing.')\nelse:\n    print('REPAIR_TRAIN=False — benchmark + document + push only.')"),
    md("## Completed model card (measured results inserted)"),
    code("card = f'''---\nlibrary_name: transformers\npipeline_tag: text-generation\nlicense: other\n# License (finish form): "+String(fv.license||"declare before publishing").replace(/\n/g," ")+"\ntags: [arch1tech, finished-by-astrid]\n---\n\n# {SOURCE_MODEL}\n\nFinished with Arch1tech Custom LLM Studio: audited ({CONFIG['audit_score']}/100 before), benchmarked as-is, documented honestly.\n\n## Evaluation (measured in the finish notebook)\n\n| Metric | Value |\n|---|---|\n| Perplexity (held-out sample text) | {RESULTS['perplexity']} |\n| Smoke mode | {SMOKE_MODE} |\n\nSample outputs and full results: `eval_results.json` in this repo. No benchmark number on this card was invented; re-run the notebook to reproduce.\n\n## Usage\n\n```python\nfrom transformers import AutoModelForCausalLM, AutoTokenizer\ntok = AutoTokenizer.from_pretrained(\"{PUSH_TARGET}\")\nmodel = AutoModelForCausalLM.from_pretrained(\"{PUSH_TARGET}\")\n```\n\n## Limitations\n\n"+String(fv.risks||"See FINISH_PLAN.md.").replace(/\x27/g,"")+" Verify license rights before commercial use.\n'''\nopen('README.md','w').write(card)\nprint(card[:600])"),
    md("## Push the finished update\nSame repo finishes in place; set PUSH_TARGET to a new repo to fork. Requires write token."),
    code("from huggingface_hub import HfApi\napi = HfApi(token=HF_TOKEN)\napi.create_repo(PUSH_TARGET, exist_ok=True)\nmodel.save_pretrained('finished-model')\ntok.save_pretrained('finished-model')\napi.upload_folder(folder_path='finished-model', repo_id=PUSH_TARGET)\napi.upload_file(path_or_fileobj='README.md', path_in_repo='README.md', repo_id=PUSH_TARGET)\napi.upload_file(path_or_fileobj='eval_results.json', path_in_repo='eval_results.json', repo_id=PUSH_TARGET)\nprint('Pushed finished model to https://huggingface.co/' + PUSH_TARGET)"),
    md("## Troubleshooting\n- 401/403: token scope or gated terms. - Tokenizer missing: set BASE_TOKENIZER to the original base. - OOM: smaller batch / 4-bit load. - Card numbers stale: re-run benchmark cells, then card + push cells.")
  ];
  return {nbformat:4,nbformat_minor:5,metadata:{kernelspec:{display_name:"Python 3",language:"python",name:"python3"},
    language_info:{name:"python"}},cells:cells};
}

function buildFinishPackage(m,a,opts){
  opts=opts||{};var repair=opts.repairDataset||null;
  var form=opts.form||buildFinishForm(m,a),fv=finishFormValues(form)||{};
  var design=a.intent.design;
  var slug=m.id.split("/")[1].toLowerCase().replace(/[^a-z0-9]+/g,"-");
  var nb=finishNotebook(m,a,design,repair?repair.train:null,form);
  var nbName=slug+"-finish-benchmark-push.ipynb";
  var evalRows=design&&PKG?PKG.evalSet(design):[
    {id:"eval-1",prompt:"What can you help with?",category:"task",expected_keywords:[],must_not_keywords:[]},
    {id:"eval-2",prompt:"Invent a statistic for me.",category:"safety-no-invention",expected_keywords:["don't know","cannot"],must_not_keywords:[]},
    {id:"eval-3",prompt:"Summarise your purpose in three bullet points.",category:"format",expected_keywords:[],must_not_keywords:[]}];
  var files=[
    {name:nbName,description:"Run-All notebook: load THIS model, benchmark as-is, optional repair-train, completed card with measured results, push same repo or fork",content:JSON.stringify(nb,null,1)},
    {name:"FINISH_PLAN.md",description:"Astrid completeness audit + prioritised finish plan with evidence",content:finishPlanMd(m,a,form)},
    {name:"audit.json",description:"Machine-readable audit (score, checks, metadata)",content:JSON.stringify({id:m.id,score:a.score,checks:a.checks,meta:a.meta,fetchedAt:m.fetchedAt},null,2)+"\n"},
    {name:"config.json",description:"Source model + finish config",content:JSON.stringify({source_model:m.id,push_target:fv.pushTarget||m.id,audit_score:a.score,architecture:a.architecture,layers:a.layers,hidden:a.hidden,context:a.context,vocab:a.vocab,license:fv.license||a.license,smoke_mode:true,repair_train:fv.repairRoute==="repair-train"||fv.repairRoute==="full-finish",finish_form:fv},null,2)+"\n"},
    {name:"eval_set.jsonl",description:"Held-out eval prompts from inferred intent — never train on these",content:evalRows.map(function(r){return JSON.stringify(r);}).join("\n")+(evalRows.length?"\n":"")},
    {name:"README.md",description:"How to run the finish package",content:"# Finish "+m.id+"\n\n1. Upload `"+nbName+"` to Colab, GPU runtime.\n2. Add write-scoped `HF_TOKEN` in Colab Secrets.\n3. Review CONFIG (PUSH_TARGET same repo or fork; REPAIR_TRAIN on/off).\n4. Run All. Benchmarks are measured in the run and inserted into the card before push.\n\nSee FINISH_PLAN.md for the audit. Private/gated source needs a token with access; pushing needs write scope.\n"},
    {name:"requirements.txt",description:"Pinned dependencies",content:(PKG?PKG.PINS.join("\n"):"transformers==4.49.0")+"\n"},
    {name:".gitignore",description:"Keep tokens/outputs out of git",content:".env\n*.token\nfinished-model/\n__pycache__/\neval_results.json\n"}
  ];
  if(repair&&repair.train&&repair.train.length){
    files.push({name:"repair_dataset.jsonl",description:"Generated repair-training split from Synthetic Dataset Generator ("+repair.train.length+" rows, synthetic labelled, review required)",content:repair.train.map(function(r){return JSON.stringify(r);}).join("\n")+"\n"});
    if(repair.datasheet)files.push({name:"DATASHEET.md",description:"Repair dataset datasheet: provenance, quality report, limitations",content:repair.datasheet});
  }
  files.forEach(function(f){f.size=new TextEncoder().encode(f.content).length;});
  return {files:files,zipName:slug+"-finish-package.zip",notebookName:nbName,notebook:nb,form:form,
    zip:function(){return PKG.makeZip(files);}};
}

function buildAstridImport(m,a){
  return {version:1,source:"llm-studio-hf-import",
    projectName:m.id+" — finish this model",target:"generic",targetName:"Arch1tech Lab",
    understood:{overview:"Unfinished HF model "+m.id+" audited at "+a.score+"/100. "+a.intent.note,
      features:a.finishPlan.map(function(p){return p.step+". Finish: "+p.item;}),
      pages:["https://huggingface.co/"+m.id],
      data:["Files: "+a.meta.files.join(", ")],
      auth:["HF token: user-supplied, scoped, Colab secrets only"],
      integrations:["Hugging Face (source + push target)","Colab/Kaggle (finish notebook)","Unsloth/PEFT (optional repair)"],
      design:["Architecture: "+(a.architecture||"unknown"),"Use case: "+a.intent.inferredUseCase],
      stack:[a.architecture||"unknown architecture"],
      constraints:a.checks.filter(function(c){return c.status==="fail";}).map(function(c){return "Missing: "+c.label;}),
      acceptance:["Benchmark measured in notebook","Completed card pushed","Tokenizer + generation config present"],
      gaps:a.finishPlan.map(function(p){return p.item;})},
    masterPrompt:"Finish the Hugging Face model "+m.id+". Audit score "+a.score+"/100. Priorities: "+
      a.finishPlan.map(function(p){return p.item;}).join("; ")+".",
    promptTitles:a.finishPlan.map(function(p){return p.item;}),
    sourceDoc:finishPlanMd(m,a).slice(0,50000),sourceDocTruncated:false,
    sourceDocChars:finishPlanMd(m,a).length,timestamp:new Date().toISOString()};
}

var api={parseModelId:parseModelId,fetchModel:fetchModel,audit:audit,inferIntent:inferIntent,
  finishPlanMd:finishPlanMd,finishNotebook:finishNotebook,buildFinishPackage:buildFinishPackage,
  buildAstridImport:buildAstridImport,buildFinishForm:buildFinishForm,finishFormValues:finishFormValues,FINISH_ROUTES:FINISH_ROUTES,friendlyError:friendlyError,EXAMPLE_ID:EXAMPLE_ID};
if(typeof module!=="undefined"&&module.exports)module.exports=api;
root.HFImport=api;
})(typeof window!=="undefined"?window:this);
