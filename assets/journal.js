/* Journal: tags and search on the list page, tags and related articles on each post.
   The cards in /journal/index.html are the only list, and each card's data-tags is the only place tags are set.
   Adding a card there is enough for the filters, the search and older posts to pick up the new one. */
(function(){
  function slug(path){ return path.split(/[?#]/)[0].replace(/\/$/,'').split('/').pop().replace(/\.html$/,''); }
  function tags(card){ return (card.getAttribute('data-tags')||'').toLowerCase().split(',').map(function(t){ return t.trim(); }).filter(Boolean); }
  function cardsIn(doc){ return [].slice.call(doc.querySelectorAll('.posts a.post')); }
  function el(tag,cls,text){ var e=document.createElement(tag); if(cls) e.className=cls; if(text) e.textContent=text; return e; }
  function send(name,params){ if(window.track) track(name,params); }
  function getDoc(url){ return fetch(url).then(function(r){ if(!r.ok) throw new Error(r.status); return r.text(); }).then(function(h){ return new DOMParser().parseFromString(h,'text/html'); }); }

  var finder=document.querySelector('[data-finder]'), box=document.querySelector('[data-related]');
  if(finder) listPage(); else if(box) postPage();

  function listPage(){
    var MAX_TAGS=10;
    var input=finder.querySelector('input'), row=finder.querySelector('.tags'), count=finder.querySelector('.count');
    var none=document.querySelector('.noposts'), current='', loaded=false, timer;
    // lower case, accents and curly quotes removed, so "las pinas" finds "Las Piñas"
    function plain(s){ return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[\u2018\u2019]/g,"'").replace(/\s+/g,' '); }
    var posts=cardsIn(document).map(function(c){
      var t=tags(c), p={card:c,tags:t,text:plain(c.textContent+' '+t.join(' '))};
      if(t.length){ var line=el('span','ptags'); t.forEach(function(x){ line.appendChild(el('span','','#'+x)); }); c.querySelector('.bd').insertBefore(line,c.querySelector('.more')); }
      return p;
    });

    // tag buttons, most used first
    var uses={}; posts.forEach(function(p){ p.tags.forEach(function(t){ uses[t]=(uses[t]||0)+1; }); });
    var names=Object.keys(uses).sort(function(a,b){ return uses[b]-uses[a]||(a<b?-1:1); });
    var wanted=(new URLSearchParams(location.search).get('tag')||'').toLowerCase();
    if(uses[wanted]) current=wanted;
    var buttons=[''].concat(names).map(function(t,i){
      var b=el('button','tag',t||'All'); b.type='button'; b.hidden=i>MAX_TAGS&&t!==current;
      b.addEventListener('click',function(){ current=(t===current)?'':t; if(current) send('journal_tag',{tag:current}); show(); });
      row.appendChild(b); return {tag:t,b:b};
    });
    if(buttons.some(function(x){ return x.b.hidden; })){
      var more=el('button','tag more-tags','More tags'); more.type='button';
      more.addEventListener('click',function(){ buttons.forEach(function(x){ x.b.hidden=false; }); more.remove(); });
      row.appendChild(more);
    }

    function show(){
      var words=plain(input.value).split(' ').filter(Boolean), n=0;
      posts.forEach(function(p){
        var ok=(!current||p.tags.indexOf(current)>-1)&&words.every(function(w){ return p.text.indexOf(w)>-1; });
        p.card.hidden=!ok; if(ok) n++;
      });
      buttons.forEach(function(x){ x.b.setAttribute('aria-pressed',String(x.tag===current)); });
      count.textContent=(words.length||current)?n+(n===1?' article':' articles'):'';
      none.hidden=n>0;
      return n;
    }
    // full article text is only fetched once someone goes to search
    function loadText(){
      if(loaded) return; loaded=true;
      posts.forEach(function(p){
        getDoc(p.card.getAttribute('href')).then(function(d){ var b=d.querySelector('.article .body'); if(b){ p.text+=' '+plain(b.textContent); show(); } }).catch(function(){});
      });
    }
    input.addEventListener('focus',loadText);
    input.addEventListener('input',function(){
      loadText(); show(); clearTimeout(timer);
      // only the number of results is sent, never what was typed
      timer=setTimeout(function(){ if(input.value.trim()) send('journal_search',{results:show()}); },1500);
    });
    finder.addEventListener('submit',function(e){ e.preventDefault(); input.blur(); });
    none.querySelector('button').addEventListener('click',function(){ input.value=''; current=''; show(); });
    finder.hidden=false; show();
    if(input.value) loadText(); // browser restored an earlier search
  }

  function postPage(){
    var MAX=3, here=slug(location.pathname);
    getDoc('/journal/').then(function(doc){
      var cards=cardsIn(doc);
      var self=cards.filter(function(c){ return slug(c.getAttribute('href'))===here; })[0];
      var mine=self?tags(self):[];
      if(mine.length){
        var row=el('div','tags post-tags');
        mine.forEach(function(t){ var a=el('a','tag',t); a.href='/journal/?tag='+encodeURIComponent(t); row.appendChild(a); });
        document.querySelector('.article .body').insertAdjacentElement('afterend',row);
      }
      var others=cards.filter(function(c){ return c!==self; }).map(function(c,i){
        return {card:c,order:i,score:tags(c).filter(function(t){ return mine.indexOf(t)>-1; }).length};
      });
      // most shared tags first, then newest (the list is newest first)
      var related=others.filter(function(o){ return o.score>0; }).sort(function(a,b){ return b.score-a.score||a.order-b.order; });
      var pick=(related.length?related:others).slice(0,MAX); if(!pick.length) return;
      box.querySelector('h2').textContent=related.length?'Related articles':'More from the Journal';
      var list=el('div','rel-list');
      pick.forEach(function(o){
        var src=o.card, a=el('a','rel'); a.href=src.getAttribute('href');
        var img=el('img'); img.src=src.querySelector('.ph img').getAttribute('src'); img.alt=''; img.loading='lazy';
        var bd=el('div');
        bd.appendChild(document.importNode(src.querySelector('.cat'),true)); bd.appendChild(el('h3','',src.querySelector('h2').textContent));
        a.appendChild(img); a.appendChild(bd); list.appendChild(a);
        a.addEventListener('click',function(){ send('related_open',{from:here,to:slug(a.getAttribute('href'))}); });
      });
      box.appendChild(list); box.hidden=false;
    }).catch(function(){ /* the section stays hidden */ });
  }
})();
