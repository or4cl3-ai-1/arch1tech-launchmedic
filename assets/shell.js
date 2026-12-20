/* Arch1tech mobile app shell: bottom tab bar with active state */
(function(){
  var icons={
    home:'<path d="M3 11l9-8 9 8"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
    astrid:'<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16l.9 2.1L22 19l-2.1.9L19 22l-.9-2.1L16 19l2.1-.9z"/>',
    lab:'<path d="M9 3h6"/><path d="M10 3v6L4.5 19a2 2 0 0 0 1.8 3h11.4a2 2 0 0 0 1.8-3L14 9V3"/><path d="M7.5 15h9"/>',
    medic:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a3 3 0 0 1 6 0v2"/><path d="M12 11v6M9 14h6"/>',
    pricing:'<path d="M20 12l-8 8-9-9V4h7z"/><circle cx="7.5" cy="7.5" r="1.4"/>'
  };
  var tabs=[
    {id:"home",label:"Home",href:"index.html",pages:["index.html",""]},
    {id:"astrid",label:"Astrid",href:"astrid-plan.html",pages:["astrid-plan.html","astrid.html","app.html"]},
    {id:"lab",label:"Lab",href:"lab.html",pages:["lab.html","vibecodeai.html","llm-studio.html","dataset.html","canvas.html","crewai.html","simulation.html","memory.html","marketplace.html","sigma.html","ooml.html","docs.html"]},
    {id:"medic",label:"Medic",href:"medic.html",pages:["medic.html","migration.html"]},
    {id:"pricing",label:"Pricing",href:"pricing.html",pages:["pricing.html"]}
  ];
  var here=(location.pathname.split("/").pop()||"index.html").toLowerCase();
  var nav=document.createElement("nav");
  nav.className="tabbar";
  nav.setAttribute("aria-label","Main");
  nav.innerHTML=tabs.map(function(t){
    var active=t.pages.indexOf(here)>=0;
    return '<a href="'+t.href+'"'+(active?' class="active" aria-current="page"':'')+'>'+
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[t.id]+'</svg>'+
      '<span>'+t.label+'</span></a>';
  }).join("");
  document.body.appendChild(nav);
})();
