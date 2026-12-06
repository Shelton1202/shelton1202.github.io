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
