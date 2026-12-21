/* Google Analytics 4 for brackishfreediving.com. No names, emails or file names are ever sent. */
(function(){
  var ID='G-XPNLB52XNL';
  var live=/(^|\.)brackishfreediving\.com$/.test(location.hostname);
  window.dataLayer=window.dataLayer||[];
  window.gtag=function(){dataLayer.push(arguments);};
  if(live){
    var s=document.createElement('script'); s.async=true; s.src='https://www.googletagmanager.com/gtag/js?id='+ID; document.head.appendChild(s);
    gtag('js',new Date()); gtag('config',ID);
  }
  // Free tools: every event from a tool page carries tool=sta|dive_lab so tools can be compared in GA
  var tool=/\/tools\/static/.test(location.pathname)?'sta':/\/tools\/dive-lab/.test(location.pathname)?'dive_lab':'';
  window.track=function(name,params){ try{ params=params||{}; if(tool&&!params.tool) params.tool=tool; if(live) gtag('event',name,params); else console.debug('[track]',name,params); }catch(_){} };
  // tool_open: one per visit, anonymous. mode = home_screen (installed app) or browser; returning = opened this tool before on this device
  if(tool){
    var standalone=navigator.standalone===true||(window.matchMedia&&matchMedia('(display-mode: standalone)').matches);
    var k='brackish-seen-'+tool, seen=false; try{ seen=!!localStorage.getItem(k); localStorage.setItem(k,'1'); }catch(_){}
    window.track('tool_open',{mode:standalone?'home_screen':'browser',returning:seen?'yes':'no'});
    if(standalone){ var ki='brackish-installed-'+tool; try{ if(!localStorage.getItem(ki)){ localStorage.setItem(ki,'1'); window.track('tool_installed'); } }catch(_){} }
  }
  // Outbound contact links + anything tagged data-track="event_name"
  document.addEventListener('click',function(e){
    var el=e.target.closest&&e.target.closest('a,button,label'); if(!el) return;
    var t=el.getAttribute('data-track'); if(t){ track(t,{label:(el.textContent||'').trim().slice(0,60)}); return; }
    var h=el.getAttribute('href')||'';
    if(/instagram\.com/.test(h)) track('contact_click',{method:'instagram'});
    else if(/^mailto:/.test(h)) track('contact_click',{method:'email'});
    else if(/^tel:/.test(h)) track('contact_click',{method:'phone'});
    else if(/wa\.me|whatsapp|m\.me|messenger/.test(h)) track('contact_click',{method:'chat'});
  },true);
  // Journal: count readers who reach the end of a post (page views are counted automatically by GA)
  document.addEventListener('DOMContentLoaded',function(){
    var a=document.querySelector('article.article'); if(!a||!/^\/journal\//.test(location.pathname)||!('IntersectionObserver' in window)) return;
    var post=location.pathname.replace(/^\/journal\//,'').replace(/\.html$/,'');
    var end=document.createElement('div'); a.appendChild(end);
    var io=new IntersectionObserver(function(es){ if(es[0].isIntersecting){ io.disconnect(); track('journal_read',{post:post}); } });
    io.observe(end);
  });
})();
