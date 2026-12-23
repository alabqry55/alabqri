/* ALABQRI Reference Interface — visual structure and functional library controls */
(function(){
 'use strict';
 const ids=['home','qualifications','doors','courses','articles','matrix','azkar','contact'];
 const labels={
  home:'الرئيسية',qualifications:'المؤهلات والاعتمادات',doors:'الدبلومات الرسمية المعتمدة',
  courses:'العلوم والدورات المساعدة',articles:'مكتبة وأبحاث العبقري',
  matrix:'مرصد العبقري للإتزان الشامل',azkar:'مجلس العبقري للذكر والتسبيح',contact:'التواصل والخدمات'
 };
 const librarySections=[
  ['quran','01','📖','القرآن الكريم وعلومه','القراءات والتفسير والتدبر'],
  ['hadith','02','📜','الحديث الشريف وعلومه','السنة النبوية ومصطلح الحديث'],
  ['seerah-history','03','🕌','السيرة والتاريخ الإسلامي','السيرة النبوية والحضارة'],
  ['aqeedah-fiqh','04','⚖️','العقيدة والفقه والعلوم الشرعية','أصول الاعتقاد والفقه'],
  ['dhikr-balance','05','📿','الذكر والاتزان الإيماني','الأذكار والتحصينات والسكينة'],
  ['islamic-psychology-development','06','🧠','علم النفس الإسلامي والتنمية البشرية','النفس والسلوك وبناء الإنسان'],
  ['complementary-health','07','🌿','التنمية البشرية والطب التكميلي','التثقيف الصحي والممارسات التكميلية'],
  ['family-education','08','👨‍👩‍👧','الأسرة والتربية والعلاقات الإنسانية','الأسرة والتواصل والتربية'],
  ['research-studies','09','🔬','الأبحاث والدراسات','الدراسات والتحليل العلمي'],
  ['knowledge-thought','10','💡','المعرفة والفكر والثقافة','المعرفة العامة والفكر والثقافة']
 ];
 const aliases={
  'quran':['القرآن الكريم وعلومه'],
  'hadith':['الحديث الشريف وعلومه'],
  'seerah-history':['السيرة والتاريخ الإسلامي'],
  'aqeedah-fiqh':['العقيدة والفقه والعلوم الشرعية'],
  'dhikr-balance':['الأذكار والاتزان','الذكر والإتزان الإيماني','الذكر والاتزان الإيماني'],
  'islamic-psychology-development':['التنمية البشرية','علم النفس الإسلامي والتنمية البشرية'],
  'complementary-health':['التنمية البشرية والطب التكميلي','الطب التكميلي'],
  'family-education':['الأسرة والتربية والعلاقات الإنسانية'],
  'research-studies':['البحث العلمي','الأبحاث والدراسات'],
  'knowledge-thought':['موضوعات معرفية','المعرفة والفكر','المعرفة والفكر والثقافة']
 };
 let selected='all',searchTerm='';
 function norm(s){return String(s||'').replace(/[ًٌٍَُِّْـ]/g,'').replace(/[أإآ]/g,'ا').replace(/\s+/g,' ').trim().toLowerCase();}
 function decorate(){
  const nav=document.querySelector('body>header .main-tabs-nav');
  if(nav)nav.setAttribute('aria-label','التنقل الرئيسي — ثمانية أبواب معرفية');
  const main=document.querySelector('main.main-tabs-content');
  if(main)main.classList.add('abq-content-stage');
  ids.forEach(id=>{
   const section=document.getElementById(id);if(!section)return;
   section.classList.add('abq-reference-page','abq-page-'+id);
   if(id==='home'){
    const hero=section.querySelector('.abq-home-live-hero');
    if(hero)hero.classList.add('abq-reference-home-hero');
    return;
   }
   if(id==='articles'||id==='azkar')return;
   const hero=section.querySelector('.hero-bg');
   if(hero){
    hero.classList.add('abq-page-hero');
    hero.setAttribute('data-abq-page-hero',id);
   }else if(!section.querySelector(':scope > .abq-section-title-plate')){
    const plate=document.createElement('div');plate.className='abq-section-title-plate';plate.textContent=labels[id];section.insertBefore(plate,section.firstElementChild);
   }
  });
  const navButtons=document.querySelector('.main-tabs-nav');
  if(navButtons){
   navButtons.querySelectorAll('.nav-btn').forEach((btn,index)=>{
    btn.setAttribute('aria-label',labels[ids[index]]||btn.textContent.trim());
    btn.setAttribute('aria-controls',ids[index]||'');
   });
  }
  const azkar=document.getElementById('azkar-app');if(azkar)azkar.classList.add('abq-emerald-council');
 }
 function buildLibrary(){
  const section=document.getElementById('articles'),list=document.getElementById('abq-articles-list');
  if(!section||!list||section.querySelector('.abq-library-navigation'))return;
  const tools=document.createElement('section');tools.className='abq-library-navigation';tools.setAttribute('aria-label','التصنيفات والبحث في المكتبة');
  tools.innerHTML='<div class="abq-library-heading"><div><span class="abq-library-kicker">بوابة المعرفة المنظمة</span><h2>تصفّح مكتبة العبقري</h2><p>اختر أحد الأقسام العشرة، أو ابحث عن عنوان أو موضوع داخل المقالات والأبحاث.</p></div><div class="abq-library-seal">ALABQRI<span>LIBRARY</span></div></div>'+
   '<div class="abq-library-search-row"><label class="abq-library-search"><span>⌕</span><input type="search" id="abq-library-search" placeholder="ابحث في عناوين المقالات وملخصاتها..." autocomplete="off"></label><button type="button" class="abq-library-reset" id="abq-library-reset">عرض الكل</button><span class="abq-library-count" id="abq-library-count" aria-live="polite"></span></div>'+
   '<div class="abq-library-section-grid">'+librarySections.map(x=>'<button type="button" class="abq-library-section-card" data-library-section="'+x[0]+'"><span class="abq-library-number">'+x[1]+'</span><span class="abq-library-icon">'+x[2]+'</span><strong>'+x[3]+'</strong><small>'+x[4]+'</small><i>استعراض القسم ←</i></button>').join('')+'</div>';
  section.insertBefore(tools,list);
  tools.addEventListener('click',e=>{
   const card=e.target.closest('[data-library-section]');if(!card)return;
   selected=selected===card.dataset.librarySection?'all':card.dataset.librarySection;
   tools.querySelectorAll('.abq-library-section-card').forEach(b=>b.classList.toggle('is-selected',b.dataset.librarySection===selected));
   filterLibrary();
  });
  tools.querySelector('#abq-library-search').addEventListener('input',e=>{searchTerm=norm(e.target.value);filterLibrary();});
  tools.querySelector('#abq-library-reset').addEventListener('click',()=>{
   selected='all';searchTerm='';tools.querySelector('#abq-library-search').value='';
   tools.querySelectorAll('.abq-library-section-card').forEach(b=>b.classList.remove('is-selected'));filterLibrary();
  });
  // The legacy article-list node is replaced asynchronously by .abq-articles-library.
  // Observe the real renderer so the visual filter attaches after its cards exist.
  const observer=new MutationObserver(()=>window.requestAnimationFrame(filterLibrary));
  observer.observe(section,{childList:true,subtree:true});
 }
 function filterLibrary(){
  const list=document.querySelector('#articles .abq-articles-library .abq-articles-grid');
  if(!list)return;
  let shown=0;
  list.querySelectorAll('.abq-article-card').forEach(card=>{
   // The live renderer stores the section/category as the first metadata segment.
   // It does not emit the obsolete .abq-article-category class.
   const meta=card.querySelector('.abq-article-meta')?.textContent||'';
   const cat=norm(meta.split('•')[0]||'');
   const hay=norm(card.textContent);
   const sectionAliases=(aliases[selected]||[]).map(norm);
   const matchesSection=selected==='all'||Boolean(cat&&sectionAliases.some(alias=>alias===cat||cat.includes(alias)||alias.includes(cat)));
   const matchesSearch=!searchTerm||hay.includes(searchTerm);
   const visible=matchesSection&&matchesSearch;card.hidden=!visible;if(visible)shown++;
  });
  const count=document.getElementById('abq-library-count');if(count)count.textContent='المقالات الظاهرة: '+shown;
  const empty=document.getElementById('abq-articles-empty');
  if(empty)empty.classList.toggle('hidden',shown>0);
 }
 function hookRenderer(){
  if(typeof window.renderAbqArticles!=='function'||window.renderAbqArticles.__abqWrapped)return false;
  const original=window.renderAbqArticles;
  const wrapped=function(){const result=original.apply(this,arguments);window.requestAnimationFrame(filterLibrary);return result;};
  wrapped.__abqWrapped=true;window.renderAbqArticles=wrapped;
  return true;
 }
 function directTab(){
  const params=new URLSearchParams(location.search);
  const id=params.get('tab')||(location.hash||'').slice(1);
  if(!ids.includes(id))return;
  if(typeof window.switchTab==='function')window.switchTab(id,true);
  if(typeof window.abqShowMainTab==='function')window.abqShowMainTab(id);
  const host=document.querySelector('.main-tabs-content');
  if(host)host.querySelectorAll(':scope > section.tab-content').forEach(sec=>{
   const active=sec.id===id;sec.classList.toggle('tab-active',active);
   sec.style.setProperty('display',active?'block':'none','important');
   sec.style.setProperty('visibility',active?'visible':'hidden','important');
   sec.setAttribute('aria-hidden',active?'false':'true');
  });
  document.querySelectorAll('.main-tabs-nav .nav-btn').forEach(btn=>{
   const match=(btn.getAttribute('onclick')||'').match(/switchTab\(['"]([^'"]+)['"]\)/);
   const active=!!match&&match[1]===id;btn.classList.toggle('active',active);
   btn.setAttribute('aria-selected',active?'true':'false');
  });
 }
 function init(){
  decorate();buildLibrary();hookRenderer();
  if(typeof window.renderAbqArticles==='function')window.renderAbqArticles();
  directTab();
  window.addEventListener('hashchange',directTab);
  window.addEventListener('pageshow',directTab);
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();