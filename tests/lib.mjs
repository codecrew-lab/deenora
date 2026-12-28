import { createRequire } from 'node:module';
const require = createRequire(process.env.PUPPETEER_FROM || 'C:/Users/97155/Documents/metropolis/package.json');
export const puppeteer = require('puppeteer-core');
export const BASE = process.env.BASE || 'http://127.0.0.1:5620/';
export const launch = () => puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-first-run', '--disable-extensions'] });
export const CITY = { name: 'Dubai', admin: '', country: 'United Arab Emirates', cc: 'AE', lat: 25.2048, lng: 55.2708, tz: 'Asia/Dubai' };
export const ROUTES = ['home', 'myday', 'spiritual', 'wellness', 'growth', 'salah', 'times', 'quran', 'quran/112', 'quran/juz/30', 'quran/book/1', 'quran/book/50', 'quran/book/604', 'duas', 'duas/c/travel', 'dua/ayat-kursi', 'dua/travel', 'dhikr', 'qibla', 'ramadan', 'learn', 'learn/salah', 'deeds', 'water', 'exercise', 'walking', 'sleep', 'mood', 'habits', 'tasks', 'reading', 'goals', 'routines', 'insights', 'settings', 'reminders', 'search'];
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export function watch(page, errs) { page.on('pageerror', (e) => errs.push('PAGE ' + e.message)); page.on('console', (m) => { if (['error', 'warn'].includes(m.type())) errs.push('CONSOLE ' + m.text().slice(0, 300)); }); }
/** Fresh profile with a city chosen */
export async function seed(page, extra = {}) { await page.goto(BASE); await page.evaluate((c, x) => { localStorage.clear(); localStorage.setItem('deenora:v1', JSON.stringify({ onboarded: true, location: c, ...x })); }, CITY, extra); await page.reload(); await wait(900); }
export async function open(page, r) { if (!/^quran/.test(r)) await page.evaluate(() => localStorage.removeItem('deenora:reading')); /* the reading question has its own test */ await page.evaluate((x) => { location.hash = '#/' + x; }, r); await wait(500); for (let i = 0; i < 40 && await page.$('#main .loader'); i++) await wait(200); await wait(150); }
