// שיעור 7 – ניתוח טכני: יסודות (נתוני שוק אמיתיים, Yahoo Finance)
const fs = require("fs");
const path = require("path");
const { Kit, H } = require("../lib/kit");
const { priceChart } = require("../lib/charts");

const PX = JSON.parse(fs.readFileSync(path.join(__dirname, "../data/lesson67_yahoo_daily.json"), "utf8"));
const FETCH = "15.12.2026", LAST = "14.12.2026";
const dm = d => d.split("-").reverse().join(".");
const f2 = v => v.toFixed(2);
const neg = v => (v < 0 ? "{{−" + Math.abs(v).toFixed(1) + "%}}" : v.toFixed(1) + "%");
const sma = (a, n) => a.map((_, i) => (i < n - 1 ? null : a.slice(i - n + 1, i + 1).reduce((x, y) => x + y, 0) / n));
const rsi = (c, n = 14) => { const out = Array(c.length).fill(null); let g = 0, l = 0; for (let i = 1; i <= n; i++) { const d = c[i] - c[i - 1]; if (d > 0) g += d; else l -= d; } g /= n; l /= n; out[n] = 100 - 100 / (1 + g / (l || 1e-9)); for (let i = n + 1; i < c.length; i++) { const d = c[i] - c[i - 1]; g = (g * (n - 1) + Math.max(d, 0)) / n; l = (l * (n - 1) + Math.max(-d, 0)) / n; out[i] = 100 - 100 / (1 + g / (l || 1e-9)); } return out; };
const spy = PX.SPY, spyC = spy.map(r => r[4]);
const src = (sym, nm, to) => `מקור: Yahoo Finance (${nm}) · נתונים יומיים עד ${to || LAST} · נמשך ${FETCH}`;

// ===== חישובים על נתוני SPY =====
const N = spy.length, last = N - 1;
// נרות אחרונים
const tail = spy.slice(-5);
// דוגמאות לנרות בעשר השנים האחרונות
const body = r => Math.abs(r[4] - r[1]), rng = r => r[2] - r[3];
const lowSh = r => Math.min(r[1], r[4]) - r[3], upSh = r => r[2] - Math.max(r[1], r[4]);
const from10 = N - 2500;
let dojiI = -1, hamI = -1, engI = -1;
for (let i = N - 1; i > from10; i--) {
  const r = spy[i];
  if (dojiI < 0 && rng(r) / r[4] > 0.008 && body(r) < 0.08 * rng(r) && i < N - 20) dojiI = i;
  if (hamI < 0 && rng(r) / r[4] > 0.012 && lowSh(r) > 2 * body(r) && upSh(r) < 0.15 * rng(r) && body(r) > 0.05 * rng(r) && spyC[i - 1] < spyC[i - 6] && i < N - 20) hamI = i;
  const p = spy[i - 1];
  if (engI < 0 && p[4] < p[1] && r[4] > r[1] && r[1] <= p[4] && r[4] >= p[1] && body(r) > 1.3 * body(p) && spyC[i - 1] < spyC[i - 6] && i < N - 20) engI = i;
}
// סווינגים (פיבוט 4 נרות) ב-130 הימים האחרונים
const W = 130, base = N - W, win = spy.slice(base);
const piv = [];
for (let i = 4; i < W - 4; i++) {
  const hi = win[i][2], lo = win[i][3];
  if (win.slice(i - 4, i + 5).every(r => r[2] <= hi)) piv.push({ i, t: "H", v: hi });
  if (win.slice(i - 4, i + 5).every(r => r[3] >= lo)) piv.push({ i, t: "L", v: lo });
}
const lows = piv.filter(p => p.t === "L"), highs = piv.filter(p => p.t === "H");
// SMA
const s50 = sma(spyC, 50), s200 = sma(spyC, 200);
const crosses = [];
for (let i = N - 2500; i < N; i++) { if (s50[i - 1] != null && s200[i - 1] != null) { const a = s50[i - 1] - s200[i - 1], b = s50[i] - s200[i]; if (a <= 0 && b > 0) crosses.push([spy[i][0], "זהב"]); if (a >= 0 && b < 0) crosses.push([spy[i][0], "מוות"]); } }
// בק-טסט: SMA200 מול קנה והחזק, adjclose, 1993-2026
const adj = spy.map(r => r[6]), s200a = sma(adj, 200);
const bt = () => {
  let bh = 1, st = 1, trades = 0, inM = false; const bhS = [1], stS = [1]; const rb = [], rs = [];
  for (let i = 1; i < N; i++) {
    const r = adj[i] / adj[i - 1] - 1; const sig = s200a[i - 1] != null && adj[i - 1] > s200a[i - 1];
    if (s200a[i - 1] != null && sig !== inM) { trades++; inM = sig; }
    bh *= 1 + r; st *= 1 + (sig ? r : 0); bhS.push(bh); stS.push(st); rb.push(r); rs.push(sig ? r : 0);
  }
  return { bhS, stS, rb, rs, trades };
};
const B = bt();
const startI = 200; // התחלת האסטרטגיה (אחרי 200 ימי חימום)
const stats = (S, R) => {
  const yrs = (N - 1 - startI) / 252, g = S[N - 1] / S[startI]; let pk = S[startI], dd = 0;
  for (let i = startI; i < N; i++) { pk = Math.max(pk, S[i]); dd = Math.min(dd, S[i] / pk - 1); }
  const rr = R.slice(startI - 1), m = rr.reduce((a, b) => a + b) / rr.length, sd = Math.sqrt(rr.reduce((a, b) => a + (b - m) ** 2, 0) / rr.length) * Math.sqrt(252);
  return { cagr: (Math.pow(g, 1 / yrs) - 1) * 100, tot: g, dd: dd * 100, vol: sd * 100 };
};
const sBH = stats(B.bhS, B.rb), sST = stats(B.stS, B.rs);
// SPY: ירידה מקס' ב-2008 ו-2020 בכל אסטרטגיה
const ddIn = (S, a, b) => { const i0 = spy.findIndex(r => r[0] >= a), i1 = spy.findIndex(r => r[0] >= b); let pk = S[i0], dd = 0; for (let i = i0; i <= i1; i++) { pk = Math.max(pk, S[i]); dd = Math.min(dd, S[i] / pk - 1); } return dd * 100; };
const dd08 = [ddIn(B.bhS, "2007-10-01", "2009-03-31"), ddIn(B.stS, "2007-10-01", "2009-03-31")];
const dd20 = [ddIn(B.bhS, "2020-02-01", "2020-04-30"), ddIn(B.stS, "2020-02-01", "2020-04-30")];
// צמצום גרף צמיחה לחודשי (דגימה כל 21 ימים)
const samp = []; for (let i = startI; i < N; i += 21) samp.push(i);
// חציות מחיר-SMA200 בשנה "מרוסקת" ב-10 השנים האחרונות
const yearCross = {};
for (let i = N - 2500; i < N; i++) { if (s200[i - 1] == null) continue; const y = spy[i][0].slice(0, 4); const a = spyC[i - 1] > s200[i - 1], b = spyC[i] > s200[i]; if (a !== b) yearCross[y] = (yearCross[y] || 0) + 1; }
const wsY = Object.keys(yearCross).sort((a, b) => yearCross[b] - yearCross[a])[0];
// נפח: 5 ימי הנפח הגבוהים בשנה האחרונה
const y1 = spy.slice(-252).map((r, k, a) => ({ r, ret: k ? (r[4] / a[k - 1][4] - 1) * 100 : 0 }));
const topVol = [...y1].sort((a, b) => b.r[5] - a.r[5]).slice(0, 5);
const avgVol = y1.reduce((a, b) => a + b.r[5], 0) / y1.length;
// RSI
const rsiNow = t => { const c = PX[t].map(r => r[4]); const v = rsi(c); return v[v.length - 1]; };
// ידידות לגרף: נתונים של נכס
const asset = (t, n = 250) => { const r = PX[t]; const c = r.map(x => x[4]); const a50 = sma(c, 50), a200 = sma(c, 200); const L = r.length; const sl = r.slice(L - n); return { rows: sl, o50: a50.slice(L - n), o200: a200.slice(L - n), c, last: c[L - 1], hi: Math.max(...sl.map(x => x[2])), lo: Math.min(...sl.map(x => x[3])), ch: (c[L - 1] / c[L - 1 - n] - 1) * 100, a200: a200[L - 1], a50: a50[L - 1], date: r[L - 1][0] }; };

(async () => {
  let by, s;
  const kit = new Kit(7, "ניתוח טכני");
  const { pres, C } = kit;
  const chartSlide = async (title, notes, opts, bullets, srcTxt, real = true) => {
    const sl = kit.slide(title, notes);
    priceChart(pres, sl, { x: 0.5, y: 1.9, w: 8.8, h: 4.75, ...opts });
    kit.tag(sl, real, srcTxt);
    if (bullets) kit.bullets(sl, bullets, { x: 9.5, y: 2.0, w: 3.23, h: 4.5, fontSize: 14 });
    return sl;
  };

  // ===== פתיחה =====
  kit.newSection("פתיחה");
  kit.titleSlide("ניתוח טכני: יסודות", "שיעור 7 מתוך 10 · לקרוא גרף מחיר: נרות, מגמה, תמיכה והתנגדות, נפח וממוצעים נעים", "התוכן לימודי בלבד ואינו מהווה ייעוץ השקעות או המלצה על ניירות ערך");

  s = kit.slide("הערת אחריות ומדיניות נתונים", "כל הגרפים בשיעור הם על נתוני שוק אמיתיים, אלא אם כתוב אחרת.");
  await kit.cards(s, [
    { icon: "FaExclamationTriangle", title: "אין כאן המלצה", body: "הגרפים נועדו ללמד קריאת גרף. אין בהם הצעה לקנות או למכור, ואין להסיק מהם על העתיד.", color: C.accent3 },
    { icon: "FaDatabase", title: "נתוני אמת", body: `מחירים יומיים מ-Yahoo Finance, עד ${LAST} (נמשכו ב-${FETCH}). הגרפים משורטטים מהנתונים בקוד, וניתנים לעריכה.`, color: C.accent1 },
    { icon: "FaCalculator", title: "חישובים שלנו", body: "ממוצעים, חציות, מדדי ביצוע ודוגמאות לנרות חושבו על ידינו מהנתונים. אינם נתון רשמי.", color: C.accent5 },
  ], { cols: 3, y: 1.7, h: 3.6 });
  await kit.callout(s, "ביצועי העבר אינם מעידים על העתיד. כל השיטות בשיעור הן כלי עזר ולא נבואה.", { y: 5.7, h: 0.9, icon: "FaInfoCircle", color: C.accent1, fontSize: 16 });

  s = kit.slide("מבנה השיעור (4 שעות אקדמיות)", "הפסקה אחרי חלק ג׳ ואחרי חלק ה׳.");
  kit.table(s, ["חלק", "נושא", "משך משוער"], [
    ["א׳", "חזרה ופילוסופיה של ניתוח טכני, סוגי גרפים", "35 דקות"],
    ["ב׳", "נרות יפניים", "40 דקות"],
    ["ג׳", "מגמה, תמיכה והתנגדות", "45 דקות"],
    ["ד׳", "נפח מסחר", "25 דקות"],
    ["ה׳", "ממוצעים נעים ובדיקה אמיתית של כלל פשוט", "50 דקות"],
    ["ו׳", "גלריה: ישראל, מטבע, ביטקוין וזהב; מגבלות", "45 דקות"],
  ], { colW: [1.2, 8.8, 2.13], rowH: 0.6, y: 1.65, fontSize: 17 });

  s = kit.slide("חזרה קצרה: 5 שאלות משיעור 6", "5 דקות. התשובות בשקף הבא.");
  kit.badge(s, "discuss");
  kit.bullets(s, ["1. מה ההבדל בין מחיר לשווי?", "2. מהם שלושת הדוחות הכספיים, ומה כל אחד מראה?", "3. איך מחשבים P/E ומה הוא אומר?", "4. מדוע רווח אינו שווה תזרים מזומנים?", "5. מהו מרווח ביטחון?"], { y: 1.7, h: 4.8, fontSize: 21 });
  s = kit.slide("תשובות לשאלות החזרה", "לחדד: שיעור 6 ענה ״מה החברה שווה״, שיעור 7 שואל ״מה המחיר עושה״.");
  kit.badge(s, "solution");
  kit.table(s, ["שאלה", "תשובה"], [
    ["1", "מחיר: מה משלמים היום. שווי: הערכה של מה שהחברה שווה."],
    ["2", "רווח והפסד (תקופה), מאזן (תמונת מצב), תזרים מזומנים (כסף בפועל)."],
    ["3", "מחיר המניה ÷ רווח למניה. כמה משלמים על כל דולר רווח שנתי."],
    ["4", "רווח כולל הוצאות והכנסות חשבונאיות שאינן מזומן. התזרים מראה כסף בפועל."],
    ["5", "פער בין השווי המוערך למחיר, כדי להשאיר מקום לטעויות."],
  ], { colW: [1.2, 10.93], rowH: 0.7, y: 1.8, fontSize: 17 });

  // ===== חלק א׳ =====
  kit.newSection("חלק א׳: הפילוסופיה");
  kit.sectionSlide("חלק א׳: מהו ניתוח טכני?", "לקרוא את מה שהמחיר מספר");

  s = kit.slide("ניתוח טכני: ההגדרה", "ניתוח טכני בוחן מחירים ונפחי מסחר, לא דוחות כספיים.");
  kit.bullets(s, ["**ניתוח טכני** בוחן את התנהגות המחיר והנפח בעבר כדי לזהות דפוסים ומגמות.", "שלוש הנחות מקובלות: (1) המחיר משקף את כל המידע; (2) מחירים נעים במגמות; (3) ההיסטוריה נוטה לחזור על עצמה, כי הפסיכולוגיה האנושית דומה.", "**ההנחה השנייה והשלישית שנויות במחלוקת**, ונדון בהן בגלוי בהמשך."], { x: 5.4, y: 1.7, w: 7.33, h: 4.6, fontSize: 19 });
  await kit.cards(s, [{ icon: "FaChartLine", title: "בקצרה", body: "ניתוח פונדמנטלי שואל ״מה שווה?״. ניתוח טכני שואל ״מה קורה במחיר, ומה זה אומר על ההתנהגות של הקונים והמוכרים?״", color: C.accent1 }], { cols: 1, x: 0.6, y: 1.7, w: 4.5, h: 4.4, bodySize: 16 });

  s = kit.slide("ניתוח פונדמנטלי מול טכני", "אפשר לשלב: פונדמנטלי לבחירה, טכני לעיתוי.");
  kit.table(s, ["", "פונדמנטלי", "טכני"], [
    ["השאלה", "מה לקנות ובכמה זה שווה", "מתי ואיך להיכנס ולצאת"],
    ["נתונים", "דוחות כספיים, ענף, ניהול", "מחיר, נפח, היסטוריה"],
    ["אופק", "בדרך כלל ארוך", "מדקות עד שנים"],
    ["חולשה", "שווי הוא אומדן; השוק יכול לטעות זמן רב", "דפוסים אינם מבטיחים; הרבה אותות שווא"],
    ["שימוש נפוץ", "השקעה", "מסחר ותזמון"],
  ], { colW: [2.4, 4.9, 4.83], rowH: 0.7, y: 1.8, fontSize: 17 });

  s = kit.slide("הוויכוח: האם ניתוח טכני עובד?", "להציג בהגינות את שני הצדדים. נחזור לזה בחלק האחרון עם בדיקה אמיתית.");
  kit.badge(s, "discuss");
  await kit.cards(s, [
    { icon: "FaThumbsUp", title: "טענות בעד", body: "משקיעים מגיבים בצורה דומה לאורך זמן; רמות מחיר ״זכורות״; כלי אחד נותן שפה משותפת לסוחרים.", color: C.accent1 },
    { icon: "FaThumbsDown", title: "טענות נגד", body: "השוק יעיל (EMH) ומחירים כבר משקפים הכול; דפוסים נראים בדיעבד; אותות רבים מתבטלים אחרי עמלות ומסים.", color: C.accent3 },
  ], { cols: 2, y: 1.7, h: 3.1, bodySize: 17 });
  await kit.callout(s, "מחקרים אקדמיים מצאו תוצאות מעורבות. לכן בשיעור נבדוק כלל פשוט על נתונים אמיתיים ונראה מה הוא נותן ומה לא.", { y: 5.2, h: 1.0, icon: "FaBalanceScale", color: C.accent2, fontSize: 16 });

  s = kit.slide("אופק זמן: אותו נכס, גרף שונה", "הגרף תלוי במסגרת הזמן. מסגרת קטנה = רעש גדול.");
  by = kit.table(s, ["מסגרת", "נר אחד מייצג", "מתאים ל"], [
    ["תוך־יומי", "דקה עד שעה", "סוחרי יום (סיכון ועמלות גבוהים)"],
    ["יומי", "יום מסחר", "מסחר של ימים עד שבועות; ברירת מחדל בשיעור"],
    ["שבועי", "שבוע", "מגמות בינוניות"],
    ["חודשי", "חודש", "משקיעים לטווח ארוך"],
  ], { colW: [2.4, 3.8, 5.93], rowH: 0.6, y: 1.8, fontSize: 17 });
  await kit.callout(s, "מי שמתחיל: להתמקד בגרף יומי ושבועי. מסחר תוך־יומי אינו לצעירי הניסיון.", { y: by + 0.3, h: 0.9, icon: "FaInfoCircle", color: C.accent1, fontSize: 16 });

  // סוגי גרפים
  const spy60 = spy.slice(-60);
  await chartSlide("גרף קו: SPY, 60 ימי מסחר אחרונים", "קו: סגירות בלבד. פשוט, נקי, אך מסתיר מה קרה במהלך היום.", { rows: spy60, mode: "line" },
    [`סגירה אחרונה (${dm(spy60[59][0])}): **${f2(spy60[59][4])}**$.`, `טווח הסגירות: **${f2(Math.min(...spy60.map(r => r[4])))}** עד **${f2(Math.max(...spy60.map(r => r[4])))}**.`, "קו מחבר רק מחירי סגירה.", "טוב לראות מגמה כללית."], src("SPY", "קרן SPY"));

  await chartSlide("גרף נרות: אותם 60 ימים", "כל נר מציג פתיחה, גבוה, נמוך וסגירה. ירוק: סגירה מעל הפתיחה. אדום: מתחת.", { rows: spy60, mode: "candle" },
    ["כל נר = יום מסחר.", "**ירוק**: הסגירה מעל הפתיחה.", "**אדום**: הסגירה מתחת לפתיחה.", "הפתילים מראים את הגבוה והנמוך ביום."], src("SPY", "קרן SPY"));

  // אנטומיה של נר
  s = kit.slide("אנטומיה של נר יפני", "הנר נוצר ביפן במאה ה-18 במסחר באורז, לפי המסורת. כאן: ציור להמחשה (נוצר בקוד).");
  kit.tag(s, false);
  const cx = [3.0, 7.6];
  [["עולה (ירוק)", C.accent1 && "2E7D5B", true, cx[0]], ["יורד (אדום)", "C8553D", false, cx[1]]].forEach(([lab, col, up, x]) => {
    s.addShape(pres.ShapeType.line, { x: x + 0.5, y: 2.1, w: 0.001, h: 3.4, line: { color: col, width: 2 } });
    s.addShape(pres.ShapeType.rect, { x: x, y: 2.9, w: 1.0, h: 1.6, fill: { color: col }, line: { color: col, width: 1 } });
    s.addText(lab, { x: x - 0.5, y: 5.6, w: 2.0, h: 0.4, fontSize: 16, bold: true, color: col, align: "center", rtlMode: true });
    const lbl = up ? [["גבוה (High)", 2.0], ["סגירה (Close)", 2.9], ["פתיחה (Open)", 4.3], ["נמוך (Low)", 5.3]] : [["גבוה (High)", 2.0], ["פתיחה (Open)", 2.9], ["סגירה (Close)", 4.3], ["נמוך (Low)", 5.3]];
    lbl.forEach(([t, y]) => { s.addText(t, { x: x + 1.15, y: y - 0.05, w: 2.2, h: 0.35, fontSize: 14, color: "4A5A62", align: "left", rtlMode: true, valign: "middle" }); });
  });
  s.addText("הגוף: בין פתיחה לסגירה · הפתילים (צללים): הגבוה והנמוך", { x: 0.6, y: 6.2, w: 12.1, h: 0.4, fontSize: 15, color: "0B3C49", align: "center", rtlMode: true });

  // ===== חלק ב׳ נרות =====
  kit.newSection("חלק ב׳: נרות");
  kit.sectionSlide("חלק ב׳: נרות יפניים", "צורת הנר מספרת על המאבק בין קונים למוכרים");

  s = kit.slide("מה הנר אומר?", "אין נר ״קסום״. צורה היא רמז להתנהגות, בתוך הקשר.");
  await kit.cards(s, [
    { icon: "FaArrowUp", title: "גוף גדול", body: "הצד שניצח בולט: קונים או מוכרים שלטו ביום.", color: C.accent1 },
    { icon: "FaGripLines", title: "גוף קטן", body: "התלבטות: הפתיחה והסגירה קרובות.", color: C.accent5 },
    { icon: "FaArrowsAltV", title: "פתילים ארוכים", body: "המחיר נדחה ממחיר קיצוני וחזר: דחייה של רמה.", color: C.accent4 },
  ], { cols: 3, y: 1.7, h: 3.6, bodySize: 16 });
  await kit.callout(s, "קוראים נר בהקשר: איפה הוא נמצא (אחרי עלייה? ירידה? ליד רמה?) ומה קרה אחריו.", { y: 5.7, h: 0.9, icon: "FaInfoCircle", color: C.accent1, fontSize: 16 });

  const ex = (i, label, txt, col) => {
    const a = Math.max(0, i - 12), b = Math.min(N, i + 6), rows = spy.slice(a, b);
    return { rows, mk: [{ i: i - a, v: spy[i][2], text: label, color: col, dy: -0.35 }] };
  };
  const exampleSlide = async (title, notes, i, label, bullets, col) => {
    if (i < 0) return;
    const e = ex(i, label, "", col);
    await chartSlide(title, notes, { rows: e.rows, mode: "candle", markers: e.mk, xLabels: 5 }, bullets, src("SPY", "קרן SPY"));
  };
  if (dojiI >= 0) await exampleSlide("דוגי: דוגמה אמיתית מ-SPY", `נר ${dm(spy[dojiI][0])}: פתיחה וסגירה כמעט זהות. נמצא בחיפוש אוטומטי בנתונים; אינו אות קנייה/מכירה.`, dojiI, "דוגי",
    [`נר מתאריך {{${dm(spy[dojiI][0])}}}`, `פתיחה ${f2(spy[dojiI][1])}, סגירה ${f2(spy[dojiI][4])}.`, `טווח היום: ${f2(spy[dojiI][3])} עד ${f2(spy[dojiI][2])}.`, "גוף כמעט אפסי: התלבטות. לא תמיד היפוך."], "8A4F7D");
  if (hamI >= 0) await exampleSlide("פטיש: דוגמה אמיתית מ-SPY", `נר ${dm(spy[hamI][0])}: פתיל תחתון ארוך אחרי ירידה. נמצא בחיפוש אוטומטי; אינו אות קנייה.`, hamI, "פטיש",
    [`נר מתאריך {{${dm(spy[hamI][0])}}}`, `נמוך ${f2(spy[hamI][3])}, סגירה ${f2(spy[hamI][4])}.`, "פתיל תחתון ארוך: המוכרים דחפו למטה, והקונים החזירו.", "מופיע אחרי ירידה: רמז אפשרי לדחיית מחיר נמוך."], "2E7D5B");
  if (engI >= 0) await exampleSlide("בליעה עולה: דוגמה אמיתית מ-SPY", `נר ${dm(spy[engI][0])}: נר ירוק גדול ״בולע״ את הנר האדום הקודם.`, engI, "בליעה",
    [`נר מתאריך {{${dm(spy[engI][0])}}}`, "הנר הירוק עוטף את גוף הנר האדום שלפניו.", "מופיע אחרי ירידה: סימן אפשרי לחוזק קונים.", "אין ערובה: בודקים את ההמשך."], "2E7D5B");

  s = kit.slide("דפוסי נרות עיקריים: טבלת עזר", "אין צורך לשנן עשרות דפוסים. די להכיר את היסודות.");
  kit.table(s, ["דפוס", "צורה", "רמז אפשרי", "אזהרה"], [
    ["דוגי", "גוף כמעט אפסי", "התלבטות", "לא היפוך בפני עצמו"],
    ["פטיש", "גוף קטן למעלה, פתיל תחתון ארוך", "דחיית ירידה", "בלי אישור הוא רועש"],
    ["כוכב נופל", "גוף קטן למטה, פתיל עליון ארוך", "דחיית עלייה", "דורש הקשר"],
    ["בליעה", "נר גדול עוטף את הקודם", "שינוי כוח", "מופיע גם בלי היפוך"],
  ], { colW: [2.0, 4.1, 3.0, 3.03], rowH: 0.75, y: 1.8, fontSize: 16 });

  s = kit.slide("תרגיל 1: קריאת חמישה נרות אמיתיים", "10 דקות. הנתונים אמיתיים (SPY). הפתרון בשקף הבא.");
  kit.badge(s, "exercise", 10);
  kit.tag(s, true, src("SPY", "קרן SPY"));
  by = kit.table(s, ["תאריך", "פתיחה", "גבוה", "נמוך", "סגירה"], tail.map(r => [dm(r[0]), f2(r[1]), f2(r[2]), f2(r[3]), f2(r[4])]), { colW: [2.8, 2.3, 2.3, 2.3, 2.43], rowH: 0.5, y: 1.95, fontSize: 16 });
  kit.bullets(s, ["לכל נר: א. ירוק או אדום? ב. כמה גדול הגוף? ג. האם יש פתילים בולטים? ד. מה ההפרש בין הגבוה לנמוך, באחוזים מהסגירה?"], { y: by + 0.2, h: 1.6, fontSize: 18 });

  s = kit.slide("פתרון תרגיל 1", "ההגדרה: ירוק = סגירה ≥ פתיחה. טווח = גבוה פחות נמוך.");
  kit.badge(s, "solution");
  kit.tag(s, true, src("SPY", "קרן SPY"));
  kit.table(s, ["תאריך", "צבע", "גוף", "פתיל עליון", "פתיל תחתון", "טווח (%)"], tail.map(r => [dm(r[0]), r[4] >= r[1] ? "ירוק" : "אדום", f2(body(r)), f2(upSh(r)), f2(lowSh(r)), (rng(r) / r[4] * 100).toFixed(2) + "%"]), { colW: [2.4, 1.6, 1.8, 2.3, 2.3, 1.73], rowH: 0.5, y: 1.95, fontSize: 16 });
  await kit.callout(s, "חישוב: גוף = |סגירה − פתיחה|; פתיל עליון = גבוה − מקסימום(פתיחה, סגירה); פתיל תחתון = מינימום(פתיחה, סגירה) − נמוך.", { y: 5.6, h: 0.95, icon: "FaCalculator", color: C.accent2, fontSize: 15 });

  // ===== חלק ג׳ =====
  kit.newSection("חלק ג׳: מגמה, תמיכה והתנגדות");
  kit.sectionSlide("חלק ג׳: מגמה, תמיכה והתנגדות", "ה״שלד״ של כל גרף");

  s = kit.slide("מהי מגמה?", "הגדרה פשוטה ומעשית של מגמה.");
  await kit.cards(s, [
    { icon: "FaArrowUp", title: "מגמת עלייה", body: "שיאים עולים ושפלים עולים (Higher Highs, Higher Lows).", color: "2E7D5B" },
    { icon: "FaArrowsAltH", title: "מגמה צדדית", body: "המחיר נע בטווח, בלי שיאים ושפלים עולים או יורדים.", color: C.accent5 },
    { icon: "FaArrowDown", title: "מגמת ירידה", body: "שיאים יורדים ושפלים יורדים (Lower Highs, Lower Lows).", color: "C8553D" },
  ], { cols: 3, y: 1.7, h: 3.6, bodySize: 16 });
  await kit.callout(s, "המגמה היא ״בעבר״: קובעים אותה בדיעבד, ואין לדעת כמה זמן תימשך. ״המגמה היא חברך״ היא אמרה, לא חוק.", { y: 5.7, h: 0.9, icon: "FaInfoCircle", color: C.accent1, fontSize: 15 });

  const swingTxt = piv.slice(-6).map(p => `${p.t === "H" ? "שיא" : "שפל"} ${dm(win[p.i][0])}: ${f2(p.v)}`);
  const lowLine = (() => { if (lows.length < 2) return null; const a = lows[lows.length - 2], b = lows[lows.length - 1]; const sl = (b.v - a.v) / (b.i - a.i); const mn = Math.min(...win.map(r => r[3])) * 0.98; return win.map((_, i) => { const v = a.v + sl * (i - a.i); return i >= a.i - 2 && v >= mn ? v : null; }); })();
  const mk = piv.slice(-8).map(p => ({ i: p.i, v: p.v, text: p.t === "H" ? "שיא" : "שפל", color: p.t === "H" ? "C8553D" : "2E7D5B", dy: p.t === "H" ? -0.3 : 0.3 }));
  await chartSlide("שיאים ושפלים: SPY, 130 ימי מסחר", `סווינג זוהה אוטומטית: נר שהגבוה/נמוך שלו הוא הקיצון מתוך 4 נרות לכל צד (נוצר בקוד, מנתונים אמיתיים).`, { rows: win, mode: "line", markers: mk, xLabels: 5 },
    swingTxt.slice(-5), src("SPY", "קרן SPY"));

  if (lowLine) await chartSlide("קו מגמה: חיבור שני שפלים", "קו מגמה: קו ישר דרך שני שפלים (בעלייה) או שני שיאים (בירידה). שליש נקודה מאשרת. נוצר בקוד מנתוני אמת.", { rows: win, mode: "candle", overlays: [{ vals: lowLine, color: "8A4F7D", width: 2, dash: "dash" }], xLabels: 5 },
    ["הקו עובר בין שני השפלים האחרונים שזוהו.", "נגיעה שלישית מחזקת אותו.", "שבירה של הקו (סגירה מתחתיו) היא רמז לשינוי, לא ודאות.", "קו מגמה הוא ציור סובייקטיבי: שני אנשים יציירו קצת אחרת."], src("SPY", "קרן SPY"));

  s = kit.slide("תרגיל 2: זיהוי מגמה", "8 דקות.");
  kit.badge(s, "exercise", 8);
  const hh = highs.slice(-3), ll = lows.slice(-3);
  kit.bullets(s, [
    "לפי רשימת השיאים והשפלים של SPY בשקף ״שיאים ושפלים״ (נתוני אמת):",
    "א. האם השיא האחרון גבוה מהקודם? האם השפל האחרון גבוה מהקודם?",
    "ב. האם המגמה בטווח זה עולה, יורדת או צדדית? נמקו.",
    "ג. איזה אירוע על הגרף היה גורם לכם לשקול שהמגמה השתנתה?",
  ], { y: 1.7, h: 5.0, fontSize: 20 });
  s = kit.slide("פתרון תרגיל 2", "הפתרון מחושב מהנתונים.");
  kit.badge(s, "solution");
  const dirH = hh.length >= 2 ? (hh[hh.length - 1].v > hh[hh.length - 2].v ? "גבוה" : "נמוך") : "-";
  const dirL = ll.length >= 2 ? (ll[ll.length - 1].v > ll[ll.length - 2].v ? "גבוה" : "נמוך") : "-";
  kit.bullets(s, [
    `**א׳.** שני השיאים האחרונים: {{${hh.slice(-2).map(h => f2(h.v)).join(" ← ")}}}: השיא האחרון ${dirH} מהקודם. שני השפלים האחרונים: {{${ll.slice(-2).map(h => f2(h.v)).join(" ← ")}}}: השפל האחרון ${dirL} מהקודם.`,
    `**ב׳.** ${dirH === "גבוה" && dirL === "גבוה" ? "שיאים ושפלים עולים: מגמת עלייה בטווח זה." : dirH === "נמוך" && dirL === "נמוך" ? "שיאים ושפלים יורדים: מגמת ירידה בטווח זה." : "שיאים ושפלים לא מתיישרים באותו כיוון: מגמה צדדית או מעבר, ולכן נזהרים במסקנה."}`,
    "**ג׳.** סגירה מתחת לשפל האחרון, או שבירת קו המגמה בנפח גבוה. ועדיין אין ודאות.",
  ], { y: 1.75, h: 4.9, fontSize: 18 });

  // תמיכה/התנגדות על AAPL
  const ap = asset("AAPL", 250), apPiv = [];
  for (let i = 5; i < 245; i++) { const h = ap.rows[i][2], l = ap.rows[i][3]; if (ap.rows.slice(i - 5, i + 6).every(r => r[2] <= h)) apPiv.push(h); if (ap.rows.slice(i - 5, i + 6).every(r => r[3] >= l)) apPiv.push(l); }
  const clusters = apPiv.map(v => ({ v, n: apPiv.filter(u => Math.abs(u - v) / v < 0.02).length })).sort((a, b) => b.n - a.n);
  const lv = []; clusters.forEach(c => { if (lv.length < 2 && lv.every(x => Math.abs(x.v - c.v) / c.v > 0.05)) lv.push(c); });
  lv.sort((a, b) => b.v - a.v);
  s = kit.slide("תמיכה והתנגדות: הרעיון", "תמיכה: רמה שבה קונים נוטים להופיע. התנגדות: רמה שבה מוכרים נוטים להופיע.");
  await kit.cards(s, [
    { icon: "FaShieldAlt", title: "תמיכה (Support)", body: "רמת מחיר שבה ירידה נעצרה בעבר. ״רצפה״.", color: "2E7D5B" },
    { icon: "FaLayerGroup", title: "התנגדות (Resistance)", body: "רמת מחיר שבה עלייה נעצרה בעבר. ״תקרה״.", color: "C8553D" },
    { icon: "FaExchangeAlt", title: "היפוך תפקידים", body: "תמיכה שנשברה מטה הופכת לעיתים להתנגדות, ולהפך.", color: C.accent5 },
  ], { cols: 3, y: 1.7, h: 3.5, bodySize: 16 });
  await kit.callout(s, "רמות הן ״אזורים״ ולא קווים מדויקים. לא כל נגיעה בהכרח תחזיק.", { y: 5.6, h: 0.9, icon: "FaInfoCircle", color: C.accent1, fontSize: 16 });

  await chartSlide("תמיכה והתנגדות: Apple, שנה אחרונה", `רמות חושבו בקוד: אשכולות של שיאים ושפלים מקומיים בטווח 2 אחוזים. מוצגות ב-${lv.length} הרמות עם הכי הרבה נגיעות. אינן המלצה.`, { rows: ap.rows, mode: "line", hlines: lv.map((c, k) => ({ v: c.v, color: k === 0 ? "C8553D" : "2E7D5B", label: `${k === 0 ? "התנגדות" : "תמיכה"} ≈ ${f2(c.v)} (${c.n} נגיעות)` })), xLabels: 5 },
    [`רמות שזוהו: ${lv.map(c => "{{" + f2(c.v) + "}}").join(" ו")} דולר.`, `מחיר אחרון (${dm(ap.date)}): **${f2(ap.last)}**$.`, "אשכול = כמה פיבוטים סמוכים זה לזה.", "אין להסיק שהרמות יחזיקו."], src("AAPL", "מניית Apple"));

  s = kit.slide("תרגיל 3: סימון רמות", "8 דקות. בפתרון ההכרעה אינה אחת.");
  kit.badge(s, "exercise", 8);
  kit.bullets(s, [
    "פתחו את הגרף היומי של מניה כלשהי ב-TradingView (חינמי) לשנה האחרונה.",
    "א. סמנו שתי רמות תמיכה ושתי רמות התנגדות לפי נקודות שבהן המחיר נעצר לפחות פעמיים.",
    "ב. האם הרמות שלכם זהות לשל חבר? מה זה אומר על הסובייקטיביות?",
    "ג. האם מחיר כלשהו עבר את אחת הרמות? מה קרה אחר כך?",
  ], { y: 1.7, h: 5.0, fontSize: 20 });
  s = kit.slide("פתרון תרגיל 3 (הנחיות לבדיקה)", "אין תשובה אחת: בודקים את התהליך.");
  kit.badge(s, "solution");
  kit.bullets(s, [
    "**א׳.** רמה טובה: לפחות שתי נקודות (עדיף שלוש) שבהן המחיר הסתובב באותו אזור, לאו דווקא מחיר מדויק.",
    "**ב׳.** בדרך כלל יהיו הבדלים קטנים. הם מראים שרמות הן אזורים, והסובייקטיביות היא חלק מהכלי.",
    "**ג׳.** לעיתים המחיר עבר ואז חזר (פריצת שווא), ולעיתים המשיך. לכן מחכים לאישור (סגירה מעבר לרמה, נפח גבוה).",
  ], { y: 1.75, h: 4.9, fontSize: 19 });

  // ===== חלק ד׳ נפח =====
  kit.newSection("חלק ד׳: נפח");
  kit.sectionSlide("חלק ד׳: נפח מסחר", "כמה אנשים עומדים מאחורי התנועה?");

  s = kit.slide("מהו נפח ולמה הוא חשוב?", "נפח = מספר היחידות שנסחרו בתקופה.");
  kit.bullets(s, ["**נפח (Volume)** הוא מספר המניות שנסחרו ביום.", "תנועה בנפח גבוה נחשבת ״אמינה״ יותר; תנועה בנפח נמוך, פחות.", "פריצה של רמה בנפח גבוה נחשבת חזקה יותר מפריצה בנפח נמוך.", "אך נפח גבוה אינו מבטיח כיוון: הוא רק מראה עניין."], { x: 5.4, y: 1.7, w: 7.33, h: 4.6, fontSize: 19 });
  await kit.cards(s, [{ icon: "FaChartBar", title: "ימים חריגים", body: `ב-SPY הנפח היומי הממוצע בשנה האחרונה: **${(avgVol / 1e6).toFixed(0)} מיליון** יחידות.`, color: C.accent1 }], { cols: 1, x: 0.6, y: 1.7, w: 4.5, h: 4.4, bodySize: 16 });

  await chartSlide("נרות ונפח: SPY, 60 ימי מסחר", "העמודות בתחתית מציגות את הנפח. ירוק: יום עולה; אדום: יום יורד.", { rows: spy60, mode: "candle", volume: true },
    ["עמודות גבוהות = עניין גבוה.", "ימי נפח גבוה אינם תמיד ימי ירידה או עלייה.", "מחפשים הקשר: האם הנפח עולה ביחד עם פריצה?"], src("SPY", "קרן SPY"));

  s = kit.slide("חמשת ימי הנפח הגבוהים ב-SPY בשנה האחרונה", "נתוני אמת. לשים לב שהימים החריגים הם לעיתים ימי פקיעת אופציות או שינוי מדדים.");
  kit.tag(s, true, src("SPY", "קרן SPY"));
  by = kit.table(s, ["תאריך", "נפח (מיליון)", "פי כמה מהממוצע", "שינוי יומי"], topVol.map(t => [dm(t.r[0]), (t.r[5] / 1e6).toFixed(0), (t.r[5] / avgVol).toFixed(1), neg(t.ret)]), { colW: [3.2, 2.9, 3.2, 2.83], rowH: 0.55, y: 1.95, fontSize: 17 });
  await kit.callout(s, "נפח חריג מתרחש בימים עם חדשות, אך גם בימי מסחר טכניים (למשל פקיעת אופציות). לכן לא כל ״נפח גבוה״ הוא סימן.", { y: by + 0.3, h: 0.95, icon: "FaInfoCircle", color: C.accent1, fontSize: 15 });

  // ===== חלק ה׳ ממוצעים =====
  kit.newSection("חלק ה׳: ממוצעים נעים");
  kit.sectionSlide("חלק ה׳: ממוצעים נעים", "הכלי הפשוט ביותר, ובדיקה אמיתית שלו");

  s = kit.slide("ממוצע נע פשוט (SMA)", "ממוצע של N הסגירות האחרונות, מתעדכן בכל יום.");
  kit.bullets(s, ["**SMA(N)** = ממוצע N הסגירות האחרונות.", "מחליק את הרעש ומראה את הכיוון הכללי.", "נפוצים: **50 יום** (טווח בינוני) ו-**200 יום** (טווח ארוך).", "מחיר מעל הממוצע: ״חוזק״; מחיר מתחת: ״חולשה״ (כלל אצבע, לא חוק).", "**EMA** נותן משקל גבוה יותר לימים אחרונים, ולכן מגיב מהר יותר."], { x: 5.4, y: 1.7, w: 7.33, h: 4.6, fontSize: 19 });
  await kit.cards(s, [{ icon: "FaCalculator", title: "דוגמה", body: "סגירות 10, 12, 11: SMA(3) = {{(10 + 12 + 11) ÷ 3 = 11}}. מחר מוסיפים סגירה חדשה ומוציאים את הישנה.", color: C.accent1 }], { cols: 1, x: 0.6, y: 1.7, w: 4.5, h: 4.4, bodySize: 16 });

  const n2 = 300, ms = spy.slice(-n2);
  await chartSlide("SPY עם ממוצעים נעים של 50 ו-200 יום", "הממוצעים חושבו על כל ההיסטוריה (אינם מתחילים מאפס) והוצגו ל-300 ימי מסחר. כחול: SMA50, סגול: SMA200.", { rows: ms, mode: "line", overlays: [{ vals: s50.slice(-n2), color: "E0A526", width: 2 }, { vals: s200.slice(-n2), color: "8A4F7D", width: 2 }], xLabels: 5 },
    [`SMA50 (זהב): **${f2(s50[last])}**.`, `SMA200 (סגול): **${f2(s200[last])}**.`, `סגירה אחרונה: **${f2(spyC[last])}**.`, spyC[last] > s200[last] ? "המחיר מעל SMA200." : "המחיר מתחת ל-SMA200.", "מחיר שנע סביב ממוצע: רעש."], src("SPY", "קרן SPY"));

  s = kit.slide("חציית זהב וחציית מוות", "הגדרות פשוטות. נבדוק עד כמה הן שימושיות.");
  await kit.cards(s, [
    { icon: "FaArrowUp", title: "חציית זהב (Golden Cross)", body: "SMA50 חוצה את SMA200 כלפי מעלה. נחשבת לרמז לחוזק.", color: "2E7D5B" },
    { icon: "FaArrowDown", title: "חציית מוות (Death Cross)", body: "SMA50 חוצה את SMA200 כלפי מטה. נחשבת לרמז לחולשה.", color: "C8553D" },
  ], { cols: 2, y: 1.7, h: 3.0, bodySize: 17 });
  await kit.callout(s, "שני האותות מתבססים על העבר, ולכן מאחרים: הם מגיעים אחרי שהתנועה כבר התרחשה.", { y: 5.1, h: 0.9, icon: "FaInfoCircle", color: C.accent1, fontSize: 16 });

  s = kit.slide("חציות אמיתיות ב-SPY: 10 שנים אחרונות", "נתוני אמת. חושבו מהנתונים. שימו לב כמה פעמים זה קרה, ומה עשה המחיר סביב כל חציה.");
  kit.tag(s, true, src("SPY", "קרן SPY"));
  const crowRows = crosses.map(([d, t]) => { const i = spy.findIndex(r => r[0] === d); const f = Math.min(N - 1, i + 60); return [dm(d), t, f2(spyC[i]), i + 60 < N ? neg((spyC[f] / spyC[i] - 1) * 100) : "-"]; });
  kit.table(s, ["תאריך", "סוג", "סגירה באותו יום", "שינוי אחרי 60 ימי מסחר"], crowRows.slice(-8), { colW: [3.0, 2.6, 3.2, 3.33], rowH: 0.5, y: 1.95, fontSize: 16 });

  // בק-טסט
  s = kit.slide("בדיקה אמיתית: כלל ״מעל SMA200״ על SPY", `בדיקה היסטורית ב-SPY (מחיר מתואם לדיבידנדים), ${dm(spy[startI][0])} עד ${LAST}. כלל: נמצאים בשוק כשסגירת אתמול מעל SMA200 (חישוב על מחיר מתואם), אחרת במזומן בתשואה 0. ללא עמלות, מסים והחלקה. אין כאן המלצה.`);
  kit.badge(s, "case");
  kit.tag(s, true, src("SPY", "קרן SPY, מחיר מתואם"));
  by = kit.table(s, ["מדד", "קנה והחזק", "כלל SMA200"], [
    ["תשואה שנתית ממוצעת (CAGR)", sBH.cagr.toFixed(1) + "%", sST.cagr.toFixed(1) + "%"],
    ["תנודתיות שנתית", sBH.vol.toFixed(1) + "%", sST.vol.toFixed(1) + "%"],
    ["ירידה מקסימלית מהשיא", neg(sBH.dd), neg(sST.dd)],
    ["ירידה 2007 עד 2009", neg(dd08[0]), neg(dd08[1])],
    ["ירידה בקורונה 2020", neg(dd20[0]), neg(dd20[1])],
    ["שווי סופי של 10,000 דולר", Math.round(10000 * sBH.tot).toLocaleString("en-US") + "$", Math.round(10000 * sST.tot).toLocaleString("en-US") + "$"],
    ["מספר מעברים (קנייה/מכירה)", "0", String(B.trades)],
  ], { colW: [5.4, 3.35, 3.38], rowH: 0.5, y: 1.95, fontSize: 16 });
  await kit.callout(s, "הכלל הקטין את הירידה המקסימלית ואת התנודתיות, אך התשואה השנתית נמוכה יותר מקנה והחזק. התוצאות תלויות בתקופה, בהנחות (אין עלויות) ובכלל הספציפי: אין כאן הוכחה שהכלל ״עובד״.", { y: Math.min(by + 0.2, 6.0), h: 0.9, icon: "FaExclamationTriangle", color: C.accent3, fontSize: 14 });

  s = kit.slide("צמיחה של 10,000 דולר: שני הכללים", "נתוני אמת, חישוב עצמי, סולם לוגריתמי. דגימה כל 21 ימי מסחר.");
  kit.badge(s, "case");
  kit.tag(s, true, src("SPY", "קרן SPY, מחיר מתואם"));
  s.addChart(pres.charts.LINE, [
    { name: "קנה והחזק", labels: samp.map((i, k) => (k > 0 && spy[i][0].slice(0, 4) !== spy[samp[k - 1]][0].slice(0, 4) && (+spy[i][0].slice(0, 4)) % 5 === 0 ? spy[i][0].slice(0, 4) : " ")), values: samp.map(i => Math.round((B.bhS[i] / B.bhS[startI]) * 10000)) },
    { name: "כלל SMA200", labels: samp.map(i => " "), values: samp.map(i => Math.round((B.stS[i] / B.stS[startI]) * 10000)) },
  ], kit.chartBase({ x: 0.6, y: 1.9, w: 8.6, h: 4.75, chartColors: [H.accent1, H.accent2], lineSize: 2.25, lineDataSymbol: "none", showLegend: true, legendPos: "b", valAxisLogScaleBase: 10, valAxisMinVal: 1000, valAxisMaxVal: 1000000, valAxisLabelFormatCode: "#,##0" }));
  kit.bullets(s, ["שתי הקימורים מתחילים מ-10,000$.", `הכלל ״מעל SMA200״ הפחית ירידות חדות, וגם פספס חלק מהעליות (${B.trades} מעברים).`, "ללא עמלות ומסים: בפועל התוצאה נמוכה יותר.", "בתקופות אחרות או בנכסים אחרים התוצאה תהיה שונה."], { x: 9.4, y: 2.0, w: 3.33, h: 4.5, fontSize: 14 });

  s = kit.slide("תרגיל 4: חישוב ממוצע נע ידנית", "8 דקות. הנתונים אמיתיים (SPY).");
  kit.badge(s, "exercise", 8);
  const six = spy.slice(-6);
  kit.tag(s, true, src("SPY", "קרן SPY"));
  by = kit.table(s, ["יום", "תאריך", "סגירה"], six.map((r, k) => [String(k + 1), dm(r[0]), f2(r[4])]), { colW: [1.6, 5.3, 5.23], rowH: 0.45, y: 1.95, fontSize: 16 });
  kit.bullets(s, ["א. חשבו SMA(3) לימים 3, 4, 5 ו-6.", "ב. האם הממוצע עולה או יורד? האם הסגירה האחרונה מעליו?"], { y: by + 0.15, h: 1.4, fontSize: 18 });
  s = kit.slide("פתרון תרגיל 4", "SMA(3) של יום k = ממוצע הסגירות של הימים k−2 עד k.");
  kit.badge(s, "solution");
  const sm3 = sma(six.map(r => r[4]), 3);
  kit.table(s, ["יום", "חישוב", "SMA(3)"], [2, 3, 4, 5].map(k => [String(k + 1), `{{(${six[k - 2][4].toFixed(2)} + ${six[k - 1][4].toFixed(2)} + ${six[k][4].toFixed(2)}) ÷ 3}}`, f2(sm3[k])]), { colW: [1.6, 7.3, 3.23], rowH: 0.6, y: 1.9, fontSize: 16 });
  await kit.callout(s, `ב׳: הממוצע ${sm3[5] > sm3[4] ? "עולה" : "יורד"} (מ-${f2(sm3[4])} ל-${f2(sm3[5])}), והסגירה האחרונה (${f2(six[5][4])}) ${six[5][4] > sm3[5] ? "מעליו" : "מתחתיו"}.`, { y: 5.0, h: 0.9, icon: "FaCalculator", color: C.accent2, fontSize: 16 });

  // ===== חלק ו׳ =====
  kit.newSection("חלק ו׳: גלריה ומגבלות");
  kit.sectionSlide("חלק ו׳: גלריה ומגבלות", "ארבעה נכסים בנתוני אמת, ומה אי אפשר לדעת מגרף");

  const gal = [["TA35", "מדד ת״א 35", "ישראל", LAST, "מדד ת״א 35 (TA35.TA)"], ["ILS", "דולר־שקל (USD/ILS)", "מטבע", "16.12.2026", "שער דולר־שקל (USDILS=X)"], ["BTC", "ביטקוין (BTC-USD)", "קריפטו", "16.12.2026", "ביטקוין (BTC-USD)"], ["GLD", "קרן הזהב GLD", "סחורה", LAST, "קרן GLD"]];
  for (const [t, nm, cat, to, yn] of gal) {
    const a = asset(t, 250);
    await chartSlide(`${nm}: שנה אחרונה עם SMA50/200`, `נתוני אמת. ממוצעים מחושבים על כל ההיסטוריה (10 שנים). אין תחזית. ${cat}.`, { rows: a.rows, mode: "line", overlays: [{ vals: a.o50, color: "E0A526", width: 1.75 }, { vals: a.o200, color: "8A4F7D", width: 1.75 }], xLabels: 5 },
      [`סגירה אחרונה: **${a.last >= 100 ? Math.round(a.last).toLocaleString("en-US") : f2(a.last)}**.`, `שינוי ב-250 ימי מסחר: **${neg(a.ch)}**.`, `המחיר נמצא ${a.last > a.a200 ? "מעל" : "מתחת"} לממוצע 200: {{${a.a200 >= 100 ? Math.round(a.a200).toLocaleString("en-US") : f2(a.a200)}}}`, `הטווח בשנה: {{${a.lo >= 100 ? Math.round(a.lo).toLocaleString("en-US") : f2(a.lo)}}} עד {{${a.hi >= 100 ? Math.round(a.hi).toLocaleString("en-US") : f2(a.hi)}}}.`], src(t, yn, to));
  }

  s = kit.slide("מדדי מומנטום: מבט מקדים על RSI", "הכלים האלה יילמדו בפירוט בשיעורים 8 ו-9. כאן רק מבט מקדים לפי חישוב Wilder 14.");
  kit.tag(s, true, `מקור: Yahoo Finance · חישוב עצמי · סגירה ${LAST}`);
  const rs = ["SPY", "AAPL", "MSFT", "TEVA", "CHKP", "WIX", "TA35", "GLD"];
  by = kit.table(s, ["נכס", "RSI(14)", "פירוש מקובל"], rs.map(t => { const v = rsiNow(t); return [t === "TA35" ? "ת״א 35" : t, v.toFixed(0), v >= 70 ? "קנוי יתר על המידה (מעל 70)" : v <= 30 ? "מכור יתר על המידה (מתחת ל-30)" : "אזור ביניים"]; }), { colW: [3.0, 2.4, 6.73], rowH: 0.42, y: 1.95, fontSize: 15 });
  await kit.callout(s, "RSI מעל 70 אינו ״סימן מכירה״. בשיעור 9 נראה למה, עם דוגמאות.", { y: Math.min(by + 0.2, 6.05), h: 0.75, icon: "FaInfoCircle", color: C.accent1, fontSize: 15 });

  s = kit.slide(`אותות שווא (Whipsaws): ${wsY}`, `נתוני אמת. בשנת ${wsY} המחיר חצה את SMA200 ${yearCross[wsY]} פעמים. כל חציה היא פוטנציאל לאות שווא.`);
  kit.tag(s, true, src("SPY", "קרן SPY"));
  const wy = spy.filter(r => r[0].startsWith(wsY)), wi0 = spy.findIndex(r => r[0].startsWith(wsY));
  priceChart(pres, s, { x: 0.5, y: 1.9, w: 8.8, h: 4.75, rows: wy, mode: "line", overlays: [{ vals: s200.slice(wi0, wi0 + wy.length), color: "8A4F7D", width: 2 }], xLabels: 5 });
  kit.bullets(s, [`בשנת ${wsY} המחיר חצה את SMA200 **${yearCross[wsY]}** פעמים.`, "כל חציה שנהפכה אחר כך נחשבת אות שווא.", "מחיר שנע בטווח צדדי ״מרסק״ כללי מגמה.", "אין דרך לדעת מראש מי אות אמיתי."], { x: 9.5, y: 2.0, w: 3.23, h: 4.5, fontSize: 14 });

  s = kit.slide("מגבלות הניתוח הטכני", "שיעור יושרה: מה לא נכון להסיק מגרף.");
  await kit.cards(s, [
    { icon: "FaEye", title: "ראייה בדיעבד", body: "קל לצייר קווים אחרי שהמחיר זז. הקושי הוא לעשות זאת מראש.", color: C.accent3 },
    { icon: "FaRandom", title: "רעש", body: "חלק גדול מתנועות המחיר אקראי. דפוסים נראים גם בנתונים אקראיים.", color: C.accent5 },
    { icon: "FaUsers", title: "נבואה המגשימה את עצמה?", body: "אם הרבה מסתכלים על SMA200, ייתכן שזה משפיע, אך אין ערובה.", color: C.accent4 },
    { icon: "FaCoins", title: "עלויות", body: "עמלות, מסים והחלקה אוכלים אסטרטגיות עם הרבה מעברים.", color: C.accent1 },
    { icon: "FaBalanceScale", title: "אין שיטה מושלמת", body: "כל כלי טועה לעיתים. ניהול סיכונים חשוב יותר מכלי כלשהו.", color: "2E7D5B" },
    { icon: "FaBook", title: "מחקר מעורב", body: "הממצאים האקדמיים מעורבים. נשארים ספקנים.", color: C.accent2 },
  ], { cols: 3, y: 1.7, h: 4.9, bodySize: 14, titleSize: 15 });

  s = kit.slide("רשימת בדיקה לקריאת גרף", "להדפיס לתלמידים.");
  kit.table(s, ["שלב", "שאלה", "תשובה (מלאו בעצמכם)"], [
    ["1. מסגרת", "איזו מסגרת זמן ובאיזה אופק אני?", ""],
    ["2. מגמה", "שיאים ושפלים עולים/יורדים/צדדי?", ""],
    ["3. רמות", "איפה תמיכה והתנגדות קרובות?", ""],
    ["4. ממוצעים", "המחיר מעל/מתחת ל-SMA50 ול-SMA200?", ""],
    ["5. נפח", "האם התנועה האחרונה בנפח גבוה?", ""],
    ["6. נרות", "האם יש נר חריג ליד רמה?", ""],
    ["7. סיכון", "מה מבטל את הרעיון שלי?", ""],
  ], { colW: [2.4, 6.2, 3.53], rowH: 0.6, y: 1.7, fontSize: 16 });

  s = kit.slide("סימולטור: להתאמן בלי סיכון", "בשיעור 10 נעמיק. כבר עכשיו אפשר להתחיל לצפות.");
  kit.badge(s, "exercise", 10);
  await kit.cards(s, [
    { icon: "FaLaptop", title: "TradingView", body: "גרפים חינמיים, ממוצעים, קווי מגמה, ואפשרות לסימולציה (Paper Trading). האתר: tradingview.com", color: C.accent1 },
    { icon: "FaTasks", title: "משימה", body: "פתחו גרף יומי של 3 נכסים, הוסיפו SMA50/200, סמנו מגמה ורמות, ורשמו תצפית (לא תחזית).", color: C.accent5 },
  ], { cols: 2, y: 1.7, h: 3.3, bodySize: 17 });
  await kit.callout(s, "מסחר בסימולטור אינו מחליף מסחר אמיתי, ובפרט אינו בוחן את הרגשות. הוא כלי לימוד בלבד.", { y: 5.4, h: 0.9, icon: "FaInfoCircle", color: C.accent1, fontSize: 16 });

  s = kit.slide("מילון מונחים של שיעור 7", "שמירה כדף עזר.");
  kit.table(s, ["מונח", "הסבר קצר"], [["נר (Candle)", "פתיחה, גבוה, נמוך וסגירה של תקופה"], ["גוף ופתיל", "הגוף בין פתיחה לסגירה; הפתילים הם הקיצונים"], ["דוגי", "נר עם גוף כמעט אפסי"], ["מגמה", "שיאים ושפלים עולים או יורדים"], ["קו מגמה", "קו המחבר שני שפלים או שני שיאים"], ["תמיכה", "אזור שבו ירידה נעצרה בעבר"], ["התנגדות", "אזור שבו עלייה נעצרה בעבר"], ["נפח", "כמות היחידות שנסחרו"], ["SMA / EMA", "ממוצע נע פשוט / אקספוננציאלי"], ["חציית זהב/מוות", "SMA50 חוצה את SMA200 מעלה/מטה"], ["אות שווא", "אות שהתבטל מיד אחר כך"]], { colW: [3.2, 8.93], rowH: 0.4, y: 1.55, fontSize: 14 });

  s = kit.slide("8 מסקנות מהשיעור", "לשאול איזו מסקנה הכי חדשה.");
  await kit.cards(s, [
    { icon: "FaChartLine", title: "גרף = היסטוריה", body: "הוא מראה מה קרה, לא מה יקרה." },
    { icon: "FaGripLines", title: "נר", body: "פתיחה, גבוה, נמוך, סגירה." },
    { icon: "FaArrowUp", title: "מגמה", body: "שיאים ושפלים." },
    { icon: "FaLayerGroup", title: "רמות", body: "אזורים, לא קווים מדויקים." },
    { icon: "FaChartBar", title: "נפח", body: "מראה עניין, לא כיוון." },
    { icon: "FaWaveSquare", title: "SMA", body: "מחליק רעש ומאחר." },
    { icon: "FaExclamationTriangle", title: "אותות שווא", body: "קורים הרבה." },
    { icon: "FaBalanceScale", title: "ספקנות", body: "בדיקה לפני אמון." },
  ], { cols: 4, y: 1.7, h: 4.9, bodySize: 14, titleSize: 15 });

  s = kit.slide("שיעורי בית (ללא פתרונות)", "להגיש לפני שיעור 8.");
  kit.badge(s, "homework");
  kit.bullets(s, [
    "**1.** ב-TradingView (או באתר אחר) פתחו גרף נרות יומי של מניה ישראלית ושל מניה אמריקאית. צלמו מסך ורשמו תאריך.",
    "**2.** לכל גרף: סמנו מגמה (שיאים/שפלים), שתי רמות תמיכה/התנגדות, והוסיפו SMA50/200.",
    "**3.** מצאו נר דוגי, פטיש או בליעה. מה קרה בימים שאחריו? האם זה ״עבד״?",
    "**4.** חשבו ממוצע נע פשוט SMA(5) ידנית מ-8 סגירות של מניה לבחירתכם (רשמו את הנתונים והתאריכים).",
    "**5.** בדקו חציית SMA50/200 אחת בעבר של הנכס שבחרתם, ורשמו מה קרה במחיר 60 ימי מסחר אחריה.",
    "**6.** כתבו 5 שורות: מה הגרף כן אמר לכם, ומה הוא לא יכול היה לומר.",
  ], { y: 1.45, h: 5.5, fontSize: 16, x: 0.6, w: 12.13, maxSize: 17 });

  s = kit.slide("קישורים ואתרים", "שומרים לעיון.");
  kit.table(s, ["נושא", "אתר", "מה תמצאו"], [
    ["גרפים וסימולציה", "tradingview.com", "גרפים, אינדיקטורים, Paper Trading"],
    ["נתונים היסטוריים", "finance.yahoo.com", "מחירים יומיים להורדה"],
    ["הסברים", "investopedia.com", "מושגים בניתוח טכני"],
    ["הבורסה בתל אביב", "tase.co.il", "מחירים ומדדים של ישראל"],
  ], { colW: [3.0, 4.6, 4.53], rowH: 0.65, y: 1.7, fontSize: 16 });

  s = kit.slide("מה בשיעור הבא? זיהוי נקודות היפוך מגמה", "שיעור 8 מתמקד בשאלה: כיצד מזהים שמגמה עומדת להסתיים.");
  await kit.cards(s, [
    { icon: "FaExchangeAlt", title: "דפוסי היפוך", body: "ראש וכתפיים, תחתית כפולה ועוד." },
    { icon: "FaChartLine", title: "אינדיקטורים", body: "RSI ו-MACD בהרחבה." },
    { icon: "FaExclamationTriangle", title: "סטיות", body: "כשהמחיר והאינדיקטור אינם מתיישרים." },
    { icon: "FaCheckCircle", title: "אישורים", body: "איך מקטינים אותות שווא." },
  ], { cols: 4, y: 1.7, h: 3.8, bodySize: 15, titleSize: 16 });

  s = kit.slide("נספח: מקורות נתונים ושיטות חישוב", "למרצה.");
  by = kit.table(s, ["נתון", "סוג", "מקור / שיטה"], [
    ["מחירי SPY (יומי 1993 עד 2026)", "נתוני אמת", `Yahoo Finance, נמשך ${FETCH}; מחיר מתואם (adjclose) לבדיקה ההיסטורית`],
    ["מחירי AAPL, TA35, USD/ILS, BTC, GLD ועוד", "נתוני אמת", "Yahoo Finance, 10 שנים יומי. ILS ו-BTC עד 16.12.2026"],
    ["ממוצעים, חציות, סווינגים, RSI, רמות", "חישוב עצמי", "SMA פשוט; RSI בשיטת Wilder 14; סווינג = קיצון בטווח 4 נרות; רמות = אשכולות בטווח 2 אחוזים"],
    ["דוגי, פטיש, בליעה", "חישוב עצמי", "חיפוש אוטומטי בהגדרות פשוטות; אינו מחליף שיקול דעת"],
    ["בדיקת כלל SMA200", "חישוב עצמי", "יציאה למזומן בתשואה 0, ללא עמלות ומסים והחלקה; תוצאות עבר"],
  ], { colW: [3.9, 1.7, 6.53], rowH: 0.7, y: 1.5, fontSize: 13 });
  await kit.callout(s, "לא אומת: Yahoo אינו מקור רשמי ועלולות להיות סטיות קטנות מנתוני הבורסה. יש לבדוק בבורסה הרלוונטית לפני שימוש מעבר ללימוד.", { y: Math.min(by + 0.2, 6.0), h: 0.9, icon: "FaExclamationTriangle", color: C.accent3, fontSize: 14 });

  await kit.save(path.join(__dirname, "../output/lesson07_technical_analysis.pptx"));
  console.log("slides:", pres.slides.length);
  console.log({ dojiI: dojiI >= 0 && spy[dojiI][0], hamI: hamI >= 0 && spy[hamI][0], engI: engI >= 0 && spy[engI][0], piv: piv.length, lv: lv.map(c => [c.v, c.n]), wsY, yc: yearCross[wsY], bh: sBH, st: sST, trades: B.trades, dd08, dd20, crosses: crosses.length });
})().catch(e => { console.error(e); process.exit(1); });
