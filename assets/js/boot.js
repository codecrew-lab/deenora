// Runs before the first paint (kept out of index.html so the page can refuse all inline scripts)
// The install offer can arrive before the app has loaded
addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); window.__install = e; });
// Theme and text size, so nothing flashes
try { var s = JSON.parse(localStorage.getItem('deenora:look') || '{}'), dark = s.theme === 'dark' || ((!s.theme || s.theme === 'auto') && matchMedia('(prefers-color-scheme: dark)').matches); document.documentElement.dataset.theme = dark ? 'dark' : 'light'; if (s.arabicScale) document.documentElement.style.setProperty('--arabic-scale', s.arabicScale); } catch (e) {}
// Never run hidden inside another website: that is how people are tricked into pressing things they cannot see
if (window.top !== window.self) { document.documentElement.style.display = 'none'; try { window.top.location = window.location.href; } catch (e) { /* the page stays hidden */ } }
