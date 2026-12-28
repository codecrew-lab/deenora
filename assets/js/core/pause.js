// Menstruation mode: one private, manual switch (Settings → Personal preferences).
// Offered only to users who chose Female; if it is on, the switch stays visible so it can always be turned off.
// It is never suggested, inferred or switched automatically, and no dates are recorded.
// Records are untouched: turning it off simply shows everything again.
import { state } from './store.js';

/** What the mode pauses. Edit these lists to change it; Qibla and knowledge stay open. */
export const PAUSES = {
  routes: ['salah', 'times', 'quran', 'duas', 'dua', 'dhikr'], // stay visible in the menus with a lock, and open a page that says how to turn the mode off
  widgets: ['next', 'today', 'week', 'quran', 'dua', 'dhikr'],
  metrics: ['prayer', 'quran', 'dhikr'],
  fasting: true,          // fast logging in Ramadan
  prayerReminders: true,  // prayer, suhoor and iftar reminders
};
export const paused = () => state.prefs.pauseWorship === true;
export const routePaused = (r) => paused() && PAUSES.routes.includes(r);
export const widgetPaused = (id) => paused() && PAUSES.widgets.includes(id);
