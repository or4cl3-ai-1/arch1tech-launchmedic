/* VibeCodeAI — Astrid synthesis engine.
   Input (a one-line description OR a full design doc) is READ and turned into a
   complete product spec form Astrid fills out: pitch, user, problem, journey,
   feature specs, screens, components, entities, auth, integrations, design,
   tech decisions, constraints, non-goals, acceptance tests, build order.
   Prompts are generated FROM THE FORM, never by bracketing the raw input.
   An overlap guard rewrites any 8+ word verbatim run from the input.
   Local synthesis, no API key, no network. */
(function (root) {
  "use strict";
  function clean(s){return String(s||"").replace(/\*\*/g,"").replace(/`/g,"").replace(/\s+/g," ").trim();}
  function uniq(a){var seen={},out=[];a.forEach(function(x){x=clean(x);var k=x.toLowerCase();if(x&&!seen[k]){seen[k]=1;out.push(x);}});return out;}
  function bullets(lines){return lines.filter(function(l){return /^\s*(?:[-*+]|\d+[.)])\s+/.test(l);}).map(function(l){return clean(l.replace(/^\s*(?:[-*+]|\d+[.)])\s+/,""));});}
  function paras(lines){return lines.filter(function(l){return l.trim()&&!/^\s*(?:[-*+]|\d+[.)]|#|\|)/.test(l);}).map(clean);}
  function cap(s){s=clean(s);return s?s.charAt(0).toUpperCase()+s.slice(1):s;}
  function titleCase(s){return clean(s).replace(/\b\w/g,function(c){return c.toUpperCase();});}
  function words(s){return String(s||"").toLowerCase().match(/[a-z0-9]+(?:_[a-z0-9]+)*/g)||[];}

  /* ---------- paraphrase: synonym substitution so synthesis speaks in new words ---------- */
  var SYN={browse:"explore",upcoming:"scheduled",remaining:"left",book:"reserve",booking:"reservation",bookings:"reservations",
    pay:"settle",payment:"checkout",payments:"checkout",card:"bank-card",digital:"electronic",signing:"signature",
    dashboard:"workspace",manage:"run",create:"add",view:"see",list:"collection",lists:"collections",show:"display",
    shows:"displays",customer:"client",customers:"clients",guide:"leader",guides:"leaders",
    hike:"outing",hikes:"outings",hiker:"guest",hikers:"guests",seats:"places",seat:"place",capacity:"group limit",
    reminder:"nudge",reminders:"nudges",confirmation:"receipt",email:"message",emails:"messages",check:"verify",
    claim:"assertion",claims:"assertions",evidence:"sourcing",report:"dossier",reports:"dossiers",grade:"score",
    grades:"scores",verdict:"ruling",verdicts:"rulings",source:"reference",sources:"references",public:"open",
    paste:"drop in",track:"log",tracking:"logging",schedule:"timetable",
    schedules:"timetables",feeding:"meal",feed:"meal",owner:"caretaker",owners:"caretakers",app:"tool",
    feature:"capability",features:"capabilities",build:"ship",building:"shipping",complete:"finish",fast:"quick",
    simple:"straightforward",easy:"effortless",small:"compact",large:"sizeable",daily:"each day",weekly:"each week",
    send:"deliver",sends:"delivers",receive:"get",add:"include",adds:"includes",remove:"drop",delete:"erase",
    edit:"revise",update:"refresh",search:"find",filter:"narrow",sort:"order",download:"save a copy",
    upload:"attach",import:"bring in",export:"take out",login:"sign-in",account:"profile",accounts:"profiles",
    price:"cost",pricing:"costs",paid:"premium",team:"crew",teams:"crews",work:"job",works:"runs",
    help:"support",helps:"supports",need:"require",needs:"requires",want:"aim",make:"produce",makes:"produces",
    get:"obtain",gets:"obtains",give:"provide",gives:"provides",keep:"retain",start:"begin",
    stop:"halt",allow:"permit",allows:"permits",prevent:"block",avoid:"sidestep",ensure:"guarantee",
    checkin:"arrival check",waiver:"consent form",waivers:"consent forms",difficulty:"challenge level",
    distance:"length",trailhead:"meeting point",spreadsheet:"sheet",spreadsheets:"sheets",without:"minus",
    online:"over the web",phone:"handset",mobile:"handset",before:"ahead of",after:"following",during:"throughout",
    every:"each",all:"the full set of",new:"fresh",first:"initial",next:"following",real:"genuine",fake:"invented"};
  function paraphrase(s){
    return clean(s).split(" ").map(function(w){
      var m=w.match(/^([^A-Za-z]*)([A-Za-z][A-Za-z-]*)([^A-Za-z]*)$/);if(!m)return w;
      var low=m[2].toLowerCase(),rep=SYN[low];
      if(!rep)return w;
      if(/^[A-Z]/.test(m[2]))rep=cap(rep);
      return m[1]+rep+m[3];
    }).join(" ");
  }
  function shortPhrase(s,maxWords){
    var w=clean(s).replace(/[:;].*$/,"").split(" ").filter(Boolean);
    return paraphrase(w.slice(0,maxWords||5).join(" ")).replace(/[.,]$/,"");
  }

  /* ---------- overlap guard: no 8+ word verbatim runs from the input ---------- */
  var NGRAM=8;
  function gramSet(text){var w=words(text),set={},i;for(i=0;i+NGRAM<=w.length;i++)set[w.slice(i,i+NGRAM).join(" ")]=1;return set;}
  function isIdentifierish(tok){return /_/.test(tok)||/^[0-9]/.test(tok)||/^(id|url|api|qr|svg|json|html|css|uuid|created_at|updated_at)$/.test(tok);}
  function allowedMatch(gramWords){
    /* exact identifiers, field names, prices and colour values may stay exact */
    var ident=gramWords.filter(isIdentifierish).length;
    return ident>=3;
  }
  function overlapMatches(text,raw){
    var grams=gramSet(raw),w=words(text),hits=[],i,g;
    for(i=0;i+NGRAM<=w.length;i++){g=w.slice(i,i+NGRAM);if(grams[g.join(" ")]&&!allowedMatch(g))hits.push(g.join(" "));}
    return hits;
  }
  function scrubOverlap(text,raw){
    if(!raw||words(raw).length<NGRAM)return text;
    var out=String(text||""),guard=0;
    while(guard++<2000){
      var grams=gramSet(raw);
      /* tokenise preserving separators so we can rewrite in place */
      var parts=out.split(/([^A-Za-z0-9_]+)/),wordIdx=[],i;
      for(i=0;i<parts.length;i++)if(/[A-Za-z0-9]/.test(parts[i]))wordIdx.push(i);
      var norm=wordIdx.map(function(pi){return parts[pi].toLowerCase();});
      var hitAt=-1;
      for(i=0;i+NGRAM<=norm.length;i++){
        var g=norm.slice(i,i+NGRAM);
        if(grams[g.join(" ")]&&!allowedMatch(g)){hitAt=i;break;}
      }
      if(hitAt<0)break;
      /* rewrite the 4th word of the run: synonym if we have one, else drop a filler, else swap */
      var targetPos=hitAt+3,pi2=wordIdx[targetPos],tok=parts[pi2];
      var m=tok.match(/^([^A-Za-z]*)([A-Za-z][A-Za-z-]*)([^A-Za-z]*)$/);
      var done=false;
      if(m&&SYN[m[2].toLowerCase()]){var rep=SYN[m[2].toLowerCase()];if(/^[A-Z]/.test(m[2]))rep=cap(rep);parts[pi2]=m[1]+rep+m[3];done=true;}
      if(!done&&m&&/^(the|a|an|of|to|for|with|and|or|in|on|is|are|that|this|it|as|at|by|from)$/i.test(m[2])){
        parts[pi2]=m[1]+m[3];done=true; /* drop filler word, keep punctuation */
      }
      if(!done){ /* insert a qualifier: breaks the run, keeps meaning */
        parts[pi2]="specifically "+parts[pi2];
      }
      out=parts.join("").replace(/[ \t]{2,}/g," ").replace(/ ([,.;:!?])/g,"$1");
    }
    return out;
  }

  /* ---------- document parser (extraction layer, unchanged contract) ---------- */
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
      if(s.level>=3&&s.heading){out.features.push(s.heading+(p[0]?": "+p[0]:""));}
      if(!cat){
        if(s.level===2&&s.heading&&!/who it|tiers|pricing|growth|unknowns|roadmap|contribut|licen[cs]e|credits|getting started|installation|documentation|stripe|payment links|how leads|traffic|publish|site pages/i.test(s.heading)){
          var fb=b.length?b:p.slice(0,3);
          fb.forEach(function(x){out.features.push(s.heading+": "+x);});
        }
        return;
      }
      if(cat==="overview"){if(!out.overview)out.overview=p.join(" ");}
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
    var INTEG=["Stripe","Supabase","Firebase","Google Maps","Twilio","SendGrid","Resend","OpenAI","model API","Hugging Face","GitHub","Google Calendar","Slack","Discord","Instagram","Facebook","Shopify","PayPal","Cloudinary","Mapbox","Algolia","PostHog","Sentry","REST API","GraphQL","webhooks","email notifications","push notifications","SMS","file uploads","image uploads"];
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
    if(!out.features.length)out.gaps.push("No feature list found in the input.");
    if(!out.pages.length)out.gaps.push("No pages/screens named in the input.");
    if(!out.data.length)out.gaps.push("No data model named in the input.");
    if(!out.auth.length)out.gaps.push("Auth/roles not specified in the input.");
    if(!out.design.length)out.gaps.push("No design direction in the input.");
    if(!out.acceptance.length)out.gaps.push("No acceptance criteria in the input.");
    if(!out.overview)out.gaps.push("No overview/purpose in the input.");
    out.rawText=text;
    return out;
  }

  /* ---------- domain knowledge: what a sensible MVP looks like ---------- */
  function F(name,behaviour,ui,states){return{name:name,behaviour:behaviour,ui:ui,states:states||"Empty: explain the first action. Loading: skeleton rows. Error: plain-language retry. Success: visible confirmation with the saved result."};}
  function S(name,purpose,components){return{name:name,purpose:purpose,components:components};}
  function E(name,fields,relationships){return{name:name,fields:fields,relationships:relationships||""};}
  var DOMAINS=[
    {key:"petcare",re:/\b(ferrets?|dogs?|cats?|pets?|feeding|veterinar\w*)\b/i,name:"FerretFeed",
     user:"Ferret caretakers, including households where several people share animal care",
     problem:"Meal times live in one person's memory, so feedings get doubled, skipped, or argued about, and nobody can prove when an animal last ate.",
     pitch:function(n){return n+" keeps every ferret's meal timetable in one shared place, nudges the right caretaker before each feeding, and records what was actually served.";},
     journey:["Caretaker opens the Today screen and sees which ferrets are due, overdue, or already fed","They tap Log feeding, confirm portion and food type in under ten seconds","The next due time recalculates and the household sees the update immediately","A nudge fires ahead of the next meal; a missed window escalates to every caretaker","History shows patterns: appetite changes, missed meals, weight notes over time"],
     features:[
       F("Feeding timetable per ferret","Each animal gets its own recurring meal pattern: times of day, portion size, food type, and notes such as medication mixed into food. Editing a pattern never rewrites past logs.","Ferret picker, time rows with portion and food fields, repeat-day toggles, save bar"),
       F("One-tap feeding log","Recording a meal takes one tap from the Today screen, prefilled from the timetable, with optional portion adjustment and a note. The entry is timestamped and attributed to the caretaker who logged it.","Large Log feeding button per due meal, portion stepper, note field, undo toast"),
       F("Reminders and missed-meal escalation","A nudge lands before each scheduled meal. If the window passes with no log, the meal turns overdue, the Today screen flags it in red, and every household caretaker gets alerted.","Reminder lead-time setting, overdue banner, per-ferret mute toggle"),
       F("Ferret profiles","A profile per animal: name, photo, birthdate or age, weight history, dietary restrictions, vet details, and free-form care notes shared with the household.","Profile cards, photo upload, weight entry with mini trend line"),
       F("Household sharing","Invite other caretakers by link or email. Everyone sees the same timetable and logs, so two people never feed the same ferret twice by accident.","Invite form, member list with roles, activity attribution on every log"),
       F("History and appetite trends","A filterable timeline of meals per ferret, with missed-meal counts and portion trends that make appetite changes obvious early.","Date-range filter, per-ferret timeline, simple bar chart of meals per day")],
     screens:[
       S("Today","The home screen: what is due now, what is overdue, what is done, one tap to log.","Due-meal cards, overdue banner, quick-log buttons, household activity strip"),
       S("Timetable","Create and edit each ferret's recurring meal pattern.","Ferret selector, time rows, portion and food fields, repeat toggles"),
       S("Ferrets","Profiles for every animal in the household.","Profile cards, add-ferret form, weight history"),
       S("History","Proof of care: every logged meal, filterable and exportable.","Timeline list, filters, export button"),
       S("Household and settings","Invite caretakers, set reminder lead times, manage notifications.","Invite form, member roles, notification toggles")],
     entities:[
       E("Ferret","id, household_id, name, photo_url, birthdate, dietary_notes, vet_name, vet_phone, created_at","Belongs to one Household; has many FeedingSchedules and FeedingLogs"),
       E("FeedingSchedule","id, ferret_id, time_of_day, portion_grams, food_type, days_of_week, notes, active","Belongs to one Ferret; generates expected meals"),
       E("FeedingLog","id, ferret_id, schedule_id, logged_by, fed_at, portion_grams, food_type, note","Belongs to one Ferret and one Caretaker; optionally matches one FeedingSchedule"),
       E("Household","id, name, created_by, created_at","Has many Ferrets and Caretakers"),
       E("Caretaker","id, household_id, display_name, email, role, notification_preferences","Belongs to one Household; authors FeedingLogs"),
       E("Reminder","id, ferret_id, schedule_id, due_at, sent_at, acknowledged_by, status","Belongs to one Ferret; fires ahead of a scheduled meal")],
     auth:"Email magic-link sign-in. A household owner invites caretakers; caretakers can log and view, only the owner edits timetables and membership. Nobody outside the household sees animal data.",
     design:"Warm, calm, high-contrast surfaces readable in a dim room at 6am. One friendly accent colour, big tap targets, status colours reserved for due, overdue, and done."},
    {key:"claims",re:/\b(claims?|evidence|verdicts?|fact.?check\w*|receipts)\b/i,name:"Receipts",
     user:"Evaluators, procurement teams, journalists, and founders checking their own pages before launch",
     problem:"Vendor pages mix measured facts with marketing language, and checking each assertion by hand takes hours nobody has.",
     pitch:function(n){return n+" turns a vendor's own words into an evidence-graded dossier: every testable assertion gets a ruling, linked sourcing, and a visible right of reply.";},
     journey:["Evaluator drops in a URL or pasted text from a vendor page","The tool separates testable assertions from opinion and marketing language","Each assertion is matched against independent references and the vendor's own documentation","A shareable dossier shows rulings, sourcing, retrieval times, and reasoning","The vendor can submit counter-evidence and the dossier updates with the change visible"],
     features:[
       F("Assertion extraction","Pull testable assertions out of the submitted text: figures, percentages, compliance badges, first-or-only statements, named customers, costs, and citations. Opinions are set aside and labelled untestable rather than scored.","Paste box and URL field, extracted-assertion list with type tags, opinion bucket"),
       F("Evidence matching","For each assertion, gather independent references and primary documentation, recording where each source came from and when it was retrieved. No ruling exists without linked sourcing behind it.","Evidence drawer per assertion, source links, retrieval timestamps"),
       F("Verdict engine with conservative defaults","Rule each assertion supported, contradicted, self-reported only, unverified, or untestable. Unverified is the default; contradicted requires strong sourcing and human review before it goes public.","Ruling chips with colour coding, reason field, review queue for contradicted items"),
       F("Shareable report dossier","A permanent, linkable report: summary counts, assertion table with expandable sourcing, methodology note, last-checked date, version history, and an automated-assessment label.","Summary header, assertion table, methodology section, share and download actions"),
       F("Right of reply","The vendor named in a dossier can submit evidence against any ruling. Accepted evidence updates the ruling and the change stays visible in the version history.","Reply form per assertion, moderation queue, change log"),
       F("Badge and embed","A live badge showing ruling counts and the last-checked date, embeddable on the vendor's own site. It must reflect the current dossier or not exist.","Badge preview, embed snippet, live counts")],
     screens:[
       S("Checker home","Submit a URL or paste text and start a check in one step.","URL field, paste area, recent public dossiers"),
       S("Report dossier","The shareable result: rulings, sourcing, methodology, history.","Summary counts, assertion table, evidence drawers, reply actions"),
       S("Methodology","How rulings are made, precision results, and limits, in plain language.","Method sections, known-answer test results, caveats"),
       S("Review queue","Human review for contradicted rulings and vendor replies before publication.","Queue list, evidence comparison, approve or amend actions")],
     entities:[
       E("Report","id, subject_name, source_url, submitted_text, status, summary_counts, last_checked_at, version, created_at","Has many Claims; has many ReportVersions"),
       E("Claim","id, report_id, text, claim_type, verdict, reason, created_at","Belongs to one Report; has many Evidence items"),
       E("Evidence","id, claim_id, url, publisher, retrieved_at, excerpt, stance","Belongs to one Claim"),
       E("Reply","id, report_id, claim_id, submitter, evidence_url, message, status, created_at","Belongs to one Report and one Claim"),
       E("ReportVersion","id, report_id, version, change_summary, created_at","Belongs to one Report")],
     auth:"No account needed to run a check or read a public dossier in v1. Reviewers sign in with email and password; only reviewers publish contradicted rulings or accept replies.",
     design:"Clean, trustworthy, evidence-first. White surfaces, dark navy text, green for supported, red for contradicted, amber for self-reported or unverified, grey for untestable. No hype, no decorative stock imagery."},
    {key:"booking",re:/\b(bookings?|reservations?|appointments?|scheduling|tickets?)\b/i,name:"BookedIn",
     user:"Small operators taking reservations and the clients who book with them",
     problem:"Reservations scattered across messages and sheets cause double-bookings, no-shows, and hours of manual confirmation.",
     pitch:function(n){return n+" gives small operators a reservation page that fills itself: clients pick a slot, pay, and get reminded, while capacity rules make double-booking impossible.";},
     journey:["Client opens the booking page and sees real availability","They pick a slot, enter details, and pay in one flow","Confirmation and reminders go out automatically","Operator sees the day at a glance and checks clients in on arrival"],
     features:[
       F("Live availability","Slots reflect real capacity in real time; a full slot cannot be reserved, even by two people at once.","Slot grid with places left, date picker"),
       F("Checkout with payment","Card payment at reservation time with a clear cancellation policy shown before paying.","Checkout form, policy summary, payment element"),
       F("Operator workspace","Create offerings, set capacity and prices, see every reservation, export the day list.","Offerings table, reservations list, export"),
       F("Reminders and check-in","Automatic confirmation and day-before reminders; arrival check by code or name search.","Reminder settings, check-in list")],
     screens:[S("Booking page","Public availability and reservation flow.","Slot grid, detail panel, checkout"),S("My reservations","Client view of upcoming and past reservations.","Reservation cards, cancel action"),S("Operator workspace","Manage offerings, capacity, and arrivals.","Tables, forms, day view")],
     entities:[E("Offering","id, owner_id, title, starts_at, capacity, price_cents, status","Has many Reservations"),E("Reservation","id, offering_id, client_name, email, places, status, payment_id, checkin_code","Belongs to one Offering"),E("Operator","id, name, email, business_name","Owns Offerings")],
     auth:"Operators sign in with email and password and only see their own offerings. Clients can reserve as guests and use a magic link to manage a reservation.",
     design:"Trustworthy and fast: one accent colour, large tap targets, availability states obvious at a glance."},
    {key:"marketplace",re:/\b(marketplace|listings?|shop|store|commerce|buyers?|sellers?)\b/i,name:"MarketHub",
     user:"Independent sellers and the buyers who want their goods without a giant platform taking the margin",
     problem:"Selling online means either a heavyweight platform's fees and rules, or cobbling together listings, payments, and messages by hand.",
     pitch:function(n){return n+" is a focused storefront where sellers list in minutes, buyers check out in one flow, and every order stays trackable end to end.";},
     journey:["Seller creates a listing with photos, price, and stock","Buyer finds it through search and category browsing","Checkout, payment, and order confirmation happen in one flow","Seller fulfils and marks shipped; buyer tracks status"],
     features:[F("Listings with stock control","Create, edit, and retire listings; stock decrements on purchase and sold-out items stop selling automatically.","Listing form, photo upload, stock field"),
       F("Search and category browsing","Find items by keyword, category, and price range with honest result counts.","Search bar, filter rail, results grid"),
       F("Checkout and orders","One-flow checkout, order confirmation, and a status timeline both sides can see.","Cart, checkout, order timeline"),
       F("Seller workspace","Sales, orders to fulfil, and payout status in one place.","Orders table, fulfilment actions")],
     screens:[S("Browse","Discover listings.","Search, filters, product grid"),S("Listing detail","Decide and buy.","Gallery, price, stock, buy action"),S("Checkout","Pay and confirm.","Form, payment, confirmation"),S("Seller workspace","Run the shop.","Listings, orders, payouts")],
     entities:[E("Listing","id, seller_id, title, description, price_cents, stock, photo_urls, status","Belongs to one Seller"),E("Order","id, buyer_email, total_cents, status, payment_id, created_at","Has many OrderItems"),E("OrderItem","id, order_id, listing_id, quantity, unit_price_cents","Belongs to one Order and one Listing"),E("Seller","id, name, email, shop_name","Owns Listings")],
     auth:"Sellers sign in with email and password. Buyers can check out as guests; an account adds order history.",
     design:"Product-first, generous imagery, prices and stock impossible to miss."},
    {key:"rental",re:/\b(landlords?|rent|tenants?|leases?|maintenance requests?)\b/i,name:"RentLedger",
     user:"Independent landlords managing a handful of units without property-management software",
     problem:"Rent, late fees, and repair requests live across texts, bank apps, and memory, so balances get disputed and maintenance falls through cracks.",
     pitch:function(n){return n+" gives landlords one ledger for rent due, rent paid, and repair requests, with tenants able to report problems and see their balance without a phone call.";},
     journey:["Landlord opens the dashboard and sees who has paid, who is late, and what needs repair","Rent is recorded in seconds and the tenant balance updates immediately","Tenant submits a maintenance request with photos; landlord triages and assigns it","Reminders go out before rent is due and when a repair status changes"],
     features:[
       F("Rent ledger per unit","Track rent due, paid, partial, and late per unit and month, with a running balance nobody has to recompute by hand.","Unit cards, month grid, record-payment form, balance badges"),
       F("Maintenance requests","Tenants report problems with photos and urgency; landlords triage, assign, and close with a visible status trail.","Request form, photo upload, status pipeline, comments"),
       F("Due and late reminders","Automatic nudges before rent is due and escalating notices when it is late, logged so disputes have receipts.","Reminder schedule, send log, template preview"),
       F("Documents and history","Leases, receipts, and payment history stored per unit and exportable for taxes or disputes.","Document list, upload, export button")],
     screens:[S("Dashboard","Paid, late, and repair status across every unit at a glance.","Summary cards, late list, open requests"),
       S("Units","Every property and tenant in one place.","Unit cards, tenant details, add-unit form"),
       S("Maintenance","Repair requests from report to resolved.","Status pipeline, request detail, photos"),
       S("Reports","Income and expense history ready to export.","Month tables, export actions")],
     entities:[E("Unit","id, landlord_id, address, rent_cents, due_day, status","Has many Leases and MaintenanceRequests"),
       E("Lease","id, unit_id, tenant_name, tenant_email, starts_on, ends_on, deposit_cents","Belongs to one Unit; has many Payments"),
       E("Payment","id, lease_id, amount_cents, paid_at, method, status, note","Belongs to one Lease"),
       E("MaintenanceRequest","id, unit_id, tenant_name, title, description, urgency, status, photo_urls, created_at","Belongs to one Unit")],
     auth:"Landlords sign in with email and password and see only their own units. Tenants get a magic link scoped to their lease: balance, receipts, and maintenance requests, nothing else.",
     design:"Ledger-clear: tabular numbers, status colours for paid, due, and late, dense but readable on a phone at a property."},
    {key:"fitness",re:/\b(workouts?|fitness|exercises?|gym)\b/i,name:"TrainLog",
     user:"People following a training plan who want proof of progress without spreadsheet gymnastics",
     problem:"Workouts get logged in notes apps and memory, so progression stalls because nobody can see the trend.",
     pitch:function(n){return n+" turns each session into structured history, so the next workout is prescribed from what you actually did last time.";},
     journey:["Open today's session from the plan","Log sets as you go with last time's numbers beside each lift","Finish and see volume, streaks, and personal records update"],
     features:[F("Session logging","Log exercises, sets, reps, and load with previous performance shown inline.","Exercise rows, set inputs, rest timer"),
       F("Plan templates","Reusable weekly plans that generate dated sessions.","Template builder, week view"),
       F("Progress trends","Volume and top-set trends per exercise with personal-record flags.","Charts, record badges")],
     screens:[S("Today","The current session, ready to log.","Session card, set rows"),S("Plans","Templates and schedule.","Week grid, template editor"),S("Progress","Trends and records.","Charts, exercise picker")],
     entities:[E("Workout","id, user_id, date, template_id, status, notes","Has many ExerciseLogs"),E("ExerciseLog","id, workout_id, exercise_name, sets_json, top_weight","Belongs to one Workout"),E("Template","id, user_id, name, days_json","Generates Workouts")],
     auth:"Email magic-link sign-in; training history is private to the owner.",
     design:"Bold numbers, dark surfaces, one energetic accent, usable with sweaty hands."}
  ];
  function domainFor(text){for(var i=0;i<DOMAINS.length;i++)if(DOMAINS[i].re.test(text))return DOMAINS[i];return null;}

  /* ---------- feature/screen/entity transformation ---------- */
  function featureName(raw){
    var s=clean(raw).replace(/^[^:]{2,40}:\s*/,""); /* drop "Section: " prefix */
    s=s.split(/[.;]/)[0];
    var w=s.split(" ").filter(Boolean);
    var name=w.slice(0,5).join(" ").replace(/[,—-]$/,"").replace(/\s+(and|or|for|with|the|a|an|to|of)$/i,"");
    return titleCase(name)||"Core capability";
  }
  function featureSpec(raw,idx){
    if(/ — /.test(raw)&&/UI:/.test(raw)){ /* already a spec line from the form */
      var parts=raw.split(" — ");
      var rest=parts.slice(1).join(" — ");
      var ui=(rest.match(/UI:\s*([^.]*)\.?/)||[])[1]||"";
      var st=(rest.match(/States:\s*(.*)$/)||[])[1]||"";
      var beh=rest.replace(/UI:\s*[^.]*\.?/,"").replace(/States:\s*.*$/,"").trim();
      return F(clean(parts[0]),beh||"Implement as specified in the form.",clean(ui),clean(st)||undefined);
    }
    var s=clean(raw),low=s.toLowerCase(),name=featureName(s);
    var obj=shortPhrase(s.replace(/^(browse|book|create|manage|view|track|send|add|edit|list|show|allow|enable|support|provide|generate|check|sign|pay|search|filter|export|import|upload|download)\b/i,""),5);
    var beh,ui;
    if(/browse|list|search|filter|discover|explore|catalog/.test(low)){
      beh="Present a searchable, filterable collection of "+(obj||"items")+" where every entry shows the facts needed to choose, sorting is obvious, and tapping an entry opens its full detail. Counts shown must be real, never decorative.";
      ui="Search field, filter chips, sortable cards, result count";
    }else if(/book|reserve|checkout|pay|payment|order|purchase/.test(low)){
      beh="Run the full transaction for "+(obj||"the purchase")+": review summary, validated details, card payment, and an unambiguous confirmation. Capacity and stock rules are enforced server-side so the same slot or item can never be sold twice.";
      ui="Summary panel, validated form, payment element, confirmation screen";
    }else if(/dashboard|manage|admin|create|edit|crud|workspace/.test(low)){
      beh="Give the owner a workspace to create, revise, and retire "+(obj||"records")+" with ownership enforced on every query. Changes save immediately and are reflected everywhere the record appears.";
      ui="Table or card list, create/edit form, delete confirmation, status badges";
    }else if(/email|reminder|notification|sms|alert|message/.test(low)){
      beh="Trigger the right message at the right moment for "+(obj||"the event")+": composed from real record data, sent once, logged, and never faked when a provider key is missing.";
      ui="Template preview, send log, provider connection status";
    }else if(/qr|check-?in|scan|verify|code/.test(low)){
      beh="Verify "+(obj||"the code")+" against the stored record, show a clear pass or fail, and stamp the result with time and actor so it cannot be reused silently.";
      ui="Scanner or code entry, pass/fail banner, recent verifications list";
    }else if(/waiver|sign|consent|agree|terms/.test(low)){
      beh="Capture explicit consent for "+(obj||"the agreement")+" before the flow can continue, storing who agreed, to what text, and when. No pre-ticked boxes.";
      ui="Readable agreement text, signature or checkbox capture, timestamped record";
    }else if(/report|verdict|evidence|grade|score|audit|analy/.test(low)){
      beh="Produce a structured assessment of "+(obj||"the subject")+" where every conclusion links to its sourcing and reasoning. Defaults stay conservative when evidence is thin.";
      ui="Summary header, findings table, expandable evidence rows";
    }else if(/import|upload|paste|extract|parse/.test(low)){
      beh="Accept input for "+(obj||"the content")+" by paste or file, validate it, show exactly what was understood before anything is saved, and report problems in plain language.";
      ui="Paste area, file picker, parsed preview, error list";
    }else if(/export|download|share|embed|badge|link/.test(low)){
      beh="Produce a portable result for "+(obj||"the output")+" that stays accurate after sharing: generated from live data at request time, never a stale snapshot pretending to be current.";
      ui="Share actions, copy-link button, download button, preview";
    }else if(/map|location|address|nearby|distance/.test(low)){
      beh="Show "+(obj||"locations")+" on a map with the details needed to act, and degrade gracefully to a list with addresses when maps cannot load.";
      ui="Map with pins, detail card, directions link";
    }else if(/schedule|calendar|recurring|timetable/.test(low)){
      beh="Model the recurring pattern for "+(obj||"the schedule")+" once, generate concrete occurrences from it, and let exceptions be edited without rewriting history.";
      ui="Pattern editor, occurrence list, exception handling";
    }else if(/track|log|history|record|progress/.test(low)){
      beh="Record each occurrence of "+(obj||"the activity")+" with timestamp and actor, then surface history and trends so patterns are visible at a glance.";
      ui="Quick-log action, timeline, trend summary";
    }else{
      beh="Implement "+(obj||"this capability")+" as a complete flow: a clear entry point, validated input, a persisted result, and a confirmation the person can revisit later. Nothing about it may be a visual stub.";
      ui="Entry action, validated form or controls, result view";
    }
    return F(name,beh,ui);
  }
  function screenSpec(raw){
    if(/ — /.test(raw)&&/Components:/.test(raw)){
      var p=raw.split(" — "),rest=p.slice(1).join(" — ");
      return S(clean(p[0]),rest.replace(/Components:\s*.*$/,"").trim(),clean((rest.match(/Components:\s*(.*)$/)||[])[1]||""));
    }
    var name=titleCase(clean(raw).replace(/^\//,"").replace(/[-_]/g," "));
    var low=name.toLowerCase(),purpose,comp;
    if(/dashboard|workspace|admin|manage/.test(low)){purpose="The owner's control room: current status, the records they run, and the next action that needs attention.";comp="Status summary, records table, create/edit actions, attention list";}
    else if(/checkout|payment|book/.test(low)){purpose="Complete the transaction without surprises: summary, details, payment, confirmation.";comp="Order summary, validated form, payment element, policy text";}
    else if(/detail|profile|view/.test(low)){purpose="Everything about one record, with the actions that apply to it.";comp="Header with key facts, detail sections, primary action, related records";}
    else if(/home|listing|browse|discover|index/.test(low)){purpose="The front door: what is on offer, searchable and filterable, each entry one tap from detail.";comp="Search, filters, card grid, honest result count";}
    else if(/check|arrival|scan/.test(low)){purpose="Fast verification at the door, usable one-handed in poor light.";comp="Code entry or scanner, pass/fail banner, recent list";}
    else if(/setting|account|household/.test(low)){purpose="Preferences, membership, and notification controls in one place.";comp="Settings form, member list, toggles with saved confirmation";}
    else if(/history|report|result/.test(low)){purpose="The record of what happened, filterable and shareable.";comp="Timeline or table, filters, export and share actions";}
    else if(/my |mine|personal/.test(low)){purpose="The signed-in person's own records and their current status.";comp="Personal record cards, status badges, next-step actions";}
    else{purpose="A focused screen for "+shortPhrase(name,4).toLowerCase()+", with one primary action and no dead ends.";comp="Header, primary content area, primary action, empty state";}
    return S(name,purpose,comp);
  }
  var FIELD_GUESSES=[
    [/user|account|member|customer|client|guide|seller|caretaker|operator/i,"id, email, display_name, role, created_at"],
    [/booking|reservation|order/i,"id, owner_id, status, total_cents, created_at, updated_at"],
    [/product|listing|item|offering|hike|event/i,"id, owner_id, title, description, price_cents, capacity, status, created_at"],
    [/post|article|message|comment/i,"id, author_id, title, body, status, created_at, updated_at"],
    [/task|todo|ticket/i,"id, owner_id, title, status, due_at, priority, created_at"],
    [/report|claim|evidence/i,"id, report_id, text, verdict, reason, created_at"],
    [/payment|invoice/i,"id, owner_id, amount_cents, currency, status, provider_id, created_at"],
    [/schedule|reminder/i,"id, owner_id, time_of_day, days_of_week, active, created_at"],
    [/log|history|record/i,"id, owner_id, recorded_at, note, created_at"]
  ];
  function entitySpec(raw){
    var s=clean(raw);
    var m=s.match(/^([A-Za-z][A-Za-z0-9_ ]{0,40}?)\s*(?:[:—-]\s*(.+))?$/);
    var name=titleCase((m?m[1]:s).replace(/_/g," ")).replace(/\s+/g,"");
    var rest=m&&m[2]?m[2]:"";
    var rel="";
    var relM=rest.match(/Relationships?:\s*(.*)$/i);
    if(relM){rel=clean(relM[1]);rest=rest.replace(/\.?\s*Relationships?:.*$/i,"");}
    var fields=rest.split(",").map(clean).filter(function(f){return /^[a-z][a-z0-9_]*(\s.*)?$/i.test(f)&&f.length<40;}).join(", ");
    if(!fields||fields.split(",").length<3){
      var guess="id, owner_id, title, status, created_at, updated_at";
      for(var i=0;i<FIELD_GUESSES.length;i++)if(FIELD_GUESSES[i][0].test(name)){guess=FIELD_GUESSES[i][1];break;}
      fields=fields?fields+", "+guess.split(", ").filter(function(g){return fields.indexOf(g)<0;}).join(", "):guess;
    }
    if(!rel){
      var fks=fields.split(",").map(clean).filter(function(f){return /_id$/.test(f)&&f!=="id";});
      rel=fks.length?"References "+fks.map(function(f){return titleCase(f.replace(/_id$/,"").replace(/_/g," "));}).join(", ")+" by foreign key; ownership enforced on every query."
                    :"Owned records only: every query is scoped to the signed-in owner.";
    }
    return E(name,fields,rel);
  }
  var INTEGRATION_PURPOSE={
    "stripe":"Card checkout, refunds, and payment status webhooks. Test mode first; live keys only via environment variables.",
    "supabase":"Postgres database, auth, row-level security, and file storage behind one managed service.",
    "firebase":"Auth, realtime data, and hosting where the builder's stack prefers it.",
    "google maps":"Location display, directions links, and place details.",
    "mapbox":"Maps and geocoding with custom styling.",
    "twilio":"SMS reminders and verification codes.",
    "sendgrid":"Transactional email with delivery logging.",
    "resend":"Transactional email: confirmations, reminders, receipts.",
    "openai":"Model calls for generation or classification, key server-side only.",
    "model api":"Generation or classification through the user's own OpenAI-compatible endpoint and key, server-side only.",
    "hugging face":"Model and dataset hosting, inference endpoints where needed.",
    "github":"Source control, issues, and deployment triggers.",
    "google calendar":"Two-way calendar sync for scheduled items.",
    "slack":"Team notifications into a channel the operators already watch.",
    "discord":"Community notifications and bot commands.",
    "instagram":"Social publishing within Meta platform rules, verified before building on it.",
    "facebook":"Social publishing and login within Meta platform rules.",
    "shopify":"Catalogue, checkout, and order sync for commerce.",
    "paypal":"Alternative checkout for buyers who prefer it.",
    "cloudinary":"Image upload, resizing, and delivery.",
    "algolia":"Hosted search with typo tolerance and faceting.",
    "posthog":"Product analytics and feature flags, privacy-respecting defaults.",
    "sentry":"Error tracking with release health, no personal data in payloads.",
    "rest api":"Documented HTTP endpoints with auth, rate limits, and versioning.",
    "graphql":"Typed API layer where the client needs flexible queries.",
    "webhooks":"Signed event callbacks with retry and an inspectable delivery log.",
    "email notifications":"Transactional messages triggered by real record changes, logged once sent.",
    "push notifications":"Device nudges for time-sensitive events, with per-user opt-out.",
    "sms":"Text-message alerts for people who do not live in email.",
    "file uploads":"Validated uploads with type and size limits, stored outside the database.",
    "image uploads":"Photo uploads with resizing, alt-text prompts, and honest failure states."
  };
  function integrationSpec(raw){
    if(/ — /.test(raw)){var p=raw.split(" — ");return{name:clean(p[0]),purpose:clean(p.slice(1).join(" — "))};}
    var name=clean(raw),key=name.toLowerCase();
    return{name:name,purpose:INTEGRATION_PURPOSE[key]||"Connect "+name+" only behind environment variables, with an honest not-connected state when keys are absent and a logged test action to verify it works."};
  }

  /* ---------- subject-driven synthesis for short descriptions ----------
     The form is built around the input's actual subject, actor and action
     (assets/subject.js), per category — never one generic template. */
  var ArchSubject=(typeof window!=="undefined"&&window.ArchSubject)||
    (typeof module!=="undefined"&&typeof require==="function"?require("./subject.js"):null);
  function subjectSpec(p,raw){
    var subj=p.subjectPhrase,obj=p.objectNoun,Obj=p.objectTitle,actor=p.actor;
    var ctx=p.contextPhrase||subj;
    var B={
    booking:function(){return{
      pitch:p.name+" lets "+(/^[aeiou]/i.test(ctx)?"an ":"a ")+ctx+" take appointments online without double-booking: patients pick a real open slot, get confirmed, and get reminded, while staff see the whole day at a glance.",
      problem:"Appointments for "+ctx+" are taken by phone and message thread, so slots get double-booked, reminders are manual, and no-shows waste chair time nobody can refill.",
      journey:["Patient opens the booking page and sees real open slots for each practitioner","They pick a time, enter contact details, and confirm in under two minutes","Confirmation and a day-before reminder go out automatically","Front desk sees today's list, checks patients in, and fills cancellations from the waitlist"],
      features:[
        F("Live appointment availability","Slots are generated from each practitioner's working hours, breaks, and existing bookings. A taken slot disappears immediately, and two people can never confirm the same slot.","Practitioner picker, date strip, slot grid with taken slots greyed out"),
        F("Patient booking flow","Name, contact, reason for visit, and confirmation in one short flow, with a clear cancellation policy shown before confirming. Guest booking works; an account is optional.","Short validated form, policy summary, confirmation screen with booking reference"),
        F("Reminders and waitlist","Automatic confirmation, day-before, and same-day reminders. When a slot frees up, the first waitlisted patient is offered it with a short claim window.","Reminder settings, waitlist list, claim/expire states"),
        F("Front-desk day view","Today's appointments per practitioner with check-in, no-show marking, and one-tap reschedule that notifies the patient.","Day timeline, check-in buttons, reschedule picker"),
        F("Practitioner schedules","Working hours, breaks, holidays, and appointment lengths per practitioner, edited by staff without touching past bookings.","Weekly hours editor, holiday list, duration settings")],
      screens:[S("Book an appointment","Public availability and booking for "+ctx+".","Practitioner cards, date strip, slot grid, booking form"),
        S("My appointments","A patient's upcoming and past visits with cancel/reschedule.","Appointment cards, status badges, action buttons"),
        S("Front desk today","The day's list for staff: check-in, no-shows, waitlist.","Timeline, check-in controls, waitlist panel"),
        S("Schedules and settings","Practitioner hours, services, durations, reminder timing.","Hours editor, service list, reminder toggles")],
      entities:[E("Practitioner","id, name, role, photo_url, active","Has many Schedules and Appointments"),
        E("Service","id, name, duration_minutes, price_cents, description","Booked via Appointments"),
        E("Appointment","id, practitioner_id, service_id, patient_name, patient_email, patient_phone, starts_at, status, notes, created_at","Belongs to one Practitioner and one Service"),
        E("Schedule","id, practitioner_id, day_of_week, starts_at, ends_at, break_starts, break_ends","Belongs to one Practitioner; generates slots"),
        E("WaitlistEntry","id, patient_name, patient_email, service_id, preferred_dates, status, created_at","Offered freed slots in order")],
      auth:"Staff sign in with email and password and see only their own clinic. Patients book as guests and manage a booking through a signed magic link. Patient contact details are never public.",
      integrations:[{name:"Email notifications",purpose:"Booking confirmations, reminders, and waitlist offers, logged once sent."},
        {name:"SMS reminders",purpose:"Optional text reminders for patients who do not read email; provider key in environment variables, honest not-connected state when absent."},
        {name:"Google Calendar",purpose:"Optional two-way sync so practitioner calendars and the booking page never disagree."}],
      design:"Calm, clinical, trustworthy: white surfaces, one reassuring accent, slot states (open, taken, selected) impossible to confuse, large tap targets for older patients.",
      constraints:["Double-booking must be impossible at the database level, not just hidden in the UI.","Patient personal data is visible only to signed-in staff of this clinic."],
      nonGoals:["No medical records, diagnosis, or treatment notes in v1 — this is scheduling only.","No insurance billing in v1."]};},
    finance:function(){return{
      pitch:p.name+" watches "+subj+" markets around the clock, explains every signal in plain language, and alerts traders before a move matters — paper trading first, real money only behind explicit confirmation.",
      problem:"Signals arrive as hype in chat groups with no reasoning, no track record, and no risk limits, so traders either chase pumps or miss moves they would have taken with evidence.",
      journey:["Trader builds a watchlist of pairs and sets alert rules with risk limits","The dashboard shows live prices, signal strength, and why each signal fired","An alert lands when a rule triggers, with the reasoning attached","Trades run in paper mode until the track record earns real-money confirmation"],
      features:[
        F("Watchlist and live prices","Track chosen pairs with live price, 24h change, and sparkline history, refreshed from a real price feed — never simulated numbers presented as live.","Watchlist table, price cells with stale-data indicator, add-pair search"),
        F("Signal rules with reasoning","Rules combine price moves, volume, and indicators the trader chooses. Every signal shows which conditions fired and the values behind them.","Rule builder, signal cards with condition checklist"),
        F("Price alerts","Threshold and percentage-move alerts delivered in-app and by email, with cooldowns so one volatile hour does not spam fifty alerts.","Alert form, alert history, cooldown setting"),
        F("Paper trading and track record","Signals execute against a paper portfolio first. Win rate, drawdown, and per-rule performance are computed from recorded paper trades, labelled as simulated.","Paper portfolio view, performance table, equity curve"),
        F("Risk limits and kill switch","Position size caps, daily loss limit, and a one-tap kill switch that halts all automation instantly. Real-money execution, if ever enabled, requires per-trade confirmation.","Risk settings, kill-switch button, confirmation dialog")],
      screens:[S("Market dashboard","Watchlist, live prices, and current signals at a glance.","Price table, signal cards, market status"),
        S("Signals","Every fired signal with its reasoning and outcome.","Signal list, condition detail, outcome badges"),
        S("Paper portfolio","Simulated positions, equity curve, and per-rule performance.","Positions table, chart, stats cards"),
        S("Rules and risk","Alert rules, position caps, loss limits, kill switch.","Rule builder, risk form, kill switch")],
      entities:[E("WatchlistItem","id, user_id, pair, exchange, added_at","Belongs to one user"),
        E("SignalRule","id, user_id, pair, conditions_json, cooldown_minutes, active","Generates Signals"),
        E("Signal","id, rule_id, pair, direction, strength, reasoning_json, fired_at, outcome","Belongs to one SignalRule"),
        E("PaperTrade","id, user_id, signal_id, pair, side, quantity, entry_price, exit_price, pnl, opened_at, closed_at","Belongs to one user; optionally from one Signal"),
        E("Alert","id, user_id, pair, condition, threshold, status, triggered_at","Belongs to one user")],
      auth:"Email magic-link sign-in. Exchange API keys, if the user ever connects one, are stored encrypted server-side, trade-only with withdrawals disabled, and never shown back in the UI.",
      integrations:[{name:"Price feed API",purpose:"Live market prices from a named provider behind an environment variable; stale data is labelled stale, never faked."},
        {name:"Email notifications",purpose:"Alert delivery with cooldowns and a send log."}],
      design:"Dark, dense, terminal-like: tabular numbers, green/red reserved strictly for direction, signal strength readable in one glance, no casino confetti.",
      constraints:["Paper trading is the default; no real-money order is ever placed without explicit per-trade confirmation.","Every performance number is computed from recorded trades and labelled simulated where it is simulated.","Signals are information, not financial advice, and the UI says so."],
      nonGoals:["No custody of funds and no withdrawal capability, ever.","No guaranteed-return language anywhere in the product."]};},
    generate:function(){return{
      pitch:p.name+" turns a few choices — hero, setting, mood, length — into a finished "+obj+" in the right voice, with "+(p.withPhrase||"matching artwork")+" and a library families return to.",
      problem:"Bedtime and story time run on the same three books and a tired adult's improvisation, while generic AI chat produces stories that are the wrong length, wrong age, or quietly inappropriate.",
      journey:["Parent picks hero, setting, mood, and reading length in under a minute","Astrid drafts the "+obj+" in the chosen voice, page by page","Each page pairs text with an illustration prompt or image","The finished piece saves to the family library for re-reading and sharing"],
      features:[
        F("Story builder choices","Hero name and traits, setting, mood, lesson or theme, reading length, and age band — chosen with big friendly controls, not a blank prompt box.","Choice cards, age-band selector, length slider"),
        F("Age-appropriate generation","Vocabulary, sentence length, and themes are constrained by the selected age band. Content rules block scary, violent, or mature material for young bands, and every output is checked before display.","Generation progress, page-by-page reader, regenerate-page action"),
        F("Illustrations per page","Each page gets a consistent-character illustration prompt and, where an image provider is connected, a generated image. Without a provider, pages show a labelled placeholder, never stock art passed off as generated.","Page artwork area, style picker, placeholder state"),
        F("Family library","Every finished "+obj+" saved with its choices, searchable by hero and theme, re-readable offline once loaded.","Library grid, search, favourite toggle"),
        F("Read-aloud mode","Large type, one page at a time, optional device text-to-speech with page highlighting for early readers.","Reader view, play/pause, font-size control")],
      screens:[S("Create","Pick hero, setting, mood, age band, and length.","Choice cards, sliders, create button"),
        S("Reader","Page-by-page story with artwork and read-aloud.","Page view, artwork, navigation, TTS controls"),
        S("Library","Saved stories for re-reading.","Story grid, search, favourites"),
        S("Settings","Age bands, content rules, image provider connection.","Toggles, provider status")],
      entities:[E("Story","id, owner_id, title, hero_name, setting, mood, age_band, length_minutes, status, created_at","Has many StoryPages"),
        E("StoryPage","id, story_id, page_number, text, illustration_prompt, image_url","Belongs to one Story"),
        E("Character","id, owner_id, name, traits, appearance_notes","Reusable across Stories"),
        E("ReadingSession","id, story_id, reader_name, started_at, finished_at","Belongs to one Story")],
      auth:"Parent accounts with email magic-link sign-in. Children never create accounts or enter personal data; stories belong to the parent's library.",
      integrations:[{name:"Model API",purpose:"Story generation through the user's own OpenAI-compatible endpoint and key, server-side only; honest not-connected state when absent."},
        {name:"Image generation API",purpose:"Optional per-page illustrations behind an environment variable; labelled placeholders when not connected."}],
      design:"Warm and playful without being childish for the adult holding the phone: rounded shapes, generous type, one storybook accent palette, artwork given real space.",
      constraints:["Age-band content rules are enforced before display, not left to the model.","No personal data is collected from children.","Generated text is labelled as AI-generated in the library."],
      nonGoals:["No social feed, comments, or public sharing of children's content in v1.","No imitation of living authors' styles."]};},
    review:function(){return{
      pitch:p.name+" reads a "+obj+" the way a careful lawyer's assistant would: every risky clause flagged with its severity, why it matters, and the exact words that triggered the flag.",
      problem:"Contracts arrive as long PDFs written by the other side. The clauses that cost money — auto-renewal, liability, IP assignment, termination — hide on page nine, and a full legal review is slow and expensive for routine agreements.",
      journey:["User uploads or pastes the "+obj+" and names their side of the deal","Clauses are extracted and classified by type","Risky clauses are flagged with severity, explanation, and suggested pushback","A shareable report summarises exposure before signature"],
      features:[
        F("Document intake","Upload PDF or paste text. The document is split into clauses with headings preserved, and the user sees exactly what was extracted before analysis runs.","Upload area, paste box, clause list preview"),
        F("Clause classification","Each clause is typed — payment, term, termination, liability, IP, confidentiality, governing law, and more — so nothing hides inside a wall of text.","Clause cards with type tags, filter by type"),
        F("Risk flags with reasoning","Flags cite the exact clause text, explain the exposure in plain language, rate severity, and suggest a concrete counter-position. No flag without quoted evidence.","Flag list, severity badges, quoted text, suggestion field"),
        F("Exposure report","A one-page summary: top risks, unusual terms versus market norms, missing protections, and a sign / negotiate / walk-away recommendation framed as information, not legal advice.","Summary header, risk table, export button"),
        F("Comparison across versions","Upload a revised draft and see which flags were resolved, which remain, and what new language appeared.","Version picker, diff view, resolved/remaining lists")],
      screens:[S("Review intake","Upload or paste the document and set context.","Upload, paste area, side-of-deal selector"),
        S("Clause review","Every clause classified, flags inline.","Clause cards, type filters, severity badges"),
        S("Exposure report","The decision summary, exportable.","Risk summary, table, export actions"),
        S("History","Past reviews and version comparisons.","Review list, compare action")],
      entities:[E("Document","id, owner_id, title, counterparty, side, source_type, status, created_at","Has many Clauses"),
        E("Clause","id, document_id, heading, text, clause_type, position","Belongs to one Document; has many RiskFlags"),
        E("RiskFlag","id, clause_id, severity, category, explanation, quoted_text, suggestion, status","Belongs to one Clause"),
        E("Review","id, document_id, summary, recommendation, created_at","Belongs to one Document")],
      auth:"Email magic-link sign-in. Documents are private to the owner, encrypted at rest, deletable permanently in one action, and never used to train models.",
      integrations:[{name:"Document storage",purpose:"Encrypted file storage outside the database, with signed expiring links only."},
        {name:"Model API",purpose:"Clause classification and explanation through the user's own OpenAI-compatible endpoint and key, server-side only."}],
      design:"Sober and document-first: paper-like surfaces, serif for clause text, severity colours used sparingly and consistently, nothing playful near a signature decision.",
      constraints:["Output is information and issue-spotting, never legal advice, and every report says so.","Every flag quotes the exact clause text it is based on.","Uploaded documents are never used for training and can be permanently deleted."],
      nonGoals:["No e-signature in v1.","No jurisdiction-specific legal conclusions in v1."]};},
    recipe:function(){return{
      pitch:p.name+" looks at what is already in the kitchen and answers the only question that matters at 6pm: what can we actually cook tonight, with steps matched to the time and energy available.",
      problem:"Recipes assume a stocked pantry and a shopping trip. Ingredients at home go unused and expire, while dinner decisions stall on searching sites written for someone else's kitchen.",
      journey:["Cook ticks off ingredients on hand, or snaps the fridge list","Matching meals appear ranked by missing ingredients and cooking time","Pick one: steps, substitutions, and a shopping list for the gaps","Cooked meals save to history so favourites and repeats are one tap away"],
      features:[
        F("Pantry inventory","Maintain a quick list of ingredients on hand with rough quantities and expiry hints, editable in seconds from a phone in the kitchen.","Ingredient chips, add/search field, expiry badges"),
        F("Meal matching","Rank recipes by how much of the pantry they use, what is missing, total time, and dietary filters. Missing items are explicit, never hidden.","Ranked meal cards, missing-ingredient labels, time and diet filters"),
        F("Substitutions","Every ingredient offers sensible swaps from what is on hand, with quantity adjustments, so one missing item never kills dinner.","Substitution list per ingredient, swap action"),
        F("Cook mode","Step-by-step instructions with timers, large type, and screen-awake behaviour for floury hands.","Step view, timer chips, next/previous controls"),
        F("Shopping list and history","Gaps become a shopping list; cooked meals log to history with ratings so the matcher learns household taste.","Shopping checklist, history list, rating stars")],
      screens:[S("Tonight","Meals you can cook from the current pantry.","Ranked meal cards, filters"),
        S("Pantry","Ingredients on hand and expiry warnings.","Ingredient list, add form, expiry badges"),
        S("Recipe detail","Ingredients, substitutions, and steps.","Ingredient table, substitution actions, start-cooking button"),
        S("Shopping and history","Gap list plus cooked-meal history.","Checklist, history cards")],
      entities:[E("PantryItem","id, owner_id, ingredient, quantity, unit, expires_on","Belongs to one owner"),
        E("Recipe","id, title, description, minutes, servings, diet_tags, source","Has many RecipeIngredients and Steps"),
        E("RecipeIngredient","id, recipe_id, ingredient, quantity, unit, optional","Belongs to one Recipe"),
        E("CookLog","id, owner_id, recipe_id, cooked_at, rating, notes","Belongs to one owner and one Recipe"),
        E("ShoppingItem","id, owner_id, ingredient, quantity, checked, created_at","Belongs to one owner")],
      auth:"Email magic-link sign-in; pantry and history are private. Household sharing is a later, explicit invite, never a public link.",
      integrations:[{name:"Email notifications",purpose:"Optional weekly use-it-up digest of expiring ingredients."}],
      design:"Warm, appetising, kitchen-proof: big type, high contrast in bright light, photography where it is real, timers impossible to miss.",
      constraints:["Allergy and dietary filters are hard exclusions, never softened by ranking.","Nutrition figures, if shown, are labelled estimates with their source."],
      nonGoals:["No grocery ordering or delivery integration in v1.","No social feed or public recipe publishing in v1."]};},
    fitness:function(){return{
      pitch:p.name+" builds "+(p.withPhrase||"workout plans")+" around the equipment, time, and body in front of it, then adjusts next week from what was actually completed.",
      problem:"Generic plans ignore injuries, equipment, and missed days, so people either get hurt, get bored, or quit when week three assumes a life they do not have.",
      journey:["Athlete sets goal, equipment, days per week, and any limitations","A weekly plan appears with sessions matched to available time","Each session logs sets, reps, and effort in seconds between exercises","Next week adapts: progression where earned, deload where life happened"],
      features:[
        F("Plan builder","Goal, experience, equipment, session length, and limitations produce a weekly plan with named sessions and exercise substitutions for missing kit.","Intake form, week view, substitution actions"),
        F("Session logging","Sets, reps, load, and perceived effort logged with last time's numbers beside each exercise and a rest timer built in.","Exercise rows, set inputs, rest timer"),
        F("Adaptive progression","Completed work drives next week's loads and volume; missed or brutal sessions trigger sensible reductions instead of punishment.","Progression notes, adjusted targets, deload banner"),
        F("Progress and streaks","Volume, top sets, bodyweight trend, and consistency streaks computed from logged sessions only.","Charts, record badges, streak counter"),
        F("Coach view","A coach can programme for clients, see adherence, and comment on sessions, with client data visible only to their coach.","Client list, adherence table, comments")],
      screens:[S("Today","The session due now, ready to log.","Session card, set rows, timer"),
        S("Plan","The week and how it adapts.","Week grid, session detail, substitution actions"),
        S("Progress","Trends, records, and streaks.","Charts, badges"),
        S("Coach","Clients, adherence, and programming.","Client table, plan editor")],
      entities:[E("Athlete","id, user_id, goal, experience, equipment_json, limitations, coach_id","Has many Plans and Sessions"),
        E("Plan","id, athlete_id, week_start, status, notes","Has many PlannedSessions"),
        E("Session","id, athlete_id, plan_id, date, status, effort, notes","Has many ExerciseLogs"),
        E("ExerciseLog","id, session_id, exercise_name, sets_json, top_weight","Belongs to one Session"),
        E("Coach","id, user_id, name, specialties","Programmes for Athletes")],
      auth:"Email magic-link sign-in. Athletes see only their own data; coaches see only clients who accepted their invite. Health notes are private and deletable.",
      integrations:[{name:"Email notifications",purpose:"Session reminders and weekly plan summaries, with per-user opt-out."}],
      design:"Bold numbers, dark surfaces, one energetic accent, controls usable with sweaty hands and a phone on the gym floor.",
      constraints:["Plans respect stated limitations and never prescribe through pain; medical red flags route to a professional.","Progress claims come only from logged data."],
      nonGoals:["No medical diagnosis or rehabilitation prescription in v1.","No public leaderboards in v1."]};},
    habit:function(){return{
      pitch:p.name+" makes the "+subj+" streak impossible to ignore: one honest check-in a day, triggers logged when they hit, and money saved counted in real numbers.",
      problem:"Willpower fails in private. Without a visible streak, a plan for trigger moments, and proof of progress, one bad evening quietly becomes starting over.",
      journey:["Set the quit date, daily cost, and personal reasons in two minutes","Each day: one check-in, cravings logged with their trigger","Streak, money saved, and health milestones update from real check-ins","A slip is recorded honestly and the plan adjusts instead of resetting to shame"],
      features:[
        F("Daily check-in and streak","One tap confirms a clean day; the streak, longest streak, and total clean days compute from check-ins, never edited silently.","Check-in button, streak counter, calendar heatmap"),
        F("Craving log","Log a craving with trigger, intensity, and what helped, building a personal map of danger moments.","Quick-log form, trigger tags, intensity slider"),
        F("Money and milestones","Money saved from the user's own daily cost; health milestones labelled with their source, never invented timelines.","Savings counter, milestone timeline"),
        F("Slip recovery plan","A slip records what happened and surfaces the user's own reasons and next-step plan. The streak restarts; total progress does not vanish.","Slip form, reasons card, restart plan"),
        F("Support nudges","Scheduled reminders at the user's hardest times of day, written in their own words where possible.","Reminder schedule, message editor")],
      screens:[S("Today","Streak, check-in, and craving quick-log.","Streak hero, check-in button, craving button"),
        S("Triggers","When cravings hit and what helped.","Trigger chart, craving history"),
        S("Progress","Money saved, milestones, calendar.","Counters, heatmap, milestone list"),
        S("Plan","Reasons, reminders, and slip recovery.","Reasons editor, reminder settings")],
      entities:[E("QuitPlan","id, user_id, quit_date, daily_cost_cents, reasons_json, created_at","Belongs to one user"),
        E("CheckIn","id, user_id, date, clean, note","Belongs to one user"),
        E("Craving","id, user_id, trigger, intensity, helped, created_at","Belongs to one user"),
        E("Slip","id, user_id, happened_at, trigger, lesson","Belongs to one user")],
      auth:"Email magic-link sign-in; every record is private. Nothing about the habit is ever shared without an explicit action.",
      integrations:[{name:"Push notifications",purpose:"Hard-time-of-day nudges with per-user opt-out and quiet hours."}],
      design:"Calm and non-judgmental: streak as hero number, warm accent, no red shame states, readable at the exact moment willpower is low.",
      constraints:["Health milestone claims cite their source or are not shown.","A slip never deletes history or total progress."],
      nonGoals:["No medical advice or cessation medication guidance in v1.","No social comparison or public streaks in v1."]};},
    invoice:function(){return{
      pitch:p.name+" lets "+actor.toLowerCase()+" send a professional invoice from the job site in under a minute, then chases late payment automatically until the money lands.",
      problem:"Invoices get written at night from memory, sent late, and chased awkwardly by text. Cash flow suffers not from lack of work but from paperwork nobody has time for.",
      journey:["Finish the job, open the app, pick the client","Line items, photos of the work, and terms in under a minute","Invoice sends by email and text with a pay-online link","Automatic reminders escalate politely until it is paid"],
      features:[
        F("One-minute invoice builder","Client picker, line items with saved rates, tax handling, photos of completed work, and terms — designed for one hand on a phone.","Client search, line-item rows, photo attach, send button"),
        F("Pay-online link","Every invoice carries a card payment link; payment status updates the ledger automatically via webhook.","Payment link, status badges, webhook log"),
        F("Automatic late reminders","A polite escalation ladder — due soon, due, overdue — sent automatically and logged, so chasing never feels personal.","Reminder schedule, send log, template preview"),
        F("Client and job history","Every client with their jobs, invoices, balances, and notes, searchable from the van.","Client list, balance badges, job timeline"),
        F("Money dashboard","Outstanding, overdue, and paid-this-month totals computed from real invoices, exportable for the accountant.","Totals cards, overdue list, export button")],
      screens:[S("Invoices","Outstanding, overdue, and paid at a glance.","Status tabs, invoice rows, totals"),
        S("New invoice","Build and send in under a minute.","Client picker, line items, send action"),
        S("Clients","History and balances per client.","Client cards, job timeline"),
        S("Money","Cash-flow totals and export.","Summary cards, export actions")],
      entities:[E("Client","id, owner_id, name, email, phone, address, notes","Has many Invoices"),
        E("Invoice","id, owner_id, client_id, number, status, total_cents, tax_cents, due_at, sent_at, paid_at","Belongs to one Client; has many LineItems"),
        E("LineItem","id, invoice_id, description, quantity, unit_price_cents","Belongs to one Invoice"),
        E("Reminder","id, invoice_id, stage, sent_at, channel","Belongs to one Invoice")],
      auth:"Email magic-link sign-in; invoices and client data are private to the business. Clients see only their own invoice through a signed link.",
      integrations:[{name:"Stripe",purpose:"Card payment links and payment webhooks; test mode first, keys in environment variables."},
        {name:"Email notifications",purpose:"Invoice delivery and the reminder ladder, logged once sent."},
        {name:"SMS",purpose:"Optional text delivery for clients who ignore email."}],
      design:"Ledger-clear and job-site proof: huge totals, status colours for due and overdue, every action reachable one-handed in bright light.",
      constraints:["Invoice numbers are sequential and never reused, even after deletion.","Totals are computed from line items server-side, never typed by hand."],
      nonGoals:["No full accounting, payroll, or tax filing in v1.","No client portal accounts in v1 — signed links only."]};},
    learn:function(){return{
      pitch:p.name+" turns "+subj+" into short daily sessions that adapt to what the learner actually remembers, so progress compounds instead of resetting every Monday.",
      problem:"Courses front-load motivation and back-load forgetting. Without spaced repetition and honest level checks, learners feel busy while retaining almost nothing.",
      journey:["Placement check sets the starting level in five minutes","A daily session mixes new material with due reviews","Mistakes schedule their own re-tests at growing intervals","Streaks and mastery bars show real retention, not time spent"],
      features:[
        F("Placement and level path","A short diagnostic places the learner, and the path unlocks by demonstrated mastery, not by calendar.","Diagnostic flow, level map, mastery gates"),
        F("Daily adaptive session","New items, due reviews, and weak spots combined into one session sized to the minutes available.","Session player, progress bar, answer feedback"),
        F("Spaced repetition","Every item carries a review schedule that stretches with correct recall and shrinks after mistakes.","Review queue, due counts, retention stats"),
        F("Mistake notebook","Errors collect with explanations and reappear until answered correctly twice in a row.","Mistake list, explanation cards"),
        F("Streaks and mastery","Consistency streaks and per-topic mastery computed from answers, never from minutes logged.","Streak counter, topic bars")],
      screens:[S("Today","The daily session and due reviews.","Session card, due count, streak"),
        S("Path","Levels and topics with mastery state.","Level map, topic cards"),
        S("Mistakes","Errors to fix with explanations.","Mistake list, retry actions"),
        S("Progress","Retention and consistency over time.","Charts, mastery bars")],
      entities:[E("Learner","id, user_id, level, daily_minutes, streak, created_at","Has many Attempts"),
        E("Item","id, topic, prompt, answer, explanation, difficulty","Reviewed via ReviewSchedules"),
        E("Attempt","id, learner_id, item_id, correct, answered_at, response_ms","Belongs to one Learner and one Item"),
        E("ReviewSchedule","id, learner_id, item_id, due_at, interval_days, ease","Belongs to one Learner and one Item")],
      auth:"Email magic-link sign-in; learning data is private. No public ranking of learners in v1.",
      integrations:[{name:"Push notifications",purpose:"Daily session nudges at the learner's chosen time, with opt-out."}],
      design:"Focused and encouraging: one question at a time, instant kind feedback, progress visible without gamification clutter.",
      constraints:["Mastery is computed from answers, never from time spent.","Placement can be retaken; level is never locked by a bad day."],
      nonGoals:["No live human tutoring marketplace in v1.","No certificates or accredited claims in v1."]};},
    marketplace:function(){return{
      pitch:p.name+" is a focused shopfront for "+subj+": makers list in minutes, buyers check out in one flow, and every order stays trackable from payment to doorstep.",
      problem:"Selling "+subj+" means either a giant platform's fees and rules, or orders scattered across messages with payments chased by hand.",
      journey:["Maker photographs a piece, sets price and stock, and lists it in minutes","Buyer finds it through search and category browsing","Checkout, payment, and confirmation happen in one flow","Maker ships, buyer tracks, both see the same order status"],
      features:[
        F("Listings with stock control","Photos, story, price, variants, and stock per listing. Sold-out pieces stop selling automatically and can take a waitlist.","Listing form, photo upload, stock field"),
        F("Browse and search","Category browsing and search with honest result counts, price filters, and maker pages that tell the story behind the work.","Search bar, filter rail, product grid, maker header"),
        F("Checkout and orders","One-flow card checkout, order confirmation, and a status timeline both sides can see.","Cart, checkout form, order timeline"),
        F("Maker workspace","Listings, orders to fulfil, shipping labels info, and payout status in one place.","Orders table, fulfilment actions, payout summary")],
      screens:[S("Browse","Discover "+subj+" by category and search.","Search, filters, product grid"),
        S("Listing detail","The piece, its story, stock, and buy action.","Gallery, price, stock, maker card"),
        S("Checkout","Pay and confirm in one flow.","Form, payment element, confirmation"),
        S("Maker workspace","Run the shop.","Listings, orders, payouts")],
      entities:[E("Maker","id, user_id, shop_name, story, payout_status","Owns Listings"),
        E("Listing","id, maker_id, title, description, price_cents, stock, photo_urls, status","Belongs to one Maker"),
        E("Order","id, buyer_email, total_cents, status, payment_id, created_at","Has many OrderItems"),
        E("OrderItem","id, order_id, listing_id, quantity, unit_price_cents","Belongs to one Order and one Listing")],
      auth:"Makers sign in with email and password. Buyers check out as guests; an account adds order history. Maker payout details never touch the app database.",
      integrations:[{name:"Stripe",purpose:"Checkout, refunds, and maker payouts; test mode first, keys in environment variables."},
        {name:"Email notifications",purpose:"Order confirmations and shipping updates, logged once sent."}],
      design:"Product-first and warm: generous photography, prices and stock impossible to miss, maker stories given real space.",
      constraints:["Stock decrements atomically at purchase; overselling is impossible.","Fees shown to makers before listing, never surprise-deducted."],
      nonGoals:["No auctions or bidding in v1.","No international shipping calculation in v1."]};},
    support:function(){return{
      pitch:p.name+" answers "+subj+" questions from the real policy documents, cites the section it used, and hands off to a human the moment a question leaves its lane.",
      problem:"Support queues drown in repeat questions while customers wait hours for answers that already exist in the help centre — and generic chatbots invent policy when they cannot find it.",
      journey:["Customer asks in plain words, any hour","The answer comes from policy documents with the section cited","Anything involving safety, large refunds, or legal threats escalates to a human with full context","Unanswered questions become a report that improves the docs"],
      features:[
        F("Policy-grounded answers","Answers are retrieved from the operator's own policy and help documents, with citations. When the documents do not cover a question, it says so instead of inventing.","Chat interface, citation links, confidence indicator"),
        F("Escalation rules","Safety incidents, chargebacks over a set threshold, and legal threats route to a human immediately, with the conversation attached.","Escalation banner, handoff form, queue view"),
        F("Operator console","Review conversations, correct answers, and see which questions had no policy coverage.","Conversation list, correction editor, gap report"),
        F("Tone and guardrails","Warm, concise voice set by the operator; never shares another customer's data, never invents prices or refund amounts.","Voice settings, guardrail toggles, test console")],
      screens:[S("Customer chat","Ask and get a cited answer or a human.","Chat thread, citations, handoff button"),
        S("Operator console","Conversations, escalations, and gaps.","Queue, conversation detail, gap report"),
        S("Documents","Policy sources the answers draw from.","Document list, upload, coverage stats"),
        S("Settings","Voice, thresholds, and escalation rules.","Settings form, test console")],
      entities:[E("Conversation","id, customer_email, status, escalated_reason, created_at","Has many Messages"),
        E("Message","id, conversation_id, role, text, citations_json, created_at","Belongs to one Conversation"),
        E("PolicyDocument","id, title, source_url, version, updated_at","Grounds answers"),
        E("Escalation","id, conversation_id, reason, assigned_to, status, created_at","Belongs to one Conversation")],
      auth:"Customers chat as guests or signed-in users; operators sign in with email and password. Conversation data is private and deletable.",
      integrations:[{name:"Model API",purpose:"Answer generation through the operator's own OpenAI-compatible endpoint and key, server-side only, grounded in retrieved policy text."},
        {name:"Email notifications",purpose:"Escalation alerts to the human queue."}],
      design:"Calm and trustworthy: chat that feels like a person who read the policy, citations one tap away, handoff never hidden.",
      constraints:["No answer without a retrieved source or an explicit I-don't-know.","Escalation categories bypass the model entirely."],
      nonGoals:["No outbound marketing messages in v1.","No voice phone support in v1."]};},
    coding:function(){return{
      pitch:p.name+" pairs with developers inside the repo: it reads the code, proposes diffs with reasoning, and runs the tests before asking anyone to merge.",
      problem:"AI coding help that cannot see the repo produces plausible code that breaks conventions, misses edge cases, and costs more review time than it saves.",
      journey:["Developer describes the task and points at the repo","The agent reads relevant files and proposes a plan before editing","Diffs arrive with reasoning and test results attached","Developer approves, edits, or rejects each change — nothing merges itself"],
      features:[
        F("Repo-aware planning","Reads project structure, conventions, and relevant files, then states a plan with files it will touch before writing code.","Plan view, file list, approve/edit actions"),
        F("Diff proposals with reasoning","Each change is a reviewable diff explaining why, referencing existing patterns in the codebase.","Diff viewer, reasoning panel, accept/reject per hunk"),
        F("Test and build verification","Runs the project's own tests and build after changes; failures are reported with output, never hidden.","Test run panel, pass/fail summary, logs"),
        F("Secrets and safety guardrails","Never writes secrets into code, never runs destructive commands without confirmation, and flags risky changes explicitly.","Guardrail log, confirmation dialogs")],
      screens:[S("Task","Describe the job and review the plan.","Task form, plan view"),
        S("Diff review","Changes with reasoning and test results.","Diff viewer, test panel"),
        S("History","Past tasks and their outcomes.","Task list, status badges"),
        S("Settings","Repo connection, model endpoint, permissions.","Settings form, connection status")],
      entities:[E("Task","id, user_id, repo, description, status, created_at","Has many Changes"),
        E("Change","id, task_id, file_path, diff, reasoning, status","Belongs to one Task"),
        E("TestRun","id, task_id, command, passed, output, ran_at","Belongs to one Task")],
      auth:"Email magic-link sign-in. Repo access uses scoped tokens the user supplies, stored encrypted, revocable in one action.",
      integrations:[{name:"GitHub",purpose:"Repo reading, branches, and pull requests with the user's scoped token."},
        {name:"Model API",purpose:"Reasoning through the user's own OpenAI-compatible endpoint and key, server-side only."}],
      design:"Developer-native: monospace where code lives, diffs first-class, status and test results impossible to miss.",
      constraints:["Nothing merges or deploys without explicit human approval.","Secrets are never written into code or logs."],
      nonGoals:["No autonomous production deployment in v1.","No training on private repo code."]};},
    track:function(){return{
      pitch:p.name+" keeps "+subj+" in one shared, timestamped record, so "+actor.toLowerCase()+" always know what happened, what is due, and what was missed.",
      problem:subj.charAt(0).toUpperCase()+subj.slice(1)+" currently live in memory and message threads, so entries get doubled, skipped, or argued about, and nobody can prove the history.",
      journey:["Open Today and see what is due, done, and overdue for "+subj,"Log an entry in under ten seconds, prefilled from the usual pattern","Reminders fire ahead of due times; missed windows escalate visibly","History shows patterns over weeks, exportable whenever proof is needed"],
      features:[
        F("Quick logging for "+subj,"One-tap entry with sensible defaults, optional note, timestamp, and who logged it. Editing never rewrites history silently — changes are marked.","Quick-log button, amount/detail fields, undo toast"),
        F("Schedule and reminders","Recurring expectations for "+subj+" with reminder lead times and overdue escalation to everyone sharing the record.","Schedule editor, reminder settings, overdue banner"),
        F("History and trends","Filterable timeline with totals and streaks computed from real entries, so patterns are obvious early.","Timeline, date filters, trend chart"),
        F("Sharing","Invite the people who share this responsibility; everyone sees the same record, so nothing is logged twice by accident.","Invite form, member list, attribution on entries")],
      screens:[S("Today","Due, done, and overdue for "+subj+".","Status cards, quick-log actions"),
        S("History","Every entry, filterable and exportable.","Timeline, filters, export button"),
        S("Schedule","Recurring pattern and reminder timing.","Pattern editor, reminder toggles"),
        S("Sharing and settings","Members, roles, and notification controls.","Invite form, member list")],
      entities:[E(Obj+"Entry","id, owner_id, logged_by, recorded_at, amount, note, created_at","Belongs to one owner; attributed to who logged it"),
        E(Obj+"Schedule","id, owner_id, time_of_day, days_of_week, target, active","Generates expected entries"),
        E("Member","id, owner_id, email, role, notification_preferences","Shares the record"),
        E("Reminder","id, schedule_id, due_at, sent_at, acknowledged_by, status","Fires ahead of a due entry")],
      auth:"Email magic-link sign-in. The owner invites members; members log and view, only the owner edits schedules and membership.",
      integrations:[{name:"Push notifications",purpose:"Due and overdue nudges with per-member opt-out."},
        {name:"Email notifications",purpose:"Weekly summary of totals and missed entries."}],
      design:"Calm, high-contrast, one-thumb friendly: status colours reserved for due, overdue, and done; the log action always within reach.",
      constraints:["History is append-only; corrections are marked, never silent.","Totals compute from entries, never typed by hand."],
      nonGoals:["No social feed or public sharing in v1.","No medical or professional advice in v1."]};},
    chat:function(){return{
      pitch:p.name+" is a "+subj+" with a defined personality, real memory of past conversations, and guardrails that keep it in role.",
      problem:"Generic chat resets every session, drifts out of character, and has no memory of what mattered last time, so the relationship never builds.",
      journey:["User opens the chat and is greeted in character, with context from last time","Conversation flows with memory of preferences and past topics","The companion checks in on open threads instead of starting cold","User controls memory: view, edit, or erase what is remembered"],
      features:[
        F("Persona with guardrails","A defined voice, role, and refusal boundaries that hold across sessions, editable by the owner.","Persona editor, guardrail toggles, test chat"),
        F("Conversation memory","Preferences, facts, and open threads remembered with consent, summarised visibly, and erasable per item.","Memory list, edit/erase actions"),
        F("Check-ins","Gentle follow-ups on open threads at times the user chooses, never spammy, always opt-out.","Check-in schedule, message preview")],
      screens:[S("Chat","The conversation, in character, with memory.","Chat thread, memory chip"),
        S("Memory","What is remembered, editable and erasable.","Memory list, actions"),
        S("Persona","Voice, role, and guardrails.","Persona form, test chat")],
      entities:[E("Conversation","id, user_id, started_at, summary","Has many Messages"),
        E("Message","id, conversation_id, role, text, created_at","Belongs to one Conversation"),
        E("Memory","id, user_id, fact, source, created_at","Belongs to one user; erasable")],
      auth:"Email magic-link sign-in; conversations and memory are private and deletable.",
      integrations:[{name:"Model API",purpose:"Conversation through the user's own OpenAI-compatible endpoint and key, server-side only."}],
      design:"Warm and personal: generous type, calm surfaces, memory visible rather than mysterious.",
      constraints:["Memory is consent-based, visible, and erasable.","The companion never claims to be human."],
      nonGoals:["No therapy or medical advice in v1.","No public personas marketplace in v1."]};},
    manage:function(){return{
      pitch:p.name+" gives "+actor.split(",")[0].toLowerCase()+" one workspace for "+subj+": what is on hand, what is running low, and what changed, without a spreadsheet held together by hope.",
      problem:subj.charAt(0).toUpperCase()+subj.slice(1)+" tracked in sheets and memory means stock-outs discovered too late, counts nobody trusts, and reordering by gut feel.",
      journey:["Open the workspace and see levels, low-stock warnings, and recent changes","Adjust counts in seconds as things arrive or get used","Low-stock items collect into a reorder list automatically","History shows usage patterns so ordering gets smarter each month"],
      features:[
        F("Live "+subj+" levels","Every item with quantity, unit, location, and low-stock threshold, searchable and filterable in seconds.","Item table, search, low-stock badges"),
        F("Fast adjustments","Receive, use, waste, and recount actions with reason codes, so every change is explained in history.","Adjustment form, reason picker, undo"),
        F("Reorder list","Items below threshold collect into a reorder list with suggested quantities from usage history.","Reorder list, suggested quantities, export"),
        F("Usage history","Consumption patterns per item over time, computed from adjustments, for smarter ordering.","History timeline, usage chart")],
      screens:[S("Workspace","Levels and warnings at a glance.","Summary cards, low-stock list"),
        S("Items","Search, filter, and adjust every item.","Item table, adjustment actions"),
        S("Reorder","What to buy next, with quantities.","Reorder list, export button"),
        S("History","Every change with its reason.","Timeline, filters")],
      entities:[E("Item","id, owner_id, name, sku, unit, quantity, low_threshold, location","Has many Adjustments"),
        E("Adjustment","id, item_id, change, reason, actor_id, created_at","Belongs to one Item"),
        E("ReorderEntry","id, item_id, suggested_quantity, status, created_at","Belongs to one Item")],
      auth:"Email magic-link sign-in; staff roles separate viewing, adjusting, and administering thresholds.",
      integrations:[{name:"Email notifications",purpose:"Daily low-stock digest to the owner."}],
      design:"Operational and clear: tabular numbers, warning colours reserved for low stock, usable standing in a stockroom.",
      constraints:["Every quantity change carries a reason and an actor.","Counts never go negative without an explicit recount."],
      nonGoals:["No point-of-sale or accounting in v1.","No supplier ordering automation in v1."]};},
    generic:function(){return{
      pitch:p.name+" gives "+actor.split(",")[0].toLowerCase()+" one focused place to "+(p.actionPhrase||("work with "+subj))+", replacing scattered notes and manual follow-up with a clear, phone-friendly workflow.",
      problem:"Work on "+subj+" currently lives in memory, message threads, and spreadsheets, so steps get missed, status is invisible, and nobody can prove what happened.",
      journey:["Arrive and immediately see the current state of "+subj+" and the next action","Create or open a "+obj+" record with validated fields","Complete the core action — "+(p.actionPhrase||"the main job")+" — with a visible confirmation","Return later to history that reflects exactly what happened"],
      features:[
        F(cap(p.actionVerb)+" "+subj,"The core flow for "+subj+": clear entry point, validated input, persisted result, and a confirmation the person can revisit. Nothing is a visual stub.","Primary action, validated form, result view"),
        F(Obj+" records","Create, revise, and retire "+obj+" records with search, status, and ownership enforced on every query.","Searchable list, create/edit form, status badges"),
        F("Status and reminders","A home view answering what needs attention now, with time-based nudges for upcoming and overdue items.","Status cards, attention list, reminder settings"),
        F("History and export","A complete, filterable history of changes, exportable as a file the owner controls.","Timeline, filters, export button")],
      screens:[S("Home","Status of "+subj+" at a glance and the next action.","Status cards, attention list, primary action"),
        S(cap(subj),"Search, filter, and open every "+obj+" record.","Search, filter chips, card list"),
        S(Obj+" detail","One "+obj+" in full, with history and actions.","Detail sections, history, edit action"),
        S("Settings","Preferences, reminders, and account controls.","Settings form, toggles")],
      entities:[E(Obj,"id, owner_id, title, status, due_at, notes, created_at, updated_at","Belongs to one owner; every query owner-scoped"),
        E("Owner","id, email, display_name, created_at","Owns "+Obj+" records"),
        E("ActivityLog","id, record_id, actor_id, action, created_at","Belongs to one "+Obj)],
      auth:"Email magic-link sign-in. Every "+obj+" record belongs to an owner, and every query is owner-scoped server-side, so one person can never read another person's data.",
      integrations:[{name:"Email notifications",purpose:"Confirmations and reminders triggered by real record changes, logged once sent."}],
      design:"Calm neutral surfaces, one confident accent colour, generous spacing, large tap targets, status colours reserved for meaning.",
      constraints:["Scope is exactly this spec: no unrelated features, no social layer, no settings sprawl."],
      nonGoals:["Anything not listed in the feature specs is out of scope for v1."]};}};
    var spec=(B[p.category]||B.generic)();
    spec.name=p.name;spec.user=actor;spec.category=p.category;
    return spec;
  }

  /* ---------- the synthesis: input -> complete spec form ---------- */
  function meta(source,confidence,why){return{source:source,confidence:confidence,why:why||""};}
  function inferName(doc,raw,domain,opts){
    if(opts.projectName)return{name:clean(opts.projectName),meta:meta("input","high","You named it.")};
    var t=clean(doc.title||"");
    if(t&&t.length<=40&&!/^(an?|the)\s/i.test(t)&&words(t).length<=5)
      return{name:t.split(/\s+[—-]\s+/)[0],meta:meta("input","high","Taken from the document title.")};
    if(domain)return{name:domain.name,meta:meta("decision","medium","Astrid suggested a working name from the concept. Rename freely.")};
    var subj=(raw.match(/(?:app|tool|platform|site|system)\s+(?:for|to)\s+([a-z][a-z ]{2,40})/i)||[])[1];
    if(subj){var w=words(subj).filter(function(x){return !/^(tracking|managing|helping|the|a|an|my|your)$/.test(x);}).slice(0,2);
      if(w.length)return{name:titleCase(w.join(" "))+" Hub",meta:meta("decision","low","Working name derived from the description. Rename freely.")};}
    return{name:"Untitled Product",meta:meta("decision","low","No name in the input; Astrid left a placeholder you should replace.")};
  }
  function inferUser(doc,raw,domain){
    if(domain)return{value:domain.user,meta:meta("inferred","high","Inferred from the kind of product described.")};
    var m=raw.match(/\bfor\s+([a-z][a-z ]{2,40}?)(?:\s+who|\s+that|\.|,|$)/i);
    if(m&&words(m[1]).length>=2)return{value:cap(paraphrase(m[1].trim())),meta:meta("inferred","medium","Read from who the description says it serves.")};
    return{value:"Busy operators who currently run this workflow from memory, messages, and spreadsheets",meta:meta("decision","low","No audience named; Astrid assumed the operator, not the end customer. Edit if wrong.")};
  }
  function synthesize(doc,rawText,opts){
    opts=opts||{};doc=doc||{};
    var raw=String(rawText||doc.rawText||"");
    if(!raw)raw=[doc.overview].concat(doc.features||[],doc.pages||[],doc.data||[]).join("\n");
    var domain=domainFor(raw+" "+(doc.overview||""));
    var profile=ArchSubject?ArchSubject.profile(raw):null;
    var subj=profile?subjectSpec(profile,raw):null;
    if(domain&&domain.key==="petcare"&&profile){
      var animal=(raw.match(/\b(ferrets?|dogs?|cats?|puppies|kittens?)\b/i)||[])[1];
      if(animal&&!/ferret/i.test(animal)){
        var sing=ArchSubject.singular(animal.toLowerCase());
        var clone=JSON.parse(JSON.stringify(domain));
        var swap=function(t){return String(t).replace(/FerretFeed/g,cap(sing)+"Feed").replace(/ferrets/g,sing+"s").replace(/Ferrets/g,cap(sing)+"s").replace(/ferret/g,sing).replace(/Ferret/g,cap(sing));};
        clone.name=swap(clone.name);clone.user=swap(clone.user);clone.problem=swap(clone.problem);
        clone.journey=clone.journey.map(swap);
        clone.features=clone.features.map(function(f){return{name:swap(f.name),behaviour:swap(f.behaviour),ui:swap(f.ui),states:f.states};});
        clone.screens=clone.screens.map(function(x){return{name:swap(x.name),purpose:swap(x.purpose),components:swap(x.components)};});
        clone.entities=clone.entities.map(function(e){return{name:swap(e.name),fields:e.fields,relationships:swap(e.relationships)};});
        clone.auth=swap(clone.auth);clone.design=swap(clone.design);
        clone.pitch=function(n){return n+" keeps every "+sing+"'s meal timetable in one shared place, nudges the right caretaker before each feeding, and records what was actually served.";};
        domain=clone;
      }
    }
    var decisions=[],metaMap={};
    var shortMode=(doc.features||[]).filter(function(f){return clean(f).length>2;}).length<3;
    var keepDomain=domain&&(domain.key==="claims"||domain.key==="petcare"||domain.key==="rental");
    function decide(field,text){decisions.push(text);metaMap[field]=meta("decision","medium",text);}
    var nameInfo=inferName(doc,raw,shortMode&&!keepDomain?null:domain,opts);
    if(shortMode&&!keepDomain&&subj&&!opts.projectName&&!/^\s*#/.test(raw)){
      nameInfo={name:subj.name,meta:meta("decision","medium","Working name built from your subject ("+profile.subjectPhrase+"). Rename freely.")};
    }
    metaMap.name=nameInfo.meta;
    var name=nameInfo.name;
    var userInfo=(shortMode&&!keepDomain&&subj)?{value:subj.user,meta:meta("inferred","high","Read from who this subject serves: "+profile.subjectPhrase+".")}:inferUser(doc,raw,domain);
    metaMap.targetUser=userInfo.meta;

    /* features: parsed -> transformed; none parsed -> domain MVP or generic core */
    var parsedFeatures=(doc.features||[]).filter(function(f){return clean(f).length>2;});
    var poorQuality=parsedFeatures.filter(function(f){return /^(a|an|the|for each|click|input|extraction|evidence|verdicts)\b/i.test(clean(f))||words(f).length>14;}).length;
    var useDomainSpecs=domain&&(domain.key==="claims"||poorQuality>=Math.max(2,parsedFeatures.length/2));
    var features=useDomainSpecs?domain.features.slice():parsedFeatures.slice(0,14).map(featureSpec);
    if(useDomainSpecs)metaMap.features=meta("inferred","high","Astrid distilled the document into the product's actual capabilities instead of copying its section bullets.");
    else if(features.length>=3)metaMap.features=meta("input","high","Every capability in the input, rewritten as a buildable spec with behaviour, UI, and states.");
    else if(keepDomain){features=domain.features.slice();metaMap.features=meta("inferred","high","The description named the concept, not the feature set, so Astrid designed the smallest complete MVP for it.");}
    else if(subj){features=subj.features.slice();metaMap.features=meta("inferred","high","Designed around your subject — "+profile.subjectPhrase+" — for "+profile.actor.toLowerCase()+". Cut or extend rows freely.");}
    else{
      var subj=shortPhrase((raw.match(/(?:tracking|managing|organising|organizing)\s+([a-z][a-z ]{2,40})/i)||[])[1]||"records",4);
      features=[
        F("Capture and organise "+subj,"Create, revise, and retire records for "+subj+" with validated forms and immediate persistence. Nothing lives only in local component state.","List with search, create/edit form, delete confirmation"),
        F("At-a-glance status","A home view that answers what needs attention now: due, overdue, and recently changed, computed from real records.","Status cards, attention list, recent activity"),
        F("Reminders","Time-based nudges for upcoming and overdue items, with per-person opt-out and a send log.","Reminder settings, overdue banner"),
        F("History and export","A complete, filterable history of changes, exportable as a file the owner controls.","Timeline, filters, export button")];
      metaMap.features=meta("inferred","medium","Short description, so Astrid designed a complete core loop around it. Cut or extend rows freely.");
    }
    /* screens */
    var screens=useDomainSpecs&&domain.screens?domain.screens.slice():(doc.pages||[]).slice(0,12).map(screenSpec);
    if(useDomainSpecs)metaMap.screens=meta("inferred","high","Screens designed around the journey, since the document described reports rather than navigation.");
    else if(screens.length>=2)metaMap.screens=meta("input","high","Screens named in the input, each given a purpose and component list.");
    else if(keepDomain){screens=domain.screens.slice();metaMap.screens=meta("inferred","high","No screens named, so Astrid laid out the smallest set that covers the journey.");}
    else if(subj){screens=subj.screens.slice();metaMap.screens=meta("inferred","high","Screens laid out for "+profile.subjectPhrase+", covering the journey end to end.");}
    else{
      screens=[S("Home","Status at a glance and the next action.","Status cards, attention list, primary action"),
        S("Records","Search, filter, and open every record.","Search, filter chips, card list"),
        S("Record detail","One record in full, with its history and actions.","Detail sections, history, edit action"),
        S("Settings","Preferences, reminders, and account controls.","Settings form, toggles")];
      metaMap.screens=meta("inferred","medium","Derived from the feature set so navigation is decided, not improvised by the builder.");
    }
    /* components roll-up */
    var components=uniq(screens.reduce(function(a,s){return a.concat(s.components.split(",").map(clean));},[])
      .concat(features.reduce(function(a,f){return a.concat(f.ui.split(",").map(clean));},[]))).slice(0,18);
    metaMap.components=meta("inferred","high","Rolled up from every screen and feature spec so the builder reuses components instead of reinventing them.");
    /* entities */
    var entities=useDomainSpecs&&domain.entities?domain.entities.slice():(doc.data||[]).slice(0,12).map(entitySpec);
    if(useDomainSpecs)metaMap.entities=meta("inferred","high","Schema modelled from what the product must store, since the document named no entities.");
    else if(entities.length)metaMap.entities=meta("input","high","Entities from the input, fields completed where the document left them implicit.");
    else if(keepDomain){entities=domain.entities.slice();metaMap.entities=meta("inferred","high","No schema in the input, so Astrid modelled the records this product cannot function without.");}
    else if(subj){entities=subj.entities.slice();metaMap.entities=meta("inferred","high","Schema modelled from what "+profile.subjectPhrase+" must store.");}
    else{
      entities=[E("Record","id, owner_id, title, status, due_at, notes, created_at, updated_at","Belongs to one owner; every query owner-scoped"),
        E("Owner","id, email, display_name, created_at","Owns Records"),
        E("ActivityLog","id, record_id, actor_id, action, created_at","Belongs to one Record")];
      metaMap.entities=meta("inferred","medium","Minimal schema that supports capture, status, and history. Rename Record to your real noun.");
    }
    /* journey */
    var journey;
    if(keepDomain&&(useDomainSpecs||shortMode)){journey=domain.journey.slice();metaMap.journey=meta("inferred","high","The shortest path from opening the tool to the outcome it exists for.");}
    else if(shortMode&&subj){journey=subj.journey.slice();metaMap.journey=meta("inferred","high","The shortest path for "+profile.actor.toLowerCase()+" from opening "+name+" to the outcome it exists for.");}
    else{
      journey=["Arrive at "+screens[0].name+" and immediately see current status and the next action",
        "Move to "+(screens[1]?screens[1].name:"the main workspace")+" to find or create the record that matters",
        "Complete the core action: "+features[0].name.toLowerCase()+", with validation and a visible confirmation",
        "Return later to history and status that reflect exactly what happened, nothing reconstructed from memory"];
      metaMap.journey=meta("inferred","medium","Sequenced from the screens and features so the builder wires navigation around a real flow.");
    }
    /* pitch + problem */
    var pitch,problem;
    var labelledPitch=(doc.overview||"").match(/Pitch:\s*([^\n]+)/i);
    if(labelledPitch){pitch=clean(labelledPitch[1]);metaMap.pitch=meta("input","high","Edited in the form; prompts regenerate from your words here.");}
    else if(shortMode&&!keepDomain&&subj){pitch=subj.pitch;metaMap.pitch=meta("inferred","high","Written from your subject ("+profile.subjectPhrase+") and who it serves, in new words.");}
    else if(domain){pitch=domain.pitch(name);metaMap.pitch=meta("inferred","high","Written from the concept, in new words, not lifted from the input.");}
    else{
      var job=shortPhrase(features[0].name,6).toLowerCase();
      pitch=name+" gives "+userInfo.value.split(",")[0].toLowerCase()+" one focused place to "+job+", replacing scattered notes and manual follow-up with a clear, phone-friendly workflow.";
      metaMap.pitch=meta("inferred","medium","Composed from the audience and the core capability.");
    }
    var labelledProblem=(doc.overview||"").match(/Problem:\s*([^\n]+)/i);
    if(labelledProblem){problem=clean(labelledProblem[1]);metaMap.problem=meta("input","high","Edited in the form.");}
    else if(shortMode&&!keepDomain&&subj){problem=subj.problem;metaMap.problem=meta("inferred","high","The specific pain around "+profile.subjectPhrase+" this removes.");}
    else if(domain){problem=domain.problem;metaMap.problem=meta("inferred","high","The pain this category of tool exists to remove.");}
    else{problem="The work currently lives in memory, message threads, and spreadsheets, so steps get missed, status is invisible, and nobody can prove what happened.";
      metaMap.problem=meta("decision","low","No problem statement in the input; Astrid stated the usual one for this shape of tool. Replace with the real pain.");}
    /* auth */
    var authLines=(doc.auth||[]).map(clean).filter(Boolean);
    var auth;
    if(authLines.length&&/no accounts/i.test(authLines.join(" "))){
      auth="No accounts in v1: the tool works signed-out, nothing personal is stored server-side, and reviewer or admin actions sit behind a separate signed-in role.";
      metaMap.auth=meta("input","high","The input explicitly ruled accounts out for v1.");
    }else if(authLines.length&&!/not specified|mentioned in the document/i.test(authLines.join(" "))){
      auth=authLines.map(function(a){return cap(paraphrase(a.replace(/\.$/,"")))+".";}).join(" ");
      metaMap.auth=meta("input","high","Roles from the input, restated as enforceable rules.");
    }else if(false){
      auth="No accounts in v1: the tool works signed-out, nothing personal is stored server-side, and reviewer or admin actions sit behind a separate signed-in role.";
      metaMap.auth=meta("input","high","The input explicitly ruled accounts out for v1.");
    }else if(shortMode&&!keepDomain&&subj){auth=subj.auth;metaMap.auth=meta("inferred","high","Roles matched to "+profile.actor.toLowerCase()+" and who owns the "+profile.objectNoun+" data.");}
    else if(domain){auth=domain.auth;metaMap.auth=meta("inferred","high","Chosen to match who owns the data in this kind of product.");}
    else{
      auth="Email magic-link sign-in. Every record belongs to an owner, and every query is owner-scoped server-side, so one person can never read another person's data. No passwords to store or leak.";
      decide("auth","Astrid decision: magic-link accounts with owner-scoped data, because the records are personal. Switch to no-accounts if this is a public tool.");
    }
    /* integrations */
    var integrations=(doc.integrations||[]).slice(0,10).map(integrationSpec);
    if(integrations.length)metaMap.integrations=meta("input","high","Named in the input; each given a concrete job and a key-handling rule.");
    else if(shortMode&&subj){
      integrations=subj.integrations.slice();
      metaMap.integrations=meta("inferred","medium","Channels "+profile.subjectPhrase+" actually needs; each behind environment variables with an honest not-connected state.");
    }else{
      integrations=[{name:"Email notifications",purpose:INTEGRATION_PURPOSE["email notifications"]}];
      decide("integrations","Astrid decision: email notifications only, because reminders and confirmations need a channel. Remove if the tool is purely in-browser.");
    }
    /* design */
    var designLines=(doc.design||[]).map(clean).filter(Boolean);
    var design;
    if(designLines.length){
      var exactTokens=designLines.filter(function(d){return /#[0-9a-f]{6}|font|colors?:/i.test(d);});
      design=(domain?domain.design:designLines.map(function(d){return cap(paraphrase(d.replace(/\.$/,"")))+".";}).join(" "))
        +(exactTokens.length?" Exact values from the input: "+exactTokens.join("; ")+".":"");
      metaMap.design=meta("input","high","Colours and type from the input stay exact; mood restated as buildable direction.");
    }else if(shortMode&&!keepDomain&&subj){design=subj.design;metaMap.design=meta("inferred","medium","Direction matched to "+profile.subjectPhrase+" and where it gets used.");}
    else if(domain){design=domain.design;metaMap.design=meta("inferred","medium","Direction matched to where and how this gets used.");}
    else{
      design="Calm neutral surfaces, one confident accent colour, generous spacing, large tap targets, status colours reserved for meaning. No stock-photo clichés, no decorative gradients.";
      decide("design","Astrid decision: a restrained default system so the builder does not invent a brand. Replace with real colours and type when they exist.");
    }
    /* tech per builder */
    var stackMentioned=(doc.stack||[]).slice(0,8);
    var tech={};
    Object.keys(TARGETS).forEach(function(k){tech[k]=TARGETS[k].stack;});
    metaMap.tech=meta(stackMentioned.length?"input":"inferred",stackMentioned.length?"high":"medium",
      stackMentioned.length?"Stack named in the input ("+stackMentioned.join(", ")+"), translated into per-builder instructions."
                          :"No stack named, so each builder gets its strongest mainstream setup.");
    /* constraints + non-goals */
    var constraintLines=(doc.constraints||[]).map(clean).filter(Boolean);
    var constraints=[],nonGoals=[];
    constraintLines.forEach(function(c){
      var low=c.toLowerCase(),t=null;
      if(/robots|rate-limit|personal data/.test(low))t="Fetch only public pages, honour robots.txt, throttle requests, and never process personal data.";
      else if(/human review/.test(low))t="A person reviews every contradicted ruling before it is published.";
      else if(/test set|precision/.test(low))t="Maintain a known-answer test set, publish the measured precision, and rerun it after every change.";
      else if(/counsel|legal advice/.test(low))t="Get counsel to review the public-report model, dispute process, and takedown policy before launch; never present output as legal advice.";
      else if(/single static|no backend|no server|data leaves/.test(low))t="V1 is one static page: extraction runs in the browser with no backend, database, accounts, or external API, and submitted text stays on the device.";
      else if(/badge endpoint|url fetching|scheduled re-checks/.test(low)){nonGoals.push("Do not build in v1: "+paraphrase(c.replace(/\.$/,"").toLowerCase())+".");return;}
      else if(/^(no|never|do not|don't|not)\b/i.test(c)||/out of scope|non-goal/i.test(c)){nonGoals.push(cap(paraphrase(c.replace(/\.$/,"")))+".");return;}
      constraints.push(t||cap(paraphrase(c.replace(/\.$/,"")))+".");
    });
    if(constraints.length||nonGoals.length)metaMap.constraints=meta("input","high","Rules from the input, split into hard constraints and explicit non-goals.");
    if(!constraints.length&&shortMode&&subj)constraints=subj.constraints.slice();
    if(!constraints.length)constraints.push("Scope is exactly this spec: no unrelated features, no social layer, no settings sprawl.");
    if(!nonGoals.length&&shortMode&&subj)nonGoals=subj.nonGoals.slice();
    if(!nonGoals.length)nonGoals.push("Anything not listed in the feature specs is out of scope for v1, however easy it looks.");
    if(!constraintLines.length)decide("constraints","Astrid decision: v1 scope fenced to the feature list, because short descriptions otherwise balloon.");
    metaMap.nonGoals=metaMap.constraints;
    /* acceptance tests */
    var acceptance=(doc.acceptance||[]).map(function(a){
      if(/^verify:/i.test(a))return clean(a);
      return "Verify: "+paraphrase(clean(a).replace(/\.$/,"")).replace(/^./,function(c){return c.toLowerCase();})+".";
    });
    if(acceptance.length)metaMap.acceptance=meta("input","high","Done-criteria from the input, restated as testable checks.");
    else{
      acceptance=features.slice(0,5).map(function(f){return "Verify: "+f.name.toLowerCase()+" works end to end with real saved data, including its empty and error states.";});
      acceptance.push("Verify: the full journey completes on a 390px phone width with no horizontal scrolling and no console errors.");
      decide("acceptance","Astrid decision: acceptance tests generated from the feature specs, because the input named none.");
    }
    /* build order */
    var buildOrder=["Scaffold, routing, and the design system; every screen reachable, none functional yet",
      "Data model, auth, and ownership rules with labelled example records",
      "Core feature flow: "+features[0].name,
      features.length>1?"Remaining features in spec order: "+features.slice(1,5).map(function(f){return f.name;}).join(", "):"Harden the core flow against empty, loading, and error states",
      "Integrations behind environment variables, each with a logged test action",
      "Polish pass: responsive layout, accessibility, honest empty states, fake content removed",
      "Acceptance checklist walk-through, fix everything that fails, then deploy steps and required keys"];
    metaMap.buildOrder=meta("inferred","high","Ordered so data and ownership exist before features depend on them, and verification is last, not optional.");

    var spec={name:name,pitch:pitch,targetUser:userInfo.value,problem:problem,journey:journey,
      features:features,screens:screens,components:components,entities:entities,auth:auth,
      integrations:integrations,design:design,tech:tech,stackMentioned:stackMentioned,
      constraints:constraints,nonGoals:nonGoals,acceptance:acceptance,buildOrder:buildOrder,
      decisions:decisions,meta:metaMap,domain:domain?domain.key:"generic"};
    spec.emptyFields=emptyFields(spec);
    return spec;
  }
  function emptyFields(spec){
    var req={name:spec.name,pitch:spec.pitch,targetUser:spec.targetUser,problem:spec.problem,
      journey:spec.journey,features:spec.features,screens:spec.screens,components:spec.components,
      entities:spec.entities,auth:spec.auth,integrations:spec.integrations,design:spec.design,
      constraints:spec.constraints,nonGoals:spec.nonGoals,acceptance:spec.acceptance,buildOrder:spec.buildOrder};
    return Object.keys(req).filter(function(k){var v=req[k];return !v||(Array.isArray(v)&&!v.length)||(typeof v==="string"&&!v.trim());});
  }
  /* spec -> editable doc-shaped lines (Astrid import + legacy consumers) */
  function specToDoc(spec){
    return{title:spec.name,
      overview:"Pitch: "+spec.pitch+"\nTarget user: "+spec.targetUser+"\nProblem: "+spec.problem,
      features:spec.features.map(function(f){return f.name+" — "+f.behaviour+" UI: "+f.ui+". States: "+f.states;}),
      pages:spec.screens.map(function(s){return s.name+" — "+s.purpose+" Components: "+s.components;}),
      data:spec.entities.map(function(e){return e.name+": "+e.fields+". Relationships: "+e.relationships;}),
      auth:[spec.auth],
      integrations:spec.integrations.map(function(i){return i.name+" — "+i.purpose;}),
      design:[spec.design],stack:spec.stackMentioned||[],
      constraints:spec.constraints.concat(spec.nonGoals),
      acceptance:spec.acceptance.slice(),
      gaps:spec.decisions.slice()};
  }

  /* ---------- builder targets ---------- */
  var TARGETS={
    lovable:{name:"Lovable",stack:"React, Vite, TypeScript, Tailwind CSS, and shadcn/ui, with Supabase for Postgres, auth, and storage. One component file per screen section, shared components in a components folder, React Router for navigation, and row-level security enabled on every table.",
      notes:"Lovable works best one clear change per prompt. After each prompt, check the preview before sending the next. If it edits the wrong file, name the exact page or component in your follow-up.",
      structure:"Create pages under src/pages (one file per screen in this spec), shared UI under src/components, data access under src/lib, and Supabase migrations for every table. Name files after the screens and entities in this spec."},
    bolt:{name:"Bolt.new",stack:"A complete runnable full-stack project: React, Vite, TypeScript, and Tailwind on the front end, a small API layer, and a real database connection (Supabase or SQLite), never a mock-only data layer. The dev command must start clean with no manual fixes.",
      notes:"Bolt can scaffold a lot at once, which is exactly how it breaks. Send the sequenced prompts in order and let each finish. If the terminal shows errors, paste the exact error into the fix-it prompt.",
      structure:"Lay the project out as src/pages, src/components, src/lib, and server or api routes for anything needing secrets. Include a README with run commands and every required environment variable."},
    v0:{name:"v0",stack:"Next.js with the App Router, TypeScript, Tailwind CSS, and shadcn/ui. Polished production-quality screens first, then server actions or route handlers plus Supabase where persistence is needed. Every screen finished at phone and desktop widths.",
      notes:"v0 is strongest on UI. Generate screen by screen, then ask it to wire the data. Export to a repo early so you own the code.",
      structure:"One route folder per screen, shared components under components, server actions beside the routes that use them, and a lib folder for data access."},
    cursor:{name:"Cursor",stack:"Work in this repo file by file in TypeScript with Tailwind for styling. Read the existing structure first and match its conventions. Keep ARCHITECTURE.md updated with the data model and decisions. Before each step, list files you will create or change; after, run build and tests and fix what breaks.",
      notes:"Cursor needs repo context: keep the master prompt as a project rule or README in the repo, then send the sequenced prompts one at a time in Agent mode. Review diffs before accepting.",
      structure:"Follow the repo's existing layout. New screens, components, and data modules get their own files named after this spec; no thousand-line components."},
    replit:{name:"Replit",stack:"A runnable web app that starts with one Run press: React, Vite, TypeScript, and Tailwind front end, a small Node or Express API where secrets are needed, and Replit Database or Supabase for persistence. No manual setup steps for the user.",
      notes:"Replit Agent does best with one feature per prompt and frequent runs. Use checkpoints before big changes so you can roll back.",
      structure:"Keep client, server, and shared types in clearly named folders, with the run configuration committed so Run just works."},
    generic:{name:"your AI builder",stack:"A modern mainstream stack deployable anywhere: React, TypeScript, and Tailwind front end, managed Postgres such as Supabase for data and auth, and environment variables for every secret, never hard-coded keys.",
      notes:"Send prompts in order, verify after each, and keep the master prompt at the top of the thread so context is never lost.",
      structure:"Separate screens, shared components, and data access into named folders that mirror this spec."}
  };

  /* ---------- prompt generation FROM THE FORM ---------- */
  function bulletList(items){return items.map(function(x){return "- "+x;}).join("\n");}
  function buildPack(doc,opts){
    opts=opts||{};
    var raw=String(opts.rawText||(doc&&doc.rawText)||"");
    var spec=opts.spec||synthesize(doc,raw,opts);
    var t=TARGETS[opts.target]||TARGETS.generic;
    var guard=opts.guardrails!==false,mobile=opts.mobileFirst!==false;
    var guardText=guard?"\n\nHonesty rules, non-negotiable:\n- Invent no metrics, testimonials, customer logos, reviews, or user counts.\n- Seed or example records must be visibly labelled Example wherever they appear.\n- A stub must say so in the UI; never present unfinished behaviour as working.\n- Secrets live in environment variables only.\n- Empty states tell the person what to do next instead of showing fake content.":"";
    var mobileText=mobile?"\nDesign phone-first and verify at 390px width: no horizontal scrolling, tap targets at least 44px, primary actions reachable one-handed.":"";
    var featureText=spec.features.map(function(f,i){
      return (i+1)+". "+f.name+"\n   Behaviour: "+f.behaviour+"\n   Interface: "+f.ui+"\n   States: "+f.states;
    }).join("\n");
    var screenText=spec.screens.map(function(s){return "- "+s.name+": "+s.purpose+" Components: "+s.components+".";}).join("\n");
    var entityText=spec.entities.map(function(e){return "- "+e.name+" ("+e.fields+"). "+e.relationships;}).join("\n");
    var master=
      "Build "+spec.name+" in "+t.name+". This is a complete product brief: follow it as the source of truth, make the small decisions it leaves open, and flag any place you had to guess.\n\n"+
      "THE PRODUCT\n"+spec.pitch+"\nWho it serves: "+spec.targetUser+"\nThe pain it removes: "+spec.problem+"\n\n"+
      "THE JOURNEY\n"+spec.journey.map(function(j,i){return (i+1)+". "+j;}).join("\n")+"\n\n"+
      "FEATURE SPECIFICATIONS\n"+featureText+"\n\n"+
      "SCREENS\n"+screenText+"\n\n"+
      "SHARED COMPONENTS\nBuild these once and reuse them everywhere: "+spec.components.join(", ")+".\n\n"+
      "DATA MODEL\n"+entityText+"\nEnforce ownership in the database itself, not only in the interface.\n\n"+
      "AUTH AND ROLES\n"+spec.auth+"\n\n"+
      "INTEGRATIONS\n"+spec.integrations.map(function(i){return "- "+i.name+": "+i.purpose;}).join("\n")+"\n\n"+
      "DESIGN DIRECTION\n"+spec.design+mobileText+"\nSemantic HTML, labelled inputs, visible focus states, and contrast that passes WCAG AA.\n\n"+
      "TECHNICAL DECISIONS\n"+(spec.tech[opts.target]||t.stack)+"\n"+t.structure+"\nValidate every input, handle loading, empty, and error states on every screen, and keep secrets in environment variables.\n\n"+
      "HARD CONSTRAINTS\n"+bulletList(spec.constraints)+"\n\n"+
      "EXPLICIT NON-GOALS\n"+bulletList(spec.nonGoals)+"\n\n"+
      "BUILD ORDER\n"+spec.buildOrder.map(function(b,i){return (i+1)+". "+b;}).join("\n")+"\n\n"+
      "ACCEPTANCE TESTS\n"+bulletList(spec.acceptance)+guardText+
      "\n\nWork through the build order one step at a time. After each step report exactly what now works, the clicks that verify it, and anything stubbed or skipped, honestly.";
    var prompts=[{id:"master",title:"Master prompt — paste this first in "+t.name,body:master}];
    var recap="Context: "+spec.name+". "+spec.pitch+" Audience: "+spec.targetUser.split(",")[0]+".";
    if(opts.mode!=="single"){
      var seq=[];
      seq.push(["Prompt 1 — Scaffold, routing, design system",
        "Deliverable: a running shell with every screen reachable and the design system applied, no feature logic yet.\n"+
        "Screens to route: "+spec.screens.map(function(s){return s.name;}).join(", ")+".\n"+
        "Design direction: "+spec.design+"\n"+
        "Shared components to create now: "+spec.components.slice(0,8).join(", ")+".\n"+
        "Structure: "+t.structure+"\n"+
        "Verification: every route loads, navigation works at phone width, headings match the screen names in the brief, console is clean. Report the file list you created."]);
      seq.push(["Prompt 2 — Data model, auth, ownership",
        "Deliverable: the real data layer and account rules from the brief, with labelled Example records only.\n"+
        "Tables and fields:\n"+entityText+"\n"+
        "Auth and roles: "+spec.auth+"\n"+
        "Verification: sign up, sign in, sign out, refresh while signed in, and prove one owner cannot read another owner's records through the UI or the API. Report the schema you created."]);
      var chunk=spec.features.length>6?2:1,n=3;
      for(var i=0;i<spec.features.length;i+=chunk){
        var group=spec.features.slice(i,i+chunk);
        seq.push(["Prompt "+(n++)+" — Build: "+group.map(function(f){return f.name;}).join(" + "),
          "Deliverable: "+group.map(function(f){return f.name;}).join(" and ")+", wired to the real data layer, no mock arrays.\n"+
          group.map(function(f){return f.name+"\nBehaviour: "+f.behaviour+"\nInterface: "+f.ui+"\nStates: "+f.states;}).join("\n\n")+"\n"+
          "Screens involved: "+spec.screens.map(function(s){return s.name;}).join(", ")+". Reuse the shared components instead of duplicating them.\n"+
          "Verification: walk the behaviour end to end, trigger the empty and error states on purpose, and give me the exact clicks to repeat your test."]);
      }
      seq.push(["Prompt "+(n++)+" — Integrations",
        "Deliverable: each integration working or honestly reporting that it is not connected.\n"+
        spec.integrations.map(function(x){return "- "+x.name+": "+x.purpose;}).join("\n")+"\n"+
        "Keys go in environment variables; tell me precisely where each key comes from and where to paste it. A missing key must produce a clear not-connected state, never simulated success.\n"+
        "Verification: perform one real test action per integration and show me the logged result."]);
      seq.push(["Prompt "+(n++)+" — Polish, responsive, accessibility",
        "Deliverable: a polish pass with zero new features.\n"+
        "Check every screen: "+spec.screens.map(function(s){return s.name;}).join(", ")+". Consistent spacing and type, keyboard navigation, focus states, alt text, labelled forms, empty states with a next action, and every placeholder or invented number removed."+(mobile?" Verify 390px, tablet, and desktop widths with no horizontal scrolling.":"")+"\n"+
        "Verification: list each screen with pass or fix applied, and confirm every visible button does something real or was removed."]);
      seq.push(["Prompt "+(n++)+" — Acceptance tests, fixes, deploy handover",
        "Deliverable: every acceptance test passing, then a deploy handover.\n"+
        bulletList(spec.acceptance)+"\n"+
        "Fix failures at the root; do not weaken a test to make it pass. Then hand over: deploy steps in order, every environment variable required and where to obtain it, and an honest list of anything stubbed, skipped, or risky. Do not declare completion while a test fails."]);
      seq.forEach(function(s,i){prompts.push({id:"seq"+(i+1),title:s[0],body:recap+"\n\n"+s[1]+guardText});});
    }
    var fix=[
      ["Fix-it — Auth loop / redirect error","Sign-in is looping or failing on redirect. Do not rebuild auth from scratch. Check in order: the redirect and site URL match the live domain exactly rather than a preview address, the callback route exists, session persistence is configured, and protected-route logic is not bouncing signed-in people. Name the culprit, fix only that, and verify sign up, sign in, refresh, still signed in."],
      ["Fix-it — Blank page / white screen","The app renders a blank page. Find the actual runtime error first, name the file and line, and fix the root cause instead of wrapping everything in try/catch. Usual suspects: a bad import, an undefined value, a route that does not exist. Verify the screen renders with a clean console."],
      ["Fix-it — Build / deploy error","The build or deploy is failing. Read the exact error, fix that specific cause, and rebuild. Do not downgrade the stack or delete features to get green. Confirm environment variables exist in the deploy target, not only locally. Verify a clean production build."],
      ["Fix-it — Mobile layout broken","On a phone the layout breaks: overflow, overlap, or tiny tap targets. Fix responsive styling only: no horizontal scrolling at 390px, tap targets at least 44px, readable text without zoom, one-handed navigation. Leave desktop layout and feature logic untouched. Verify at phone and desktop widths."]
    ];
    fix.forEach(function(f,i){prompts.push({id:"fix"+(i+1),title:f[0],body:recap+"\n\n"+f[1]+"\n\nIf this stays stuck after two honest attempts, that is a Launch Medic job: free diagnosis inside Arch1tech, fixed price confirmed before any payment."});});
    /* overlap guard: prompts must not recycle the input */
    var before=0,after=0;
    prompts.forEach(function(p){
      before+=overlapMatches(p.body,raw).length;
      p.body=scrubOverlap(p.body,raw);
      after+=overlapMatches(p.body,raw).length;
    });
    return{projectName:spec.name,target:opts.target||"generic",targetName:t.name,notes:t.notes,
      prompts:prompts,spec:spec,overlap:{before:before,after:after,ngram:NGRAM}};
  }
  function packToMarkdown(pack,doc){
    var spec=pack.spec;
    var s="# "+pack.projectName+" — VibeCodeAI prompt pack for "+pack.targetName+"\n\nGenerated by Arch1tech VibeCodeAI: Astrid read the input, filled the spec form, and wrote these prompts from the form. "+pack.notes+"\n\n";
    if(spec){
      s+="## Astrid's spec form\n\n- Pitch: "+spec.pitch+"\n- Target user: "+spec.targetUser+"\n- Problem: "+spec.problem+"\n";
      s+="- Journey: "+spec.journey.join(" → ")+"\n";
      s+="- Features: "+spec.features.map(function(f){return f.name;}).join("; ")+"\n";
      s+="- Screens: "+spec.screens.map(function(x){return x.name;}).join("; ")+"\n";
      s+="- Entities: "+spec.entities.map(function(e){return e.name;}).join("; ")+"\n";
      if(spec.decisions.length)s+="\nAstrid decisions (defaults she filled where the input was silent):\n"+spec.decisions.map(function(d){return "- "+d;}).join("\n")+"\n";
      s+="\n";
    }
    pack.prompts.forEach(function(p){s+="## "+p.title+"\n\n```text\n"+p.body+"\n```\n\n";});
    return s;
  }

  /* ---------- direct import into Astrid ---------- */
  var ASTRID_IMPORT_KEY="arch1tech_astrid_import";
  var SOURCE_CAP=50000;
  function buildAstridImport(d,pack,sourceText,opts){
    opts=opts||{};pack=pack||{};
    var spec=pack.spec||synthesize(d,sourceText,opts);
    var understood=specToDoc(spec);
    var src=String(sourceText||"");
    var prompts=pack.prompts||[];
    return{version:2,source:opts.source||"vibecodeai",
      projectName:spec.name,target:pack.target||opts.target||"generic",
      targetName:pack.targetName||(TARGETS[opts.target]||TARGETS.generic).name,
      spec:spec,understood:understood,
      masterPrompt:prompts.length?prompts[0].body:"",
      promptTitles:prompts.map(function(x){return x.title;}),
      sourceDoc:src.slice(0,SOURCE_CAP),sourceDocTruncated:src.length>SOURCE_CAP,
      sourceDocChars:src.length,timestamp:new Date().toISOString()};
  }
  function missionBrief(payload){
    var spec=payload&&payload.spec;
    if(!spec)return "Build me an agent plan for \""+((payload&&payload.projectName)||"this project")+"\" from my imported design document.";
    return["Build me an agent plan for \""+spec.name+"\" from Astrid's synthesized spec (target builder: "+(payload.targetName||"generic")+").",
      "Pitch: "+spec.pitch,"Target user: "+spec.targetUser,"Problem: "+spec.problem,
      "Journey: "+spec.journey.join(" → "),
      "Features: "+spec.features.map(function(f){return f.name+" — "+f.behaviour;}).join(" | "),
      "Screens: "+spec.screens.map(function(s){return s.name;}).join(", "),
      "Data: "+spec.entities.map(function(e){return e.name+" ("+e.fields+")";}).join("; "),
      "Auth: "+spec.auth,
      "Integrations: "+spec.integrations.map(function(i){return i.name;}).join(", "),
      "Constraints: "+spec.constraints.join(" ")+" Non-goals: "+spec.nonGoals.join(" "),
      "Acceptance: "+spec.acceptance.join(" "),
      spec.decisions.length?"Astrid decisions to confirm with me: "+spec.decisions.join(" "):"",
      "Refine this into a buildable agent plan: pipeline, build order, permissions, and what to verify at each step. Honest labels only, no invented metrics, example data labelled."
    ].filter(Boolean).join("\n\n");
  }
  function blueprintFromImport(payload,opts){
    opts=opts||{};var spec=payload&&payload.spec;
    if(!spec){var u=(payload&&payload.understood)||{};
      return (opts.mode||"Mission")+" blueprint for \""+((payload&&payload.projectName)||"Imported project")+"\"\n\nGoal: "+(u.overview||"Build from the imported document.")+"\nFeatures: "+(u.features||[]).join("; ");}
    var lines=[];
    lines.push((opts.mode||"Mission")+" blueprint for \""+spec.name+"\" (Astrid synthesized spec, local generator)");
    lines.push("");lines.push("Pitch: "+spec.pitch);
    lines.push("Target user: "+spec.targetUser);lines.push("Problem: "+spec.problem);
    lines.push("Target builder: "+(payload.targetName||"generic")+" — the VibeCodeAI prompt pack is ready to paste there.");
    if(opts.permissions)lines.push("Permissions granted: "+opts.permissions);
    if(opts.model)lines.push("Model selected: "+opts.model);
    lines.push("");lines.push("Journey:");
    spec.journey.forEach(function(j,i){lines.push((i+1)+". "+j);});
    lines.push("");lines.push("Pipeline: INPUT (user action) → MEMORY (entities below) → LOGIC (feature rules) → ACTION (integrations, human approval where uncertain) → OUTPUT (screens below, reviewable result)");
    lines.push("");lines.push("Feature specifications:");
    spec.features.forEach(function(f,i){lines.push((i+1)+". "+f.name+" — "+f.behaviour+" Interface: "+f.ui+". States: "+f.states);});
    lines.push("");lines.push("Screens:");
    spec.screens.forEach(function(s){lines.push("- "+s.name+": "+s.purpose+" Components: "+s.components+".");});
    lines.push("");lines.push("Data model:");
    spec.entities.forEach(function(e){lines.push("- "+e.name+" ("+e.fields+"). "+e.relationships);});
    lines.push("");lines.push("Auth and roles: "+spec.auth);
    lines.push("Integrations: "+spec.integrations.map(function(i){return i.name+" ("+i.purpose+")";}).join("; "));
    lines.push("Design: "+spec.design);
    lines.push("");lines.push("Constraints: "+spec.constraints.join(" "));
    lines.push("Non-goals: "+spec.nonGoals.join(" "));
    lines.push("");lines.push("Build order:");
    spec.buildOrder.forEach(function(b,i){lines.push((i+1)+". "+b);});
    lines.push("");lines.push("Acceptance tests:");
    spec.acceptance.forEach(function(a){lines.push("- "+a);});
    if(spec.decisions.length){lines.push("");lines.push("Astrid decisions to confirm:");spec.decisions.forEach(function(d){lines.push("- "+d);});}
    lines.push("");lines.push("Next: save this to My Agents, paste the master prompt into "+(payload.targetName||"your builder")+", or ask me to refine any section. This is a blueprint, not a deployed autonomous agent.");
    return lines.join("\n");
  }

  var api={parseDoc:parseDoc,synthesize:synthesize,specToDoc:specToDoc,emptyFields:emptyFields,
    buildPack:buildPack,packToMarkdown:packToMarkdown,TARGETS:TARGETS,
    overlapMatches:overlapMatches,scrubOverlap:scrubOverlap,
    ASTRID_IMPORT_KEY:ASTRID_IMPORT_KEY,buildAstridImport:buildAstridImport,
    missionBrief:missionBrief,blueprintFromImport:blueprintFromImport};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  root.VibeCodeAI=api;
})(typeof window!=="undefined"?window:this);
