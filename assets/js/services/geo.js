// City search (manual only — DEENORA never reads the device location).
// Uses the free Open-Meteo geocoding API, which returns coordinates and the IANA time zone.
import { lang } from '../core/i18n.js';

const ENDPOINT = 'https://geocoding-api.open-meteo.com/v1/search';

export async function searchCities(q, { signal } = {}) {
  q = q.trim();
  if (q.length < 2) return [];
  const url = `${ENDPOINT}?name=${encodeURIComponent(q)}&count=12&format=json&language=${lang() === 'ar' ? 'ar' : 'en'}`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error('geocode ' + res.status);
  const json = await res.json();
  return (json.results || [])
    .filter((r) => r.timezone && Number.isFinite(r.latitude))
    .map((r) => ({
      name: r.name, admin: r.admin1 || '', country: r.country || '', cc: (r.country_code || '').toUpperCase(),
      lat: +r.latitude.toFixed(4), lng: +r.longitude.toFixed(4), tz: r.timezone, pop: r.population || 0,
    }));
}

/** A few well-known cities for one-tap setup, with verified coordinates and zones. */
export const POPULAR = [
  { name: 'Makkah', country: 'Saudi Arabia', cc: 'SA', lat: 21.4225, lng: 39.8262, tz: 'Asia/Riyadh' },
  { name: 'Madinah', country: 'Saudi Arabia', cc: 'SA', lat: 24.4686, lng: 39.6142, tz: 'Asia/Riyadh' },
  { name: 'Dubai', country: 'United Arab Emirates', cc: 'AE', lat: 25.2048, lng: 55.2708, tz: 'Asia/Dubai' },
  { name: 'Istanbul', country: 'Türkiye', cc: 'TR', lat: 41.0082, lng: 28.9784, tz: 'Europe/Istanbul' },
  { name: 'Cairo', country: 'Egypt', cc: 'EG', lat: 30.0444, lng: 31.2357, tz: 'Africa/Cairo' },
  { name: 'Karachi', country: 'Pakistan', cc: 'PK', lat: 24.8607, lng: 67.0011, tz: 'Asia/Karachi' },
  { name: 'Kozhikode', country: 'India', cc: 'IN', lat: 11.2588, lng: 75.7804, tz: 'Asia/Kolkata' },
  { name: 'Jakarta', country: 'Indonesia', cc: 'ID', lat: -6.2088, lng: 106.8456, tz: 'Asia/Jakarta' },
  { name: 'Kuala Lumpur', country: 'Malaysia', cc: 'MY', lat: 3.139, lng: 101.6869, tz: 'Asia/Kuala_Lumpur' },
  { name: 'London', country: 'United Kingdom', cc: 'GB', lat: 51.5072, lng: -0.1276, tz: 'Europe/London' },
  { name: 'New York', country: 'United States', cc: 'US', lat: 40.7128, lng: -74.006, tz: 'America/New_York' },
  { name: 'Toronto', country: 'Canada', cc: 'CA', lat: 43.6532, lng: -79.3832, tz: 'America/Toronto' },
];

export const placeLabel = (loc) => (loc ? [loc.name, loc.admin && loc.admin !== loc.name ? loc.admin : '', loc.country].filter(Boolean).join(', ') : '');
