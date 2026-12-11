(() => {
  "use strict";
  const initialized = new WeakSet();
  const css = `
    .abq-library-mode-nav{display:flex;gap:.65rem;flex-wrap:wrap;margin:1rem 0;padding:.65rem;border:2px solid #2563eb;border-radius:16px;background:#f8fafc}
    .abq-library-mode-nav button{flex:1 1 220px;padding:.85rem 1rem;border:1px solid #b88a2b;border-radius:12px;background:#fff;color:#173b2d;font:inherit;font-weight:800;cursor:pointer}
    .abq-library-mode-nav button[aria-pressed="true"]{background:#173b2d;color:#fff;border-color:#173b2d}
    .abq-books-panel{direction:rtl;text-align:right;margin:1rem 0;padding:1rem;border:2px solid #2563eb;border-radius:18px;background:#fff;color:#172033}
    .abq-books-panel[hidden]{display:none}
    .abq-books-toolbar{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:.65rem;margin:1rem 0}
    .abq-books-toolbar input,.abq-books-toolbar select,.abq-books-admin input,.abq-books-admin textarea,.abq-books-admin select{box-sizing:border-box;width:100%;min-width:0;padding:.75rem .85rem;border:1px solid #cbd5e1;border-radius:11px;background:#fff;color:#172033;font:inherit}
    .abq-books-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:1rem}
    .abq-book-card{display:flex;flex-direction:column;gap:.55rem;min-width:0;padding:1rem;border:1px solid #d6e0ec;border-radius:15px;background:#fff}
    .abq-book-cover{width:100%;height:220px;object-fit:contain;background:#f8fafc;border-radius:10px}
    .abq-book-actions{display:flex;gap:.5rem;flex-wrap:wrap;margin-top:auto}
    .abq-book-actions a,.abq-books-admin button{display:inline-flex;align-items:center;justify-content:center;padding:.65rem .85rem;border:1px solid #b88a2b;border-radius:10px;background:#173b2d;color:#fff;text-decoration:none;font:inherit;font-weight:700;cursor:pointer}
    .abq-books-note{padding:.8rem 1rem;border-right:3px solid #b88a2b;border-radius:8px;background:#fbfaf5;line-height:1.9}
    .abq-books-admin{margin:1.2rem 0;padding:1rem;border:2px solid #2563eb;border-radius:15px;background:#f8fafc}
    .abq-books-admin form{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:.7rem}
    .abq-books-admin label{display:grid;gap:.35rem;font-weight:700}
    .abq-books-admin label.wide{grid-column:1/-1}
    .abq-books-admin button{grid-column:1/-1}
    @media(max-width:560px){.abq-library-mode-nav{display:grid}.abq-library-mode-nav button{width:100%}.abq-books-panel{padding:.75rem}}
  `;
  const el = (tag, cls, value) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (value !== undefined) node.textContent = value;
    return node;
  };
  const field = (form, labelText, name, type = "text", wide = false) => {
    const label = el("label", wide ? "wide" : "", labelText);
    const input = type === "textarea" ? el("textarea") : el("input");
    if (type !== "textarea") input.type = type;
    input.name = name;
    if (type === "textarea") input.rows = 3;
    label.appendChild(input);
    form.appendChild(label);
    return input;
  };
  function mount(root) {
    if (!root || initialized.has(root) || !root.parentNode) return;
    initialized.add(root);
    if (!document.getElementById("abq-books-library-style")) {
      const style = el("style");
      style.id = "abq-books-library-style";
      style.textContent = css;
      document.head.appendChild(style);
    }
    const nav = el("nav", "abq-library-mode-nav");
    nav.setAttribute("aria-label", "مسارات مكتبة وأبحاث العبقري");
    const articlesButton = el("button", "", "📰 المقالات والأبحاث");
    const booksButton = el("button", "", "📚 الكتب والمراجع");
    articlesButton.type = booksButton.type = "button";
    articlesButton.setAttribute("aria-pressed", "true");
    booksButton.setAttribute("aria-pressed", "false");
    nav.append(articlesButton, booksButton);
    const panel = el("section", "abq-books-panel");
    panel.hidden = true;
    panel.setAttribute("aria-label", "مكتبة الكتب والمراجع");
    panel.append(
      el("h2", "", "📚 مكتبة الكتب والمراجع"),
      el("p", "abq-books-note", "مصادر معرفية وكتب ومراجع وحقائب تدريبية مصنفة. تُتاح الملفات المنشورة فقط بعد التحقق من حقوق استخدامها.")
    );
    const toolbar = el("div", "abq-books-toolbar");
    const search = el("input");
    search.type = "search";
    search.placeholder = "ابحث بعنوان الكتاب أو المؤلف أو الناشر";
    search.setAttribute("aria-label", "البحث في الكتب");
    const category = el("select");
    category.setAttribute("aria-label", "تصفية الكتب حسب التصنيف");
    const all = el("option", "", "جميع تصنيفات الكتب");
    all.value = "";
    category.appendChild(all);
    toolbar.append(search, category);
    const status = el("p", "abq-articles-status", "جارٍ تحميل الكتب والمراجع...");
    const grid = el("div", "abq-books-grid");
    const admin = el("section", "abq-books-admin");
    admin.hidden = true;
    panel.append(toolbar, status, grid, admin);
    root.parentNode.insertBefore(nav, root);
    root.insertAdjacentElement("afterend", panel);

    const selectMode = async booksMode => {
      root.hidden = booksMode;
      panel.hidden = !booksMode;
      articlesButton.setAttribute("aria-pressed", String(!booksMode));
      booksButton.setAttribute("aria-pressed", String(booksMode));
      if (booksMode && !panel.dataset.loaded) await load();
    };
    articlesButton.addEventListener("click", () => selectMode(false));
    booksButton.addEventListener("click", () => selectMode(true));

    let books = [];
    let categories = [];
    function render() {
      const q = search.value.trim().toLocaleLowerCase("ar");
      const cat = category.value;
      const filtered = books.filter(book => (!cat || book.category_id === cat) &&
        [book.title,book.author,book.publisher,book.description].some(value => String(value || "").toLocaleLowerCase("ar").includes(q)));
      grid.replaceChildren();
      if (!filtered.length) {
        status.textContent = books.length ? "لا توجد كتب تطابق البحث أو التصنيف المحدد." : "لا توجد كتب منشورة ومتاحة للقراءة والتحميل حتى الآن.";
        return;
      }
      status.textContent = "عدد الكتب المتاحة: " + filtered.length;
      filtered.forEach(book => {
        const card = el("article", "abq-book-card");
        if (book.cover_url) {
          const image = el("img", "abq-book-cover");
          image.src = book.cover_url;
          image.alt = "غلاف " + book.title;
          image.loading = "lazy";
          card.appendChild(image);
        }
        card.append(el("h3", "", book.title),el("p","abq-article-meta",[book.author,book.publisher,book.category_name].filter(Boolean).join(" • ")),el("p","",book.description || "لا يتوفر وصف لهذا الكتاب."));
        const meta = [book.publication_year,book.page_count ? book.page_count + " صفحة" : ""].filter(Boolean).join(" • ");
        if (meta) card.appendChild(el("small","abq-article-meta",meta));
        const actions = el("div","abq-book-actions");
        if (book.pdf_url) {
          const read = el("a","","قراءة الكتاب");
          read.href = book.pdf_url;
          read.target = "_blank";
          read.rel = "noopener noreferrer";
          const download = el("a","","تحميل PDF");
          download.href = book.pdf_url + "&download=1";
          download.setAttribute("download","");
          actions.append(read,download);
        }
        card.appendChild(actions);
        grid.appendChild(card);
      });
    }
    async function load() {
      status.textContent = "جارٍ تحميل الكتب والمراجع...";
      try {
        const response = await fetch("/api/library/books",{headers:{Accept:"application/json"},credentials:"same-origin",cache:"no-store"});
        const data = await response.json().catch(()=>({}));
        if (!response.ok || data.available !== true) throw new Error(data.error || "تعذر تحميل منظومة الكتب.");
        books = Array.isArray(data.books) ? data.books : [];
        categories = Array.isArray(data.categories) ? data.categories : [];
        categories.forEach(item => {
          const option = el("option","",item.name);
          option.value = item.id;
          category.appendChild(option);
        });
        search.addEventListener("input",render);
        category.addEventListener("change",render);
        render();
        panel.dataset.loaded = "true";
        await loadAdmin();
      } catch (error) {
        status.textContent = error.message || "تعذر تحميل الكتب. لم يتم تغيير أي بيانات.";
      }
    }
    async function loadAdmin() {
      try {
        const response = await fetch("/api/admin/library/books",{headers:{Accept:"application/json"},credentials:"same-origin",cache:"no-store"});
        if (!response.ok) return;
        const data = await response.json().catch(()=>({}));
        if (!Array.isArray(data.books)) return;
        admin.replaceChildren();
        admin.hidden = false;
        admin.append(el("h3","","إدارة الكتب والمراجع — مساحة المالك"));
        admin.appendChild(el("p","abq-books-note","إضافة كتاب تتطلب PDF، ويظل الكتاب مسودة افتراضيًا. لا يُنشر للعامة إلا بعد توثيق الحقوق."));
        const form = el("form");
        const title = field(form,"عنوان الكتاب *","title");
        title.required = true;
        field(form,"المؤلف","author");
        field(form,"دار النشر","publisher");
        field(form,"الوصف","description","textarea",true);
        const categoryInput = el("select");
        categoryInput.name = "category_id";
        categoryInput.required = true;
        categories.forEach(item => { const option=el("option","",item.name);option.value=item.id;categoryInput.appendChild(option); });
        const categoryLabel=el("label","","تصنيف الكتاب *");categoryLabel.appendChild(categoryInput);form.appendChild(categoryLabel);
        field(form,"سنة النشر","publication_year","number");
        field(form,"عدد الصفحات","page_count","number");
        const rights=el("select");rights.name="rights_status";
        [["unknown","غير متحقق منه"],["permission_pending","الإذن قيد المراجعة"],["authorized","إذن موثق"],["public_domain","ملكية عامة"]].forEach(([value,label])=>{const o=el("option","",label);o.value=value;rights.appendChild(o);});
        const rightsLabel=el("label","","حالة الحقوق");rightsLabel.appendChild(rights);form.appendChild(rightsLabel);
        const access=el("select");access.name="access_level";
        [["public","عام"],["member","للأعضاء (بعد ربط العضويات)"],["private","خاص بالإدارة"]].forEach(([value,label])=>{const o=el("option","",label);o.value=value;access.appendChild(o);});
        const accessLabel=el("label","","مستوى الإتاحة");accessLabel.appendChild(access);form.appendChild(accessLabel);
        const state=el("select");state.name="status";
        [["draft","مسودة"],["published","منشور"]].forEach(([value,label])=>{const o=el("option","",label);o.value=value;state.appendChild(o);});
        const stateLabel=el("label","","حالة الكتاب");stateLabel.appendChild(state);form.appendChild(stateLabel);
        field(form,"ملاحظة حقوق النشر","rights_note","textarea",true);
        const pdf=field(form,"ملف الكتاب PDF *","pdf","file");pdf.accept=".pdf,application/pdf";pdf.required=true;
        const cover=field(form,"غلاف الكتاب (اختياري)","cover","file");cover.accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp";
        const submit=el("button","","حفظ الكتاب");
        submit.type="submit";
        form.appendChild(submit);
        const formStatus=el("p","abq-articles-status","");
        form.addEventListener("submit",async event=>{
          event.preventDefault();
          submit.disabled=true;
          formStatus.textContent="جارٍ حفظ الكتاب والتحقق من الملف...";
          const body=new FormData(form);
          body.set("action","save");
          try{
            const saved=await fetch("/api/admin/library/books",{method:"POST",credentials:"same-origin",body,cache:"no-store"});
            const result=await saved.json().catch(()=>({}));
            if(!saved.ok || result.ok!==true) throw new Error(result.error || "تعذر حفظ الكتاب.");
            formStatus.textContent="تم حفظ الكتاب والتحقق من عملية الحفظ. المعرّف: "+result.id;
            form.reset();
            panel.dataset.loaded="";
            await reloadPublic();
            await loadAdmin();
          }catch(error){formStatus.textContent=error.message || "تعذر حفظ الكتاب.";}
          finally{submit.disabled=false;}
        });
        admin.append(form,formStatus);
        const existing=el("div","abq-books-grid");
        data.books.forEach(book=>{
          const item=el("article","abq-book-card");
          item.append(el("h4","",book.title),el("p","abq-article-meta",[book.category_name,book.status,book.rights_status].join(" • ")));
          if(book.status!=="archived"){
            const archive=el("button","","أرشفة الكتاب");
            archive.type="button";
            archive.addEventListener("click",async()=>{
              const body=new FormData();body.set("action","archive");body.set("id",book.id);
              archive.disabled=true;
              try{
                const result=await fetch("/api/admin/library/books",{method:"POST",credentials:"same-origin",body,cache:"no-store"});
                const payload=await result.json().catch(()=>({}));
                if(!result.ok || payload.archived!==true) throw new Error(payload.error || "تعذرت الأرشفة.");
                item.remove();
                await reloadPublic();
              }catch(error){formStatus.textContent=error.message || "تعذرت الأرشفة.";archive.disabled=false;}
            });
            item.appendChild(archive);
          }
          existing.appendChild(item);
        });
        admin.appendChild(existing);
      }catch(_){ /* owner workspace is hidden when the owner session or R2 binding is unavailable */ }
    }
    async function reloadPublic() {
      const response=await fetch("/api/library/books",{headers:{Accept:"application/json"},credentials:"same-origin",cache:"no-store"});
      const data=await response.json().catch(()=>({}));
      if(response.ok && data.available===true){books=Array.isArray(data.books)?data.books:[];render();}
    }
  }
  const scan = () => document.querySelectorAll(".abq-articles-library").forEach(mount);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",scan,{once:true});
  else scan();
  const observer = new MutationObserver(scan);
  observer.observe(document.documentElement,{childList:true,subtree:true});
})();
