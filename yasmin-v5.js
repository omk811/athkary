'use strict';
/* أذكاري — طبقة ياسمين الخامسة: تجربة قراءة أذكى فوق محرك النسخة الرابعة.
   لا تغيّر نص ذكر ولا مرجعه؛ كل الحفظ محلي في متصفح القارئ. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const store = {
    get(k, fallback) { try { const v = localStorage.getItem(k); return v === null ? fallback : JSON.parse(v); } catch { return fallback; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };
  const arabicNumber = n => new Intl.NumberFormat('ar-OM').format(n);
  const toLatinDigits = s => String(s || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
  const todayKey = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-'); };

  /* ---------- تنبيه صغير ---------- */
  const toast = document.createElement('div');
  toast.className = 'v5-toast'; toast.setAttribute('role', 'status');
  document.body.append(toast);
  let toastTimer;
  const say = msg => {
    toast.textContent = msg; toast.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('show'), 2400);
  };

  /* ---------- الوضع الليلي ---------- */
  const themeBtn = document.createElement('button');
  themeBtn.type = 'button'; themeBtn.className = 'theme-toggle';
  const paintTheme = () => {
    const dark = document.documentElement.dataset.theme === 'dark';
    themeBtn.textContent = dark ? '☀' : '☾';
    themeBtn.setAttribute('aria-label', dark ? 'الوضع النهاري' : 'الوضع الليلي');
    themeBtn.title = themeBtn.getAttribute('aria-label');
    $('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0a1f19' : '#0c2e26');
  };
  themeBtn.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    store.set('athkary-v5-theme', next); paintTheme();
    say(next === 'dark' ? 'وضع ليلي هادئ للذكر 🌙' : 'وضع نهاري مشرق ☀️');
  });
  $('.nav-actions')?.prepend(themeBtn); paintTheme();

  /* ---------- البطل يعرف وقتك ---------- */
  const hour = new Date().getHours();
  const hero = $('#hero');
  const daypart = hour >= 4 && hour < 12 ? 'morning' : hour < 17 ? 'day' : hour < 20 ? 'dusk' : 'night';
  if (hero) hero.dataset.daypart = daypart;
  const mainBtn = $('.action-main'), ghostBtn = $('.action-ghost'), kicker = $('.kicker');
  const eveningFirst = hour >= 14 || hour < 4;
  if (mainBtn && ghostBtn) {
    mainBtn.dataset.open = eveningFirst ? 'evening' : 'morning';
    mainBtn.innerHTML = (eveningFirst ? 'ابدأ بأذكار المساء' : 'ابدأ بأذكار الصباح') + ' <span>←</span>';
    ghostBtn.dataset.open = eveningFirst ? 'morning' : 'evening';
    ghostBtn.textContent = eveningFirst ? 'أذكار الصباح' : 'أذكار المساء';
  }
  if (kicker) {
    const greet = { morning: 'صباحٌ يبدأ بالذكر', day: 'حصن المسلم • من الكتاب والسنة', dusk: 'مساءٌ يختم بالذكر', night: 'سكينة الليل في الذكر' }[daypart];
    kicker.innerHTML = '<i></i> ' + greet;
  }

  /* ---------- المفضلة وآخر موضع ---------- */
  const favs = () => store.get('athkary-v5-favs', []);
  const isFav = id => favs().some(f => f.id === id);
  const currentSection = () => (location.hash.slice(1) || 'home').split('/')[0];
  const sectionName = () => $('#reader-title')?.textContent || '';

  function jumpTo(section, id, title) {
    const go = () => setTimeout(() => {
      const card = id ? document.querySelector(`[data-record="${CSS.escape(id)}"]`) : null;
      if (card) {
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        card.classList.add('flash'); setTimeout(() => card.classList.remove('flash'), 2200);
      }
    }, 420);
    if (section === 'search') {
      const input = $('#global-search'); if (input) input.value = title || '';
      $('#start-search')?.click(); go(); return;
    }
    if (currentSection() === section) { go(); return; }
    location.hash = section; go();
  }

  /* ---------- شريط: أكمل من حيث توقفت / المفضلة / ورد اليوم ---------- */
  const strip = document.createElement('div'); strip.className = 'v5-strip';
  strip.innerHTML = `
    <button type="button" class="v5-chip" id="v5-continue"><small>✦ أكمل من حيث توقفت</small><strong>—</strong><em>آخر قسم فتحته ينتظرك هنا</em></button>
    <button type="button" class="v5-chip" id="v5-fav-toggle" aria-expanded="false"><small>♡ مفضلتي</small><strong>—</strong><em>أدعية حفظتها لتعود إليها</em></button>
    <div class="v5-chip" id="v5-daily"><small>۞ ورد اليوم</small><strong>—</strong><em>يُحسب من عدّاداتك اليوم</em></div>`;
  const favPanel = document.createElement('div'); favPanel.className = 'v5-favs'; favPanel.hidden = true;
  $('.featured-grid')?.after(favPanel); $('.featured-grid')?.after(strip);

  function dailyCount() {
    let n = 0; const prefix = 'athkary-v4:' + todayKey() + ':';
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(prefix) && Number(localStorage.getItem(k)) > 0) n++; } } catch {}
    return n;
  }
  function paintStrip() {
    const last = store.get('athkary-v5-last', null);
    const cont = $('#v5-continue');
    if (cont) {
      cont.querySelector('strong').textContent = last ? last.title : 'ابدأ وردك الأول';
      cont.querySelector('em').textContent = last ? 'اضغط لتعود إلى موضعك' : 'سيظهر هنا آخر قسم تفتحه';
      cont.onclick = () => last ? jumpTo(last.section, last.id, last.title) : jumpTo(eveningFirst ? 'evening' : 'morning');
    }
    const list = favs();
    const favBtn = $('#v5-fav-toggle');
    if (favBtn) favBtn.querySelector('strong').textContent = list.length ? arabicNumber(list.length) + ' دعاءً محفوظًا' : 'لا مفضلة بعد';
    favPanel.innerHTML = '<h3>♡ أدعيتي المفضلة</h3>' + (list.length
      ? '<ul>' + list.map((f, i) => `<li><button type="button" data-fav="${i}">${f.title.replace(/[<>&"]/g, '')}</button></li>`).join('') + '</ul>'
      : '<p class="v5-empty">افتح أي ذكر واضغط «♡ مفضلة» ليُحفظ هنا على جهازك.</p>');
    $$('[data-fav]', favPanel).forEach(b => b.addEventListener('click', () => {
      const f = favs()[Number(b.dataset.fav)]; if (f) jumpTo(f.section, f.id, f.title);
    }));
    const daily = $('#v5-daily strong');
    if (daily) { const n = dailyCount(); daily.textContent = n ? 'قرأت ' + arabicNumber(n) + ' ذكرًا اليوم' : 'لم يبدأ ورد اليوم بعد'; }
  }
  $('#v5-fav-toggle')?.addEventListener('click', e => {
    favPanel.hidden = !favPanel.hidden;
    e.currentTarget.setAttribute('aria-expanded', String(!favPanel.hidden));
  });
  paintStrip();

  window.addEventListener('hashchange', () => {
    const section = currentSection();
    if (section !== 'home' && section !== 'search') {
      setTimeout(() => {
        store.set('athkary-v5-last', { section, id: store.get('athkary-v5-last', {})?.section === section ? store.get('athkary-v5-last', {}).id : null, title: sectionName() || section });
        paintStrip();
      }, 60);
    }
    document.body.classList.remove('focus-mode');
  });

  /* ---------- أدوات القارئ: تركيز وتباعد أسطر ---------- */
  const tools = $('.reader-tools');
  if (tools) {
    const extra = document.createElement('span'); extra.className = 'v5-tools';
    const focusBtn = document.createElement('button');
    focusBtn.type = 'button'; focusBtn.className = 'v5-tool'; focusBtn.textContent = '◎ وضع التركيز';
    focusBtn.setAttribute('aria-pressed', 'false');
    focusBtn.addEventListener('click', () => {
      const on = document.body.classList.toggle('focus-mode');
      focusBtn.setAttribute('aria-pressed', String(on));
      focusBtn.textContent = on ? '◎ إنهاء التركيز' : '◎ وضع التركيز';
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    const leadBtn = document.createElement('button');
    leadBtn.type = 'button'; leadBtn.className = 'v5-tool'; leadBtn.textContent = '≡ تباعد الأسطر';
    const leadings = [2.05, 2.35, 1.8]; let leadIdx = store.get('athkary-v5-leading', 0);
    const applyLeading = () => document.documentElement.style.setProperty('--v5-leading', leadings[leadIdx % leadings.length]);
    applyLeading();
    leadBtn.addEventListener('click', () => { leadIdx = (leadIdx + 1) % leadings.length; store.set('athkary-v5-leading', leadIdx); applyLeading(); });
    extra.append(focusBtn, leadBtn); tools.append(extra);
  }

  /* ---------- إبراز كلمة البحث داخل النص المشكول ---------- */
  const normalizeChar = ch => {
    if (/[\u064B-\u065F\u0670ـ]/.test(ch)) return '';
    return ch.replace(/[إأآ]/g, 'ا').replace(/ى/g, 'ي').toLowerCase();
  };
  function highlight(el, query) {
    const q = [...String(query || '')].map(normalizeChar).join('').trim();
    if (!q || q.length < 2 || el.querySelector('mark')) return;
    const text = el.textContent; let norm = ''; const map = [];
    [...text].forEach((ch, i) => { const n = normalizeChar(ch); if (n) { norm += n; map.push(i); } });
    const at = norm.indexOf(q); if (at < 0) return;
    const start = map[at], end = (map[at + q.length - 1] ?? start) + 1;
    const frag = document.createDocumentFragment();
    frag.append(text.slice(0, start));
    const mark = document.createElement('mark'); mark.textContent = text.slice(start, end); frag.append(mark);
    frag.append(text.slice(end));
    el.replaceChildren(frag);
  }

  /* ---------- تحسين بطاقات الأذكار ---------- */
  function cardText(card) {
    const title = $('.dua-title', card)?.textContent || 'ذكر مأثور';
    const body = $('.dua-text', card)?.textContent || '';
    const ref = $('.dua-reference', card)?.textContent || '';
    return `${title}\n\n${body}\n\n${ref}\n— من «أذكاري»`;
  }
  async function copyCard(card) {
    try { await navigator.clipboard.writeText(cardText(card)); say('نُسخ الذكر، بارك الله فيك 🌿'); }
    catch { say('تعذّر النسخ من هذا المتصفح'); }
  }
  function enhanceCard(card) {
    if (card.dataset.v5) return; card.dataset.v5 = '1';
    const id = card.dataset.record;
    const title = $('.dua-title', card)?.textContent || 'ذكر مأثور';
    let actions = $('.dua-actions', card);
    if (!actions) { actions = document.createElement('div'); actions.className = 'dua-actions'; card.append(actions); }
    const toolsSpan = document.createElement('span'); toolsSpan.className = 'v5-tools';

    const favBtn = document.createElement('button');
    favBtn.type = 'button'; favBtn.className = 'v5-tool';
    const paintFav = () => {
      const on = isFav(id);
      favBtn.textContent = on ? '♥ في المفضلة' : '♡ مفضلة';
      favBtn.setAttribute('aria-pressed', String(on));
    };
    paintFav();
    favBtn.addEventListener('click', () => {
      const list = favs(); const at = list.findIndex(f => f.id === id);
      if (at >= 0) { list.splice(at, 1); say('أُزيل من المفضلة'); }
      else { list.unshift({ id, section: currentSection(), title }); say('حُفظ في مفضلتك ♡'); }
      store.set('athkary-v5-favs', list.slice(0, 60)); paintFav(); paintStrip();
    });

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button'; copyBtn.className = 'v5-tool'; copyBtn.textContent = '⧉ نسخ';
    copyBtn.addEventListener('click', () => copyCard(card));

    const shareBtn = document.createElement('button');
    shareBtn.type = 'button'; shareBtn.className = 'v5-tool'; shareBtn.textContent = '↗ مشاركة';
    shareBtn.addEventListener('click', async () => {
      const data = { title: 'أذكاري — ' + title, text: cardText(card), url: location.href };
      if (navigator.share) { try { await navigator.share(data); } catch {} }
      else copyCard(card);
    });
    toolsSpan.append(favBtn, copyBtn, shareBtn); actions.append(toolsSpan);

    /* حلقة العداد وحالة الاكتمال */
    const num = $('.count-number', card);
    const targetEl = $('.count-target', card);
    const target = targetEl ? Math.max(1, parseInt(toLatinDigits(targetEl.textContent).replace(/\D/g, ''), 10) || 1) : 1;
    if (num) {
      const count = parseInt(toLatinDigits(num.textContent).replace(/\D/g, ''), 10) || 0;
      num.innerHTML = '<b>' + num.textContent.trim() + '</b>';
      num.style.setProperty('--p', Math.min(100, Math.round(100 * count / target)));
      num.title = `قرأت ${arabicNumber(count)} من ${arabicNumber(target)}`;
      if (count >= target) card.classList.add('completed');
      const plus = $('.count-button', card);
      plus?.addEventListener('click', () => {
        store.set('athkary-v5-last', { section: currentSection(), id, title: sectionName() || title });
        if (count + 1 === target) {
          try { navigator.vibrate?.([35, 60, 35]); } catch {}
          setTimeout(() => say('أتممت العدد الوارد، تقبّل الله منك ✨'), 80);
        }
        setTimeout(paintStrip, 120);
      });
    }
    const query = $('#reader-search')?.value || (currentSection() === 'search' ? $('#global-search')?.value : '');
    if (query) highlight($('.dua-text', card), query);
  }
  const list = $('#reader-list');
  if (list) {
    const run = () => $$('.dua-card', list).forEach(enhanceCard);
    new MutationObserver(run).observe(list, { childList: true });
    run();
  }

  /* ---------- شريط تقدم القراءة وزر الصعود ---------- */
  const progress = document.createElement('div'); progress.className = 'v5-progress'; progress.innerHTML = '<i></i>';
  document.body.append(progress);
  const topBtn = document.createElement('button');
  topBtn.type = 'button'; topBtn.className = 'v5-top'; topBtn.textContent = '↑';
  topBtn.setAttribute('aria-label', 'العودة إلى الأعلى');
  topBtn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  document.body.append(topBtn);
  addEventListener('scroll', () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    progress.firstElementChild.style.width = (max > 0 ? Math.min(100, 100 * scrollY / max) : 0) + '%';
    topBtn.classList.toggle('show', scrollY > 700);
  }, { passive: true });

  /* ---------- لوحة المفاتيح ---------- */
  addEventListener('keydown', e => {
    const typing = /INPUT|TEXTAREA/.test(document.activeElement?.tagName || '');
    if (e.key === '/' && !typing) {
      e.preventDefault();
      const input = $('#reader-view')?.hidden ? $('#global-search') : $('#reader-search');
      input?.focus();
    }
    if (e.key === 'Escape') {
      if (document.body.classList.contains('focus-mode')) document.body.classList.remove('focus-mode');
      else if (!$('#reader-view')?.hidden) location.hash = 'home';
    }
  });
})();
