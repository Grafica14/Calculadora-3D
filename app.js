const $=id=>document.getElementById(id);
const defaults={
 materials:[{id:'m1',name:'PETG',price:80},{id:'m2',name:'PLA Silk',price:100}],
 printers:[{id:'p1',name:'Anycubic Kobra X',value:3500,life:6000}],
 finishes:[{id:'f1',name:'Tinta acrílica',price:15,pack:100,unit:'ml'}],
 expenses:[{id:'e1',name:'Despesas gerais',value:300}],
 settings:{watts:150,minutes:240,tariff:1,laborMinutes:20,laborRate:30,productive:200,profit:40,grams:100,finishUsed:5}
};
let db;
try{db=JSON.parse(localStorage.getItem('grafica14-calculadora-v2'))||structuredClone(defaults)}catch(e){db=JSON.parse(JSON.stringify(defaults))}
const num=(v)=>Math.max(0,Number(v)||0);
const money=v=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(v);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
function persist(){localStorage.setItem('grafica14-calculadora-v2',JSON.stringify(db));$('saveNote').textContent='Alterações salvas neste navegador.'}
function selected(arr,id){return arr.find(x=>x.id===id)||arr[0]}
function fillSelect(id,arr,label){const el=$(id),old=el.value;el.innerHTML=arr.map(x=>`<option value="${x.id}">${esc(label(x))}</option>`).join('');if(arr.some(x=>x.id===old))el.value=old}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function render(){
 fillSelect('material',db.materials,x=>`${x.name} — ${money(x.price)}/kg`);
 fillSelect('printer',db.printers,x=>x.name);
 fillSelect('finishSelect',db.finishes,x=>`${x.name} (${money(x.price)}/${x.pack}${x.unit})`);
 $('materialList').innerHTML=db.materials.map(x=>`<div class="item" data-id="${x.id}"><div><strong>${esc(x.name)}</strong><small>${money(x.price)} por kg</small></div><div class="actions"><button data-action="edit-material">Editar</button><button class="danger" data-action="delete-material">Excluir</button></div></div>`).join('')||'<p class="hint">Nenhum material cadastrado.</p>';
 $('printerList').innerHTML=db.printers.map(x=>`<div class="item" data-id="${x.id}"><div><strong>${esc(x.name)}</strong><small>${money(x.value)} · vida útil ${x.life} h</small></div><div class="actions"><button data-action="edit-printer">Editar</button><button class="danger" data-action="delete-printer">Excluir</button></div></div>`).join('')||'<p class="hint">Nenhuma impressora cadastrada.</p>';
 $('finishList').innerHTML=db.finishes.map(x=>`<div class="item" data-id="${x.id}"><div><strong>${esc(x.name)}</strong><small>${money(x.price)} por ${x.pack} ${esc(x.unit)}</small></div><div class="actions"><button data-action="edit-finish">Editar</button><button class="danger" data-action="delete-finish">Excluir</button></div></div>`).join('')||'<p class="hint">Nenhum insumo cadastrado.</p>';
 $('expenseList').innerHTML=db.expenses.map(x=>`<div class="item" data-id="${x.id}"><div><strong>${esc(x.name)}</strong><small>${money(x.value)} / mês</small></div><div class="actions"><button data-action="edit-expense">Editar</button><button class="danger" data-action="delete-expense">Excluir</button></div></div>`).join('')||'<p class="hint">Nenhuma despesa cadastrada.</p>';
 const total=db.expenses.reduce((s,x)=>s+num(x.value),0);$('fixed').value=total.toFixed(2);$('expenseTotal').textContent=money(total);
 const p=selected(db.printers,$('printer').value);if(p){$('printerValue').value=p.value;$('life').value=p.life}
 syncSettings();calc();
}
function syncSettings(){const s=db.settings;for(const id of ['watts','minutes','tariff','laborMinutes','laborRate','productive','profit','grams','finishUsed'])$(id).value=s[id]}
function saveSettings(){for(const id of ['watts','minutes','tariff','laborMinutes','laborRate','productive','profit','grams','finishUsed'])db.settings[id]=num($(id).value);persist()}
function calc(){
 const mat=selected(db.materials,$('material').value),fin=selected(db.finishes,$('finishSelect').value),printer=selected(db.printers,$('printer').value);
 const filament=(mat?num(mat.price):0)*num($('grams').value)/1000;
 const energy=num($('watts').value)/1000*(num($('minutes').value)/60)*num($('tariff').value);
 const depreciation=(printer?num(printer.value):num($('printerValue').value))/Math.max(1,printer?num(printer.life):num($('life').value))*(num($('minutes').value)/60);
 const labor=num($('laborMinutes').value)/60*num($('laborRate').value);
 const finish=fin?num(fin.price)/Math.max(.0001,num(fin.pack))*num($('finishUsed').value):0;
 const fixed=db.expenses.reduce((s,x)=>s+num(x.value),0),overhead=fixed/Math.max(1,num($('productive').value))*(num($('minutes').value)/60);
 const cost=filament+energy+depreciation+labor+finish+overhead,unit=cost*(1+num($('profit').value)/100);
 const qty=Math.max(1,num($('quantity').value)),subtotal=unit*qty,final=subtotal*(1+num($('payment').value)/100);
 $('cost').textContent=money(cost);$('sale').textContent=money(unit);
 $('quote').innerHTML=`<strong>${esc($('piece').value||'Produto')}</strong><br>Quantidade: ${qty}<br>Material: ${esc(mat?.name||'—')}<br>Impressora: ${esc(printer?.name||'—')}<br>Valor unitário: ${money(unit)}<br>Subtotal: ${money(subtotal)}<br>${num($('payment').value)?`Acréscimo cartão (${num($('payment').value)}%): ${money(final-subtotal)}<br>`:''}<strong>Total: ${money(final)}</strong><br>Cliente: ${esc($('client').value||'—')}<br>WhatsApp: ${esc($('phone').value||'—')}<br>Prazo: ${esc($('deadline').value||'A combinar')}<br>Pagamento: ${$('payment').selectedOptions[0].text}<br>Observações: ${esc($('notes').value||'—')}`;
}
function addRecord(type,record){db[type].push({...record,id:uid()});persist();render()}
function handleList(e,type,fields,title){
 const btn=e.target.closest('button[data-action]');if(!btn)return;const id=btn.closest('.item').dataset.id,item=db[type].find(x=>x.id===id);if(!item)return;
 const action=btn.dataset.action;
 if(action.startsWith('delete-')){if(db[type].length===1){alert('Mantenha pelo menos um cadastro nesta lista.');return}if(confirm(`Excluir "${item.name}"?`)){db[type]=db[type].filter(x=>x.id!==id);persist();render()}return}
 const values=fields.map(f=>{const v=prompt(f.label,item[f.key]);return v===null?null:(f.number?num(v):v.trim())});
 if(values.some(v=>v===null))return;
 fields.forEach((f,i)=>item[f.key]=values[i]);persist();render();
}
$('addMaterial').onclick=()=>{const name=$('newMaterialName').value.trim(),price=num($('newMaterialPrice').value);if(!name||!$('newMaterialPrice').value){alert('Informe nome e preço por kg.');return}addRecord('materials',{name,price});$('newMaterialName').value='';$('newMaterialPrice').value=''};
$('addPrinter').onclick=()=>{const name=$('newPrinterName').value.trim(),value=$('newPrinterValue').value,life=$('newPrinterLife').value;if(!name||value===''||life===''||num(life)<1){alert('Informe modelo, valor e vida útil.');return}addRecord('printers',{name,value:num(value),life:num(life)});$('newPrinterName').value=$('newPrinterValue').value=$('newPrinterLife').value=''};
$('addFinish').onclick=()=>{const name=$('newFinishName').value.trim(),price=$('newFinishPrice').value,pack=$('newFinishPack').value,unit=$('newFinishUnit').value.trim()||'un.';if(!name||price===''||pack===''||num(pack)<=0){alert('Informe descrição, preço e conteúdo da embalagem.');return}addRecord('finishes',{name,price:num(price),pack:num(pack),unit});$('newFinishName').value=$('newFinishPrice').value=$('newFinishPack').value=$('newFinishUnit').value=''};
$('addExpense').onclick=()=>{const name=$('newExpenseName').value.trim(),value=$('newExpenseValue').value;if(!name||value===''){alert('Informe descrição e valor mensal.');return}addRecord('expenses',{name,value:num(value)});$('newExpenseName').value=$('newExpenseValue').value=''};
$('materialList').addEventListener('click',e=>handleList(e,'materials',[{key:'name',label:'Nome do material'},{key:'price',label:'Preço por kg (R$)',number:true}]));
$('printerList').addEventListener('click',e=>handleList(e,'printers',[{key:'name',label:'Modelo'},{key:'value',label:'Valor de aquisição (R$)',number:true},{key:'life',label:'Vida útil (horas)',number:true}]));
$('finishList').addEventListener('click',e=>handleList(e,'finishes',[{key:'name',label:'Descrição'},{key:'price',label:'Preço da embalagem (R$)',number:true},{key:'pack',label:'Conteúdo da embalagem',number:true},{key:'unit',label:'Unidade'}]));
$('expenseList').addEventListener('click',e=>handleList(e,'expenses',[{key:'name',label:'Descrição'},{key:'value',label:'Valor mensal (R$)',number:true}]));
document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('.panel').forEach(p=>p.classList.add('hidden'));$(b.dataset.tab).classList.remove('hidden');document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('active',x===b))}));
document.querySelectorAll('input,select,textarea').forEach(el=>{if(!['newMaterialName','newMaterialPrice','newPrinterName','newPrinterValue','newPrinterLife','newFinishName','newFinishPrice','newFinishPack','newFinishUnit','newExpenseName','newExpenseValue'].includes(el.id)){el.addEventListener('input',()=>{if(['watts','minutes','tariff','laborMinutes','laborRate','productive','profit','grams','finishUsed'].includes(el.id))saveSettings();calc()});el.addEventListener('change',calc)}});
$('printer').addEventListener('change',()=>{const p=selected(db.printers,$('printer').value);if(p){$('printerValue').value=p.value;$('life').value=p.life}calc()});
['printerValue','life'].forEach(id=>$(id).addEventListener('input',()=>{const p=selected(db.printers,$('printer').value);if(p){p[id==='printerValue'?'value':'life']=num($(id).value);persist()}calc()}));
$('print').addEventListener('click',()=>window.print());
if(!db.materials?.length)db.materials=defaults.materials;if(!db.printers?.length)db.printers=defaults.printers;if(!db.finishes)db.finishes=defaults.finishes||[];if(!db.expenses)db.expenses=defaults.expenses;
render();persist();