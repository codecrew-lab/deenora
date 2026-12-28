// Runs before the first paint (kept out of index.html so the page can refuse all inline scripts)
// The install offer can arrive before the app has loaded
addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); window.__install = e; });
// Apply theme before first paint to avoid a flash
try { var s = JSON.parse(localStorage.getItem('deenora:v1') || '{}'); if (s.prefs && s.prefs.theme === 'pearl') document.documentElement.dataset.theme = 'pearl'; if (s.prefs && s.prefs.arabicScale) document.documentElement.style.setProperty('--arabic-scale', s.prefs.arabicScale); } catch (e) {}
