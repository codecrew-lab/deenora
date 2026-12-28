// Menstruation mode: one private, manual switch (Settings → Personal preferences).
// Offered only to users who chose Female; if it is on, the switch stays visible so it can always be turned off.
// It is never suggested, inferred or switched automatically, and no dates are recorded.
// Records are untouched: turning it off simply shows everything again.
import { state } from './store.js';

/** What the mode pauses. Edit these lists to change it; dhikr, duas and Quran are left to the user. */
export const PAUSES = {
  routes: ['salah'],
  widgets: ['next', 'today', 'week'],
  metrics: ['prayer'],
  fasting: true,          // fast logging in Ramadan
  prayerReminders: true,  // prayer, suhoor and iftar reminders
};
export const paused = () => state.prefs.pauseWorship === true;
export const routePaused = (r) => paused() && PAUSES.routes.includes(r);
export const widgetPaused = (id) => paused() && PAUSES.widgets.includes(id);
