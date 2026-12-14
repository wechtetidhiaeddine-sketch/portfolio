/* ==========================================================================
   Dhia Eddine — Portfolio · app.js (vanilla JS, no dependencies)
   1 Utilities · 2 Settings · 3 UI wiring · 4 Page effects · 5 Contact form
   ========================================================================== */
(() => {
  'use strict';

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const root = document.documentElement;
  const osReducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const osLight = matchMedia('(prefers-color-scheme: light)');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');

  /* ------------------------------------------------------------------ 1 */
  const STORAGE_KEY = 'dhia-portfolio-v2';

  const TINTS = {
    navy: [222, '55%'],
    indigo: [262, '45%'],
    teal: [188, '50%'],
    plum: [318, '35%'],
    graphite: [220, '8%']
  };

  const DEFAULTS = () => ({
    theme: 'dark',
    language: 'en',
    tint: 'navy',
    accent: '#38bdf8',
    motion: osReducedMotion.matches ? 'reduced' : 'full',
    bg: true,
    typing: true,
    cursor: true
  });

  function hexToHsl(hex) {
    const n = parseInt(hex.slice(1), 16);
    const r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const l = (max + min) / 2;
    let h = 0, s = 0;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return [h, s * 100, l * 100];
  }

  function hslToRgb(h, s, l) {
    s /= 100; l /= 100;
    const k = n => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
  }

  const rgbToHex = ([r, g, b]) => '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');

  function luminance(hex) {
    const n = parseInt(hex.slice(1), 16);
    const ch = [n >> 16, (n >> 8) & 255, n & 255].map(v => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  }

  /* ------------------------------------------------------------------ 2 */
  let settings = loadSettings();
  const listeners = [];
  const onSettingsApplied = fn => listeners.push(fn);

  function loadSettings() {
    const base = DEFAULTS();
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (saved && typeof saved === 'object') return Object.assign(base, saved);
      const legacy = localStorage.getItem('dhia-portfolio-theme'); // older version of this site
      if (legacy === 'light' || legacy === 'dark') base.theme = legacy;
    } catch (e) { /* storage unavailable: use defaults */ }
    return base;
  }

  function saveSettings() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)); } catch (e) { /* ignore */ }
  }

  function resolvedTheme() {
    if (settings.theme === 'auto') return osLight.matches ? 'light' : 'dark';
    return settings.theme === 'light' ? 'light' : 'dark';
  }

  function isValidHex(v) { return typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v); }

  function applySettings() {
    const theme = resolvedTheme();
    const [tintH, tintS] = TINTS[settings.tint] || TINTS.navy;
    if (!isValidHex(settings.accent)) settings.accent = DEFAULTS().accent;

    root.dataset.theme = theme;
    root.dataset.motion = settings.motion;
    root.style.setProperty('--tint-h', tintH);
    root.style.setProperty('--tint-s', tintS);

    const [h, s, l] = hexToHsl(settings.accent);
    const accent2 = rgbToHex(hslToRgb((h + 35) % 360, s, l));
    const textL = theme === 'dark' ? Math.max(l, 66) : Math.min(l, 34);
    const accentText = rgbToHex(hslToRgb(h, theme === 'dark' ? s : Math.max(s, 55), textL));
    root.style.setProperty('--accent', settings.accent);
    root.style.setProperty('--accent-2', accent2);
    root.style.setProperty('--accent-text', accentText);
    root.style.setProperty('--on-accent', luminance(settings.accent) > 0.32 ? '#06101f' : '#ffffff');

    // Browser UI color
    const bg = rgbToHex(hslToRgb(tintH, parseFloat(tintS) * (theme === 'light' ? 0.7 : 1), theme === 'light' ? 97 : 5));
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', bg);

    // Theme toggle label
    const toggle = $('#themeToggle');
    if (toggle) toggle.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');

    syncSettingsUI();
    listeners.forEach(fn => fn());
  }

  function updateSetting(key, value) {
    settings[key] = value;
    saveSettings();
    applySettings();
  }

  const motionAllowed = () => settings.motion === 'full';

  /* ------------------------------------------------------------------ 3 */
  const panel = $('#settings');
  const overlay = $('#overlay');
  const openBtn = $('#settingsOpen');
  const closeBtn = $('#settingsClose');
  let lastFocus = null;

  function syncSettingsUI() {
    if (!panel) return;
    $$('input[name="theme"]', panel).forEach(i => { i.checked = i.value === settings.theme; });
    $$('input[name="tint"]', panel).forEach(i => { i.checked = i.value === settings.tint; });
    $$('input[name="motion"]', panel).forEach(i => { i.checked = i.value === settings.motion; });
    $$('input[name="accent"]', panel).forEach(i => { i.checked = i.value.toLowerCase() === settings.accent.toLowerCase(); });
    const custom = $('#accentCustom');
    if (custom && custom.value.toLowerCase() !== settings.accent.toLowerCase()) custom.value = settings.accent;
    $('#optBg').checked = !!settings.bg;
    $('#optTyping').checked = !!settings.typing;
    $('#optCursor').checked = !!settings.cursor;
  }

  function openSettings() {
    lastFocus = document.activeElement;
    panel.removeAttribute('inert');
    panel.classList.add('open');
    overlay.hidden = false;
    closeBtn.focus();
  }

  function closeSettings() {
    panel.classList.remove('open');
    panel.setAttribute('inert', '');
    overlay.hidden = true;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }


  const LANGUAGE_CODES = (
    'af sq am ar hy az eu be bn bs bg my ca zh-CN zh-TW co hr cs da nl en eo et fi fr fy gl ka de el gu ht ha haw he hi hu is ig id ga ja jv kn kk km ko ku ky lo la lv lt lb mk mg ms ml mt mi mr mn ne no ny ps fa pl pt pa ro ru sm gd sr st sn sd si sk sl so es su sw sv tl tg ta te th tr uk ur uz vi cy xh yi yo zu'
  ).split(' ');

  window.googleTranslateElementInit = function () {
    if (!window.google || !google.translate) return;
    new google.translate.TranslateElement({
      pageLanguage: 'en',
      autoDisplay: false,
      includedLanguages: LANGUAGE_CODES.join(',')
    }, 'google_translate_element');
    setTimeout(() => applyLanguage(settings.language || 'en'), 500);
  };

  function initLanguagePicker() {
    // Load the translation library only after its callback exists.
    if (!document.querySelector('script[data-google-translate]')) {
      const script = document.createElement('script');
      script.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
      script.async = true;
      script.dataset.googleTranslate = 'true';
      document.head.appendChild(script);
    }
    const search = $('#languageSearch');
    const select = $('#languageSelect');
    if (!search || !select) return;

    const display = new Intl.DisplayNames(['en'], { type: 'language' });
    const names = LANGUAGE_CODES.map(code => ({
      code,
      name: code === 'zh-CN' ? 'Chinese (Simplified)' :
            code === 'zh-TW' ? 'Chinese (Traditional)' : (display.of(code) || code)
    }));
    const priority = [
      ['ar', 'العربية — Arabic'],
      ['fr', 'Français — French'],
      ['en', 'English']
    ];

    select.innerHTML = '';
    priority.forEach(([code, label]) => {
      const option = document.createElement('option');
      option.value = code;
      option.textContent = label;
      select.appendChild(option);
    });
    names.filter(item => !['ar', 'fr', 'en'].includes(item.code))
      .sort((a, b) => a.name.localeCompare(b.name))
      .forEach(item => {
        const option = document.createElement('option');
        option.value = item.code;
        option.textContent = item.name;
        select.appendChild(option);
      });

    select.value = settings.language || 'en';
    search.addEventListener('input', () => {
      const query = search.value.trim().toLocaleLowerCase();
      Array.from(select.options).forEach(option => {
        option.hidden = !!query && !option.textContent.toLocaleLowerCase().includes(query);
      });
      const selected = select.selectedOptions[0];
      if (selected && selected.hidden) {
        const firstVisible = Array.from(select.options).find(option => !option.hidden);
        if (firstVisible) select.value = firstVisible.value;
      }
    });
    select.addEventListener('change', () => {
      settings.language = select.value;
      saveSettings();
      applyLanguage(select.value);
    });
  }

  function applyLanguage(code) {
    const select = $('#languageSelect');
    const status = $('#languageStatus');
    if (select && select.value !== code) select.value = code;
    const combo = document.querySelector('.goog-te-combo');
    if (!combo) {
      if (status) status.textContent = 'Language saved. Translation will begin when the translation service is ready.';
      return;
    }
    combo.value = code;
    combo.dispatchEvent(new Event('change'));
    if (status) status.textContent = code === 'en' ? 'English selected.' : 'Changing the website language…';
  }

  function initSettingsPanel() {
    openBtn.addEventListener('click', openSettings);
    closeBtn.addEventListener('click', closeSettings);
    overlay.addEventListener('click', closeSettings);

    $$('input[name="theme"]', panel).forEach(i => i.addEventListener('change', () => updateSetting('theme', i.value)));
    $$('input[name="tint"]', panel).forEach(i => i.addEventListener('change', () => updateSetting('tint', i.value)));
    $$('input[name="motion"]', panel).forEach(i => i.addEventListener('change', () => updateSetting('motion', i.value)));
    $$('input[name="accent"]', panel).forEach(i => i.addEventListener('change', () => updateSetting('accent', i.value)));
    $('#accentCustom').addEventListener('input', e => updateSetting('accent', e.target.value));
    $('#optBg').addEventListener('change', e => updateSetting('bg', e.target.checked));
    $('#optTyping').addEventListener('change', e => updateSetting('typing', e.target.checked));
    $('#optCursor').addEventListener('change', e => updateSetting('cursor', e.target.checked));

    initLanguagePicker();
    $('#settingsReset').addEventListener('click', () => {
      settings = DEFAULTS();
      saveSettings();
      applySettings();
      const languageSelect = $('#languageSelect');
      if (languageSelect) languageSelect.value = settings.language;
      applyLanguage(settings.language);
      toast('Settings reset to defaults');
    });

    // Keyboard: Escape closes, Tab stays inside the dialog
    document.addEventListener('keydown', e => {
      if (!panel.classList.contains('open')) return;
      if (e.key === 'Escape') { closeSettings(); return; }
      if (e.key !== 'Tab') return;
      const visible = $$('button, input, select, a[href]', panel).filter(el => !el.disabled && !el.closest('[hidden]'));
      if (!visible.length) return;
      const first = visible[0], last = visible[visible.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });

    // Quick theme toggle in the header
    $('#themeToggle').addEventListener('click', () => updateSetting('theme', resolvedTheme() === 'dark' ? 'light' : 'dark'));
    osLight.addEventListener('change', () => { if (settings.theme === 'auto') applySettings(); });
    osReducedMotion.addEventListener('change', e => {
      // Respect a changed OS preference only if the visitor has not chosen one yet
      try { if (localStorage.getItem(STORAGE_KEY)) return; } catch (err) { /* ignore */ }
      settings.motion = e.matches ? 'reduced' : 'full';
      applySettings();
    });

    if (!finePointer.matches) { const row = $('#cursorRow'); if (row) row.hidden = true; }
  }

  /* Toast */
  let toastTimer;
  function toast(message) {
    const el = $('#toast');
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  /* Mobile menu */
  function initMenu() {
    const btn = $('#menuToggle');
    const links = $('#navLinks');
    const setOpen = open => {
      links.classList.toggle('open', open);
      btn.setAttribute('aria-expanded', String(open));
      btn.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
    };
    btn.addEventListener('click', () => setOpen(!links.classList.contains('open')));
    $$('.nav-link', links).forEach(a => a.addEventListener('click', () => setOpen(false)));
    document.addEventListener('click', e => {
      if (!links.contains(e.target) && !btn.contains(e.target)) setOpen(false);
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && links.classList.contains('open')) { setOpen(false); btn.focus(); }
    });
  }

  /* ------------------------------------------------------------------ 4 */
  function initLoader() {
    const loader = $('#loader');
    if (!loader) return;
    let seen = false;
    try { seen = sessionStorage.getItem('dhia-loaded') === '1'; } catch (e) { /* ignore */ }
    const finish = () => {
      loader.classList.add('done');
      try { sessionStorage.setItem('dhia-loaded', '1'); } catch (e) { /* ignore */ }
      setTimeout(() => { loader.hidden = true; document.dispatchEvent(new Event('portfolio:ready')); }, 550);
    };
    if (seen || settings.motion === 'off') { loader.hidden = true; document.dispatchEvent(new Event('portfolio:ready')); return; }
    const minTime = settings.motion === 'reduced' ? 250 : 1000;
    const start = performance.now();
    let done = false;
    const go = () => {
      if (done) return;
      done = true;
      setTimeout(finish, Math.max(0, minTime - (performance.now() - start)));
    };
    if (document.readyState === 'complete') go();
    else addEventListener('load', go, { once: true });
    setTimeout(go, 3500); // never block the page
  }

  function initNavState() {
    const progress = $('#scrollProgress');
    const toTop = $('#toTop');
    let ticking = false;
    const update = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      const y = scrollY;
      progress.style.transform = 'scaleX(' + (max > 0 ? Math.min(y / max, 1) : 0) + ')';
      toTop.classList.toggle('show', y > 700);
      ticking = false;
    };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    addEventListener('resize', update);
    update();

    toTop.addEventListener('click', () => {
      scrollTo({ top: 0, behavior: settings.motion === 'full' ? 'smooth' : 'auto' });
      const first = $('.brand');
      if (first) first.focus({ preventScroll: true });
    });

    // Active section indicator
    const links = $$('.nav-link');
    const sections = $$('main section[id]');
    const setActive = id => links.forEach(a => {
      const on = a.getAttribute('href') === '#' + id;
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(entries => {
        entries.forEach(en => { if (en.isIntersecting) setActive(en.target.id); });
      }, { rootMargin: '-45% 0px -50% 0px' });
      sections.forEach(s => io.observe(s));
    }
    setActive('home');
  }

  function animateCount(el) {
    const target = Number(el.dataset.count);
    if (!motionAllowed()) { el.textContent = target; return; }
    const dur = 1100, t0 = performance.now();
    const step = now => {
      const p = Math.min((now - t0) / dur, 1);
      el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function initReveal() {
    const items = $$('.reveal');
    const counted = new WeakSet();
    const show = el => {
      el.classList.add('visible');
      $$('[data-count]', el).forEach(c => { if (!counted.has(c)) { counted.add(c); animateCount(c); } });
    };
    if (!('IntersectionObserver' in window)) { items.forEach(show); return; }
    // Counters start from 0 only when we will animate them
    if (motionAllowed()) $$('[data-count]').forEach(c => { c.textContent = '0'; });
    const io = new IntersectionObserver((entries, obs) => {
      entries.forEach(en => { if (en.isIntersecting) { show(en.target); obs.unobserve(en.target); } });
    }, { threshold: 0.12, rootMargin: '0px 0px -5% 0px' });
    items.forEach(i => io.observe(i));
  }

  /* Cursor-follow light on cards */
  function initSpotlight() {
    document.addEventListener('pointermove', e => {
      const card = e.target.closest && e.target.closest('.spot');
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      card.style.setProperty('--my', (e.clientY - r.top) + 'px');
    }, { passive: true });
  }

  /* Typing effect */
  function initTyping() {
    const el = $('#typed');
    if (!el) return;
    const phrases = [
      'Frontend Developer & Tech Enthusiast',
      'Computer Science Student',
      'Curious about Cybersecurity',
      'Building clean, responsive websites'
    ];
    let token = 0;
    const run = () => {
      const id = ++token;
      if (!settings.typing || !motionAllowed()) { el.textContent = phrases[0]; return; }
      let p = 0, i = 0, deleting = false;
      const tick = () => {
        if (id !== token) return;
        const text = phrases[p];
        if (!deleting) {
          i++;
          el.textContent = text.slice(0, i);
          if (i === text.length) { deleting = true; return setTimeout(tick, 1900); }
          return setTimeout(tick, 55);
        }
        i--;
        el.textContent = text.slice(0, i);
        if (i === 0) { deleting = false; p = (p + 1) % phrases.length; return setTimeout(tick, 350); }
        setTimeout(tick, 26);
      };
      tick();
    };
    let last = '';
    onSettingsApplied(() => {
      const key = settings.typing + '|' + settings.motion;
      if (key !== last) { last = key; run(); }
    });
  }

  /* Animated background: lightweight particle network */
  function initBackground() {
    const canvas = $('#bgCanvas');
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext('2d');
    let w = 0, h = 0, dpr = 1, nodes = [], raf = 0, running = false;
    const mouse = { x: -999, y: -999 };
    let rgb = '56,189,248';

    const readColor = () => {
      const light = root.dataset.theme === 'light';
      const hex = getComputedStyle(root).getPropertyValue(light ? '--accent-text' : '--accent').trim();
      if (isValidHex(hex)) rgb = parseInt(hex.slice(1, 3), 16) + ',' + parseInt(hex.slice(3, 5), 16) + ',' + parseInt(hex.slice(5, 7), 16);
    };

    const resize = () => {
      dpr = Math.min(devicePixelRatio || 1, 2);
      w = innerWidth; h = innerHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(70, Math.floor((w * h) / 22000));
      nodes = Array.from({ length: count }, () => ({
        x: Math.random() * w, y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.35, vy: (Math.random() - 0.5) * 0.35
      }));
    };

    const frame = () => {
      ctx.clearRect(0, 0, w, h);
      const light = root.dataset.theme === 'light';
      const a = light ? 0.4 : 0.55;
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        n.x += n.vx; n.y += n.vy;
        if (n.x < 0 || n.x > w) n.vx *= -1;
        if (n.y < 0 || n.y > h) n.vy *= -1;
        ctx.fillStyle = 'rgba(' + rgb + ',' + a + ')';
        ctx.beginPath(); ctx.arc(n.x, n.y, 1.5, 0, 6.2832); ctx.fill();
        for (let j = i + 1; j < nodes.length; j++) {
          const m = nodes[j], dx = n.x - m.x, dy = n.y - m.y, d2 = dx * dx + dy * dy;
          if (d2 < 16900) {
            ctx.strokeStyle = 'rgba(' + rgb + ',' + ((1 - d2 / 16900) * (light ? 0.16 : 0.2)) + ')';
            ctx.beginPath(); ctx.moveTo(n.x, n.y); ctx.lineTo(m.x, m.y); ctx.stroke();
          }
        }
        const mx = n.x - mouse.x, my = n.y - mouse.y, md = mx * mx + my * my;
        if (md < 28900) {
          ctx.strokeStyle = 'rgba(' + rgb + ',' + ((1 - md / 28900) * 0.4) + ')';
          ctx.beginPath(); ctx.moveTo(n.x, n.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
        }
      }
      raf = requestAnimationFrame(frame);
    };

    const start = () => { if (running) return; running = true; readColor(); resize(); raf = requestAnimationFrame(frame); };
    const stop = () => { running = false; cancelAnimationFrame(raf); ctx.clearRect(0, 0, canvas.width, canvas.height); };
    const sync = () => {
      const want = settings.bg && motionAllowed() && !document.hidden;
      if (want) { start(); readColor(); } else if (running) stop();
    };

    let resizeTimer;
    addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { if (running) resize(); }, 150); });
    addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
    document.addEventListener('visibilitychange', sync);
    onSettingsApplied(sync);
  }

  /* Custom cursor (optional, desktop only) */
  function initCursor() {
    const dot = $('#cursorDot'), ring = $('#cursorRing');
    if (!dot || !ring || !finePointer.matches) return;
    let x = 0, y = 0, rx = 0, ry = 0, raf = 0, active = false, moved = false;
    const loop = () => {
      rx += (x - rx) * 0.18; ry += (y - ry) * 0.18;
      ring.style.transform = 'translate3d(' + rx + 'px,' + ry + 'px,0)';
      raf = requestAnimationFrame(loop);
    };
    addEventListener('pointermove', e => {
      x = e.clientX; y = e.clientY;
      dot.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
      if (!moved) { moved = true; rx = x; ry = y; }
      ring.classList.toggle('hover', !!(e.target.closest && e.target.closest('a, button, label, input, select, textarea, summary')));
    }, { passive: true });
    document.addEventListener('mouseleave', () => { dot.style.opacity = 0; ring.style.opacity = 0; });
    document.addEventListener('mouseenter', () => { dot.style.opacity = ''; ring.style.opacity = ''; });
    onSettingsApplied(() => {
      const want = settings.cursor && settings.motion !== 'off';
      if (want && !active) { active = true; root.classList.add('has-cursor'); raf = requestAnimationFrame(loop); }
      else if (!want && active) { active = false; root.classList.remove('has-cursor'); cancelAnimationFrame(raf); }
    });
  }

  /* ------------------------------------------------------------------ 5 */
  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;top:0';
      document.body.appendChild(ta); ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
      ta.remove();
      return ok;
    }
  }

  function initContact() {
    const EMAIL = 'wechtetidhiaeddine@gmail.com';
    const form = $('#contactForm');
    const status = $('#formStatus');
    const fields = {
      name: { el: $('#cf-name'), err: $('#cf-name-err'), check: v => v.trim().length < 2 ? 'Please enter your name (at least 2 characters).' : '' },
      email: { el: $('#cf-email'), err: $('#cf-email-err'), check: v => !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? 'Please enter a valid email address, like name@example.com.' : '' },
      message: { el: $('#cf-message'), err: $('#cf-message-err'), check: v => v.trim().length < 10 ? 'Please write a message of at least 10 characters.' : '' }
    };

    const validateField = key => {
      const f = fields[key];
      const msg = f.check(f.el.value);
      f.err.textContent = msg;
      f.el.setAttribute('aria-invalid', msg ? 'true' : 'false');
      return !msg;
    };
    Object.keys(fields).forEach(key => {
      fields[key].el.addEventListener('blur', () => validateField(key));
      fields[key].el.addEventListener('input', () => { if (fields[key].el.getAttribute('aria-invalid') === 'true') validateField(key); });
    });

    form.addEventListener('submit', e => {
      e.preventDefault();
      status.textContent = '';
      const results = Object.keys(fields).map(k => [k, validateField(k)]);
      const bad = results.find(r => !r[1]);
      if (bad) { fields[bad[0]].el.focus(); status.textContent = 'Please fix the highlighted fields and try again.'; return; }

      const name = fields.name.el.value.trim();
      const email = fields.email.el.value.trim();
      const topic = $('#cf-service').value;
      const message = fields.message.el.value.trim();
      const subject = 'Portfolio message from ' + name + (topic ? ' — ' + topic : '');
      const body = message + '\n\n— ' + name + ' (' + email + ')';
      const href = 'mailto:' + EMAIL + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);

      status.innerHTML = 'Your email app should open with your message ready. If nothing happens, <a href="' + href.replace(/"/g, '&quot;') + '">open it again</a> or write to ' + EMAIL + '.';
      window.location.href = href;
    });

    // "Discuss this" on service cards pre-selects the topic
    $$('[data-service]').forEach(a => a.addEventListener('click', () => {
      $('#cf-service').value = a.dataset.service;
      setTimeout(() => fields.name.el.focus({ preventScroll: true }), 600);
    }));

    $('#copyEmail').addEventListener('click', async () => {
      toast((await copyText(EMAIL)) ? 'Email address copied' : 'Could not copy. Select the address manually.');
    });
  }

  /* ------------------------------------------------------------------ boot */
  function init() {
    const year = $('#year');
    if (year) year.textContent = new Date().getFullYear();

    initSettingsPanel();
    initMenu();
    initTyping();
    initBackground();
    initCursor();
    applySettings();
    initLoader();
    initNavState();
    initReveal();
    initSpotlight();
    initContact();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
