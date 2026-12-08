(() => {
'use strict';
const KEY='amar-songroho-v1';
const DEFAULT_CAT='সাধারণ';
const $=id=>document.getElementById(id);
let db=load();
let filter={cat:'all',fav:false,q:''};
let editingId=null;

function load(){
 try{
  const d=JSON.parse(localStorage.getItem(KEY));
  if(d&&Array.isArray(d.notes)&&Array.isArray(d.cats))return d;
 }catch(e){}
 return{notes:[],cats:[DEFAULT_CAT,'ডায়েরি','ধারণা','কাজ']};
}
function save(){
 try{localStorage.setItem(KEY,JSON.stringify(db));}
 catch(e){toast('সংরক্ষণ করা যায়নি। ফোনের স্টোরেজ পরীক্ষা করুন');}
}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=t=>new Date(t).toLocaleDateString('bn-BD',{day:'numeric',month:'long',year:'numeric'});
function toast(msg){
 const t=$('toast');t.textContent=msg;t.classList.add('show');
 clearTimeout(toast.t);
 toast.t=setTimeout(()=>t.classList.remove('show'),2400);
}
function renderChips(){
 const items=[['all','সব'],['fav','★ প্রিয়'],...db.cats.map(c=>[c,c])];
 $('chips').innerHTML=items.map(([v,label])=>{
 const on=v==='fav'?filter.fav:(!filter.fav&&filter.cat===v);
 return `<button class="chip${on?' on':''}" data-v="${esc(v)}">${esc(label)}</button>`;
 }).join('');
}
function renderList(){
 const q=filter.q.trim().toLowerCase();
 const rows=db.notes.filter(n=>(filter.fav?n.fav:(filter.cat==='all'||n.cat===filter.cat)))
 .filter(n=>!q||(n.title+' '+n.body+' '+n.cat).toLowerCase().includes(q))
 .sort((a,b)=>b.updated-a.updated);
 if(!rows.length){
 $('list').innerHTML=db.notes.length?
 '<div class="empty"><b>কিছু পাওয়া যায়নি</b>অন্য শব্দ বা ক্যাটাগরি দিয়ে খুঁজুন।</div>':
 '<div class="empty"><b>এখনো কোনো লেখা নেই</b>নিচের ＋ বোতামে চেপে প্রথম লেখাটি সংরক্ষণ করুন।</div>';
 return;
 }
 $('list').innerHTML=rows.map(n=>`
 <article class="note${n.fav?' fav':''}" data-id="${esc(n.id)}">
 <div class="note-head">
 <h3>${esc(n.title||'শিরোনামহীন')}</h3>
 <button class="star${n.fav?' on':''}" data-star="${esc(n.id)}" aria-label="প্রিয়">${n.fav?'★':'☆'}</button>
 </div>
 <p>${esc(n.body)}</p>
 <div class="meta"><span class="tag">${esc(n.cat)}</span><span>${fmt(n.updated)}</span></div>
 </article>`).join('');
}
function renderCatSelect(sel){
 $('fCat').innerHTML=db.cats.map(c=>`<option${c===sel?' selected':''}>${esc(c)}</option>`).join('');
}
function renderCatList(){
 $('catList').innerHTML=db.cats.map(c=>`
 <li><span>${esc(c)}</span>${c===DEFAULT_CAT?'':`<button data-delcat="${esc(c)}">মুছুন</button>`}</li>`).join('');
}
const refresh=()=>{renderChips();renderList();};
const open=id=>{$(id).hidden=false;};
const close=id=>{$(id).hidden=true;};

document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>close(b.dataset.close));
document.querySelectorAll('.sheet-wrap').forEach(w=>w.addEventListener('click',e=>{if(e.target===w)w.hidden=true;}));

function openEditor(id){
 editingId=id||null;
 const n=db.notes.find(x=>x.id===id);
 $('editorTitle').textContent=n?'লেখা সম্পাদনা':'নতুন লেখা';
 $('fTitle').value=n?n.title:'';
 $('fBody').value=n?n.body:'';
 renderCatSelect(n?n.cat:(db.cats.includes(filter.cat)?filter.cat:DEFAULT_CAT));
 $('delBtn').hidden=!n;
 open('editorWrap');
 setTimeout(()=>(n?$('fBody'):$('fTitle')).focus(),50);
}
$('saveBtn').onclick=()=>{
 const title=$('fTitle').value.trim(),body=$('fBody').value.trim();
 if(!title&&!body)return toast('শিরোনাম বা লেখা কিছু একটা দিন');
 const now=Date.now(),cat=$('fCat').value;
 if(editingId){
 const n=db.notes.find(x=>x.id===editingId);
 if(!n)return toast('লেখাটি খুঁজে পাওয়া যায়নি');
 Object.assign(n,{title,body,cat,updated:now});
 }else{
 db.notes.push({id:'n'+now+Math.random().toString(36).slice(2,6),title,body,cat,fav:false,created:now,updated:now});
 }
 save();close('editorWrap');refresh();toast('সংরক্ষণ হয়েছে');
};
$('delBtn').onclick=()=>{
 if(!confirm('এই লেখাটি মুছে ফেলবেন?'))return;
 db.notes=db.notes.filter(x=>x.id!==editingId);
 save();close('editorWrap');refresh();toast('মুছে ফেলা হয়েছে');
};
$('addBtn').onclick=()=>openEditor();
$('openSettings').onclick=()=>{renderCatList();open('settingsWrap');};
$('search').oninput=e=>{filter.q=e.target.value;renderList();};

$('list').onclick=e=>{
 const star=e.target.closest('[data-star]');
 if(star){
 const n=db.notes.find(x=>x.id===star.dataset.star);
 if(!n)return;
 n.fav=!n.fav;save();renderList();
 return toast(n.fav?'প্রিয়তে যোগ হয়েছে':'প্রিয় থেকে সরানো হয়েছে');
 }
 const card=e.target.closest('.note');
 if(card)openEditor(card.dataset.id);
};
$('chips').onclick=e=>{
 const c=e.target.closest('.chip');if(!c)return;
 const v=c.dataset.v;
 if(v==='fav')filter.fav=true;
 else{filter.fav=false;filter.cat=v;}
 refresh();
};
$('addCat').onclick=()=>{
 const name=$('newCat').value.trim();
 if(!name)return toast('ক্যাটাগরির নাম লিখুন');
 if(db.cats.includes(name))return toast('এই ক্যাটাগরি আগেই আছে');
 db.cats.push(name);$('newCat').value='';
 save();renderCatList();refresh();toast('ক্যাটাগরি যোগ হয়েছে');
};
$('catList').onclick=e=>{
 const c=e.target.dataset.delcat;if(!c)return;
 if(!confirm(`"${c}" মুছলে এর লেখাগুলো "${DEFAULT_CAT}" ক্যাটাগরিতে যাবে। চালিয়ে যাবেন?`))return;
 db.cats=db.cats.filter(x=>x!==c);
 db.notes.forEach(n=>{if(n.cat===c)n.cat=DEFAULT_CAT;});
 if(filter.cat===c)filter.cat='all';
 save();renderCatList();refresh();
};

const backupText=()=>JSON.stringify({app:'amar-songroho',version:1,exportedAt:new Date().toISOString(),...db},null,2);
$('backupBtn').onclick=()=>{
 const blob=new Blob([backupText()],{type:'application/json'});
 const a=document.createElement('a');
 a.href=URL.createObjectURL(blob);
 a.download='amar-songroho-backup-'+new Date().toISOString().slice(0,10)+'.json';
 document.body.appendChild(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(a.href),2000);
 toast('ব্যাকআপ ফাইল তৈরি হয়েছে');
};
$('copyBtn').onclick=async()=>{
 try{
 await navigator.clipboard.writeText(backupText());
 toast('ব্যাকআপ কপি হয়েছে');
 }catch(e){
 $('pasteBox').value=backupText();$('pasteBox').select();
 toast('নিচের বক্সের লেখা কপি করে রাখুন');
 }
};
function restore(text){
 let d;
 try{d=JSON.parse(text);}catch(e){return toast('ব্যাকআপ ফাইলটি সঠিক নয়');}
 if(!d||!Array.isArray(d.notes)||!Array.isArray(d.cats))return toast('এটি আমার সংগ্রহের ব্যাকআপ নয়');
 if(!confirm(`${d.notes.length}টি লেখা পাওয়া গেছে। রিস্টোর করলে এখনকার সব লেখা বদলে যাবে। চালিয়ে যাবেন?`))return;
 const cats=d.cats.filter(c=>typeof c==='string');
 if(!cats.includes(DEFAULT_CAT))cats.unshift(DEFAULT_CAT);
 db={
 cats,
 notes:d.notes.map((n,i)=>({
 id:n.id||'r'+Date.now()+i,
 title:String(n.title||''),body:String(n.body||''),
 cat:cats.includes(n.cat)?n.cat:DEFAULT_CAT,
 fav:!!n.fav,created:n.created||Date.now(),updated:n.updated||Date.now()
 }))
 };
 save();filter={cat:'all',fav:false,q:''};$('search').value='';
 renderCatList();refresh();close('settingsWrap');toast('রিস্টোর সম্পন্ন হয়েছে');
}
$('restoreBtn').onclick=()=>$('restoreFile').click();
$('restoreFile').onchange=e=>{
 const f=e.target.files[0];if(!f)return;
 const r=new FileReader();
 r.onload=()=>restore(r.result);
 r.readAsText(f);e.target.value='';
};
$('pasteRestore').onclick=()=>$('pasteBox').value.trim()?restore($('pasteBox').value):toast('আগে ব্যাকআপ পেস্ট করুন');
refresh();
})();
