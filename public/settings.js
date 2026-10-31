document.addEventListener('DOMContentLoaded', () => {
    const currentTheme = localStorage.getItem('dsbd_theme') || 'system';
    updateCheckmarks(currentTheme);
});

function setTheme(theme) {
    if (theme === 'system') {
        localStorage.removeItem('dsbd_theme');
        const isSystemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        document.body.classList.toggle('dark-theme', isSystemDark);
    } else {
        localStorage.setItem('dsbd_theme', theme);
        document.body.classList.toggle('dark-theme', theme === 'dark');
    }
    updateCheckmarks(theme);
}

function updateCheckmarks(theme) {
    document.getElementById('check-light').style.display = theme === 'light' ? 'block' : 'none';
    document.getElementById('check-dark').style.display = theme === 'dark' ? 'block' : 'none';
    document.getElementById('check-system').style.display = theme === 'system' ? 'block' : 'none';
}