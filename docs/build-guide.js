const fs=require('fs'),path=require('path');
const puppeteer=require('/private/tmp/claude-501/-Users-naman--claude-spares-spare-cYsDwG/3ffa8ece-d5ec-4e03-8847-18722958558e/scratchpad/tools/node_modules/puppeteer-core');
const D=__dirname,IMG=n=>`file://${D}/pdf-shots/${n}.jpg`;

/* ---------- helpers ---------- */
const S=(items,cols)=>`<div class="strip c${cols||(items.length<=3?3:4)}">${items.map(([n,t,d],i)=>`<figure><div class="fr"><img src="${IMG(n)}" alt="${t}"></div><figcaption><b><i>${i+1}</i>${t}</b>${d}</figcaption></figure>`).join('')}</div>`;
const W=(n,t,d)=>`<figure class="wd"><div class="fr"><img src="${IMG(n)}" alt="${t}"></div><figcaption><b>${t}</b>${d}</figcaption></figure>`;
const G=a=>`<div class="good"><h4>Good to know</h4><ul>${a.map(x=>`<li>${x}</li>`).join('')}</ul></div>`;
const flows=[];
const F=(code,title,when,body)=>{const id='f-'+code.toLowerCase();flows.push({id,code,title,part:code[0]});return `<section class="flow" id="${id}"><div class="code">${code}</div><h2>${title}</h2><p class="when">${when}</p>${body}</section>`};
const P=(txt)=>`<p>${txt}</p>`;
const T=(head,rows)=>`<div class="tw"><table><thead><tr>${head.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const EX=(title,sub,rows)=>`<div class="ex"><h4>${title}</h4><div class="sub">${sub}</div>${rows.map(([a,b,k])=>`<div class="row ${k||''}"><span>${a}</span><span>${b}</span></div>`).join('')}</div>`;

let body='';

/* =================== PART A: Payroll =================== */
body+=`<section class="part" id="part-a"><div class="eyebrow">Part A</div><h1>Payroll</h1><p class="lead">Attendance, workers, advances, bonuses and payouts. Everything you need to know who worked, what they earned and what you owe them.</p>
<div class="two"><div class="card"><h4>The idea in one line</h4><p>Every worker has one running balance. Days worked and bonuses add to it. Advances and payments take from it. Whatever is left is what you owe.</p></div><div class="card"><h4>The two big buttons</h4><p><b>Mark attendance</b> for the daily job at each site. <b>Search worker</b> for anything about one person: dues, days, advances, paying.</p></div></div></section>`;

body+=F('A1','Home and the Payroll screen','Every time you open the app.',
 S([['home','Home','Three big buttons: Payroll, Billing and Expenses. Everything starts here.'],['payroll','Payroll','Two big choices. The yellow note shows how many sites are marked today. The other note shows how many workers are waiting to be paid and the total.']])+
 G(['<b>Payments due</b> and <b>Payroll summary</b> are one tap away under the two big buttons.','<b>Payroll settings</b> holds the pay-week day and the overtime rule.','The same screens work on a phone, tablet or computer.']));

body+=F('A2','Marking attendance','Every working day, once per site. Usually done by the site supervisor in under a minute.',
 S([['attendance','1. Choose the site','Each site shows whether today is done. Use the arrows to move to another day. The three counters show the day so far across all sites.'],
 ['mark-0','2. The worker list','Everyone assigned to the site is listed. Each person shows "Not marked" until you mark them.'],
 ['mark-1-selectall','3. Select people','Tap names to select them. "Select all" selects everyone, "Select not marked" selects only those still waiting.'],
 ['mark-2-marked','4. Press a button','With names selected, press Present, Half day or Absent. They are marked at once. Save is always available and shows how many are marked.'],
 ['mark-3-more','5. The three dots','Per person: overtime hours, a short note, and a shortcut to give an advance right now.'],
 ['mark-4-advance','6. Advance while marking','A worker asks for money? Record it here. Choose cash, UPI or bank, and which fund it comes from.'],
 ['mark-5-notlisted','7. Worker not listed','Someone came who is not on this site? Add them for today only, or add them to the site for good, with their rate.'],
 ['mark-6-done','8. Saved','You see the totals, the wages for the day, and any other sites still waiting. One button marks another site.']])+
 G(['<b>Fast:</b> select all, mark present, then fix the few exceptions.','<b>Honest:</b> you can save part of the list. People you did not mark are "not marked", not "absent".','<b>Same as yesterday</b> copies yesterday\'s marks for the site. <b>Site closed today</b> marks everyone absent with the note "Site closed".','If the same person is marked at two sites on the same day, a warning shows. A half day at each is fine.','Editing a past day is allowed. The screen reminds you that it changes balances.','Rates are not shown here. They are set once per worker and site.']));

body+=F('A3','Managing a site\'s workers and the attendance sheet','When a worker joins a site, a rate changes, or you want the whole month at a glance.',
 S([['site-workers','Workers at a site','Each person has their own rate and pay cycle for this site. Change the rate from a chosen date, change the pay cycle, or remove them. Add an existing worker or a new person with a rate.'],
 ['muster','Monthly attendance sheet','One row per worker, one column per day. P present, H half day, A absent. Tap any cell to open that day and fix it.']])+
 G(['A worker can be at several sites with <b>different rates</b> and even different pay cycles.','When you change a rate, you choose the date it starts. <b>Earlier days keep their old rate</b>, so past pay never changes by accident.','Each day stores the rate used that day.']));

body+=F('A4','Finding a worker and reading their page','Any time you need to know where a worker stands.',
 S([['search','Search worker','Search by name or phone. Filters: To pay, Owes advance, Weekly, Daily, Monthly, each site, and Left. The top card shows what is to be paid now.'],
 ['worker-1-overview','The worker\'s page','"To pay now" is the amount due. Below: advance since the last payout, upcoming days not yet due, and the total balance. Buttons: Pay out, Mark attendance, Give advance, Add bonus, Correction.'],
 ['worker-2-more','Sites and recent activity','Where the worker works, with rate and pay cycle. Then the latest entries with the balance after each one.']])+
 G(['"To pay now" counts only days whose pay period has ended. Weekly workers become due on the pay-week day, monthly workers at month end, daily workers each day.','"Upcoming, not due" shows days worked this week that are not due yet.','Add a brand-new worker from the bottom of the search screen.']));

body+=F('A5','Marking or fixing a day from the worker\'s page','A day was missed, or a mark was wrong, and you want to fix it for one person.',
 S([['worker-3-calendar','Attendance tab','A month calendar for the worker. Green full day, yellow half day, red absent, a plus sign for overtime. Move between months with the arrows.'],
 ['worker-4-daysheet','Tap a day','Choose the site, Present, Half day or Absent, overtime hours and a note. If the day is before the last payout, a warning says it will change the balance.']])+
 G(['This is the same data as the site screen. Fix it in either place.','You can mark days for a site the worker is assigned to. The rate for that date is used.','Remove a mark if it was added by mistake.']));

body+=F('A6','Statement and details','To explain a balance to a worker, or to update their information.',
 S([['worker-5-statement','Statement tab','Every day earned, bonus, advance and payment, with the running balance after each. Filter by this month, last month or all. Voided entries stay visible but crossed out.'],
 ['worker-6-details','Details tab','Phone, address, joining date, usual pay mode and notes. Under it: each site with its rate and pay cycle. Mark the worker as Left, or bring them back.']])+
 G(['<b>Print</b> or <b>share on WhatsApp</b> the statement to settle any argument about numbers.','Marking someone as Left warns you if money is still due or owed.','A payout entry has a link to its pay slip. Any entry can be voided with a reason.']));

body+=F('A7','Advances, bonuses and corrections','When money moves outside the normal weekly pay.',
 S([['worker-7-advance','Give advance','Amount, a note ("asked for money today"), how it was paid, and which fund it comes from. It is taken off the next payout automatically.'],
 ['worker-8-bonus','Add bonus','Choose Festival, Performance, Attendance or Other. Pay it with the next payout, or pay it now.'],
 ['worker-9-correction','Correction','If a worker returns advance cash, or you need to add or reduce the balance. A reason is required.']])+
 G(['An advance needs no extra step to recover. It simply lowers the balance.','If a worker has taken more than they earned, the balance is negative. The page says "Worker owes" and the next days worked will cover it.','Nothing is deleted. A wrong entry is voided with a reason.']));

body+=F('A8','Paying a worker and the pay slip','When wages are due, usually on the pay day.',
 S([['due','Payments due','Everyone who should be paid now, biggest first. Filter by daily, weekly or monthly. Pay now opens the payout screen.'],
 ['pay-1','The payout screen','It shows how the amount is worked out. Choose to pay what is due now, the full balance (including upcoming days), or any amount.'],
 ['pay-2-fund','Which fund pays','Pick the fund the money comes from. Tap two funds to split. This links the wages to the money you received.'],
 ['pay-3-slip','Pay slip','After paying you see a slip: each line since the last payout, the balance before, the amount paid and the balance after. Print it or send it.']])+
 G(['<b>Part payments:</b> pay any amount. The rest stays on the worker\'s balance.','You cannot pay more than the balance. Use "Give advance" for that.','Every payout and advance also appears in Expenses as money going out ("From Payroll").']));

body+=F('A9','Payroll summary and settings','At the end of the week or month, and once when setting up.',
 S([['summary','Payroll summary','Pick this week, last week, this month or last month. See total earned, advances and paid, the cost per site, and a table per worker.'],
 ['payroll-settings','Payroll settings','The day your pay week ends, working hours in a day, the overtime multiplier, and the usual payment mode.']])+
 G(['Overtime is paid at the day rate divided by the working hours, times the multiplier, for every overtime hour.','Print the summary to hand to an accountant.']));

/* =================== PART B: Expenses =================== */
body+=`<section class="part" id="part-b"><div class="eyebrow">Part B</div><h1>Expenses and funds</h1><p class="lead">Where every rupee came from and where it went. Money received becomes a fund. Money spent is taken from funds.</p>
<div class="two"><div class="card"><h4>Accounts: where money sits</h4><p><b>Cash in hand</b> and <b>Bank</b> show how much money you physically have.</p></div><div class="card"><h4>Funds: whose money it is</h4><p>Each payment you receive is its own <b>fund</b>. Three payments from the same person are three funds. You spend from funds, so you can always trace the money.</p></div></div>
${EX('Example: one fund followed to the end','Gupta Associates paid ₹1,90,000 on 27 October (Instalment 1)',[['Cement, 135 bags','− ₹50,000'],['Diesel for machines','− ₹10,000'],['Two wage payouts','− ₹28,664'],['Still left in this fund','₹1,01,336','tot']])}</section>`;

body+=F('B1','The Expenses home','Whenever you deal with money.',
 S([['exp-home','Expenses home','Cash and bank balances at the top. Two big buttons: Add expense and Money received. Then your funds with how much is left in each, this month\'s money in and out, and things needing attention.']])+
 G(['<b>Needs attention</b> lists expenses not taken from any fund, and credit purchases waiting to be paid.','Below: All transactions, Reports, Move cash and bank, and Settings.','Wages paid in Payroll appear here automatically as money out.']));

body+=F('B2','Adding an expense','Every time money goes out for something other than wages.',
 S([['exp-1-amount','1. Amount and what for','Type the amount, then tap a category. Add your own category if needed.'],
 ['exp-2-fund','2. Which fund','Choose paid now or pay later. Choose the account (cash or bank). Then tap the fund the money comes from. The oldest is chosen for you.'],
 ['exp-3-split','3. Split between funds','If one fund is not enough, tap a second one. The screen says when the amount is fully covered. You can edit the amount from each fund.'],
 ['exp-4-details','4. Details','Who you paid, the site, the date, a note and a photo of the bill.'],
 ['exp-5-done','5. Saved','Shows which funds the money came from and how much is still left. If a fund runs out, it says so.'],
 ['exp-6-paylater','Pay later','For purchases on credit. No fund is used yet. It goes into the "to pay" list until you pay it.']])+
 G(['Choosing "Not from a fund" is allowed. The expense is saved as general funds and can be linked to a fund later.','A fund that reaches zero moves to <b>Finished funds</b>. You can still open it.','Today and Yesterday buttons save typing the date.']));

body+=F('B3','Receiving money','Every time money comes in: advance, payment, loan, owner\'s money, refund.',
 S([['in-1','1. How much, from whom','Amount, who paid, and the type: Project advance, Customer payment, Loan, Owner\'s money, Refund or Other.'],
 ['in-2','2. Details','Contract or project, a name for the fund, which account it went into, date, site, reference (cheque or UTR) and a note.'],
 ['in-3-done','3. A new fund','The money is now a fund. The next button, "Spend from this fund", starts an expense from it.']])+
 G(['The fund gets its name automatically ("Instalment 3") if the contract already has funds and you leave the name empty.','For a refund you can point to the expense being refunded.','Customer payments recorded in Billing create funds the same way.']));

body+=F('B4','Funds and contracts','To see what is left, and to group several payments of one job.',
 S([['funds','Funds','Grouped by contract. Each fund has a bar for how much is spent. Buttons: Where it went, and Spend from this.'],
 ['contract','A contract','All funds of one contract added up: received, spent, left. Also what it was spent on and every expense taken from it.']])+
 G(['A contract is only a label. Use it when several payments belong to one job.','Funds with no contract sit under "No contract".','Finished funds are listed at the bottom for history.']));

body+=F('B5','Following the money','When someone asks "where did that money go?".',
 S([['txns','All transactions','Search and filter by in, out, transfers, month, category, site and account. Each row shows a note: how much is left in a fund, or which fund an expense came from.'],
 ['txn-1-top','A money-in','The details: date, account, from whom, contract, reference.'],
 ['txn-2-trace','Where this money went','Received, spent and left, then every expense taken from it. Share on WhatsApp or print it.'],
 ['txn-3-link','Link an expense','Forgot to pick a fund earlier? Link an old expense to this fund now, up to what is left.'],
 ['txn-4-expense','An expense','Shows which fund(s) it was paid from. Link to a fund, add a relation (such as Refund of), edit details, or void it.']])+
 G(['Unlink removes the link only. The expense stays.','Amounts cannot go beyond what a fund holds or what the expense costs.','Voiding a transaction removes it from balances and links, and keeps the record.']));

body+=F('B6','Pay later and moving cash','Buying on credit, and moving money between cash and bank.',
 S([['payables','To pay later','Credit purchases with how old they are. Pay a part or the whole.'],
 ['payables-pay','Paying one','Amount, account, date and which fund pays. The record shows paid and remaining.'],
 ['transfer','Move cash and bank','Cash withdrawn from the bank, or cash deposited. It is a move, not new money, so no fund is created.']])+
 G(['A credit purchase does not touch any balance until you pay it.','Funds are not tied to an account. You can spend a bank-received fund in cash.']));

body+=F('B7','Reports and settings','At month end, and once when setting up.',
 S([['money-report','Money report','Money in, out and net. Spending by category, site and payee. Each contract. Each fund and where it went. Expenses not linked to a fund. Credit purchases still to pay.'],
 ['money-settings','Settings','Opening balance of each account, your expense categories, and the link types used when linking transactions.']])+
 G(['The opening balance is the amount in the account when you start using Easerp.','"Tracks amount" link types stop a fund being spent beyond what it holds.']));

/* =================== PART C: Billing =================== */
body+=`<section class="part" id="part-c"><div class="eyebrow">Part C</div><h1>Billing</h1><p class="lead">Keep giving paper bills with the goods. Easerp records them, turns them into a proper GST invoice, and keeps every customer's dues.</p>
<div class="two"><div class="card"><h4>Two kinds of documents</h4><p>A <b>challan</b> is the paper bill given with goods. A <b>bill</b> is the formal GST invoice made from one or more challans, usually weekly.</p></div><div class="card"><h4>Payments become funds</h4><p>When a customer pays, you record it. It reduces their dues and becomes a new fund in Expenses.</p></div></div></section>`;

body+=F('C1','Billing home','Whenever you deal with customers.',
 S([['bill-home','Billing home','Add challan, Make bill, Customers. Below: total to receive, overdue amount and collected this month, plus All bills, Reports, bill template and settings.']])+
 G(['"Make bill" shows how many open challans are waiting and their total.','Overdue means the due date has passed.']));

body+=F('C2','Adding a challan','Every time a paper bill is given to a customer.',
 S([['ch-1-customer','1. Customer','Search or choose from the list. Each shows what they owe. Add a new customer from the bottom.'],
 ['ch-2-items','2. Challan details','Book and bill number as written on paper (the next number is suggested and duplicates are blocked), date, and items. Tap a quick item to add it. The rate you charged this customer last time is filled in.'],
 ['ch-3-done','3. Saved','Shows the status and what the customer now owes. Add another, or make the bill.']])+
 G(['You can mark a challan <b>Paper only</b> if no formal bill will be made.','You can record <b>money received with the challan</b> straight away.','Attach a photo of the paper bill.']));

body+=F('C3','Customers: dues, payments and statements','To see where a customer stands and to record a payment.',
 S([['customers','Customers','Search and filter: has dues, overdue, unbilled challans. Each shows the amount due.'],
 ['customer-1-overview','Overview','Total due, aging (how late), and what is still unpaid. Buttons: Add challan, Make bill, Record payment.'],
 ['customer-2-payment','Record payment','Amount, mode, account, and what it should clear: oldest first or one specific bill. A preview shows exactly what gets cleared.'],
 ['customer-3-bills','Bills tab','Challans with their status (open, billed, paper only) and bills with paid or overdue.'],
 ['customer-4-payments','Payments tab','Every payment received, with a link to the fund it created. A payment can be voided.'],
 ['customer-5-statement','Statement tab','Bills and payments in date order with a running balance. Print it or send it.'],
 ['customer-6-details','Details tab','Contact, GSTIN and state, delivery address, credit days, and any old balance from before Easerp.']])+
 G(['Payments clear the <b>oldest</b> bills first, unless you choose one.','Extra money becomes <b>advance credit</b> on the customer.','Credit days can differ per customer. The due date is the bill date plus those days.']));

body+=F('C4','Making a bill: pick the challans','At the end of the week, or whenever you want to bill.',
 S([['bill-1-pick','1. Which challans','Choose the customer, then tick the open challans. Filter by this week or this month. The button shows how many and the total.']])+
 G(['If there are no open challans you can start a blank bill.','Challans of another customer are never mixed.']));

body+=F('C5','The editable bill','The most important screen in Billing.',
 P('The preview <b>is</b> the form. Click any text on the bill and change it. Totals, tax and the amount in words update as you type.')+
 W('bill-2-editor-top','Top of the bill','Supplier with GSTIN, state and PAN. Invoice number, date, due date, place of supply, reverse charge, PO, vehicle and e-way bill number. Buyer details and ship-to. A banner says whether CGST + SGST or IGST applies.')+
 W('bill-3-editor-full','The whole bill while editing','Every line is editable: description, HSN, quantity, unit, rate, discount and GST rate. Add or remove lines. Add an extra charge such as transport, with its own GST. Totals and the HSN-wise tax summary update live. Bank details, terms and the declaration can be changed for this bill only.')+
 G(['<b>Auto-fill HSN and GST rates</b> reads them from your item list.','Merge same items from different challans, or list challan by challan.','Switch template or colour above the bill.','Save: challans become Billed and the bill number moves on. A bill stays editable later.']));

body+=F('C6','GST made automatic','Whenever you make a bill for a customer in another state, or an unregistered customer.',
 W('bill-5-igst','Another state: IGST','This customer is in Gujarat. The banner reads "Inter-state sale: IGST applies automatically" and the totals show a single IGST line instead of CGST and SGST.')+
 W('bill-6-simple','Simple bill','For customers or sales where you do not want GST, switch the bill to a Simple bill. It has no HSN column and no tax lines.')+
 W('bill-4-modern','Another look','The same bill in the Modern template. Templates change the look only. The numbers stay the same.')+
 G(['Tax type: your state equals the place of supply means CGST + SGST (half each). Anything else means IGST.','A GSTIN is checked as you type. A valid one fills in the state and PAN. A GST invoice cannot be saved with an invalid supplier GSTIN.','An unregistered customer (no GSTIN) is allowed. Leave the field empty.']));

body+=F('C7','The finished invoice and its copies','To print, send or file the bill.',
 W('bill-8-viewtop','Bill page','Print or save as PDF, share on WhatsApp, record a payment against this bill, edit the bill, or void it with a reason. Choose how many copies to print.')+
 W('bill-9-copies','Original, Duplicate, Triplicate','Print one or all three. Each carries its own label: Original for Recipient, Duplicate for Transporter, Triplicate for Supplier.')+
 W('bill-7-invoice','A finished GST tax invoice','Supplier and buyer GSTIN and state, HSN on every line, CGST and SGST totals, amount and tax in words, HSN-wise tax summary, bank details, terms, declaration and signature.')+
 G(['Voiding a bill returns its challans to Open so you can bill them again.','The bill keeps the look and details it was made with, even if you change settings later.']));

body+=F('C8','Your template','Once when setting up, and whenever you want a different look.',
 W('tpl-1','Template editor with live preview','Switch between GST invoice and simple bill preview. Edit the template name and the headings.')+
 W('tpl-2-controls','Controls','Style (Classic, Modern, Compact), colour, font, header layout, paper size, logo, which sections to show, and the wording of every heading. Save, save as a new template, make default, or delete.')+
 G(['Keep several templates, for example one with a logo and one plain.','Bank details, terms and the declaration text are set in Billing settings and can be changed on each bill.']));

body+=F('C9','All bills, settings and reports','To find a bill, set up your business, and check sales.',
 S([['bills','All bills','Search by number or customer. Filter by unpaid, part paid, overdue, paid or void.'],
 ['bill-settings','Billing settings','Your business name, address, GSTIN (state and PAN fill automatically), default bill type and GST rate, numbering, credit days, terms, declaration, bank and UPI, and your item list with HSN and GST rates.'],
 ['bill-report','Billing report','Sales, collected, outstanding, sales by customer, top items, aging, and GST charged by CGST, SGST and IGST.']])+
 G(['Rates and codes in the demo are examples. Please confirm them with your accountant.','Change the next bill number here if you are continuing from an existing series.']));

/* =================== PART D: Stories =================== */
body+=`<section class="part" id="part-d"><div class="eyebrow">Part D</div><h1>The parts working together</h1><p class="lead">Three short stories that follow real work through the whole app.</p></section>`;
body+=F('D1','A normal week','From Monday to the following week.','<ol class="steps">'+[
 ['Monday morning: attendance','The supervisor marks Site A: select all, mark present, fix the absentees, save. See A2.'],
 ['Tuesday: a worker asks for ₹300','Record an advance from his page. It comes off his next payout. See A7.'],
 ['Wednesday: cement arrives','Add the expense and choose the fund it comes from. See B2.'],
 ['Saturday: wages','Open Payments due. Pay each worker, choose the fund and print slips. See A8.'],
 ['Saturday: the weekly bill','Pick the customer\'s challans, check the preview and save. See C4 and C5.'],
 ['Next week: the customer pays','Record the payment. It reduces their dues and becomes a new fund. See C3.'],
 ['Any day: "where did that money go?"','Open the fund and show the list. See B5.']].map(([a,b])=>`<li><b>${a}</b><span>${b}</span></li>`).join('')+'</ol>');
body+=F('D2','Following Gupta\'s ₹1,90,000','Money in to money out.',
 '<ol class="steps">'+[
 ['The money arrives','Record "Money received" from Gupta Associates, type Project advance, contract "Site A – Highway job", name "Instalment 1". A new fund exists.'],
 ['Materials are bought','Add expense ₹50,000 for cement and choose Instalment 1. The fund drops to ₹1,40,000.'],
 ['Diesel and wages','₹10,000 for diesel. Two wage payouts of ₹14,775 and ₹13,889, each paid from Instalment 1.'],
 ['A second payment','Gupta pays again. A second fund "Instalment 2" is created under the same contract.'],
 ['The question','"How was the ₹1,90,000 spent?" Open Instalment 1 and share the list. Or open the contract to see both instalments added up.']].map(([a,b])=>`<li><b>${a}</b><span>${b}</span></li>`).join('')+'</ol>'+
 EX('Result','Instalment 1',[['Received','₹1,90,000'],['Spent','− ₹88,664'],['Left','₹1,01,336','tot']]));
body+=F('D3','From challan to cash in the bank','Selling to getting paid to paying others.',
 '<ol class="steps">'+[
 ['Goods go out','Add three challans for Shree Ganesh Builders. Each keeps its paper book and bill number.'],
 ['End of week','Make bill: all three are ticked. HSN and GST are filled in and CGST + SGST is worked out.'],
 ['The customer pays ₹40,000','Record payment. The oldest bill is cleared first and the rest stays due.'],
 ['The money becomes a fund','A fund "Customer payment" appears in Expenses with ₹40,000.'],
 ['It is spent','Pay wages and buy materials from that fund. Each one reduces the fund.']].map(([a,b])=>`<li><b>${a}</b><span>${b}</span></li>`).join('')+'</ol>');

/* =================== PART E: Rules =================== */
body+=`<section class="part" id="part-e"><div class="eyebrow">Part E</div><h1>The rules behind the screens</h1><p class="lead">The logic in plain words, for anyone who asks "how does it work out that number?".</p></section>`;
body+=F('E1','Workers, pay and balances','Reference.',
 `<h3>The balance</h3><div class="note"><b>What you owe a worker</b> = days earned + bonuses + cash returned ± corrections − advances − payments made.</div>`+
 `<h3>When a day becomes due</h3>`+T(['Pay cycle','A day is due when','Example'],[['Daily','That day ends','Today\'s work is due today'],['Weekly','The pay week ends (default Saturday)','Monday to Saturday work is due on Saturday'],['Monthly','The month ends','March work is due on 31 March']])+
 `<h3>What "To pay now" means</h3><p>The balance minus work that is not yet due. Advances, bonuses and corrections count immediately.</p>`+
 `<h3>Other rules</h3><ul class="tick"><li>Pay is rate × days for each day, using the rate of that site on that date.</li><li>A half day pays half. Overtime pays day rate ÷ working hours × multiplier per hour.</li><li>A change of rate applies from the date you choose. Earlier days keep their rate.</li><li>You can pay less than the balance. You cannot pay more. Use an advance for that.</li><li>Nothing is deleted. Wrong entries are voided with a reason.</li></ul>`);
body+=F('E2','Funds and expenses','Reference.',
 `<ul class="tick"><li>Every payment received is one fund. It never merges with another.</li><li>An expense takes its amount from one or more funds. The total taken from a fund can never be more than the fund holds.</li><li>An expense cannot be covered by more than its own amount.</li><li>A fund with nothing left is Finished.</li><li>Cash and bank are accounts. Funds are separate from accounts, so cash withdrawn from the bank is a move, not new money.</li><li>An account balance = opening balance + money in − money out ± moves.</li><li>Voiding a transaction removes it from balances and from fund totals. The record stays.</li><li>A credit purchase becomes an expense only when it is paid.</li></ul>`);
body+=F('E3','Customers and bills','Reference.',
 `<ul class="tick"><li>A customer owes: open challans + bills + any old balance − payments.</li><li>A billed challan is replaced by its bill, so nothing is counted twice.</li><li>Payments clear the oldest document first, unless one is chosen. Extra is advance credit.</li><li>Due date = bill date + the customer\'s credit days (default 15).</li><li>Aging groups what is unpaid by how many days past the due date: not yet due, 1–15, 16–30, over 30.</li><li>Voiding a bill returns its challans to Open.</li></ul>`+
 `<h3>GST on a bill</h3>`+T(['Step','Rule'],[['Taxable value','Quantity × rate, minus any line discount'],['Tax per line','Taxable value × the line\'s GST %'],['Same state as you','Tax split equally into CGST and SGST'],['Another state','All of it is IGST'],['Extra charges','Taxed at their own GST %'],['Total','Taxable value + tax, rounded to the nearest rupee if Round off is on'],['HSN summary','Lines grouped by HSN code and GST rate']]));

/* =================== PART F: Roles, trust, next =================== */
body+=`<section class="part" id="part-f"><div class="eyebrow">Part F</div><h1>People, safety and what comes next</h1></section>`;
body+=F('F1','Who can do what','Planned roles. The prototype lets you preview them with "View as".',
 T(['What','Owner','Accountant','Site supervisor','Billing clerk'],[['Mark attendance, give advances','Yes','Yes','Yes','No'],['Pay wages, change rates','Yes','Yes','No','No'],['Challans, bills, customers','Yes','Yes','No','Yes'],['Money in, expenses, funds','Yes','Yes','No','No'],['Reports for the whole business','Yes','Yes','No','No'],['Team and settings','Yes','No','No','No']])+
 G(['The owner chooses who gets which role.','Each business\'s information is kept completely separate when Easerp serves more than one business.']));
body+=F('F2','Built to be trusted','Principles.','<ul class="tick"><li><b>Nothing is deleted.</b> Mistakes are cancelled with a reason. The record stays and balances stay honest.</li><li><b>Every number is explained.</b> Balances open into the lines that make them.</li><li><b>Money is stored in whole paise,</b> so rounding never drifts.</li><li><b>Works on a phone.</b> Big buttons, few steps, English first.</li><li><b>One change, one place.</b> Enter something once and it shows up everywhere it matters.</li></ul>');
body+=F('F3','What is ready and what is next','Status.',
 `<div class="two"><div class="card"><span class="tag ok">Ready to try</span><h4>The working prototype</h4><ul class="tick"><li>Payroll, Expenses and Billing, fully clickable</li><li>Sample data for a business like yours</li><li>Light theme, built for phones</li><li>GST tax invoice with automatic tax</li></ul></div><div class="card"><span class="tag wn">Still to build</span><h4>Before real use</h4><ul class="tick"><li>Logins and roles</li><li>Storing data safely online</li><li>Sending bills and slips on WhatsApp</li><li>GST return export and e-invoice</li><li>Setting up a new business in minutes</li></ul></div></div>`+
 `<h3>Questions we would like you to answer</h3><div class="q"><div><b>Pay week.</b> Which day does your pay week end? We assumed Saturday.</div><div><b>Overtime.</b> Is day rate divided by 8 hours the right overtime rate?</div><div><b>Bonus.</b> Paid with the next payout, or sometimes on the spot?</div><div><b>Credit days.</b> Is 15 days right for most customers? Who gets less?</div><div><b>GST items.</b> Please share the HSN codes and rates you really use.</div><div><b>Anything missing?</b> What do you do every week that we have not shown?</div></div>`);
body+=F('F4','Words we use','Glossary.',
 `<dl class="gl">${[['Advance','Money given to a worker before it is earned. Taken off the next payout.'],['Aging','How long unpaid bills are overdue, in groups.'],['Balance','What you owe a worker, or what a customer owes you, right now.'],['Challan','The paper bill given with goods, with a book number and a bill number.'],['CGST, SGST, IGST','The parts of GST. CGST and SGST within your state, IGST to another state.'],['Contract','An optional name that groups funds, such as one client\'s job.'],['Fund','One payment you received. Expenses are taken from funds. A fund finishes when empty.'],['GSTIN','The 15-character GST number. The first two digits are the state.'],['HSN / SAC','The code for a type of goods or services on a GST invoice.'],['Pay later','Something bought on credit and paid for later.'],['Place of supply','The state the goods are delivered to. It decides CGST + SGST or IGST.'],['Void','Cancel an entry with a reason. It stays visible but no longer counts.']].map(([a,b])=>`<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`);

/* ---------- cover + toc ---------- */
const partsMeta={A:'Payroll',B:'Expenses and funds',C:'Billing',D:'The parts working together',E:'The rules behind the screens',F:'People, safety and what comes next'};
const toc=Object.keys(partsMeta).map(k=>`<div class="tp"><a href="#part-${k.toLowerCase()}"><b>Part ${k}</b> ${partsMeta[k]}</a>${flows.filter(f=>f.part===k).map(f=>`<a class="tf" href="#${f.id}"><span>${f.code}</span>${f.title}</a>`).join('')}</div>`).join('');
const cover=`<section class="cover"><div class="eyebrow">Complete guide</div><h1>Easerp</h1><p class="sub">Your workers, your money and your bills in one simple app</p><p class="meta">User flows, every screen, and the logic behind it<br>Prototype with sample data · November 2026</p>
<div class="cgrid"><div><b>Part A</b>Payroll</div><div><b>Part B</b>Expenses and funds</div><div><b>Part C</b>Billing and GST invoices</div></div></section>
<section class="intro"><h1>How to read this book</h1><p>Each <b>flow</b> is one job you do in the app. It starts with when you do it, then shows the screens in order, each with a short explanation, and ends with things worth knowing.</p><p>Flow codes such as <b>A2</b> or <b>C5</b> are used when one part refers to another. Click any name below to jump there.</p><div class="toc">${toc}</div>
<h3>How the parts connect</h3><div class="fl"><div class="n"><b>Billing</b><small>A customer pays a bill</small></div><div class="ar">→</div><div class="n hl"><b>A new fund</b><small>Every payment received becomes its own fund</small></div><div class="ar">→</div><div class="st"><div class="n"><b>Payroll</b><small>Wages and advances</small></div><div class="n"><b>Expenses</b><small>Materials, fuel, rent, credit</small></div></div><div class="ar">→</div><div class="n"><b>Where did it go?</b><small>Open a fund and see every rupee</small></div></div>
<p class="fine">The screens in this book come from a working prototype and use sample names and numbers for a business called Patel Constructions &amp; Suppliers. GST rates and HSN codes are examples. Please confirm real ones with your accountant.</p></section>`;

const css=`
@page{size:A4;margin:15mm 14mm 17mm 14mm}
:root{--ink:#14181f;--mut:#566070;--line:#e3e6ec;--acc:#4f46e5;--acc-s:#eceafd;--ok:#067647;--ok-s:#e3f6ec;--wn:#b54708;--wn-s:#fdf0d5;--er:#b42318}
*{box-sizing:border-box}
body{font:10pt/1.55 Inter,-apple-system,"Segoe UI",Helvetica,Arial,sans-serif;color:var(--ink);margin:0}
h1,h2,h3,h4{font-family:"Space Grotesk",Inter,Helvetica,Arial,sans-serif;margin:0;color:var(--ink)}
h1{font-size:30pt;line-height:1.05;letter-spacing:-.02em}
h2{font-size:19pt;line-height:1.15;letter-spacing:-.01em;margin-bottom:4px}
h3{font-size:12.5pt;margin:16px 0 6px}h4{font-size:10.5pt;margin-bottom:4px}
p{margin:0 0 8px}.lead{font-size:12pt;color:var(--mut);max-width:150mm}
a{color:inherit;text-decoration:none}
.eyebrow{font-size:8.5pt;font-weight:600;letter-spacing:.1em;text-transform:uppercase;color:var(--acc);margin-bottom:8px}
.cover{height:262mm;display:flex;flex-direction:column;justify-content:center;page-break-after:always;padding:0 6mm;position:relative}
.cover h1{font-size:76pt;letter-spacing:-.04em}.cover .sub{font-size:19pt;line-height:1.3;color:var(--mut);max-width:130mm;margin:14px 0 26px}
.cover .meta{color:var(--mut);font-size:11pt}.cover .eyebrow{font-size:10pt}
.cgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:8mm;margin-top:42mm}.cgrid div{border-top:3px solid var(--acc);padding-top:8px;font-size:12pt;font-family:"Space Grotesk",sans-serif;font-weight:600}.cgrid b{display:block;font-size:8.5pt;letter-spacing:.08em;text-transform:uppercase;color:var(--acc);font-family:Inter,sans-serif;margin-bottom:3px}
.intro{page-break-after:always}.intro h1{font-size:24pt;margin-bottom:10px}
.toc{columns:2;column-gap:10mm;margin:12px 0 4px}.tp{break-inside:avoid;margin-bottom:9px}.tp>a{display:block;font-family:"Space Grotesk",sans-serif;font-size:10.5pt;margin-bottom:2px;color:var(--acc)}.tp>a b{margin-right:6px}
.tp>a.tf{display:flex;gap:8px;font-family:Inter,Helvetica,Arial,sans-serif;font-size:8.8pt;color:var(--mut);padding:1.5px 0;margin:0}.tf span{font-weight:700;color:var(--ink);min-width:22px;flex:none}
.fine{font-size:8.5pt;color:var(--mut);margin-top:16px}
.part{page-break-before:always;height:228mm;display:flex;flex-direction:column;justify-content:center;padding:0 4mm}
.part h1{font-size:46pt;margin-bottom:10px}.part .lead{font-size:13pt}.part .two{margin-top:22px}
.flow{page-break-before:always}
.code{display:inline-block;background:var(--acc);color:#fff;font-weight:700;font-size:9pt;letter-spacing:.06em;padding:2px 9px;border-radius:99px;margin-bottom:8px;font-family:"Space Grotesk",sans-serif}
.when{color:var(--mut);margin:2px 0 12px;font-size:10.5pt}
.two{display:grid;grid-template-columns:1fr 1fr;gap:5mm}
.card{border:1px solid var(--line);border-radius:3mm;padding:4mm 5mm;background:#fff;break-inside:avoid}
.card p{color:var(--mut);margin:0}.card ul{margin:4px 0 0}
.tag{display:inline-block;font-size:8pt;font-weight:600;padding:2px 8px;border-radius:99px;background:var(--acc-s);color:var(--acc);margin-bottom:6px}.tag.ok{background:var(--ok-s);color:var(--ok)}.tag.wn{background:var(--wn-s);color:var(--wn)}
.strip{display:grid;gap:5mm 4.5mm;margin:6px 0 10px}
.strip.c3{grid-template-columns:repeat(3,1fr)}.strip.c4{grid-template-columns:repeat(4,1fr)}
figure{margin:0;break-inside:avoid}
.fr{border:1px solid var(--line);border-radius:3.2mm;padding:1.4mm;background:#fff;box-shadow:0 1px 6px rgba(20,24,31,.07)}
.fr img{display:block;width:100%;height:auto;border-radius:2.2mm}
figcaption{font-size:8.3pt;line-height:1.45;color:var(--mut);margin-top:6px}
figcaption b{display:block;color:var(--ink);font-size:8.8pt;margin-bottom:1px}
figcaption b i{font-style:normal;display:inline-grid;place-items:center;min-width:14px;height:14px;border-radius:50%;background:var(--acc);color:#fff;font-size:7.5pt;margin-right:5px;vertical-align:1px;padding:0 3px}
.wd{margin:10px 0 14px}.wd .fr{border-radius:2.5mm;text-align:center}.wd .fr img{display:inline-block;width:auto;max-width:100%;max-height:196mm}.wd figcaption{font-size:9pt}.wd figcaption b{font-size:9.6pt}
.strip.c3 figcaption{font-size:8.8pt}.strip.c3 figcaption b{font-size:9.4pt}
.good{margin-top:10px;background:#f6f7fb;border-radius:3mm;padding:3.5mm 5mm;break-inside:avoid}.good h4{font-size:9pt;text-transform:uppercase;letter-spacing:.08em;color:var(--acc)}
.good ul,ul.tick{margin:4px 0 0;padding:0;list-style:none}.good li,ul.tick li{position:relative;padding-left:15px;margin-bottom:4px;font-size:9.4pt}
.good li::before,ul.tick li::before{content:"✓";position:absolute;left:0;color:var(--ok);font-weight:700}
.note{background:var(--acc-s);border-radius:3mm;padding:4mm 5mm;color:#2b2778;margin:6px 0 10px}
.ex{border:1px solid var(--line);border-radius:3mm;overflow:hidden;margin:10px 0;max-width:120mm;break-inside:avoid}.ex h4{padding:3mm 5mm 0}.ex .sub{padding:0 5mm 2mm;color:var(--mut);font-size:9pt}
.row{display:flex;justify-content:space-between;padding:2.2mm 5mm;border-top:1px solid var(--line);font-size:9.6pt}.row.tot{background:#fafbfc;font-weight:600}
ol.steps{list-style:none;counter-reset:s;padding:0;margin:8px 0}
ol.steps li{counter-increment:s;position:relative;border:1px solid var(--line);border-radius:3mm;padding:3mm 4mm 3mm 14mm;margin-bottom:3.5mm;break-inside:avoid;page-break-inside:avoid}
ol.steps li::before{content:counter(s);position:absolute;left:4mm;top:3mm;width:7mm;height:7mm;line-height:7mm;text-align:center;border-radius:50%;background:var(--acc);color:#fff;font-weight:600;font-size:9pt}
ol.steps li b{display:block;font-size:10pt}ol.steps li span{color:var(--mut);font-size:9.4pt;display:block}
.tw{margin:8px 0 12px;border:1px solid var(--line);border-radius:3mm;overflow:hidden;break-inside:avoid}
table{border-collapse:collapse;width:100%;font-size:9pt}th,td{text-align:left;padding:2.2mm 3.5mm;border-bottom:1px solid var(--line);vertical-align:top}th{font-size:7.8pt;text-transform:uppercase;letter-spacing:.06em;color:var(--mut);background:#fafbfc}tr:last-child td{border-bottom:0}
dl.gl{display:grid;grid-template-columns:38mm 1fr;border:1px solid var(--line);border-radius:3mm;overflow:hidden;margin:8px 0}dl.gl dt{padding:2.6mm 4mm;font-weight:600;border-top:1px solid var(--line);font-family:"Space Grotesk",sans-serif}dl.gl dd{margin:0;padding:2.6mm 4mm;color:var(--mut);border-top:1px solid var(--line)}dl.gl dt:first-of-type,dl.gl dd:first-of-type{border-top:0}
.q{display:grid;gap:2.5mm;margin:6px 0}.q div{border:1px solid var(--line);border-radius:3mm;padding:3mm 4.5mm;break-inside:avoid}
.fl{display:grid;grid-template-columns:1fr 6mm 1fr 6mm 1.1fr 6mm 1fr;align-items:stretch;margin-top:8px;font-size:9pt}
.fl .n{border:1px solid var(--line);border-radius:3mm;padding:3mm;display:flex;flex-direction:column;justify-content:center;gap:2px}.fl .n small{color:var(--mut);font-size:8pt;line-height:1.4}.fl .n.hl{background:var(--acc-s);border-color:var(--acc)}.fl .st{display:grid;gap:2mm}.fl .st .n{padding:2mm 3mm}.fl .ar{display:grid;place-items:center;color:var(--acc);font-size:13pt}
`;
const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Easerp Complete Guide</title><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap"><style>${css}</style></head><body>${cover}${body}</body></html>`;
fs.writeFileSync(path.join(D,'guide.html'),html);

(async()=>{
 const b=await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--no-sandbox']});
 const p=await b.newPage();
 await p.goto('file://'+path.join(D,'guide.html'),{waitUntil:'networkidle0',timeout:120000});
 await p.evaluate(()=>document.fonts.ready);
 await p.pdf({path:path.join(D,'Easerp-Complete-Guide.pdf'),format:'A4',printBackground:true,preferCSSPageSize:true,displayHeaderFooter:true,outline:true,tagged:true,
  headerTemplate:'<span></span>',
  footerTemplate:'<div style="width:100%;font-size:8px;color:#8a93a3;padding:0 14mm;display:flex;justify-content:space-between;font-family:Helvetica,Arial,sans-serif"><span>Easerp · Complete Guide</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>'});
 await b.close();
 const sz=fs.statSync(path.join(D,'Easerp-Complete-Guide.pdf')).size;
 const pages=(fs.readFileSync(path.join(D,'Easerp-Complete-Guide.pdf')).toString('latin1').match(/\/Type\s*\/Page[^s]/g)||[]).length;
 console.log('PDF',(sz/1048576).toFixed(1)+' MB','pages',pages,'flows',flows.length);
})();
