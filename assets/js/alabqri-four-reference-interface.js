/* ALABQRI Four-Reference Interface Enhancements — preserve existing app behavior */
(function(){
 'use strict';
 const navLabels={
  home:'الرئيسية',qualifications:'المؤهلات والاعتمادات',doors:'الدبلومات الرسمية المعتمدة',
  courses:'العلوم والدورات المساعدة',articles:'مكتبة وأبحاث العبقري',
  matrix:'مرصد العبقري للإتزان الشامل',azkar:'مجلس العبقري للذكر والتسبيح',contact:'التواصل والخدمات'
 };
 function enhance(){
  const nav=document.querySelector('body>header .main-tabs-nav');
  if(nav){nav.setAttribute('aria-label','التنقل الرئيسي — ثمانية أبواب معرفية');nav.classList.add('abq-ornate-primary-nav');}
  const main=document.querySelector('main.main-tabs-content');
  if(main) main.classList.add('abq-content-stage');
  Object.entries(navLabels).forEach(([id,label])=>{
   const section=document.getElementById(id);
   if(!section)return;
   section.classList.add('abq-reference-page','abq-page-'+id);
   if(id!=='home' && id!=='azkar' && !section.querySelector(':scope > .abq-section-title-plate')){
    const plate=document.createElement('div');plate.className='abq-section-title-plate';plate.textContent=label;
    section.insertBefore(plate,section.firstElementChild);
   }
  });
  const azkar=document.getElementById('azkar-app');
  if(azkar) azkar.classList.add('abq-emerald-council');
  const articles=document.getElementById('abq-articles-list');
  if(articles) articles.setAttribute('aria-label','بطاقات المقالات والأبحاث');
  document.querySelectorAll('.main-tabs-nav .nav-btn').forEach(btn=>{
   btn.addEventListener('click',()=>{document.querySelectorAll('.main-tabs-nav .nav-btn').forEach(x=>x.classList.remove('abq-nav-pressed'));btn.classList.add('abq-nav-pressed');},{passive:true});
  });
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',enhance,{once:true});else enhance();
})();

/* Direct-link integrity: the URL hash is authoritative on initial load.
   This runs after the legacy tab controllers' DOMContentLoaded handlers so
   a stale saved/active "home" button cannot override #articles or another tab. */
(function(){
 'use strict';
 const ids=['home','qualifications','doors','courses','articles','matrix','azkar','contact'];
 let queued=false;
 function syncHashTab(){
  const params=new URLSearchParams(window.location.search);\n  const id=(params.get('tab')|| (window.location.hash||'').slice(1));
  if(!ids.includes(id)) return;
  if(typeof window.switchTab==='function') window.switchTab(id,true);
  if(typeof window.abqShowMainTab==='function') window.abqShowMainTab(id);
  const host=document.querySelector('.main-tabs-content');
  if(host){
   host.querySelectorAll(':scope > section.tab-content').forEach(function(section){
    const active=section.id===id;
    section.classList.toggle('tab-active',active);
    section.style.setProperty('display',active?'block':'none','important');
    section.style.setProperty('visibility',active?'visible':'hidden','important');
    section.setAttribute('aria-hidden',active?'false':'true');
   });
  }
  document.querySelectorAll('.main-tabs-nav .nav-btn').forEach(function(btn){
   const match=(btn.getAttribute('onclick')||'').match(/switchTab\\(['"]([^'"]+)['"]\\)/);
   const active=!!match&&match[1]===id;
   btn.classList.toggle('active',active);
   btn.setAttribute('aria-selected',active?'true':'false');
  });
  window.scrollTo({top:0,left:0,behavior:'auto'});
 }
 function queueSync(){
  if(queued)return;
  queued=true;
  requestAnimationFrame(function(){
   requestAnimationFrame(function(){
    queued=false;
    syncHashTab();
   });
  });
 }
 if(document.readyState==='loading'){
  document.addEventListener('DOMContentLoaded',queueSync,{once:true});
 }else{
  queueSync();
 }
 window.addEventListener('hashchange',queueSync);
 window.addEventListener('pageshow',queueSync);
})();
