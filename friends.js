// Friends: see a friend's days and strength, and compare the lifts you both do.
// Used by both apps. Each app hands over a "feed" of itself:
// {name, bw, bwk, days:{date:{t,rows:[{n,txt}]}}, off:{date:'skip'|'sick'}, logs:[{d,k,n,g,t,w,r,x}]}
//   k = shared name of the lift, t = 'w' | 'wb' (weight + body weight) | 'bw' (reps), x = 1 leaves it out of the strength line
// Never in a feed: injuries, weigh-ins, answers, why a day was off sick.
window.Friends=(()=>{
const SAME={pullw:{n:'Weighted pull-ups',t:'wb'},dips:{n:'Weighted dips',t:'wb'},rdl:{n:'Romanian deadlifts'},incdb:{n:'Incline dumbbell press',h:1},bss:{n:'Bulgarian split squats',h:1},hammer:{n:'Hammer curls',h:1},latr:{n:'Lateral raises',h:1}};
const GROUPS=[['chest','Chest'],['back','Back'],['shoulders','Shoulders'],['biceps','Biceps'],['triceps','Triceps'],['quads','Quads'],['hams','Hamstrings & glutes']];
const CSS=`.frp{--fa:var(--acc,#ff4d2e);--fl:var(--line,#e0e0db);--fm:var(--mute,#5f626a);--fi:var(--ink,#121316);--fc:var(--card,#fff);padding-bottom:40px}
.frp h2,.frp h3,.frp .n{font-family:"Barlow Condensed",Inter,sans-serif;font-weight:700;line-height:1.05;margin:0;text-transform:none}
.frp button{font-family:Inter,system-ui,sans-serif;cursor:pointer}.frp button:focus-visible,.frp input:focus-visible{outline:3px solid var(--fa);outline-offset:2px}
.frp .bk2{width:auto;height:auto;border:0;background:none;padding:0;min-height:44px;font-weight:600;font-size:15px;color:var(--fm)}
.frp h2.fwn{font-size:44px;margin:4px 0 4px}.frp h2.fwn i{font-style:normal;color:var(--fa)}
.frp p.v{color:var(--fm);margin:0 0 14px;font-size:16px;line-height:1.5}
.frp .seg{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:4px;background:color-mix(in srgb,var(--fi) 7%,transparent);border-radius:14px;padding:4px;margin:0 0 14px}
.frp .seg button{border:0;background:none;border-radius:11px;min-height:42px;font-weight:600;font-size:15px;color:var(--fm);padding:4px 6px}.frp .seg button[aria-pressed=true]{background:var(--fc);color:var(--fi);box-shadow:0 1px 3px #0002}
.frp .pv{background:#fff6d6;color:#121316;border:1px solid #f0dc93;border-radius:14px;padding:10px 12px;margin:12px 0 4px;font-size:13.5px}.frp .pv p{margin:0 0 8px}.frp .pv .seg{margin:0;background:#f3e4ac}.frp .pv .seg button{min-height:38px;font-size:14px;color:#6b5a14}.frp .pv .seg button[aria-pressed=true]{color:#121316;background:#fff}
.frp .st3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-bottom:12px}.frp .st3 div,.frp .cd2{background:var(--fc);border:1px solid var(--fl);border-radius:16px;padding:12px 14px}.frp .st3 .n{font-size:40px;display:block}.frp .st3 span{font-size:13px;color:var(--fm)}
.frp .cd2{margin-bottom:10px;padding:14px 16px}
.frp .mh{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;text-align:center}.frp .mh h3{font-size:26px}.frp .mh small{color:var(--fm)}.frp .mh button{width:44px;height:44px;border-radius:50%;border:1px solid var(--fl);background:none;font-size:22px;color:var(--fi);padding:0}.frp .mh button:disabled{opacity:.25}
.frp .gr{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px;text-align:center;touch-action:pan-y}.frp .gr .w{font-size:12px;color:var(--fm)}
.frp .gr .d{aspect-ratio:1;border-radius:10px;display:grid;place-items:center;font-size:15px;background:color-mix(in srgb,var(--fi) 5%,transparent);color:var(--fi);border:0;padding:0;box-sizing:border-box;min-width:0}
.frp .gr .on{background:#2f7a4f;color:#fff;font-weight:600}.frp .gr .fu{opacity:.35}.frp .gr .sk{background:none;border:2px dashed var(--fm);color:var(--fm)}.frp .gr .td{outline:2px solid var(--fa);outline-offset:1px}
.frp .lg{display:flex;gap:16px;font-size:13px;color:var(--fm);margin-top:12px}.frp .lg i{display:inline-block;width:11px;height:11px;border-radius:3px;background:#2f7a4f;margin-right:6px;box-sizing:border-box}.frp .lg i.s{background:none;border:2px dashed var(--fm)}.frp .lg i.t{background:none;border:2px solid var(--fa)}
.frp .big{font-size:58px;color:var(--fa);background:none;min-height:0;margin:0;text-align:left;display:block}.frp svg.ov{display:block;width:100%;height:200px;margin-top:8px}.frp svg.ov text{font:12px Inter,sans-serif;fill:var(--fm)}
.frp h3.t{font-size:24px;margin:20px 0 8px}
.frp .bl p{display:grid;grid-template-columns:minmax(0,1fr) auto 3.2em;gap:10px;align-items:baseline;margin:0;padding:10px 0;border-bottom:1px solid var(--fl);font-size:16px}.frp .bl p:last-child{border:0}.frp .bl b{font-weight:600}.frp .bl span{white-space:nowrap;font-size:15px}.frp .bl i{font-style:normal;font-weight:700;font-size:15px;text-align:right;color:var(--fm)}.frp .bl i.up{color:#1a8a55}
.frp .gm{display:grid;grid-template-columns:minmax(0,7.5em) minmax(0,1fr) 3.4em;gap:10px;align-items:center;min-height:50px;border-bottom:1px solid var(--fl)}.frp .gm b{font-weight:600}.frp .gm em{font-style:normal;font-weight:700;color:var(--fa);text-align:right}
.frp .bar{height:12px;border-radius:6px;background:color-mix(in srgb,var(--fi) 9%,transparent);overflow:hidden;display:block}.frp .bar i{display:block;height:100%;border-radius:6px;background:var(--fi)}.frp .me .bar i,.frp .gm .bar i{background:var(--fa)}
.frp .sc{display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:10px;text-align:center}.frp .sc .n{display:block;font-size:56px;line-height:1;color:var(--fm)}.frp .sc .hi .n{color:var(--fa)}.frp .sc span{font-weight:600;font-size:14px}.frp .sc div{min-width:56px}.frp .sc p{margin:0;font-weight:700;font-size:18px}.frp .sc small{display:block;font-weight:400;font-size:13.5px;color:var(--fm)}
.frp .vt{display:flex;justify-content:space-between;gap:10px;align-items:baseline;margin-bottom:8px}.frp .vt b{font-weight:700}.frp .vt small{font-weight:400;color:var(--fm)}.frp .vt span{font-weight:700;white-space:nowrap;font-size:15px}.frp .vt span.me{color:color-mix(in srgb,var(--fa) 82%,#000)}
.frp .vr{display:grid;grid-template-columns:3.1em minmax(0,1fr) 6.6em;gap:8px;align-items:center;padding:4px 0;font-size:14.5px}.frp .vr b{font-weight:600;overflow:hidden;text-overflow:ellipsis}.frp .vr em{font-style:normal;text-align:right;white-space:nowrap}
.frp form{display:flex;gap:8px;margin:0 0 6px}.frp form input{flex:1;min-width:0;min-height:50px;box-sizing:border-box;border-radius:14px;border:1px solid var(--fl);background:var(--fc);color:var(--fi);font:16px Inter,sans-serif;padding:0 14px}.frp form button{border:0;border-radius:14px;background:var(--fa);color:#fff;font-weight:600;font-size:16px;padding:0 20px;min-height:50px}.frp form button:disabled{opacity:.6}
.frp .msg{min-height:20px;font-size:14px;margin:0 0 8px;color:var(--fa)}.frp .msg.ok{color:#1a8a55}
.frp .wl{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--fl)}.frp .cd2.wl{padding:12px 16px;border:1px solid var(--fl)}.frp .wl span{min-width:0;overflow-wrap:anywhere}.frp .wl button{border:1px solid var(--fl);background:none;border-radius:999px;color:var(--fi);font-size:14px;font-weight:600;min-height:38px;padding:0 14px}
.frv{position:fixed;inset:0;z-index:9998;background:#0009;display:flex;align-items:flex-end;justify-content:center}.frv[hidden]{display:none}.frv .sh{background:#121316;color:#f2f2ef;width:100%;max-width:560px;max-height:82vh;overflow:auto;border-radius:24px 24px 0 0;padding:14px 18px calc(24px + env(safe-area-inset-bottom));box-sizing:border-box;overscroll-behavior:contain}.frv .gb{width:44px;height:5px;border-radius:9px;background:#4a4d55;margin:0 auto 16px}
.frd h3{font:700 28px/1.05 "Barlow Condensed",Inter,sans-serif;margin:0 0 4px;text-transform:none}.frd p.s{color:#a9acb3;margin:0 0 10px;font-size:15px}.frd .r{padding:12px 0;border-bottom:1px solid #2c2f35}.frd .r:last-child{border:0}.frd .r b{display:block;font-weight:600}.frd .r span{color:#a9acb3;font-size:15px}`;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0'),D=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)},iso=x=>x.getFullYear()+'-'+pad(x.getMonth()+1)+'-'+pad(x.getDate()),now=()=>iso(new Date());
const add=(s,n)=>{const x=D(s);x.setDate(x.getDate()+n);return iso(x)},dow=s=>D(s).getDay(),since=(a,b)=>Math.round((D(b)-D(a))/864e5),fmt=s=>D(s).toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'}).replace(',','');
const pct=v=>v==null?'–':(v>=0?'+':'')+Math.round(v)+'%',num=x=>{x=Number(x);return isFinite(x)?x:0},kg=x=>String(Math.round(x*10)/10);
// a friend's feed comes from someone else's phone: keep only what we know, as plain numbers and text
function clean(F){const o={name:String(F&&F.name||'Friend').slice(0,24),bw:0,days:{},off:{},logs:[]},ok=/^\d{4}-\d\d-\d\d$/;if(!F||typeof F!=='object')return o;
 o.bw=num(F.bw);o.bwk=!!F.bwk&&o.bw>30;if(!(o.bw>30))o.bw=78;
 for(const d in F.days||{}){const x=F.days[d];if(ok.test(d)&&x&&Array.isArray(x.rows))o.days[d]={t:String(x.t||'').slice(0,120),rows:x.rows.slice(0,60).map(r=>({n:String(r&&r.n||'').slice(0,80),txt:String(r&&r.txt||'').slice(0,240)}))}}
 for(const d in F.off||{})if(ok.test(d)&&!o.days[d])o.off[d]=F.off[d]==='sick'?'sick':'skip';
 (Array.isArray(F.logs)?F.logs:[]).forEach(l=>{if(l&&ok.test(l.d)&&num(l.r)>0)o.logs.push({d:l.d,k:String(l.k),n:String(l.n||'').slice(0,80),g:l.g,t:l.t==='wb'||l.t==='bw'?l.t:'w',w:num(l.w),r:num(l.r),x:l.x?1:0})});if(Array.isArray(F.bugs))o.bugs=F.bugs.slice(-5).map(b=>({d:ok.test(b&&b.d)?b.d:'',txt:String(b&&b.txt||'').slice(0,300)}));return o}
const e1=(bw,l)=>l.t==='bw'?1+l.r/30:(l.w+(l.t==='wb'?bw:0))*(1+l.r/30);
const best=(F,k)=>F.logs.filter(l=>l.k===k&&(l.t!=='w'||l.w>0)).reduce((a,l)=>!a||e1(F.bw,l)>e1(F.bw,a)?l:a,null);
const setT=l=>l.t==='bw'?l.r+' reps':l.t==='wb'?(l.w>0?'+'+kg(l.w)+' kg':'Bodyweight')+' × '+l.r:kg(l.w)+' kg × '+l.r;
function series(F){const pts={},base={},cur={},n={},out=[];F.logs.filter(l=>!l.x).forEach(l=>(pts[l.d]=pts[l.d]||[]).push([l.k,e1(F.bw,l)]));
 Object.keys(pts).sort().forEach(d=>{pts[d].forEach(([k,v])=>{base[k]=base[k]||v;cur[k]=v/base[k];n[k]=(n[k]||0)+1});const v=Object.keys(cur).filter(k=>n[k]>1).map(k=>cur[k]);out.push([d,v.length?(v.reduce((a,b)=>a+b,0)/v.length-1)*100:0])});return out}
let C=null,V={tab:'cal',per:'kg',m:null,who:null,as:null},isOpen=false,list=[],acc=[],asks=[],loaded=false,msg=['',0],poll=null,sent='',pubT=null,busy=false,seen='';
const me=()=>clean(C.demo?C.demo(V.as):C.feed());
const friends=()=>C.demo?[{id:'demo',F:clean(C.demo(V.as==='fra'?'seb':'fra'))}]:list;
const cur=()=>{const L=friends();return L.find(x=>x.id===V.who)||L[0]||null};
const db=()=>C.sb&&C.sb()&&C.uid()?C.sb():null;
const cacheKey=()=>'friends_v1_'+(C.uid?C.uid():'');
function calH(F){
 const T=now(),on=Object.keys(F.days).filter(d=>d<=T).sort(),first=[...on,...Object.keys(F.off)].sort()[0]||T,months=[];{let [y,m]=first.split('-').map(Number);const [ty,tm]=T.split('-').map(Number);while((y<ty||(y===ty&&m<=tm))&&months.length<240){months.push(y+'-'+pad(m));if(++m>12){m=1;y++}}}
 if(!months.includes(V.m))V.m=months[months.length-1];const ci=months.indexOf(V.m),[yy,mm]=V.m.split('-').map(Number),mon=add(T,-((dow(T)+6)%7)),wk=on.filter(d=>d>=mon).length,weeks=Math.max(1,Math.ceil((since(first,T)+1)/7));
 let c=['Mo','Tu','We','Th','Fr','Sa','Su'].map(w=>`<span class="w">${w}</span>`).join('')+'<span></span>'.repeat((new Date(yy,mm-1,1).getDay()+6)%7);
 for(let i=1;i<=new Date(yy,mm,0).getDate();i++){const d=V.m+'-'+pad(i),t=F.days[d]&&d<=T,o=F.off[d],td=d===T?' td':'';c+=t||o?`<button class="d ${t?'on':'sk'}${td}" data-fd="${d}" aria-label="${fmt(d)}: ${t?'trained':'skipped'}">${i}</button>`:`<span class="d${d>T?' fu':''}${td}">${i}</span>`}
 const md=on.filter(d=>d.startsWith(V.m)).length;
 return `<div class="st3"><div><b class="n">${on.length}</b><span>training days</span></div><div><b class="n">${wk}</b><span>this week</span></div><div><b class="n">${Math.round(on.length/weeks*10)/10}</b><span>per week</span></div></div>
 <div class="cd2"><div class="mh"><button data-fm="-1" aria-label="Previous month" ${ci<=0?'disabled':''}>‹</button><div><h3>${D(V.m+'-01').toLocaleDateString('en-GB',{month:'long',year:'numeric'})}</h3><small>${md} ${md===1?'day':'days'} trained</small></div><button data-fm="1" aria-label="Next month" ${ci>=months.length-1?'disabled':''}>›</button></div><div class="gr">${c}</div><div class="lg"><span><i></i>Trained</span><span><i class="s"></i>Skipped</span><span><i class="t"></i>Today</span></div></div><p class="v">Tap a day to see what ${esc(F.name)} trained.</p>`}
function dayH(F,d){const t=F.days[d],o=F.off[d];return `<div class="frd"><h3>${D(d).toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'})}</h3>${t?`<p class="s">${esc(t.t)}</p>${t.rows.map(r=>`<div class="r"><b>${esc(r.n)}</b><span>${esc(r.txt)}</span></div>`).join('')}`:`<p class="s">${o==='sick'?'Day off.':`${esc(F.name)} skipped this one. Tell him he’s a lil bitch.`}</p>`}</div>`}
function statsH(F){
 const S=series(F),v=S.length?S[S.length-1][1]:null,by={};F.logs.forEach(l=>(by[l.k]=by[l.k]||[]).push(l));
 const L=Object.entries(by).map(([k,a])=>{a.sort((x,y)=>x.d<y.d?-1:1);const b=a.filter(l=>!l.x);return {k,n:a[a.length-1].n,g:a[0].g,b:best(F,k),two:new Set(b.map(l=>l.d)).size>1,p:b.length?(e1(F.bw,b[b.length-1])/e1(F.bw,b[0])-1)*100:0}}).filter(x=>x.b);
 if(!L.length)return `<div class="cd2"><p class="v" style="margin:0">Nothing yet. It fills up after ${esc(F.name)}’s first workout.</p></div>`;
 const G=GROUPS.map(([g,n])=>{const a=L.filter(x=>x.g===g&&x.two);return [n,a.length?a.reduce((s,x)=>s+x.p,0)/a.length:null]}),mx=Math.max(1,...G.map(x=>x[1]||0));
 return `${S.length>1?`<div class="cd2"><b class="n big">${pct(v)}</b><h3 style="font-size:24px">Overall strength</h3><p class="v" style="margin:4px 0 0">Since ${fmt(S[0][0])}</p><svg class="ov" aria-label="Overall strength over time"></svg></div>`:''}
 <h3 class="t">Best sets</h3><div class="cd2 bl">${L.sort((a,b)=>(SAME[b.k]?1:0)-(SAME[a.k]?1:0)||(a.n<b.n?-1:1)).map(x=>`<p><b>${esc(x.n)}</b><span>${setT(x.b)}</span><i class="${x.two&&x.p>=.5?'up':''}">${x.two?pct(x.p):'new'}</i></p>`).join('')}</div>
 <h3 class="t">Stronger by muscle</h3><div>${G.map(([n,p])=>`<div class="gm"><b>${n}</b><span class="bar"><i style="width:${p==null?0:Math.max(3,Math.max(0,p)/mx*100)}%"></i></span><em>${pct(p)}</em></div>`).join('')}</div>`}
function vsH(M,F){
 const bwm=V.per==='bw',R=[],miss=[],mid=(M.bw+F.bw)/2,nm=esc(F.name),seg=`<div class="seg"><button data-fper="kg" aria-pressed="${!bwm}">Kilos</button><button data-fper="bw" aria-pressed="${bwm}">For your size</button></div>`;
 if(bwm&&!(M.bwk&&F.bwk))return seg+`<div class="cd2"><p class="v" style="margin:0">${!M.bwk?'Add your body weight first, under History. Then this works.':`${nm} hasn’t added his body weight yet.`}</p></div>`;
 // kilos: the same body weight for both, so more weight for the same reps always wins
 const val=(P,l,h)=>bwm?e1(P.bw,l)*(h?2:1)/P.bw:e1(mid,l)-(l.t==='wb'?mid:0);
 for(const k in SAME){const a=best(M,k),b=best(F,k),X=SAME[k];if(!a&&!b)continue;if(!a||!b){miss.push(`${X.n}: ${a?nm+' hasn’t':'you haven’t'} done it yet`);continue}
  const x=val(M,a,X.h),y=val(F,b,X.h),df=x-y,eq=Math.abs(df)<(bwm?.01:.5);R.push({X,a,b,x,y,w:eq?0:df>0?1:2})}
 if(!R.length)return `<div class="cd2"><p class="v" style="margin:0">No lift in common yet. As soon as you’ve both done one of these, it shows up here: ${Object.values(SAME).map(x=>x.n[0]==='R'||x.n[0]==='B'?x.n:x.n[0].toLowerCase()+x.n.slice(1)).join(', ')}.</p></div>`;
 const n1=R.filter(r=>r.w===1).length,n2=R.filter(r=>r.w===2).length,ne=R.length-n1-n2,row=(who,v,m,l,c)=>`<div class="vr ${c}"><b>${who}</b><span class="bar"><i style="width:${Math.max(4,Math.round(Math.max(0,v)/m*100))}%"></i></span><em>${bwm?v.toFixed(2)+'×':setT(l)}</em></div>`;
 return `<div class="cd2 sc"><div class="${n1>=n2?'hi':''}"><b class="n">${n1}</b><span>You</span></div><p>${n1===n2?'All square.':n1>n2?'You’re ahead.':`${nm}’s ahead.`}<small>${R.length} lift${R.length===1?'':'s'} you both do${ne?` · ${ne} equal`:''}</small></p><div class="${n2>=n1?'hi':''}"><b class="n">${n2}</b><span>${nm}</span></div></div>${seg}
 <p class="v">${bwm?'How many times your own body weight you could lift once. Fair when one of you is heavier.':'Your best set against his. The bar is the most each of you could lift once, so weight and reps both count.'}</p>
 ${R.map(r=>{const m=Math.max(r.x,r.y,.01);return `<div class="cd2"><div class="vt"><b>${r.X.n}${r.X.h&&!bwm?' <small>per hand</small>':''}</b><span class="${r.w===1?'me':''}">${!r.w?'Equal':r.w===1?'You win':nm+' wins'}</span></div>${row('You',r.x,m,r.a,'me')}${row(nm,r.y,m,r.b,'')}</div>`}).join('')}
 ${miss.length?`<p class="v">${miss.join('. ')}.</p>`:''}<p class="v">Only lifts you both do the same way. Machines and cables are left out, because the same number feels different in every gym.</p>`}
function shareH(){
 if(C.demo)return '';const W=acc.map(e=>`<div class="wl"><span>${esc(e)}</span><button data-rm="${esc(e)}">Remove</button></div>`).join(''),form=`<form data-add><input type="email" name="em" autocomplete="off" autocapitalize="none" placeholder="Friend’s email" aria-label="Friend’s email" required><button>Add</button></form><p class="msg ${msg[1]?'ok':''}" role="status">${esc(msg[0])}</p>`;
 if(!db())return `<div class="cd2"><p class="v" style="margin:0">Sign in first, then you can add a friend.</p></div>`;
 return `${asks.map(e=>`<div class="cd2 wl"><span><b>${esc(e)}</b> added you</span><button data-ok="${esc(e)}">Add him too</button></div>`).join('')}${list.length?`<h3 class="t">Your friends</h3>`:asks.length?'':`<p class="v">${acc.length?'Now your friend has to add you too, in his app. Then you see each other here.':'Type the email your friend uses in the app. When he adds you too, you see each other’s training.'}</p>`}${W}<div style="height:12px"></div>${form}<p class="v">Your friend sees your training days, sets and strength. Never your injuries, sick days or weigh-ins.${C.email&&C.email()?` You’re signed in as ${esc(C.email())}.`:''}</p>`}
function draw(F){const svg=C.el().querySelector('svg.ov');if(!svg)return;const S=series(F),W=svg.clientWidth||330,H=200,l=40,r=10,t=12,b=26,mx=Math.max(5,...S.map(p=>p[1])),mn=Math.min(0,...S.map(p=>p[1])),t0=+D(S[0][0]),t1=Math.max(t0+864e5,+D(S[S.length-1][0])),X=d=>l+(D(d)-t0)/(t1-t0)*(W-l-r),Y=v=>t+(1-(v-mn)/(mx-mn))*(H-t-b),step=mx>40?20:mx>15?10:5;let g='';
 for(let v=Math.ceil(mn/step)*step;v<=mx;v+=step)g+=`<line x1="${l}" x2="${W-r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--fl)"/><text x="${l-6}" y="${Y(v)+4}" text-anchor="end">${v>0?'+':''}${v}%</text>`;
 const line=S.map((p,i)=>(i?'L':'M')+X(p[0]).toFixed(1)+' '+Y(p[1]).toFixed(1)).join(' ');svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
 svg.innerHTML=g+`<path d="${line} L${X(S[S.length-1][0]).toFixed(1)} ${Y(mn)} L${X(S[0][0]).toFixed(1)} ${Y(mn)} Z" fill="var(--fa)" opacity=".12"/><path d="${line}" fill="none" stroke="var(--fa)" stroke-width="3" stroke-linejoin="round"/>`+S.map(p=>`<circle cx="${X(p[0]).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="3.5" fill="var(--fa)"/>`).join('')+`<text x="${l}" y="${H-6}">${fmt(S[0][0])}</text><text x="${W-r}" y="${H-6}" text-anchor="end">${fmt(S[S.length-1][0])}</text>`}
function render(){
 if(!isOpen)return;const x=cur(),F=x&&x.F,T=now(),last=F&&Object.keys(F.days).filter(d=>d<=T).sort().pop(),ago=last?since(last,T):null,L=friends(),t=V.tab;
 C.el().innerHTML=`<div class="frp">${C.demo?`<div class="pv"><p><b>Preview.</b> Made-up numbers. What you tick as Fra shows up too.</p><div class="seg"><button data-fas="seb" aria-pressed="${V.as==='seb'}">What you see</button><button data-fas="fra" aria-pressed="${V.as==='fra'}">What Fra sees</button></div></div>`:''}
 <button class="bk2" data-fback>← Back</button>${L.length>1?`<div class="seg">${L.map(y=>`<button data-fwho="${esc(y.id)}" aria-pressed="${y===x}">${esc(y.F.name)}</button>`).join('')}</div>`:''}<h2 class="fwn">${F?esc(F.name):'Friends'}<i>.</i></h2>
 ${F?`<p class="v">${last?`Last trained ${ago===0?'today':ago===1?'yesterday':fmt(last)}: ${esc(F.days[last].t)}`:'No training yet'}</p><div class="seg">${[['cal','Calendar'],['stats','Stats'],['vs','You vs '+F.name]].map(([k,n])=>`<button data-ftab="${k}" aria-pressed="${t===k}">${esc(n)}</button>`).join('')}</div>${F.bugs&&F.bugs.length&&t==='cal'?`<div class="cd2"><b>${esc(F.name)} reported a bug</b>${F.bugs.map(b=>`<p class="v" style="margin:6px 0 0">${b.d?fmt(b.d)+': ':''}${esc(b.txt)}</p>`).join('')}</div>`:''}${t==='cal'?calH(F):t==='stats'?statsH(F):vsH(me(),F)}`:!loaded&&db()?'<p class="v">Loading…</p>':''}${loaded||C.demo||!db()?shareH():''}</div>`;
 if(F&&t==='stats')draw(F)}
// fetch: what friends share with me, and who I let in
async function load(){const s=db();if(!s||busy)return;busy=true;try{
  const [a,b]=await Promise.all([s.from('friend_feed').select('user_id,data').neq('user_id',C.uid()),s.from('friend_access').select('owner,owner_email,friend_email')]);if(a.error)throw a.error;if(b.error)throw b.error;
  const j=JSON.stringify([a.data,b.data]);loaded=true;if(j!==seen){seen=j;take(a.data,b.data);try{localStorage.setItem(cacheKey(),j)}catch(e){}if(!typing())render()}
 }catch(e){if(!loaded){msg=[/friend_(feed|access)/.test(String(e&&e.message||''))?'Friends isn’t switched on yet.':'No connection. This is the last thing I saw.',0];loaded=true;render()}}finally{busy=false}}
const typing=()=>{const i=C.el().querySelector('form input');return !!i&&(document.activeElement===i||!!i.value)};
// you only see each other when both of you added the other one
function take(f,a){const mine=C.uid(),inc=(a||[]).filter(r=>r.owner!==mine);acc=(a||[]).filter(r=>r.owner===mine).map(r=>r.friend_email);asks=inc.map(r=>r.owner_email).filter(e=>e&&!acc.includes(e));
 list=(f||[]).filter(r=>inc.some(i=>i.owner===r.user_id&&acc.includes(i.owner_email))).map(r=>({id:r.user_id,F:clean(r.data)}))}
async function pub(){clearTimeout(pubT);const s=db();if(!s||C.demo)return false;let F;try{F=C.feed()}catch(e){return false}const j=JSON.stringify(F);if(j===sent)return true;
 try{const r=await s.from('friend_feed').upsert({user_id:C.uid(),data:F,updated_at:new Date().toISOString()});if(r.error)throw r.error;sent=j;return true}catch(e){return false}}
const publish=()=>{if(!C||C.demo)return;clearTimeout(pubT);pubT=setTimeout(pub,1500)};
function sheet(h){if(C.sheet)return C.sheet(h);let v=document.querySelector('.frv');if(!v){v=document.createElement('div');v.className='frv';v.innerHTML='<div class="sh" role="dialog" aria-modal="true"></div>';document.body.appendChild(v);const sh=v.firstChild;let y0=null,dy=0;
  const end=()=>{if(y0==null)return;y0=null;sh.style.transition='transform .18s';if(dy>90){sh.style.transform='translateY(100%)';setTimeout(()=>{v.hidden=true;sh.style.transform=''},180)}else sh.style.transform='';dy=0};
  v.addEventListener('click',e=>{if(e.target===v)v.hidden=true});sh.addEventListener('touchstart',e=>{if(sh.scrollTop<=0){y0=e.touches[0].clientY;sh.style.transition='none'}},{passive:true});sh.addEventListener('touchmove',e=>{if(y0==null)return;dy=e.touches[0].clientY-y0;if(dy>0){e.preventDefault();sh.style.transform=`translateY(${dy}px)`}},{passive:false});sh.addEventListener('touchend',end);sh.addEventListener('touchcancel',end);document.addEventListener('keydown',e=>{if(e.key==='Escape')v.hidden=true})}
 v.firstChild.innerHTML='<div class="gb"></div>'+h;v.firstChild.scrollTop=0;v.hidden=false}
async function click(e){if(!isOpen)return;const q=s=>e.target.closest(s);let b;
 if(q('[data-fback]')){close();C.back();return}
 if(b=q('[data-fd]')){sheet(dayH(cur().F,b.dataset.fd));return}
 if(b=q('[data-ok]')){addF(b.dataset.ok,b);return}
 if(b=q('[data-rm]')){const em=b.dataset.rm;b.disabled=true;try{const r=await db().from('friend_access').delete().eq('owner',C.uid()).eq('friend_email',em);if(r.error)throw r.error;acc=acc.filter(x=>x!==em);seen='';load();msg=[em+' is removed. You don’t see each other anymore.',1]}catch(x){msg=['Could not remove. Check your internet.',0]}render();return}
 if(b=q('[data-fas]')){V.as=b.dataset.fas;V.m=null}else if(b=q('[data-ftab]'))V.tab=b.dataset.ftab;else if(b=q('[data-fper]'))V.per=b.dataset.fper;else if(b=q('[data-fwho]')){V.who=b.dataset.fwho;V.m=null}
 else if(b=q('[data-fm]')){const [y,m]=V.m.split('-').map(Number),x=new Date(y,m-1+ +b.dataset.fm,1);V.m=x.getFullYear()+'-'+pad(x.getMonth()+1)}else return;
 const y=scrollY;render();scrollTo(0,y)}
async function submit(e){if(!isOpen||!e.target.matches('[data-add]'))return;e.preventDefault();addF(e.target.em.value.trim().toLowerCase(),e.target.querySelector('button'))}
async function addF(em,b){if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)){msg=['That’s not an email.',0];return render()}
 if(C.email&&em===String(C.email()).toLowerCase()){msg=['That’s your own email.',0];return render()}
 b.disabled=true;try{const r=await db().from('friend_access').upsert({owner:C.uid(),friend_email:em});if(r.error)throw r.error;if(!acc.includes(em))acc.push(em);msg=['Added ✓',1];seen='';asks=asks.filter(x=>x!==em);await pub()}catch(x){msg=[/friend_(feed|access)/.test(String(x&&x.message||''))?'Friends isn’t switched on yet.':'Could not add. Check your internet.',0]}
 const i=C.el().querySelector('form input');if(i)i.value='';render();load()}
function open(as){if(!C)return;isOpen=true;V.tab='cal';V.m=null;V.as=as||V.as||'seb';msg=['',0];if(!C.demo){try{const j=JSON.parse(localStorage.getItem(cacheKey())||'null');if(j&&!list.length)take(...j)}catch(e){}}
 render();if(!C.demo){pub();load();clearInterval(poll);poll=setInterval(()=>{if(document.visibilityState==='visible')load()},20000)}}
function close(){isOpen=false;clearInterval(poll)}
function init(c){C=c;const s=document.createElement('style');s.textContent=CSS;document.head.appendChild(s);const el=c.el();el.addEventListener('click',click);el.addEventListener('submit',submit);
 let sx=null,sy=0;el.addEventListener('pointerdown',e=>{sx=isOpen&&e.target.closest('.gr')?e.clientX:null;sy=e.clientY});addEventListener('pointerup',e=>{if(sx==null)return;const dx=e.clientX-sx,dy=e.clientY-sy;sx=null;if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5){const b=el.querySelector(`[data-fm="${dx<0?1:-1}"]`);if(b&&!b.disabled)b.click()}});addEventListener('pointercancel',()=>{sx=null});
 if(!c.demo){document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&isOpen)load()});addEventListener('online',()=>{publish();if(isOpen)load()})}}
// another account on this phone: forget the last one's friends
function reset(){list=[];acc=[];asks=[];loaded=false;seen='';sent='';try{Object.keys(localStorage).filter(k=>k.startsWith('friends_v1_')).forEach(k=>localStorage.removeItem(k))}catch(e){}if(isOpen){close();C.back()}}
return {init,open,close,publish,pub,reset,render,isOpen:()=>isOpen,_:{clean,vsH,statsH,calH,V}}})();
