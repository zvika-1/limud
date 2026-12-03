// תזכורות ללימוד (באפליקציית האנדרואיד בלבד — הטלפון מתזמן אותן מראש, והן עובדות גם בלי אינטרנט).
// אין תזכורות בשבת ובחג: מ-2 שעות לפני השקיעה בערב שבת/חג ועד 2 שעות אחרי צאת השבת/החג.

import { addDays, todayStr, weekday, holidayName, parseDate } from './hebrew.js';
import { dayStatus, portionFor, isRequired } from './schedule.js';

const ZMANIM_URL = new URL('../vendor/hebcal/zmanim.js', import.meta.url).href;
const DAYS_AHEAD = 30; // מתזמנים 30 ימים קדימה; בכל פתיחה של האפליקציה הרשימה מתחדשת
const BUFFER_MS = 2 * 60 * 60 * 1000; // שעתיים

// [מזהה, שם, קו רוחב, קו אורך, אזור (לחגים), אזור זמן]
export const CITIES = [
  ['jerusalem', 'ירושלים', 31.778, 35.235, 'israel', 'Asia/Jerusalem'],
  ['bnei-brak', 'בני ברק', 32.083, 34.833, 'israel', 'Asia/Jerusalem'],
  ['tel-aviv', 'תל אביב', 32.085, 34.781, 'israel', 'Asia/Jerusalem'],
  ['petah-tikva', 'פתח תקווה', 32.087, 34.887, 'israel', 'Asia/Jerusalem'],
  ['elad', 'אלעד', 32.052, 34.951, 'israel', 'Asia/Jerusalem'],
  ['modiin-illit', 'מודיעין עילית', 31.932, 35.044, 'israel', 'Asia/Jerusalem'],
  ['beitar', 'ביתר עילית', 31.697, 35.115, 'israel', 'Asia/Jerusalem'],
  ['beit-shemesh', 'בית שמש', 31.747, 34.988, 'israel', 'Asia/Jerusalem'],
  ['ashdod', 'אשדוד', 31.804, 34.655, 'israel', 'Asia/Jerusalem'],
  ['rehovot', 'רחובות', 31.894, 34.812, 'israel', 'Asia/Jerusalem'],
  ['netanya', 'נתניה', 32.329, 34.857, 'israel', 'Asia/Jerusalem'],
  ['haifa', 'חיפה', 32.794, 34.990, 'israel', 'Asia/Jerusalem'],
  ['tzfat', 'צפת', 32.965, 35.496, 'israel', 'Asia/Jerusalem'],
  ['tiberias', 'טבריה', 32.794, 35.531, 'israel', 'Asia/Jerusalem'],
  ['beer-sheva', 'באר שבע', 31.252, 34.791, 'israel', 'Asia/Jerusalem'],
  ['new-york', 'ניו יורק', 40.714, -74.006, 'diaspora', 'America/New_York'],
  ['los-angeles', 'לוס אנג׳לס', 34.052, -118.244, 'diaspora', 'America/Los_Angeles'],
  ['montreal', 'מונטריאול', 45.502, -73.567, 'diaspora', 'America/Toronto'],
  ['london', 'לונדון', 51.507, -0.128, 'diaspora', 'Europe/London'],
  ['manchester', 'מנצ׳סטר', 53.481, -2.242, 'diaspora', 'Europe/London'],
  ['antwerp', 'אנטוורפן', 51.221, 4.400, 'diaspora', 'Europe/Brussels'],
  ['paris', 'פריז', 48.857, 2.352, 'diaspora', 'Europe/Paris'],
];

const KEY = 'limud-reminders';
const DEFAULTS = { enabled: false, times: ['20:00'], city: 'jerusalem', skipDone: true };

export function getReminderSettings() {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return { ...DEFAULTS }; }
}
export function saveReminderSettings(s) {
  localStorage.setItem(KEY, JSON.stringify(s));
}

const cityOf = (id) => CITIES.find((c) => c[0] === id) || CITIES[0];

/** האם התאריך הוא שבת או יום טוב (לפי אזור העיר) */
function isRestDay(ds, region) {
  return weekday(ds) === 6 || !!holidayName(ds, region);
}

/**
 * חלונות זמן בלי תזכורות: לכל שבת/חג — משעתיים לפני השקיעה של הערב שלפניו
 * ועד שעתיים אחרי צאת הכוכבים בסופו.
 */
export async function restWindows(fromDs, toDs, cityId) {
  const { Zmanim, GeoLocation } = await import(ZMANIM_URL);
  const [, name, lat, lon, region, tz] = cityOf(cityId);
  const geo = new GeoLocation(name, lat, lon, 0, tz);
  const out = [];
  for (let d = addDays(fromDs, -1); d <= addDays(toDs, 1); d = addDays(d, 1)) {
    if (!isRestDay(d, region)) continue;
    const eve = new Zmanim(geo, parseDate(addDays(d, -1)), false).sunset();
    const end = new Zmanim(geo, parseDate(d), false).tzeit(8.5);
    out.push([eve.getTime() - BUFFER_MS, end.getTime() + BUFFER_MS]);
  }
  return out;
}

/** רשימת התזכורות לתזמון: [{ at: Date, body }] */
export async function computeReminders(settings, tracks, now = new Date()) {
  if (!settings.enabled || !settings.times.length) return [];
  const today = todayStr();
  const last = addDays(today, DAYS_AHEAD - 1);
  const windows = await restWindows(today, last, settings.city);
  const blocked = (t) => windows.some(([a, b]) => t >= a && t <= b);
  const out = [];
  for (let ds = today; ds <= last; ds = addDays(ds, 1)) {
    const st = dayStatus(tracks, ds);
    if (!st.due && !st.optDue) continue; // אין לימוד ביום הזה
    if (settings.skipDone && st.due && st.done === st.due) continue; // כל החובה כבר סומן
    const names = tracks.filter((t) => isRequired(t) && portionFor(t, ds) && !portionFor(t, ds).done).map((t) => t.name);
    const body = names.length
      ? `נשאר ללמוד היום: ${names.slice(0, 4).join(', ')}${names.length > 4 ? ` ועוד ${names.length - 4}` : ''}`
      : 'פתח את האפליקציה כדי לסמן את הלימוד של היום';
    for (const time of [...settings.times].sort()) {
      const [h, m] = time.split(':').map(Number);
      const d = parseDate(ds);
      const at = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m, 0);
      if (at.getTime() <= now.getTime() + 30000) continue;
      if (blocked(at.getTime())) continue;
      out.push({ at, body });
    }
  }
  return out;
}

async function plugin() {
  const { LocalNotifications } = await import(new URL('../vendor/capacitor/native.js', import.meta.url).href);
  return LocalNotifications;
}

/** מבקש הרשאה להציג התראות. מחזיר true אם אושר */
export async function requestReminderPermission() {
  const LN = await plugin();
  let p = await LN.checkPermissions();
  if (p.display !== 'granted') p = await LN.requestPermissions();
  return p.display === 'granted';
}

/** מבטל את כל התזכורות הקיימות ומתזמן מחדש לפי ההגדרות והסימונים. מחזיר את התזכורת הקרובה */
export async function rescheduleReminders(tracks) {
  const LN = await plugin();
  const pending = await LN.getPending();
  if (pending.notifications.length) {
    await LN.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
  }
  const list = await computeReminders(getReminderSettings(), tracks);
  if (!list.length) return null;
  await LN.schedule({
    notifications: list.map((r, i) => ({
      id: i + 1,
      title: '📖 תזכורת ללימוד',
      body: r.body,
      schedule: { at: r.at, allowWhileIdle: true },
    })),
  });
  return list[0].at;
}

/** תזכורת לבדיקה, בעוד 5 שניות */
export async function testReminder() {
  const LN = await plugin();
  await LN.schedule({
    notifications: [{ id: 9999, title: '📖 תזכורת ללימוד', body: 'זו תזכורת לבדיקה. התזכורות עובדות ✓', schedule: { at: new Date(Date.now() + 5000), allowWhileIdle: true } }],
  });
}
