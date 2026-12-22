/* Journal: tag filters on the list page, tags and related articles on each post.
   The cards in /journal/index.html are the only list, and each card's data-tags is the only place tags are set.
   Adding a card there is enough for the filters and older posts to pick up the new one. */
(function(){
  function slug(path){ return path.split(/[?#]/)[0].replace(/\/$/,'').split('/').pop().replace(/\.html$/,''); }
  function tags(card){ return (card.getAttribute('data-tags')||'').toLowerCase().split(',').map(function(t){ return t.trim(); }).filter(Boolean); }
  function cardsIn(doc){ return [].slice.call(doc.querySelectorAll('.posts a.post')); }
  function el(tag,cls,text){ var e=document.createElement(tag); if(cls) e.className=cls; if(text) e.textContent=text; return e; }
  function send(name,params){ if(window.track) track(name,params); }
  function getDoc(url){ return fetch(url).then(function(r){ if(!r.ok) throw new Error(r.status); return r.text(); }).then(function(h){ return new DOMParser().parseFromString(h,'text/html'); }); }

  var bar=document.querySelector('[data-tagbar]'), box=document.querySelector('[data-related]');
  if(bar) listPage(); else if(box) postPage();

  function listPage(){
    var MAX_TAGS=10, current='';
    var posts=cardsIn(document).map(function(c){
      var t=tags(c);
      if(t.length){ var line=el('span','ptags'); t.forEach(function(x){ line.appendChild(el('span','','#'+x)); }); c.querySelector('.bd').insertBefore(line,c.querySelector('.more')); }
      return {card:c,tags:t};
    });

    // tag buttons, most used first
    var uses={}; posts.forEach(function(p){ p.tags.forEach(function(t){ uses[t]=(uses[t]||0)+1; }); });
    var names=Object.keys(uses).sort(function(a,b){ return uses[b]-uses[a]||(a<b?-1:1); }); if(!names.length) return;
    var wanted=(new URLSearchParams(location.search).get('tag')||'').toLowerCase();
    if(uses[wanted]) current=wanted;
    var buttons=[''].concat(names).map(function(t,i){
      var b=el('button','tag',t||'All'); b.type='button'; b.hidden=i>MAX_TAGS&&t!==current;
      b.addEventListener('click',function(){ current=(t===current)?'':t; if(current) send('journal_tag',{tag:current}); show(); });
      bar.appendChild(b); return {tag:t,b:b};
    });
    if(buttons.some(function(x){ return x.b.hidden; })){
      var more=el('button','tag more-tags','More tags'); more.type='button';
      more.addEventListener('click',function(){ buttons.forEach(function(x){ x.b.hidden=false; }); more.remove(); });
      bar.appendChild(more);
    }
    function show(){
      posts.forEach(function(p){ p.card.hidden=!!current&&p.tags.indexOf(current)<0; });
      buttons.forEach(function(x){ x.b.setAttribute('aria-pressed',String(x.tag===current)); });
    }
    bar.hidden=false; show();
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
