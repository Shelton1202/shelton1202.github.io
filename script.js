const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function applyLang(lang) {
    document.documentElement.lang = lang;
    const pageTitle = document.querySelector('title');
    if (pageTitle.dataset[lang]) {
        document.title = pageTitle.dataset[lang];
    }
    for (const code of ['en', 'ja']) {
        const button = document.getElementById(`btn-${code}`);
        const active = code === lang;
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', String(active));
    }
}

function setLang(lang) {
    if (lang !== 'en' && lang !== 'ja') return;
    try { localStorage.setItem('lang', lang); } catch (e) {}
    if (lang === document.documentElement.lang) return;

    // Crossfade between languages
    if (reduceMotion) {
        applyLang(lang);
    } else if (document.startViewTransition) {
        document.startViewTransition(() => applyLang(lang));
    } else {
        document.documentElement.classList.add('lang-fading');
        setTimeout(() => {
            applyLang(lang);
            document.documentElement.classList.remove('lang-fading');
        }, 180);
    }
}

// Sync buttons with the language restored in <head>
applyLang(document.documentElement.lang === 'ja' ? 'ja' : 'en');

/* ---------- Scroll reveal ---------- */
(function () {
    const items = document.querySelectorAll('[data-reveal]');
    if (!('IntersectionObserver' in window) || reduceMotion) {
        items.forEach((el) => el.classList.add('is-visible'));
        return;
    }
    const observer = new IntersectionObserver((entries) => {
        for (const entry of entries) {
            if (entry.isIntersecting) {
                entry.target.classList.add('is-visible');
                observer.unobserve(entry.target);
            }
        }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    items.forEach((el) => observer.observe(el));
})();

/* ---------- Scroll progress + back to top ---------- */
(function () {
    const progress = document.querySelector('.scroll-progress');
    const toTop = document.querySelector('.to-top');
    let ticking = false;

    function update() {
        const y = window.scrollY;
        const max = document.documentElement.scrollHeight - window.innerHeight;
        if (progress) progress.style.transform = `scaleX(${max > 0 ? Math.min(y / max, 1) : 0})`;
        if (toTop) toTop.classList.toggle('show', y > 400);
        ticking = false;
    }
    window.addEventListener('scroll', () => {
        if (!ticking) {
            ticking = true;
            requestAnimationFrame(update);
        }
    }, { passive: true });
    window.addEventListener('resize', update);
    update();

    if (toTop) {
        toTop.addEventListener('click', () => {
            window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
        });
    }
})();

/* ---------- Page-to-page transition fallback ----------
   Browsers with cross-document view transitions animate via CSS;
   others get a short fade-out before following same-site links. */
(function () {
    if (reduceMotion || ('onpagereveal' in window)) return;

    document.addEventListener('click', (event) => {
        const link = event.target.closest('a[href]');
        if (!link || event.defaultPrevented || event.button !== 0) return;
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        if (link.target && link.target !== '_self') return;
        if (link.hasAttribute('download')) return;

        const url = new URL(link.href, location.href);
        if (url.origin !== location.origin) return;
        if (url.pathname === location.pathname && url.search === location.search) return;

        event.preventDefault();
        document.documentElement.classList.add('page-leaving');
        setTimeout(() => { location.href = url.href; }, 220);
    });

    // Restore when coming back via the back/forward cache
    window.addEventListener('pageshow', (event) => {
        if (event.persisted) document.documentElement.classList.remove('page-leaving');
    });
})();

/* ---------- Hover cards for social links ----------
   A card follows the cursor (with a slight lag) while a [data-card] link is hovered.
   Keyboard focus shows the card under the link. Touch devices are skipped. */
(function () {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

    const cards = new Map();
    document.querySelectorAll('[data-card-id]').forEach((el) => cards.set(el.dataset.cardId, el));
    if (!cards.size) return;

    const OFFSET_X = 18, OFFSET_Y = 22, MARGIN = 12, LERP = 0.18;
    let card = null, anchor = null, size = { w: 0, h: 0 };
    const pos = { x: 0, y: 0 }, target = { x: 0, y: 0 };
    let raf = 0;

    function place(x, y) {
        let left = x + OFFSET_X, top = y + OFFSET_Y, flipX = false, flipY = false;
        if (top + size.h > window.innerHeight - MARGIN) { top = y - size.h - 14; flipY = true; }
        if (left + size.w > window.innerWidth - MARGIN) { left = x - size.w - OFFSET_X; flipX = true; }
        left = Math.min(Math.max(left, MARGIN), window.innerWidth - size.w - MARGIN);
        top = Math.min(Math.max(top, MARGIN), window.innerHeight - size.h - MARGIN);
        return { x: left, y: top, flipX, flipY };
    }

    function paint() {
        card.style.setProperty('--ccx', `${pos.x}px`);
        card.style.setProperty('--ccy', `${pos.y}px`);
    }

    function step() {
        raf = 0;
        if (!card) return;
        const dx = target.x - pos.x, dy = target.y - pos.y;
        pos.x += dx * LERP;
        pos.y += dy * LERP;
        if (Math.abs(dx) < 0.1 && Math.abs(dy) < 0.1) { pos.x = target.x; pos.y = target.y; }
        else raf = requestAnimationFrame(step);
        paint();
    }

    function onMove(event) {
        const p = place(event.clientX, event.clientY);
        target.x = p.x;
        target.y = p.y;
        if (reduceMotion) { pos.x = p.x; pos.y = p.y; paint(); }
        else if (!raf) raf = requestAnimationFrame(step);
    }

    function show(link, x, y, fromKeyboard) {
        const next = cards.get(link.dataset.card);
        if (!next) return;
        if (card && card !== next) card.removeAttribute('data-shown');
        card = next;
        anchor = link;
        if (next.dataset.cardId === 'github') loadHeatmap(next);
        size = { w: next.offsetWidth, h: next.offsetHeight };

        let p;
        if (fromKeyboard) {
            const r = link.getBoundingClientRect();
            p = place(r.left - OFFSET_X, r.bottom - OFFSET_Y + 8);
        } else {
            p = place(x, y);
            window.addEventListener('pointermove', onMove, { passive: true });
        }
        pos.x = target.x = p.x;
        pos.y = target.y = p.y;
        card.querySelector('.ccard-in').style.transformOrigin =
            `${p.flipY ? 'bottom' : 'top'} ${p.flipX ? 'right' : 'left'}`;
        paint();
        card.setAttribute('data-shown', '');
        window.addEventListener('scroll', hide, { passive: true });
    }

    function hide() {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('scroll', hide);
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
        if (card) card.removeAttribute('data-shown');
        card = null;
        anchor = null;
    }

    document.addEventListener('pointerover', (event) => {
        if (event.pointerType === 'touch') return;
        const link = event.target.closest('[data-card]');
        if (!link) { if (anchor) hide(); return; }
        if (link !== anchor) show(link, event.clientX, event.clientY, false);
    });
    document.addEventListener('pointerout', (event) => { if (!event.relatedTarget) hide(); });
    document.addEventListener('pointerdown', hide);
    document.addEventListener('focusin', (event) => {
        const link = event.target.closest && event.target.closest('[data-card]');
        if (link && link.matches(':focus-visible')) show(link, 0, 0, true);
    });
    document.addEventListener('focusout', (event) => { if (event.target === anchor) hide(); });

    /* GitHub contribution heatmap, loaded once from data/github.json */
    let heatmapState = null;
    function loadHeatmap(cardEl) {
        if (heatmapState) return;
        const box = cardEl.querySelector('.cc-heatmap');
        const stat = cardEl.querySelector('.cc-stat-text');
        heatmapState = 'loading';

        fetch(box.dataset.src, { cache: 'no-cache' })
            .then((res) => { if (!res.ok) throw new Error(res.status); return res.json(); })
            .then((data) => {
                const weeks = Number(box.dataset.weeks) || 26;
                const days = data.days;
                const last = new Date(`${days[days.length - 1].date}T00:00:00`);
                const start = Math.max(0, days.length - 1 - last.getDay() - (weeks - 1) * 7);
                const shown = days.slice(start);
                const frag = document.createDocumentFragment();
                shown.forEach((d, i) => {
                    const cell = document.createElement('i');
                    cell.dataset.level = d.level;
                    cell.style.setProperty('--c', Math.floor(i / 7));
                    frag.appendChild(cell);
                });
                // Pad the current (partial) week so the grid stays rectangular
                for (let i = shown.length % 7 ? 7 - (shown.length % 7) : 0; i > 0; i--) {
                    const pad = document.createElement('i');
                    pad.className = 'future';
                    frag.appendChild(pad);
                }
                box.replaceChildren(frag);

                const total = shown.reduce((sum, d) => sum + d.count, 0).toLocaleString('en-US');
                stat.innerHTML =
                    `<span class="lang-en"><b>${total}</b> contributions in the last 6 months</span>` +
                    `<span class="lang-ja" lang="ja">過去6か月で <b>${total}</b> 件のコントリビューション</span>`;
                heatmapState = 'done';
                if (card === cardEl) size = { w: cardEl.offsetWidth, h: cardEl.offsetHeight };
            })
            .catch(() => {
                box.innerHTML = '<span class="cc-empty">github.com/Shelton1202</span>';
                heatmapState = 'failed';
            });
    }
    // Warm the data so the first hover already has squares
    const warm = () => loadHeatmap(cards.get('github'));
    if (cards.get('github')) {
        if ('requestIdleCallback' in window) requestIdleCallback(warm, { timeout: 2000 });
        else setTimeout(warm, 800);
    }
})();
