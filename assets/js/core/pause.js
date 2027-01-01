// Menstruation mode: one private, manual switch (Settings → Personal preferences).
// Offered only to users who chose Female; if it is on, the switch stays visible so it can always be turned off.
// It is never suggested, inferred or switched automatically, and no dates are recorded.
// Records are untouched: turning it off simply shows everything again.
import { state } from './store.js';

/** What the mode pauses: everything religious or spiritual. These open a page that says how to turn the mode off. */
export const PAUSES = {
  routes: ['salah', 'times', 'quran', 'hifz', 'duas', 'dua', 'dhikr', 'qibla', 'ramadan', 'learn', 'downloads'],
  fasting: true,          // fast logging in Ramadan
  prayerReminders: true,  // prayer, suhoor and iftar reminders
};
export const paused = () => state.prefs.pauseWorship === true;
export const routePaused = (r) => paused() && PAUSES.routes.includes(r);
/** Any list without what the mode pauses */
export const openItems = (xs) => (paused() ? xs.filter((x) => !itemPaused(x)) : xs);
export const itemPaused = (x) => paused() && String(x.cat || '').toLowerCase() === 'spiritual';
