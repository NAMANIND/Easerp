const KEY='easerp_pay_v5';
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const TODAY=iso(new Date());
const q=new URLSearchParams(location.search);
const DATE=q.get('date')||TODAY;
const addDays=(d,n)=>{const x=new Date(d+'T00:00:00');x.setDate(x.getDate()+n);return iso(x)};
const dow=d=>new Date(d+'T00:00:00').getDay();
const fdate=d=>new Date(d+'T00:00:00').toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short'});
const fshort=d=>new Date(d+'T00:00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short'});
const money=n=>(n<0?'−':'')+'₹'+Math.round(Math.abs(n)).toLocaleString('en-IN');
const sum=(a,f)=>a.reduce((s,x)=>s+f(x),0);
let _id=Date.now();const uid=p=>p+(_id++).toString(36);
const UNITS={present:1,half:0.5,absent:0},LABEL={present:'Present',half:'Half day',absent:'Absent'};
const DAYN=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const ago=n=>addDays(TODAY,-n);

let S=null;
const save=()=>localStorage.setItem(KEY,JSON.stringify(S));
const resetDemo=()=>{localStorage.removeItem(KEY);location.href='index.html'};

const site=id=>S.sites.find(s=>s.id===id)||{name:'—'},worker=id=>S.workers.find(w=>w.id===id);
const asg=id=>S.assignments.find(a=>a.id===id);
const assignsAt=sid=>S.assignments.filter(a=>a.site===sid&&a.active);
const workerSites=wid=>S.assignments.filter(a=>a.worker===wid&&a.active);
const rateOn=(a,d)=>{const r=[...a.rates].filter(x=>x.from<=d).sort((x,y)=>y.from.localeCompare(x.from))[0];return r?r.rate:a.rates[0].rate};
const otAmt=(rate,h)=>Math.round((h||0)*rate/S.settings.otHours*S.settings.otMult);
const rAmt=r=>r.units*r.rate+(r.otAmt||0);
const recsOn=(sid,date)=>S.attendance.filter(r=>r.site===sid&&r.date===date);
const recOf=(sid,wid,date)=>S.attendance.find(r=>r.site===sid&&r.worker===wid&&r.date===date);
const dayRecs=(wid,date)=>S.attendance.filter(r=>r.worker===wid&&r.date===date);

function periodEnd(cycle,d){
 if(cycle==='daily')return d;
 if(cycle==='weekly'){return addDays(d,(S.settings.weekEnd-dow(d)+7)%7)}
 const x=new Date(d+'T00:00:00');return iso(new Date(x.getFullYear(),x.getMonth()+1,0));
}
const lastWeekEnd=()=>{let d=addDays(TODAY,-1);while(dow(d)!==S.settings.weekEnd)d=addDays(d,-1);return d};

const ORD={earn:0,bonus:1,returned:1,adjust:1,advance:2,payout:3};
function lines(wid){
 const L=[];
 S.attendance.filter(r=>r.worker===wid&&rAmt(r)>0).forEach(r=>L.push({date:r.date,type:'earn',label:`${site(r.site).name} · ${LABEL[r.status]}${r.ot?` + ${r.ot}h overtime`:''}`,amt:rAmt(r),cycle:r.cycle,ref:r.id,note:r.note}));
 S.entries.filter(e=>e.worker===wid).forEach(e=>{
  const sg={advance:-1,payout:-1,bonus:1,returned:1,adjust:1}[e.type];
  const lb={advance:'Advance',payout:'Paid · '+(e.mode||'Cash'),bonus:'Bonus'+(e.kind?' · '+e.kind:''),returned:'Cash returned by worker',adjust:'Correction'}[e.type];
  L.push({date:e.date,type:e.type,label:lb,amt:sg*e.amount,ref:e.id,note:e.note,void:e.void,entry:true,reason:e.reason});});
 L.sort((a,b)=>a.date.localeCompare(b.date)||ORD[a.type]-ORD[b.type]);
 return L;
}
const live=wid=>lines(wid).filter(l=>!l.void);
const balance=wid=>sum(live(wid),l=>l.amt);
const balanceAt=(wid,d)=>sum(live(wid).filter(l=>l.date<=d),l=>l.amt);
const notDue=wid=>sum(live(wid).filter(l=>l.type==='earn'&&periodEnd(l.cycle,l.date)>TODAY),l=>l.amt);
const dueAmt=wid=>Math.max(0,balance(wid)-notDue(wid));
const lastPay=wid=>S.entries.filter(e=>e.worker===wid&&e.type==='payout'&&!e.void).sort((a,b)=>b.date.localeCompare(a.date))[0];
const advSince=wid=>{const lp=lastPay(wid),d=lp?lp.date:'0000';return sum(S.entries.filter(e=>e.worker===wid&&e.type==='advance'&&!e.void&&e.date>=d),e=>e.amount)};
const todayUnits=(wid,d)=>sum(dayRecs(wid,d),r=>r.units);
const siteStatus=(sid,date)=>{const a=assignsAt(sid),rs=recsOn(sid,date);const ids=new Set([...a.map(x=>x.worker),...rs.map(r=>r.worker)]);return {total:ids.size,marked:[...ids].filter(w=>rs.some(r=>r.worker===w)).length}};
const toast=m=>{const t=document.createElement('div');t.className='toast';t.textContent=m;document.body.appendChild(t);setTimeout(()=>t.remove(),1800)};

function layout({step,title,sub='',back,body,bar='',quick=true,home=false}){
 document.body.innerHTML=`<div class="wrap"><div class="top">${back?`<a class="back" href="${back}">← Back</a>`:''}<span style="margin-left:auto;display:flex;align-items:center;gap:12px"><span class="brand">${home?S.org+' · ':''}<a href="#" id="rst" class="brand">reset demo</a></span></span></div>${step?`<div class="step">${step}</div>`:''}${title?`<h1>${title}</h1>`:''}${sub?`<p class="sub">${sub}</p>`:''}${body}</div>${bar?`<div class="bar"><div>${bar}</div></div>`:''}${quick&&!bar?'<button class="fab" id="qe" type="button" aria-label="'+ENTRY_NAME+': money in or out"><i>+</i> '+ENTRY_NAME+'</button>':''}`;
 $('#rst').onclick=e=>{e.preventDefault();resetDemo()};
 const qb=$('#qe');if(qb)qb.onclick=()=>openQuick();
}
function sheet(title,body,onOk,okText='Save'){
 const o=document.createElement('div');o.className='ov';
 o.innerHTML=`<form class="md"><h3 style="margin:0 0 4px">${title}</h3>${body}<p class="er" style="color:var(--er);min-height:1em;margin:8px 0 0"></p><div class="mf"><button type="button" class="btn" data-x>Cancel</button><button class="btn pri">${okText}</button></div></form>`;
 document.body.appendChild(o);const f=$('form',o);
 o.onclick=e=>{if(e.target===o)o.remove()};$('[data-x]',o).onclick=()=>o.remove();
 f.onsubmit=e=>{e.preventDefault();const r=onOk(Object.fromEntries(new FormData(f)),f);if(typeof r==='string'){$('.er',o).textContent=r;return}o.remove()};
 return f;
}
const radios=(name,items,sel)=>`<div class="opt">${items.map(([v,l])=>`<label><input type="radio" name="${name}" value="${v}" ${v===sel?'checked':''}><span>${l}</span></label>`).join('')}</div>`;
function advanceSheet(wid,date,note,after){
 let wp;
 const f=sheet('Give advance to '+worker(wid).name,`<label>Amount (₹)</label><input name="a" type="number" min="1" inputmode="numeric" autofocus><label>Note (optional)</label><input name="n" value="${note||''}" placeholder="e.g. asked for money today"><label>Paid by</label>${radios('m',[['Cash','Cash'],['UPI','UPI'],['Bank','Bank']],'Cash')}<label>Paid from which fund?</label><div id="wp"></div>`,d=>{
  if(!(+d.a>0))return 'Enter an amount';if(wp.err())return wp.err();
  const id=uid('e');S.entries.push({id,worker:wid,date:date||TODAY,type:'advance',amount:+d.a,note:d.n,mode:d.m});
  wp.picks().forEach(p=>S.links.push({id:uid('l'),parent:p.id,child:'pr_'+id,type:'lk1',amount:p.amount}));save();toast('Advance recorded');after&&after()});
 wp=fundPicker($('#wp',f),0);f.a.oninput=()=>wp.setAmount(+f.a.value||0);
 return f;
}

function base(){
 const A=(site,worker,rate,cycle)=>({id:uid('as'),site,worker,cycle,active:true,rates:[{from:'2000-01-01',rate}]});
 const assignments=[A('sA','w1',600,'weekly'),A('sA','w2',550,'weekly'),A('sA','w4',800,'daily'),A('sA','w6',700,'daily'),A('sB','w3',650,'weekly'),A('sB','w5',750,'daily'),A('sB','w1',580,'weekly'),A('sC','w7',500,'weekly'),A('sC','w8',650,'monthly'),A('sC','w4',760,'daily')];
 return {org:'Patel Constructions & Suppliers',settings:{weekEnd:6,otHours:8,otMult:1,payMode:'Cash'},
  sites:[{id:'sA',name:'Site A',sub:'Highway Road'},{id:'sB',name:'Site B',sub:'Warehouse'},{id:'sC',name:'Site C',sub:'Factory yard'}],
  workers:[['w1','Mohan Lal','98220 10001'],['w2','Sita Devi','98220 10002'],['w3','Raju Yadav','98220 10003'],['w4','Imran Khan','98220 10004'],['w5','Suresh Bhai','98220 10005'],['w6','Deepak Singh','98220 10006'],['w7','Geeta Bai','98220 10007'],['w8','Aslam Shaikh','98220 10008']].map(([id,name,phone])=>({id,name,phone,address:'Nashik',joined:'2025-04-01',status:'active',notes:'',payMode:'Cash'})),
  assignments,attendance:[],entries:[]};
}
function seedHistory(){
 const byW={};S.assignments.forEach(a=>(byW[a.worker]=byW[a.worker]||[]).push(a));
 Object.entries(byW).forEach(([wid,list],wi)=>{for(let i=1;i<=40;i++){const d=ago(i),a=list[(i+wi)%list.length];
  if(['weekly','monthly'].includes(a.cycle)&&dow(d)===0)continue;
  const k=(i*3+wi*2)%11,st=k===0?'absent':k===5?'half':'present',rate=rateOn(a,d),ot=(st==='present'&&i%9===0)?2:0;
  S.attendance.push({id:uid('at'),date:d,site:a.site,worker:wid,assignment:a.id,status:st,units:UNITS[st],rate,ot,otAmt:otAmt(rate,ot),cycle:a.cycle,note:'',by:'Kiran Rao'})}});
 const lwe=lastWeekEnd(),pay=(w,cut,date)=>{const b=balanceAt(w,cut);if(b>0)S.entries.push({id:uid('e'),worker:w,date,type:'payout',amount:b,mode:'Cash',note:''})};
 ['w1','w2','w3','w7'].forEach(w=>pay(w,addDays(lwe,-7),addDays(lwe,-6)));
 ['w4','w5','w6'].forEach(w=>pay(w,ago(2),ago(1)));
 const ms=iso(new Date(new Date().getFullYear(),new Date().getMonth(),1));pay('w8',addDays(ms,-1),ms);
 const E=(worker,date,type,amount,note,kind)=>S.entries.push({id:uid('e'),worker,date,type,amount,note,kind,mode:'Cash'});
 E('w1',ago(2),'advance',500,'Family need');E('w3',ago(3),'advance',1000,'Medical');E('w4',ago(1),'advance',300,'Asked for money today');E('w2',ago(2),'bonus',200,'','Festival');
}
/* ---------- Funds: every money-in is a fund under an account ---------- */
const funds=()=>allTx().filter(t=>t.kind==='in'&&!t.void);
const activeFunds=()=>funds().filter(t=>leftOf(t.id)>0).sort((a,b)=>a.date.localeCompare(b.date));
const wName=t=>t.label||t.party||t.cat;
const fSub=t=>(t.label&&t.party?t.party+' · ':'')+(t.contract?t.contract+' · ':'')+'received '+fshort(t.date);
const contractNames=()=>[...new Set(S.txns.filter(t=>t.kind==='in'&&t.contract&&!t.void).map(t=>t.contract))];
function contractStats(name){const fs=funds().filter(t=>t.contract===name),ids=new Set(fs.map(f=>f.id)),exp=liveLinks().filter(l=>ids.has(l.parent)&&LK(l.type).tracks);
 return {name,funds:fs,received:sum(fs,f=>f.amount),spent:sum(fs,f=>spentOf(f.id)),left:sum(fs,f=>leftOf(f.id)),links:exp}}
function fundPicker(root,amount,opt={}){
 let amt=+amount||0,sel={...(opt.sel||{})},touched=Object.keys(sel).length>0;
 const total=()=>sum(Object.values(sel),v=>v),rem=()=>Math.max(0,amt-total());
 const auto=()=>{sel={};const list=activeFunds(),first=opt.preset&&list.find(w=>w.id===opt.preset),w=first||list[0];if(w&&amt>0){const v=Math.min(amt,leftOf(w.id));if(v>0)sel[w.id]=v}};
 if(!touched)auto();
 const err=()=>{if(total()>amt+0.001)return 'Fund amounts add up to more than the amount';for(const [id,v] of Object.entries(sel))if(v>leftOf(id)+0.001)return 'A fund amount is more than its balance';return ''};
 const summary=()=>{const e=err(),t=total(),el=$('.wsum',root);if(!el)return;
  el.innerHTML=e?`<span style="color:var(--er)">${e}</span>`:amt<=0?'<span class="mu">Enter the amount first</span>':t>=amt?'<span class="pos">✓ Fully covered from funds</span>':t>0?`${money(t)} from funds · <b>${money(amt-t)}</b> not linked (general funds). Tap another fund to cover the rest.`:'<span class="mu">Not from any fund – recorded as general funds</span>'};
 const draw=()=>{
  const list=activeFunds();
  root.innerHTML=(list.length?list.map(w=>{const l=leftOf(w.id),on=sel[w.id]!=null,pct=Math.round(l/w.amount*100);
   return `<div class="wc ${on?'on':''}" data-w="${w.id}"><div class="tabs"><div style="min-width:0"><b>${wName(w)}</b><br><small class="mu">${fSub(w)}</small></div><div style="text-align:right"><b>${money(l)}</b><br><small class="mu">of ${money(w.amount)}</small></div></div><div class="wbar ${pct<15?'low':''}"><i style="width:${pct}%"></i></div>${on?`<div class="tabs" style="margin-top:8px"><small>Using from this fund</small><input type="number" min="0" max="${l}" data-u="${w.id}" value="${sel[w.id]}" inputmode="numeric" style="width:130px"></div>`:''}</div>`}).join(''):'<p class="mu" style="margin:0 0 8px">No fund has money left.</p>')+
  `<div class="wc ${Object.keys(sel).length?'':'on'}" data-none><b>Not from a fund</b><br><small class="mu">General funds</small></div><p class="wsum"></p>`;
  $$('.wc[data-w]',root).forEach(c=>c.onclick=e=>{if(e.target.closest('input'))return;touched=true;const id=c.dataset.w;
   if(sel[id]!=null)delete sel[id];else{sel[id]=rem()>0?Math.min(rem(),leftOf(id)):Math.min(amt,leftOf(id))}draw()});
  $('[data-none]',root).onclick=()=>{touched=true;sel={};draw()};
  $$('[data-u]',root).forEach(i=>i.oninput=()=>{touched=true;sel[i.dataset.u]=+i.value||0;summary()});
  summary();
 };
 draw();
 return {picks:()=>Object.entries(sel).filter(([,v])=>v>0).map(([id,amount])=>({id,amount})),total,err,sel:()=>({...sel}),
  setAmount:a=>{amt=+a||0;if(!touched)auto();else for(const k of Object.keys(sel))sel[k]=Math.min(sel[k],amt);draw()}};
}
/* ---------- Money / Expenses ---------- */
const CAT_DEF=['Materials','Fuel','Transport','Rent','Tools & repairs','Food & tea','Electricity','Other'];
const IN_TYPES=['Project advance','Customer payment','Loan','Owner\'s money','Refund','Other'];
const acc=id=>S.accounts.find(a=>a.id===id)||{name:'—'};
const modeAcc=m=>m==='Cash'?'acCash':'acBank';
function vtxns(){return S.entries.filter(e=>['advance','payout'].includes(e.type)).map(e=>({id:'pr_'+e.id,date:e.date,kind:'out',amount:e.amount,acc:modeAcc(e.mode),cat:'Payroll',party:worker(e.worker).name,site:'',note:(e.type==='advance'?'Advance':'Payout')+(e.note?' – '+e.note:''),virtual:true,void:!!e.void,worker:e.worker}))}
const allTx=()=>[...S.txns,...vtxns()];
const TX=id=>allTx().find(t=>t.id===id);
const LK=id=>S.linkTypes.find(l=>l.id===id)||{name:'Related',tracks:false};
const liveLinks=()=>{const m={};allTx().forEach(t=>m[t.id]=t);return S.links.filter(l=>!l.void&&m[l.parent]&&!m[l.parent].void&&m[l.child]&&!m[l.child].void)};
const spentOf=id=>sum(liveLinks().filter(l=>l.parent===id&&LK(l.type).tracks),l=>l.amount||0);
const leftOf=id=>TX(id).amount-spentOf(id);
const coveredOf=id=>sum(liveLinks().filter(l=>l.child===id&&LK(l.type).tracks),l=>l.amount||0);
const accBal=a=>a.opening+sum(allTx().filter(t=>!t.void),t=>t.kind==='in'&&t.acc===a.id?t.amount:t.kind==='out'&&t.acc===a.id?-t.amount:t.kind==='transfer'?(t.toAcc===a.id?t.amount:0)-(t.acc===a.id?t.amount:0):0);
const paidOf=p=>sum(S.txns.filter(t=>t.payable===p.id&&!t.void),t=>t.amount);
const fundable=()=>allTx().filter(t=>t.kind==='in'&&!t.void&&leftOf(t.id)>0).sort((a,b)=>a.date.localeCompare(b.date));
const titleOf=t=>t.kind==='transfer'?`Transfer ${acc(t.acc).name} → ${acc(t.toAcc).name}`:(t.note||t.cat);
function addTx(o,picks=[]){
 const id=uid('t');S.txns.push({id,date:o.date||TODAY,kind:o.kind,amount:o.amount,acc:o.acc,toAcc:o.toAcc,cat:o.cat||'',party:o.party||'',site:o.site||'',note:o.note||'',ref:o.ref||'',file:o.file||'',payable:o.payable||'',label:o.label||'',contract:o.contract||'',by:'You'});
 picks.forEach(p=>S.links.push({id:uid('l'),parent:p.id,child:id,type:'lk1',amount:p.amount}));return id;
}
function fundHTML(){
 const ins=fundable();
 return ins.length?ins.map(t=>`<div class="ln"><span><b>${t.party||t.cat}</b> · ${fshort(t.date)}<br><small class="mu">${t.note||t.cat} · ${money(leftOf(t.id))} left of ${money(t.amount)}</small></span><input type="number" min="0" max="${leftOf(t.id)}" data-fund="${t.id}" placeholder="₹0" inputmode="numeric" style="width:110px;align-self:center"></div>`).join(''):'<small class="mu">No money-in with balance left – this goes under general funds.</small>';
}
function autoFill(root,amount){let r=amount;$$('[data-fund]',root).forEach(x=>{const v=Math.min(r,+x.max);x.value=v||'';r-=v})}
function readFund(root,amount){const picks=[];let s=0;for(const x of $$('[data-fund]',root)){const v=+x.value||0;if(!v)continue;if(v>+x.max)return {err:'One pick is more than what is left in that money-in'};picks.push({id:x.dataset.fund,amount:v});s+=v}return s>amount?{err:'Picks add up to more than the amount'}:{picks,total:s}}
const parties=()=>[...new Set(allTx().map(t=>t.party).filter(Boolean))];

function seedMoney(){
 S.accounts=[{id:'acCash',name:'Cash in hand',type:'cash',opening:300000},{id:'acBank',name:'HDFC Bank',type:'bank',opening:420000}];
 S.cats=[...CAT_DEF];
 S.linkTypes=[{id:'lk1',name:'Paid from',tracks:true},{id:'lk2',name:'Refund of',tracks:false},{id:'lk3',name:'Advance against',tracks:false}];
 S.txns=[];S.links=[];S.payables=[];
 const T=(id,date,kind,amount,accx,cat,party,site,note,extra={})=>S.txns.push({id,date,kind,amount,acc:accx,cat,party,site,note,ref:'',file:'',payable:'',by:'Ramesh',...extra});
 T('t1',ago(20),'in',190000,'acBank','Project advance','Gupta Associates','sA','Advance for Site A work',{ref:'UTR 4821',label:'Instalment 1',contract:'Site A – Highway job'});
 T('t9',ago(5),'in',100000,'acBank','Project advance','Gupta Associates','sA','Second payment',{ref:'UTR 5230',label:'Instalment 2',contract:'Site A – Highway job'});
 T('t2',ago(18),'out',50000,'acBank','Materials','Om Cement Depot','sA','Cement – 135 bags');
 T('t3',ago(15),'out',10000,'acCash','Fuel','','sB','Diesel for machines');
 T('t4',ago(12),'in',40000,'acBank','Customer payment','Verma Hardware','','Part payment');
 T('t5',ago(9),'out',3500,'acCash','Transport','Local tempo','sB','Material shifting');
 T('t6',ago(7),'out',15000,'acBank','Rent','Mr. Deshmukh','','Yard rent – November');
 T('t7',ago(6),'transfer',50000,'acBank','','','','Cash withdrawn for site expenses',{toAcc:'acCash'});
 T('t8',ago(3),'out',4200,'acCash','Tools & repairs','Hardware Mart','sA','Drill bits and cutter');
 const L=(p,c,t,a)=>S.links.push({id:uid('l'),parent:p,child:c,type:t,amount:a});
 L('t1','t2','lk1',50000);L('t1','t3','lk1',10000);
 const po=S.entries.filter(e=>e.type==='payout'&&!e.void).slice(0,2);let used=0;
 po.forEach(e=>{L('t1','pr_'+e.id,'lk1',e.amount);used+=e.amount});
 S.payables.push({id:'pb1',date:ago(10),party:'Om Cement Depot',amount:25000,cat:'Materials',site:'sB',note:'Cement on credit – 60 bags'});
}
/* ---------- Billing ---------- */
const BS=()=>S.billing;
const cust=id=>S.customers.find(c=>c.id===id)||{name:'—'};
const esc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
const clone=o=>JSON.parse(JSON.stringify(o));
const SWATCH=['#4f46e5','#0f766e','#b42318','#b54708','#111827','#7c3aed'];
const tplById=id=>(S.billing.templates.find(t=>t.id===id)||S.billing.templates[0]);
function custCalc(cid){
 const cu=cust(cid),dd=cu.dueDays||BS().dueDays,docs=[];
 if(+cu.opening>0)docs.push({type:'opening',id:'op_'+cid,label:'Old balance',date:cu.since||addDays(TODAY,-90),due:cu.since||addDays(TODAY,-90),amount:+cu.opening});
 S.bills.filter(b=>b.cid===cid&&!b.void).forEach(b=>docs.push({type:'bill',id:b.id,label:'Bill '+b.no,date:b.date,due:b.due||addDays(b.date,dd),amount:calcBill(b).total}));
 S.challans.filter(c=>c.cid===cid&&c.status!=='billed'&&!c.void).forEach(c=>docs.push({type:'challan',id:c.id,label:`Challan ${c.book}/${c.no}`,date:c.date,due:addDays(c.date,dd),amount:c.amount}));
 docs.sort((a,b)=>a.date.localeCompare(b.date));docs.forEach(d=>d.paid=0);
 let pool=0;S.receipts.filter(r=>r.cid===cid&&!r.void).sort((a,b)=>a.date.localeCompare(b.date)).forEach(r=>{let rem=r.amount;
  if(r.for){const d=docs.find(x=>x.id===r.for);if(d){const a=Math.min(rem,d.amount-d.paid);d.paid+=a;rem-=a}}pool+=rem});
 docs.forEach(d=>{const a=Math.min(pool,d.amount-d.paid);d.paid+=a;pool-=a});
 return {docs,credit:pool};
}
const custDue=cid=>sum(custCalc(cid).docs,d=>d.amount-d.paid);
const docState=d=>d.paid>=d.amount-0.5?'paid':d.due<TODAY?'overdue':d.paid>0?'partly':'unpaid';
const stateChip=s=>({paid:'<span class="chip ok" style="margin:0">Paid</span>',partly:'<span class="chip" style="margin:0">Part paid</span>',overdue:'<span class="chip er" style="margin:0">Overdue</span>',unpaid:'<span class="chip" style="margin:0">Unpaid</span>'}[s]);
function addReceipt(cid,o){
 const c=cust(cid),txn=addTx({kind:'in',amount:o.amount,acc:o.acc,cat:'Customer payment',party:c.name,note:o.note||('Payment from '+c.name),ref:o.ref||'',date:o.date,contract:o.contract||''});
 const r={id:uid('r'),cid,date:o.date,amount:o.amount,mode:o.mode,acc:o.acc,txn,ref:o.ref||'',for:o.for||'',note:o.note||''};S.receipts.push(r);return r;
}
function allocPreview(docs,amount,forId){
 let rem=amount;const out=[],ds=docs.map(d=>({...d})),take=d=>{const o=d.amount-d.paid;if(rem>0&&o>0){const a=Math.min(rem,o);out.push(`${d.label}: ${money(a)}${a<o?' (part)':' (cleared)'}`);rem-=a;d.paid+=a}};
 if(forId){const d=ds.find(x=>x.id===forId);if(d)take(d)}ds.forEach(take);if(rem>0)out.push(`Advance credit: ${money(rem)}`);return out;
}
function paymentSheet(cid,opt={}){
 const cc=custCalc(cid),out=cc.docs.filter(d=>d.amount-d.paid>0.5),due=sum(out,d=>d.amount-d.paid),pre=opt.forId?(out.find(d=>d.id===opt.forId)||{}):null,amt0=pre?pre.amount-pre.paid:due;
 const f=sheet('Payment from '+cust(cid).name,`<label>Amount received (₹)</label><input name="a" type="number" min="1" inputmode="numeric" value="${amt0||''}"><div class="g2"><div><label>Mode</label><select name="m"><option>Cash</option><option>UPI</option><option>Bank transfer</option><option>Cheque</option></select></div><div><label>Into account</label><select name="acc">${S.accounts.map(a=>`<option value="${a.id}">${a.name}</option>`).join('')}</select></div></div>
  <label>Apply to</label><select name="for"><option value="">Oldest first (automatic)</option>${out.map(d=>`<option value="${d.id}" ${opt.forId===d.id?'selected':''}>${d.label} · ${money(d.amount-d.paid)} due</option>`).join('')}</select>
  <div class="card" style="margin:10px 0 0;background:var(--bg)"><small class="mu">This will clear</small><div id="pv" style="font-size:14px"></div></div>
  <div class="g2"><div><label>Date</label><input name="dt" type="date" value="${TODAY}"></div><div><label>Reference</label><input name="r" placeholder="UTR / cheque no."></div></div>
  <label>Contract / project (optional)</label><input name="ct" list="cl2"><datalist id="cl2">${contractNames().map(c=>`<option value="${c}">`).join('')}</datalist>
  <small class="mu">The payment becomes a new fund in Expenses, so it can be spent and traced.</small>`,d=>{
  const a=+d.a;if(!(a>0))return 'Enter an amount';
  const r=addReceipt(cid,{amount:a,mode:d.m,acc:d.acc,date:d.dt||TODAY,ref:d.r,for:d.for,contract:(d.ct||'').trim()});save();toast('Payment recorded · new fund created');opt.after&&opt.after(r)},'Record payment');
 const pv=()=>{$('#pv',f).innerHTML=allocPreview(cc.docs,+f.a.value||0,f.for.value).join('<br>')||'<span class="mu">Enter an amount</span>'};
 f.a.oninput=pv;f.for.onchange=pv;f.m.onchange=()=>{f.acc.value=f.m.value==='Cash'?'acCash':'acBank'};f.acc.value='acCash';pv();return f;
}
/* ---------- GST engine ---------- */
const STATES={'01':'Jammu & Kashmir','02':'Himachal Pradesh','03':'Punjab','04':'Chandigarh','05':'Uttarakhand','06':'Haryana','07':'Delhi','08':'Rajasthan','09':'Uttar Pradesh','10':'Bihar','11':'Sikkim','12':'Arunachal Pradesh','13':'Nagaland','14':'Manipur','15':'Mizoram','16':'Tripura','17':'Meghalaya','18':'Assam','19':'West Bengal','20':'Jharkhand','21':'Odisha','22':'Chhattisgarh','23':'Madhya Pradesh','24':'Gujarat','26':'Dadra & Nagar Haveli and Daman & Diu','27':'Maharashtra','29':'Karnataka','30':'Goa','31':'Lakshadweep','32':'Kerala','33':'Tamil Nadu','34':'Puducherry','35':'Andaman & Nicobar','36':'Telangana','37':'Andhra Pradesh','38':'Ladakh'};
const validGstin=g=>/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test(String(g||'').toUpperCase().trim());
const gstState=g=>{const c=String(g||'').slice(0,2);return STATES[c]?c:''};
const gstPan=g=>validGstin(g)?String(g).toUpperCase().slice(2,12):'';
const stateName=c=>c?`${STATES[c]||c} (${c})`:'—';
const stateOpts=sel=>Object.entries(STATES).map(([c,n])=>`<option value="${c}" ${c===sel?'selected':''}>${n} (${c})</option>`).join('');
const itemInfo=d=>S.items.find(i=>i.d.toLowerCase()===String(d||'').trim().toLowerCase());
const r2=n=>Math.round(n*100)/100;
function calcBill(b){
 if(b.mode==='gst'){
  const intra=!b.pos||b.pos===b.biz.stateCode;
  const lines=b.items.map(i=>{const gross=(+i.qty||0)*(+i.rate||0),disc=r2(gross*(+i.disc||0)/100),taxable=r2(gross-disc),rate=+i.gst||0,tax=r2(taxable*rate/100);return {gross,disc,taxable,rate,tax,amount:r2(taxable+tax),hsn:i.hsn||''}});
  const ex=+b.extra.amt||0,exRate=+b.extra.gst||0,exTax=r2(ex*exRate/100),taxable=r2(sum(lines,l=>l.taxable)+ex),taxTotal=r2(sum(lines,l=>l.tax)+exTax);
  const cgst=intra?r2(taxTotal/2):0,sgst=intra?r2(taxTotal-cgst):0,igst=intra?0:taxTotal,pre=taxable+taxTotal,total=b.round?Math.round(pre):r2(pre);
  const g={};lines.forEach(l=>{const k=(l.hsn||'—')+'|'+l.rate;(g[k]=g[k]||{hsn:l.hsn||'—',rate:l.rate,taxable:0,tax:0});g[k].taxable+=l.taxable;g[k].tax+=l.tax});
  if(ex){const k=(b.extra.hsn||'9965')+'|'+exRate;(g[k]=g[k]||{hsn:b.extra.hsn||'9965',rate:exRate,taxable:0,tax:0});g[k].taxable+=ex;g[k].tax+=exTax}
  return {gst:true,intra,lines,sub:r2(sum(lines,l=>l.taxable)),extra:ex,exTax,taxable,taxTotal,cgst,sgst,igst,roundOff:r2(total-pre),total,payable:total+(b.showPrev?(+b.prevBal||0):0),discAmt:r2(sum(lines,l=>l.disc)),hsn:Object.values(g).map(x=>({...x,taxable:r2(x.taxable),tax:r2(x.tax)}))};
 }
 const sub=sum(b.items,i=>(+i.qty||0)*(+i.rate||0)),discAmt=b.disc.type==='%'?sub*(+b.disc.val||0)/100:(+b.disc.val||0),extra=+b.extra.amt||0;
 const taxable=Math.max(0,sub-discAmt+extra),taxAmt=b.tax.on?taxable*(+b.tax.rate||0)/100:0,pre=taxable+taxAmt,total=b.round?Math.round(pre):pre;
 return {gst:false,sub,discAmt,extra,taxAmt,roundOff:total-pre,total,payable:total+(b.showPrev?(+b.prevBal||0):0)};
}
function billFromChallans(cid,ids,merge,tid,mode){
 const ch=S.challans.filter(c=>ids.includes(c.id)).sort((a,b)=>a.date.localeCompare(b.date)),bs=BS(),dg=bs.defGst;let items=[];
 const enrich=i=>{const x=itemInfo(i.d)||{};return {...i,hsn:i.hsn||x.hsn||'',gst:i.gst!=null?i.gst:(x.gst!=null?x.gst:dg),disc:i.disc||0}};
 if(merge){const m={};ch.forEach(c=>c.items.forEach(i=>{const k=i.d+'|'+i.unit+'|'+i.rate;(m[k]=m[k]||{d:i.d,qty:0,unit:i.unit,rate:+i.rate,ref:''}).qty+=+i.qty}));items=Object.values(m).map(enrich)}
 else items=ch.flatMap(c=>c.items.map(i=>enrich({d:i.d,qty:+i.qty,unit:i.unit,rate:+i.rate,ref:c.book+'/'+c.no})));
 const cu=cust(cid),cs=cu.state||gstState(cu.gstin)||bs.biz.stateCode,tpl=tplById(tid||bs.tplId);
 return {id:uid('b'),no:bs.prefix+String(bs.next).padStart(3,'0'),cid,date:TODAY,due:addDays(TODAY,cu.dueDays||bs.dueDays),challans:ids,items,mode:mode||bs.mode,pos:cs,reverse:'No',po:'',veh:'',eway:'',shipSame:true,ship:{name:cu.name,addr:cu.ship||cu.addr||''},
  disc:{type:'₹',val:0},extra:{label:'',amt:0,gst:dg},tax:clone(bs.tax),round:true,prevBal:0,showPrev:false,notes:bs.terms,declaration:bs.declaration,bank:bs.bank,footer:bs.footer,sign:bs.sign,biz:clone(bs.biz),
  cust:{name:cu.name,addr:cu.addr||'',gstin:cu.gstin||'',phone:cu.phone||'',state:cs},tplId:tpl.id,t:clone(tpl)};
}
function seedBilling(){
 const sh={unit:true,ref:true,words:true,notes:true,sign:true,bank:true,due:true,gstin:true,prev:true,footer:true,logo:false,hsn:true,disc:true,hsnSummary:true,declaration:true,supply:true,shipTo:true,taxWords:true,copy:true};
 const tp=(id,name,style,accent,font,title,align,extra={})=>({id,name,style,accent,font,title,gstTitle:'TAX INVOICE',align,logo:'',paper:'A4',show:{...sh,...(extra.show||{})},labels:{item:'Description of goods',qty:'Qty',unit:'Unit',rate:'Rate',amount:'Amount',billTo:'Bill to (buyer)',total:'Grand total',notes:'Terms & conditions'}});
 S.billing={prefix:'BL-2026-',next:15,dueDays:15,tplId:'tp1',mode:'gst',defGst:18,tax:{on:false,rate:18},
  biz:{name:'Patel Constructions & Suppliers',addr:'Plot 12, Industrial Area, Satpur, Nashik – 422007',phone:'98220 11111',email:'accounts@patelsuppliers.in',gstin:'27AABCP1234C1Z5',pan:'AABCP1234C',stateCode:'27'},
  terms:'1. Payment due within 15 days of invoice date.\n2. Goods once sold will not be taken back.\n3. Subject to Nashik jurisdiction.',footer:'This is a computer generated invoice.',sign:'Authorised signatory',
  declaration:'We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.',
  bank:'Bank: HDFC Bank, Satpur Branch, Nashik\nA/c name: Patel Constructions & Suppliers\nA/c no.: 50200012345678\nIFSC: HDFC0001234\nUPI: patelsuppliers@hdfcbank',
  templates:[tp('tp1','Classic','classic','#111827','sans','BILL','split'),tp('tp2','Modern','modern','#4f46e5','sans','INVOICE','split'),tp('tp3','Compact','compact','#0f766e','sans','BILL','center',{show:{ref:false,sign:true,supply:false,shipTo:false,taxWords:false}})]};
 S.items=[['Cement bags','bag',370,'2523',18],['Sand (brass)','brass',800,'2505',5],['Bricks (per 1000)','1000 nos',2000,'6901',5],['Steel rods','kg',98,'7214',18],['Gravel (brass)','brass',800,'2517',5],['Floor tiles','sq ft',50,'6908',18],['Paint (20 L)','bucket',3200,'3208',18]].map(([d,unit,rate,hsn,gst],i)=>({id:'i'+i,d,unit,rate,hsn,gst}));
 S.customers=[{id:'c1',name:'Shree Ganesh Builders',phone:'97000 11111',addr:'12, MG Road, Nashik – 422001',gstin:'27AAACS5678D1Z2',state:'27',ship:'',dueDays:15,opening:0,notes:''},
  {id:'c2',name:'Verma Hardware',phone:'97000 22222',addr:'Shop 4, Panchavati, Nashik – 422003',gstin:'27BBBCV1234F1Z9',state:'27',ship:'',dueDays:15,opening:0,notes:''},
  {id:'c3',name:'Khan & Sons Contractors',phone:'97000 33333',addr:'Satpur, Nashik',gstin:'',state:'27',ship:'',dueDays:7,opening:8000,since:ago(60),notes:'Pays in cash (unregistered)'},
  {id:'c4',name:'Joshi Interiors',phone:'97000 44444',addr:'College Road, Surat – 395001',gstin:'24AAECJ9876H1Z3',state:'24',ship:'',dueDays:15,opening:0,notes:'Other state – IGST'}];
 const ch=(id,cid,book,no,date,items,status,billId)=>({id,cid,book,no,date,items:items.map(([d,qty,unit,rate])=>({d,qty,unit,rate})),amount:sum(items,i=>i[1]*i[3]),status,billId:billId||'',note:'',photo:''});
 S.challans=[ch('ch0','c1','B-11','088',ago(33),[['Cement bags',100,'bag',365]],'billed','b2'),
  ch('ch1','c1','B-12','101',ago(6),[['Cement bags',50,'bag',370]],'open'),
  ch('ch2','c1','B-12','104',ago(4),[['Sand (brass)',20,'brass',800],['Bricks (per 1000)',4,'1000 nos',2000]],'open'),
  ch('ch3','c1','B-12','107',ago(2),[['Steel rods',100,'kg',98]],'open'),
  ch('ch4','c2','B-11','096',ago(27),[['Gravel (brass)',30,'brass',800]],'billed','b1'),ch('ch4b','c2','B-11','097',ago(26),[['Cement bags',100,'bag',380]],'billed','b1'),
  ch('ch5','c3','B-12','109',ago(1),[['Floor tiles',130,'sq ft',50]],'paper'),ch('ch6','c3','B-12','110',ago(3),[['Paint (20 L)',4,'bucket',3200]],'open'),
  ch('ch7','c4','B-12','111',ago(2),[['Cement bags',80,'bag',372],['Steel rods',200,'kg',97]],'open')];
 const mk=(id,no,cid,date,chs,items)=>{const b=billFromChallans(cid,chs,false);b.id=id;b.no=no;b.date=date;b.due=addDays(date,15);b.items=items.map(([d,qty,unit,rate,ref])=>{const x=itemInfo(d)||{};return {d,qty,unit,rate,ref,hsn:x.hsn||'',gst:x.gst!=null?x.gst:18,disc:0}});return b};
 S.bills=[mk('b2','BL-2026-013','c1',ago(32),['ch0'],[['Cement bags',100,'bag',365,'B-11/088']]),mk('b1','BL-2026-014','c2',ago(25),['ch4','ch4b'],[['Gravel (brass)',30,'brass',800,'B-11/096'],['Cement bags',100,'bag',380,'B-11/097']])];
 S.receipts=[{id:'r1',cid:'c2',date:ago(12),amount:40000,mode:'Bank transfer',acc:'acBank',txn:'t4',ref:'',for:'',note:''}];
 const t10=addTx({kind:'in',amount:43070,acc:'acBank',cat:'Customer payment',party:'Shree Ganesh Builders',note:'Payment from Shree Ganesh Builders',date:ago(20)});
 S.receipts.push({id:'r2',cid:'c1',date:ago(20),amount:43070,mode:'Bank transfer',acc:'acBank',txn:t10,ref:'',for:'b2',note:''});
}
S=JSON.parse(localStorage.getItem(KEY)||'null');
if(!S){S=base();seedHistory();seedMoney();seedBilling();save()}
else{if(!S.txns)seedMoney();if(!S.customers||!S.billing||!S.billing.templates)seedBilling();save()}

const ENTRY_NAME='New entry'; // the name of the big floating button and its form title – change it here
/* ---------- Quick entry v2: one Add form for everything money ---------- */
const QK='easerp_quick_prefs';
const qprefs=()=>{try{return JSON.parse(localStorage.getItem(QK)||'{}')}catch(e){return {}}};
const qsavePrefs=p=>{try{localStorage.setItem(QK,JSON.stringify({...qprefs(),...p}))}catch(e){}};
function topCats(kind){
 const base=(kind==='out'?S.cats:IN_TYPES).filter(c=>c!=='Payroll'),cnt={};
 S.txns.filter(t=>t.kind===kind&&!t.void&&t.cat).forEach(t=>cnt[t.cat]=(cnt[t.cat]||0)+1);
 return [...Object.keys(cnt).filter(c=>base.includes(c)).sort((a,b)=>cnt[b]-cnt[a]),...base].filter((c,i,a)=>a.indexOf(c)===i);
}
function recentParties(kind){
 const l=[...S.txns].filter(t=>t.kind===kind&&!t.void&&t.party).sort((a,b)=>b.date.localeCompare(a.date)).map(t=>t.party);
 return [...l,...(kind==='in'?S.customers.map(c=>c.name):[])].filter((p,i,a)=>a.indexOf(p)===i).slice(0,5);
}
function autoPicks(amount){const out=[];let r=amount;for(const f of activeFunds()){if(r<=0)break;const v=Math.min(r,leftOf(f.id));if(v>0){out.push({id:f.id,amount:v});r-=v}}return out}
function undoEntry(u){
 if(u.payable){S.payables=S.payables.filter(p=>p.id!==u.payable)}
 else if(u.entry){const e=S.entries.find(x=>x.id===u.entry);if(e){e.void=true;e.reason='Undone right after entry'}}
 else{const t=S.txns.find(x=>x.id===u.txn);if(t){t.void=true;t.reason='Undone right after entry'}const r=S.receipts.find(x=>x.txn===u.txn);if(r)r.void=true}
 save();
}
function actToast(msg,u,after){
 $$('.toast.act').forEach(x=>x.remove());
 const t=document.createElement('div');t.className='toast act';t.innerHTML=`<span>${msg}</span><button type="button">Undo</button>`;document.body.appendChild(t);
 const timer=setTimeout(()=>t.remove(),7000);
 $('button',t).onclick=()=>{clearTimeout(timer);undoEntry(u);t.remove();toast('Undone');after&&after()};
}
function quickEntry(root,opt={}){
 const pr=qprefs(),WP='Worker pay';
 const st={kind:(pr.kind==='in'?'in':'out'),amt:'',cat:'',party:'',acc:pr.acc||'acCash',date:TODAY,site:'',note:'',more:false,fund:null,later:false,contract:'',label:'',ref:'',allCats:false,err:'',worker:'',wmode:'advance',settle:false,forDoc:''};
 const lc=s=>String(s||'').trim().toLowerCase();
 const payableOf=()=>{const p=lc(st.party);return p?S.payables.find(x=>paidOf(x)<x.amount&&lc(x.party)===p):null};
 const custOf=()=>S.customers.find(c=>lc(c.name)===lc(st.party));
 const draw=()=>{
  const k=st.kind,out=k==='out',inn=k==='in',isW=out&&st.cat===WP;
  const cats=topCats(out?'out':'in'),shown=st.allCats?cats:cats.slice(0,6),rp=recentParties(out?'out':'in');
  const wl=[...S.workers].filter(w=>w.status==='active').sort((a,b)=>dueAmt(b.id)-dueAmt(a.id));
  const catBlock=`<label>${out?'What for?':'What kind of money?'}</label><div class="qchips">${out?`<button type="button" data-c="${WP}" class="${isW?'on':''}">Worker pay</button>`:''}${shown.map(c=>`<button type="button" data-c="${esc(c)}" class="${st.cat===c?'on':''}">${esc(c)}</button>`).join('')}${cats.length>6?`<button type="button" data-allc>${st.allCats?'Fewer':'More…'}</button>`:''}</div>`;
  const partyBlock=`<label>${out?'Paid to':'Received from'}</label><input id="q-party" list="q-pl" value="${esc(st.party)}" placeholder="${out?'Shop or person':'Name of person or business'}" autocomplete="off"><datalist id="q-pl">${parties().map(p=>`<option value="${esc(p)}">`).join('')}${S.customers.map(c=>`<option value="${esc(c.name)}">`).join('')}</datalist>${rp.length?`<div class="qchips sm">${rp.map(p=>`<button type="button" data-p="${esc(p)}">${esc(p)}</button>`).join('')}</div>`:''}`;
  const workerBlock=`<label>Which worker?</label><div class="qchips">${wl.map(w=>`<button type="button" data-w="${w.id}" class="${st.worker===w.id?'on':''}">${esc(w.name)}${dueAmt(w.id)>0?' · '+money(dueAmt(w.id)):''}</button>`).join('')}</div><div class="qchips"><button type="button" data-wm="advance" class="${st.wmode==='advance'?'on':''}">Give advance</button><button type="button" data-wm="wages" class="${st.wmode==='wages'?'on':''}">Pay wages</button></div>`;
  const moreBlock=st.more?`<div class="qrow" style="grid-template-columns:1fr">${isW?`<input id="q-note" placeholder="Note (optional)" value="${esc(st.note)}">`:out?`<select id="q-site" aria-label="Site"><option value="">Site (optional)</option>${S.sites.map(s=>`<option value="${s.id}" ${st.site===s.id?'selected':''}>${s.name}</option>`).join('')}</select><input id="q-note" placeholder="Note (optional)" value="${esc(st.note)}"><label style="display:flex;gap:8px;align-items:center;color:var(--tx);font-size:14px;margin:4px 0"><input type="checkbox" id="q-later" ${st.later?'checked':''} style="width:auto;min-height:0"> Pay later (bought on credit)</label>`
   :`<input id="q-contract" list="q-cl" placeholder="Contract / project (optional)" value="${esc(st.contract)}"><datalist id="q-cl">${contractNames().map(c=>`<option value="${esc(c)}">`).join('')}</datalist><input id="q-label" placeholder="Name this fund (optional)" value="${esc(st.label)}"><input id="q-ref" placeholder="Reference – cheque no. / UTR (optional)" value="${esc(st.ref)}"><input id="q-note" placeholder="Note (optional)" value="${esc(st.note)}">`}</div>`:'';
  root.innerHTML=`<div class="qe">
   <div class="qseg"><button type="button" data-k="out" class="${out?'on out':''}">Money out</button><button type="button" data-k="in" class="${inn?'on in':''}">Money in</button></div>
   <label>Amount</label><div class="qamt"><span>₹</span><input id="q-amt" type="number" inputmode="decimal" min="0" placeholder="0" value="${st.amt}"></div>
   ${catBlock+(isW?workerBlock:partyBlock)}
   <div id="q-hint"></div>
   <div class="qrow"><input id="q-date" type="date" value="${st.date}" aria-label="Date"><select id="q-acc" aria-label="Account">${S.accounts.map(x=>`<option value="${x.id}" ${x.id===st.acc?'selected':''}>${x.name}</option>`).join('')}</select></div>
   ${out&&!st.later?`<button type="button" class="qfund" id="q-fund"></button>`:''}
   <button type="button" class="link" id="q-more">${st.more?'Fewer options ▴':'More options ▾'}</button>${moreBlock}
   <div class="qfoot"><p id="q-err" style="color:var(--er);min-height:1em;margin:0 0 6px;font-size:14px">${st.err}</p>
   <button type="button" class="btn qsave ${k}" id="q-save"></button>
   <button type="button" class="link" id="q-again" style="display:block;width:100%;text-align:center;padding:6px 0 0">Save and add another</button></div></div>`;
  const on=(sel,f)=>$$(sel,root).forEach(f);
  on('[data-k]',b=>b.onclick=()=>{keep();st.kind=b.dataset.k;st.cat='';st.fund=null;st.err='';st.settle=false;draw()});
  on('[data-c]',b=>b.onclick=()=>{keep();st.cat=b.dataset.c;st.err='';draw()});
  on('[data-p]',b=>b.onclick=()=>{keep();st.party=b.dataset.p;autoCat();st.err='';draw()});
  on('[data-w]',b=>b.onclick=()=>{keep();st.worker=b.dataset.w;if(st.wmode==='wages'&&!st.amt&&dueAmt(st.worker)>0)st.amt=String(dueAmt(st.worker));st.err='';draw()});
  on('[data-wm]',b=>b.onclick=()=>{keep();st.wmode=b.dataset.wm;if(st.wmode==='wages'&&st.worker&&!st.amt&&dueAmt(st.worker)>0)st.amt=String(dueAmt(st.worker));st.err='';draw()});
  on('[data-allc]',b=>b.onclick=()=>{keep();st.allCats=!st.allCats;draw()});
  const mo=$('#q-more',root);if(mo)mo.onclick=()=>{keep();st.more=!st.more;draw()};
  const lt=$('#q-later',root);if(lt)lt.onchange=()=>{keep();st.later=lt.checked;draw()};
  $('#q-amt',root).oninput=()=>{keep();upd()};const pt=$('#q-party',root);
  if(pt){pt.oninput=()=>{keep();upd()};pt.onchange=()=>{keep();const b=st.cat;autoCat();if(st.cat!==b)draw();else upd()}}
  const qf=$('#q-fund',root);if(qf)qf.onclick=()=>{keep();pickFund()};
  $('#q-save',root).onclick=()=>doSave(false);$('#q-again',root).onclick=()=>doSave(true);
  upd();
 };
 const keep=()=>{const g=id=>$('#'+id,root);if(g('q-amt'))st.amt=g('q-amt').value;if(g('q-party'))st.party=g('q-party').value;if(g('q-date'))st.date=g('q-date').value||TODAY;if(g('q-acc'))st.acc=g('q-acc').value;
  ['site','note','contract','label','ref'].forEach(k=>{const e=g('q-'+k);if(e)st[k]=e.value})};
 const autoCat=()=>{if(st.kind==='out'&&!st.cat&&st.party){const t=[...S.txns].reverse().find(x=>x.kind==='out'&&!x.void&&lc(x.party)===lc(st.party)&&x.cat&&x.cat!=='Payroll');if(t)st.cat=t.cat}};
 const picksNow=()=>st.fund==='none'?[]:(st.fund&&st.fund.picks)||autoPicks(+st.amt||0);
 const fundText=()=>{const a=+st.amt||0,p=picksNow();if(st.fund==='none')return 'From: no fund (general money) · change';if(!a)return 'From: the oldest fund with money · change';
  if(!p.length)return 'From: no fund has money left · general funds · change';const names=p.length>2?`${p.length} funds (oldest first)`:p.map(x=>`${wName(TX(x.id))} ${money(x.amount)}`).join(' + '),tot=sum(p,x=>x.amount);
  return `From: ${names}${tot<a?` + ${money(a-tot)} general`:''} · change`};
 const upd=()=>{
  const k=st.kind,out=k==='out',a=+st.amt||0,hint=$('#q-hint',root),sv=$('#q-save',root),qf=$('#q-fund',root),isW=out&&st.cat===WP;
  if(sv)sv.textContent=(isW?(st.wmode==='advance'?'Give advance':'Pay wages'):out?(st.later?'Save as pay later':'Save money out'):'Save money in')+(a?' · '+money(a):'');
  if(qf)qf.textContent=fundText();
  let h='';
  if(isW&&st.worker){const w=worker(st.worker),b=balance(w.id);h=`<div class="qhint ok">${esc(w.name)}: to pay now ${money(dueAmt(w.id))} · balance ${b<0?'owes '+money(-b):money(b)}. ${st.wmode==='advance'?'The advance comes off the next payout.':'Paying wages clears what is due.'}</div>`}
  else if(out){const w=S.workers.find(x=>lc(x.name)===lc(st.party)),pb=payableOf();
   if(w)h+=`<div class="qhint">${esc(w.name)} is a worker. For wages or an advance, tap “Worker pay” above so their balance stays right.</div>`;
   if(pb)h+=`<label class="qhint ok" style="display:flex;gap:8px;align-items:flex-start;color:inherit;margin-top:8px"><input type="checkbox" id="q-settle" ${st.settle?'checked':''} style="width:auto;min-height:0;margin-top:3px"><span>This pays a credit purchase from ${esc(pb.party)} (${money(pb.amount-paidOf(pb))} still to pay)</span></label>`}
  else if(k==='in'){const c=custOf();if(c&&st.cat==='Customer payment'){const docs=custCalc(c.id).docs.filter(d=>d.amount-d.paid>.5);
   h=`<div class="qhint ok">${esc(c.name)} is a customer and owes ${money(custDue(c.id))}. This also reduces their dues.<br>Apply to: <select id="q-for" style="min-height:38px;font-size:14px;margin-top:4px"><option value="">Oldest first</option>${docs.map(d=>`<option value="${d.id}" ${st.forDoc===d.id?'selected':''}>${esc(d.label)} · ${money(d.amount-d.paid)} due</option>`).join('')}</select></div>`}}
  hint.innerHTML=h;
  const sl=$('#q-settle',root);if(sl)sl.onchange=()=>{keep();st.settle=sl.checked;const pb=payableOf();if(sl.checked&&pb){if(!st.amt)st.amt=String(pb.amount-paidOf(pb));st.cat=pb.cat}draw()};
  const fo=$('#q-for',root);if(fo)fo.onchange=()=>{st.forDoc=fo.value};
 };
 const pickFund=()=>{
  const a=+st.amt||0;if(!a){toast('Enter the amount first');return}
  let fp;const cur={};picksNow().forEach(x=>cur[x.id]=x.amount);
  const f=sheet('Which fund pays?',`<p class="sub" style="margin:0 0 8px">${money(a)} · tap a fund. Tap two to split.</p><div id="wp"></div>`,()=>{if(fp.err())return fp.err();st.fund=fp.picks().length?{picks:fp.picks()}:'none';upd()},'Use this');
  fp=fundPicker($('#wp',f),a,{sel:cur});
 };
 const doSave=again=>{
  keep();const k=st.kind,out=k==='out',a=+st.amt,isW=out&&st.cat===WP;
  const fail=m=>{st.err=m;draw();const e=$('#q-amt',root);if(!a&&e)e.focus()};
  if(!(a>0))return fail('Enter the amount');
  let u,msg;
  if(isW){
   const w=worker(st.worker);if(!w)return fail('Tap which worker');
   if(st.wmode==='wages'){const b=balance(w.id);if(b<=0)return fail(`${w.name} has nothing to be paid. Use Give advance.`);if(a>b+0.001)return fail(`${w.name} is owed ${money(b)}. Use Give advance for more.`)}
   const eid=uid('e');S.entries.push({id:eid,worker:w.id,date:st.date,type:st.wmode==='advance'?'advance':'payout',amount:a,mode:st.acc==='acCash'?'Cash':'Bank',note:st.note||(st.wmode==='advance'?'Advance':'Wages')});
   picksNow().forEach(p=>S.links.push({id:uid('l'),parent:p.id,child:'pr_'+eid,type:'lk1',amount:p.amount}));
   u={entry:eid};msg=`✓ ${money(a)} ${st.wmode==='advance'?'advance':'wages'} to ${esc(w.name)} · balance ${money(balance(w.id))}`;
  }else if(out){
   const pb=st.settle?payableOf():null;
   if(!pb&&!st.cat)return fail('Tap what it was for');
   if(pb){const rem=pb.amount-paidOf(pb);if(a>rem+0.001)return fail(`That is more than the ${money(rem)} still to pay`);
    const txn=addTx({kind:'out',amount:a,acc:st.acc,cat:pb.cat,party:pb.party,site:pb.site,note:'Payment – '+(pb.note||pb.cat),date:st.date,payable:pb.id},picksNow());u={txn};msg=`✓ ${money(a)} paid to ${esc(pb.party)} · ${money(rem-a)} still to pay`}
   else if(st.later){const id=uid('pb');S.payables.push({id,date:st.date,party:st.party.trim(),amount:a,cat:st.cat,site:st.site,note:st.note});u={payable:id};msg=`✓ ${money(a)} saved to pay later`}
   else{const picks=picksNow(),txn=addTx({kind:'out',amount:a,acc:st.acc,cat:st.cat,party:st.party.trim(),site:st.site,note:st.note||st.cat,date:st.date},picks);u={txn};
    const names=picks.map(x=>wName(TX(x.id))),emptied=picks.filter(x=>leftOf(x.id)<=0).length;
    msg=`✓ ${money(a)} out · ${st.cat}${names.length?' · from '+(names.length>2?names.length+' funds':names.join(' + ')):' · no fund'}${emptied?' · a fund finished':''}`}
  }else{
   if(!st.cat)return fail('Tap what kind of money it is');if(!st.party.trim())return fail('Who paid you? Type a name or tap one');
   const name=st.party.trim(),cu=st.cat==='Customer payment'?custOf():null;
   const label=st.label||(st.contract&&contractStats(st.contract).funds.length?'Instalment '+(contractStats(st.contract).funds.length+1):'');let txn;
   if(cu){const r=addReceipt(cu.id,{amount:a,mode:st.acc==='acCash'?'Cash':'Bank transfer',acc:st.acc,date:st.date,ref:st.ref,note:st.note,contract:st.contract,for:st.forDoc});txn=r.txn;const t=S.txns.find(x=>x.id===txn);if(t&&label)t.label=label;msg=`✓ ${money(a)} in from ${esc(cu.name)} · dues now ${money(custDue(cu.id))}`}
   else{txn=addTx({kind:'in',amount:a,acc:st.acc,cat:st.cat,party:name,site:st.site,note:st.note||st.cat,ref:st.ref,date:st.date,label,contract:st.contract});msg=`✓ ${money(a)} in from ${esc(name)} · new fund`}
   u={txn};
  }
  save();qsavePrefs({kind:st.kind,acc:st.acc});actToast(msg,u,opt.onSaved);
  Object.assign(st,{amt:'',cat:'',party:'',note:'',label:'',ref:'',fund:null,later:false,settle:false,forDoc:'',worker:'',more:again?st.more:false,err:''});
  opt.onSaved&&opt.onSaved();
  if(again){draw();const e=$('#q-amt',root);e&&e.focus()}else if(opt.close)opt.close();else draw();
 };
 draw();
 return {focus:()=>{const e=$('#q-amt',root);e&&e.focus()}};
}
function openQuick(){
 if($('#qov'))return;
 const o=document.createElement('div');o.className='ov';o.id='qov';
 o.innerHTML='<div class="md" style="padding-top:12px"><div class="tabs" style="margin-bottom:2px"><b style="font-size:18px">'+ENTRY_NAME+'</b><button type="button" class="link" id="qx">Close</button></div><div id="qroot"></div><p class="mu" style="text-align:center;font-size:13px;margin:6px 0 4px">Not about money? <a href="attendance.html" style="color:var(--ac)">Mark attendance</a> · <a href="ch-add.html" style="color:var(--ac)">Add challan</a> · <a href="bill-new.html" style="color:var(--ac)">Make bill</a></p></div>';
 document.body.appendChild(o);
 const close=()=>o.remove();o.onclick=e=>{if(e.target===o)close()};$('#qx',o).onclick=close;
 const q=quickEntry($('#qroot',o),{close});q.focus();
}
/* ---------- Dashboard view (desktop Home, and the Summary page on mobile) ---------- */
function dashHTML(){
 const tx=allTx().filter(t=>!t.void&&t.kind!=='transfer'),td=tx.filter(t=>t.date===TODAY),mon=TODAY.slice(0,7);
 const sm=(a,k)=>sum(a.filter(t=>t.kind===k),t=>t.amount);
 const rec=sum(S.customers,c=>custDue(c.id)),over=sum(S.customers,c=>sum(custCalc(c.id).docs.filter(d=>docState(d)==='overdue'),d=>d.amount-d.paid));
 const pay=sum(S.workers.filter(w=>w.status==='active'),w=>dueAmt(w.id)),act=activeFunds();
 const nt=tx.filter(t=>t.kind==='out'&&coveredOf(t.id)<t.amount),pb=sum(S.payables,p=>p.amount-paidOf(p)),unb=S.challans.filter(c=>c.status==='open'&&!c.void);
 const last=[...tx].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,9);
 const att=(href,l,s,v)=>`<a class="ln" href="${href}" style="text-decoration:none;color:inherit"><span>${l}<br><small class="mu">${s}</small></span><b class="r">${v}</b></a>`;
 return `<div class="dv"><div class="dstats">${S.accounts.map(a=>`<a class="stat" href="txns.html?acc=${a.id}" style="text-decoration:none;color:inherit"><small>${a.name}</small><b>${money(accBal(a))}</b></a>`).join('')}
  <a class="stat" href="customers.html" style="text-decoration:none;color:inherit"><small>To receive</small><b>${money(rec)}</b></a><a class="stat" href="search.html" style="text-decoration:none;color:inherit"><small>Workers to pay</small><b>${money(pay)}</b></a></div>
  <div class="dgrid"><div class="card"><div class="ch tabs"><h3>Latest transactions</h3><a class="link" href="txns.html">All →</a></div>${last.map(t=>`<a class="ln" href="txn.html?id=${t.id}" style="text-decoration:none;color:inherit"><span>${esc(t.note||t.cat)}<br><small class="mu">${fshort(t.date)} · ${esc(t.party||t.cat)}${t.kind==='out'&&coveredOf(t.id)>=t.amount?' · from a fund':''}</small></span><b class="r ${t.kind==='in'?'pos':'neg'}">${t.kind==='in'?'+':'−'}${money(t.amount)}</b></a>`).join('')||'<small class="mu">Nothing yet</small>'}</div>
  <div><div class="card"><h3>Today</h3><div class="ln"><span>Money in</span><b class="pos">${money(sm(td,'in'))}</b></div><div class="ln"><span>Money out</span><b class="neg">${money(sm(td,'out'))}</b></div><div class="ln"><span>This month</span><span><b class="pos">${money(sm(tx.filter(t=>t.date.startsWith(mon)),'in'))}</b> / <b class="neg">${money(sm(tx.filter(t=>t.date.startsWith(mon)),'out'))}</b></span></div></div>
  <div class="card"><h3>Needs attention</h3>${att('funds.html','Money left in funds',act.length+' fund'+(act.length===1?'':'s'),money(sum(act,f=>leftOf(f.id))))}${att('txns.html?f=untraced','Expenses not from any fund',nt.length+' entries',money(sum(nt,t=>t.amount-coveredOf(t.id))))}${att('payables.html','To pay later','credit purchases',money(pb))}${att('bill-new.html','Challans not billed yet',unb.length+' open',money(sum(unb,c=>c.amount)))}${att('customers.html','Overdue from customers','past due date',money(over))}</div></div></div></div>`;
}
