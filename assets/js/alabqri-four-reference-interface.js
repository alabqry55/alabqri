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
