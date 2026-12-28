// Information architecture: primary sections and the modules inside each.
export const PRIMARY = [
  { id: 'home', icon: 'home', route: 'home' },
  { id: 'myday', icon: 'sun', route: 'myday' },
  { id: 'spiritual', icon: 'salah', route: 'spiritual' },
  { id: 'wellness', icon: 'heart', route: 'wellness' },
  { id: 'growth', icon: 'target', route: 'growth' },
];

export const GROUPS = {
  spiritual: [
    { id: 'salah', icon: 'salah' },
    { id: 'times', icon: 'clock' },
    { id: 'quran', icon: 'quran' },
    { id: 'duas', icon: 'duas' },
    { id: 'dhikr', icon: 'dhikr' },
    { id: 'qibla', icon: 'qibla' },
    { id: 'ramadan', icon: 'moon' },
    { id: 'learn', icon: 'book' },
    { id: 'deeds', icon: 'sparkle' },
  ],
  wellness: [
    { id: 'water', icon: 'leaf' },
    { id: 'exercise', icon: 'chart' },
    { id: 'walking', icon: 'explore' },
    { id: 'sleep', icon: 'moon' },
    { id: 'mood', icon: 'heart' },
  ],
  growth: [
    { id: 'habits', icon: 'check' },
    { id: 'tasks', icon: 'edit' },
    { id: 'reading', icon: 'book' },
    { id: 'goals', icon: 'target' },
    { id: 'routines', icon: 'clock' },
    { id: 'insights', icon: 'chart' },
  ],
};

/** Which primary section a route belongs to (for highlighting and secondary nav). */
export function sectionOf(route) {
  if (PRIMARY.some((p) => p.route === route)) return route;
  for (const [g, items] of Object.entries(GROUPS)) if (items.some((i) => i.id === route)) return g;
  if (route === 'dua') return 'spiritual';
  return null;
}

export function go(path) { location.hash = '#/' + path; }
