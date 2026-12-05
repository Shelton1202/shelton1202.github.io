function setLang(lang) {
    if (lang !== 'en' && lang !== 'ja') return;

    document.documentElement.lang = lang;
    for (const code of ['en', 'ja']) {
        const button = document.getElementById(`btn-${code}`);
        const active = code === lang;
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', String(active));
    }
}
