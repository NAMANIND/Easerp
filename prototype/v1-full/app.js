const TODAY='2026-11-16',KEY='easerp_proto_v1';
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const money=n=>'₹'+Math.round(n).toLocaleString('en-IN');
const fdate=d=>new Date(d+'T00:00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short'});
const sum=(a,f)=>a.reduce((s,x)=>s+f(x),0);
let _id=Date.now();const uid=p=>p+(_id++).toString(36);
const q=new URLSearchParams(location.search);

function seed(){
 const att=[];const add=(w,site,rate,dates,u)=>dates.forEach(d=>att.push({id:uid('a'),wid:w,site,date:d,units:(u&&u[d])||1,rate,paid:false}));
 const wk=['2026-11-09','2026-11-10','2026-11-11','2026-11-12','2026-11-13','2026-11-14'];
 add('w1','sA',600,wk);add('w2','sA',550,wk,{'2026-11-12':0.5});add('w3','sB',650,wk.filter(d=>d!=='2026-11-13'));
 add('w4','sA',800,['2026-11-15','2026-11-16']);add('w5','sB',750,['2026-11-16']);add('w6','sA',700,['2026-11-16']);
 return {role:'owner',
 org:{id:'o1',name:'Patel Constructions & Suppliers',city:'Nashik'},
 orgs:[
  {id:'o1',name:'Patel Constructions & Suppliers',owner:'Ramesh Patel',phone:'98220 11111',plan:'Standard',status:'Active',created:'2026-10-20',modules:['payroll','billing','money','reports'],users:4,seeded:true},
  {id:'o2',name:'Sai Traders',owner:'Mahesh Gupta',phone:'98220 22222',plan:'Trial',status:'Active',created:'2026-11-03',modules:['billing','money'],users:2},
  {id:'o3',name:'Om Hardware',owner:'Dinesh Om',phone:'98220 33333',plan:'Standard',status:'Invited',created:'2026-11-14',modules:['billing'],users:0}],
 members:[{id:'u1',name:'Ramesh Patel',phone:'98220 11111',role:'owner'},{id:'u2',name:'Anita Joshi',phone:'98220 44444',role:'accountant'},{id:'u3',name:'Kiran Rao',phone:'98220 55555',role:'supervisor'},{id:'u4',name:'Vikas Shah',phone:'98220 66666',role:'clerk'}],
 sites:[{id:'sA',name:'Site A – Highway Road'},{id:'sB',name:'Site B – Warehouse'}],
 workers:[
  {id:'w1',name:'Mohan Lal',phone:'90000 00001',kind:'own',rate:600,site:'sA',active:true},
  {id:'w2',name:'Sita Devi',phone:'90000 00002',kind:'own',rate:550,site:'sA',active:true},
  {id:'w3',name:'Raju Yadav',phone:'90000 00003',kind:'own',rate:650,site:'sB',active:true},
  {id:'w4',name:'Imran Khan',phone:'90000 00004',kind:'contract',rate:800,site:'sA',active:true},
  {id:'w5',name:'Suresh Bhai',phone:'90000 00005',kind:'contract',rate:750,site:'sB',active:true},
  {id:'w6',name:'Deepak Singh',phone:'90000 00006',kind:'contract',rate:700,site:'sA',active:true}],
 att,
 entries:[
  {id:'e1',wid:'w1',date:'2026-11-11',type:'advance',amount:500,note:'Asked for money (family)',recovered:0,txn:'t5'},
  {id:'e2',wid:'w3',date:'2026-11-12',type:'advance',amount:1000,note:'Medical',recovered:0,txn:'t6'},
  {id:'e3',wid:'w4',date:'2026-11-15',type:'advance',amount:300,note:'Walk-in request',recovered:0,txn:'t7'},
  {id:'e4',wid:'w2',date:'2026-11-13',type:'bonus',amount:200,note:'Festival bonus',paid:false}],
 payouts:[],
 customers:[
  {id:'c1',name:'Shree Ganesh Builders',phone:'97000 11111',addr:'MG Road, Nashik',gstin:''},
  {id:'c2',name:'Verma Hardware',phone:'97000 22222',addr:'Panchavati, Nashik',gstin:''},
  {id:'c3',name:'Khan & Sons Contractors',phone:'97000 33333',addr:'Satpur, Nashik',gstin:''}],
 challans:[
  {id:'ch1',cid:'c1',book:'B-12',no:'101',date:'2026-11-10',items:[{name:'Cement bags',qty:50,rate:370}],amount:18500,status:'open'},
  {id:'ch2',cid:'c1',book:'B-12',no:'104',date:'2026-11-12',items:[{name:'Sand (brass)',qty:20,rate:800},{name:'Bricks (per 1000)',qty:4,rate:2000}],amount:24000,status:'open'},
  {id:'ch3',cid:'c1',book:'B-12',no:'107',date:'2026-11-14',items:[{name:'Steel rods (kg)',qty:100,rate:98}],amount:9800,status:'open'},
  {id:'ch4',cid:'c2',book:'B-11',no:'096',date:'2026-11-03',items:[{name:'Gravel (brass)',qty:15,rate:800}],amount:12000,status:'billed',billId:'b1'},
  {id:'ch5',cid:'c3',book:'B-12',no:'109',date:'2026-11-15',items:[{name:'Floor tiles (sq ft)',qty:130,rate:50}],amount:6500,status:'paper'}],
 bills:[{id:'b1',no:'BL-2026-014',cid:'c2',date:'2026-11-05',challans:['ch4'],items:[{name:'Gravel (brass)',qty:15,rate:800,ref:'B-11/096'}],total:12000}],
 receipts:[{id:'r1',cid:'c2',date:'2026-11-08',amount:5000,mode:'Cash',acc:'acc1',txn:'t4',alloc:[{type:'bill',id:'b1',amount:5000}]}],
 accounts:[{id:'acc1',name:'Cash in hand',type:'cash',opening:85000},{id:'acc2',name:'HDFC Bank',type:'bank',opening:420000}],
 txns:[
  {id:'t1',date:'2026-11-02',dir:'in',amount:190000,acc:'acc2',cat:'Project advance',party:'Gupta Associates',site:'sA',note:'Advance for Site A work',src:'manual'},
  {id:'t2',date:'2026-11-04',dir:'out',amount:50000,acc:'acc2',cat:'Materials',party:'Om Cement Depot',site:'sA',note:'Cement purchase – 135 bags',src:'manual'},
  {id:'t8',date:'2026-11-07',dir:'out',amount:60000,acc:'acc2',cat:'Payroll',party:'',site:'sA',note:'Labour payout – week 44',src:'manual'},
  {id:'t3',date:'2026-11-07',dir:'out',amount:10000,acc:'acc1',cat:'Fuel',party:'',site:'sB',note:'Diesel for site B machines',src:'manual'},
  {id:'t4',date:'2026-11-08',dir:'in',amount:5000,acc:'acc1',cat:'Sales receipt',party:'Verma Hardware',site:'',note:'Part payment on BL-2026-014',src:'receipt',srcId:'r1'},
  {id:'t9',date:'2026-11-10',dir:'out',amount:3500,acc:'acc1',cat:'Transport',party:'Local tempo',site:'sB',note:'Material shifting',src:'manual'},
  {id:'t5',date:'2026-11-11',dir:'out',amount:500,acc:'acc1',cat:'Payroll',party:'Mohan Lal',site:'sA',note:'Advance',src:'entry',srcId:'e1'},
  {id:'t6',date:'2026-11-12',dir:'out',amount:1000,acc:'acc1',cat:'Payroll',party:'Raju Yadav',site:'sB',note:'Advance',src:'entry',srcId:'e2'},
  {id:'t7',date:'2026-11-15',dir:'out',amount:300,acc:'acc1',cat:'Payroll',party:'Imran Khan',site:'sA',note:'Advance (walk-in)',src:'entry',srcId:'e3'}],
 lts:[{id:'lt1',name:'Paid from',tracks:true},{id:'lt2',name:'Refund of',tracks:false},{id:'lt3',name:'Advance against',tracks:false}],
 links:[{id:'l1',parent:'t1',child:'t2',type:'lt1',amount:50000},{id:'l2',parent:'t1',child:'t8',type:'lt1',amount:60000},{id:'l3',parent:'t1',child:'t3',type:'lt1',amount:10000}],
 tpl:{name:'Patel Constructions & Suppliers',addr:'Plot 12, Industrial Area, Nashik',phone:'Phone: 98220 11111',gstin:'',terms:'Payment due within 15 days of bill date.',footer:'Thank you for your business'},
 seq:{bill:15}};
}
let S=JSON.parse(localStorage.getItem(KEY)||'null')||seed();
const save=()=>localStorage.setItem(KEY,JSON.stringify(S));
function resetDemo(){localStorage.removeItem(KEY);location.href='index.html'}

const W=id=>S.workers.find(x=>x.id===id),C=id=>S.customers.find(x=>x.id===id),T=id=>S.txns.find(x=>x.id===id),LT=id=>S.lts.find(x=>x.id===id);
const SITE=id=>(S.sites.find(x=>x.id===id)||{}).name||'—',ACC=id=>(S.accounts.find(x=>x.id===id)||{}).name||'—';
const unpaidAtt=w=>S.att.filter(a=>a.wid===w&&!a.paid);
const earned=w=>sum(unpaidAtt(w),a=>a.units*a.rate);
const bonusDue=w=>sum(S.entries.filter(e=>e.wid===w&&e.type==='bonus'&&!e.paid),e=>e.amount);
const advOut=w=>sum(S.entries.filter(e=>e.wid===w&&e.type==='advance'),e=>e.amount-e.recovered);
const wBal=w=>earned(w)+bonusDue(w)-advOut(w);
const accBal=a=>a.opening+sum(S.txns.filter(t=>t.acc===a.id),t=>t.dir==='in'?t.amount:-t.amount);
const spent=id=>sum(S.links.filter(l=>l.parent===id&&!l.void&&LT(l.type).tracks),l=>l.amount);
const left=id=>T(id).amount-spent(id);
const traced=t=>S.links.some(l=>l.child===t.id&&!l.void&&LT(l.type).tracks);
function docs(cid){
 const al=S.receipts.flatMap(r=>r.alloc),paid=(t,id)=>sum(al.filter(a=>a.type===t&&a.id===id),a=>a.amount),d=[];
 S.bills.filter(b=>b.cid===cid).forEach(b=>d.push({type:'bill',id:b.id,label:'Bill '+b.no,date:b.date,amount:b.total,paid:paid('bill',b.id)}));
 S.challans.filter(c=>c.cid===cid&&c.status!=='billed').forEach(c=>d.push({type:'challan',id:c.id,label:`Challan ${c.book}/${c.no}`,date:c.date,amount:c.amount,paid:paid('challan',c.id)}));
 return d.sort((a,b)=>a.date.localeCompare(b.date));
}
const due=cid=>sum(docs(cid),d=>d.amount-d.paid);
const credit=cid=>sum(S.receipts.filter(r=>r.cid===cid),r=>r.amount-sum(r.alloc,a=>a.amount));
function docPaid(type,id){return sum(S.receipts.flatMap(r=>r.alloc).filter(a=>a.type===type&&a.id===id),a=>a.amount)}

const badge=(t,c='')=>`<span class="badge ${c}">${t}</span>`;
const opts=(list,sel,f=x=>x.name)=>list.map(x=>`<option value="${x.id}" ${x.id===sel?'selected':''}>${f(x)}</option>`).join('');
const CATS=['Materials','Fuel','Payroll','Rent','Transport','Repairs','Other'];
const toast=m=>{const t=document.createElement('div');t.className='toast';t.textContent=m;document.body.appendChild(t);setTimeout(()=>t.remove(),2200)};

function modal(title,body,onOk,okText='Save'){
 const o=document.createElement('div');o.className='ov';
 o.innerHTML=`<form class="md"><h3>${title}</h3><div>${body}</div><p class="err"></p><div class="mf"><button type="button" class="btn ghost" data-x>Cancel</button><button class="btn pri">${okText}</button></div></form>`;
 document.body.appendChild(o);const f=$('form',o);
 $('[data-x]',o).onclick=()=>o.remove();autoFund(f);
 f.onsubmit=e=>{e.preventDefault();const r=onOk(Object.fromEntries(new FormData(f)),f);if(typeof r==='string'){$('.err',o).textContent=r;return}o.remove()};
 return f;
}
function fundPicker(){
 const ins=S.txns.filter(t=>t.dir==='in'&&left(t.id)>0).sort((a,b)=>a.date.localeCompare(b.date));
 return `<div class="fund"><label>Paid from which money-in? <span class="mu">(optional – empty = general funds)</span></label>`+(ins.length?ins.map(t=>`<div class="fr"><div><b>${t.party||t.cat}</b> · ${fdate(t.date)}<br><small class="mu">${t.note||''} · ${money(left(t.id))} left of ${money(t.amount)}</small></div><input type="number" min="0" max="${left(t.id)}" step="1" data-fund="${t.id}" placeholder="₹0"></div>`).join(''):'<p class="mu">No money-in with balance left.</p>')+`</div>`;
}
function autoFund(f){
 const am=$('[name=amount]',f);if(!am)return;
 am.addEventListener('input',()=>{const fs=$$('[data-fund]',f);if(fs.some(x=>x.dataset.t))return;let r=+am.value||0;fs.forEach(x=>{const v=Math.min(r,+x.max);x.value=v||'';r-=v})});
 $$('[data-fund]',f).forEach(x=>x.addEventListener('input',()=>x.dataset.t=1));
}
function readFund(f,amount){
 const picks=[];let s=0;
 for(const x of $$('[data-fund]',f)){const v=+x.value||0;if(!v)continue;if(v>+x.max)return {err:'A pick is more than what is left in that money-in'};picks.push({id:x.dataset.fund,amount:v});s+=v}
 return s>amount?{err:'Fund picks add up to more than the amount'}:{picks};
}
function moneyOut(o,picks=[]){
 const id=uid('t');S.txns.push({id,date:o.date||TODAY,dir:'out',amount:o.amount,acc:o.acc,cat:o.cat,party:o.party||'',site:o.site||'',note:o.note||'',src:o.src||'manual',srcId:o.srcId||''});
 picks.forEach(p=>S.links.push({id:uid('l'),parent:p.id,child:id,type:'lt1',amount:p.amount}));return id;
}

const NAV=[['Overview',[['dashboard','dashboard.html','Dashboard','reports']]],['Payroll',[['attendance','attendance.html','Attendance','payroll'],['workers','workers.html','Workers & payout','payroll']]],['Sales',[['customers','customers.html','Customers & bills','billing']]],['Money',[['money','money.html','Money & expenses','money'],['reports','reports.html','Reports','reports']]],['Admin',[['team','team.html','Team & roles','team'],['settings','settings.html','Settings','team']]]];
const PERM={owner:['payroll','billing','money','reports','team'],accountant:['payroll','billing','money','reports'],supervisor:['payroll'],clerk:['billing']};
const ROLE={owner:'Owner',accountant:'Accountant',supervisor:'Site supervisor',clerk:'Billing clerk'};
const HOME={owner:'dashboard.html',accountant:'dashboard.html',supervisor:'attendance.html',clerk:'customers.html'};
const can=m=>PERM[S.role].includes(m),canPay=()=>['owner','accountant'].includes(S.role);

function Shell(active,mod,title,actions=''){
 const nav=NAV.map(([g,items])=>{const it=items.filter(i=>can(i[3]));return it.length?`<div class="grp">${g}</div>`+it.map(i=>`<a href="${i[1]}" class="${i[0]===active?'on':''}">${i[2]}</a>`).join(''):''}).join('');
 document.body.innerHTML=`<div class="app"><aside class="sb"><div class="logo">Easerp</div><div class="org">${S.org.name}</div>${nav}<div class="grp">Demo</div><a href="index.html">Walkthrough</a><a href="#" id="rst">Reset sample data</a></aside><div class="mn"><div class="proto">Prototype · sample data · changes are saved only in this browser</div><header class="tb"><h1>${title}</h1><div class="ta">${actions}<select id="role" style="width:auto" title="View as">${Object.entries(ROLE).map(([k,v])=>`<option value="${k}" ${k===S.role?'selected':''}>View as: ${v}</option>`).join('')}</select></div></header><main id="page"></main></div></div>`;
 $('#rst').onclick=e=>{e.preventDefault();resetDemo()};
 $('#role').onchange=e=>{S.role=e.target.value;save();location.href=HOME[S.role]};
 if(mod&&!can(mod)){$('#page').innerHTML=`<div class="card empty"><h3>No access</h3><p>The ${ROLE[S.role]} role cannot open this section. Switch role using “View as” above.</p></div>`;return false}
 return true;
}
function billHTML(b){
 const c=C(b.cid),t=S.tpl;
 return `<div class="bill"><div class="bh"><div><h2>${t.name}</h2><p>${t.addr}<br>${t.phone}${t.gstin?'<br>GSTIN: '+t.gstin:''}</p></div><div><h3>BILL</h3><p style="text-align:right">No: <b>${b.no}</b><br>Date: ${fdate(b.date)}</p></div></div><div class="bt"><b>Bill to</b><br>${c.name}<br>${c.addr||''}</div><table><thead><tr><th>#</th><th>Item</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">Amount</th></tr></thead><tbody>${b.items.map((i,n)=>`<tr><td>${n+1}</td><td>${i.name}${i.ref?` <small>(${i.ref})</small>`:''}</td><td class="r">${i.qty}</td><td class="r">${money(i.rate)}</td><td class="r">${money(i.qty*i.rate)}</td></tr>`).join('')}</tbody><tfoot><tr><td colspan="4" class="r">Total</td><td class="r">${money(b.total)}</td></tr></tfoot></table><p class="mu">${t.terms}</p><p class="ft">${t.footer}</p></div>`;
}
