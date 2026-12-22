/* Related articles at the end of a Journal post.
   The cards in /journal/index.html are the only list: each card's data-tags decide what is related.
   Adding a card there is enough for older posts to start suggesting the new one. */
(function(){
  var box=document.querySelector('[data-related]'); if(!box||!window.fetch||!window.DOMParser) return;
  var MAX=3;
  function slug(path){ return path.split(/[?#]/)[0].replace(/\/$/,'').split('/').pop().replace(/\.html$/,''); }
  function tags(card){ return (card.getAttribute('data-tags')||'').toLowerCase().split(',').map(function(t){ return t.trim(); }).filter(Boolean); }
  var here=slug(location.pathname);
  fetch('/journal/').then(function(r){ if(!r.ok) throw new Error(r.status); return r.text(); }).then(function(html){
    var cards=[].slice.call(new DOMParser().parseFromString(html,'text/html').querySelectorAll('.posts a.post'));
    var self=cards.filter(function(c){ return slug(c.getAttribute('href'))===here; })[0];
    var mine=self?tags(self):[];
    var others=cards.filter(function(c){ return c!==self; }).map(function(c,i){
      return {card:c,order:i,score:tags(c).filter(function(t){ return mine.indexOf(t)>-1; }).length};
    });
    // most shared tags first, then newest (the list is newest first)
    var related=others.filter(function(o){ return o.score>0; }).sort(function(a,b){ return b.score-a.score||a.order-b.order; });
    var pick=(related.length?related:others).slice(0,MAX); if(!pick.length) return;
    box.querySelector('h2').textContent=related.length?'Related articles':'More from the Journal';
    var list=document.createElement('div'); list.className='rel-list';
    pick.forEach(function(o){
      var src=o.card, a=document.createElement('a'); a.className='rel'; a.href=src.getAttribute('href');
      var img=document.createElement('img'); img.src=src.querySelector('.ph img').getAttribute('src'); img.alt=''; img.loading='lazy';
      var bd=document.createElement('div'), h=document.createElement('h3'); h.textContent=src.querySelector('h2').textContent;
      bd.appendChild(document.importNode(src.querySelector('.cat'),true)); bd.appendChild(h);
      a.appendChild(img); a.appendChild(bd); list.appendChild(a);
      a.addEventListener('click',function(){ if(window.track) track('related_open',{from:here,to:slug(a.getAttribute('href'))}); });
    });
    box.appendChild(list); box.hidden=false;
  }).catch(function(){ /* the section stays hidden */ });
})();
