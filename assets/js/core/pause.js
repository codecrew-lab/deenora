// Menstruation mode: one private, manual switch (Settings → Personal preferences).
// Offered only to users who chose Female; if it is on, the switch stays visible so it can always be turned off.
// It is never suggested, inferred or switched automatically, and no dates are recorded.
// Records are untouched: turning it off simply shows everything again.
import { state } from './store.js';

/** What the mode pauses. Everything religious or spiritual; edit these lists to change it. */
export const PAUSES = {
  // These open a page that says how to turn the mode off
  routes: ['spiritual', 'salah', 'times', 'quran', 'duas', 'dua', 'dhikr', 'qibla', 'ramadan', 'learn', 'deeds'],
  widgets: ['next', 'today', 'week', 'quran', 'dua', 'dhikr'],
  metrics: ['prayer', 'quran', 'dhikr'],
  fasting: true,          // fast logging in Ramadan
  prayerReminders: true,  // prayer, suhoor and iftar reminders
};
// The user's own records that belong to worship: a spiritual habit, goal or reminder, an Islamic book, a goal counted from Quran or dhikr
const ITEM_CATS = ['spiritual', 'islamic'], ITEM_LINKS = ['quran', 'dhikr'];
export const paused = () => state.prefs.pauseWorship === true;
export const routePaused = (r) => paused() && PAUSES.routes.includes(r);
export const widgetPaused = (id) => paused() && PAUSES.widgets.includes(id);
export const itemPaused = (x) => paused() && (ITEM_CATS.includes(String(x.cat || '').toLowerCase()) || ITEM_LINKS.includes(x.link));
export const openItems = (xs) => (paused() ? xs.filter((x) => !itemPaused(x)) : xs);
