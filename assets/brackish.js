/* Brackish Freediving – shared site logic (events from the Google Sheet, booking form, menu). */
const API_URL = "https://script.google.com/macros/s/AKfycbxxAz6Y5RXUxa8sftQi_E4BQxZq633MW2Kc1Lx_WrB_5AWKG1mZV1Aq4Ru1fuvDOODjDg/exec";

const KIND = {"Trip":"trip","Training":"training","My training":"mine"};
const TAG = {trip:"Trip", training:"Training", mine:"Train with Edmundo"};
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const toDate = d => new Date(d + "T00:00:00");
const kindOf = e => KIND[e.type] || "trip";
/* Today in Manila (the school's time), whatever the visitor's device is set to */
const manilaToday = () => new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Manila",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
/* Bookings close once an event's first day has arrived (multi-day events included) */
const isClosed = e => !!e.start && e.start <= manilaToday();
/* Colour key: pool vs depth stand out; trips and other courses get their own colours */
const ENV_LABEL = {pool:"Pool", depth:"Depth", trip:"Trip", course:"Course"};
/* Setting: depth venues/keywords win, then pool venues/keywords. Courses keep the Course colour and get a small pool/depth accent. */
const settingOf = e => { const t=(e.name||"")+" "+(e.place||"");
  return /depth|mabini|anilao|open water|batangas/i.test(t) ? "depth" : /pool|sheridan|scuba studio|\blap\b/i.test(t) ? "pool" : ""; };
const isCourse = e => kindOf(e)==="training" && /molchanovs|aida|padi|wave|\blap\b|intro|course|discover/i.test(e.name||"");
const envOf = e => kindOf(e)==="trip" ? "trip" : isCourse(e) ? "course" : settingOf(e) || "course";
/* Calendar dot classes, e.g. "c-course s-pool" for a pool course */
const dotOf = e => { const c=envOf(e), s=settingOf(e); return "c-"+c+(c==="course"&&s?" s-"+s:""); };
function dateRange(e){
  const o={weekday:"short",month:"short",day:"numeric"};
  return e.end && e.end!==e.start ? `${toDate(e.start).toLocaleDateString("en",o)} to ${toDate(e.end).toLocaleDateString("en",o)}` : toDate(e.start).toLocaleDateString("en",o);
}

/* Menu toggle (phones) */
document.addEventListener("click", ev => {
  const b = ev.target.closest(".menu-btn"); if(!b) return;
  const nav = document.querySelector(".top nav"); const open = nav.classList.toggle("open");
  b.setAttribute("aria-expanded", open);
});

/* Events: shows the last copy instantly, then refreshes from the sheet */
async function loadEvents(onData){
  const cached = sessionStorage.getItem("bf-events");
  if(cached){ try{ onData(JSON.parse(cached)); }catch(_){} }
  const r = await fetch(API_URL); const j = await r.json();
  if(!j.ok) throw new Error("bad response");
  sessionStorage.setItem("bf-events", JSON.stringify(j.events));
  onData(j.events);
  return j.events;
}

function eventCard(e){
  const k=kindOf(e), left=e.slotsLeft, pct=e.slots?Math.round((e.slots-left)/e.slots*100):100;
  const cls = left===0?"full":left<=2?"low":"";
  const label = left===0?"Fully booked":`${left} of ${e.slots} slots left`;
  const d=toDate(e.start);
  const c=envOf(e), s=c==="course"?settingOf(e):"", closed=isClosed(e);
  return `<article class="ev c-${c}${s?" s-"+s:""}${closed?" closed":""}" id="ev-${esc(e.id)}">
    <div class="d"><small>${d.toLocaleString("en",{month:"short"})}</small><b>${d.getDate()}</b></div>
    <div>
      <span class="tag c-${c}">${ENV_LABEL[c]}</span>${s?`<span class="tag accent a-${s}"><i></i>${ENV_LABEL[s]}</span>`:""}${k==="mine"?`<span class="notclass">Brackish students only</span>`:""}
      <h3>${esc(e.name)}</h3>
      <div class="meta">${dateRange(e)}${e.place?" · "+esc(e.place):""}${e.details?"<br>"+esc(e.details):""}${e.price?"<br><b>"+esc(e.price)+"</b>":""}</div>
      ${closed?`<div class="row"><div class="slots closed">${e.start===manilaToday()?"Happening today":"Underway now"} · bookings closed</div></div>`:`<div class="row">
        <div><div class="slots ${cls}">${label}</div><div class="bar"><i style="width:${pct}%"></i></div></div>
        ${left===0?`<button class="btn ghost" data-book="${esc(e.id)}" data-wait="1">Join waitlist</button>`:`<button class="btn" data-book="${esc(e.id)}">${k==="mine"?"Join session":"Request a spot"}</button>`}
      </div>`}
      ${k==="mine"&&!closed?`<p class="nonstudent">Not a Brackish student? <button type="button" data-request="${c==="depth"?"Depth training, Mabini":"Pool training"}">Request a training day</button> · ${c==="depth"?"₱3,000":"₱2,000 (₱7,500 for 4)"}</p>`:""}
    </div>
  </article>`;
}

const LEVELS = `<option>Never tried freediving</option><option>Tried it (no card yet)</option><option>Brackish Intro to Freediving</option><optgroup label="Molchanovs"><option>Molchanovs Discovery Wave</option><option>Molchanovs Wave 1</option><option>Molchanovs Wave 2</option><option>Molchanovs Wave 3</option><option>Molchanovs Wave 4</option><option>Molchanovs Instructor</option></optgroup><optgroup label="AIDA"><option>AIDA 1</option><option>AIDA 2</option><option>AIDA 3</option><option>AIDA 4</option><option>AIDA Instructor</option></optgroup><optgroup label="PADI"><option>PADI Basic Freediver</option><option>PADI Freediver</option><option>PADI Advanced Freediver</option><option>PADI Master Freediver</option><option>PADI Freediver Instructor</option></optgroup><optgroup label="Other"><option>SSI / other agency</option><option>Instructor, other agency</option></optgroup>`;

function emptyBox(title, text){
  return `<div class="empty"><img src="assets/brand/angus-head-ink.svg" alt=""><h3>${title}</h3><p>${text}</p>
    <div class="acts"><button class="btn" data-request="">Request a date</button><a class="btn ghost" href="https://www.instagram.com/brackishfreediving/" rel="noopener" target="_blank">Follow for new dates</a></div></div>`;
}

/* Booking sheet */
let ALL_EVENTS = [], onBooked = () => {};
function setEvents(list, cb){ ALL_EVENTS = list; if(cb) onBooked = cb; }
document.addEventListener("click", ev => {
  const b = ev.target.closest("[data-book]"); if(b) openForm(b.dataset.book, !!b.dataset.wait);
  const r = ev.target.closest("[data-request]"); if(r){ ev.preventDefault(); openRequest(r.dataset.request); }
});
function sheetEls(){
  let s=document.getElementById("sheet");
  if(!s){ s=document.createElement("div"); s.id="sheet"; s.className="sheet"; s.innerHTML='<div class="panel" id="panel" role="dialog" aria-modal="true"></div>'; document.body.appendChild(s);
    s.addEventListener("click", ev=>{ if(ev.target===s) s.classList.remove("open"); }); }
  return [s, document.getElementById("panel")];
}
function openForm(id, wait){
  const e = ALL_EVENTS.find(x=>x.id===id); if(!e || isClosed(e)) return;
  const [sheet,panel]=sheetEls(), left=e.slotsLeft, close=()=>sheet.classList.remove("open");
  const mine=kindOf(e)==="mine", free=/free/i.test(e.price||"");
  window.track&&track("book_open",{event:e.name,kind:kindOf(e),waitlist:!!wait});
  panel.innerHTML=`
    <span class="eyebrow">${wait?"Waitlist":mine?"Join session":"Request a spot"}</span>
    <h2>${esc(e.name)}</h2>
    <div class="meta" style="color:var(--muted)">${dateRange(e)}${e.place?" · "+esc(e.place):""}</div>
    ${mine?`<p class="minenote">For Brackish-certified divers and current Brackish course students.</p>`:""}
    <form id="f">
      <label for="f-name">Full name</label><input id="f-name" required name="name" autocomplete="name" maxlength="80">
      <div class="two">
        <div><label for="f-email">Email</label><input id="f-email" required type="email" name="email" autocomplete="email"></div>
        <div><label for="f-phone">Mobile / WhatsApp</label><input id="f-phone" required type="tel" name="phone" autocomplete="tel"></div>
      </div>
      <div class="two">
        <div><label for="f-spots">Spots</label><select id="f-spots" name="spots">${Array.from({length:Math.max(1,Math.min(left||1,4))},(_,i)=>`<option>${i+1}</option>`).join("")}</select></div>
        <div><label for="f-level">Highest freediving course</label><select id="f-level" name="level">${LEVELS}</select></div>
      </div>
      ${mine?`<label class="check"><input type="checkbox" name="brackish" required> I'm certified with Brackish or currently in a Brackish course</label>`:""}
      <label for="f-notes">Anything we should know? (optional)</label><textarea id="f-notes" name="notes" rows="2" maxlength="500"></textarea>
      <input name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true">
      <div class="err" id="err" role="alert"></div>
      <div class="actions"><button type="button" class="btn ghost" id="cancel">Cancel</button><button class="btn" id="go">${wait?"Join waitlist":mine?"Join session":"Send request"}</button></div>
    </form>`;
  sheet.classList.add("open");
  document.getElementById("cancel").onclick=close;
  document.getElementById("f").onsubmit=async ev=>{
    ev.preventDefault();
    const data=Object.fromEntries(new FormData(ev.target)); data.eventId=id; data.waitlist=wait;
    if(mine){ delete data.brackish; data.notes="[Confirmed Brackish student] "+(data.notes||""); }
    const go=document.getElementById("go"), err=document.getElementById("err");
    go.disabled=true; go.textContent="Sending…"; err.textContent="";
    let res;
    try{ res=await (await fetch(API_URL,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify(data)})).json(); }
    catch(_){ res={ok:false,error:"Couldn't send. Check your connection and try again."}; }
    if(typeof res.slotsLeft==="number"){ e.slotsLeft=Math.max(0,res.slotsLeft); sessionStorage.removeItem("bf-events"); onBooked(); }
    if(!res.ok){ err.textContent=res.error||"Something went wrong."; go.disabled=false; go.textContent=wait?"Join waitlist":mine?"Join session":"Send request"; return; }
    const n=+data.spots;
    window.track&&track(wait?"waitlist_join":mine?"training_join":"book_spot",{event:e.name,kind:kindOf(e),spots:n});
    panel.innerHTML=`<div class="done"><img src="assets/brand/angus-head-ink.svg" alt=""><h2>${wait?"You're on the waitlist":"Spot held for you"}</h2>
      <p style="color:var(--muted)">${wait?"We'll message you if a spot opens up.":"We've held "+n+" spot"+(n>1?"s":"")+" and will message you within 24 hours to confirm"+(free?" the details.":" and arrange your deposit.")} A copy is on its way to your email.</p>
      <button class="btn dark" id="done">Done</button></div>`;
    document.getElementById("done").onclick=close;
  };
}

/* Request a course or training when no date is scheduled */
const REQUESTS = [
  ["Intro to Freediving","₱3,500 all-in"],
  ["Molchanovs Discovery Wave / AIDA 1","₱5,000"],
  ["Beginner: Wave 1 / AIDA 2 / PADI Freediver","₱15,000"],
  ["Intermediate: Wave 2 / AIDA 3 / PADI Advanced","₱20,000"],
  ["Pool training","₱2,000 / session · ₱7,500 for 4"],
  ["Depth training, Mabini","₱3,000 / session"],
  ["Private coaching, pool","₱3,500"],
  ["Private coaching, depth","₱5,000"],
  ["Something else","tell us in the notes"]
];
function openRequest(pick){
  window.track&&track("request_open",{course:pick||""});
  const [sheet,panel]=sheetEls(), close=()=>sheet.classList.remove("open");
  const today=new Date(); today.setMinutes(today.getMinutes()-today.getTimezoneOffset());
  const min=today.toISOString().slice(0,10);
  panel.innerHTML=`
    <span class="eyebrow">Request a date</span>
    <h2>Book a course or training</h2>
    <p style="color:var(--muted);margin:6px 0 0">No date that suits you? Tell us what you want and when, and we'll set one up with you.</p>
    <form id="f">
      <label for="f-course">What would you like?</label>
      <select id="f-course" name="course" required>${REQUESTS.map(([n,p])=>`<option value="${esc(n)}"${n===pick?" selected":""}>${esc(n)} · ${esc(p)}</option>`).join("")}</select>
      <div class="two">
        <div><label for="f-from">Preferred date</label><input id="f-from" type="date" name="from" min="${min}"></div>
        <div><label for="f-to">Or any time until (optional)</label><input id="f-to" type="date" name="to" min="${min}"></div>
      </div>
      <p class="avail"><b>Availability:</b> daily, 3 to 9 PM · Depth: weekends, 9 AM, Mabini</p>
      <label for="f-flex">How flexible are you?</label>
      <select id="f-flex" name="flex"><option>Those dates only</option><option selected>Flexible by a few days</option><option>Weekends only</option><option>Weekdays only</option><option>Any time, just get in touch</option></select>
      <label for="f-name">Full name</label><input id="f-name" required name="name" autocomplete="name" maxlength="80">
      <div class="two">
        <div><label for="f-email">Email</label><input id="f-email" required type="email" name="email" autocomplete="email"></div>
        <div><label for="f-phone">Mobile / WhatsApp</label><input id="f-phone" required type="tel" name="phone" autocomplete="tel"></div>
      </div>
      <div class="two">
        <div><label for="f-spots">How many people?</label><select id="f-spots" name="spots">${Array.from({length:8},(_,i)=>`<option>${i+1}</option>`).join("")}</select></div>
        <div><label for="f-level">Highest freediving course</label><select id="f-level" name="level">${LEVELS}</select></div>
      </div>
      <p id="barkada" style="font-size:13px;color:var(--muted);margin:8px 0 0" hidden>Barkada discount: ₱1,000 off each when 2 or more join a certification course together.</p>
      <label for="f-notes">Anything we should know? (optional)</label><textarea id="f-notes" name="notes" rows="2" maxlength="500" placeholder="Preferred agency (Molchanovs, AIDA, PADI), times that suit you, goals…"></textarea>
      <input name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true">
      <div class="err" id="err" role="alert"></div>
      <div class="actions"><button type="button" class="btn ghost" id="cancel">Cancel</button><button class="btn" id="go">Send request</button></div>
    </form>`;
  sheet.classList.add("open");
  const f=document.getElementById("f"), from=f.from, to=f.to, flex=f.flex, spots=f.spots;
  const bark=()=>document.getElementById("barkada").hidden = +spots.value<2;
  spots.onchange=bark;
  from.onchange=()=>{ to.min=from.value||min; if(to.value && to.value<from.value) to.value=""; };
  document.getElementById("cancel").onclick=close;
  f.onsubmit=async ev=>{
    ev.preventDefault();
    const err=document.getElementById("err"), go=document.getElementById("go");
    const anyTime=flex.value.startsWith("Any time");
    if(!from.value && !anyTime){ err.textContent="Pick a preferred date, or choose \"Any time\"."; return; }
    const nice=v=>toDate(v).toLocaleDateString("en",{weekday:"short",month:"short",day:"numeric",year:"numeric"});
    const when=[from.value?nice(from.value)+(to.value&&to.value!==from.value?" to "+nice(to.value):""):"", flex.value].filter(Boolean).join(" · ");
    const d=Object.fromEntries(new FormData(f));
    const data={request:true, course:d.course, dates:when, name:d.name, email:d.email, phone:d.phone, spots:d.spots, level:d.level, notes:d.notes, website:d.website};
    go.disabled=true; go.textContent="Sending…"; err.textContent="";
    let res;
    try{ res=await (await fetch(API_URL,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify(data)})).json(); }
    catch(_){ res={ok:false,error:"Couldn't send. Check your connection and try again."}; }
    if(res.ok && res.status!=="request" && res.status!=="held") res={ok:false};
    if(!res.ok){
      err.innerHTML=res.error && res.error!=="That event is no longer available." ? esc(res.error)
        : 'Requests aren\'t switched on yet. Please message us on <a href="https://www.instagram.com/brackishfreediving/" rel="noopener">Instagram</a> for now.';
      go.disabled=false; go.textContent="Send request"; return;
    }
    window.track&&track("request_sent",{course:d.course});
    panel.innerHTML=`<div class="done"><img src="assets/brand/angus-head-ink.svg" alt=""><h2>Request sent</h2>
      <p style="color:var(--muted)">Thanks! We'll message you within 24 hours to lock in a date for <b>${esc(d.course)}</b>. A copy is on its way to your email.</p>
      <button class="btn dark" id="done">Done</button></div>`;
    document.getElementById("done").onclick=close;
  };
}

/* Gear: request to purchase (no checkout; lands in the Bookings sheet as a Request) */
const TEE_SIZES = ["XS","S","M","L","XL","XXL"];
const GEAR = [
  {id:"signature", price:"₱450", cat:"T-shirt", name:"Signature Tee", img:"signature-tee", slug:"signature-tee", desc:"Brackish chest logo, Angus emblem and motto on the back. Quick-dry training fabric.", sizes:TEE_SIZES, sleeve:true},
  {id:"signature-big", price:"₱450", cat:"T-shirt", name:"Signature Tee · Big Logo", img:"signature-tee-big-logo", slug:"signature-tee-big-logo", desc:"Large Brackish logo on the front, your name and the motto on the back.", sizes:TEE_SIZES, back:true},
  {id:"angus-emblem", price:"₱450", cat:"T-shirt", name:"B. Angus Emblem Tee", img:"angus-emblem-tee", slug:"angus-emblem-tee", desc:"Small Angus on the chest, Angus on the line on the back. Quick-dry training fabric.", sizes:TEE_SIZES, sleeve:true},
  {id:"line-diving", price:"₱450", cat:"T-shirt", name:"Line Diving Tee", img:"line-diving-tee", slug:"line-diving-tee", desc:"Brackish logo on the chest, Angus line diving on the back. Quick-dry training fabric.", sizes:TEE_SIZES, sleeve:true},
  {id:"angus-classic", price:"₱650", cat:"T-shirt", name:"B. Angus Premium Cotton Tee", img:"angus-classic-tee", slug:"angus-classic-tee", desc:"Coach B. Angus front and centre. Premium cotton, classic fit.", sizes:TEE_SIZES, sleeve:true},
  {id:"keychain", price:"₱300", cat:"Accessory", name:"B. Angus Keychain", img:"angus-keychain", slug:"angus-keychain", desc:"3D-printed Angus figure with hand-painted details. Light enough for your dive bag."},
  {id:"eq-trainer", price:"₱200", cat:"Training tool", name:"Equalisation Trainer", img:"equalisation-trainer", slug:"equalisation-trainer", desc:"3D-printed trainer for practising equalisation on land. Textured grip, pocket size."},
  {id:"stickers", price:"₱50 · pack of 4", cat:"Accessory", name:"Sticker Collection", img:"sticker-collection", slug:"sticker-collection", desc:"Pack of 4 waterproof, UV-resistant vinyl stickers: Angus, two Brackish fish and the emblem."}
];
document.addEventListener("click", ev => { const b = ev.target.closest("[data-buy]"); if(b) openBuy(b.dataset.buy); });
function openBuy(id){
  const g = GEAR.find(x=>x.id===id); if(!g) return;
  window.track&&track("gear_open",{item:g.name});
  const [sheet,panel]=sheetEls(), close=()=>sheet.classList.remove("open"), back=backTo(g,close);
  const named = g.sleeve||g.back;
  panel.innerHTML=`
    <span class="eyebrow">Request to buy</span>
    <h2>${esc(g.name)}</h2>
    <div class="meta" style="color:var(--muted)">${esc(g.price||"Price on request")}${g.sizes?" · custom name included":""} · we'll confirm before you pay</div>
    <form id="f">
      <div class="two">
        ${g.sizes?`<div><label for="f-size">Size</label><select id="f-size" name="size">${g.sizes.map(s=>`<option${s==="M"?" selected":""}>${s}</option>`).join("")}</select></div>`:""}
        <div><label for="f-qty">Quantity</label><select id="f-qty" name="qty">${Array.from({length:10},(_,i)=>`<option>${i+1}</option>`).join("")}</select></div>
      </div>
      ${named?`<label for="f-print">${g.back?"Name on the back":"Name on the sleeve"} (optional, included)</label><input id="f-print" name="print" maxlength="14" placeholder="e.g. AYIE" style="text-transform:uppercase">`:""}
      <label for="f-get">Pickup or delivery</label>
      <select id="f-get" name="get"><option>Pick up at a Brackish session</option><option>Deliver to me (shipping fee applies)</option></select>
      <label for="f-name">Full name</label><input id="f-name" required name="name" autocomplete="name" maxlength="80">
      <div class="two">
        <div><label for="f-email">Email</label><input id="f-email" required type="email" name="email" autocomplete="email"></div>
        <div><label for="f-phone">Mobile / WhatsApp</label><input id="f-phone" required type="tel" name="phone" autocomplete="tel"></div>
      </div>
      <label for="f-notes">Anything else? (optional)</label><textarea id="f-notes" name="notes" rows="2" maxlength="500" placeholder="Other items, colours, delivery city…"></textarea>
      <input name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true">
      <div class="err" id="err" role="alert"></div>
      <div class="actions"><button type="button" class="btn ghost" id="cancel">${back===close?"Cancel":"Back"}</button><button class="btn" id="go">Send request</button></div>
    </form>`;
  sheet.classList.add("open"); panel.scrollTop=0;
  document.getElementById("cancel").onclick=back;
  const f=document.getElementById("f");
  f.onsubmit=async ev=>{
    ev.preventDefault();
    const d=Object.fromEntries(new FormData(f)), err=document.getElementById("err"), go=document.getElementById("go");
    const print=(d.print||"").trim().toUpperCase();
    const what=["Gear: "+g.name, d.size?"size "+d.size:"", "qty "+d.qty, print?(g.back?"back":"sleeve")+" name "+print:""].filter(Boolean).join(" · ");
    const data={request:true, course:what, dates:d.get, name:d.name, email:d.email, phone:d.phone, spots:d.qty, level:"Gear order", notes:d.notes, website:d.website};
    go.disabled=true; go.textContent="Sending…"; err.textContent="";
    let res;
    try{ res=await (await fetch(API_URL,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify(data)})).json(); }
    catch(_){ res={ok:false,error:"Couldn't send. Check your connection and try again."}; }
    if(res.ok && res.status!=="request") res={ok:false};
    if(!res.ok){
      err.innerHTML=res.error && res.error!=="That event is no longer available." ? esc(res.error)
        : 'Requests aren\'t switched on yet. Please message us on <a href="https://www.instagram.com/brackishfreediving/" rel="noopener">Instagram</a> for now.';
      go.disabled=false; go.textContent="Send request"; return;
    }
    window.track&&track("gear_request",{item:g.name,qty:+d.qty||1});
    panel.innerHTML=`<div class="done"><img src="assets/brand/angus-head-ink.svg" alt=""><h2>Request sent</h2>
      <p style="color:var(--muted)">Thanks! We'll message you within 24 hours to confirm price, ${d.size?"size, ":""}and pickup or delivery for your <b>${esc(g.name)}</b>. A copy is on its way to your email.</p>
      <button class="btn dark" id="done">Done</button></div>`;
    document.getElementById("done").onclick=close;
  };
}

/* Gear reviews: customers submit, they land on the sheet's Reviews tab as Pending, only Approved ones show here */
let REVIEWS = null;
const starsHtml = n => `<span class="stars" aria-label="${n} out of 5 stars">${"★".repeat(n)}<span class="off">${"★".repeat(5-n)}</span></span>`;
const reviewsFor = id => (REVIEWS||[]).filter(r=>r.item===id);
async function loadReviews(onData){
  const cached = sessionStorage.getItem("bf-reviews");
  if(cached){ try{ REVIEWS=JSON.parse(cached); onData(REVIEWS); }catch(_){} }
  try{
    const j = await (await fetch(API_URL+"?reviews=1")).json();
    if(!j.ok || !Array.isArray(j.reviews)) return;
    REVIEWS = j.reviews; sessionStorage.setItem("bf-reviews", JSON.stringify(REVIEWS)); onData(REVIEWS);
  }catch(_){}
}
/* One-line summary for a gear card (href: link to the item panel instead of the reviews-only panel) */
function reviewSummary(id, href){
  const rs = reviewsFor(id);
  if(!rs.length) return `<button class="rvlink" data-review-write="${esc(id)}"><span class="rvtxt">Write a review</span></button>`;
  const avg = rs.reduce((a,r)=>a+r.stars,0)/rs.length, inner = `${starsHtml(Math.round(avg))} <span class="rvtxt">${avg.toFixed(1)} · ${rs.length} review${rs.length>1?"s":""}</span>`;
  return href ? `<a class="rvlink" href="${esc(href)}">${inner}</a>` : `<button class="rvlink" data-reviews="${esc(id)}">${inner}</button>`;
}
document.addEventListener("click", ev => {
  const a = ev.target.closest("[data-reviews]"); if(a){ ev.preventDefault(); openReviews(a.dataset.reviews); return; }
  const w = ev.target.closest("[data-review-write]"); if(w){ ev.preventDefault(); openReviewForm(w.dataset.reviewWrite); }
});
function openReviews(id){
  const g = GEAR.find(x=>x.id===id); if(!g) return;
  const [sheet,panel]=sheetEls(), close=()=>sheet.classList.remove("open"), rs=reviewsFor(id);
  const fmt = d => d ? toDate(d).toLocaleDateString("en",{month:"short",year:"numeric"}) : "";
  panel.innerHTML=`
    <span class="eyebrow">Reviews</span>
    <h2>${esc(g.name)}</h2>
    <div class="rvlist">${rs.map(r=>`<div class="rv">${starsHtml(r.stars)}<p>${esc(r.text)}</p><div class="by">${esc(r.name)}${r.date?" · "+fmt(r.date):""}</div></div>`).join("")}</div>
    <div class="actions"><button type="button" class="btn ghost" id="cancel">Close</button><button type="button" class="btn" data-review-write="${esc(id)}">Write a review</button></div>`;
  sheet.classList.add("open");
  document.getElementById("cancel").onclick=close;
}
function openReviewForm(id){
  const g = GEAR.find(x=>x.id===id); if(!g) return;
  window.track&&track("review_open",{item:g.name});
  const [sheet,panel]=sheetEls(), close=()=>sheet.classList.remove("open"), back=backTo(g,close);
  panel.innerHTML=`
    <span class="eyebrow">Write a review</span>
    <h2>${esc(g.name)}</h2>
    <form id="f">
      <label>Your rating</label>
      <div class="starpick" role="radiogroup" aria-label="Rating">${[5,4,3,2,1].map(n=>`<input type="radio" name="stars" value="${n}" id="s${n}" required><label for="s${n}" title="${n} star${n>1?"s":""}">★</label>`).join("")}</div>
      <label for="f-text">Your review</label><textarea id="f-text" name="text" rows="4" maxlength="600" required placeholder="Fit, quality, how you use it…"></textarea>
      <div class="two">
        <div><label for="f-name">Name shown</label><input id="f-name" required name="name" autocomplete="given-name" maxlength="60" placeholder="e.g. Ayie R."></div>
        <div><label for="f-email">Email (private)</label><input id="f-email" required type="email" name="email" autocomplete="email"></div>
      </div>
      <input name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true">
      <p class="rvnote">Reviews appear once approved. Your email is never shown.</p>
      <div class="err" id="err" role="alert"></div>
      <div class="actions"><button type="button" class="btn ghost" id="cancel">${back===close?"Cancel":"Back"}</button><button class="btn" id="go">Submit review</button></div>
    </form>`;
  sheet.classList.add("open"); panel.scrollTop=0;
  document.getElementById("cancel").onclick=back;
  const f=document.getElementById("f");
  f.onsubmit=async ev=>{
    ev.preventDefault();
    const d=Object.fromEntries(new FormData(f));
    const data={review:true, itemId:g.id, item:g.name, stars:+d.stars, text:d.text, name:d.name, email:d.email, website:d.website};
    /* Show thanks straight away; the sheet can take a few seconds to answer, so it saves in the background */
    window.track&&track("review_sent",{item:g.name,stars:+d.stars});
    panel.innerHTML=`<div class="done" id="rvdone"><img src="assets/brand/angus-head-ink.svg" alt=""><h2>Thanks for the review</h2>
      <p style="color:var(--muted)">It will appear on the <b>${esc(g.name)}</b> once approved.</p>
      <button class="btn dark" id="done">Done</button></div>`;
    document.getElementById("done").onclick=close;
    let res;
    try{ res=await (await fetch(API_URL,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify(data)})).json(); }
    catch(_){ res={ok:false,error:"Couldn't send. Check your connection and try again."}; }
    if(res.ok && res.status==="review") return;
    /* Rare: it failed. Tell them, even if they already closed the panel. */
    const msg = res.error && !/mobile/.test(res.error) ? esc(res.error)
      : 'Reviews aren\'t switched on yet. Please message us on <a href="https://www.instagram.com/brackishfreediving/" rel="noopener">Instagram</a> for now.';
    panel.innerHTML=`<span class="eyebrow">Review not sent</span><h2>${esc(g.name)}</h2><p class="err">${msg}</p>
      <div class="actions"><button type="button" class="btn ghost" id="cancel">Close</button><button type="button" class="btn" data-review-write="${esc(g.id)}">Try again</button></div>`;
    sheet.classList.add("open");
    document.getElementById("cancel").onclick=close;
  };
}

/* Gear item panel (gear.html#<slug>): big photo, details, sizes, full review list, share link */
let ITEM_OPEN = null;
const backTo = (g, close) => ITEM_OPEN===g.id ? ()=>openItem(g.id) : close;
const fmtMonth = d => d ? toDate(String(d).slice(0,10)).toLocaleDateString("en",{month:"short",year:"numeric"}) : "";
function itemReviewsHtml(g){
  const rs = reviewsFor(g.id);
  if(!rs.length) return `<p class="rvnone">No reviews yet. Bought one? Tell other divers what you think.</p>
    <button type="button" class="btn ghost wr" data-review-write="${esc(g.id)}">Write a review</button>`;
  const avg = rs.reduce((a,r)=>a+r.stars,0)/rs.length;
  return `<div class="rvhead">${starsHtml(Math.round(avg))} <b>${avg.toFixed(1)}</b> <span>from ${rs.length} review${rs.length>1?"s":""}</span></div>
    <div class="rvlist">${rs.map(r=>`<div class="rv">${starsHtml(r.stars)}<p>${esc(r.text)}</p><div class="by">${esc(r.name)}${r.date?" · "+fmtMonth(r.date):""}</div></div>`).join("")}</div>
    <button type="button" class="btn ghost wr" data-review-write="${esc(g.id)}">Write a review</button>`;
}
function openItem(id){
  const g = GEAR.find(x=>x.id===id||x.slug===id); if(!g) return null;
  const [sheet,panel]=sheetEls(), named=g.sleeve||g.back;
  if(ITEM_OPEN!==g.id) window.track&&track("gear_view",{item:g.name});
  ITEM_OPEN = g.id;
  panel.innerHTML=`
    <div class="xbar"><button type="button" class="x" id="x" aria-label="Close">×</button></div>
    <div class="iph" data-zoom="assets/gear/${g.img}.jpg"><img src="assets/gear/${g.img}.jpg" alt="${esc(g.name)}"><span class="zhint">Tap to zoom</span></div>
    <span class="eyebrow">${esc(g.cat)}</span>
    <h2>${esc(g.name)}</h2>
    <div class="ipr">${esc(g.price||"Price on request")}</div>
    <p class="idesc">${esc(g.desc)}</p>
    ${g.sizes?`<div class="isz"><span>Sizes</span>${g.sizes.map(s=>`<i>${s}</i>`).join("")}</div>`:""}
    ${named?`<p class="inote">Your name on the ${g.back?"back":"sleeve"} is included in the price.</p>`:""}
    <div class="actions"><button type="button" class="btn ghost" id="share">Share</button><button type="button" class="btn dark" data-buy="${esc(g.id)}">Request to buy</button></div>
    <p class="inote" style="text-align:center">We'll confirm price, size and pickup or delivery before you pay.</p>
    <h3 class="irvt">Reviews</h3>
    <div id="irv">${itemReviewsHtml(g)}</div>`;
  panel.dataset.item = g.id;
  sheet.classList.add("open"); panel.scrollTop=0;
  document.getElementById("x").onclick=()=>sheet.classList.remove("open");
  document.getElementById("share").onclick=ev=>shareItem(g, ev.currentTarget);
  return g;
}
function refreshItemReviews(){
  const el=document.getElementById("irv"), g=GEAR.find(x=>x.id===ITEM_OPEN);
  if(el && g) el.innerHTML=itemReviewsHtml(g);
}
async function shareItem(g, btn){
  const url = location.origin + "/gear.html#" + g.slug;
  window.track&&track("gear_share",{item:g.name});
  if(navigator.share){ try{ await navigator.share({title:g.name+" · Brackish Freediving", url}); }catch(_){} return; }
  try{ await navigator.clipboard.writeText(url); btn.textContent="Link copied"; }
  catch(_){ btn.textContent="Copy failed"; window.prompt && prompt("Copy this link", url); }
  setTimeout(()=>{ btn.textContent="Share"; }, 2200);
}
/* Escape closes the zoom first, then the panel */
document.addEventListener("keydown", ev => {
  if(ev.key!=="Escape") return;
  const z=document.getElementById("zoom"); if(z && z.classList.contains("open")){ z.classList.remove("open"); return; }
  const s=document.getElementById("sheet"); if(s && s.classList.contains("open")) s.classList.remove("open");
});
