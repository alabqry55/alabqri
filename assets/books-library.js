(() => {
  "use strict";
  const initialized = new WeakSet();
  const MAX_PDF_BYTES = 100 * 1024 * 1024;
  const MAX_COVER_BYTES = 5 * 1024 * 1024;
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
    .abq-books-admin-toggle{display:block;width:100%;margin:1rem 0;padding:.8rem 1rem;border:2px solid #d7ad48;border-radius:12px;background:linear-gradient(135deg,#102342,#1b3a60);color:#ffedbd;font:inherit;font-weight:900;cursor:pointer}
    .abq-books-admin-login{border-color:#d7ad48;background:#fffdf7}
    .abq-books-admin-toggle:disabled{opacity:.65;cursor:wait}
    .abq-books-admin form{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:.7rem}
    .abq-books-admin label{display:grid;gap:.35rem;font-weight:700}
    .abq-books-admin label.wide{grid-column:1/-1}
    .abq-books-admin button{grid-column:1/-1}
    @media(max-width:560px){.abq-library-mode-nav{display:grid}.abq-library-mode-nav button{width:100%}.abq-books-panel{padding:.75rem}}

    /* ALABQRI premium library identity: midnight navy + luminous gold */
    .abq-library-hero{position:relative;isolation:isolate;display:flex;align-items:center;justify-content:space-between;gap:1.25rem;overflow:hidden;margin:1.1rem 0 .9rem;padding:clamp(1.2rem,3vw,2.2rem);border:1px solid rgba(226,190,96,.78);border-radius:24px;background:radial-gradient(ellipse at 12% 8%,rgba(218,177,83,.22),transparent 36%),linear-gradient(125deg,#07152d 0%,#10284a 52%,#172f50 100%);color:#fff;box-shadow:0 16px 36px rgba(4,16,36,.2),inset 0 0 0 1px rgba(255,255,255,.06);direction:rtl;text-align:right}
    .abq-library-hero:before,.abq-library-hero:after{content:"";position:absolute;z-index:-1;pointer-events:none;border:1px solid rgba(225,187,91,.24);border-radius:50%}
    .abq-library-hero:before{width:230px;height:230px;left:-70px;top:-115px;box-shadow:0 0 0 14px rgba(225,187,91,.035),0 0 0 30px rgba(225,187,91,.025)}
    .abq-library-hero:after{width:150px;height:150px;left:7%;bottom:-112px;box-shadow:0 0 0 12px rgba(225,187,91,.035)}
    .abq-library-hero-copy{position:relative;z-index:1;min-width:0}
    .abq-library-hero-kicker{display:inline-flex;align-items:center;gap:.45rem;margin:0 0 .45rem;color:#f1d48b;font-size:.76rem;font-weight:800;letter-spacing:.12em}
    .abq-library-hero h2{margin:0;color:#fff;font-size:clamp(1.35rem,3vw,2.15rem);font-weight:900;line-height:1.55}
    .abq-library-hero p{max-width:760px;margin:.45rem 0 0;color:#e5eaf2;font-size:clamp(.88rem,1.5vw,1rem);line-height:1.9}
    .abq-library-hero-mark{display:grid;place-items:center;flex:0 0 clamp(76px,10vw,112px);width:clamp(76px,10vw,112px);aspect-ratio:1;border:2px solid #e6c16a;border-radius:50%;background:radial-gradient(circle at 35% 25%,#fff0bd 0%,#d9ad4f 22%,#8e6422 58%,#142947 60%,#0a1930 100%);box-shadow:0 0 0 6px rgba(226,190,96,.12),0 10px 24px rgba(0,0,0,.25),inset 0 0 0 4px rgba(255,255,255,.12);color:#fff7dc;font-size:2.25rem}
    .abq-library-mode-nav{position:relative;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.7rem;margin:0 0 1.1rem;padding:.55rem;border:1px solid #d6b45f;border-radius:17px;background:linear-gradient(135deg,#fdfbf5,#f4ead0);box-shadow:0 7px 20px rgba(18,37,65,.07)}
    .abq-library-mode-nav button{position:relative;min-height:58px;padding:.8rem 1rem;border:1px solid #c8a451;border-radius:12px;background:linear-gradient(180deg,#fff 0%,#fbf8ef 100%);color:#102747;font-size:1rem;font-weight:900;box-shadow:inset 0 1px 0 #fff;transition:transform .18s ease,box-shadow .18s ease,background .18s ease}
    .abq-library-mode-nav button:hover{transform:translateY(-2px);box-shadow:0 8px 18px rgba(16,39,71,.12)}
    .abq-library-mode-nav button[aria-pressed="true"]{border-color:#e7c66e;background:linear-gradient(135deg,#102342,#1c3c63);color:#ffe5a0;box-shadow:0 7px 18px rgba(9,28,55,.2),inset 0 0 0 1px rgba(255,226,157,.25)}
    .abq-books-panel{border:1px solid #d7b65e;background:linear-gradient(180deg,#fffefa 0%,#f8f7f1 100%);box-shadow:0 12px 28px rgba(15,35,62,.07)}
    .abq-books-panel>h2{margin:0 0 .65rem;padding:.15rem 0 .7rem;border-bottom:1px solid #ead9a9;color:#102747;font-size:1.35rem;font-weight:900}
    .abq-books-note{border-right:4px solid #d2a846;background:linear-gradient(100deg,#fbf7e9,#fffdf7);color:#35445a}
    .abq-books-toolbar input,.abq-books-toolbar select{border:1px solid #d6c18a;box-shadow:0 2px 8px rgba(16,39,71,.035)}
    .abq-books-toolbar input:focus,.abq-books-toolbar select:focus{outline:2px solid rgba(202,160,66,.35);border-color:#bd9138}
    .abq-book-card{border:1px solid #ddcfaa;border-radius:17px;background:linear-gradient(180deg,#fff 0%,#fdfbf6 100%);box-shadow:0 5px 16px rgba(13,34,61,.055);transition:transform .18s ease,box-shadow .18s ease,border-color .18s ease}
    .abq-book-card:hover{transform:translateY(-3px);border-color:#c9a34d;box-shadow:0 12px 24px rgba(13,34,61,.11)}
    .abq-book-cover{height:240px;padding:.55rem;box-sizing:border-box;border:1px solid #e6d8b4;background:radial-gradient(circle,#fff 0%,#f4f0e4 100%)}
    .abq-book-card h3,.abq-book-card h4{margin:.1rem 0;color:#102747;font-size:1.05rem;font-weight:900;line-height:1.75}
    .abq-book-actions a,.abq-books-admin button{border:1px solid #c9a34d;background:linear-gradient(135deg,#102342,#1b3a60);color:#ffedbd;box-shadow:0 3px 9px rgba(13,34,61,.12)}
    .abq-book-actions a:hover,.abq-books-admin button:hover{background:linear-gradient(135deg,#c59a3d,#e6c36e);color:#102342}
    .abq-books-admin{border-color:#d2ad56;background:linear-gradient(180deg,#fffdf7,#f6f2e7)}
    .abq-books-admin input,.abq-books-admin textarea,.abq-books-admin select{border-color:#d6c18a}
    .abq-articles-status{border-color:#d7bd7b;background:#fbf8ed;color:#24364f}
    /* One unified ALABQRI frame: radiant gold over lapis/azure blue */
    .abq-library-shell{position:relative;isolation:isolate;overflow:hidden;margin:1.1rem 0 1.25rem;padding:clamp(.8rem,2.2vw,1.45rem);border:2px solid #d7ad48;border-radius:26px;background:radial-gradient(ellipse at 12% 0%,rgba(255,232,159,.32),transparent 34%),linear-gradient(135deg,#092c68 0%,#12549a 42%,#07336e 72%,#092653 100%);box-shadow:0 18px 42px rgba(7,35,79,.22),inset 0 0 0 1px rgba(255,245,205,.25),inset 0 0 34px rgba(225,180,73,.12)}
    .abq-library-shell:before{content:"";position:absolute;z-index:-1;inset:9px;border:1px solid rgba(244,211,125,.42);border-radius:18px;pointer-events:none}
    .abq-library-shell:after{content:"";position:absolute;z-index:-1;width:260px;height:260px;right:-120px;bottom:-175px;border:1px solid rgba(247,218,143,.3);border-radius:50%;box-shadow:0 0 0 14px rgba(247,218,143,.045),0 0 0 30px rgba(247,218,143,.035),0 0 0 48px rgba(247,218,143,.025);pointer-events:none}
    .abq-library-hero{gap:1.2rem;margin:0;padding:clamp(1rem,2.6vw,1.8rem) clamp(.7rem,1.7vw,1.2rem) 1.1rem;border:0;border-radius:0;background:transparent;box-shadow:none}
    .abq-library-hero:before,.abq-library-hero:after{display:none}
    .abq-library-hero-kicker{color:#ffe4a0;text-shadow:0 1px 10px rgba(255,225,153,.2)}
    .abq-library-hero h2{color:#fff4d2;text-shadow:0 2px 12px rgba(0,0,0,.25)}
    .abq-library-hero p{color:#edf5ff}
    .abq-library-hero-mark{border-color:#f4d37e;background:radial-gradient(circle at 32% 23%,#fff9dc 0%,#f0cd70 23%,#c08c2d 53%,#15519a 56%,#092b61 100%);box-shadow:0 0 0 6px rgba(246,211,126,.13),0 10px 24px rgba(0,0,0,.28),inset 0 0 0 4px rgba(255,255,255,.2)}
    .abq-library-mode-nav{grid-template-columns:repeat(2,minmax(0,1fr));gap:.75rem;margin:0;padding:.65rem;border:0;border-top:1px solid rgba(247,220,150,.42);border-radius:0 0 16px 16px;background:linear-gradient(90deg,rgba(5,27,63,.08),rgba(255,255,255,.04),rgba(5,27,63,.08));box-shadow:none}
    .abq-library-mode-nav button{min-height:56px;border:1px solid #f0d17e;border-radius:13px;background:linear-gradient(135deg,#fff5d7 0%,#e9c56b 52%,#d7a943 100%);color:#092b61;font-size:1rem;font-weight:900;box-shadow:inset 0 1px 0 rgba(255,255,255,.8),0 5px 14px rgba(0,0,0,.15)}
    .abq-library-mode-nav button:hover{transform:translateY(-2px);box-shadow:inset 0 1px 0 rgba(255,255,255,.8),0 9px 18px rgba(0,0,0,.22)}
    .abq-library-mode-nav button[aria-pressed="true"]{border-color:#fff0bc;background:linear-gradient(135deg,#fff8e5 0%,#f2d27d 55%,#d9ad4d 100%);color:#082b62;box-shadow:inset 0 0 0 2px rgba(255,255,255,.34),0 0 0 2px rgba(247,219,146,.2),0 7px 18px rgba(0,0,0,.22)}
    @media(max-width:560px){.abq-library-shell{padding:.65rem;border-radius:19px}.abq-library-shell:before{inset:6px;border-radius:13px}.abq-library-hero{gap:.8rem;padding:.8rem .55rem 1rem}.abq-library-hero-mark{flex-basis:64px;width:64px;font-size:1.6rem}.abq-library-hero p{font-size:.82rem}.abq-library-mode-nav{grid-template-columns:1fr;padding:.6rem}.abq-library-mode-nav button{min-height:49px}}

    /* Remove the oversized legacy pseudo-element that rendered as a blank blue disk. */
    .abq-library-shell:after{content:none!important;display:none!important;width:0!important;height:0!important;box-shadow:none!important;border:0!important;background:transparent!important}


    /* Certificate-inspired ALABQRI identity: ivory, royal blue enamel and ornate gold */
    .abq-library-shell{position:relative;isolation:isolate;overflow:hidden;margin:1.1rem 0 1.25rem;padding:clamp(.85rem,2vw,1.4rem);border:5px double #c99524;border-radius:22px;background:linear-gradient(135deg,#fffdf4 0%,#f8f0d8 48%,#fffdf5 100%);box-shadow:0 12px 30px rgba(21,36,73,.16),inset 0 0 0 4px #fff,inset 0 0 0 6px rgba(197,148,31,.35)}
    .abq-library-shell:before{content:"";position:absolute;z-index:-1;inset:10px;border:1px solid #d9b34f;border-radius:13px;background:radial-gradient(circle at 0 0,rgba(212,165,48,.13),transparent 18%),radial-gradient(circle at 100% 0,rgba(212,165,48,.13),transparent 18%),radial-gradient(circle at 0 100%,rgba(212,165,48,.13),transparent 18%),radial-gradient(circle at 100% 100%,rgba(212,165,48,.13),transparent 18%);pointer-events:none}
    .abq-library-shell:after{content:"✦";position:absolute;z-index:0;left:50%;bottom:2px;transform:translateX(-50%);padding:0 .65rem;background:#fbf6e7;color:#bd8a1c;font-size:1.15rem;text-shadow:0 1px #fff;pointer-events:none}
    .abq-library-hero{position:relative;display:flex;align-items:center;justify-content:space-between;gap:1.2rem;margin:.15rem .15rem .8rem;padding:clamp(1rem,2.4vw,1.65rem);border:3px double #edc85d;border-radius:18px;background:radial-gradient(ellipse at 50% 0%,rgba(255,255,255,.18),transparent 50%),linear-gradient(115deg,#071c55 0%,#123b91 48%,#071c55 100%);color:#fff;box-shadow:0 5px 14px rgba(15,33,82,.2),inset 0 0 0 2px rgba(255,255,255,.1);direction:rtl;text-align:right}
    .abq-library-hero:before{content:"";position:absolute;inset:6px;border:1px solid rgba(247,211,112,.55);border-radius:11px;pointer-events:none}
    .abq-library-hero:after{content:"";position:absolute;left:50%;top:-9px;transform:translateX(-50%) rotate(45deg);width:17px;height:17px;border:2px solid #eac45b;background:#123b91;box-shadow:0 0 0 3px rgba(255,255,255,.18)}
    .abq-library-hero-copy{position:relative;z-index:1;min-width:0}
    .abq-library-hero-kicker{color:#ffdf79;font-size:.78rem;font-weight:900;letter-spacing:.1em;text-shadow:0 1px 5px #06163c}
    .abq-library-hero h2{color:#fff;font-size:clamp(1.4rem,3vw,2.2rem);font-weight:900;line-height:1.5;text-shadow:0 2px 5px rgba(0,0,0,.28)}
    .abq-library-hero p{max-width:800px;color:#fff8e7;font-size:clamp(.88rem,1.45vw,1rem);line-height:1.9}
    .abq-library-hero-mark{position:relative;z-index:1;flex:0 0 clamp(76px,9vw,104px);width:clamp(76px,9vw,104px);border:3px double #f4d16e;border-radius:50%;background:radial-gradient(circle at 35% 25%,#fff8d8 0%,#f2d16d 24%,#b98219 53%,#123b91 56%,#061c55 100%);box-shadow:0 0 0 4px rgba(242,205,95,.2),0 5px 15px rgba(0,0,0,.24),inset 0 0 0 3px rgba(255,255,255,.3);color:#fff8d7}
    .abq-library-mode-nav{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.7rem;margin:0 .15rem;padding:.7rem;border:2px solid #d5aa43;border-radius:14px;background:linear-gradient(180deg,#fffdf5,#f1e2b8);box-shadow:inset 0 0 0 2px #fff}
    .abq-library-mode-nav button{min-height:56px;padding:.8rem 1rem;border:2px solid #d9b34f;border-radius:10px;background:linear-gradient(180deg,#173f98,#08215d);color:#fff0b7;font-size:1rem;font-weight:900;text-shadow:0 1px 2px #06163c;box-shadow:inset 0 1px 0 rgba(255,255,255,.24),0 3px 8px rgba(14,34,83,.18);transition:transform .18s ease,filter .18s ease}
    .abq-library-mode-nav button:hover{transform:translateY(-2px);filter:brightness(1.12)}
    .abq-library-mode-nav button[aria-pressed="true"]{border-color:#f0ce70;background:linear-gradient(180deg,#f9e5a0,#d5a638);color:#10275d;text-shadow:none;box-shadow:inset 0 0 0 2px rgba(255,255,255,.48),0 4px 10px rgba(14,34,83,.2)}
    .abq-books-panel{border:3px double #c99a30;border-radius:17px;background:linear-gradient(180deg,#fffefa,#faf5e8);box-shadow:0 8px 20px rgba(18,37,79,.09)}
    .abq-books-panel>h2{color:#10275d;border-bottom:1px solid #e5cd8d}
    @media(max-width:560px){.abq-library-shell{padding:.65rem;border-width:4px;border-radius:16px}.abq-library-shell:before{inset:7px}.abq-library-hero{gap:.7rem;padding:.9rem .65rem}.abq-library-hero-mark{flex-basis:62px;width:62px;font-size:1.55rem}.abq-library-hero p{font-size:.82rem}.abq-library-mode-nav{grid-template-columns:1fr;padding:.55rem}.abq-library-mode-nav button{min-height:49px}}

    /* Final medal-inspired unified frame: lapis lazuli blue with engraved gold */
    .abq-library-shell{
      position:relative;isolation:isolate;display:flex;flex-direction:column;gap:.25rem;
      overflow:hidden;margin:1.1rem 0 1.35rem;padding:clamp(.8rem,2.1vw,1.35rem);
      border:3px solid #d7ad48;border-radius:25px;
      background:
        radial-gradient(ellipse at 50% -15%,rgba(255,225,135,.24),transparent 42%),
        radial-gradient(circle at 8% 92%,rgba(30,115,202,.32),transparent 32%),
        linear-gradient(138deg,#061d50 0%,#0b347c 34%,#1455a0 62%,#08285f 100%);
      box-shadow:0 17px 38px rgba(5,25,67,.25),inset 0 0 0 2px rgba(255,231,164,.25),inset 0 0 30px rgba(230,185,76,.13)
    }
    .abq-library-shell:before{
      content:"";position:absolute;z-index:-1;inset:8px;border:1px solid rgba(245,211,126,.72);
      border-radius:16px;pointer-events:none;
      background:linear-gradient(115deg,rgba(255,255,255,.035),transparent 30%,rgba(255,255,255,.025) 70%,transparent)
    }
    .abq-library-shell:after{
      content:"✦";position:absolute;z-index:2;left:50%;bottom:1px;transform:translateX(-50%);
      padding:0 .8rem;background:#0b347c;color:#f3d27b;font-size:1.05rem;
      text-shadow:0 0 9px rgba(255,220,130,.45);pointer-events:none
    }
    .abq-library-hero{
      display:flex;align-items:center;justify-content:space-between;gap:1.15rem;
      margin:0;padding:clamp(1.1rem,2.6vw,1.85rem) clamp(.65rem,1.5vw,1.15rem) 1rem;
      border:0;border-radius:0;background:transparent;box-shadow:none;color:#fff;
      direction:rtl;text-align:right
    }
    .abq-library-hero:before,.abq-library-hero:after{display:none}
    .abq-library-hero-copy{position:relative;z-index:1;min-width:0}
    .abq-library-hero-kicker{
      display:inline-flex;align-items:center;gap:.45rem;margin:0 0 .55rem;
      color:#ffdf86;font-size:.78rem;font-weight:900;letter-spacing:.11em;
      text-shadow:0 1px 8px rgba(255,220,130,.25)
    }
    .abq-library-hero h2{
      margin:0;color:#fff4d2;font-size:clamp(1.45rem,3.1vw,2.25rem);
      font-weight:950;line-height:1.5;text-shadow:0 2px 12px rgba(0,0,0,.28)
    }
    .abq-library-hero p{
      max-width:850px;margin:.55rem 0 0;color:#f1f6ff;
      font-size:clamp(.88rem,1.5vw,1.02rem);line-height:2
    }
    .abq-library-hero-mark{
      position:relative;z-index:1;display:grid;place-items:center;flex:0 0 clamp(76px,9vw,108px);
      width:clamp(76px,9vw,108px);aspect-ratio:1;border:3px double #f6d77e;border-radius:50%;
      background:
        radial-gradient(circle at 32% 23%,#fff9dc 0%,#f1d078 20%,#c18d2e 43%,#1554a0 47%,#08265d 78%,#061b49 100%);
      box-shadow:0 0 0 5px rgba(245,211,126,.15),0 8px 22px rgba(0,0,0,.3),inset 0 0 0 3px rgba(255,255,255,.24);
      color:#fff4c8;font-size:2.1rem
    }
    .abq-library-mode-nav{
      display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.8rem;
      margin:0 .2rem .55rem;padding:.8rem .55rem .75rem;
      border:0;border-top:1px solid rgba(248,219,145,.55);border-radius:0;
      background:linear-gradient(90deg,transparent,rgba(255,255,255,.075),transparent);
      box-shadow:none
    }
    .abq-library-mode-nav button{
      min-width:0;min-height:58px;padding:.8rem 1rem;
      border:2px solid #f1d17a;border-radius:13px;
      background:linear-gradient(145deg,#173f98 0%,#0d2c70 52%,#071e55 100%);
      color:#fff0b7;font-size:clamp(.9rem,1.5vw,1.02rem);font-weight:950;
      text-shadow:0 1px 3px rgba(0,0,0,.35);
      box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 5px 14px rgba(0,0,0,.2);
      transition:transform .18s ease,filter .18s ease,box-shadow .18s ease
    }
    .abq-library-mode-nav button:hover{
      transform:translateY(-2px);filter:brightness(1.14);
      box-shadow:inset 0 1px 0 rgba(255,255,255,.28),0 9px 18px rgba(0,0,0,.25)
    }
    .abq-library-mode-nav button[aria-pressed="true"]{
      border-color:#fff3c5;background:linear-gradient(145deg,#fff8e5 0%,#f2d27d 55%,#c99736 100%);
      color:#09275e;text-shadow:0 1px rgba(255,255,255,.55);
      box-shadow:inset 0 0 0 2px rgba(255,255,255,.42),0 0 0 2px rgba(239,207,120,.2),0 6px 16px rgba(0,0,0,.24)
    }
    @media(max-width:560px){
      .abq-library-shell{gap:0;padding:.65rem;border-width:2px;border-radius:18px}
      .abq-library-shell:before{inset:6px;border-radius:12px}
      .abq-library-hero{gap:.7rem;padding:.95rem .5rem .85rem}
      .abq-library-hero-mark{flex-basis:61px;width:61px;font-size:1.55rem}
      .abq-library-hero-kicker{font-size:.67rem;letter-spacing:.06em}
      .abq-library-hero h2{font-size:1.35rem}
      .abq-library-hero p{font-size:.82rem;line-height:1.8}
      .abq-library-mode-nav{grid-template-columns:1fr;gap:.55rem;margin:0 .1rem .45rem;padding:.65rem .35rem}
      .abq-library-mode-nav button{min-height:49px;padding:.65rem .75rem}
    }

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
    const hero = el("section", "abq-library-hero");
    hero.setAttribute("aria-label", "هوية مكتبة وأبحاث العبقري");
    const heroCopy = el("div", "abq-library-hero-copy");
    heroCopy.append(
      el("div", "abq-library-hero-kicker", "✦ ALABQRI • KNOWLEDGE LIBRARY"),
      el("h2", "", "مكتبة وأبحاث العبقري"),
      el("p", "", "وجهتك المعرفية للمقالات والأبحاث والكتب والمراجع؛ معرفة موثوقة، وتصنيف منظم، وتجربة قراءة تليق بالباحث والقارئ.")
    );
    const heroMark = el("div", "abq-library-hero-mark", "✧");
    heroMark.setAttribute("aria-hidden", "true");
    hero.append(heroCopy, heroMark);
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
    const adminToggle = el("button", "abq-books-admin-toggle", "تفعيل أدوات الإدارة");
    adminToggle.type = "button";
    adminToggle.setAttribute("aria-expanded", "false");
    const adminLogin = el("section", "abq-books-admin abq-books-admin-login");
    adminLogin.hidden = true;
    adminLogin.append(el("h3", "", "تفعيل أدوات إدارة الكتب والمراجع"));
    adminLogin.append(el("p", "abq-books-note", "يلزم تسجيل الدخول بحساب GitHub المالك المعتمد لإدارة الكتب والمراجع."));
    const adminLoginButton = el("button", "", "المتابعة باستخدام GitHub");
    adminLoginButton.type = "button";
    adminLoginButton.addEventListener("click", () => window.location.assign("/api/admin/github/login"));
    adminLogin.appendChild(adminLoginButton);
    const admin = el("section", "abq-books-admin");
    admin.hidden = true;
    panel.append(toolbar, status, grid, adminToggle, adminLogin, admin);
    const shell = el("section", "abq-library-shell");
    shell.setAttribute("aria-label", "مكتبة وأبحاث العبقري — التعريف ومسارات التصفح");
    shell.append(hero, nav);
    root.parentNode.insertBefore(shell, root);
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
      } catch (error) {
        status.textContent = error.message || "تعذر تحميل الكتب. لم يتم تغيير أي بيانات.";
      }
    }
    async function loadAdmin() {
      try {
        const response = await fetch("/api/admin/library/books",{headers:{Accept:"application/json"},credentials:"same-origin",cache:"no-store"});
        if (!response.ok) return false;
        const data = await response.json().catch(()=>({}));
        if (!Array.isArray(data.books)) return false;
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
        const pdf=field(form,"ملف الكتاب PDF * — الحد المعتاد 100 MB","pdf","file");pdf.accept=".pdf,application/pdf";pdf.required=true;
        const cover=field(form,"غلاف الكتاب (اختياري) — الحد 5 MB","cover","file");cover.accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp";
        const exception=field(form,"تفعيل استثناء إداري لكتاب يتجاوز 100 MB","large_file_exception","checkbox",true);exception.value="yes";
        const exceptionReason=field(form,"سبب الاستثناء الإداري (اختياري)","large_file_exception_reason","textarea",true);
        exceptionReason.maxLength=1000;
        const submit=el("button","","حفظ الكتاب");
        submit.type="submit";
        form.appendChild(submit);
        const formStatus=el("p","abq-articles-status","");
        form.addEventListener("submit",async event=>{
          event.preventDefault();
          submit.disabled=true;
          formStatus.textContent="جارٍ حفظ الكتاب والتحقق من الملف...";
          const pdfFile=pdf.files && pdf.files[0];
          const coverFile=cover.files && cover.files[0];
          if(pdfFile && pdfFile.size>MAX_PDF_BYTES && !exception.checked){formStatus.textContent="الكتاب يتجاوز 100 MB؛ يلزم تفعيل الاستثناء الإداري للمتابعة.";submit.disabled=false;return;}
          if(coverFile && coverFile.size>MAX_COVER_BYTES){formStatus.textContent="حجم الغلاف يتجاوز الحد المعتمد 5 MB.";submit.disabled=false;return;}
          if(exception.checked && (!pdfFile || pdfFile.size<=MAX_PDF_BYTES)){formStatus.textContent="لا يُستخدم الاستثناء إلا لكتاب PDF يتجاوز 100 MB.";submit.disabled=false;return;}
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
        admin.hidden = false;
        adminLogin.hidden = true;
        adminToggle.textContent = "وضع إدارة الكتب مفعّل";
        adminToggle.setAttribute("aria-expanded", "true");
        return true;
      }catch(error){
        admin.hidden = true;
        status.textContent = error?.message || "تعذر تحميل أدوات إدارة الكتب والمراجع.";
        return false;
      }
    }
    adminToggle.addEventListener("click", async () => {
      adminToggle.disabled = true;
      try {
        const sessionResponse = await fetch("/api/admin/github/session", {headers:{Accept:"application/json"},credentials:"same-origin",cache:"no-store"});
        const session = await sessionResponse.json().catch(()=>({}));
        if (!sessionResponse.ok || session.authenticated !== true || session.admin !== true || session.owner !== "alabqry55") {
          admin.hidden = true;
          adminLogin.hidden = false;
          adminToggle.setAttribute("aria-expanded", "false");
          return;
        }
        const activated = await loadAdmin();
        if (!activated) throw new Error("تم التحقق من حساب المالك، لكن تعذر تحميل لوحة إدارة الكتب. تحقق من خدمة الكتب وربط قاعدة Preview.");
      } catch (error) {
        admin.hidden = true;
        status.textContent = error?.message || "تعذر التحقق من صلاحية الإدارة الآن.";
      } finally {
        adminToggle.disabled = false;
      }
    });
    async function reloadPublic() {
      const response=await fetch("/api/library/books",{headers:{Accept:"application/json"},credentials:"same-origin",cache:"no-store"});
      const data=await response.json().catch(()=>({}));
      if(response.ok && data.available===true){books=Array.isArray(data.books)?data.books:[];render();}
    }
  }
  const scan = () => document.querySelectorAll(".abq-articles-library").forEach(mount);
  // Deterministic handshake with the articles module; MutationObserver remains the fallback.
  window.addEventListener("alabqri:articles-library-mounted", scan);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",scan,{once:true});
  else scan();
  const observer = new MutationObserver(scan);
  observer.observe(document.documentElement,{childList:true,subtree:true});
})();
