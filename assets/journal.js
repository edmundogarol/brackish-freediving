/* Journal: tag filters on the list page; tags, comments and related articles on each post.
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
    comments(here);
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

  /* Comments: saved on the sheet's Comments tab as Pending; only Approved ones come back. API_URL is in brackish.js. */
  function comments(here){
    var sec=el('section','comments'); sec.id='comments';
    sec.innerHTML='<h2>Comments</h2><div class="cm-list" aria-live="polite"></div>'+
      '<form class="cm-form"><h3>Leave a comment</h3>'+
      '<label for="cm-text">Your comment</label><textarea id="cm-text" name="text" rows="5" maxlength="1500" required placeholder="A question, a tip, or your own experience"></textarea>'+
      '<div class="cm-two"><div><label for="cm-name">Name</label><input id="cm-name" name="name" maxlength="60" required autocomplete="name"></div>'+
      '<div><label for="cm-email">Email (optional)</label><input id="cm-email" name="email" type="email" maxlength="120" autocomplete="email"></div></div>'+
      '<div class="cm-trap" aria-hidden="true"><label>Website<input name="website" tabindex="-1" autocomplete="off"></label></div>'+
      '<p class="cm-note">Comments appear once approved. Your email is never shown.</p>'+
      '<p class="cm-err" role="alert" hidden></p><button class="btn dark">Post comment</button></form>';
    var question=box.getAttribute('data-question'); // optional, set per article
    if(question) sec.querySelector('.cm-form h3').insertAdjacentElement('afterend',el('p','cm-ask',question));
    box.parentNode.insertBefore(sec,box);
    var list=sec.querySelector('.cm-list'), form=sec.querySelector('form'), err=sec.querySelector('.cm-err'), btn=sec.querySelector('button');

    function day(ymd){ return new Date(ymd+'T12:00:00+08:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Manila'}); }
    function item(c){
      var d=el('div','cm'), by=el('div','cm-by'); by.appendChild(el('b','',c.name)); if(c.date) by.appendChild(el('span','',day(c.date)));
      d.appendChild(by); d.appendChild(el('p','',c.text));
      if(c.reply){ var r=el('div','cm-reply'); r.appendChild(el('b','','Coach Edmundo')); r.appendChild(el('p','',c.reply)); d.appendChild(r); }
      return d;
    }
    fetch(API_URL+'?comments='+encodeURIComponent(here)).then(function(r){ return r.json(); }).then(function(j){
      if(!j.ok||!Array.isArray(j.comments)) return;
      if(j.comments.length) sec.querySelector('h2').textContent='Comments ('+j.comments.length+')';
      else list.appendChild(el('p','cm-none','No comments yet. Be the first.'));
      j.comments.forEach(function(c){ list.appendChild(item(c)); });
    }).catch(function(){ /* the form still works without the list */ });

    form.addEventListener('submit',function(ev){
      ev.preventDefault(); if(btn.disabled) return;
      var f=form.elements, h1=document.querySelector('.article h1');
      err.hidden=true;
      if(!f.text.value.trim()||!f.name.value.trim()){ err.textContent='Please add your name and a comment.'; err.hidden=false; return; }
      btn.disabled=true; btn.textContent='Sending…';
      var data={comment:true,post:here,title:h1?h1.textContent.trim():here,text:f.text.value,name:f.name.value,email:f.email.value,website:f.website.value};
      fetch(API_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(data)}).then(function(r){ return r.json(); }).then(function(res){
        if(res.ok&&res.status==='comment'){
          send('comment_sent',{post:here});
          var done=el('div','cm-done'); done.tabIndex=-1;
          done.appendChild(el('h3','','Thanks for your comment')); done.appendChild(el('p','','It will appear here once approved.'));
          form.replaceWith(done); done.focus(); return;
        }
        // an older backend answers with its booking error, which asks for a mobile number
        fail(res.error&&!/mobile/.test(res.error)?res.error:'');
      }).catch(function(){ fail(''); });
      function fail(msg){
        err.textContent=msg||'Your comment was not sent. Please try again in a moment.'; err.hidden=false;
        btn.disabled=false; btn.textContent='Post comment';
      }
    });
  }
})();
