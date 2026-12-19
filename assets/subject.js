/* ArchSubject — extract the actual subject of a description.
   Astrid's forms must be built around the user's real nouns, actors and
   actions, not a generic template with the name swapped. This module reads
   a short description (or the opening of a long doc) and returns a profile:
   subject phrase, object, actor, action, category, keywords, name idea.
   Local rules only, no network, no API key. */
(function (root) {
  "use strict";
  function clean(s){return String(s||"").replace(/\*\*/g,"").replace(/`/g,"").replace(/\s+/g," ").trim();}
  function cap(s){s=clean(s);return s?s.charAt(0).toUpperCase()+s.slice(1):s;}
  function titleCase(s){return clean(s).replace(/\b\w/g,function(c){return c.toUpperCase();});}
  function singular(w){
    w=String(w||"").toLowerCase();
    if(/ies$/.test(w)&&w.length>4)return w.slice(0,-3)+"y";
    if(/(ses|xes|zes|ches|shes)$/.test(w))return w.slice(0,-2);
    if(/s$/.test(w)&&!/ss$/.test(w)&&w.length>3)return w.slice(0,-1);
    return w;
  }
  var STOP={a:1,an:1,the:1,app:1,apps:1,tool:1,tools:1,platform:1,system:1,website:1,site:1,
    model:1,models:1,ai:1,for:1,to:1,of:1,and:1,or:1,with:1,that:1,which:1,who:1,my:1,our:1,
    your:1,me:1,i:1,we:1,you:1,it:1,its:1,in:1,on:1,at:1,by:1,from:1,into:1,about:1,like:1,
    want:1,need:1,build:1,make:1,create:1,please:1,help:1,helps:1,using:1,use:1,used:1,
    new:1,simple:1,easy:1,small:1,smart:1,custom:1,personal:1,online:1,digital:1,one:1,
    this:1,these:1,those:1,when:1,what:1,how:1,can:1,will:1,should:1,more:1,most:1,very:1,
    really:1,just:1,also:1,than:1,then:1,so:1,if:1,but:1,not:1,no:1,yes:1,do:1,does:1,
    have:1,has:1,had:1,be:1,is:1,are:1,was:1,were:1,get:1,gets:1,give:1,gives:1};
  function contentWords(s){
    var seen={},out=[];
    clean(s).toLowerCase().replace(/[^a-z0-9' -]/g," ").split(/\s+/).forEach(function(w){
      w=w.replace(/^'+|'+$/g,"");
      if(w.length<3||STOP[w]||seen[w])return;
      seen[w]=1;out.push(w);
    });
    return out;
  }

  var CATEGORIES=[
    ["claims",/\b(claims?|evidence|verdicts?|fact.?check\w*|receipts)\b/i],
    ["petcare",/\b(ferrets?|dogs?|cats?|pets?|puppies|kittens?)\b/i],
    ["recipe",/\b(recipes?|meals?|ingredients?|cooking|pantry|groceries|dinners?|lunches?)\b/i],
    ["review",/\b(contracts?|clauses?|legal|documents? review|reviewer|audit\w*|compliance check)\b/i],
    ["finance",/\b(crypto|trading|stocks?|invest\w*|portfolio|market signals?|forex|bitcoin|ethereum)\b/i],
    ["support",/\b(customer support|support (?:model|agent|bot|chat)|help ?desk|refund questions?|support tickets?)\b/i],
    ["coding",/\b(coding|code|python|javascript|typescript|debug\w*|programming|developers?)\b/i],
    ["booking",/\b(bookings?|reservations?|appointments?|scheduling|tickets?|clinic|dentist|dental|salon|barber)\b/i],
    ["habit",/\b(habits?|quitting|smoking|vaping|streaks?|sobriety|meditation streak)\b/i],
    ["invoice",/\b(invoices?|billing|quotes?|estimates?|payments? due)\b/i],
    ["fitness",/\b(workouts?|fitness|exercises?|gym|training plans?|running coach)\b/i],
    ["generate",/\b(stories|story|poems?|poetry|lyrics|songs?|illustrations?|images?|generator|generates?|writing|fiction|bedtime)\b/i],
    ["learn",/\b(learn\w*|tutor\w*|students?|flashcards?|study|language practice|homework|teaching)\b/i],
    ["rental",/\b(landlords?|tenants?|leases?|rent ledger|maintenance requests?)\b/i],
    ["marketplace",/\b(marketplace|listings?|shop|store|commerce|sellers?|buyers?|sell\w*)\b/i],
    ["track",/\b(track\w*|log\w*|monitor\w*|reminders?|schedules?)\b/i],
    ["chat",/\b(chat\w*|companion|conversation\w*|assistant)\b/i],
    ["manage",/\b(manag\w*|organis\w*|organiz\w*|dashboard|inventory|crm|workflow)\b/i]
  ];
  function categoryFor(text){
    for(var i=0;i<CATEGORIES.length;i++)if(CATEGORIES[i][1].test(text))return CATEGORIES[i][0];
    return "generic";
  }

  var ACTORS=[
    [/\b(children|kids|bedtime)\b/i,"Parents and teachers who want safe, age-appropriate stories on demand"],
    [/\b(dental|dentist|clinic|patients?)\b/i,"Clinic front-desk staff and the patients booking with them"],
    [/\b(crypto|trading|stocks?|invest\w*)\b/i,"Traders who want signals explained, not hype"],
    [/\b(contracts?|legal|clauses?)\b/i,"Founders, freelancers, and small teams signing contracts they did not draft"],
    [/\b(recipes?|ingredients?|meals?|cooking)\b/i,"Home cooks deciding dinner from what is already in the kitchen"],
    [/\b(workouts?|fitness|gym|exercises?)\b/i,"People following a training plan, and coaches programming for them"],
    [/\b(ferrets?|dogs?|cats?|pets?)\b/i,"Pet caretakers, including households where several people share animal care"],
    [/\b(plumbers?|electricians?|trades\w*|contractors?)\b/i,"Tradespeople who bill from the job site, not a desk"],
    [/\b(smoking|vaping|quitting|habits?)\b/i,"People trying to break a habit who need the streak to stay visible"],
    [/\b(students?|learn\w*|study|flashcards?)\b/i,"Learners who retain more from short daily practice than cramming"],
    [/\b(landlords?|tenants?)\b/i,"Independent landlords managing a handful of units"],
    [/\b(candles?|handmade|artisans?|crafts?)\b/i,"Independent makers and the buyers who want their work"],
    [/\b(campsite|campground|booking app|reservations?)\b/i,"Guests booking a stay, and the operators answering them"],
    [/\b(customers?|support|refunds?)\b/i,"Customers with a question, plus the humans they escalate to"],
    [/\b(developers?|coding|programmers?)\b/i,"Developers working in the codebase"],
    [/\b(writers?|authors?|fiction|poetry)\b/i,"Writers who need voice-consistent drafts"],
    [/\b(restaurants?|cafes?|bars?)\b/i,"Venue owners and the guests reserving with them"],
    [/\b(salons?|barbers?|stylists?)\b/i,"Salon owners, stylists, and clients booking appointments"],
    [/\b(farmers?|garden\w*|plants?)\b/i,"Growers tracking what needs attention this week"],
    [/\b(musicians?|bands?|songs?)\b/i,"Musicians organising songs, sets, and releases"]
  ];

  var TYPE_WORDS="app|tool|platform|dashboard|generator|reviewer|coach|tracker|marketplace|bot|assistant|system|website|site|model|agent";
  function profile(rawText){
    var raw=clean(String(rawText||"").slice(0,1200));
    var first=(raw.split(/(?<=[.!?])\s+/)[0]||raw);
    var text=first.replace(/^(i\s+)?(want|need|would like)\s+(to\s+)?(build|make|create)?\s*/i,"")
                  .replace(/^(build|make|create)\s+(me\s+)?/i,"");
    var low=text.toLowerCase();
    var category=categoryFor(text+" "+raw.slice(0,400));

    var actor="",actionPhrase="",subjectPhrase="",contextPhrase="",withPhrase="",objectPhrase="";

    var mForTo=low.match(/\bfor\s+([a-z][a-z ]{1,30}?)\s+to\s+([a-z][^.,;]{2,60})/);
    if(mForTo){actor=cap(mForTo[1].trim());actionPhrase=mForTo[2].trim();}
    var mWith=low.match(/\bwith\s+([a-z][a-z ]{2,50}?)(?:\.|,|;|$)/);
    if(mWith)withPhrase=mWith[1].trim();
    var mThat=low.match(/\b(?:that|which)\s+([a-z]+s?\s+[^.,;]{2,70})/);
    if(mThat&&!actionPhrase)actionPhrase=mThat[1].trim();
    var mGerund=low.match(/\b(tracking|managing|organizing|organising|scheduling|logging|monitoring|generating|creating|writing|reviewing|flagging|suggesting|recommending|booking|selling|teaching|coaching|answering|explaining|building|planning)\s+([a-z][a-z ]{2,50}?)(?:\s+with\s|\s+for\s|\s+that\s|,|\.|;|$)/);
    if(mGerund&&!/^(app|tool|platform|system|model|dashboard)$/.test(mGerund[2].trim())){
      objectPhrase=mGerund[2].trim();
      if(!actionPhrase)actionPhrase=mGerund[1]+" "+objectPhrase;
    }
    var mCompound=low.match(new RegExp("([a-z][a-z ]{1,45}?)\\s+(?:"+TYPE_WORDS+")\\b"));
    var compound="";
    if(mCompound){
      compound=mCompound[1].trim()
        .replace(/^(a|an|the)\s+/,"")
        .replace(/^.*\b(?:app|tool|platform|system|model)\s+for\s+/,"")
        .replace(/^(?:for|to)\s+/,"")
        .replace(/^(marketplace|dashboard|tracker|generator|reviewer|coach|bot|assistant)\s+/,"");
      if(contentWords(compound).length===0)compound="";
    }
    var mContext=low.match(/\bfor\s+(?:a|an|the|my|our)\s+([a-z][a-z ]{2,40}?)(?:\s+with\s|\s+that\s|\s+who\s|,|\.|;|$)/);
    if(mContext)contextPhrase=mContext[1].trim().replace(/\s+(app|tool|platform|system|model)$/,"");
    if(!contextPhrase){
      var mCtx2=low.match(/\bfor\s+([a-z][a-z ]{2,40}?)(?:\s+with\s|\s+that\s|\s+who\s|,|\.|;|$)/);
      if(mCtx2&&!/^(tracking|managing|booking|sending|quitting\s+smoking)$/.test(mCtx2[1].trim())||mCtx2&&/^quitting/.test(mCtx2[1].trim()))
        contextPhrase=mCtx2[1].trim().replace(/\s+(app|tool|platform|system|model)$/,"");
    }

    /* subject phrase: the thing this product is about */
    if(category==="support"&&contextPhrase)subjectPhrase=contextPhrase.replace(/\s+booking$/,"")+" support";
    else if(category==="booking"&&contextPhrase)subjectPhrase=contextPhrase+" booking";
    else if(category==="marketplace"&&contextPhrase)subjectPhrase=contextPhrase;
    else if(category==="habit"&&contextPhrase)subjectPhrase=contextPhrase.replace(/^quitting\s+/,"")+" habit";
    else if(compound&&contentWords(compound).length>=1&&!/^(booking|tracking|managing)$/.test(compound))subjectPhrase=compound;
    else if(objectPhrase)subjectPhrase=objectPhrase;
    else if(contextPhrase)subjectPhrase=contextPhrase;
    else if(actionPhrase)subjectPhrase=contentWords(actionPhrase).filter(function(w){return !/^(write|writes|writing|answer|answers|answering|flag|flags|suggest|suggests|track|tracking|send|sends|explain|explains|build|builds|create|creates|generate|generates|review|reviews|help|helps)$/.test(w);}).slice(0,3).join(" ");
    else subjectPhrase=contentWords(text).slice(0,3).join(" ");
    subjectPhrase=clean(subjectPhrase).replace(/^(a|an|the)\s+/,"");
    if(!objectPhrase){
      var sw=contentWords(subjectPhrase);
      objectPhrase=sw.length?sw[sw.length-1]:"record";
    }
    var objectNoun=singular(contentWords(objectPhrase).slice(-1)[0]||"record");
    var OBJ_OVERRIDE={fitness:"workout",booking:"appointment",finance:"signal",support:"question",
      marketplace:"listing",habit:"day",learn:"lesson",coding:"task",manage:"record",chat:"conversation",review:"contract",generate:"story"};
    if(OBJ_OVERRIDE[category]&&!/^(record|app|fitness|booking|trading|coding|habit|spanish)$/.test(objectNoun)===false)objectNoun=OBJ_OVERRIDE[category];
    else if(OBJ_OVERRIDE[category]&&(objectNoun==="record"||objectNoun===category))objectNoun=OBJ_OVERRIDE[category];

    if(!actor){
      for(var i=0;i<ACTORS.length;i++)if(ACTORS[i][0].test(text)){actor=ACTORS[i][1];break;}
    }
    if(!actor&&contextPhrase)actor="People running a "+contextPhrase+", and the people they serve";
    if(!actor)actor="People who work with "+subjectPhrase+" and are tired of doing it from memory and message threads";

    var actionVerb="";
    var verbMatch=(actionPhrase||"").match(/^([a-z]+)/);
    if(verbMatch)actionVerb=verbMatch[1];
    if(!actionVerb){
      actionVerb={generate:"generate",review:"review",finance:"explain",booking:"book",recipe:"suggest",
        fitness:"coach",habit:"track",invoice:"bill",learn:"teach",marketplace:"sell",track:"track",
        support:"answer",chat:"chat",manage:"manage",petcare:"track",claims:"check",rental:"manage"}[category]||"manage";
    }

    var keywords=contentWords(text).slice(0,10);

    /* name idea from subject words + category suffix */
    var SUFFIX={booking:"Slots",finance:"Desk",generate:"Forge",review:"Guard",recipe:"Plate",
      habit:"Streak",invoice:"Flow",fitness:"Coach",learn:"Tutor",marketplace:"Market",
      track:"Log",support:"Desk",chat:"Companion",manage:"Hub",petcare:"Feed",claims:"Receipts",
      rental:"Ledger",coding:"Studio",generic:"Hub"};
    var nameWords=contentWords(subjectPhrase).map(singular);
    if(category==="booking")nameWords=contentWords(contextPhrase||subjectPhrase).map(singular);
    if(category==="manage"&&contextPhrase)nameWords=contentWords(contextPhrase+" "+subjectPhrase).map(singular);
    if(category==="learn")nameWords=nameWords.slice(0,2);
    if(category==="invoice"&&actor&&mForTo)nameWords=[singular(mForTo[1].trim().split(" ").slice(-1)[0]),"invoice"];
    nameWords=nameWords.slice(0,3);
    var suffix=SUFFIX[category]||"Hub";
    var camel=nameWords.map(function(w){return cap(w);}).join("");
    var name=camel;
    if(!camel)name="Untitled"+suffix;
    else if(camel.toLowerCase().indexOf(suffix.toLowerCase())<0)name=camel+suffix;
    if(category==="claims")name="Receipts";

    return {
      raw:raw,firstSentence:first,category:category,
      subjectPhrase:subjectPhrase,objectPhrase:objectPhrase,objectNoun:objectNoun,
      contextPhrase:contextPhrase,withPhrase:withPhrase,
      actor:actor,actionPhrase:actionPhrase,actionVerb:actionVerb,
      keywords:keywords,name:name,
      subjectTitle:titleCase(subjectPhrase),
      objectTitle:titleCase(objectNoun)
    };
  }

  var api={profile:profile,contentWords:contentWords,singular:singular,categoryFor:categoryFor};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  root.ArchSubject=api;
})(typeof window!=="undefined"?window:this);
