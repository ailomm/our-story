/* Наша история — логика сайта. Тексты правятся в js/content.js */
(() => {
  "use strict";
  const S = window.STORY;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const main = $("#main");
  const bar = $("#bar");
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------------- утилиты ---------------- */
  const esc = (s = "") => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // [[текст]] -> подсвеченная заглушка
  const rich = (s = "") => esc(s).replace(/\[\[(.+?)\]\]/g, '<mark class="todo" title="Заглушка — замени в content.js">$1</mark>');
  const plain = (s = "") => String(s).replace(/\[\[(.+?)\]\]/g, "$1");
  const norm = s => String(s).toLowerCase().replace(/ё/g, "е").replace(/[^\p{L}\p{N} ]+/gu, " ").replace(/\s+/g, " ").trim();
  const SPARK = '<svg class="spark" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 0C52 34 66 48 100 50 66 52 52 66 50 100 48 66 34 52 0 50 34 48 48 34 50 0Z"/><path d="M50 22 51 49 78 50 51 51 50 78 49 51 22 50 49 49Z" transform="rotate(45 50 50)" opacity=".55"/></svg>';
  const ORN = (() => {
    // барочный завиток: две спирали, зеркально
    const spiral = (cx, cy, r0, turns, dir) => { let d = ""; for (let i = 0; i <= 60; i++) { const t = i / 60, a = dir * t * turns * 6.283, r = r0 * (1 - t * .85); d += (i ? "L" : "M") + (cx + Math.cos(a) * r).toFixed(1) + " " + (cy + Math.sin(a) * r).toFixed(1); } return d; };
    const half = `<path d="M300 150C260 150 230 120 200 92S130 40 92 64 70 130 112 132 140 98 116 88"/><path d="M300 150C262 158 236 190 196 204S120 220 104 192 120 150 146 162"/><path d="${spiral(116, 104, 22, 1.4, -1)}"/><path d="M200 92C214 60 250 44 270 60"/><path d="M196 204C220 232 256 236 268 216"/><path d="M150 120C170 132 176 150 170 166"/>`;
    return `<svg class="orn" viewBox="0 0 600 300" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round">${half}<g transform="translate(600 0) scale(-1 1)">${half}</g><circle cx="300" cy="150" r="10"/></g></svg>`;
  })();
  const KEY_D = "M55 13a42 42 0 1 0 0 84a42 42 0 1 0 0-84zm0 22a20 20 0 1 1 0 40a20 20 0 1 1 0-40zM94 44h10v-6h8v6h6v-6h8v6h170v22h-12v26h-14v-14h-14v20h-14v-20h-14v14h-14v-26h-82v6h-8v-6h-6v6h-8v-6h-10z";
  function keySVG(have, fresh = 0) {
    const n = S.chapters.length, w = 310 / n;
    const clips = Array.from({ length: n }, (_, i) => `<clipPath id="kc${i}"><rect x="${(i * w).toFixed(1)}" y="0" width="${(w + .6).toFixed(1)}" height="110"/></clipPath>`).join("");
    const parts = Array.from({ length: n }, (_, i) => have.has(i + 1) ? `<path d="${KEY_D}" clip-path="url(#kc${i})" class="key__p${fresh === i + 1 ? " is-fresh" : ""}" fill-rule="evenodd"/>` : "").join("");
    const cuts = Array.from({ length: n - 1 }, (_, i) => `<line x1="${((i + 1) * w).toFixed(1)}" y1="6" x2="${((i + 1) * w).toFixed(1)}" y2="104"/>`).join("");
    return `<svg class="key" viewBox="0 0 310 110" aria-hidden="true"><defs>${clips}</defs><path d="${KEY_D}" class="key__ghost" fill-rule="evenodd"/>${parts}<g class="key__cuts">${cuts}</g></svg>`;
  }
  function keyRow(fresh = 0) {
    const n = S.chapters.length, have = new Set([...solved].filter(x => x <= n));
    return `<div class="keyrow">${keySVG(have, fresh)}<p class="label">Ключ · ${have.size} из ${n} частей</p></div>`;
  }
  const STAR = '<svg class="star" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 0c.4 3.2 2.8 5.6 6 6-3.2.4-5.6 2.8-6 6-.4-3.2-2.8-5.6-6-6 3.2-.4 5.6-2.8 6-6z"/></svg>';
  const LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="1"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  const ARROW = '<svg class="room__arrow" viewBox="0 0 32 32" aria-hidden="true"><path d="M4 16h24M20 8l8 8-8 8"/></svg>';
  const PLAY = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9-5.5z"/></svg>';
  const PAUSE = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5h3v11H4zM9 2.5h3v11H9z"/></svg>';

  let toastTimer;
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("is-on"), 3600);
  }

  /* ---------------- прогресс ---------------- */
  const KEY = "our-story-progress-v1";
  let preview = false;
  const PKEY = "our-story-preview";
  const checkPreview = () => { if (/[?&]all\b/.test(location.hash + location.search)) preview = true; try { if (localStorage.getItem(PKEY) === "1") preview = true; } catch (_) { /* ок */ } };
  // секрет для автора: 5 быстрых нажатий на заголовок вверху (или на заголовок заставки) — включить/выключить режим просмотра
  let pTaps = [];
  document.addEventListener("click", e => {
    if (!e.target.closest("#barTitle, .splash__title, .mapview .head__title")) return;
    const now = Date.now(); pTaps = pTaps.filter(t => now - t < 2500); pTaps.push(now);
    if (pTaps.length < 5) return;
    pTaps = [];
    let on = false; try { on = localStorage.getItem(PKEY) !== "1"; if (on) localStorage.setItem(PKEY, "1"); else localStorage.removeItem(PKEY); } catch (_) { on = !preview; }
    preview = on;
    toast(on ? "Режим просмотра включён: все главы открыты" : "Режим просмотра выключен");
    setTimeout(() => { location.hash = on ? "#/map?all" : "#/map"; if (!on) location.reload(); }, 400);
  });
  checkPreview();
  let solved = new Set();
  try { solved = new Set(JSON.parse(localStorage.getItem(KEY) || "[]")); } catch (e) { /* приватный режим */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify([...solved])); } catch (e) {} };
  const canOpen = n => preview || n === 1 || solved.has(n - 1);
  const finalOpen = () => preview || solved.has(S.chapters.length);
  const keep = href => preview ? href + "?all" : href;   // сохраняем режим предпросмотра в ссылках

  /* ---------------- роутер ---------------- */
  function parse() {
    const h = location.hash.replace(/^#/, "").replace(/\?.*$/, "") || "/";
    const parts = h.split("/").filter(Boolean);
    return parts;
  }

  function setTone({ dark = false, accent = null, title = "", showBar = true } = {}) {
    document.body.dataset.tone = dark ? "dark" : "light";
    if (accent) document.body.style.setProperty("--accent", accent); else document.body.style.removeProperty("--accent");
    $("#barTitle").textContent = title;
    bar.hidden = !showBar;
    document.querySelector('meta[name="theme-color"]').content = dark ? "#141211" : "#EFEBE4";
  }

  function render() {
    checkPreview();
    closeMenu(false);
    const [a, b] = parse();
    let html = "";
    if (!a) html = viewSplash();
    else if (a === "map") html = viewMap();
    else if (a === "chapter") html = viewChapter(+b);
    else if (a === "room" && b === "music") html = viewMusic();
    else if (a === "room" && b === "places") html = viewPlaces();
    else if (a === "final") html = viewFinal();
    else { location.hash = "#/"; return; }

    main.innerHTML = `<div class="view">${html}</div>`;
    window.scrollTo(0, 0);
    main.focus({ preventScroll: true });
    afterRender(a, b);
    // ссылки «текущей страницы» в меню
    $$(".menu a").forEach(l => l.toggleAttribute("aria-current", l.getAttribute("href") === "#/" + [a, b].filter(Boolean).join("/")));
    $$('a[href^="#/"]', document).forEach(l => { if (preview && !l.href.includes("?all")) l.setAttribute("href", keep(l.getAttribute("href"))); });
    $("#menuFinalLock").hidden = finalOpen();
  }

  window.addEventListener("hashchange", render);

  /* ================= 1. ЗАСТАВКА ================= */
  function viewSplash() {
    setTone({ dark: true, showBar: false });
    const sp = S.splash;
    const words = S.chapters.map(c => `<span>Глава ${c.roman}</span><span>${esc(plain(c.title))}</span><span>✦</span>`).join("");
    return `
    <section class="splash">
      <div class="splash__photo"><img src="${sp.photo}" alt="" fetchpriority="high"></div>
      <div class="splash__body">
        <div>
          <p class="label splash__kicker">${STAR}&nbsp;&nbsp;${esc(sp.kicker)}, ${esc(S.him)}&nbsp;&nbsp;${STAR}</p>
          <h1 class="splash__title caps">${esc(sp.title)}</h1>
          <span class="splash__script script" aria-hidden="true">${esc(sp.script)}</span>
          <div class="splash__since" aria-label="с 2018 года"><span>С<br>НАМИ</span><i></i><span>${esc(sp.since[0])}<br>${esc(sp.since[1])}</span></div>
          ${sp.together ? `<div class="counter" role="timer" aria-label="Сколько мы вместе"><p class="label counter__kicker">вместе уже</p><div class="counter__row">${["лет", "дней", "часов", "минут", "секунд"].map((u, i) => `<div class="counter__cell"><strong data-u="${i}">00</strong><span class="label">${u}</span></div>`).join("")}</div></div>` : ""}
          <p class="splash__lead">${rich(sp.lead)}</p>
          <a class="btn" href="${keep("#/map")}">${esc(sp.button)}</a>
        </div>
      </div>
      <div class="marquee" aria-hidden="true"><div class="marquee__track">${words}${words}</div></div>
    </section>`;
  }

  // счётчик «вместе уже»
  let counterTimer;
  function plural(n, f) { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? f[0] : a >= 2 && a <= 4 && (b < 10 || b >= 20) ? f[1] : f[2]; }
  const FORMS = [["год", "года", "лет"], ["день", "дня", "дней"], ["час", "часа", "часов"], ["минута", "минуты", "минут"], ["секунда", "секунды", "секунд"]];
  function tickCounter() {
    const cells = $$(".counter [data-u]");
    if (!cells.length) { clearInterval(counterTimer); return; }
    const start = new Date(S.splash.together), now = new Date();
    let years = now.getFullYear() - start.getFullYear();
    let anniv = new Date(start); anniv.setFullYear(start.getFullYear() + years);
    if (anniv > now) { years--; anniv = new Date(start); anniv.setFullYear(start.getFullYear() + years); }
    const secs = Math.floor((now - anniv) / 1000);
    const vals = [years, Math.floor(secs / 86400), Math.floor(secs % 86400 / 3600), Math.floor(secs % 3600 / 60), secs % 60];
    cells.forEach((c, i) => { c.textContent = i ? String(vals[i]).padStart(2, "0") : vals[i]; c.nextElementSibling.textContent = plural(vals[i], FORMS[i]); });
  }
  function startCounter() { clearInterval(counterTimer); if (!$(".counter")) return; tickCounter(); counterTimer = setInterval(tickCounter, 1000); }

  /* ================= 2. КАРТА ================= */
  const LAYOUT = {
    wide: { vb: [1000, 520], pts: [[80, 120], [220, 385], [365, 135], [505, 390], [645, 140], [785, 390], [920, 150]] },
    narrow: { vb: [380, 1000], pts: [[95, 70], [285, 205], [95, 340], [285, 475], [95, 610], [285, 745], [190, 905]] },
  };
  const narrowMQ = matchMedia("(max-width: 720px)");

  function smoothPath(pts) {
    if (pts.length < 2) return "";
    let d = `M${pts[0][0]},${pts[0][1]}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0]},${p2[1]}`;
    }
    return d;
  }

  function viewMap() {
    setTone({ title: "Карта" });
    const m = S.map;
    const nodes = S.chapters.map((c, i) => {
      const open = canOpen(c.id), done = solved.has(c.id);
      const cur = open && !done;
      const state = done ? "пройдена" : open ? "открыта" : "закрыта";
      const cls = done ? "is-done" : open ? "is-open" : "is-locked";
      const inner = `<span class="node__dot">${open ? c.roman : LOCK}</span><span class="node__name">${esc(plain(c.title))}</span><span class="label node__state">${state}</span>`;
      return open
        ? `<a class="node ${cls}" data-i="${i}" href="${keep("#/chapter/" + c.id)}" ${cur ? 'aria-current="step"' : ""} aria-label="Глава ${c.roman}: ${esc(plain(c.title))}, ${state}">${inner}</a>`
        : `<button class="node ${cls}" data-i="${i}" data-locked="${c.id}" aria-disabled="true" aria-label="Глава ${c.roman}: ${esc(plain(c.title))}, закрыта">${inner}</button>`;
    }).join("");
    const fo = finalOpen();
    const fin = fo
      ? `<a class="node node--final is-open" data-i="${S.chapters.length}" href="${keep("#/final")}" aria-label="Финал, открыт"><span class="node__dot">✦</span><span class="node__name">Финал</span><span class="label node__state">билет ждёт</span></a>`
      : `<button class="node node--final is-locked" data-i="${S.chapters.length}" data-locked="final" aria-disabled="true" aria-label="Финал, закрыт"><span class="node__dot">${LOCK}</span><span class="node__name">Финал</span><span class="label node__state">закрыт</span></button>`;

    return `
    <section class="mapview">
      <div class="wrap">
        <header class="head reveal">
          <p class="label">${STAR}&nbsp;&nbsp;${S.chapters.length} глав · ${S.chapters.length} загадок&nbsp;&nbsp;${STAR}</p>
          <h1 class="head__title caps">${esc(m.title)}</h1>
          <span class="head__script script" aria-hidden="true">${esc(m.script)}</span>
          <p class="head__lead">${rich(m.lead)}</p>
          ${keyRow()}
        </header>
        <div class="trail reveal" id="trail">
          <svg aria-hidden="true"><path class="trail__path trail__path--locked" id="pathAll"/><path class="trail__path" id="pathDone"/></svg>
          ${nodes}${fin}
        </div>
        <div class="rooms">
          <a class="room reveal" href="${keep("#/room/music")}"><span class="room__script script" aria-hidden="true">music</span><p class="label">Комната 01</p><h2 class="room__title">Саундтрек глав</h2>${ARROW}</a>
          <a class="room reveal" href="${keep("#/room/places")}"><span class="room__script script" aria-hidden="true">places</span><p class="label">Комната 02</p><h2 class="room__title">Наши места</h2>${placesBadge()}${ARROW}</a>
        </div>
      </div>
    </section>`;
  }

  function placesBadge() {
    let st = 0; try { st = +localStorage.getItem("our-story-places") || 0; } catch (_) {}
    const done = st >= S.places.items.length;
    return `<p class="room__badge${done ? " is-done" : ""}">${done ? "Квест пройден ✓ Сертификат твой" : "✦ Побочный квест с призом 🎁"}</p>`;
  }

  function layoutTrail() {
    const trail = $("#trail");
    if (!trail) return;
    const L = narrowMQ.matches ? LAYOUT.narrow : LAYOUT.wide;
    const svg = $("svg", trail);
    svg.setAttribute("viewBox", `0 0 ${L.vb[0]} ${L.vb[1]}`);
    $$(".node", trail).forEach(n => {
      const p = L.pts[+n.dataset.i];
      n.style.left = (p[0] / L.vb[0] * 100) + "%";
      n.style.top = (p[1] / L.vb[1] * 100) + "%";
    });
    let reach = 0; // индекс последней открытой точки
    S.chapters.forEach((c, i) => { if (canOpen(c.id)) reach = i; });
    if (finalOpen()) reach = S.chapters.length;
    $("#pathAll").setAttribute("d", smoothPath(L.pts));
    $("#pathDone").setAttribute("d", smoothPath(L.pts.slice(0, reach + 1)));
  }
  narrowMQ.addEventListener?.("change", layoutTrail);

  /* ================= 3. ГЛАВА ================= */
  const ACCENTS = { ink: "#570C11", wine: "#570C11", blue: "#3F5A78", stone: "#570C11", night: "#C98B86" };

  function viewChapter(n) {
    const c = S.chapters.find(x => x.id === n);
    if (!c) { location.hash = keep("#/map"); return ""; }
    if (!canOpen(n)) { setTimeout(() => toast("Эта глава ещё закрыта — сначала разгадай предыдущую"), 50); location.hash = keep("#/map"); return ""; }
    const dark = c.theme === "night";
    setTone({ dark, accent: ACCENTS[c.theme], title: `Глава ${c.roman} — ${plain(c.title)}` });
    const total = S.chapters.length;
    const cover = c.media[0];
    const rest = c.media.slice(1);

    const prose = !c.paragraphs?.length ? "" : `<section class="section"><div class="wrap prose"><ol class="prose__list">${c.paragraphs.map(p => `<li class="reveal"><p>${rich(p)}</p></li>`).join("")}</ol></div></section>`;
    const quote = c.quote ? `<section class="section"><figure class="wrap quote reveal"><span class="quote__line" aria-hidden="true"></span><p class="quote__script script" aria-hidden="true">твои слова</p><p class="label quote__kicker">Сказано однажды — запомнено навсегда</p><blockquote>«${rich(c.quote.text)}»</blockquote><figcaption class="label">— ${rich(c.quote.by)}</figcaption></figure></section>` : "";
    const detail = c.detail ? `<section class="section"><figure class="wrap detail reveal"><img src="${c.detail.src}" alt="${esc(c.detail.alt)}" loading="lazy"><figcaption class="label">${rich(c.detail.caption)}</figcaption></figure></section>` : "";
    const gallery = rest.length ? stripHTML(c, rest) : "";
    const videos = c.videos?.length ? `<section class="section"><div class="wrap"><p class="label reveal" style="margin-bottom:24px">${STAR}&nbsp;&nbsp;Видео</p><div class="videos">${c.videos.map(v => `
        <figure class="vid reveal"><video controls playsinline preload="none" poster="${v.poster}" src="${v.src}"></video><figcaption class="label">${rich(v.caption)}</figcaption></figure>`).join("")}</div></div></section>` : "";
    const voices = c.voices?.length ? `<section class="section"><div class="wrap"><header class="head reveal"><p class="label">${STAR}&nbsp;&nbsp;Голосовые</p><h2 class="head__title caps" style="font-size:clamp(2rem,5vw,3.5rem)">Слова, которые остались</h2></header><div class="voices">${c.voices.map((v, i) => `
        <div class="voice reveal"><button class="voice__play" data-voice="${i}" aria-label="Слушать: ${esc(plain(v.title))}">${PLAY}</button><div><div class="voice__title">${rich(v.title)}</div><div class="voice__bar"><i></i></div></div><span class="label">${rich(v.date)}</span></div>`).join("")}</div></div></section>` : "";
    const details = c.details?.length ? `<section class="section"><div class="wrap"><header class="head reveal"><p class="label">${STAR}&nbsp;&nbsp;Мелочи</p><h2 class="head__title caps" style="font-size:clamp(2rem,5vw,3.5rem)">Из чего состоит наш дом</h2></header><ul class="details">${c.details.map((d, i) => `<li class="reveal"><span>${String(i + 1).padStart(2, "0")}</span><div>${rich(d)}</div></li>`).join("")}</ul></div></section>` : "";
    const drawing = c.drawing ? `<section class="section"><figure class="wrap drawing" id="drawing">${DRAWING}<figcaption class="label">рисунок · две кружки и один ключ</figcaption></figure></section>` : "";

    const next = S.chapters.find(x => x.id === n + 1);
    const prev = S.chapters.find(x => x.id === n - 1);
    const pager = `<nav class="pager" aria-label="Главы">
        ${prev ? `<a href="${keep("#/chapter/" + prev.id)}"><span class="label">← Глава ${prev.roman}</span><strong>${esc(plain(prev.title))}</strong></a>` : `<a href="${keep("#/map")}"><span class="label">← Назад</span><strong>Карта</strong></a>`}
        ${next && canOpen(next.id) ? `<a href="${keep("#/chapter/" + next.id)}"><span class="label">Глава ${next.roman} →</span><strong>${esc(plain(next.title))}</strong></a>` : (!next && finalOpen() ? `<a href="${keep("#/final")}"><span class="label">Дальше →</span><strong>Финал</strong></a>` : `<a href="${keep("#/map")}"><span class="label">Карта →</span><strong>Все главы</strong></a>`)}
      </nav>`;

    return `
    <article class="chapter">
      <header class="chapter__hero" data-theme="${c.theme}">
        <span class="chapter__script script" aria-hidden="true">${esc(c.script)}</span>
        <span class="side side--l label" aria-hidden="true">${esc(S.him)}</span><span class="side side--r label" aria-hidden="true">${esc(S.her)}</span>
        <span class="dots" aria-hidden="true">${"<i></i>".repeat(14)}</span>
        <div class="wrap chapter__grid">
          <p class="chapter__roman" aria-hidden="true">${c.roman}</p>
          ${cover ? `<div class="chapter__cover"><img src="${cover.src}" alt="${esc(cover.alt)}" fetchpriority="high"></div>` : ""}
          <div class="chapter__meta"><span class="label">Глава ${c.roman} / ${["I", "II", "III", "IV", "V", "VI", "VII", "VIII"][total - 1]}</span><span class="label">${rich(c.when)}</span></div>
          <h1 class="chapter__title caps">${esc(plain(c.title))}</h1>
        </div>
      </header>
      ${fragsHTML(c)}
      ${marqueeHTML(c)}
      ${c.scenes ? scenesHTML(c) : ""}${prose}${c.feature && c.riddle.type !== "story" ? featureHTML(c.feature) : ""}${detail}${gallery}${c.pinned ? pinnedHTML(c.pinned) : ""}${c.bites ? bitesHTML(c.bites) : ""}${quote}${videos}${voices}${details}${drawing}
      ${c.riddle.type === "story" ? storyHTML(c) : ""}
      <section class="section" id="riddle">
        <div class="riddle__deco" aria-hidden="true">${ORN}<span class="dotart dotart--heart"></span>${SPARK}</div>
        <div class="wrap">${c.riddle.type === "story" ? (solved.has(c.id) && !preview ? solvedHTML(c) : storyEndHTML(c)) : riddleHTML(c)}${pager}</div>
      </section>
    </article>`;
  }

  /* ---------- особые блоки ---------- */
  function fragsHTML(c) {
    const pool = c.media.slice(1).filter((_, i) => i % 2 === 0).slice(0, 4);
    if (pool.length < 2) return "";
    const pos = ["30% 40%", "60% 30%", "45% 60%", "70% 50%"];
    return `<div class="frags wrap" aria-hidden="true">${pool.map((m, i) => `<span class="frag frag--${i + 1}"><img src="${m.src}" alt="" loading="lazy" style="object-position:${pos[i]}"></span>`).join("")}<span class="frags__note script">${esc(c.script)}</span></div>`;
  }
  function marqueeHTML(c) {
    const t = `${S.him} & ${S.her}  ·  Глава ${c.roman}  ·  ${plain(c.title)}  ·  ${plain(c.when)}  ·  `;
    return `<div class="marquee label" aria-hidden="true"><div class="marquee__in"><span>${esc(t.repeat(4))}</span><span>${esc(t.repeat(4))}</span></div></div>`;
  }
  function stripHTML(c, list) {
    return `<section class="strip" data-strip>
      <div class="strip__sticky">
        <header class="strip__head">
          <span class="strip__line" aria-hidden="true"></span>
          <p class="label">(${c.roman}) Наши кадры</p>
          <h2 class="strip__title script">${esc(c.script)}</h2>
          <p class="strip__lead">Листай дальше — лента поедет сама. Нажми на фото, чтобы открыть его крупно.</p>
        </header>
        <div class="strip__track">${list.map((m, i) => `
          <figure class="pol" style="--r:${[-3, 2.2, -1.4, 3, -2.4, 1.2][i % 6]}deg;--y:${[0, 26, -10, 18, -4, 30][i % 6]}px">
            <button data-lb="${i + 1}" aria-label="Открыть фото: ${esc(m.alt)}"${m.w && m.h ? ` style="aspect-ratio:${Math.max(m.w / m.h, .8).toFixed(3)}"` : ""}><img src="${m.src}" alt="${esc(m.alt)}" loading="lazy" decoding="async"></button>
            <figcaption><span class="label">${pad2(i + 1)}</span>${rich(m.cap || m.alt)}</figcaption>
          </figure>`).join("")}</div>
        <div class="strip__bar" aria-hidden="true"><i></i></div>
      </div>
    </section>`;
  }
  let strips = [];
  function onStripScroll() {
    strips.forEach(sec => {
      const tr = $(".strip__track", sec), r = sec.getBoundingClientRect();
      const span = r.height - innerHeight, max = Math.max(0, tr.scrollWidth - tr.clientWidth);
      const prog = span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0;
      tr.style.transform = `translateX(${-prog * max}px)`;
      $(".strip__bar i", sec).style.transform = `scaleX(${prog})`;
    });
  }
  function sizeStrips() {
    strips.forEach(sec => {
      const tr = $(".strip__track", sec);
      const max = Math.max(0, tr.scrollWidth - tr.clientWidth);
      sec.style.height = `calc(100dvh + ${Math.round(max * 1.1)}px)`;
    });
    onStripScroll();
  }
  let stripTick = false;
  window.addEventListener("scroll", () => { if (stripTick || !strips.length) return; stripTick = true; requestAnimationFrame(() => { stripTick = false; onStripScroll(); }); }, { passive: true });
  window.addEventListener("resize", () => strips.length && sizeStrips());
  const pad2 = n => String(n).padStart(2, "0");
  function featureHTML(f) {
    return `<section class="section"><div class="wrap feature">
      <figure class="feature__vid reveal"><video controls playsinline preload="none" poster="${f.poster}" src="${f.src}"></video></figure>
      <div class="feature__text reveal">
        <span class="feature__script script" aria-hidden="true">${esc(f.script)}</span>
        <h2 class="feature__title caps">${rich(f.title)}</h2>
        <p>${rich(f.text)}</p>
      </div>
    </div></section>`;
  }
  function pinnedHTML(p) {
    const n = p.items.length;
    return `<section class="pinsec" style="--n:${n}" data-pinned>
      <div class="pinsec__sticky">
        <div class="pinsec__text">
          <p class="label">${STAR}&nbsp;&nbsp;${rich(p.kicker)}</p>
          <h2 class="pinsec__title caps">${esc(p.title)}</h2>
          <span class="pinsec__script script" aria-hidden="true">${esc(p.script)}</span>
          <div class="pinsec__caps" aria-live="polite">${p.items.map((it, i) => `
            <div class="pinsec__cap${i === 0 ? " is-on" : ""}" data-i="${i}"><p class="label">${rich(it.label)}</p><p class="pinsec__caption">${rich(it.caption)}</p></div>`).join("")}</div>
          <div class="pinsec__count label"><span data-cur>01</span> / ${pad2(n)}</div>
          <div class="pinsec__bars" aria-hidden="true">${p.items.map((_, i) => `<i${i === 0 ? ' class="is-on"' : ""}></i>`).join("")}</div>
        </div>
        <div class="pinsec__stack">${p.items.map((it, i) => `<img class="${i === 0 ? "is-on" : ""}" src="${it.src}" alt="${esc(it.alt)}" data-i="${i}" ${i > 1 ? 'loading="lazy"' : ""}>`).join("")}</div>
        <p class="pinsec__hint label" aria-hidden="true">листай вниз ↓</p>
      </div>
    </section>`;
  }
  function bitesHTML(b) {
    return `<section class="section"><div class="wrap">
      <header class="head reveal"><p class="label">${STAR}&nbsp;&nbsp;${rich(b.kicker)}</p><h2 class="head__title caps">${esc(b.title)}</h2><span class="head__script script" aria-hidden="true">${esc(b.script)}</span><p class="head__lead">${rich(b.lead)}</p></header>
      <div class="bites">${b.items.map((it, i) => `
        <figure class="bite reveal" style="--r:${[-2.5, 1.8, -1.2, 2.4][i % 4]}deg">
          <div class="bite__img"><img src="${it.src}" alt="${esc(it.alt)}" loading="lazy"></div>
          <span class="bite__stamp script" aria-hidden="true">кусь № ${i + 1}</span>
          <figcaption class="label">${rich(it.date)}</figcaption>
        </figure>`).join("")}</div>
      ${b.counter ? `<div class="bites__counter reveal"><div><span class="label">${esc(b.counter[0])}</span><strong>${esc(b.counter[1])}</strong></div><div><span class="label">${esc(b.counter[2])}</span><strong>${esc(b.counter[3])}</strong></div></div>` : ""}
    </div></section>`;
  }
  function compareHTML(c) {
    return `<section class="section"><div class="wrap">
      <header class="head reveal"><h2 class="head__title caps">${esc(c.title)}</h2><span class="head__script script" aria-hidden="true">${esc(c.script)}</span></header>
      <div class="cmp reveal" style="--x:50%">
        <img src="${c.before.src}" alt="${esc(c.before.alt)}" loading="lazy">
        <img class="cmp__after" src="${c.after.src}" alt="${esc(c.after.alt)}" loading="lazy">
        <span class="cmp__line" aria-hidden="true"><i></i></span>
        <span class="cmp__lab cmp__lab--l label" aria-hidden="true">${esc(c.before.label)}</span>
        <span class="cmp__lab cmp__lab--r label" aria-hidden="true">${esc(c.after.label)}</span>
        <input class="cmp__range" type="range" min="0" max="100" value="50" aria-label="Сравнить: ${esc(c.before.label)} слева, ${esc(c.after.label)} справа">
      </div>
      <p class="label" style="text-align:center;margin-top:16px;opacity:.7">${rich(c.note)}</p>
    </div></section>`;
  }
  let pinnedSecs = [];
  function onPinScroll() {
    pinnedSecs.forEach(sec => {
      const r = sec.getBoundingClientRect();
      const span = r.height - innerHeight;
      const prog = span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0;
      const n = +getComputedStyle(sec).getPropertyValue("--n");
      const idx = Math.min(n - 1, Math.floor(prog * n));
      if (sec._idx === idx) return;
      sec._idx = idx;
      $$(".pinsec__stack img", sec).forEach(im => im.classList.toggle("is-on", +im.dataset.i === idx));
      $$(".pinsec__cap", sec).forEach(cp => cp.classList.toggle("is-on", +cp.dataset.i === idx));
      $$(".pinsec__bars i", sec).forEach((b, i) => b.classList.toggle("is-on", i <= idx));
      $("[data-cur]", sec).textContent = pad2(idx + 1);
      sec.classList.toggle("is-started", prog > 0.02);
    });
  }
  let pinTick = false;
  window.addEventListener("scroll", () => { if (pinTick || !pinnedSecs.length) return; pinTick = true; requestAnimationFrame(() => { pinTick = false; onPinScroll(); }); }, { passive: true });
  window.addEventListener("resize", () => pinnedSecs.length && onPinScroll());
  let gateObs;
  function initGate() {
    gateObs?.disconnect();
    const games = $$("[data-game]", main), box = $(".riddle:not(.is-solved)", main);
    if (!games.length || !box) return;
    const gate = $(".gate", box);
    if (!gate) return;
    const upd = () => {
      const left = games.filter(g => !g.classList.contains("is-done"));
      const locked = left.length > 0;
      box.classList.toggle("is-locked", locked); gate.hidden = !locked;
      $$("input, button", box).forEach(el => { if (!el.closest(".gate")) el.disabled = locked; });
      $(".gate__n", gate).textContent = `Пройдено ${games.length - left.length} из ${games.length}${left.length ? " · осталось: " + left.map(g => g.dataset.game).join(", ") : ""}`;
      if (!locked && box._wasLocked) toast("Загадка главы открыта");
      box._wasLocked = locked;
    };
    gateObs = new MutationObserver(upd);
    games.forEach(g => gateObs.observe(g, { attributes: true, attributeFilter: ["class"] }));
    upd();
  }
  function initSpecial() {
    initFrost();
    initPuzzle();
    initMemory();
    initGuess();
    initToys();
    initGate();
    pinnedSecs = $$("[data-pinned]", main);
    strips = reduceMotion ? [] : $$("[data-strip]", main);
    if (reduceMotion) $$("[data-strip]", main).forEach(x => x.classList.add("is-static"));
    if (strips.length) { sizeStrips(); $$(".strip img", main).forEach(im => im.complete || im.addEventListener("load", sizeStrips, { once: true })); }
    pinnedSecs.forEach(sec => { sec._idx = 0; });
    $$(".cmp", main).forEach(box => {
      const r = $(".cmp__range", box);
      const set = () => box.style.setProperty("--x", r.value + "%");
      r.addEventListener("input", set); set();
    });
  }

  /* ---------- глава-квест (история с пропусками) ---------- */
  function storyBlanks(c) {
    const list = [];
    c.riddle.parts.forEach(p => { if (p.text) p.text.replace(/\{\{(.+?)\}\}/g, (_, v) => { list.push(v.split("|")); return ""; }); });
    return list;
  }
  /* ---------- части истории: текст, переписка, фото, небо, «замёрзшее» фото ---------- */
  function partHTML(c, p, fill) {
    if (p.feature) return c.feature ? featureHTML(c.feature) : "";
    if (p.sky) return skyHTML(p);
    if (p.frost) return frostHTML(p);
    if (p.puzzle) return puzzleHTML(p);
    if (p.memory) return memoryHTML(p);
    if (p.postcard) return postcardHTML(p);
    if (p.tiles) return tilesHTML(p);
    if (p.guess) return guessHTML(p);
    if (p.map) return mapHTML(p);
    if (p.chat || p.chats) {
      const imgs = (p.chats || [p.chat]).map(src => `<img src="${src}" alt="Скриншот нашей переписки" loading="lazy">`).join("");
      return `<section class="story__chat wrap reveal"><figure${(p.chats || []).length > 1 ? ' class="is-pair"' : ""}>${imgs}<figcaption class="label">${rich(p.caption || "")}</figcaption></figure></section>`;
    }
    if (p.photo || p.photos) {
      const list = p.photos || [p.photo];
      const imgs = list.map(m => `<img src="${m.src}" alt="${esc(m.alt)}" width="${m.w}" height="${m.h}" loading="lazy" decoding="async">`).join("");
      return `<section class="story__chat story__photo wrap reveal"><figure${list.length > 1 ? ' class="is-pair"' : p.wide ? ' class="is-wide"' : ""}>${imgs}<figcaption class="label">${rich(p.caption || "")}</figcaption></figure></section>`;
    }
    const hd = (p.head || "").split(" · ");
    return `<section class="story__part wrap reveal">${hd.length > 1 ? `<p class="story__head"><span class="label">${esc(hd[0])}</span><span class="story__h">${esc(hd.slice(1).join(" · "))}</span></p>` : `<p class="label story__head">${esc(p.head || "")}</p>`}<p class="story__text">${fill(p.text)}</p></section>`;
  }
  function scenesHTML(c) {
    return `<div class="story story--scenes">${c.scenes.map(p => partHTML(c, p, t => rich(t))).join("")}</div>`;
  }
  function skyHTML(p) {
    const K = window.SKY;
    if (!K) return "";
    const R = K.r, pad = 34, f = v => Math.round(v * 10) / 10;
    const stars = K.stars.map(([x, y, m]) => `<circle cx="${x}" cy="${y}" r="${Math.max(0.8, (5.2 - m) * 0.62).toFixed(2)}"${m < 1.6 ? ` class="tw" style="animation-delay:${f((x * 7 + y * 3) % 30 / 10)}s"` : ""}/>`).join("");
    const lines = K.lines.map(([a, b, c, d]) => `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}"/>`).join("");
    const labels = K.labels.map(([x, y, n]) => `<text x="${x}" y="${y}" text-anchor="middle">${esc(n)}</text>`).join("");
    const named = K.named.map(([x, y, n]) => `<text x="${f(x + 6)}" y="${f(y - 6)}">${esc(n)}</text>`).join("");
    const planets = K.planets.map(o => o.name === "Луна"
      ? `<circle class="sky__glow" cx="${o.x}" cy="${o.y}" r="26"/><circle class="sky__moon" cx="${o.x}" cy="${o.y}" r="9"/><text class="sky__pl" x="${f(o.x + 14)}" y="${f(o.y + 4)}">Луна</text>`
      : `<circle class="sky__planet" cx="${o.x}" cy="${o.y}" r="3.4"/><text class="sky__pl" x="${f(o.x - 8)}" y="${f(o.y + 4)}" text-anchor="end">${esc(o.name)}</text>`).join("");
    const V = R + pad;
    return `<section class="sky" data-sky>
      <div class="wrap sky__in">
        <div class="sky__text reveal">
          <p class="label">${STAR}&nbsp;&nbsp;${esc(p.title || "Небо")}</p>
          <h2 class="sky__title caps">21 · 12 · 2018</h2>
          <p>${rich(p.text)}</p>
          <p class="label sky__coords">48.46° N · 35.05° E · 21:30</p>
          <button class="link-btn" type="button" data-sky-toggle>показать созвездия</button>
        </div>
        <figure class="sky__map reveal">
          <svg viewBox="${-V} ${-V} ${2 * V} ${2 * V}" role="img" aria-label="Карта звёздного неба над Днепром 21 декабря 2018 года в 21:30">
            <defs>
              <radialGradient id="skyg" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#1D2442"/><stop offset="1" stop-color="#0B0E1C"/></radialGradient>
              <clipPath id="skyc"><circle r="${R}"/></clipPath>
              <filter id="skyb" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="8"/></filter>
            </defs>
            <circle class="sky__bg" r="${R}"/>
            <g clip-path="url(#skyc)">
              <g class="sky__lines">${lines}</g>
              <g class="sky__stars">${stars}</g>
              ${planets}
              <g class="sky__names">${labels}${named}</g>
            </g>
            <circle class="sky__ring" r="${R}"/>
            <circle class="sky__ring sky__ring--thin" r="${R + 10}"/>
            <g class="sky__dir"><text x="0" y="${-R - 16}" text-anchor="middle">С</text><text x="0" y="${R + 26}" text-anchor="middle">Ю</text><text x="${-R - 18}" y="4" text-anchor="middle">В</text><text x="${R + 18}" y="4" text-anchor="middle">З</text></g>
          </svg>
        </figure>
      </div>
    </section>`;
  }
  function frostHTML(p) {
    const f = p.frost;
    return `<section class="story__chat story__frost wrap reveal" data-game="стекло">
      <figure class="frost" data-frost style="aspect-ratio:${f.w} / ${f.h}">
        <img src="${f.src}" alt="${esc(f.alt)}" loading="lazy" decoding="async">
        <canvas aria-hidden="true"></canvas>
        <p class="frost__hint label">${esc(p.hint || "Потри стекло")}</p>
      </figure>
      <p class="frost__cap label">${rich(p.caption || "")}</p>
    </section>`;
  }
  function puzzleHTML(p) {
    const f = p.puzzle, N = 3;
    let order;
    do { order = [...Array(N * N).keys()].sort(() => Math.random() - 0.5); } while (order.every((v, i) => v === i));
    const tiles = order.map((v, i) => `<button class="pz__tile" type="button" data-v="${v}" aria-label="Кусочек ${i + 1}" style="background-image:url('${f.src}');background-position:${(v % N) * 50}% ${Math.floor(v / N) * 50}%"></button>`).join("");
    return `<section class="story__chat story__puzzle wrap reveal" data-game="пазл">
      <p class="label pz__tag">${STAR} ${esc(p.title || "Пазл")} ${STAR}</p>
      <p class="pz__hint">${rich(p.hint || "")}</p>
      <div class="pz" data-puzzle style="aspect-ratio:${f.w} / ${f.h}" role="group" aria-label="${esc(f.alt)}">${tiles}</div>
      <p class="pz__done label" aria-live="polite">${rich(p.done || "")}</p>
    </section>`;
  }
  function initPuzzle() {
    $$("[data-puzzle]", main).forEach(box => {
      let pick = null;
      const sec = box.parentNode;
      const check = () => {
        if ($$(".pz__tile", box).every((t, i) => +t.dataset.v === i)) { box.classList.add("is-done"); sec.classList.add("is-done"); }
      };
      const swap = (a, b) => {
        const [va, vb] = [a.dataset.v, b.dataset.v], [pa, pb] = [a.style.backgroundPosition, b.style.backgroundPosition];
        a.dataset.v = vb; b.dataset.v = va; a.style.backgroundPosition = pb; b.style.backgroundPosition = pa;
      };
      box.addEventListener("click", e => {
        const t = e.target.closest(".pz__tile");
        if (!t || box.classList.contains("is-done")) return;
        if (!pick) { pick = t; t.classList.add("is-pick"); return; }
        pick.classList.remove("is-pick");
        if (pick !== t) { swap(pick, t); check(); }
        pick = null;
      });
    });
  }
  function memoryHTML(p) {
    const cards = [...p.memory, ...p.memory].map((src, i) => ({ src, k: p.memory.indexOf(src) })).sort(() => Math.random() - 0.5);
    return `<section class="story__chat story__memory wrap reveal" data-game="пары">
      <p class="label pz__tag">${STAR} ${esc(p.title || "Найди пару")} ${STAR}</p>
      <p class="pz__hint">${rich(p.hint || "")}</p>
      <div class="mem" data-memory>${cards.map((c, i) => `<button class="mem__card" type="button" data-k="${c.k}" aria-label="Карточка ${i + 1}"><span class="mem__face mem__back" aria-hidden="true">${STAR}</span><span class="mem__face mem__front"><img src="${c.src}" alt="" loading="lazy"></span></button>`).join("")}</div>
      <p class="pz__done label" aria-live="polite">${rich(p.done || "")}</p>
    </section>`;
  }
  function initMemory() {
    $$("[data-memory]", main).forEach(box => {
      let open = [], busy = false;
      box.addEventListener("click", e => {
        const c = e.target.closest(".mem__card");
        if (!c || busy || c.classList.contains("is-open")) return;
        c.classList.add("is-open"); open.push(c);
        if (open.length < 2) return;
        const [a, b] = open; open = [];
        if (a.dataset.k === b.dataset.k) {
          a.classList.add("is-match"); b.classList.add("is-match");
          if ($$(".mem__card", box).every(x => x.classList.contains("is-match"))) box.parentNode.classList.add("is-done");
        } else {
          busy = true;
          setTimeout(() => { a.classList.remove("is-open"); b.classList.remove("is-open"); busy = false; }, 900);
        }
      });
    });
  }
  function postcardHTML(p) {
    const f = p.postcard;
    return `<section class="story__chat story__card wrap reveal" data-game="открытка">
      <p class="label pz__tag">${STAR} ${esc(p.title || "Открытка")} ${STAR}</p>
      <p class="pz__hint">${rich(p.hint || "")}</p>
      <button class="pc" type="button" data-postcard aria-label="Перевернуть открытку" style="aspect-ratio:${f.w} / ${f.h}">
        <span class="pc__in">
          <span class="pc__face pc__front"><img src="${f.src}" alt="${esc(f.alt)}" loading="lazy"></span>
          <span class="pc__face pc__back"><span class="pc__text">${rich(p.text || "")}</span><span class="pc__side"><span class="pc__stamp label">${esc(p.stamp || "")}</span><i></i><i></i><i></i></span></span>
        </span>
      </button>
    </section>`;
  }
  function tilesHTML(p) {
    const f = typeof p.tiles === "object" ? p.tiles : null, tall = f && f.h > f.w;
    const tiles = Array.from({ length: 12 }, (_, i) => `<button class="tile" type="button" aria-label="Плитка ${i + 1}" style="--r:${(i % 2 ? -1 : 1) * (10 + (i * 7) % 14)}deg"></button>`).join("");
    if (!f) return `<section class="story__chat story__tiles wrap reveal" data-game="плитка">
      <p class="label pz__tag">${STAR} ${esc(p.title || "Плитка")} ${STAR}</p>
      <p class="pz__hint">${rich(p.hint || "")}</p>
      <div class="tiles" data-tiles><p class="tiles__msg">${rich(p.done || "")}</p>${tiles}</div>
    </section>`;
    return `<section class="story__chat story__tiles wrap reveal" data-game="плитка">
      <p class="label pz__tag">${STAR} ${esc(p.title || "Плитка")} ${STAR}</p>
      <p class="pz__hint">${rich(p.hint || "")}</p>
      <div class="tiles tiles--photo${tall ? " tiles--tall" : ""}" data-tiles style="aspect-ratio:${f.w} / ${f.h}"><img class="tiles__img" src="${f.src}" alt="${esc(f.alt)}">${tiles}</div>
      <p class="pz__done label" aria-live="polite">${rich(p.done || "")}</p>
    </section>`;
  }
  function guessHTML(p) {
    const q = p.guess;
    const items = q.map((g, i) => `<div class="gs__q" data-q="${i}"${i ? " hidden" : ""}>
        <p class="label gs__n">Фото ${i + 1} из ${q.length}</p>
        <figure class="gs__fig"><img src="${g.photo.src}" alt="${esc(g.photo.alt)}" width="${g.photo.w}" height="${g.photo.h}"></figure>
        <div class="gs__opts">${g.options.map(o => `<button class="gs__opt" type="button" data-ok="${o === g.answer ? 1 : 0}">${esc(o)}</button>`).join("")}</div>
        <p class="gs__cap" hidden>${rich(g.caption || "")}</p>
        ${i < q.length - 1 ? `<button class="gs__next label" type="button" hidden>Следующее фото →</button>` : ""}
      </div>`).join("");
    return `<section class="story__chat story__guess wrap reveal" data-game="угадай событие">
      <p class="label pz__tag">${STAR} ${esc(p.title || "Угадай событие")} ${STAR}</p>
      <p class="pz__hint">${rich(p.hint || "")}</p>
      <div class="gs" data-guess>${items}</div>
      <p class="pz__done label" aria-live="polite">${rich(p.done || "")}</p>
    </section>`;
  }
  function initGuess() {
    $$("[data-guess]", main).forEach(box => {
      box.addEventListener("click", e => {
        const nx = e.target.closest(".gs__next");
        if (nx) {
          const q = nx.closest(".gs__q"); q.hidden = true;
          const n = q.nextElementSibling;
          if (n) { n.hidden = false; box.scrollIntoView({ block: "nearest", behavior: reduceMotion ? "auto" : "smooth" }); }
          return;
        }
        const b = e.target.closest(".gs__opt"); if (!b) return;
        const q = b.closest(".gs__q"); if (q.classList.contains("is-ok")) return;
        if (b.dataset.ok !== "1") { b.classList.add("is-no"); b.disabled = true; return; }
        b.classList.add("is-yes"); q.classList.add("is-ok");
        $$(".gs__opt", q).forEach(x => { x.disabled = true; });
        $(".gs__cap", q).hidden = false;
        const nb = $(".gs__next", q); if (nb) nb.hidden = false;
        if ($$(".gs__q", box).every(x => x.classList.contains("is-ok"))) box.parentNode.classList.add("is-done");
      });
    });
  }
  function mapHTML(p) {
    const m = p.map, [x0, y0, x1, y1] = m.bbox, k = Math.cos(((y0 + y1) / 2) * Math.PI / 180);
    const W = 1000, H = Math.round(W * (y1 - y0) / ((x1 - x0) * k));
    const P = ([x, y]) => [((x - x0) / (x1 - x0) * W).toFixed(1), ((y1 - y) / (y1 - y0) * H).toFixed(1)];
    const coast = m.coast.map(P);
    const sea = `M${P([m.coast[0][0], y0 - .02]).join(" ")} L${coast.map(c => c.join(" ")).join(" L")} L${P([x1 + .03, m.coast[m.coast.length - 1][1]]).join(" ")} L${P([x1 + .03, y0 - .02]).join(" ")} Z`;
    const line = `M${coast.map(c => c.join(" ")).join(" L")}`;
    const pins = m.places.map(pl => P(pl.at));
    const route = `M${pins.map(c => c.join(" ")).join(" L")}`;
    const waves = Array.from({ length: 7 }, (_, i) => { const [wx, wy] = P([x1 - .003 - (i % 2) * .004, y0 + .004 + i * .0045]); return `<path d="M${wx} ${wy} q8 -6 16 0 t16 0" />`; }).join("");
    const grid = Array.from({ length: 9 }, (_, i) => `<line x1="${i * W / 8}" y1="0" x2="${i * W / 8}" y2="${H}"/>`).join("") + Array.from({ length: 7 }, (_, i) => `<line x1="0" y1="${i * H / 6}" x2="${W}" y2="${i * H / 6}"/>`).join("");
    return `<section class="story__chat story__map wrap reveal" data-game="карта">
      <p class="label pz__tag">${STAR} ${esc(m.title)} ${STAR}</p>
      <p class="pz__hint">${rich(m.hint)}</p>
      <div class="omap" data-map>
        <div class="omap__stage"><svg class="omap__svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Карта центра Одессы с отмеченными местами">
          <defs><pattern id="omapHatch" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><line x1="0" y1="0" x2="0" y2="9" class="omap__hatch"/></pattern></defs>
          <g class="omap__grid">${grid}</g>
          <path d="${sea}" class="omap__sea"/><path d="${sea}" fill="url(#omapHatch)"/>
          <path d="${line}" class="omap__coast"/>
          <g class="omap__waves">${waves}</g>
          ${(m.streets || []).map((st, si) => { const pp = st.pts.map(P); return `<path id="ost${si}" d="M${pp.map(c => c.join(" ")).join(" L")}" class="omap__street"/>${st.t ? `<text class="omap__stl" dy="-8"><textPath href="#ost${si}" startOffset="50%" text-anchor="middle">${esc(st.t)}</textPath></text>` : ""}`; }).join("")}
          ${(m.marks || []).map(mk => { const [mx, my] = P(mk.at); return `<g class="omap__mark"><rect x="${(+mx - 4).toFixed(1)}" y="${(+my - 4).toFixed(1)}" width="8" height="8" transform="rotate(45 ${mx} ${my})"/><text x="${(+mx + 12).toFixed(1)}" y="${(+my + 4).toFixed(1)}">${esc(mk.t)}</text></g>`; }).join("")}
          <path d="${route}" class="omap__route"/>
          ${m.labels.map(l => { const [lx, ly] = P(l.at); return `<text x="${lx}" y="${ly}" class="omap__lab${l.big ? " omap__lab--big" : ""}" text-anchor="middle">${esc(l.t)}</text>`; }).join("")}
          <g class="omap__rose" transform="translate(${W - 70} ${H - 80})"><circle r="30"/><path d="M0 -40 L6 0 L0 40 L-6 0Z"/><text y="-46" text-anchor="middle">N</text></g>
        </svg>
        ${m.places.map((pl, i) => { const [px, py] = pins[i]; return `<button class="omap__pin" type="button" data-pin="${i}" style="left:${(px / W * 100).toFixed(2)}%;top:${(py / H * 100).toFixed(2)}%" aria-label="${esc(pl.name)}"><span><b>${i + 1}</b></span></button>`; }).join("")}</div>
        <figure class="omap__card" hidden><button class="omap__x" type="button" aria-label="Закрыть">×</button><img alt=""><figcaption><span class="label omap__n"></span><strong class="omap__name"></strong><span class="omap__t"></span></figcaption></figure>
      </div>
      <p class="label omap__count" aria-live="polite">Открыто 0 из ${m.places.length}</p>
      <p class="pz__done label">${rich(m.done || "")}</p>
    </section>`;
  }
  function initMap(c) {
    $$("[data-map]", main).forEach(box => {
      const part = c?.scenes?.find(x => x.map); if (!part) return;
      const m = part.map, seen = new Set(), card = $(".omap__card", box), sec = box.parentNode;
      const show = i => {
        const pl = m.places[i];
        $("img", card).src = pl.photo.src; $("img", card).alt = pl.photo.alt;
        $(".omap__n", card).textContent = `Место ${i + 1} из ${m.places.length}`;
        $(".omap__name", card).textContent = plain(pl.name); $(".omap__t", card).innerHTML = rich(pl.text);
                card.hidden = false; seen.add(i);
        $$(".omap__pin", box).forEach(b => b.classList.toggle("is-on", +b.dataset.pin === i));
        $(`[data-pin="${i}"]`, box).classList.add("is-seen");
        $(".omap__count", sec).textContent = `Открыто ${seen.size} из ${m.places.length}`;
        if (seen.size === m.places.length) sec.classList.add("is-done");
      };
      box.addEventListener("click", e => {
        const b = e.target.closest("[data-pin]"); if (b) { show(+b.dataset.pin); return; }
        if (e.target.closest(".omap__x")) { card.hidden = true; $$(".omap__pin", box).forEach(x => x.classList.remove("is-on")); }
      });
    });
  }
  function initToys() {
    $$("[data-postcard]", main).forEach(b => b.addEventListener("click", () => { b.classList.toggle("is-flip"); b.closest("[data-game]")?.classList.add("is-done"); }));
    $$("[data-tiles]", main).forEach(box => {
      box.addEventListener("click", e => {
        const t = e.target.closest(".tile");
        if (!t || t.classList.contains("is-out")) return;
        if (!t.classList.contains("is-cracked")) { t.classList.add("is-cracked"); return; }
        t.classList.add("is-out"); t.setAttribute("tabindex", "-1");
        if ($$(".tile", box).every(x => x.classList.contains("is-out"))) box.parentNode.classList.add("is-done");
      });
    });
  }
  function initFrost() {
    $$("[data-frost]", main).forEach(fig => {
      const cv = $("canvas", fig), ctx = cv.getContext("2d");
      const box = fig.getBoundingClientRect();
      const W = box.width, H = box.height, d = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(W * d); cv.height = Math.round(H * d); ctx.setTransform(d, 0, 0, d, 0, 0);
      const g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, "rgba(236,241,245,.97)"); g.addColorStop(1, "rgba(201,213,224,.95)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      ctx.strokeStyle = "rgba(255,255,255,.6)"; ctx.lineWidth = 0.8;
      for (let i = 0; i < 80; i++) {
        const x = rnd() * W, y = rnd() * H, l = 6 + rnd() * 24;
        for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + rnd() * 0.3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke(); }
      }
      for (let i = 0; i < 1400; i++) { ctx.fillStyle = `rgba(255,255,255,${(rnd() * 0.6).toFixed(2)})`; ctx.fillRect(rnd() * W, rnd() * H, 1.3, 1.3); }
      let moves = 0, done = false;
      const melt = () => { if (done) return; done = true; fig.classList.add("is-warm"); fig.parentNode.classList.add("is-done"); };
      const rub = e => {
        if (done) return;
        const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, rad = Math.max(30, W * 0.07);
        ctx.globalCompositeOperation = "destination-out";
        const rg = ctx.createRadialGradient(x, y, 0, x, y, rad);
        rg.addColorStop(0, "rgba(0,0,0,1)"); rg.addColorStop(0.6, "rgba(0,0,0,.8)"); rg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
        ctx.globalCompositeOperation = "source-over";
        fig.classList.add("is-rubbing");
        if (++moves % 10 === 0) {
          const px = ctx.getImageData(0, 0, cv.width, cv.height).data;
          let t = 0, clear = 0;
          for (let i = 3; i < px.length; i += 4 * 37) { t++; if (px[i] < 80) clear++; }
          if (clear / t > 0.45) melt();
        }
      };
      cv.addEventListener("pointermove", e => { if (e.pointerType === "mouse" || e.buttons) rub(e); });
      cv.addEventListener("pointerdown", e => { try { cv.setPointerCapture(e.pointerId); } catch (_) { /* ок */ } rub(e); });
      $(".frost__btn", fig.parentNode)?.addEventListener("click", melt);
    });
    $$("[data-sky-toggle]", main).forEach(b => b.addEventListener("click", () => {
      const on = b.closest("[data-sky]").classList.toggle("show-names");
      b.textContent = on ? "скрыть созвездия" : "показать созвездия";
    }));
  }
  function storyHTML(c) {
    const r = c.riddle, done = solved.has(c.id) && !preview;
    let k = 0;
    const fill = t => esc(t).replace(/\{\{(.+?)\}\}/g, (_, v) => {
      const ans = v.split("|"), i = k++;
      const w = Math.max(...ans.map(a => a.length)) + 1;
      return `<input class="blank${done ? " is-ok" : ""}" form="storyForm" data-b="${i}" style="--w:${w}" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Пропуск ${i + 1}" ${done ? `value="${esc(ans[0])}" disabled` : ""}>`;
    });
    const parts = r.parts.map(p => partHTML(c, p, fill)).join("");
    return `<div class="story" data-story="${c.id}">
      <section class="section"><div class="wrap"><div class="riddle story__intro reveal">
        <p class="label riddle__tag">${STAR} ${esc(r.title)} ${STAR}</p>
        <p class="riddle__q" style="margin:0">${rich(r.question)}</p>
      </div></div></section>
      ${parts}
    </div>`;
  }
  function storyEndHTML(c) {
    return `<form id="storyForm" class="riddle story__end" data-ch="${c.id}" novalidate>
      <p class="label riddle__tag">${STAR} Проверка ${STAR}</p>
      <p class="riddle__q">Все пропуски заполнены? Тогда проверяй.</p>
      <p class="err" id="err" aria-live="polite"></p>
      <div class="riddle__actions"><button class="btn btn--solid" type="submit">Проверить</button><button class="link-btn" type="button" data-hint>подсказка</button></div>
      <p class="riddle__hint" id="hint" hidden>${rich(c.riddle.hint)}</p>
    </form>`;
  }
  function bindStory(c, win) {
    const box = $(`.story__end[data-ch="${c.id}"]`);
    if (!box) return;
    const answers = storyBlanks(c);
    const inputs = $$(".blank");
    const err = $("#err", box);
    inputs.forEach((inp, i) => {
      inp.addEventListener("input", () => { inp.classList.remove("is-bad", "is-ok"); err.textContent = ""; });
      inp.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); (inputs[i + 1] || $("button[type=submit]", box)).focus(); } });
    });
    $("[data-hint]", box).addEventListener("click", () => {
      $("#hint", box).hidden = false;
      inputs.forEach((inp, i) => { inp.placeholder = answers[i][0][0] + "…"; });
    });
    box.addEventListener("submit", e => {
      e.preventDefault();
      let bad = 0, empty = 0, first = null;
      inputs.forEach((inp, i) => {
        const v = norm(inp.value);
        const ok = !!v && answers[i].some(a => norm(a) === v);
        if (!v) empty++; else if (!ok) bad++;
        inp.classList.toggle("is-ok", ok); inp.classList.toggle("is-bad", !!v && !ok);
        if (!ok && !first) first = inp;
      });
      if (!first) { inputs.forEach(x => { x.disabled = true; }); win(); return; }
      err.textContent = empty ? `Осталось пустых пропусков: ${empty}${bad ? `, неверных: ${bad}` : ""}.` : `Неверных слов: ${bad}. Они подчёркнуты красным.`;
      first.focus({ preventScroll: true });
      first.scrollIntoView({ block: "center", behavior: reduceMotion ? "auto" : "smooth" });
    });
  }

  /* ---------- загадки ---------- */
  function riddleHTML(c) {
    const r = c.riddle;
    if (solved.has(c.id) && !preview) return solvedHTML(c);
    let body = "";
    if (r.type === "code") {
      body = `<form novalidate data-form="code">
        <div class="code" role="group" aria-label="Код из четырёх цифр">
          ${[0, 1, 2, 3].map(i => `${i === 2 ? '<span class="code__sep" aria-hidden="true"></span>' : ""}<input inputmode="numeric" pattern="[0-9]*" maxlength="1" autocomplete="off" aria-label="Цифра ${i + 1} из 4" data-ci="${i}">`).join("")}
        </div>
        <p class="err" id="err" aria-live="polite"></p>
        <div class="riddle__actions"><button class="btn btn--solid" type="submit">Проверить</button><button class="link-btn" type="button" data-hint>подсказка</button></div>
      </form>`;
    } else if (r.type === "crossword") {
      body = crosswordHTML(r);
    } else {
      body = `${r.type === "rebus" ? REBUS : ""}<form novalidate data-form="text">
        <div class="field"><label class="label" for="ans">Твой ответ</label><input class="input" id="ans" name="ans" autocomplete="off" autocapitalize="off" spellcheck="false" aria-describedby="err"></div>
        <p class="err" id="err" aria-live="polite"></p>
        <div class="riddle__actions"><button class="btn btn--solid" type="submit">Проверить</button><button class="link-btn" type="button" data-hint>подсказка</button></div>
      </form>`;
    }
    return `<div class="riddle reveal" data-ch="${c.id}">
      <p class="label riddle__tag">${STAR} ${esc(r.title)} ${STAR}</p>
      <div class="gate" hidden><span class="gate__lock" aria-hidden="true">${LOCK}</span><p class="gate__t">Загадка откроется, когда пройдёшь все игры этой главы</p><p class="label gate__n" aria-live="polite"></p></div>
      <p class="riddle__q">${rich(r.question)}</p>
      ${body}
      <p class="riddle__hint" id="hint" hidden>${rich(r.hint)}</p>
    </div>`;
  }

  function solvedHTML(c) {
    const next = S.chapters.find(x => x.id === c.id + 1);
    const to = next ? `#/chapter/${next.id}` : "#/final";
    const label = next ? `Глава ${next.roman}: ${plain(next.title)}` : "Открыть финал";
    return `<div class="riddle is-solved" data-ch="${c.id}">
      <p class="label riddle__tag">${STAR} Разгадано ${STAR}</p>
      <div class="solved">
        <span class="solved__script script" aria-hidden="true">${next ? "well done" : "the end?"}</span>
        <p class="riddle__q" style="margin:0">${next ? "Следующая глава открыта. А ещё тебе достаётся кусочек ключа." : "Все главы пройдены — ключ собран целиком. Осталось найти, что он открывает."}</p>
        ${keyRow(c.id)}
        <a class="btn btn--solid" href="${keep(to)}">${esc(label)} →</a>
      </div>
    </div>`;
  }

  function crosswordHTML(r) {
    const keyCol = Math.max(...r.words.map(w => w.key));
    const width = Math.max(...r.words.map(w => keyCol - w.key + w.answer.length));
    const cols = `32px repeat(${width}, auto)`;
    const rows = r.words.map((w, wi) => {
      const off = keyCol - w.key;
      let cells = `<span class="cw__n" style="grid-row:${wi + 1};grid-column:1">${wi + 1}</span>`;
      [...w.answer].forEach((ch, li) => {
        cells += `<input class="cw__cell${li === w.key ? " is-key" : ""}" style="grid-row:${wi + 1};grid-column:${off + li + 2}" maxlength="1" autocomplete="off" autocapitalize="characters" spellcheck="false" data-w="${wi}" data-l="${li}" aria-label="Слово ${wi + 1}, буква ${li + 1} из ${w.answer.length}${li === w.key ? ", выделенный столбец" : ""}">`;
      });
      return cells;
    }).join("");
    return `<form novalidate data-form="crossword">
      <div class="cw"><div class="cw__grid" style="grid-template-columns:${cols};--cols:${width}">${rows}</div></div>
      <ol class="cw__clues">${r.words.map((w, i) => `<li data-clue="${i}"><span>${rich(w.clue)} <span class="label">(${w.answer.length})</span></span></li>`).join("")}</ol>
      <p class="err" id="err" aria-live="polite"></p>
      <div class="riddle__actions"><button class="btn btn--solid" type="submit">Проверить</button><button class="link-btn" type="button" data-hint>подсказка</button></div>
    </form>`;
  }

  function bindRiddle(c) {
    if (c.riddle.type === "story") { bindStory(c, () => winStory()); }
    const winStory = () => {
      solved.add(c.id); save();
      const next = S.chapters.find(x => x.id === c.id + 1);
      toast(next ? `Глава ${next.roman} открыта` : "Финал открыт");
      const b = $(`.story__end[data-ch="${c.id}"]`); b.outerHTML = solvedHTML(c);
      $(`.riddle[data-ch="${c.id}"] a`)?.focus();
      const pg = $(".pager");
      if (pg && next) pg.lastElementChild.outerHTML = `<a href="${keep("#/chapter/" + next.id)}"><span class="label">Глава ${next.roman} →</span><strong>${esc(plain(next.title))}</strong></a>`;
    };
    if (c.riddle.type === "story") return;
    const box = $(`.riddle[data-ch="${c.id}"]`);
    if (!box || box.classList.contains("is-solved")) return;
    const form = $("form", box);
    const err = $("#err", box);
    const r = c.riddle;
    let fails = 0;

    $("[data-hint]", box)?.addEventListener("click", () => { $("#hint", box).hidden = false; });

    const fail = (msg) => {
      fails++;
      err.textContent = msg;
      box.classList.remove("shake"); void box.offsetWidth; if (!reduceMotion) box.classList.add("shake");
      if (fails >= 2) $("#hint", box).hidden = false;
    };
    const win = () => {
      solved.add(c.id); save();
      const next = S.chapters.find(x => x.id === c.id + 1);
      toast(next ? `Глава ${next.roman} открыта` : "Финал открыт");
      box.outerHTML = solvedHTML(c);
      const nb = $(`.riddle[data-ch="${c.id}"]`);
      $("a", nb)?.focus();
      // обновить пейджер
      const pg = $(".pager");
      if (pg && next) pg.lastElementChild.outerHTML = `<a href="${keep("#/chapter/" + next.id)}"><span class="label">Глава ${next.roman} →</span><strong>${esc(plain(next.title))}</strong></a>`;
      if (pg && !next) pg.lastElementChild.outerHTML = `<a href="${keep("#/final")}"><span class="label">Дальше →</span><strong>Финал</strong></a>`;
      $("#menuFinalLock").hidden = finalOpen();
    };

    if (r.type === "code") {
      const ins = $$("input", form);
      ins.forEach((inp, i) => {
        inp.addEventListener("input", () => {
          inp.value = inp.value.replace(/\D/g, "").slice(-1);
          err.textContent = "";
          if (inp.value && ins[i + 1]) ins[i + 1].focus();
        });
        inp.addEventListener("keydown", e => {
          if (e.key === "Backspace" && !inp.value && ins[i - 1]) { ins[i - 1].focus(); ins[i - 1].value = ""; e.preventDefault(); }
          if (e.key === "ArrowLeft" && ins[i - 1]) ins[i - 1].focus();
          if (e.key === "ArrowRight" && ins[i + 1]) ins[i + 1].focus();
        });
        inp.addEventListener("paste", e => {
          const d = (e.clipboardData.getData("text") || "").replace(/\D/g, "").slice(0, 4);
          if (!d) return;
          e.preventDefault();
          [...d].forEach((ch, k) => { if (ins[k]) ins[k].value = ch; });
          ins[Math.min(d.length, 3)].focus();
        });
      });
      form.addEventListener("submit", e => {
        e.preventDefault();
        const v = ins.map(x => x.value).join("");
        if (v.length < 4) { err.textContent = "Нужно четыре цифры: день и месяц."; ins.find(x => !x.value)?.focus(); return; }
        if (r.answers.map(a => String(a).replace(/\D/g, "")).includes(v)) win();
        else { fail("Не тот код. Вспомни ещё раз — день и месяц."); ins.forEach(x => (x.value = "")); ins[0].focus(); }
      });
    } else if (r.type === "crossword") {
      const cells = $$(".cw__cell", form);
      const byWord = w => cells.filter(x => +x.dataset.w === w);
      cells.forEach(cell => {
        cell.addEventListener("input", () => {
          cell.value = cell.value.replace(/[^а-яёa-z]/gi, "").slice(-1).toUpperCase();
          cell.classList.remove("is-bad", "is-ok");
          err.textContent = "";
          const row = byWord(+cell.dataset.w);
          const nxt = row[+cell.dataset.l + 1];
          if (cell.value && nxt) nxt.focus();
        });
        cell.addEventListener("keydown", e => {
          const row = byWord(+cell.dataset.w), l = +cell.dataset.l, w = +cell.dataset.w;
          if (e.key === "Backspace" && !cell.value && row[l - 1]) { row[l - 1].focus(); e.preventDefault(); }
          if (e.key === "ArrowLeft" && row[l - 1]) row[l - 1].focus();
          if (e.key === "ArrowRight" && row[l + 1]) row[l + 1].focus();
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            const nw = byWord(w + (e.key === "ArrowDown" ? 1 : -1));
            if (nw.length) { (nw[Math.min(l, nw.length - 1)]).focus(); e.preventDefault(); }
          }
        });
      });
      form.addEventListener("submit", e => {
        e.preventDefault();
        let allOk = true, empty = false;
        r.words.forEach((w, wi) => {
          const row = byWord(wi);
          const val = row.map(x => x.value).join("");
          const ok = norm(val) === norm(w.answer);
          if (val.length < w.answer.length) empty = true;
          row.forEach(x => { x.classList.toggle("is-ok", ok); x.classList.toggle("is-bad", !ok && val.length === w.answer.length); });
          $(`[data-clue="${wi}"]`, form).classList.toggle("is-ok", ok);
          if (!ok) allOk = false;
        });
        if (allOk) { setTimeout(win, reduceMotion ? 0 : 700); err.textContent = ""; toast("В столбце: " + r.keyword); }
        else fail(empty ? "Ещё не все клетки заполнены. Неверные слова подсвечены." : "Некоторые слова не подходят — они подсвечены.");
      });
    } else {
      const inp = $("#ans", form);
      inp.addEventListener("input", () => { err.textContent = ""; inp.removeAttribute("aria-invalid"); });
      form.addEventListener("submit", e => {
        e.preventDefault();
        const v = norm(inp.value);
        if (!v) { err.textContent = "Впиши ответ."; inp.focus(); return; }
        if (r.answers.some(a => norm(a) === v)) win();
        else { inp.setAttribute("aria-invalid", "true"); fail("Не то. Попробуй ещё раз."); inp.select(); }
      });
    }
  }

  /* ---------- рисунки ---------- */
  const REBUS = `<div class="rebus" aria-label="Ребус: буквы ГНИ, плюс картинка лягушки, у которой зачёркнуты буквы Я и Г">
    <span class="rebus__letters" aria-hidden="true">ГНИ</span>
    <span class="rebus__plus" aria-hidden="true">+</span>
    <span class="rebus__pic" aria-hidden="true">
      <svg viewBox="0 0 200 150">
        <ellipse cx="100" cy="94" rx="58" ry="36"/>
        <circle cx="72" cy="52" r="16"/><circle cx="128" cy="52" r="16"/>
        <circle cx="74" cy="54" r="4" fill="currentColor"/><circle cx="126" cy="54" r="4" fill="currentColor"/>
        <path d="M72 96q28 16 56 0"/>
        <path d="M70 124q-6 12-24 12M130 124q6 12 24 12"/>
        <path d="M46 102q-30 8-22 32h22M154 102q30 8 22 32h-22"/>
      </svg>
      <span class="rebus__strike"><s>Я</s><s>Г</s></span>
    </span>
  </div>`;

  const DRAWING = `<svg viewBox="0 0 400 240" aria-hidden="true">
    <path d="M30 206h340"/>
    <path d="M78 112h76v66a22 22 0 0 1-22 22h-32a22 22 0 0 1-22-22z"/>
    <path d="M154 126c26 0 26 40 0 40"/>
    <path d="M246 112h76v66a22 22 0 0 1-22 22h-32a22 22 0 0 1-22-22z"/>
    <path d="M246 126c-26 0-26 40 0 40"/>
    <path d="M104 98c-10-14 10-24 0-40"/><path d="M128 98c-10-14 10-24 0-40"/>
    <path d="M272 98c-10-14 10-24 0-40"/><path d="M296 98c-10-14 10-24 0-40"/>
    <path class="accent" d="M200 74c-8-12-28-6-20 10l20 18 20-18c8-16-12-22-20-10z"/>
    <circle cx="186" cy="196" r="7"/>
    <path d="M193 196h34M218 196v6M224 196v5"/>
  </svg>`;

  function prepDrawing() {
    const d = $("#drawing");
    if (!d) return;
    $$("path, circle", d).forEach(el => { try { el.style.setProperty("--len", Math.ceil(el.getTotalLength()) + 1); } catch (e) {} });
    if (reduceMotion) d.classList.add("is-in");
  }

  /* ---------- лайтбокс ---------- */
  let lbList = [], lbIdx = 0, lbOpener = null;
  const lb = $("#lightbox");
  function lbShow(i) {
    lbIdx = (i + lbList.length) % lbList.length;
    const m = lbList[lbIdx];
    $("#lbImg").src = m.src; $("#lbImg").alt = m.alt;
    $("#lbCap").textContent = `${lbIdx + 1} / ${lbList.length} · ${plain(m.cap || m.alt)}`;
  }
  $("#lbPrev").addEventListener("click", () => lbShow(lbIdx - 1));
  $("#lbNext").addEventListener("click", () => lbShow(lbIdx + 1));
  $("#lbClose").addEventListener("click", () => lb.close());
  lb.addEventListener("click", e => { if (e.target === lb) lb.close(); });
  lb.addEventListener("keydown", e => { if (e.key === "ArrowLeft") lbShow(lbIdx - 1); if (e.key === "ArrowRight") lbShow(lbIdx + 1); });
  lb.addEventListener("close", () => lbOpener?.focus());
  let touchX = null;
  lb.addEventListener("touchstart", e => { touchX = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener("touchend", e => { if (touchX == null) return; const dx = e.changedTouches[0].clientX - touchX; if (Math.abs(dx) > 50) lbShow(lbIdx + (dx < 0 ? 1 : -1)); touchX = null; });

  /* ---------- аудио (общий плеер) ---------- */
  const audio = new Audio();
  let audioBtn = null, audioRow = null;
  function stopAudio() {
    audio.pause();
    if (audioBtn) audioBtn.innerHTML = PLAY;
    audioRow?.classList.remove("is-playing");
    $$(".eq").forEach(x => x.remove());
    audioBtn = audioRow = null;
  }
  function playToggle(btn, src, row, label) {
    if (audioBtn === btn && !audio.paused) { stopAudio(); return; }
    stopAudio();
    pauseMusic();
    audio.src = src;
    audioBtn = btn; audioRow = row;
    audio.play().then(() => {
      btn.innerHTML = PAUSE;
      btn.setAttribute("aria-label", "Пауза: " + label);
      row?.classList.add("is-playing");
    }).catch(() => { toast("Файл не найден: " + src + " — положи его в папку assets/audio"); stopAudio(); });
  }
  audio.addEventListener("timeupdate", () => {
    const bar = audioRow?.querySelector(".voice__bar i");
    if (bar && audio.duration) bar.style.width = (audio.currentTime / audio.duration * 100) + "%";
  });
  audio.addEventListener("ended", stopAudio);

  /* ---------- музыка главы ---------- */
  const music = new Audio(); music.loop = true; music.preload = "auto";
  const np = $("#np"), npBtn = $("#npBtn");
  let musicMuted = false, musicFile = "";
  try { musicMuted = localStorage.getItem("our-story-muted") === "1"; } catch (e) {}
  const NOTE = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 12.5a2 2 0 1 1-2-2c.4 0 .7.1 1 .2V3l8-1.5v9a2 2 0 1 1-2-2c.4 0 .7.1 1 .2V4.2L6 5.3z"/></svg>';
  function npState() {
    const playing = !music.paused;
    npBtn.innerHTML = playing ? PAUSE : PLAY;
    npBtn.setAttribute("aria-label", playing ? "Поставить музыку на паузу" : "Включить музыку");
    np.classList.toggle("is-playing", playing);
  }
  function setChapterMusic(c) {
    const song = c?.song;
    if (!song?.file) { if (!music.paused) music.pause(); np.hidden = true; musicFile = null; return; }
    $("#npTitle").innerHTML = `<span class="label">${c.npLabel || `Ассоциация с главой ${c.roman}`}</span>${rich(song.title)}`;
    if (musicFile !== song.file) {
      musicFile = song.file; music.src = song.file; np.hidden = true;
    }
    if (!musicMuted) music.play().then(() => { np.hidden = false; npState(); }).catch(() => { if (!music.error) { np.hidden = false; npState(); } });
    else if (!music.error) { np.hidden = false; npState(); }
  }
  music.addEventListener("error", () => { np.hidden = true; });   // файла нет — плеер не показываем
  music.addEventListener("canplay", () => { np.hidden = false; npState(); });
  music.addEventListener("play", npState); music.addEventListener("pause", npState);
  npBtn.addEventListener("click", () => {
    if (music.paused) { musicMuted = false; music.play().catch(() => {}); } else { musicMuted = true; music.pause(); }
    try { localStorage.setItem("our-story-muted", musicMuted ? "1" : "0"); } catch (e) {}
  });
  const pauseMusic = () => { if (!music.paused) music.pause(); };

  /* ================= 4. КОМНАТЫ ================= */
  function viewMusic() {
    setTone({ title: "Саундтрек" });
    const p = S.playlist;
    p.tracks = S.chapters.map(c => ({ chapter: c.roman, link: "", ...(c.song || { title: "", artist: "", file: "" }) }));
    if (S.final.song) p.tracks.push({ chapter: "♥", link: "", ...S.final.song });
    return `<section class="roomview"><div class="wrap">
      <header class="head reveal"><p class="label">${STAR}&nbsp;&nbsp;Комната 01&nbsp;&nbsp;${STAR}</p><h1 class="head__title caps">${esc(p.title)}</h1><span class="head__script script" aria-hidden="true">${esc(p.script)}</span><p class="head__lead">${rich(p.lead)}</p></header>
      <ol class="tracks">${p.tracks.map((t, i) => `
        <li class="track reveal">
          ${t.file ? `<button class="voice__play" data-track="${i}" aria-label="Слушать: ${esc(plain(t.title))}">${PLAY}</button>` : `<span class="voice__play" aria-hidden="true" style="opacity:.35">${PLAY}</span>`}
          <span class="track__ch">${t.chapter}</span>
          <div><div class="track__title">${rich(t.title)}</div><div class="label track__artist">${rich(t.artist)}</div></div>
          ${t.link ? `<a class="label" href="${esc(t.link)}" target="_blank" rel="noopener">слушать ↗</a>` : `<span></span>`}
        </li>`).join("")}</ol>
    </div></section>`;
  }

  /* ---------- Наши места: настоящая карта Днепра + побочный квест ---------- */
  const PL = { W: 1000 };
  function plProj() {
    const P = S.places, [x0, y0, x1, y1] = P.bbox, k = Math.cos(((y0 + y1) / 2) * Math.PI / 180);
    const W = PL.W, H = Math.round(W * (y1 - y0) / ((x1 - x0) * k));
    const pr = ([x, y]) => [(x - x0) / (x1 - x0) * W, (y1 - y) / (y1 - y0) * H];
    return { W, H, pr, perLat: H / (y1 - y0) };
  }
  function viewPlaces() {
    setTone({ title: "Наши места" });
    const P = S.places, { W, H, pr, perLat } = plProj();
    const f = n => n.toFixed(1);
    const DM = window.DNIPRO_MAP || { water: [], roads: [] };
    const path = pts => "M" + pts.map(pr).map(q => f(q[0]) + " " + f(q[1])).join(" L");
    const water = DM.water.map(r => path(r) + " Z").join(" ");
    const island = "";
    let li = 0;
    const streets = DM.roads.map(rd => {
      const body = rd.lines.map(l => `<path d="${path(l)}" class="plmap__street${rd.major ? " plmap__street--major" : ""}${rd.bridge ? " plmap__street--bridge" : ""}"/>`).join("");
      if (!rd.t) return body;
      const len = l => l.reduce((a, p, k) => k ? a + Math.hypot(p[0] - l[k - 1][0], p[1] - l[k - 1][1]) : 0, 0);
      let best = rd.lines.reduce((a, l) => len(l) > len(a) ? l : a, rd.lines[0]);
      if (best[0][0] > best[best.length - 1][0]) best = [...best].reverse();
      const id = `plr${li++}`;
      return body + `<path id="${id}" d="${path(best)}" fill="none" stroke="none"/><text class="plmap__stl${rd.major ? "" : " plmap__stl--minor"}"><textPath href="#${id}" startOffset="50%" text-anchor="middle">${esc(rd.t)}</textPath></text>`;
    }).join("");
    const labels = P.labels.map(l => { const [lx, ly] = pr(l.at); return `<text x="${f(lx)}" y="${f(ly)}" class="omap__lab plmap__lab${l.big ? " omap__lab--big" : ""}" text-anchor="middle">${esc(l.t)}</text>`; }).join("");
    const grid = Array.from({ length: 11 }, (_, i) => `<line x1="${i * W / 10}" y1="0" x2="${i * W / 10}" y2="${H}"/>`).join("") + Array.from({ length: 8 }, (_, i) => `<line x1="0" y1="${i * H / 7}" x2="${W}" y2="${i * H / 7}"/>`).join("");
    const z = P.zoom, [zx, zy] = pr(z.center), zw = z.width / (P.bbox[2] - P.bbox[0]) * W;
    const pins = P.items.map((it, i) => { const [px, py] = pr(it.at); return `<g class="plpin" data-pl="${i}" transform="translate(${f(px)} ${f(py)})" role="button" tabindex="0" aria-label="Точка ${i + 1}"><g class="plpin__s"><circle r="22" class="plpin__hit"/><path d="M0 0 C-9 -12 -13 -17 -13 -24 a13 13 0 0 1 26 0 c0 7 -4 12 -13 24z"/><circle cy="-24" r="4.5" class="plpin__dot"/></g></g>`; }).join("");
    return `<section class="roomview"><div class="wrap">
      <header class="head reveal"><p class="label">${STAR}&nbsp;&nbsp;Комната 02&nbsp;&nbsp;${STAR}</p><h1 class="head__title caps">${esc(P.title)}</h1><span class="head__script script" aria-hidden="true">${esc(P.script)}</span><p class="head__lead">${rich(P.lead)}</p></header>
      <div class="plq reveal" id="plq">
        <div class="plq__clue"><p class="label plq__n"></p><p class="plq__t"></p><p class="plq__msg" aria-live="polite"></p></div>
        <div class="omap plmap"><svg class="omap__svg plmap__svg" viewBox="0 0 ${W} ${H}" data-full="0 0 ${W} ${H}" data-zoom="${f(zx - zw / 2)} ${f(zy - zw * H / W / 2)} ${f(zw)} ${f(zw * H / W)}" role="img" aria-label="Карта Днепра">
          <g class="omap__grid">${grid}</g>
          <path d="${water}" class="plmap__water" fill-rule="evenodd"/>
          ${streets}${labels}
          <rect class="plmap__zone" x="${f(zx - zw / 2)}" y="${f(zy - zw * H / W / 2)}" width="${f(zw)}" height="${f(zw * H / W)}" rx="6"/>
          <g class="omap__rose" transform="translate(${W - 60} ${H - 70})"><circle r="26"/><path d="M0 -34 L5 0 L0 34 L-5 0Z"/><text y="-40" text-anchor="middle">N</text></g>
          ${pins}
        </svg>
        <button class="btn plmap__zbtn" type="button" data-plzoom>Приблизить: ${esc(z.t)}</button></div>
        <figure class="plq__card" hidden></figure>
      </div>
      <article class="cert is-hidden" id="cert" aria-live="polite">
        <p class="label">${STAR}&nbsp;&nbsp;${esc(P.prize.kicker)}&nbsp;&nbsp;${STAR}</p>
        <span class="script cert__script">for you</span>
        <h2 class="cert__title caps">${esc(P.prize.title)}</h2>
        <p class="cert__text">${rich(P.prize.text)}</p>
        <p class="label cert__foot">${rich(P.prize.foot)}</p>
        <p class="label cert__no">№ 001 · ${esc(S.him)}</p>
      </article>
    </div></section>`;
  }
  function initPlaces() {
    const P = S.places, box = $("#plq"); if (!box) return;
    const svg = $(".plmap__svg", box), zbtn = $("[data-plzoom]", box);
    let step = 0, zoomed = false;
    const KEYP = "our-story-places";
    try { step = Math.min(+localStorage.getItem(KEYP) || 0, P.items.length); } catch (_) {}
    const setZoom = on => {
      zoomed = on; svg.setAttribute("viewBox", on ? svg.dataset.zoom : svg.dataset.full);
      const k = on ? (+svg.dataset.zoom.split(" ")[2]) / PL.W : 1;
      svg.style.setProperty("--k", k);
      const big = Math.max(1, 640 / (svg.clientWidth || 640));
      $$(".plpin__s", svg).forEach(g => g.setAttribute("transform", `scale(${(k * big).toFixed(3)})`));
      zbtn.textContent = on ? "Весь город" : `Приблизить: ${P.zoom.t}`;
      svg.classList.toggle("is-zoomed", on);
    };
    const show = () => {
      $$(".plpin", svg).forEach(g => g.classList.toggle("is-found", +g.dataset.pl < step));
      if (step >= P.items.length) {
        $(".plq__n", box).textContent = "Все точки найдены";
        $(".plq__t", box).innerHTML = "Ты помнишь все наши места ♥";
        $("#cert").classList.remove("is-hidden");
        return;
      }
      $(".plq__n", box).textContent = `Подсказка ${step + 1} из ${P.items.length}`;
      $(".plq__t", box).innerHTML = `«${rich(P.items[step].clue)}»`;
    };
    const card = it => {
      const c = $(".plq__card", box);
      c.innerHTML = `${it.photo ? `<img src="${it.photo}" alt="">` : ""}<figcaption><strong class="omap__name">${rich(it.name)}</strong><span class="omap__t">${rich(it.note || "")}</span></figcaption>`;
      c.hidden = false;
    };
    const pick = g => {
      const i = +g.dataset.pl, msg = $(".plq__msg", box);
      if (i < step) { card(P.items[i]); return; }
      if (step >= P.items.length) return;
      if (i === step) {
        card(P.items[i]); step++; msg.textContent = "Угадал! ✨";
        try { localStorage.setItem(KEYP, String(step)); } catch (_) {}
        show();
      } else {
        msg.textContent = "Не-а, это другое место. Попробуй ещё 😉";
        g.classList.remove("is-wrong"); void g.getBBox(); g.classList.add("is-wrong");
      }
    };
    svg.addEventListener("click", e => { const g = e.target.closest(".plpin"); if (g) pick(g); else if (!zoomed && e.target.closest(".plmap__zone")) setZoom(true); });
    svg.addEventListener("keydown", e => { const g = e.target.closest(".plpin"); if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); pick(g); } });
    zbtn.addEventListener("click", () => setZoom(!zoomed));
    setZoom(false); show();
    window.addEventListener("resize", () => svg.isConnected && setZoom(zoomed));
  }

  /* ================= 5. ФИНАЛ ================= */
  function viewFinal() {
    setTone({ dark: true, accent: "#C98B86", title: "Финал" });
    if (!finalOpen()) {
      return `<section class="finalview"><div class="wrap locked">
        <div><span class="script" style="font-size:4rem;color:var(--accent)">not yet</span>
        <h1 class="head__title caps">Финал закрыт</h1>
        <p class="head__lead">Он откроется после загадки последней главы.</p>
        <p style="margin-top:32px"><a class="btn" href="${keep("#/map")}">К карте глав</a></p></div>
      </div></section>`;
    }
    const f = S.final;
    const [day, ...mon] = f.date.split(" ");
    return `${f.proposal ? pinnedHTML(f.proposal) : ""}${f.compare ? compareHTML(f.compare) : ""}
    <section class="finalview lockview"><div class="wrap">
      <header class="head reveal"><p class="label">${STAR}&nbsp;&nbsp;Шесть глав — шесть кусочков&nbsp;&nbsp;${STAR}</p><h2 class="head__title caps">Последняя дверь</h2><p class="head__lead">Ключ, который ты собирал по главам, подходит только к одному замку. Вставь его.</p></header>
      <div class="lockbox reveal" data-lock>
        <div class="lockbox__key">${keySVG(new Set(S.chapters.map(c => c.id)))}</div>
        <div class="lockbox__lock" aria-hidden="true"><svg viewBox="0 0 120 150"><path d="M30 64V42a30 30 0 0 1 60 0v22" class="lk__shackle"/><rect x="10" y="62" width="100" height="80" rx="10"/><circle cx="60" cy="96" r="9"/><path d="M56 102h8l3 22H53z"/></svg></div>
      </div>
      <p style="text-align:center;margin-top:28px"><button class="btn btn--solid" type="button" data-unlock>Вставить ключ</button></p>
    </div></section>
    <section class="finalview finalview--ticket is-hidden" id="ticketSec"><div class="wrap">
      <header class="head reveal"><div class="rings" aria-hidden="true">${SPARK}<span class="dotart dotart--rings"></span>${SPARK}</div><p class="label">${STAR}&nbsp;&nbsp;И последнее&nbsp;&nbsp;${STAR}</p><h2 class="head__title caps">Твой приз</h2></header>
      <article class="ticket reveal" aria-label="Билет на ужин">
        <div class="ticket__main">
          <p class="label" style="color:var(--ink-soft)">${STAR}&nbsp;&nbsp;Билет на вечер · № 001</p>
          <p class="ticket__script script">${esc(f.script)}</p>
          <h1 class="ticket__title caps">${esc(f.title)}</h1>
          <div class="ticket__scratch" data-scratch><p class="label ticket__scratch-hint">Сотри монеткой — то есть пальцем</p><canvas aria-hidden="true"></canvas><div class="ticket__rows">
            <div><span class="label">Когда</span><strong>${esc(f.date)} ${esc(f.year)}</strong></div>
            <div><span class="label">Во сколько</span><strong>${rich(f.time)}</strong></div>
            <div><span class="label">Где</span><strong>${rich(f.place)}</strong><span class="label" style="text-transform:none;letter-spacing:.04em">${rich(f.address)}</span></div>
          </div>
          </div>
          ${f.menu?.length ? `<p class="label" style="margin-bottom:12px">Меню</p>
          <ul class="menu-list">${f.menu.map(m => `<li><span class="label">${esc(m.course)}</span><span style="color:var(--ink)">${rich(m.dish)}</span></li>`).join("")}</ul>` : ""}
          <p class="label ticket__note">Дресс-код: <span style="text-transform:none">${rich(f.dress)}</span></p>
          <p class="label ticket__note" style="margin-top:8px">${rich(f.note)}</p>
        </div>
        <div class="ticket__stub" aria-hidden="true">
          <div><div class="ticket__day">${esc(day)}</div><div class="ticket__month">${esc(mon.join(" "))}</div></div>
          <p class="label">Admit one<br>${esc(S.him)}</p>
          <div class="ticket__barcode"></div>
        </div>
      </article>
      <p class="letter reveal">${rich(f.letter)}<span class="script">твоя ${esc(S.her)}</span></p>
      <div class="final__actions"><button class="btn" id="printBtn">Сохранить билет</button><a class="btn" href="${keep("#/map")}">К карте</a></div>
    </div></section>`;
  }

  /* ---------- билет картинкой (в окне Claude печать и скачивание запрещены) ---------- */
  async function saveTicket() {
    const f = S.final, W = 1080, H = 1500, cv = document.createElement("canvas"), x = cv.getContext("2d");
    cv.width = W; cv.height = H;
    try { await Promise.all(['40px "Oranienbaum"', '40px "Great Vibes"', '40px "Cormorant Garamond"', 'italic 40px "Cormorant Garamond"', '20px "IBM Plex Mono"'].map(q => document.fonts.load(q))); } catch (_) {}
    const INK = "#1B1816", SOFT = "#6E655D", WINE = "#7A1520", PAPER = "#F4EFE7";
    const T = v => plain(String(v || "")).replace(/\[\[|\]\]/g, "");
    const wrapText = (t, cx, y, maxW, lh) => { const words = t.split(" "); let line = ""; for (const w of words) { const test = line ? line + " " + w : w; if (x.measureText(test).width > maxW && line) { x.fillText(line, cx, y); line = w; y += lh; } else line = test; } if (line) x.fillText(line, cx, y); return y + lh; };
    const mono = (t, cx, y, size = 22, col = SOFT) => { x.font = `${size}px "IBM Plex Mono", monospace`; x.fillStyle = col; x.letterSpacing = "4px"; x.fillText(t.toUpperCase(), cx, y); x.letterSpacing = "0px"; };
    x.fillStyle = "#1B1816"; x.fillRect(0, 0, W, H);
    x.fillStyle = PAPER; x.fillRect(40, 40, W - 80, H - 80);
    x.strokeStyle = "rgba(27,24,22,.25)"; x.lineWidth = 2; x.strokeRect(64, 64, W - 128, H - 128);
    x.textAlign = "center"; const cx = W / 2;
    mono("✦  Билет на вечер · № 001  ✦", cx, 150);
    x.font = `110px "Great Vibes", cursive`; x.fillStyle = WINE; x.fillText(T(f.script), cx, 290);
    x.font = `96px "Oranienbaum", serif`; x.fillStyle = INK; x.fillText(T(f.title).toUpperCase(), cx, 400);
    x.fillStyle = "rgba(27,24,22,.2)"; x.fillRect(140, 450, W - 280, 2);
    let y = 530;
    const row = (label, val, sub) => { mono(label, cx, y); y += 62; x.font = `52px "Cormorant Garamond", serif`; x.fillStyle = INK; y = wrapText(val, cx, y, W - 240, 58); if (sub) { x.font = `italic 34px "Cormorant Garamond", serif`; x.fillStyle = SOFT; y = wrapText(sub, cx, y - 8, W - 240, 42); } y += 26; };
    row("Когда", `${T(f.date)} ${T(f.year)}`);
    row("Во сколько", T(f.time));
    row("Где", T(f.place), T(f.address));
    x.fillStyle = "rgba(27,24,22,.2)"; x.fillRect(140, y - 10, W - 280, 2); y += 60;
    if (f.menu?.length) { mono("Меню", cx, y); y += 56; }
    (f.menu || []).forEach(m => { x.font = `40px "Cormorant Garamond", serif`; x.fillStyle = INK; y = wrapText(`${T(m.course)} · ${T(m.dish)}`, cx, y, W - 260, 48) + 8; });
    y += 10; x.font = `italic 34px "Cormorant Garamond", serif`; x.fillStyle = SOFT; y = wrapText("Дресс-код: " + T(f.dress), cx, y, W - 240, 42);
    // корешок
    const sy = H - 320; x.setLineDash([10, 12]); x.strokeStyle = "rgba(27,24,22,.35)"; x.beginPath(); x.moveTo(64, sy); x.lineTo(W - 64, sy); x.stroke(); x.setLineDash([]);
    x.fillStyle = "#1B1816"; x.beginPath(); x.arc(40, sy, 26, 0, Math.PI * 2); x.arc(W - 40, sy, 26, 0, Math.PI * 2); x.fill();
    x.textAlign = "left"; x.font = `84px "Oranienbaum", serif`; x.fillStyle = WINE; x.fillText(T(f.date).split(" ")[0], 130, sy + 120);
    x.font = `34px "Cormorant Garamond", serif`; x.fillStyle = INK; x.fillText(T(f.date).split(" ").slice(1).join(" ") + " " + T(f.year), 245, sy + 112);
    x.textAlign = "right"; mono(`Admit one · ${S.him}`, W - 130, sy + 100);
    x.textAlign = "center"; x.font = `italic 30px "Cormorant Garamond", serif`; x.fillStyle = SOFT; wrapText(T(f.note), cx, sy + 200, W - 260, 38);
    const url = cv.toDataURL("image/png");
    let framed = true; try { framed = window.top !== window.self; } catch (_) {}
    if (!framed) { try { const a = document.createElement("a"); a.href = url; a.download = "bilet-na-uzhin.png"; document.body.appendChild(a); a.click(); a.remove(); } catch (_) {} }
    let dlg = $("#tkDlg");
    if (!dlg) { dlg = document.createElement("dialog"); dlg.id = "tkDlg"; dlg.className = "tkdlg"; dlg.innerHTML = `<button class="tkdlg__x" type="button" aria-label="Закрыть">×</button><img alt="Билет на ужин"><p class="label">Нажми на билет и удерживай (на компьютере — правая кнопка мыши) → «Сохранить изображение»</p>`; document.body.appendChild(dlg); $(".tkdlg__x", dlg).addEventListener("click", () => dlg.close()); dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); }); }
    $("img", dlg).src = url;
    try { dlg.showModal(); } catch (_) { dlg.setAttribute("open", ""); }
  }
  function initLock() {
    const btn = $("[data-unlock]"), box = $("[data-lock]"), sec = $("#ticketSec");
    if (!btn || !sec) return;
    btn.addEventListener("click", () => {
      btn.disabled = true; box.classList.add("is-in");
      setTimeout(() => box.classList.add("is-turn"), reduceMotion ? 0 : 900);
      setTimeout(() => {
        box.classList.add("is-open"); btn.closest("p").remove();
        sec.classList.remove("is-hidden"); initScratch();
        setTimeout(() => sec.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" }), 500);
      }, reduceMotion ? 0 : 1900);
    });
  }
  function initScratch() {
    const wrap = $("[data-scratch]"); if (!wrap || wrap._init) return; wrap._init = true;
    const cv = $("canvas", wrap), ctx = cv.getContext("2d");
    const r0 = wrap.getBoundingClientRect(), W = r0.width, H = r0.height, d = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(W * d); cv.height = Math.round(H * d); ctx.setTransform(d, 0, 0, d, 0, 0);
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, "#B8955A"); g.addColorStop(.45, "#E6CF95"); g.addColorStop(.55, "#D9BC7A"); g.addColorStop(1, "#9C7A43");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 900; i++) { ctx.fillStyle = `rgba(255,255,255,${(rnd() * .35).toFixed(2)})`; ctx.fillRect(rnd() * W, rnd() * H, 1.2, 1.2); }
    ctx.fillStyle = "rgba(60,40,15,.55)"; ctx.font = "500 12px 'IBM Plex Mono', monospace"; ctx.textAlign = "center";
    for (let y = 22; y < H; y += 26) ctx.fillText("✦  ЗДЕСЬ ДАТА И МЕСТО  ✦  СОТРИ  ✦  ЗДЕСЬ ДАТА И МЕСТО  ✦", W / 2 + ((y / 26) % 2 ? 30 : -30), y);
    let moves = 0, done = false;
    const finish = () => { if (done) return; done = true; wrap.classList.add("is-done"); wrap.closest(".ticket")?.classList.add("is-revealed"); toast("До встречи 21 декабря ♥"); };
    const rub = e => {
      if (done) return;
      const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, rad = 26;
      ctx.globalCompositeOperation = "destination-out"; ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill(); ctx.globalCompositeOperation = "source-over";
      wrap.classList.add("is-rubbing");
      if (++moves % 12 === 0) {
        const px = ctx.getImageData(0, 0, cv.width, cv.height).data; let t = 0, c = 0;
        for (let i = 3; i < px.length; i += 4 * 41) { t++; if (px[i] < 80) c++; }
        if (c / t > 0.55) finish();
      }
    };
    cv.addEventListener("pointermove", e => { if (e.pointerType === "mouse" || e.buttons) rub(e); });
    cv.addEventListener("pointerdown", e => { try { cv.setPointerCapture(e.pointerId); } catch (_) { /* ок */ } rub(e); });
  }

  /* ---------------- после отрисовки ---------------- */
  let io;
  function afterRender(a, b) {
    io?.disconnect();
    io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px 12% 0px", threshold: 0 });
    $$(".reveal, #drawing", main).forEach(el => reduceMotion ? el.classList.add("is-in") : io.observe(el));
    stopAudio();
    initSpecial();
    startCounter();

    if (a === "map") {
      layoutTrail();
      $$("[data-locked]").forEach(btn => btn.addEventListener("click", () => {
        toast(btn.dataset.locked === "final" ? "Финал откроется после последней главы" : "Сначала разгадай загадку предыдущей главы");
      }));
    }
    if (a === "chapter") {
      const c = S.chapters.find(x => x.id === +b);
      if (!c) return;
      bindRiddle(c);
      initMap(c);
      prepDrawing();
      setChapterMusic(c);
      lbList = c.media.slice(1);
      $$("[data-lb]").forEach(btn => btn.addEventListener("click", () => { lbOpener = btn; lbShow(+btn.dataset.lb - 1); lb.showModal(); }));
      $$("[data-voice]").forEach(btn => btn.addEventListener("click", () => {
        const v = c.voices[+btn.dataset.voice];
        playToggle(btn, v.src, btn.closest(".voice"), plain(v.title));
      }));
      // одно видео за раз
      $$("video", main).forEach(v => v.addEventListener("play", () => { stopAudio(); pauseMusic(); $$("video", main).forEach(o => o !== v && o.pause()); }));
    }
    if (a === "room" && b === "music") {
      pauseMusic();
      $$("[data-track]").forEach(btn => btn.addEventListener("click", () => {
        const t = S.playlist.tracks[+btn.dataset.track];
        playToggle(btn, t.file, btn.closest(".track"), plain(t.title));
      }));
    }
    if (a === "room" && b === "places") initPlaces();
    if (a === "final") { $("#printBtn")?.addEventListener("click", saveTicket); initLock(); if (finalOpen()) setChapterMusic({ npLabel: "Финал", song: S.final.song }); }
  }

  /* ---------------- меню ---------------- */
  const menu = $("#menu"), menuBtn = $("#menuBtn");
  function openMenu() { menu.hidden = false; menuBtn.setAttribute("aria-expanded", "true"); document.body.style.overflow = "hidden"; $("a", menu).focus(); }
  function closeMenu(refocus = true) { if (menu.hidden) return; menu.hidden = true; menuBtn.setAttribute("aria-expanded", "false"); document.body.style.overflow = ""; if (refocus) menuBtn.focus(); }
  menuBtn.addEventListener("click", openMenu);
  $("#menuClose").addEventListener("click", () => closeMenu());
  menu.addEventListener("keydown", e => { if (e.key === "Escape") closeMenu(); });
  $("#menuFinal").addEventListener("click", e => { if (!finalOpen()) { e.preventDefault(); toast("Финал откроется после последней главы"); } });
  $("#resetBtn").addEventListener("click", () => {
    if (!confirm("Сбросить все разгаданные загадки?")) return;
    solved.clear(); save(); closeMenu(false); location.hash = "#/"; render();
  });

  render();
})();
