function setLang(lang) {
    if (lang !== 'en' && lang !== 'ja') return;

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
