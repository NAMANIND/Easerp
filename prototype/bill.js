function inWords(n){
 n=Math.round(Math.abs(n));if(n===0)return 'Zero rupees only';
 const a=['','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen'],b=['','','Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety'];
 const two=x=>x<20?a[x]:b[Math.floor(x/10)]+(x%10?' '+a[x%10]:''),three=x=>(x>99?a[Math.floor(x/100)]+' Hundred'+(x%100?' ':''):'')+(x%100?two(x%100):'');
 let s='';const cr=Math.floor(n/1e7);n%=1e7;const lk=Math.floor(n/1e5);n%=1e5;const th=Math.floor(n/1e3);n%=1e3;
 if(cr)s+=three(cr)+' Crore ';if(lk)s+=two(lk)+' Lakh ';if(th)s+=two(th)+' Thousand ';if(n)s+=three(n);return 'Indian Rupees '+s.trim()+' only';
}
const fdl=d=>d?new Date(d+'T00:00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}):'';
const mkIn=edit=>({
 I:(k,v,o={})=>edit?`<input data-k="${k}" value="${esc(v)}" ${o.type?`type="${o.type}"`:''} ${o.num?'data-num="1" step="any" inputmode="decimal"':''} ${o.ph?`placeholder="${esc(o.ph)}"`:''} class="${o.r?'r':''}">`:esc(v),
 D:(k,v)=>edit?`<input data-k="${k}" type="date" value="${esc(v)}">`:fdl(v),
 Sel:(k,v,opts,view)=>edit?`<select data-t="${k}">${opts}</select>`:esc(view!=null?view:v)
});
const gv=(path,v)=>`<span class="gv noprint" data-gv="${path}">${gvText(v)}</span>`;
const gvText=v=>!v?'':validGstin(v)?'<b style="color:#067647">✓ valid</b>':'<b style="color:#b54708">⚠ check GSTIN</b>';

function gstTotalsHTML(b,c){
 const row=(l,v,cl='')=>`<tr class="${cl}"><td>${l}</td><td class="r">${v}</td></tr>`;
 return `<table class="gt tot">${row('Taxable value',money(c.sub))}${c.extra?row(esc(b.extra.label||'Extra charge')+` (GST ${b.extra.gst}%)`,money(c.extra)):''}
 ${c.intra?row('CGST',money(c.cgst))+row('SGST',money(c.sgst)):row('IGST',money(c.igst))}
 ${b.round&&Math.abs(c.roundOff)>0.004?row('Round off',money(c.roundOff)):''}${row(esc(b.t.labels.total),money(c.total),'g')}
 ${b.showPrev&&b.t.show.prev?row('Previous balance',money(b.prevBal))+row('Total payable',money(c.payable),'g'):''}</table>`;
}
function gstHsnHTML(b,c){
 if(!b.t.show.hsnSummary)return '';
 const hd=c.intra?'<th>CGST %</th><th>CGST</th><th>SGST %</th><th>SGST</th>':'<th>IGST %</th><th>IGST</th>';
 const rows=c.hsn.map(h=>`<tr><td>${esc(h.hsn)}</td><td class="r">${money(h.taxable)}</td>${c.intra?`<td class="r">${h.rate/2}%</td><td class="r">${money(h.tax/2)}</td><td class="r">${h.rate/2}%</td><td class="r">${money(h.tax-r2(h.tax/2))}</td>`:`<td class="r">${h.rate}%</td><td class="r">${money(h.tax)}</td>`}<td class="r">${money(h.tax)}</td></tr>`).join('');
 return `<table class="gt" style="margin-top:8px;font-size:12px"><thead><tr><th>HSN / SAC</th><th>Taxable value</th>${hd}<th>Total tax</th></tr></thead><tbody>${rows}<tr style="font-weight:700"><td>Total</td><td class="r">${money(c.taxable)}</td>${c.intra?`<td></td><td class="r">${money(c.cgst)}</td><td></td><td class="r">${money(c.sgst)}</td>`:`<td></td><td class="r">${money(c.igst)}</td>`}<td class="r">${money(c.taxTotal)}</td></tr></tbody></table>`;
}
function gstWordsHTML(b,c){
 const sh=b.t.show,tot=b.showPrev&&sh.prev?c.payable:c.total;
 return (sh.words?`<div><b>Amount in words:</b> <i>${inWords(tot)}</i></div>`:'')+(sh.taxWords?`<div class="muted" style="margin-top:3px">Tax amount in words: <i>${inWords(c.taxTotal)}</i></div>`:'');
}

function billDocGst(b,edit,copy){
 const t=b.t,c=calcBill(b),bz=b.biz,cu=b.cust,sh=t.show,L=t.labels,{I,D,Sel}=mkIn(edit);
 const logo=t.logo&&sh.logo?`<img class="logo" src="${t.logo}" alt="">`:'';
 const stOpts=sel=>Object.entries(STATES).map(([k,n])=>`<option value="${k}" ${k===sel?'selected':''}>${n} (${k})</option>`).join('');
 const supplier=`${logo}<div style="font-size:17px;font-weight:700">${I('biz.name',bz.name)}</div>${I('biz.addr',bz.addr,{ph:'Address'})}
  <div class="rowfl">Phone: ${I('biz.phone',bz.phone)}${bz.email||edit?` · Email: ${I('biz.email',bz.email)}`:''}</div>
  <div class="rowfl"><b>GSTIN:</b> ${I('biz.gstin',bz.gstin,{ph:'15-character GSTIN'})}${edit?gv('biz.gstin',bz.gstin):''}</div>
  <div class="rowfl">State: ${Sel('biz.stateCode',bz.stateCode,stOpts(bz.stateCode),stateName(bz.stateCode))} · PAN: ${I('biz.pan',bz.pan||gstPan(bz.gstin))}</div>`;
 const mrow=(l,v)=>`<tr><td class="muted" style="width:44%">${l}</td><td>${v}</td></tr>`;
 const meta=`<table class="mt">${mrow('Invoice no.',`<b>${I('no',b.no)}</b>`)}${mrow('Invoice date',D('date',b.date))}${sh.due?mrow('Due date',D('due',b.due)):''}
  ${sh.supply?mrow('Place of supply',Sel('pos',b.pos,stOpts(b.pos),stateName(b.pos)))+mrow('Reverse charge',Sel('reverse',b.reverse,['No','Yes'].map(x=>`<option ${x===b.reverse?'selected':''}>${x}</option>`).join(''),b.reverse))+mrow('PO / ref no.',I('po',b.po,{ph:'optional'}))+mrow('Vehicle no.',I('veh',b.veh,{ph:'optional'}))+mrow('E-way bill no.',I('eway',b.eway,{ph:'optional'})):mrow('Place of supply',Sel('pos',b.pos,stOpts(b.pos),stateName(b.pos)))}</table>`;
 const buyer=`<b>${esc(L.billTo)}</b>
  <div style="font-weight:600">${I('cust.name',cu.name)}</div>${I('cust.addr',cu.addr,{ph:'Customer address'})}
  <div class="rowfl"><b>GSTIN:</b> ${I('cust.gstin',cu.gstin,{ph:cu.gstin||edit?'Customer GSTIN (blank if unregistered)':''})}${edit?gv('cust.gstin',cu.gstin):(cu.gstin?'':'Unregistered')}</div>
  <div class="rowfl">State: ${Sel('cust.state',cu.state,stOpts(cu.state),stateName(cu.state))}${cu.phone?` · Ph: ${esc(cu.phone)}`:''}</div>`;
 const shipTo=sh.shipTo?`<td style="width:50%"><b>Ship to</b>${edit?` <label class="noprint" style="display:inline-flex;gap:4px;align-items:center;margin:0;font-size:12px;font-weight:400;color:inherit"><input type="checkbox" data-t="shipSame" ${b.shipSame?'checked':''} style="width:auto"> same as buyer</label>`:''}
  ${b.shipSame?`<div class="muted">${edit?'Same as buyer':'Same as buyer'}</div>`:`<div style="font-weight:600">${I('ship.name',b.ship.name)}</div>${I('ship.addr',b.ship.addr,{ph:'Delivery address'})}`}</td>`:'';
 const rows=b.items.map((i,n)=>{const l=c.lines[n]||{taxable:0,tax:0,amount:0};return `<tr><td>${n+1}</td><td style="min-width:150px">${I(`items.${n}.d`,i.d,{ph:'Item description'}).replace('<input ','<input list="itl" ')}${sh.ref&&i.ref?`<div class="muted" style="font-size:11px">Challan ${esc(i.ref)}</div>`:''}</td>${sh.hsn?`<td style="width:78px">${I(`items.${n}.hsn`,i.hsn,{ph:'HSN'})}</td>`:''}<td class="r" style="width:64px">${I(`items.${n}.qty`,i.qty,{num:1,r:1,type:'number'})}</td>${sh.unit?`<td style="width:70px">${I(`items.${n}.unit`,i.unit)}</td>`:''}<td class="r" style="width:84px">${I(`items.${n}.rate`,i.rate,{num:1,r:1,type:'number'})}</td>${sh.disc?`<td class="r" style="width:54px">${I(`items.${n}.disc`,i.disc,{num:1,r:1,type:'number'})}</td>`:''}<td class="r" style="width:96px" data-lt="${n}">${money(l.taxable)}</td><td class="r" style="width:56px">${I(`items.${n}.gst`,i.gst,{num:1,r:1,type:'number'})}</td><td class="r" style="width:84px" data-ltx="${n}">${money(l.tax)}</td><td class="r" style="width:100px" data-la="${n}"><b>${money(l.amount)}</b></td>${edit?`<td class="noprint" style="width:26px;border:0"><button type="button" class="del" data-del="${n}" aria-label="Remove">✕</button></td>`:''}</tr>`}).join('');
 const extra=edit?`<div class="noprint" style="display:flex;gap:8px;align-items:center;margin-top:6px;flex-wrap:wrap"><span class="muted">Extra charge</span><span style="flex:2;min-width:140px">${I('extra.label',b.extra.label,{ph:'e.g. Transport / loading'})}</span><span style="width:100px">${I('extra.amt',b.extra.amt,{num:1,r:1,type:'number'})}</span><span class="muted">GST %</span><span style="width:60px">${I('extra.gst',b.extra.gst,{num:1,r:1,type:'number'})}</span></div>`:'';
 const tt=edit?`<div class="noprint" data-tt style="margin:8px 0;padding:6px 10px;background:#eef2ff;border-radius:6px;color:#3730a3;font-size:12px">${c.intra?`<b>Intra-state sale</b> (${esc(STATES[bz.stateCode]||'')} → ${esc(STATES[b.pos]||'')}): tax is split into <b>CGST + SGST</b> automatically.`:`<b>Inter-state sale</b> (${esc(STATES[bz.stateCode]||'')} → ${esc(STATES[b.pos]||'')}): <b>IGST</b> applies automatically.`}</div>`:'';
 const roundCtl=edit?`<label class="noprint" style="display:flex;gap:6px;align-items:center;margin:4px 0;color:inherit;font-size:12px"><input type="checkbox" data-t="round" ${b.round?'checked':''} style="width:auto"> Round off to nearest rupee</label><label class="noprint" style="display:flex;gap:6px;align-items:center;margin:4px 0;color:inherit;font-size:12px"><input type="checkbox" data-t="showPrev" ${b.showPrev?'checked':''} style="width:auto"> Show previous balance ${b.showPrev?I('prevBal',b.prevBal,{num:1,r:1,type:'number'}):''}</label>`:'';
 return `<div class="bill gst ${t.style} f-${t.font} ${t.paper==='A5'?'a5':''} ${edit?'edit':''}" style="--acc:${t.accent}">
 ${sh.copy&&copy?`<div class="gcp">${esc(copy)}</div>`:''}<div class="gtitle">${esc(t.gstTitle||'TAX INVOICE')}</div>
 <table class="bx"><tr><td style="width:56%">${supplier}</td><td>${meta}</td></tr></table>
 <table class="bx" style="margin-top:-1px"><tr><td style="width:${sh.shipTo?'50%':'100%'}">${buyer}</td>${shipTo}</tr></table>
 ${tt}
 <div class="sheetw" style="overflow-x:auto"><table class="gt" style="margin-top:6px"><thead><tr><th>#</th><th>${esc(L.item)}</th>${sh.hsn?'<th>HSN / SAC</th>':''}<th class="r">${esc(L.qty)}</th>${sh.unit?`<th>${esc(L.unit)}</th>`:''}<th class="r">${esc(L.rate)}</th>${sh.disc?'<th class="r">Disc %</th>':''}<th class="r">Taxable</th><th class="r">GST %</th><th class="r">Tax</th><th class="r">${esc(L.amount)}</th>${edit?'<th class="noprint" style="border:0"></th>':''}</tr></thead><tbody>${rows||'<tr><td colspan="12" class="muted">No items</td></tr>'}</tbody></table></div>
 ${edit?`<button type="button" class="btn sm addrow noprint" data-add style="width:auto;min-height:0;padding:4px 12px;font-size:12px">+ Add line</button><datalist id="itl">${S.items.map(i=>`<option value="${esc(i.d)}">`).join('')}</datalist>`:''}${extra}
 <table class="bx" style="margin-top:8px"><tr><td style="width:56%;vertical-align:top"><div id="gwords">${gstWordsHTML(b,c)}</div>${roundCtl}
  ${sh.bank&&(b.bank||edit)?`<div style="margin-top:8px"><b>Bank details</b>${edit?`<textarea data-k="bank" rows="4">${esc(b.bank)}</textarea>`:`<div class="muted" style="white-space:pre-line">${esc(b.bank)}</div>`}</div>`:''}</td>
  <td style="padding:0"><div id="gtot">${gstTotalsHTML(b,c)}</div></td></tr></table>
 <div id="ghsn">${gstHsnHTML(b,c)}</div>
 <table class="bx" style="margin-top:8px"><tr><td style="width:56%;vertical-align:top">${sh.notes?`<b>${esc(L.notes)}</b>${edit?`<textarea data-k="notes" rows="4">${esc(b.notes)}</textarea>`:`<div class="muted" style="white-space:pre-line">${esc(b.notes)}</div>`}`:''}
  ${sh.declaration?`<div style="margin-top:6px"><b>Declaration</b>${edit?`<textarea data-k="declaration" rows="3">${esc(b.declaration)}</textarea>`:`<div class="muted">${esc(b.declaration)}</div>`}</div>`:''}</td>
  <td style="vertical-align:bottom;text-align:center">${sh.sign?`<div style="font-weight:600">For ${esc(bz.name)}</div><div style="height:44px"></div><div style="border-top:1px solid #111;padding-top:3px">${I('sign',b.sign)}</div>`:''}</td></tr></table>
 ${sh.footer?`<div class="ft">${I('footer',b.footer)}</div>`:''}</div>`;
}

function billDocSimple(b,edit){
 const t=b.t,c=calcBill(b),bz=b.biz,cu=b.cust,L=t.labels,sh=t.show,{I,D}=mkIn(edit);
 const logo=t.logo&&sh.logo?`<img class="logo" src="${t.logo}" alt="">`:'';
 const biz=`<div>${logo}<h2>${I('biz.name',bz.name)}</h2><div class="muted">${I('biz.addr',bz.addr,{ph:'Address'})}${edit?'':'<br>'}${I('biz.phone',bz.phone,{ph:'Phone'})}${sh.gstin&&(bz.gstin||edit)?(edit?'':'<br>')+(edit?`<input data-k="biz.gstin" value="${esc(bz.gstin)}" placeholder="GSTIN (optional)">`:'GSTIN '+esc(bz.gstin)):''}</div></div>`;
 const meta=`<div><div class="ttl">${esc(t.title)}</div><table style="margin-top:4px"><tr><td class="muted" style="border:0;padding:1px 4px">No.</td><td style="border:0;padding:1px 4px"><b>${I('no',b.no)}</b></td></tr><tr><td class="muted" style="border:0;padding:1px 4px">Date</td><td style="border:0;padding:1px 4px">${D('date',b.date)}</td></tr>${sh.due?`<tr><td class="muted" style="border:0;padding:1px 4px">Due</td><td style="border:0;padding:1px 4px">${D('due',b.due)}</td></tr>`:''}</table></div>`;
 const head=t.align==='center'?`<div class="bh center">${biz}<div style="margin-top:6px">${meta}</div></div>`:`<div class="bh">${biz}${meta}</div>`;
 const to=`<div style="margin-bottom:10px"><b>${esc(L.billTo)}</b><br>${I('cust.name',cu.name)}${edit?'':'<br>'}${I('cust.addr',cu.addr,{ph:'Customer address'})}${sh.gstin&&(cu.gstin||edit)?(edit?`<input data-k="cust.gstin" value="${esc(cu.gstin)}" placeholder="Customer GSTIN (optional)">`:'<br>GSTIN '+esc(cu.gstin)):''}</div>`;
 const rows=b.items.map((i,n)=>`<tr><td>${n+1}</td><td>${I(`items.${n}.d`,i.d,{ph:'Item description'}).replace('<input ','<input list="itl" ')}${sh.ref&&i.ref?`<div class="muted" style="font-size:11px">Challan ${esc(i.ref)}</div>`:''}</td><td class="r" style="width:70px">${I(`items.${n}.qty`,i.qty,{num:1,r:1,type:'number'})}</td>${sh.unit?`<td style="width:70px">${I(`items.${n}.unit`,i.unit)}</td>`:''}<td class="r" style="width:90px">${I(`items.${n}.rate`,i.rate,{num:1,r:1,type:'number'})}</td><td class="r" style="width:100px" data-line="${n}">${money((+i.qty||0)*(+i.rate||0))}</td>${edit?`<td class="noprint" style="width:26px"><button type="button" class="del" data-del="${n}" aria-label="Remove">✕</button></td>`:''}</tr>`).join('');
 const tr=(l,v,o='')=>`<tr><td>${l}</td><td class="r" ${o}>${v}</td></tr>`;
 const tot=`<table class="tot"><tr><td>Subtotal</td><td class="r" data-out="sub">${money(c.sub)}</td></tr>
  ${edit?`<tr><td>Discount <select data-t="disc.type" style="width:auto"><option ${b.disc.type==='₹'?'selected':''}>₹</option><option ${b.disc.type==='%'?'selected':''}>%</option></select></td><td class="r">${I('disc.val',b.disc.val,{num:1,r:1,type:'number'})}</td></tr>`:(c.discAmt?tr('Discount','− '+money(c.discAmt)):'')}
  ${edit?`<tr><td>${I('extra.label',b.extra.label,{ph:'Extra charge'})}</td><td class="r">${I('extra.amt',b.extra.amt,{num:1,r:1,type:'number'})}</td></tr>`:(c.extra?tr(esc(b.extra.label||'Extra charge'),money(c.extra)):'')}
  ${edit?`<tr><td><label style="display:flex;gap:6px;align-items:center;margin:0;color:inherit;font-size:inherit"><input type="checkbox" data-t="tax.on" ${b.tax.on?'checked':''} style="width:auto"> Tax %</label></td><td class="r">${b.tax.on?I('tax.rate',b.tax.rate,{num:1,r:1,type:'number'}):'<span class="muted">off</span>'}</td></tr>`:(b.tax.on?tr(`Tax (${b.tax.rate}%)`,money(c.taxAmt)):'')}
  ${edit?`<tr><td><label style="display:flex;gap:6px;align-items:center;margin:0;color:inherit;font-size:inherit"><input type="checkbox" data-t="round" ${b.round?'checked':''} style="width:auto"> Round off</label></td><td class="r" data-out="round">${money(c.roundOff)}</td></tr>`:(b.round&&Math.abs(c.roundOff)>0.004?tr('Round off',money(c.roundOff)):'')}
  <tr class="g"><td>${esc(L.total)}</td><td class="r" data-out="total">${money(c.total)}</td></tr>
  ${sh.prev?(edit?`<tr><td><label style="display:flex;gap:6px;align-items:center;margin:0;color:inherit;font-size:inherit"><input type="checkbox" data-t="showPrev" ${b.showPrev?'checked':''} style="width:auto"> Previous balance</label></td><td class="r">${b.showPrev?I('prevBal',b.prevBal,{num:1,r:1,type:'number'}):'<span class="muted">hidden</span>'}</td></tr>`:(b.showPrev?tr('Previous balance',money(b.prevBal)):'')):''}
  ${sh.prev&&b.showPrev?`<tr class="g"><td>Total payable</td><td class="r" data-out="payable">${money(c.payable)}</td></tr>`:''}</table>`;
 return `<div class="bill ${t.style} f-${t.font} ${t.paper==='A5'?'a5':''} ${edit?'edit':''}" style="--acc:${t.accent}">${head}${to}
 <table><thead><tr><th>#</th><th>${esc(L.item)}</th><th class="r">${esc(L.qty)}</th>${sh.unit?`<th>${esc(L.unit)}</th>`:''}<th class="r">${esc(L.rate)}</th><th class="r">${esc(L.amount)}</th>${edit?'<th class="noprint"></th>':''}</tr></thead><tbody>${rows||'<tr><td colspan="7" class="muted">No items</td></tr>'}</tbody></table>
 ${edit?`<button type="button" class="btn sm addrow noprint" data-add style="width:auto;min-height:0;padding:4px 12px;font-size:12px">+ Add line</button><datalist id="itl">${S.items.map(i=>`<option value="${esc(i.d)}">`).join('')}</datalist>`:''}
 ${tot}${sh.words?`<div class="words" data-out="words">${inWords(b.showPrev&&sh.prev?c.payable:c.total)}</div>`:''}
 ${sh.bank&&(b.bank||edit)?`<div style="margin-top:8px"><b>Bank details</b>${edit?`<textarea data-k="bank" rows="3">${esc(b.bank)}</textarea>`:`<div class="muted" style="white-space:pre-line">${esc(b.bank)}</div>`}</div>`:''}
 ${sh.notes?`<div style="margin-top:10px"><b>${esc(L.notes)}</b>${edit?`<textarea data-k="notes" rows="2">${esc(b.notes)}</textarea>`:`<div class="muted" style="white-space:pre-line">${esc(b.notes)}</div>`}</div>`:''}
 ${sh.sign?`<div style="text-align:right;margin-top:26px"><div style="display:inline-block;min-width:170px;border-top:1px solid #111;padding-top:3px;text-align:center">${I('sign',b.sign)}</div></div>`:''}
 ${sh.footer?`<div class="ft">${I('footer',b.footer)}</div>`:''}</div>`;
}
function billDoc(b,edit,copy){return b.mode==='gst'?billDocGst(b,edit,copy):billDocSimple(b,edit)}
function billDocs(b,copy){
 if(b.mode!=='gst')return billDocSimple(b,false);
 const names={orig:['Original for Recipient'],dup:['Duplicate for Transporter'],tri:['Triplicate for Supplier'],all:['Original for Recipient','Duplicate for Transporter','Triplicate for Supplier']}[copy||'orig'];
 return names.map(n=>billDocGst(b,false,n)).join('<div class="pgbrk"></div>');
}
function refreshBill(root,b){
 const c=calcBill(b);
 if(c.gst){
  $$('[data-lt]',root).forEach(e=>{const l=c.lines[+e.dataset.lt];if(l)e.textContent=money(l.taxable)});
  $$('[data-ltx]',root).forEach(e=>{const l=c.lines[+e.dataset.ltx];if(l)e.textContent=money(l.tax)});
  $$('[data-la]',root).forEach(e=>{const l=c.lines[+e.dataset.la];if(l)e.innerHTML='<b>'+money(l.amount)+'</b>'});
  const set=(id,h)=>{const e=$('#'+id,root);if(e)e.innerHTML=h};set('gtot',gstTotalsHTML(b,c));set('ghsn',gstHsnHTML(b,c));set('gwords',gstWordsHTML(b,c));
  $$('[data-gv]',root).forEach(e=>{const v=e.dataset.gv.split('.').reduce((o,k)=>o[k],b);e.innerHTML=gvText(v)});
 }else{
  const m={sub:money(c.sub),round:money(c.roundOff),total:money(c.total),payable:money(c.payable),words:inWords(b.showPrev?c.payable:c.total)};
  $$('[data-out]',root).forEach(e=>{const v=m[e.dataset.out];if(v!==undefined)e.textContent=v});
  $$('[data-line]',root).forEach(e=>{const i=b.items[+e.dataset.line];if(i)e.textContent=money((+i.qty||0)*(+i.rate||0))});
 }
}
function bindBill(root,b,{onStruct}){
 const setP=(p,v)=>{const a=p.split('.');let o=b;for(let i=0;i<a.length-1;i++)o=o[a[i]];o[a[a.length-1]]=v};
 root.oninput=e=>{const el=e.target;if(!el.dataset.k)return;setP(el.dataset.k,el.dataset.num?(+el.value||0):el.value);refreshBill(root,b)};
 root.onchange=e=>{const el=e.target;
  if(el.dataset.t){setP(el.dataset.t,el.type==='checkbox'?el.checked:el.value);
   if(el.dataset.t==='cust.state')b.pos=el.value;if(el.dataset.t==='biz.stateCode'&&b.pos===undefined)b.pos=el.value;
   onStruct();return}
  const k=el.dataset.k||'';
  if(k==='cust.gstin'||k==='biz.gstin'){el.value=el.value.toUpperCase().trim();setP(k,el.value);
   if(validGstin(el.value)){const st=gstState(el.value);if(k==='cust.gstin'){b.cust.state=st;b.pos=st}else{b.biz.stateCode=st;b.biz.pan=gstPan(el.value)}}onStruct();return}
  if(/^items\.\d+\.d$/.test(k)){const i=+k.split('.')[1],it=itemInfo(el.value),row=b.items[i];
   if(it){if(!row.unit)row.unit=it.unit;if(!(+row.rate))row.rate=it.rate;if(!row.hsn)row.hsn=it.hsn||'';if(it.gst!=null&&(row.gst==null||row.gst===''||row.gstAuto!==false))row.gst=it.gst;onStruct()}}};
 root.onclick=e=>{const a=e.target.closest('[data-add]'),d=e.target.closest('[data-del]');
  if(a){b.items.push({d:'',qty:1,unit:'',rate:0,hsn:'',gst:BS().defGst,disc:0,ref:''});onStruct()}
  if(d){b.items.splice(+d.dataset.del,1);onStruct()}};
 refreshBill(root,b);
}
