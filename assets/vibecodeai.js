/* VibeCodeAI — local design-doc parser + builder prompt-pack generator.
   No API key, no network. Extraction, not magic. */
(function (root) {
  "use strict";
  function clean(s){return String(s||"").replace(/\*\*/g,"").replace(/`/g,"").replace(/\s+/g," ").trim();}
  function uniq(a){var seen={},out=[];a.forEach(function(x){x=clean(x);var k=x.toLowerCase();if(x&&!seen[k]){seen[k]=1;out.push(x);}});return out;}
  function bullets(lines){return lines.filter(function(l){return /^\s*(?:[-*+]|\d+[.)])\s+/.test(l);}).map(function(l){return clean(l.replace(/^\s*(?:[-*+]|\d+[.)])\s+/,""));});}
  function paras(lines){return lines.filter(function(l){return l.trim()&&!/^\s*(?:[-*+]|\d+[.)]|#|\|)/.test(l);}).map(clean);}

  var CATS=[
    ["features",/feature|functional|capabilit|requirement|user stor|use case|scope of work|what it does|the flow|how it works|workflow|core pillars|modules?|categories|claim types|badge|embed|key features/i],
    ["pages",/\bpages?\b|\bscreens?\b|\broutes?\b|\bviews?\b|navigation|sitemap|ui flow|user flow/i],
    ["data",/data model|database|schema|entit|table|collection|fields/i],
    ["auth",/auth|login|sign[- ]?in|role|permission|account|user type/i],
    ["integrations",/integration|api|third[- ]party|external service|webhook/i],
    ["design",/design|brand|visual|ui\/ux|style|color|colour|typography|theme/i],
    ["stack",/tech stack|technology|stack|architecture|framework|hosting|deploy/i],
    ["constraints",/constraint|non[- ]goal|out of scope|limitation|must not|never|rule|safety|accuracy|guardrail/i],
    ["acceptance",/acceptance|success criteria|definition of done|test|qa|validation|kill criteria|unknowns to measure/i],
    ["overview",/overview|purpose|summary|introduction|problem|vision|goal|about|product|positioning/i]
  ];
  function catOf(h){for(var i=0;i<CATS.length;i++)if(CATS[i][1].test(h))return CATS[i][0];return null;}

  function parseDoc(text){
    text=String(text||"").replace(/\r\n?/g,"\n");
    var lines=text.split("\n"), sections=[], cur={heading:"",level:0,lines:[]};
    lines.forEach(function(l){
      var m=l.match(/^(#{1,6})\s+(.+)/)||l.match(/^\*\*([^*]{3,80})\*\*:?\s*$/)||l.match(/^([A-Z][A-Z0-9 /&\-]{3,60}):\s*$/);
      if(m){sections.push(cur);cur={heading:clean(m[2]||m[1]),level:(m[1]&&m[1][0]==="#")?m[1].length:2,lines:[]};}
      else cur.lines.push(l);
    });
    sections.push(cur);
    var out={title:"",overview:"",features:[],pages:[],data:[],auth:[],integrations:[],design:[],stack:[],constraints:[],acceptance:[],gaps:[]};
    var firstH1=sections.filter(function(s){return s.level===1&&s.heading;})[0];
    if(firstH1)out.title=firstH1.heading.replace(/^(technical design document|tdd|prd|system prompt|design doc(ument)?)\s*[:\-—]\s*/i,"");
    sections.forEach(function(s){
      var cat=s.heading?catOf(s.heading):null, b=bullets(s.lines), p=paras(s.lines);
      if(s.level>=3&&s.heading){ /* subheading = named item under parent context; keep as feature candidate */
        out.features.push(s.heading+(p[0]?": "+p[0]:"")); }
      if(!cat){
        if(s.level===2&&s.heading&&!/who it|tiers|pricing|growth|unknowns|roadmap|contribut|licen[cs]e|credits|getting started|installation|documentation|stripe|payment links|how leads|traffic|publish|site pages/i.test(s.heading)){
          var fb=b.length?b:p.slice(0,3);
          fb.forEach(function(x){out.features.push(s.heading+": "+x);});
        }
        return;
      }
      if(cat==="overview"){if(!out.overview)out.overview=p.join(" ");out.features=out.features.concat([]);}
      else if(cat==="data"){
        s.lines.forEach(function(l){
          var t=l.match(/^\s*\|\s*([^|]+)\|\s*([^|]*)\|/);
          if(t&&!/^[-: ]+$/.test(t[1])&&!/entity|table|model|name/i.test(t[1]))out.data.push(clean(t[1])+(clean(t[2])?" — "+clean(t[2]):""));
          var e=l.match(/^\s*(?:[-*+]\s*)?\**([A-Z][A-Za-z0-9_ ]{1,40})\**\s*[:—-]\s*(.+)$/);
          if(e&&/,/.test(e[2]))out.data.push(clean(e[1])+" — "+clean(e[2]));
        });
        out.data=out.data.concat(b.filter(function(x){var n=x.split(/[:—-]/)[0].trim().toLowerCase();return !out.data.some(function(y){return y.toLowerCase().indexOf(n)===0;});}));
      }
      else out[cat]=out[cat].concat(b.length?b:p);
    });
    if(!out.overview){var pre=sections.filter(function(s){return !s.heading;})[0];if(pre)out.overview=paras(pre.lines).join(" ");}
    if(!out.overview){var any=sections.filter(function(s){return paras(s.lines).length;})[0];if(any)out.overview=paras(any.lines)[0]||"";}
    /* keyword scans across whole doc */
    var INTEG=["Stripe","Supabase","Firebase","Google Maps","Twilio","SendGrid","Resend","OpenAI","Groq","Hugging Face","GitHub","Google Calendar","Slack","Discord","Instagram","Facebook","Shopify","PayPal","Cloudinary","Mapbox","Algolia","PostHog","Sentry","REST API","GraphQL","webhooks","email notifications","push notifications","SMS","file uploads","image uploads"];
    INTEG.forEach(function(k){if(new RegExp(k.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),"i").test(text)&&!out.integrations.some(function(x){return x.toLowerCase().indexOf(k.toLowerCase())>=0;}))out.integrations.push(k);});
    var STACK=["React","Next.js","Vue","Angular","Svelte","Tailwind","shadcn","TypeScript","Node.js","Express","Postgres","PostgreSQL","MySQL","MongoDB","SQLite","Supabase","Firebase","Vercel","Netlify","React Native","Flutter","Python","FastAPI","Django","Rails","Laravel","WordPress"];
    STACK.forEach(function(k){if(new RegExp("\\b"+k.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"\\b","i").test(text))out.stack.push(k);});
    (text.match(/(?:^|\s)(\/[a-z0-9][a-z0-9\-\/]*)/gi)||[]).forEach(function(r){out.pages.push(clean(r));});
    var hex=uniq(text.match(/#[0-9a-fA-F]{6}\b/g)||[]);
    if(hex.length&&out.design.join(" ").indexOf(hex[0])<0)out.design.push("Colors: "+hex.join(", "));
    var fonts=text.match(/(?:font|typeface|typography)[:\s]+([A-Z][A-Za-z ]{2,30})/gi)||[];
    fonts.forEach(function(f){if(!out.design.some(function(x){return /font/i.test(x);}))out.design.push(clean(f));});
    lines.forEach(function(l){
      var dm=l.match(/^\s*(?:[-*+]\s*)?Design:\s*(.+)$/i); if(dm)out.design.push(clean(dm[1]));
      var cm=l.match(/^\s*(?:[-*+]\s*)?(?:Technical rules|Do NOT build|Constraints|Non-goals):\s*(.+)$/i); if(cm)out.constraints.push(clean(cm[1]));
    });
    if(/no (?:accounts?|login|sign[- ]?in)\b/i.test(text))out.auth.push("No accounts / no login specified in the document.");
    else if(!out.auth.length&&/log ?in|sign ?up|sign ?in|account|password|magic link|oauth/i.test(text))out.auth.push("Accounts / sign-in mentioned in the document (details not specified).");
    if(!out.title){var l0=lines.filter(function(l){return l.trim();})[0]||"";out.title=clean(l0).slice(0,80);}
    ["features","pages","data","auth","integrations","design","stack","constraints","acceptance"].forEach(function(k){out[k]=uniq(out[k]).slice(0,40);});
    if(!out.features.length)out.gaps.push("No feature list found — add a Features section with bullets, or edit the understood panel below.");
    if(!out.pages.length)out.gaps.push("No pages/screens found — the builder will invent navigation. List your screens.");
    if(!out.data.length)out.gaps.push("No data model found — name your entities and fields (e.g. Booking: id, customer, date, status).");
    if(!out.auth.length)out.gaps.push("Auth/roles not specified — say who signs in and what each role can do, or state 'no accounts'.");
    if(!out.design.length)out.gaps.push("No design/branding direction — add colors, fonts, mood, or a reference product.");
    if(!out.acceptance.length)out.gaps.push("No acceptance criteria — add a checklist for what 'done' means.");
    if(!out.overview)out.gaps.push("No overview/purpose paragraph found.");
    return out;
  }

  var TARGETS={
    lovable:{name:"Lovable",stack:"Build with React, Vite, TypeScript, Tailwind CSS and shadcn/ui. Use Supabase for database, auth and storage. Keep components small and named by feature. Use React Router for pages.",
      notes:"Lovable works best one clear change per prompt. After each prompt, check the preview before sending the next. If it edits the wrong file, name the exact page/component in your follow-up."},
    bolt:{name:"Bolt.new",stack:"Scaffold a complete, runnable full-stack app in one project. Prefer React + Vite + TypeScript + Tailwind on the front end with a simple backend/API layer and a real database connection (Supabase or SQLite) — no mock-only data layer. Make sure `npm run dev` works with no manual fixes.",
      notes:"Bolt can scaffold a lot at once, which is exactly how it breaks. Send the sequenced prompts in order and let each finish. If the terminal shows errors, paste the exact error into the fix-it prompt."},
    v0:{name:"v0",stack:"Build with Next.js (App Router), TypeScript, Tailwind CSS and shadcn/ui components. Focus on polished, production-quality UI first; wire data with server actions / route handlers and Supabase where persistence is needed. Every screen must look finished at mobile and desktop widths.",
      notes:"v0 is strongest on UI. Generate screen by screen, then ask it to wire the data. Export to a repo early so you own the code."},
    cursor:{name:"Cursor",stack:"Work in this repo file by file. First read the existing structure and match its conventions. Use TypeScript throughout, Tailwind for styling, and keep a short ARCHITECTURE.md updated as you go. Before writing code for each step, list the files you will create or change; after, run the build/tests and fix what breaks.",
      notes:"Cursor needs repo context: keep the master prompt as a project rule / README in the repo, then send the sequenced prompts one at a time in Agent mode. Review diffs before accepting."},
    replit:{name:"Replit",stack:"Build a runnable web app that starts with one Run button press: React + Vite + TypeScript + Tailwind front end, a small Node/Express API if needed, and Replit Database or Supabase for persistence. No manual setup steps for the user.",
      notes:"Replit Agent does best with one feature per prompt and frequent runs. Use checkpoints before big changes so you can roll back."},
    generic:{name:"your AI builder",stack:"Use a modern, mainstream stack you can deploy anywhere: React + TypeScript + Tailwind front end, a managed Postgres (e.g. Supabase) for data and auth, and environment variables for every secret — never hard-code keys.",
      notes:"Send prompts in order, verify after each, and keep the master prompt at the top of the thread so context is never lost."}
  };

  function list(title,items,fallback){return title+"\n"+(items&&items.length?items.map(function(x){return "- "+x;}).join("\n"):"- "+fallback);}
  function recap(d,name){return "Context recap (do not lose this): We are building "+name+". "+(d.overview||"")+" Core features: "+(d.features.slice(0,6).join("; ")||"see master prompt")+".";}

  function buildPack(d,opts){
    opts=opts||{};var t=TARGETS[opts.target]||TARGETS.generic;
    var name=opts.projectName||d.title||"My App";
    var guard=opts.guardrails!==false, mobile=opts.mobileFirst!==false;
    var guardText=guard?"\n\nHonesty guardrails (non-negotiable):\n- Do not invent fake metrics, testimonials, customer logos, reviews, or user counts.\n- Any example/seed data must be visibly labelled \"Example\".\n- Do not claim features work that are stubs; label coming-soon items honestly.\n- Never hard-code API keys or secrets; use environment variables.\n- Empty states must say what to do next, not fake content.":"";
    var mobileText=mobile?"\n- Mobile-first: design for a phone screen first, then scale up. Test at 390px width; no horizontal scrolling, tap targets at least 44px.":"";
    var master="You are a senior product engineer building \""+name+"\" in "+t.name+". Build the real thing, not a demo shell.\n\n"+
      "PRODUCT\n"+(d.overview||"(Describe the product purpose here.)")+"\n\n"+
      "STACK & RULES\n"+t.stack+mobileText+"\n- Accessible: semantic HTML, labels on every input, visible focus states, sufficient contrast.\n- Handle loading, empty and error states on every screen.\n- Validate all form input; show plain-language errors.\n\n"+
      list("FEATURES (build all of these)",d.features,"(list features)")+"\n\n"+
      list("PAGES / SCREENS",d.pages,"Derive sensible pages from the features and list them back to me before building.")+"\n\n"+
      list("DATA MODEL",d.data,"Propose entities and fields from the features and show me the schema before creating tables.")+"\n\n"+
      list("AUTH & ROLES",d.auth,"No accounts unless a feature requires them; if unsure, ask.")+"\n\n"+
      list("INTEGRATIONS",d.integrations,"None specified. Do not add third-party services without asking.")+"\n\n"+
      list("DESIGN SYSTEM",d.design,"Clean, modern, one accent color, generous spacing, no stock-photo clichés.")+"\n\n"+
      list("CONSTRAINTS / NON-GOALS",d.constraints,"Keep scope to this document. Do not add unrelated features.")+"\n\n"+
      list("ACCEPTANCE CHECKLIST (all must pass)",d.acceptance,"Every feature above works end to end on mobile and desktop with no console errors.")+
      guardText+"\n\nStart with Prompt 1 below. After each step, tell me exactly what you built, what to click to verify it, and anything you stubbed or skipped — honestly.";
    var prompts=[{id:"master",title:"Master prompt — paste this first in "+t.name,body:master}];
    if(opts.mode!=="single"){
      var seq=[
        ["Prompt 1 — Scaffold + design system","Scaffold the project and design system only. Set up routing for these pages: "+(d.pages.join(", ")||"derive from features")+". Apply this design direction: "+(d.design.join("; ")||"clean modern, one accent")+". Build the app shell (header/nav, footer, empty page placeholders with real headings)"+(mobile?", mobile-first":"")+". No feature logic yet. Verify: every route loads, nav works on a phone width, no console errors."],
        ["Prompt 2 — Data model + auth","Create the data layer and accounts. Entities: "+(d.data.join(" | ")||"propose schema first, then create it")+". Auth and roles: "+(d.auth.join("; ")||"only if required")+". Add row-level security / ownership rules so users only see their own data. Seed only clearly-labelled Example data. Verify: sign up, sign in, sign out, and confirm one user cannot see another user's records."]
      ];
      var feats=d.features.length?d.features:["the core feature from the master prompt"];
      var chunk=feats.length>6?3:2, n=3;
      for(var i=0;i<feats.length;i+=chunk){
        seq.push(["Prompt "+(n++)+" — Build: "+feats.slice(i,i+chunk).join(" + ").slice(0,70),
          "Build these features completely, wired to the real data layer (no mock arrays):\n"+feats.slice(i,i+chunk).map(function(f){return "- "+f;}).join("\n")+"\nInclude create/read/update/delete where the feature implies it, form validation, loading/empty/error states"+(mobile?", and a phone-width layout":"")+". Verify each feature end to end and tell me the exact clicks to test it."]);
      }
      seq.push(["Prompt "+(n++)+" — Integrations","Wire these integrations: "+(d.integrations.join(", ")||"none specified — skip this step and say so")+". Keys go in environment variables with a clear setup note telling me exactly where to paste each key. If a key is missing, the app must show an honest 'not connected yet' state, never fake success. Verify with a real test action and show me the result."]);
      seq.push(["Prompt "+(n++)+" — Polish, responsive, accessibility","Polish pass only, no new features: consistent spacing/typography, "+(mobile?"mobile layout at 390px, ":"")+"tablet and desktop layouts, keyboard navigation, focus states, alt text, form labels, empty states with next actions, and remove any placeholder/lorem/fake content. Verify: no horizontal scroll on mobile, every button does something real or is removed."]);
      seq.push(["Prompt "+(n++)+" — Test, fix, deploy checklist","Final pass. Walk the acceptance checklist item by item:\n"+(d.acceptance.length?d.acceptance.map(function(a){return "- "+a;}).join("\n"):"- Every feature works end to end; no console errors.")+"\nFix everything that fails. Then give me: (1) the deploy steps in order, (2) every environment variable I must set and where to get it, (3) what is stubbed or not done, honestly. Do not declare done while anything on the checklist fails."]);
      seq.forEach(function(s,i){prompts.push({id:"seq"+(i+1),title:s[0],body:recap(d,name)+"\n\n"+s[1]+guardText});});
    }
    var fix=[
      ["Fix-it — Auth loop / redirect error","Sign-in is looping / failing with a redirect error. Do not rebuild auth from scratch. Check, in order: (1) the auth redirect/site URL matches the live domain exactly (not a preview URL), (2) the callback route exists, (3) session persistence settings, (4) protected-route logic isn't bouncing signed-in users. Tell me which one it was, fix only that, and verify sign up → sign in → refresh → still signed in."],
      ["Fix-it — Blank page / white screen","The app shows a blank page. Find the actual runtime error first (console + build output), name the file and line, and fix the root cause — do not paper over it with try/catch everywhere. Common causes: a bad import, an undefined variable, a route that doesn't exist. Verify the page renders and the console is clean."],
      ["Fix-it — Build / deploy error","The build/deploy is failing. Paste-back rule: read the exact error, fix that specific cause, rebuild. Do not downgrade or remove features to make it pass. Check environment variables are set in the deploy target, not just locally. Verify a clean production build."],
      ["Fix-it — Mobile layout broken","On a phone the layout breaks (overflow / overlap / tiny tap targets). Fix responsive CSS only: no horizontal scrolling at 390px, tap targets ≥44px, text readable without zoom, nav usable one-handed. Do not change desktop layout or feature logic. Verify at 390px and desktop widths."]
    ];
    fix.forEach(function(f,i){prompts.push({id:"fix"+(i+1),title:f[0],body:recap(d,name)+"\n\n"+f[1]+"\n\nIf this stays stuck after two honest attempts, that's a Launch Medic job: free diagnosis inside Arch1tech, fixed price confirmed before any payment."});});
    return {projectName:name,target:opts.target||"generic",targetName:t.name,notes:t.notes,prompts:prompts};
  }

  function packToMarkdown(pack,d){
    var s="# "+pack.projectName+" — VibeCodeAI prompt pack for "+pack.targetName+"\n\nGenerated by Arch1tech VibeCodeAI (local parser beta). "+pack.notes+"\n\n";
    if(d&&d.gaps&&d.gaps.length)s+="## Gaps VibeCodeAI flagged\n"+d.gaps.map(function(g){return "- "+g;}).join("\n")+"\n\n";
    pack.prompts.forEach(function(p){s+="## "+p.title+"\n\n```text\n"+p.body+"\n```\n\n";});
    return s;
  }


  /* --- Direct import into Astrid (localStorage handoff, no API key) --- */
  var ASTRID_IMPORT_KEY="arch1tech_astrid_import";
  var SOURCE_CAP=50000;
  function buildAstridImport(d,pack,sourceText,opts){
    opts=opts||{};d=d||{};pack=pack||{};
    var src=String(sourceText||"");
    var understood={};
    ["overview","features","pages","data","auth","integrations","design","stack","constraints","acceptance","gaps"].forEach(function(k){
      understood[k]=k==="overview"?String(d[k]||""):(d[k]||[]).slice();
    });
    var prompts=pack.prompts||[];
    return {
      version:1,source:opts.source||"vibecodeai",
      projectName:pack.projectName||opts.projectName||d.title||"Imported project",
      target:pack.target||opts.target||"generic",
      targetName:pack.targetName||(TARGETS[opts.target]||TARGETS.generic).name,
      understood:understood,
      masterPrompt:prompts.length?prompts[0].body:"",
      promptTitles:prompts.map(function(x){return x.title;}),
      sourceDoc:src.slice(0,SOURCE_CAP),
      sourceDocTruncated:src.length>SOURCE_CAP,
      sourceDocChars:src.length,
      timestamp:new Date().toISOString()
    };
  }
  function briefList(label,items){return items&&items.length?label+": "+items.join("; ")+".":"";}
  function missionBrief(payload){
    var u=(payload&&payload.understood)||{};
    var parts=["Build me an agent plan for \""+(payload.projectName||"this project")+"\" from my imported design document (target builder: "+(payload.targetName||"generic")+")."];
    if(u.overview)parts.push("Overview: "+u.overview);
    parts.push(briefList("Features",u.features));
    parts.push(briefList("Pages/screens",u.pages));
    parts.push(briefList("Data model",u.data));
    parts.push(briefList("Auth/roles",u.auth));
    parts.push(briefList("Integrations",u.integrations));
    parts.push(briefList("Design",u.design));
    parts.push(briefList("Constraints",u.constraints));
    parts.push(briefList("Acceptance criteria",u.acceptance));
    if(u.gaps&&u.gaps.length)parts.push("Gaps VibeCodeAI flagged (ask me or propose defaults, do not invent silently): "+u.gaps.join(" "));
    parts.push("Refine this into a buildable agent plan: pipeline, build order using the VibeCodeAI prompt sequence, permissions, and what to verify at each step. Honest labels only — no fake metrics, example data labelled.");
    return parts.filter(Boolean).join("\n\n");
  }
  function blueprintFromImport(payload,opts){
    opts=opts||{};var u=(payload&&payload.understood)||{};
    function sec(title,items,fallback){return title+"\n"+(items&&items.length?items.map(function(x,i){return (i+1)+". "+x;}).join("\n"):"- "+fallback);}
    var lines=[];
    lines.push((opts.mode||"Mission")+" blueprint for \""+(payload.projectName||"Imported project")+"\" (imported from VibeCodeAI, local generator)");
    lines.push("");
    lines.push("Goal: "+(u.overview||"Build "+(payload.projectName||"the imported project")+" from the imported design document."));
    lines.push("Target builder: "+(payload.targetName||"generic")+" — VibeCodeAI prompt pack is ready to paste there.");
    if(opts.permissions)lines.push("Permissions granted: "+opts.permissions);
    if(opts.model)lines.push("Model selected: "+opts.model);
    lines.push("");
    lines.push("Pipeline: INPUT (user request / form) → MEMORY (data model below) → LOGIC (features + rules) → ACTION (integrations, human approval where uncertain) → OUTPUT (pages/screens below, reviewable result with trace)");
    lines.push("");
    lines.push(sec("Features to build (from your document)",u.features,"No features extracted — add them in VibeCodeAI's understood panel and re-import."));
    lines.push("");
    lines.push(sec("Pages / screens (OUTPUT surface)",u.pages,"Derive pages from the features and confirm before building."));
    lines.push("");
    lines.push(sec("Data model (MEMORY)",u.data,"No entities extracted — propose a schema and confirm before creating tables."));
    lines.push("");
    lines.push(sec("Auth & roles (permission boundary)",u.auth,"Not specified — decide who signs in before building account features."));
    lines.push("");
    lines.push(sec("Integrations (ACTION layer)",u.integrations,"None specified — do not add third-party services without asking. Keys via environment variables only."));
    if(u.design&&u.design.length){lines.push("");lines.push(sec("Design direction",u.design,""));}
    if(u.constraints&&u.constraints.length){lines.push("");lines.push(sec("Constraints / non-goals (hard rules)",u.constraints,""));}
    lines.push("");
    lines.push("Build order (VibeCodeAI prompt sequence):");
    (payload.promptTitles&&payload.promptTitles.length?payload.promptTitles:["Master prompt"]).forEach(function(t,i){lines.push((i+1)+". "+t);});
    lines.push("");
    lines.push(sec("Verify before calling it done (acceptance criteria)",u.acceptance,"Every feature above works end to end on mobile and desktop with no console errors."));
    if(u.gaps&&u.gaps.length){lines.push("");lines.push(sec("Gaps to resolve first (flagged by VibeCodeAI)",u.gaps,""));}
    lines.push("");
    lines.push("Next: save this to My Agents, paste the master prompt into "+(payload.targetName||"your builder")+", or ask me to refine any section. This is a blueprint from your document, not a deployed autonomous agent.");
    return lines.join("\n");
  }

  var api={parseDoc:parseDoc,buildPack:buildPack,packToMarkdown:packToMarkdown,TARGETS:TARGETS,ASTRID_IMPORT_KEY:ASTRID_IMPORT_KEY,buildAstridImport:buildAstridImport,missionBrief:missionBrief,blueprintFromImport:blueprintFromImport};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  root.VibeCodeAI=api;
})(typeof window!=="undefined"?window:this);
