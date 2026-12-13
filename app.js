const $=id=>document.getElementById(id);
const defaults={
 materials:[{id:'m1',name:'PETG',price:80},{id:'m2',name:'PLA Silk',price:100}],
 printers:[{id:'p1',name:'Anycubic Kobra X',value:3500,life:6000}],
 finishes:[{id:'f1',name:'Tinta acrílica',price:15,pack:100,unit:'ml'}],
 expenses:[{id:'e1',name:'Despesas gerais',value:300}],
 settings:{watts:150,minutes:240,tariff:1,laborMinutes:20,laborRate:30,productive:200,profit:40,grams:100,finishUsed:5}
};
let db;
try{db=JSON.parse(localStorage.getItem('grafica14-calculadora-v2'))||JSON.parse(JSON.stringify(defaults))}catch(e){db=JSON.parse(JSON.stringify(defaults))}
db.materials ||= defaults.materials; db.printers ||= defaults.printers; db.finishes ||= defaults.finishes; db.expenses ||= defaults.expenses; db.settings ||= {...defaults.settings};
let activeFinishes=[];
let products=JSON.parse(localStorage.getItem('grafica14-products-v1')||'[]');
let imageData=[];
const num=v=>Math.max(0,Number(v)||0), money=v=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(v);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function persist(){localStorage.setItem('grafica14-calculadora-v2',JSON.stringify(db));localStorage.setItem('grafica14-products-v1',JSON.stringify(products));$('saveNote').textContent='Alterações salvas neste navegador.'}
function selected(arr,id){return arr.find(x=>x.id===id)||arr[0]}
function fillSelect(id,arr,label){const el=$(id),old=el.value;el.innerHTML=arr.map(x=>`<option value="${x.id}">${esc(label(x))}</option>`).join('');if(arr.some(x=>x.id===old))el.value=old}
function settingsToUI(){const s=db.settings;for(const id of ['watts','minutes','tariff','laborMinutes','laborRate','productive','profit','grams','finishUsed'])$(id).value=s[id]??defaults.settings[id]}
function saveSettings(){for(const id of ['watts','minutes','tariff','laborMinutes','laborRate','productive','profit','grams','finishUsed'])db.settings[id]=num($(id).value);persist()}
function renderLists(){
 fillSelect('material',db.materials,x=>`${x.name} — ${money(x.price)}/kg`);
 fillSelect('printer',db.printers,x=>x.name);
 fillSelect('finishSelect',db.finishes,x=>`${x.name} (${money(x.price)}/${x.pack}${x.unit})`);
 $('materialList').innerHTML=db.materials.map(x=>`<div class="item" data-id="${x.id}"><div><strong>${esc(x.name)}</strong><small>${money(x.price)} por kg</small></div><div class="actions"><button data-action="edit-material">Editar</button><button class="danger" data-action="delete-material">Excluir</button></div></div>`).join('')||'<p class="hint">Nenhum material cadastrado.</p>';
 $('printerList').innerHTML=db.printers.map(x=>`<div class="item" data-id="${x.id}"><div><strong>${esc(x.name)}</strong><small>${money(x.value)} · vida útil ${x.life} h</small></div><div class="actions"><button data-action="edit-printer">Editar</button><button class="danger" data-action="delete-printer">Excluir</button></div></div>`).join('')||'<p class="hint">Nenhuma impressora cadastrada.</p>';
 $('finishList').innerHTML=db.finishes.map(x=>`<div class="item" data-id="${x.id}"><div><strong>${esc(x.name)}</strong><small>${money(x.price)} por ${x.pack} ${esc(x.unit)}</small></div><div class="actions"><button data-action="edit-finish">Editar</button><button class="danger" data-action="delete-finish">Excluir</button></div></div>`).join('')||'<p class="hint">Nenhum insumo cadastrado.</p>';
 $('expenseList').innerHTML=db.expenses.map(x=>`<div class="item" data-id="${x.id}"><div><strong>${esc(x.name)}</strong><small>${money(x.value)} / mês</small></div><div class="actions"><button data-action="edit-expense">Editar</button><button class="danger" data-action="delete-expense">Excluir</button></div></div>`).join('')||'<p class="hint">Nenhuma despesa cadastrada.</p>';
 const total=db.expenses.reduce((s,x)=>s+num(x.value),0);$('fixed').value=total.toFixed(2);$('expenseTotal').textContent=money(total);
 const p=selected(db.printers,$('printer').value);if(p){$('printerValue').value=p.value;$('life').value=p.life}
 renderActiveFinishes();renderProducts();
}
function calculate(){
 const mat=selected(db.materials,$('material').value),printer=selected(db.printers,$('printer').value);
 const mins=num($('minutes').value),hrs=mins/60;
 const filament=(mat?num(mat.price):0)*num($('grams').value)/1000;
 const energy=num($('watts').value)/1000*hrs*num($('tariff').value);
 const depreciation=(printer?num(printer.value):num($('printerValue').value))/Math.max(1,printer?num(printer.life):num($('life').value))*hrs;
 const labor=num($('laborMinutes').value)/60*num($('laborRate').value);
 const finishes=activeFinishes.reduce((sum,f)=>{const item=db.finishes.find(x=>x.id===f.id);return sum+(item?num(item.price)/Math.max(.0001,num(item.pack))*num(f.qty):0)},0);
 const fixed=db.expenses.reduce((s,x)=>s+num(x.value),0),overhead=fixed/Math.max(1,num($('productive').value))*hrs;
 const baseCost=filament+energy+depreciation+labor+finishes+overhead;
 const qty=Math.max(1,Math.floor(num($('quantity').value)||1));
 const mode=$('priceMode')?.value||'unit';
 // No modo lote, os insumos/tempo informados representam o lote inteiro.
 // Aplicamos o lucro ao custo do lote e só então dividimos para obter o unitário.
 const cost=mode==='lot'?baseCost/qty:baseCost;
 const unit=mode==='lot'?(baseCost*(1+num($('profit').value)/100))/qty:baseCost*(1+num($('profit').value)/100);
 const total=mode==='lot'?baseCost*(1+num($('profit').value)/100):unit*qty;
 return {filament,energy,depreciation,labor,finishes,overhead,cost,unit,qty,total,mode,material:mat?.name||'—',printer:printer?.name||'—'};
}
function calc(){
 const c=calculate();
 $('sumFilament').textContent=money(c.filament);$('sumEnergy').textContent=money(c.energy);$('sumDepreciation').textContent=money(c.depreciation);$('sumLabor').textContent=money(c.labor);$('sumFinishes').textContent=money(c.finishes);$('sumOverhead').textContent=money(c.overhead);
 $('cost').textContent=money(c.cost);$('sale').textContent=money(c.unit);$('sumQty').textContent=c.qty;$('sumProductTotal').textContent=money(c.total);
 $('productUnit').textContent=money(c.unit);$('productTotal').textContent=money(c.total);
 const payment=num($('payment').value||0),grand=products.reduce((s,p)=>s+p.total,0),grandWithFee=grand*(1+payment/100);
 $('quote').innerHTML=`<strong>RESUMO DO ORÇAMENTO</strong><br>${products.map(p=>`${esc(p.name)} — ${p.qty} un. — ${money(p.total)}`).join('<br>')||'Nenhum produto adicionado.'}<hr><strong>Total: ${money(grandWithFee)}</strong><br>Entrada de 50% para início da produção: ${money(grandWithFee*.5)}<br>Validade: 7 dias<br>Cliente: ${esc($('client').value||'—')}<br>WhatsApp: ${esc($('phone').value||'—')}<br>E-mail: ${esc($('email').value||'—')}<br>Pagamento: ${$('payment').selectedOptions[0]?.text||'—'}<br>Observações: ${esc($('notes').value||'—')}`;
}
function renderActiveFinishes(){
 $('activeFinishes').innerHTML=activeFinishes.map((f,i)=>{const item=db.finishes.find(x=>x.id===f.id);return item?`<div class="item"><div><strong>${esc(item.name)}</strong><small>Quantidade: ${f.qty} ${esc(item.unit)} · ${money(item.price/item.pack*f.qty)}</small></div><div class="actions"><button data-remove-finish="${i}" class="danger">Remover</button></div></div>`:''}).join('')||'<p class="hint">Nenhum acabamento adicionado a este produto.</p>';
}
function renderProducts(){
 $('productList').innerHTML=products.map((p,i)=>`<div class="item"><div><strong>${esc(p.name)} × ${p.qty}</strong><small>${p.mode==='lot'?'Preço informado por lote':'Preço informado por unidade'} · ${money(p.unit)} por unidade · Total ${money(p.total)} · Prazo: ${esc(p.deadline||'A combinar')}${p.images?.length?` · ${p.images.length} imagem(ns)`:''}</small></div><div class="actions"><button data-remove-product="${i}" class="danger">Excluir</button></div></div>`).join('')||'<p class="hint">Nenhum produto adicionado ao orçamento.</p>';
}
function addRecord(type,record){db[type].push({...record,id:uid()});persist();renderLists();calc()}
function handleList(e,type,fields){
 const btn=e.target.closest('button[data-action]');if(!btn)return;const id=btn.closest('.item').dataset.id,item=db[type].find(x=>x.id===id);if(!item)return;
 if(btn.dataset.action.startsWith('delete-')){if(db[type].length===1){alert('Mantenha pelo menos um cadastro.');return}if(confirm(`Excluir "${item.name}"?`)){db[type]=db[type].filter(x=>x.id!==id);persist();renderLists();calc()}return}
 const values=fields.map(f=>{const v=prompt(f.label,item[f.key]);return v===null?null:(f.number?num(v):v.trim())});if(values.some(v=>v===null))return;
 fields.forEach((f,i)=>item[f.key]=values[i]);persist();renderLists();calc();
}
$('addMaterial').onclick=()=>{const name=$('newMaterialName').value.trim(),price=$('newMaterialPrice').value;if(!name||price===''){alert('Informe nome e preço.');return}addRecord('materials',{name,price:num(price)});$('newMaterialName').value=$('newMaterialPrice').value=''};
$('addPrinter').onclick=()=>{const name=$('newPrinterName').value.trim(),value=$('newPrinterValue').value,life=$('newPrinterLife').value;if(!name||value===''||life===''||num(life)<1){alert('Informe modelo, valor e vida útil.');return}addRecord('printers',{name,value:num(value),life:num(life)});$('newPrinterName').value=$('newPrinterValue').value=$('newPrinterLife').value=''};
$('addFinish').onclick=()=>{const name=$('newFinishName').value.trim(),price=$('newFinishPrice').value,pack=$('newFinishPack').value,unit=$('newFinishUnit').value.trim()||'un.';if(!name||price===''||pack===''||num(pack)<=0){alert('Informe descrição, preço e conteúdo.');return}addRecord('finishes',{name,price:num(price),pack:num(pack),unit});$('newFinishName').value=$('newFinishPrice').value=$('newFinishPack').value=$('newFinishUnit').value=''};
$('addExpense').onclick=()=>{const name=$('newExpenseName').value.trim(),value=$('newExpenseValue').value;if(!name||value===''){alert('Informe descrição e valor mensal.');return}addRecord('expenses',{name,value:num(value)});$('newExpenseName').value=$('newExpenseValue').value=''};
$('addFinishToProduct').onclick=()=>{const id=$('finishSelect').value,qty=num($('finishUsed').value);if(!id||qty<=0){alert('Selecione um acabamento e informe uma quantidade maior que zero.');return}activeFinishes.push({id,qty});renderActiveFinishes();calc()};
$('activeFinishes').addEventListener('click',e=>{const b=e.target.closest('[data-remove-finish]');if(!b)return;activeFinishes.splice(Number(b.dataset.removeFinish),1);renderActiveFinishes();calc()});
$('materialList').addEventListener('click',e=>handleList(e,'materials',[{key:'name',label:'Nome do material'},{key:'price',label:'Preço por kg',number:true}]));
$('printerList').addEventListener('click',e=>handleList(e,'printers',[{key:'name',label:'Modelo'},{key:'value',label:'Valor de aquisição',number:true},{key:'life',label:'Vida útil',number:true}]));
$('finishList').addEventListener('click',e=>handleList(e,'finishes',[{key:'name',label:'Descrição'},{key:'price',label:'Preço da embalagem',number:true},{key:'pack',label:'Conteúdo da embalagem',number:true},{key:'unit',label:'Unidade'}]));
$('expenseList').addEventListener('click',e=>handleList(e,'expenses',[{key:'name',label:'Descrição'},{key:'value',label:'Valor mensal',number:true}]));
document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('.work-main>.panel').forEach(p=>p.classList.add('hidden'));$(b.dataset.tab).classList.remove('hidden');document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('active',x===b));window.scrollTo({top:0,behavior:'smooth'})}));
const excluded=['newMaterialName','newMaterialPrice','newPrinterName','newPrinterValue','newPrinterLife','newFinishName','newFinishPrice','newFinishPack','newFinishUnit','newExpenseName','newExpenseValue','images'];
document.querySelectorAll('input,select,textarea').forEach(el=>{if(!excluded.includes(el.id)){el.addEventListener('input',()=>{if(['watts','minutes','tariff','laborMinutes','laborRate','productive','profit','grams','finishUsed'].includes(el.id))saveSettings();calc()});el.addEventListener('change',calc)}});
$('printer').addEventListener('change',()=>{const p=selected(db.printers,$('printer').value);if(p){$('printerValue').value=p.value;$('life').value=p.life}calc()});
['printerValue','life'].forEach(id=>$(id).addEventListener('input',()=>{const p=selected(db.printers,$('printer').value);if(p){p[id==='printerValue'?'value':'life']=num($(id).value);persist()}calc()}));
$('images').addEventListener('change',async e=>{imageData=[];const files=[...e.target.files];for(const file of files){if(file.size>2*1024*1024){alert('Cada imagem deve ter até 2 MB para evitar exceder o armazenamento do navegador.');continue}imageData.push(await new Promise(resolve=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.readAsDataURL(file)}))}$('previews').innerHTML=imageData.map(src=>`<img src="${src}" alt="Prévia do produto">`).join('')});
$('addProduct').onclick=()=>{const c=calculate(),name=$('piece').value.trim()||'Produto personalizado',deadline=$('deadline').value.trim();if(c.qty<1){alert('Informe uma quantidade válida.');return}products.push({id:uid(),name,qty:c.qty,unit:c.unit,total:c.total,mode:c.mode,deadline,images:[...imageData],cost:c.cost,breakdown:{filament:c.filament,energy:c.energy,depreciation:c.depreciation,labor:c.labor,finishes:c.finishes,overhead:c.overhead},material:c.material,printer:c.printer});persist();renderProducts();calc();
 // Zera os campos variáveis do produto para iniciar um novo cálculo, mantendo cadastros e configurações.
 $('piece').value='';$('quantity').value='1';$('grams').value='100';$('minutes').value='240';$('laborMinutes').value='20';$('finishUsed').value='5';$('deadline').value='';$('images').value='';$('previews').innerHTML='';imageData=[];activeFinishes=[];renderActiveFinishes();db.settings.grams=100;db.settings.minutes=240;db.settings.laborMinutes=20;db.settings.finishUsed=5;persist();calc();
 alert('Produto adicionado ao orçamento. Os campos do cálculo foram reiniciados para o próximo item.');
};
$('productList').addEventListener('click',e=>{const b=e.target.closest('[data-remove-product]');if(!b)return;products.splice(Number(b.dataset.removeProduct),1);persist();renderProducts();calc()});
function buildPrintDocument(){
 const key='grafica14-budget-number';let number=Number(localStorage.getItem(key)||127)+1;localStorage.setItem(key,String(number));
 const today=new Date();const date=today.toLocaleDateString('pt-BR');const fmt=n=>money(n);
 const fee=num($('payment').value||0),subtotal=products.reduce((s,p)=>s+p.total,0),grand=subtotal*(1+fee/100),deposit=grand*.5;
 const rows=products.map((p,i)=>`<tr><td class="center">${i+1}</td><td><strong>${esc(p.name)}</strong>${p.material?`<br><small>(${esc(p.material)}${p.printer?` · ${esc(p.printer)}`:''})</small>`:''}</td><td class="image-cell">${p.images?.[0]?`<img src="${p.images[0]}" alt="Imagem de referência">`:'—'}</td><td class="center">${p.qty} un.<br><small>${p.mode==='lot'?'Preço por lote':'Preço por unidade'}</small></td><td class="money">${fmt(p.unit)}</td><td class="money bold">${fmt(p.total)}</td></tr>`).join('');
 const deadline=[...new Set(products.map(p=>p.deadline).filter(Boolean))].join(' / ')||'A combinar';
 const payment=$('payment').selectedOptions[0]?.text||'Pix';const notes=$('notes').value.trim()||'Valores conforme especificações informadas. As imagens são ilustrativas (referência do produto). Alterações no projeto podem gerar ajuste no valor e no prazo.';
 $('printDocument').innerHTML=`<article class="quote-sheet">
 <header class="pdf-head"><img src="logo-grafica14.webp" alt="GRÁFICA 14 Comunicação Visual"></header>
 <div class="pdf-title">ORÇAMENTO</div>
 <section class="pdf-meta"><div class="meta-box"><h3>Dados do Cliente</h3><p><b>Nome:</b> ${esc($('client').value||'—')}</p><p><b>Telefone:</b> ${esc($('phone').value||'—')}</p><p><b>E-mail:</b> ${esc($('email').value||'—')}</p></div><div class="meta-box"><h3>Orçamento</h3><p><b>Nº:</b> ${String(number).padStart(6,'0')}</p><p><b>Data:</b> ${date}</p><p><b>Validade:</b> 7 dias</p></div></section>
 <table class="pdf-table"><thead><tr><th>Item</th><th>Produto / Descrição</th><th>Imagem</th><th>Qtd.</th><th>Valor Unitário</th><th>Valor Total</th></tr></thead><tbody>${rows||'<tr><td colspan="6">Nenhum produto incluído.</td></tr>'}</tbody></table>
 <div class="pdf-total"><span>TOTAL DO ORÇAMENTO:</span><strong>${fmt(grand)}</strong></div>
 <section class="pdf-info"><div class="info-box"><h3>Prazo de Entrega</h3><p>${esc(deadline)} após a confirmação da entrada.</p></div><div class="info-box"><h3>Observações</h3><p>${esc(notes)}</p></div></section>
 <section class="pdf-payment"><h3>Formas de Pagamento</h3><div><span>Dinheiro</span><span>Pix</span><span>Cartão${fee?` <b>(mais ${fee}% de taxa)</b>`:''}</span></div></section>
 <div class="pdf-warning">⚠ A PRODUÇÃO SERÁ INICIADA SOMENTE APÓS O PAGAMENTO DE 50% DO VALOR TOTAL COMO ENTRADA.</div>
 <p class="pdf-withdrawal">A retirada e o transporte dos materiais são de responsabilidade do cliente, seja por retirada presencial em nosso endereço ou por solicitação de entrega via Uber ou 99.</p>
 <footer class="pdf-footer"><div class="contact-grid">
 <div class="contact"><svg viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="16" rx="1.5"/><path d="m2 6 10 8L22 6"/></svg><span><b>E-mail:</b><br>grafica.14br@gmail.com</span></div>
 <div class="contact"><svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5h.01"/></svg><span><b>Instagram:</b><br>@grafica_14</span></div>
 <div class="contact"><svg viewBox="0 0 24 24"><path d="M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 21l2-5.3A8.4 8.4 0 1 1 21 11.5Z"/><path d="M9 9c1 3 3 5 6 6"/></svg><span><b>WhatsApp:</b><br>(92) 98101-8262</span></div>
 <div class="contact"><svg viewBox="0 0 24 24"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg><span><b>Endereço:</b><br>Avenida Duque de Caxias, 1842<br>Praça 14 de Janeiro - Manaus/AM</span></div>
 </div></footer>
 </article>`;
 }
$('print').addEventListener('click',()=>{buildPrintDocument();window.print()});
$('payment').addEventListener('change',calc);
if(!db.materials.length)db.materials=defaults.materials;if(!db.printers.length)db.printers=defaults.printers;
settingsToUI();renderLists();calc();persist();
