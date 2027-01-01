// Information architecture: five places, and what belongs to each.
export const PRIMARY = [
  { id: 'home', icon: 'home', route: 'home' },
  { id: 'salah', icon: 'salah', route: 'salah' },
  { id: 'dhikr', icon: 'dhikr', route: 'dhikr' },
  { id: 'quran', icon: 'quran', route: 'quran' },
  { id: 'hifz', icon: 'hifz', route: 'hifz' },
];
/** Pages reached from inside one of the five */
export const GROUPS = {
  salah: [{ id: 'times', icon: 'clock' }, { id: 'qibla', icon: 'qibla' }, { id: 'learn', icon: 'book' }, { id: 'ramadan', icon: 'moon' }],
  dhikr: [{ id: 'duas', icon: 'duas' }],
};
export const SECONDARY = [{ id: 'downloads', icon: 'download' }, { id: 'reminders', icon: 'bell' }, { id: 'settings', icon: 'settings' }];

/** Which primary place a route belongs to */
export function sectionOf(route) {
  if (PRIMARY.some((p) => p.route === route)) return route;
  for (const [g, items] of Object.entries(GROUPS)) if (items.some((i) => i.id === route)) return g;
  return route === 'dua' ? 'dhikr' : null;
}
export function go(path) { location.hash = '#/' + path; }
