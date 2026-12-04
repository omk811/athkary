'use strict';
const $=(selector)=>document.querySelector(selector);
const make=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=String(text);return el};
const normalize=value=>String(value??'').normalize('NFKC').replace(/[\u064B-\u065F\u0670ـ]/g,'').replace(/[إأآ]/g,'ا').replace(/ى/g,'ي').toLowerCase();
const arabicNumber=n=>new Intl.NumberFormat('ar-OM').format(n);
const SECTIONS=[
{id:'morning',name:'أذكار الصباح',icon:'☀',hint:'بداية اليوم',index:[26]},
{id:'evening',name:'أذكار المساء',icon:'☾',hint:'سكينة المساء',index:[27]},
{id:'sleep',name:'النوم والاستيقاظ',icon:'◷',hint:'الليل والفجر',index:[0,28,29,30,31]},
{id:'prayer',name:'الصلاة والوتر',icon:'۞',hint:'أذكار الصلاة',range:[[15,25],[32,33]]},
{id:'mosque',name:'المسجد والأذان',icon:'▣',hint:'الأذان والمسجد',range:[[11,14]]},
{id:'hygiene',name:'الوضوء والطهارة',icon:'◈',hint:'الوضوء والخلاء',range:[[5,8]]},
{id:'clothing',name:'اللباس',icon:'❁',hint:'لبس الثوب',range:[[1,4]]},
{id:'house',name:'المنزل',icon:'⌂',hint:'الدخول والخروج',index:[9,10]},
{id:'hardships',name:'الهموم والشدائد',icon:'✦',hint:'الكرب والمخاوف',range:[[34,46]],index:[128]},
{id:'health',name:'المرض والعافية',icon:'✚',hint:'الدعاء للمريض',index:[48,49,50,51,124,125,126]},
{id:'bereavement',name:'الوفاة والتعزية',icon:'❦',hint:'المصيبة والدعاء',range:[[52,60]]},
{id:'nature',name:'الطقس والهلال',icon:'☁',hint:'المطر والريح',range:[[61,67]]},
{id:'fasting',name:'الصوم والإفطار',icon:'☽',hint:'الصيام',index:[68,73,74,75]},
{id:'food',name:'الطعام والشراب',icon:'♧',hint:'قبل الطعام وبعده',range:[[69,72]],index:[127]},
{id:'social',name:'المناسبات والآداب',icon:'♡',hint:'التعامل والمعاشرة',index:[47,76,77,78,79,80,81,82,83,84,85,86,87,88,89,90,91,92,93,94,106,107,108,109,110,111,112,113,114,122,123,132]},
{id:'travel',name:'السفر والركوب',icon:'✈',hint:'السفر والعودة',range:[[95,105]]},
{id:'hajj',name:'الحج والعمرة',icon:'۞',hint:'المناسك',range:[[115,121]]},
{id:'remembrance',name:'الذكر والاستغفار',icon:'✧',hint:'فضائل الذكر',range:[[129,131]]},
{id:'jawami',name:'جوامع دعاء النبي ﷺ',icon:'❋',hint:'خمسون دعاءً'}
];
const expandedSection=section=>new Set([...(section.index||[]),...(section.range||[]).flatMap(([from,to])=>Array.from({length:to-from+1},(_,i)=>from+i))]);
let chapters=[],prayers=[],jawami=[],active='home',chapterFilter='all',filter='',fontScale=+(localStorage.getItem('athkary-v4-font')||1),showGuidance=false;
function getCategory(chapterIndex){
 if(chapterIndex===null||chapterIndex===undefined)return 'jawami';
 const found=SECTIONS.find(group=>group.id!=='jawami'&&expandedSection(group).has(chapterIndex));
 return found?.id||'social';
}
function isGuidance(body,chapter){
 const t=String(body||'').trim();
 // Narrative instructions and hadith descriptions remain present as separate guidance,
 // never silently omitted or paraphrased.
 if(chapter===25)return false;
 if([50,107,131,132].includes(chapter))return true;
 if(/^(?:عَنْ |عَنِ |عَن |كَانَ |كَانَتْ |قَالَ |قَالَتْ |مَنْ قَالَ |مَا مِنْ |إِذَا كَانَ |إِذَا دَخَلَ |إِذَا سَمِعَ)/.test(t))return true;
 return false;
}
function displayText(item){
 if(item.chapter===25){const src=String(item.body||'');const marker='(اللَّهُمَّ إِنِّي أَسْتَخِيرُكَ';const start=src.indexOf(marker);if(start>=0){const end=src.lastIndexOf(')');return src.slice(start+1,end>start?end:undefined)}}
 return item.body;
}
function sectionEntries(id){
 if(id==='jawami')return jawami;
 return prayers.filter(p=>p.section===id);
}
function getCount(entry){
 try{return Math.max(0,Number(localStorage.getItem('athkary-v4:'+localDay()+':'+entry.id)||0))}catch{return 0}
}
function localDay(){const date=new Date();return [date.getFullYear(),date.getMonth()+1,date.getDate()].join('-')}
function setCount(entry,next){
 try{localStorage.setItem('athkary-v4:'+localDay()+':'+entry.id,String(Math.max(0,next)))}catch{}
 renderReader();
}
function blockTitle(item){return item.chapterTitle||item.title||'دعاء مأثور'}
function entryMatches(p,q){if(!q)return true;return normalize([p.body,blockTitle(p),p.reference,p.footnote].join(' ')).includes(normalize(q))}
function progress(visible){
 const countables=visible.filter(p=>!p.guidance);const completed=countables.filter(p=>getCount(p)>0).length;
 $('#progress-label').textContent='قُرئ اليوم '+arabicNumber(completed)+' من '+arabicNumber(countables.length)+' ذكرًا';
 $('#meter-fill').style.width=(countables.length?100*completed/countables.length:0)+'%';
}
function showHome(){
 active='home';$('#home-view').hidden=false;$('#reader-view').hidden=true;$('#hero').hidden=false;
 $('#sidebar').classList.remove('open');$('#menu-toggle').setAttribute('aria-expanded','false');
 document.querySelectorAll('.side-link').forEach(b=>b.classList.remove('active'));
}
function openSection(id,chapter='all'){
 if(id!=='search'&&!SECTIONS.some(x=>x.id===id))id='home';
 if(id==='home'){showHome();return}
 active=id;chapterFilter=chapter;filter='';
 $('#home-view').hidden=true;$('#reader-view').hidden=false;$('#hero').hidden=true;
 $('#reader-search').value='';$('#sidebar').classList.remove('open');$('#menu-toggle').setAttribute('aria-expanded','false');
 const sec=SECTIONS.find(x=>x.id===id);
 $('#reader-title').textContent=id==='search'?'نتائج البحث':sec.name;
 $('#reader-overline').textContent=id==='jawami'?'من جوامع دعاء النبي ﷺ':id==='search'?'البحث في حصن المسلم':'حصن المسلم من أذكار الكتاب والسنة';
 $('#reader-subtitle').textContent=id==='jawami'?'خمسون دعاءً من الكتيب الأصلي مع الهوامش والتخريج.':id==='search'?'ابحث في النصوص والأبواب والمراجع.':'كل صيغة محفوظة في بابها الأصلي، مع عدد التكرار ومرجع الحديث.';
 document.querySelectorAll('.side-link').forEach(b=>b.classList.toggle('active',b.dataset.id===id));
 renderChapters();renderReader();window.scrollTo({top:0,behavior:'auto'});
}
function updateRoute(){
 const raw=decodeURIComponent(location.hash.slice(1)||'home');
 const parts=raw.split('/');
 if(parts[0]==='search')openSection('search');
 else openSection(parts[0],parts[1]==='chapter'?parts[2]||'all':'all');
}
function go(id){if(location.hash==='#'+id){openSection(id)}else location.hash=id}
function renderNav(){
 const holder=$('#side-list');holder.replaceChildren();
 for(const group of SECTIONS){
  const b=make('button','side-link');b.type='button';b.dataset.id=group.id;
  const mark=make('span','',group.icon);mark.setAttribute('aria-hidden','true');
  b.append(mark,make('span','',group.name));b.addEventListener('click',()=>go(group.id));holder.append(b);
 }
 const grid=$('#category-grid');grid.replaceChildren();
 for(const group of SECTIONS.filter(x=>!['morning','evening','jawami'].includes(x.id))){
  const count=sectionEntries(group.id).filter(x=>!x.guidance).length;
  const card=make('button','browse-card');card.type='button';
  card.append(make('span','browse-icon',group.icon),make('strong','browse-name',group.name),make('span','browse-count',arabicNumber(count)+' ذكرًا • '+group.hint));
  card.addEventListener('click',()=>go(group.id));grid.append(card)
 }
 $('#morning-total').textContent=arabicNumber(sectionEntries('morning').filter(x=>!x.guidance).length);
 $('#evening-total').textContent=arabicNumber(sectionEntries('evening').filter(x=>!x.guidance).length);
}
function renderChapters(){
 const parent=$('#chapter-pills');parent.replaceChildren();
 if(active==='jawami'||active==='search')return;
 const available=[...new Map(sectionEntries(active).map(p=>[p.chapter,String(p.chapterTitle)])).entries()];
 if(available.length<=1)return;
 for(const [key,title] of [['all','جميع أبواب القسم'],...available]){
  const b=make('button','chapter-pill'+(String(key)===chapterFilter?' active':''),title);
  b.type='button';b.addEventListener('click',()=>{chapterFilter=String(key);renderChapters();renderReader()});parent.append(b)
 }
}
function renderReader(){
 if(active==='home')return;
 let entries=active==='search'?prayers.concat(jawami):sectionEntries(active);
 entries=entries.filter(p=>(showGuidance||!p.guidance)&&(chapterFilter==='all'||String(p.chapter)===chapterFilter)&&entryMatches(p,filter));
 progress(entries);
 const parent=$('#reader-list');parent.replaceChildren();
 if(!entries.length){parent.append(make('p','empty-message','لم أجد أدعية مطابقة. جرّب كلمة أخرى أو غيّر خيارات العرض.'));return}
 const frag=document.createDocumentFragment();
 entries.forEach((p,i)=>{
  const card=make('article','dua-card'+(p.guidance?' guide':''));card.dataset.record=p.id;
  const head=make('div','dua-top'),meta=make('div','meta');
  meta.append(make('span','dua-seq',arabicNumber(i+1)),make('span','dua-title',blockTitle(p)));
  head.append(meta,make('span','dua-tag',p.guidance?'إرشاد من المصدر':'ذكر مأثور'));
  const text=make('p','dua-text',displayText(p));text.dir='rtl';text.style.fontSize=p.guidance?'':('calc(var(--prayer-size) * '+fontScale+')');
  const source=make('div','dua-reference');source.append(make('b','',p.jawami?'الهامش والتخريج: ':'المصدر والتخريج: '),document.createTextNode(p.jawami?(p.footnote||'من جوامع دعاء النبي ﷺ'):('حصن المسلم — '+p.reference)));
  card.append(head,text,source);
  if(p.chapter===25){card.append(make('div','dua-footnote','طريقة الاستخارة الواردة في المصدر: يصلي ركعتين من غير الفريضة، ثم يدعو بهذا الدعاء ويسمّي حاجته.'))}
  if(p.jawami){card.append(make('div','dua-footnote','«من جوامع دعاء النبي ﷺ» • الصفحة '+arabicNumber(p.page)))}
  if(!p.guidance){
   const controls=make('div','dua-actions'),num=make('span','count-number',arabicNumber(getCount(p)));
   const plus=make('button','count-button','قرأت الذكر +');plus.type='button';plus.addEventListener('click',()=>setCount(p,getCount(p)+1));
   const reset=make('button','reset-button','↺');reset.type='button';reset.setAttribute('aria-label','إعادة العداد');reset.addEventListener('click',()=>setCount(p,0));
   controls.append(num,plus,reset,make('span','count-target',p.count>1?'العدد الوارد: '+arabicNumber(p.count):'متابعة القراءة'));
   card.append(controls)
  }
  frag.append(card)
 });parent.append(frag);
}
async function begin(){
 try{
  const [hisnResponse,jawamiResponse]=await Promise.all([fetch('./data/hisn.json'),fetch('./data/jawami.json')]);
  if(!hisnResponse.ok||!jawamiResponse.ok)throw new Error('تعذّر تحميل كتب الأذكار');
  const hisn=await hisnResponse.json(),jawamiBook=await jawamiResponse.json();
  if(hisn.chapters.length!==133)throw new Error('فهرس حصن المسلم غير مكتمل');
  chapters=hisn.chapters;
  prayers=chapters.flatMap(ch=>ch.items.map(item=>({
    id:item.id,body:item.body,chapter:ch.chapter,chapterTitle:ch.title,
    section:getCategory(ch.chapter),reference:item.reference,count:item.count||1,
    guidance:isGuidance(item.body,ch.chapter),jawami:false
  })));
  jawami=jawamiBook.entries.map(item=>({
    id:item.id,body:item.body,title:item.title,reference:'',count:1,
    guidance:false,jawami:true,page:item.page,footnote:item.footnote,chapter:null,section:'jawami'
  }));
  if(prayers.length!==302||jawami.length!==50)throw new Error('محتوى الأذكار غير مكتمل');
  renderNav();updateRoute();
 }catch(error){
  $('#category-grid').replaceChildren(make('p','empty-message','تعذر تحميل الأذكار. يرجى تحديث الصفحة. '+error.message));
  console.error('Athkary content:',error);
 }
}
document.querySelectorAll('[data-open]').forEach(button=>button.addEventListener('click',()=>go(button.dataset.open)));
$('#go-back').addEventListener('click',()=>go('home'));
$('#reader-search').addEventListener('input',e=>{filter=e.target.value;renderReader()});
function runGlobalSearch(){
 const query=$('#global-search').value.trim();
 if(!query)return;
 filter=query;chapterFilter='all';history.replaceState(null,'','#search');
 openSection('search');filter=query;$('#reader-search').value=query;renderReader();$('#reader-search').focus();
}
$('#start-search').addEventListener('click',runGlobalSearch);
$('#global-search').addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();runGlobalSearch()}});
$('#font-increase').addEventListener('click',()=>{fontScale=Math.min(1.55,+(fontScale+.1).toFixed(2));localStorage.setItem('athkary-v4-font',String(fontScale));renderReader()});
$('#font-decrease').addEventListener('click',()=>{fontScale=Math.max(.8,+(fontScale-.1).toFixed(2));localStorage.setItem('athkary-v4-font',String(fontScale));renderReader()});
$('#guidance-toggle').addEventListener('change',e=>{showGuidance=e.target.checked;renderReader()});
$('#menu-toggle').addEventListener('click',()=>{const visible=$('#sidebar').classList.toggle('open');$('#menu-toggle').setAttribute('aria-expanded',String(visible))});
window.addEventListener('hashchange',updateRoute);
begin();
