// שיעור 8 – זיהוי נקודות היפוך מגמה (נתוני אמת: Yahoo Finance)
const fs = require("fs"), path = require("path");
const { Kit, H } = require("../lib/kit");
const { priceChart } = require("../lib/charts");
const T = require("../lib/ta");
const PX = JSON.parse(fs.readFileSync(path.join(__dirname, "../data/lesson67_yahoo_daily.json"), "utf8"));
const FETCH = "15.12.2026", LAST = "14.12.2026";
const dm = d => d.split("-").reverse().join(".");
const f2 = v => (v < 0 ? "−" : "") + Math.abs(v).toFixed(2);
const neg = v => (v < 0 ? "{{−" + Math.abs(v).toFixed(1) + "%}}" : v.toFixed(1) + "%");
const src = (nm, to) => `מקור: Yahoo Finance (${nm}) · נתונים יומיים עד ${to || LAST} · נמשך ${FETCH}`;
const spy = PX.SPY, N = spy.length, D = spy.map(r => r[0]), C = spy.map(r => r[4]), ADJ = spy.map(r => r[6]);
const idx = d => D.findIndex(x => x >= d);
const argmin = (a, b) => { let m = Infinity, k = a; for (let i = a; i < b; i++) if (C[i] < m) { m = C[i]; k = i; } return k; };
const argmax = (a, b) => { let m = -Infinity, k = a; for (let i = a; i < b; i++) if (C[i] > m) { m = C[i]; k = i; } return k; };
const RSI = T.rsi(C), MC = T.macd(C);

// ===== תחתית כפולה בקירוב ב-2022 =====
const jL = argmin(idx("2022-05-15"), idx("2022-07-31")), oL = argmin(idx("2022-09-01"), idx("2022-12-31"));
const nkI = argmax(jL, oL), neck = C[nkI], lowest = Math.min(C[jL], C[oL]);
const target = neck + (neck - lowest);
let breakI = -1; for (let i = oL; i < N; i++) if (C[i] > neck) { breakI = i; break; }
const after = breakI >= 0 ? C.slice(breakI, Math.min(N, breakI + 126)) : [];
const maxAfter = after.length ? Math.max(...after) : null;
let tgtI = -1; for (let i = oL; i < N; i++) if (C[i] >= target) { tgtI = i; break; }
const w22 = spy.slice(idx("2022-05-02"), idx("2023-04-03"));
const off22 = idx("2022-05-02");
// ===== נפילת 2020 (V) =====
const p20 = argmax(idx("2020-01-01"), idx("2020-03-01")), t20 = argmin(idx("2020-02-20"), idx("2020-05-01"));
let r20 = -1; for (let i = t20; i < N; i++) if (C[i] >= C[p20]) { r20 = i; break; }
const w20 = spy.slice(p20 - 10, t20 + 90), off20 = p20 - 10;
// ===== שיא 2007 ותחתית 2009 =====
const eps = T.ddEpisodes(ADJ, D, 0.10), epsSorted = [...eps].sort((a, b) => a.depth - b.depth);
const n20 = eps.filter(e => e.depth <= -0.2).length;
const yrs = (N - 1) / 252;
// מכפלת התאוששות
const recDays = e => (e.recI == null ? null : e.recI - e.trI);
// ביטקוין
const btc = PX.BTC, bd = btc.map(r => r[0]), bc = btc.map(r => r[4]);
const bEp = T.ddEpisodes(bc, bd, 0.5).sort((a, b) => a.depth - b.depth);
// ת״א 35 RSI/דיברגנס: חיפוש אוטומטי של סטייה שורית ב-SPY בשנתיים האחרונות? (נדווח כפי שנמצא)
const divText = (() => { const a = jL, b = oL; const pd = C[b] < C[a] ? "נמוך יותר" : "גבוה יותר"; const rd = RSI[b] > RSI[a] ? "גבוה יותר" : "נמוך יותר"; return { pd, rd, ra: RSI[a], rb: RSI[b], diverge: C[b] < C[a] && RSI[b] > RSI[a] }; })();

(async () => {
  let s, by;
  const kit = new Kit(8, "נקודות היפוך מגמה");
  const { pres, C: K } = kit;
  const cs = (title, notes, o, bullets, srcTxt, real = true) => { const sl = kit.slide(title, notes); priceChart(pres, sl, { x: 0.5, y: 1.9, w: 8.8, h: 4.75, ...o }); kit.tag(sl, real, srcTxt); if (bullets) kit.bullets(sl, bullets, { x: 9.5, y: 2.0, w: 3.23, h: 4.5, fontSize: 14 }); return sl; };
  const fake = (rows, vals) => rows.map((r, i) => [r[0], vals[i], vals[i], vals[i], vals[i], 0]);

  kit.newSection("פתיחה");
  kit.titleSlide("זיהוי נקודות היפוך מגמה", "שיעור 8 מתוך 10 · איך מזהים שמגמה עשויה להסתיים, ומה אי אפשר לדעת", "התוכן לימודי בלבד ואינו מהווה ייעוץ השקעות או המלצה על ניירות ערך");

  s = kit.slide("הערת אחריות ומדיניות נתונים", "כל הגרפים והמספרים מחושבים על נתוני שוק אמיתיים.");
  await kit.cards(s, [
    { icon: "FaExclamationTriangle", title: "אין כאן המלצה", body: "הדוגמאות היסטוריות ונועדו להמחשה. אין להסיק מהן על העתיד.", color: K.accent3 },
    { icon: "FaDatabase", title: "נתוני אמת", body: `מחירים יומיים מ-Yahoo Finance עד ${LAST}, נמשכו ב-${FETCH}. דוגמאות הדפוסים נבחרו מראש כדי ללמד, ולכן אינן מדגם מייצג.`, color: K.accent1 },
    { icon: "FaCalculator", title: "חישובים שלנו", body: "RSI, MACD, שפלים ושיאים ומשברי שוק חושבו בקוד. ההגדרות בנספח.", color: K.accent5 },
  ], { cols: 3, y: 1.7, h: 3.6 });
  await kit.callout(s, "היפוך מגמה ידוע רק בדיעבד. בשיעור נלמד מה אפשר לראות, ובעיקר מה אי אפשר.", { y: 5.7, h: 0.9, icon: "FaInfoCircle", color: K.accent1, fontSize: 16 });

  s = kit.slide("מבנה השיעור (4 שעות אקדמיות)", "הפסקה אחרי חלק ב׳ ואחרי חלק ד׳.");
  kit.table(s, ["חלק", "נושא", "משך משוער"], [
    ["א׳", "חזרה, ומה זה בכלל היפוך", "35 דקות"],
    ["ב׳", "דפוסי היפוך קלאסיים, עם דוגמה אמיתית", "55 דקות"],
    ["ג׳", "אינדיקטורים: RSI, MACD וסטיות", "55 דקות"],
    ["ד׳", "משברים אמיתיים: כמה ירדנו וכמה זמן לקח לחזור", "45 דקות"],
    ["ה׳", "כללי עבודה, ביטקוין, ותרגול", "50 דקות"],
  ], { colW: [1.2, 8.8, 2.13], rowH: 0.65, y: 1.65, fontSize: 17 });

  s = kit.slide("חזרה קצרה: 5 שאלות משיעור 7", "5 דקות.");
  kit.badge(s, "discuss");
  kit.bullets(s, ["1. מה ההבדל בין נר ירוק לנר אדום?", "2. איך מגדירים מגמת עלייה?", "3. מהן תמיכה והתנגדות?", "4. מה זה ממוצע נע ומדוע הוא ״מאחר״?", "5. מה מראה הנפח, ומה הוא אינו מראה?"], { y: 1.7, h: 4.8, fontSize: 21 });
  s = kit.slide("תשובות לשאלות החזרה", "");
  kit.badge(s, "solution");
  kit.table(s, ["שאלה", "תשובה"], [["1", "ירוק: סגירה מעל הפתיחה. אדום: סגירה מתחת לפתיחה."], ["2", "שיאים ושפלים עולים."], ["3", "אזורי מחיר שבהם עלייה או ירידה נעצרו בעבר."], ["4", "ממוצע של N סגירות אחרונות; מבוסס על העבר ולכן מגיב באיחור."], ["5", "עניין בתנועה, לא את הכיוון."]], { colW: [1.2, 10.93], rowH: 0.7, y: 1.8, fontSize: 17 });

  kit.newSection("חלק א׳: מהו היפוך");
  kit.sectionSlide("חלק א׳: מהו היפוך מגמה?", "ההבדל בין היפוך לתיקון");

  s = kit.slide("תיקון או היפוך?", "זו השאלה הקשה בכל מסחר. אין תשובה בזמן אמת.");
  await kit.cards(s, [
    { icon: "FaRedo", title: "תיקון (Pullback)", body: "ירידה זמנית בתוך מגמת עלייה, שאחריה המגמה ממשיכה. לרוב לא שוברת את השפל הקודם.", color: K.accent1 },
    { icon: "FaExchangeAlt", title: "היפוך (Reversal)", body: "המגמה משתנה: מעלייה לירידה או להפך. נראה כשבורים שפל קודם ושיא קודם.", color: K.accent3 },
  ], { cols: 2, y: 1.7, h: 3.1, bodySize: 17 });
  await kit.callout(s, "אותה ירידה של 5 אחוזים יכולה להיות תיקון קטן או תחילת היפוך. רק ההמשך מכריע.", { y: 5.2, h: 0.9, icon: "FaInfoCircle", color: K.accent1, fontSize: 16 });

  s = kit.slide("מחזור החיים של מגמה", "ציור סכמטי, נוצר בקוד.");
  kit.tag(s, false);
  const pts = [[1.2, 5.6], [2.6, 5.0], [4.2, 3.6], [5.8, 2.4], [7.2, 2.0], [8.6, 2.9], [10.0, 4.4], [11.6, 5.2]];
  for (let i = 1; i < pts.length; i++) s.addShape(pres.ShapeType.line, { x: Math.min(pts[i - 1][0], pts[i][0]), y: Math.min(pts[i - 1][1], pts[i][1]), w: Math.abs(pts[i][0] - pts[i - 1][0]), h: Math.abs(pts[i][1] - pts[i - 1][1]) || 0.001, flipV: (pts[i][0] - pts[i - 1][0]) * (pts[i][1] - pts[i - 1][1]) < 0, line: { color: "0B7A75", width: 3 } });
  [["צבירה", 1.7, 4.4], ["עלייה", 4.0, 2.9], ["פיזור", 6.2, 1.5], ["ירידה", 9.4, 3.3]].forEach(([t, x, y]) => s.addText(t, { x, y, w: 1.8, h: 0.4, fontSize: 18, bold: true, color: "0B3C49", align: "center", rtlMode: true }));
  s.addText("שלבים לפי הרעיון הקלאסי (תיאוריית דאו): לא חוק, אלא דרך לחשוב", { x: 0.6, y: 6.1, w: 12.1, h: 0.4, fontSize: 15, color: "4A5A62", align: "center", rtlMode: true });

  s = kit.slide("למה קשה לזהות היפוך?", "שלוש בעיות קבועות.");
  await kit.cards(s, [
    { icon: "FaHourglassHalf", title: "זמן", body: "כשהאות ברור, חלק גדול מהתנועה כבר קרה.", color: K.accent5 },
    { icon: "FaRandom", title: "רעש", body: "תנועות יומיות אקראיות נראות כמו התחלת היפוך.", color: K.accent4 },
    { icon: "FaBalanceScale", title: "מחיר הטעות", body: "יציאה מוקדמת מפספסת המשך; יציאה מאוחרת גובה מחיר.", color: K.accent3 },
  ], { cols: 3, y: 1.7, h: 3.6, bodySize: 16 });
  await kit.callout(s, "לכן עובדים עם אישורים וניהול סיכונים, ולא מנסים ״לתפוס את התחתית המדויקת״.", { y: 5.7, h: 0.9, icon: "FaInfoCircle", color: K.accent1, fontSize: 16 });

  kit.newSection("חלק ב׳: דפוסי היפוך");
  kit.sectionSlide("חלק ב׳: דפוסי היפוך קלאסיים", "תחתית כפולה, ראש וכתפיים ועוד");

  s = kit.slide("הדפוסים העיקריים", "להכיר את המושגים; לא לשנן עשרות דפוסים.");
  kit.table(s, ["דפוס", "מה רואים", "מתי נחשב מאושר", "יעד נהוג"], [
    ["תחתית כפולה", "שני שפלים באותו אזור, ושיא ביניהם (קו צוואר)", "סגירה מעל קו הצוואר", "קו צוואר + גובה הדפוס"],
    ["פסגה כפולה", "שני שיאים באותו אזור", "סגירה מתחת לשפל שביניהם", "קו צוואר − גובה הדפוס"],
    ["ראש וכתפיים", "שיא אמצעי גבוה משני שיאים צדדיים", "שבירת קו הצוואר", "קו צוואר − גובה הראש"],
    ["V (חד)", "ירידה חדה ואחריה עלייה חדה", "קשה להגדיר: בדיעבד", "אין יעד אחיד"],
  ], { colW: [2.4, 4.0, 3.2, 2.53], rowH: 0.8, y: 1.7, fontSize: 15 });

  s = kit.slide("איך נראה ראש וכתפיים? (ציור סכמטי)", "ציור נוצר בקוד, אינו נתוני אמת. בנתונים אמיתיים הדפוס פחות נקי.");
  kit.tag(s, false);
  const hs = [[1.0, 5.2], [2.4, 3.4], [3.4, 4.4], [4.8, 2.2], [6.2, 4.4], [7.4, 3.4], [8.6, 5.2]];
  for (let i = 1; i < hs.length; i++) s.addShape(pres.ShapeType.line, { x: Math.min(hs[i - 1][0], hs[i][0]), y: Math.min(hs[i - 1][1], hs[i][1]), w: Math.abs(hs[i][0] - hs[i - 1][0]), h: Math.abs(hs[i][1] - hs[i - 1][1]), flipV: (hs[i][0] - hs[i - 1][0]) * (hs[i][1] - hs[i - 1][1]) < 0, line: { color: "0B7A75", width: 3 } });
  s.addShape(pres.ShapeType.line, { x: 1.0, y: 4.4, w: 8.2, h: 0.001, line: { color: "C8553D", width: 2, dashType: "dash" } });
  [["כתף שמאל", 1.7, 2.9], ["ראש", 4.3, 1.7], ["כתף ימין", 6.9, 2.9], ["קו צוואר", 8.7, 4.5]].forEach(([t, x, y]) => s.addText(t, { x, y, w: 1.6, h: 0.4, fontSize: 16, bold: true, color: "0B3C49", rtlMode: true, align: "center" }));
  kit.bullets(s, ["שלושה שיאים: האמצעי הגבוה ביותר.", "אישור: סגירה מתחת לקו הצוואר.", "ההפוך (תחתית של ראש וכתפיים) נחשב לדפוס שורי."], { x: 9.8, y: 2.0, w: 2.93, h: 4.2, fontSize: 14 });

  cs("דוגמה אמיתית: SPY בשנת 2022, שפל ושפל", `שני שפלי סגירה: ${dm(D[jL])} (${f2(C[jL])}) ו-${dm(D[oL])} (${f2(C[oL])}). קו הצוואר = השיא בין השניים (${f2(neck)}). נבחר בדיעבד כדי להמחיש; אינו תחתית כפולה מושלמת.`,
    { rows: w22, mode: "line", hlines: [{ v: neck, color: "C8553D", label: `קו צוואר ${f2(neck)}` }], markers: [{ i: jL - off22, v: C[jL], text: "שפל 1", color: "2E7D5B", dy: 0.35 }, { i: oL - off22, v: C[oL], text: "שפל 2", color: "2E7D5B", dy: 0.35 }, { i: nkI - off22, v: C[nkI], text: "שיא ביניים", color: "C8553D", dy: -0.3 }], xLabels: 5 },
    [`שפל 1: **${f2(C[jL])}** (${dm(D[jL])}).`, `שפל 2: **${f2(C[oL])}** (${dm(D[oL])}).`, `קו צוואר: **${f2(neck)}**.`, breakI >= 0 ? `סגירה מעל קו הצוואר: ${dm(D[breakI])}.` : "אין סגירה מעל קו הצוואר.", "השפל השני נמוך מעט מהראשון: לא סימטרי."], src("SPY", LAST));

  s = kit.slide("יעד לפי גובה הדפוס: מה קרה בפועל?", `חישוב על נתוני SPY. יעד = קו צוואר + (קו צוואר − השפל הנמוך). ללא עמלות או מסים. דוגמה אחת אינה הוכחה.`);
  kit.tag(s, true, src("SPY", LAST));
  by = kit.table(s, ["פריט", "ערך"], [
    ["קו צוואר", f2(neck)], ["השפל הנמוך", f2(lowest)], ["גובה הדפוס", f2(neck - lowest)], ["יעד מחושב", f2(target)],
    ["תאריך שבירת קו הצוואר", breakI >= 0 ? dm(D[breakI]) : "-"],
    ["הגיע ליעד?", tgtI >= 0 ? "כן, ב-" + dm(D[tgtI]) : "לא עד " + dm(LAST.split(".").reverse().join("-"))],
    ["המחיר הגבוה ב-6 חודשים אחרי השבירה", maxAfter ? f2(maxAfter) : "-"],
  ], { colW: [6.2, 5.93], rowH: 0.45, y: 1.95, fontSize: 16 });
  await kit.callout(s, "ההתנהגות בדוגמה זו עקבה אחרי הכלל, אך בדוגמאות אחרות הדפוסים נכשלים. לכן קובעים מראש נקודת יציאה אם טעינו.", { y: by + 0.3, h: 0.95, icon: "FaExclamationTriangle", color: K.accent3, fontSize: 15 });

  cs("היפוך חד (V): קריסת קורונה ב-SPY", `שיא סגירה ${dm(D[p20])} (${f2(C[p20])}); שפל סגירה ${dm(D[t20])} (${f2(C[t20])}); חזרה לשיא ב-${r20 >= 0 ? dm(D[r20]) : "טרם"}.`,
    { rows: w20, mode: "line", markers: [{ i: p20 - off20, v: C[p20], text: "שיא", color: "C8553D", dy: -0.3 }, { i: t20 - off20, v: C[t20], text: "שפל", color: "2E7D5B", dy: 0.35 }], xLabels: 5 },
    [`שיא: **${f2(C[p20])}** (${dm(D[p20])}).`, `שפל: **${f2(C[t20])}** (${dm(D[t20])}).`, `ירידה: **${neg((C[t20] / C[p20] - 1) * 100)}** ב-${t20 - p20} ימי מסחר.`, r20 >= 0 ? `חזרה לשיא: ${dm(D[r20])}, כלומר ${r20 - t20} ימי מסחר אחרי השפל.` : "טרם חזר לשיא.", "בהיפוך חד אין זמן לאישורים."], src("SPY", LAST));

  s = kit.slide("תרגיל 1: חישוב יעד", "8 דקות. הנתונים אמיתיים (SPY, 2022).");
  kit.badge(s, "exercise", 8);
  kit.tag(s, true, src("SPY", LAST));
  kit.bullets(s, [`בדפוס SPY בשנת 2022: שפל ראשון {{${f2(C[jL])}}}, שפל שני {{${f2(C[oL])}}}, שיא ביניים (קו צוואר) {{${f2(neck)}}}.`, "א. מהו גובה הדפוס (קו צוואר פחות השפל הנמוך)?", "ב. מהו היעד לפי הכלל?", "ג. אם קונים בקו הצוואר ויוצאים אם המחיר יורד למתחת לשפל הנמוך, מהו הסיכון והרווח הפוטנציאלי בדולרים לכל יחידה?", "ד. מהו יחס סיכוי לסיכון?"], { y: 1.75, h: 4.9, fontSize: 19 });
  s = kit.slide("פתרון תרגיל 1", "");
  kit.badge(s, "solution");
  const ht = neck - lowest, risk = neck - lowest, rew = target - neck;
  kit.bullets(s, [`**א׳.** {{${f2(neck)} − ${f2(lowest)} = ${f2(ht)}}}.`, `**ב׳.** {{${f2(neck)} + ${f2(ht)} = ${f2(target)}}}.`, `**ג׳.** סיכון {{${f2(risk)}}} דולר ליחידה (עד השפל); רווח פוטנציאלי {{${f2(rew)}}} דולר.`, `**ד׳.** יחס {{${f2(rew)} ÷ ${f2(risk)} = ${(rew / risk).toFixed(1)}}}. הכלל מחשיב את שני הצדדים סימטריים: לכן היחס 1 בדוגמה זו. מסקנה: דפוס כזה בפני עצמו אינו נותן יתרון בסיכוי/סיכון.`], { y: 1.75, h: 4.9, fontSize: 18 });

  kit.newSection("חלק ג׳: אינדיקטורים");
  kit.sectionSlide("חלק ג׳: אינדיקטורים וסטיות", "RSI ו-MACD");

  s = kit.slide("RSI: מדד עוצמה יחסית", "RSI (Relative Strength Index) של Welles Wilder, 1978. נבנה על ממוצע עליות לעומת ירידות ב-14 ימים.");
  kit.bullets(s, ["**RSI** נע בין 0 ל-100.", "מעל 70: ״קנוי יתר על המידה״; מתחת ל-30: ״מכור יתר על המידה״. כללי אצבע, לא אותות.", "בשוק במגמה חזקה RSI יכול להישאר מעל 70 זמן רב.", "שימוש מעניין יותר: **סטיות** בין RSI למחיר."], { x: 5.4, y: 1.7, w: 7.33, h: 4.6, fontSize: 19 });
  await kit.cards(s, [{ icon: "FaCalculator", title: "הנוסחה (בקצרה)", body: "RS = ממוצע עליות ÷ ממוצע ירידות; RSI = {{100 − 100 ÷ (1 + RS)}}", color: K.accent1 }], { cols: 1, x: 0.6, y: 1.7, w: 4.5, h: 4.4, bodySize: 16 });

  // גרף מחיר + RSI 2022
  s = kit.slide("סטייה שורית? SPY ו-RSI בשנת 2022", `נתוני אמת. RSI(14) בשיטת Wilder. סטייה שורית: מחיר עושה שפל נמוך יותר ו-RSI עושה שפל גבוה יותר. כאן: מחיר ${divText.pd}, RSI ${divText.rd} (${divText.ra.toFixed(0)} ← ${divText.rb.toFixed(0)}).`);
  priceChart(pres, s, { x: 0.5, y: 1.85, w: 8.8, h: 2.9, rows: w22, mode: "line", markers: [{ i: jL - off22, v: C[jL], color: "2E7D5B" }, { i: oL - off22, v: C[oL], color: "2E7D5B" }], xLabels: 5 });
  priceChart(pres, s, { x: 0.5, y: 4.8, w: 8.8, h: 1.85, rows: fake(w22, w22.map((_, i) => RSI[off22 + i])), mode: "line", lineColor: "8A4F7D", hlines: [{ v: 30, color: "2E7D5B", dash: "dash" }, { v: 70, color: "C8553D", dash: "dash" }], markers: [{ i: jL - off22, v: RSI[jL], color: "2E7D5B" }, { i: oL - off22, v: RSI[oL], color: "2E7D5B" }], xLabels: 5 });
  kit.tag(s, true, src("SPY", LAST));
  kit.bullets(s, [`שפל 1 (${dm(D[jL])}): מחיר {{${f2(C[jL])}}}, RSI {{${RSI[jL].toFixed(0)}}}.`, `שפל 2 (${dm(D[oL])}): מחיר {{${f2(C[oL])}}}, RSI {{${RSI[oL].toFixed(0)}}}.`, divText.diverge ? "זו סטייה שורית קלאסית." : "בדוגמה זו אין סטייה קלאסית.", "סטייה היא רמז, לא ערובה."], { x: 9.5, y: 2.0, w: 3.23, h: 4.5, fontSize: 14 });

  s = kit.slide("MACD: מומנטום ממוצעים נעים", "MACD (Moving Average Convergence Divergence), Gerald Appel, שנות ה-70.");
  kit.bullets(s, ["**קו MACD** = EMA(12) פחות EMA(26).", "**קו אות** = EMA(9) של קו ה-MACD.", "חציית קו ה-MACD את קו האות מעלה: מומנטום עולה; מטה: מומנטום יורד.", "כמו כל מוצר של ממוצעים: מאחר."], { x: 5.4, y: 1.7, w: 7.33, h: 4.6, fontSize: 19 });
  await kit.cards(s, [{ icon: "FaWaveSquare", title: "פירוש מעשי", body: "MACD מעל אפס: EMA קצר מעל ארוך (מגמה עולה). מתחת לאפס: ההפך.", color: K.accent1 }], { cols: 1, x: 0.6, y: 1.7, w: 4.5, h: 4.4, bodySize: 16 });

  const mI = N - 8;
  s = kit.slide("MACD ב-SPY: שמונת הימים האחרונים", `נתוני אמת, חישוב עצמי. EMA 12/26/9 על סגירות.`);
  kit.tag(s, true, src("SPY", LAST));
  by = kit.table(s, ["תאריך", "סגירה", "MACD", "קו אות", "הפרש"], Array.from({ length: 8 }, (_, k) => { const i = mI + k; return [dm(D[i]), f2(C[i]), "{{" + f2(MC.m[i]) + "}}", "{{" + f2(MC.sg[i]) + "}}", "{{" + f2(MC.m[i] - MC.sg[i]) + "}}"]; }), { colW: [2.6, 2.4, 2.4, 2.4, 2.33], rowH: 0.42, y: 1.95, fontSize: 16 });
  await kit.callout(s, `ב-${dm(D[N - 1])}: MACD ${MC.m[N - 1] > MC.sg[N - 1] ? "מעל" : "מתחת ל"}קו האות, ו-MACD ${MC.m[N - 1] > 0 ? "מעל" : "מתחת ל"}אפס. זה תיאור מצב, לא תחזית.`, { y: by + 0.25, h: 0.9, icon: "FaInfoCircle", color: K.accent1, fontSize: 15 });

  s = kit.slide("תרגיל 2: קריאת MACD ו-RSI", "8 דקות. לפי הנתונים בשקפים הקודמים.");
  kit.badge(s, "exercise", 8);
  kit.bullets(s, ["לפי טבלת ה-MACD של SPY:", "א. באיזה יום ההפרש בין MACD לקו האות הכי גדול? האם הוא גדל או קטן לאורך התקופה?", "ב. האם MACD מעל או מתחת לאפס? מה זה אומר?", "ג. ב-RSI של 2022: מדוע סטייה שורית אינה בהכרח סימן לקנות?"], { y: 1.75, h: 4.9, fontSize: 19 });
  s = kit.slide("פתרון תרגיל 2", "");
  kit.badge(s, "solution");
  const dfs = Array.from({ length: 8 }, (_, k) => MC.m[mI + k] - MC.sg[mI + k]); const mx = dfs.reduce((a, b, i) => (Math.abs(b) > Math.abs(dfs[a]) ? i : a), 0);
  kit.bullets(s, [`**א׳.** ההפרש הגדול בערכו המוחלט: ${dm(D[mI + mx])} ({{${f2(dfs[mx])}}}). בסוף התקופה ההפרש {{${f2(dfs[7])}}}.`, `**ב׳.** MACD ${MC.m[N - 1] > 0 ? "מעל" : "מתחת"} לאפס, כלומר EMA(12) ${MC.m[N - 1] > 0 ? "מעל" : "מתחת"} ל-EMA(26): מומנטום ${MC.m[N - 1] > 0 ? "חיובי" : "שלילי"} בטווח זה.`, "**ג׳.** סטייה מצביעה על היחלשות מומנטום, אך המחיר יכול להמשיך לרדת. לכן מחכים לאישור מהמחיר (למשל פריצה של קו צוואר)."], { y: 1.75, h: 4.9, fontSize: 18 });

  kit.newSection("חלק ד׳: משברים");
  kit.sectionSlide("חלק ד׳: משברים אמיתיים", "כמה ירדנו, וכמה זמן לקח לחזור");

  const topE = epsSorted.slice(0, 8).sort((a, b) => a.peak.localeCompare(b.peak));
  s = kit.slide("ירידות של 10 אחוזים ויותר ב-SPY מאז 1993", `נתוני אמת, חישוב עצמי על מחיר מתואם לדיבידנדים (SPY, ${dm(D[0])} עד ${LAST}). ירידה מקסימלית מהשיא האחרון עד שחזר.`);
  kit.tag(s, true, src("SPY (מתואם)", LAST));
  by = kit.table(s, ["שיא", "שפל", "חזרה לשיא", "ירידה", "ימים לשפל", "ימים מהשפל לחזרה"], topE.map(e => [dm(e.peak), dm(e.trough), e.rec ? dm(e.rec) : "טרם", neg(e.depth * 100), String(e.trI - e.pkI), e.recI != null ? String(e.recI - e.trI) : "-"]), { colW: [2.0, 2.0, 2.2, 1.6, 2.1, 2.23], rowH: 0.4, y: 1.95, fontSize: 14 });
  await kit.callout(s, `מתוך ${eps.length} ירידות של 10 אחוזים ויותר ב-${yrs.toFixed(0)} שנה, ${n20} הגיעו ל-20 אחוזים ומעלה. הטבלה מציגה את 8 העמוקות.`, { y: Math.min(by + 0.25, 6.0), h: 0.85, icon: "FaInfoCircle", color: K.accent1, fontSize: 15 });

  const e0 = epsSorted[0];
  s = kit.slide("תיקון או היפוך? אילו ירידות המשיכו?", `חישוב עצמי על נתוני SPY: שיעור הירידות מ-10 אחוזים שהמשיכו ל-20 אחוזים.`);
  kit.tag(s, true, src("SPY (מתואם)", LAST));
  await kit.cards(s, [
    { icon: "FaChartLine", title: "ירדו 10 אחוזים", body: `${eps.length} אירועים ב-${yrs.toFixed(0)} שנה.`, color: K.accent5 },
    { icon: "FaArrowDown", title: "המשיכו ל-20 אחוזים ויותר", body: `${n20} מתוך ${eps.length} (${((n20 / eps.length) * 100).toFixed(0)} אחוזים).`, color: K.accent3 },
    { icon: "FaTrophy", title: "הירידה העמוקה ביותר", body: `{{${(e0.depth * 100).toFixed(1)}%}} בין ${dm(e0.peak)} ל-${dm(e0.trough)}.`, color: K.accent4 },
  ], { cols: 3, y: 1.9, h: 3.3, bodySize: 17 });
  await kit.callout(s, "ברוב המקרים ירידה של 10 אחוזים נעצרה לפני 20 אחוזים, אך אי אפשר לדעת מראש באיזה מקרה אנחנו. זה מה שקשה בזיהוי היפוך.", { y: 5.5, h: 1.0, icon: "FaExclamationTriangle", color: K.accent2, fontSize: 15 });

  const dd22 = eps.filter(e => e.peak >= "2021-12-01" && e.peak <= "2022-02-01")[0];
  s = kit.slide("דוגמה: מ-2022 עד 2023", `נתוני אמת. השיא האחרון לפני הירידה: ${dd22 ? dm(dd22.peak) : "-"}.`);
  kit.tag(s, true, src("SPY (מתואם)", LAST));
  if (dd22) kit.table(s, ["נתון", "ערך"], [["שיא", dm(dd22.peak)], ["שפל", dm(dd22.trough)], ["ירידה", neg(dd22.depth * 100)], ["ימי מסחר מהשיא לשפל", String(dd22.trI - dd22.pkI)], ["חזרה לשיא", dd22.rec ? dm(dd22.rec) : "טרם"], ["ימי מסחר מהשפל לחזרה", dd22.recI != null ? String(dd22.recI - dd22.trI) : "-"]], { colW: [6.2, 5.93], rowH: 0.5, y: 1.95, fontSize: 16 });
  await kit.callout(s, "גם אחרי שהשפל נקבע, החזרה המלאה לשיא לקחה זמן רב. מי שקנה ״בהיפוך״ ראה תקופה ארוכה של תנודות.", { y: 6.0, h: 0.8, icon: "FaInfoCircle", color: K.accent1, fontSize: 15 });

  s = kit.slide("ביטקוין: ירידות של 50 אחוזים ויותר", `נתוני אמת, 10 שנים (עד 16.12.2026). חישוב עצמי על סגירות יומיות.`);
  kit.tag(s, true, src("BTC-USD", "16.12.2026"));
  kit.table(s, ["שיא", "שפל", "ירידה", "חזרה לשיא"], bEp.slice(0, 5).sort((a, b) => a.peak.localeCompare(b.peak)).map(e => [dm(e.peak), dm(e.trough), neg(e.depth * 100), e.rec ? dm(e.rec) : "טרם"]), { colW: [3.0, 3.0, 3.0, 3.13], rowH: 0.6, y: 1.95, fontSize: 17 });
  await kit.callout(s, "בנכס תנודתי כמו ביטקוין, ירידות של חצי הן שגרה בהיסטוריה, וגם ״היפוכים״ שנראו אמיתיים נכשלו. שיעור 9 עוסק בניהול סיכון בהתאם.", { y: 5.2, h: 1.0, icon: "FaExclamationTriangle", color: K.accent3, fontSize: 15 });

  kit.newSection("חלק ה׳: כללים ותרגול");
  kit.sectionSlide("חלק ה׳: כללי עבודה ותרגול", "איך מתמודדים עם אי ודאות");

  s = kit.slide("רשימת אישורים להיפוך", "ככל שיותר אישורים, יותר ביטחון, אך תמיד אין ודאות.");
  kit.table(s, ["אישור", "מה בודקים"], [["מבנה", "שבירת שפל קודם (בירידה) או שיא קודם (בעלייה)"], ["קו מגמה / צוואר", "סגירה מעבר לקו, לא רק נגיעה"], ["נפח", "נפח גבוה בפריצה"], ["ממוצעים", "המחיר חצה SMA50 או SMA200"], ["אינדיקטור", "סטייה ב-RSI או חציית MACD"], ["הקשר", "מה קרה בשוק או בחדשות (בלי לסמוך על זה לבד)"]], { colW: [3.2, 8.93], rowH: 0.65, y: 1.7, fontSize: 17 });

  s = kit.slide("עקרונות לפעולה בתנאי אי ודאות", "שיעור 9 יפרט איך.");
  await kit.cards(s, [
    { icon: "FaStopCircle", title: "תנאי יציאה מראש", body: "לפני כניסה: מה יוכיח שטעיתי?", color: K.accent3 },
    { icon: "FaBalanceScale", title: "גודל פוזיציה", body: "הפסד בודד לא יפגע בכל התיק.", color: K.accent1 },
    { icon: "FaLayerGroup", title: "הדרגתיות", body: "כניסה ויציאה בחלקים במקום בבת אחת.", color: K.accent5 },
    { icon: "FaBook", title: "יומן", body: "לתעד ולשפר: שיעור 10.", color: K.accent4 },
  ], { cols: 4, y: 1.7, h: 3.8, bodySize: 15, titleSize: 16 });

  s = kit.slide("תרגיל 3: מקרה לדיון", "10 דקות. בקבוצות.");
  kit.badge(s, "discuss");
  kit.bullets(s, [`SPY ירד **${neg(epsSorted[0].depth * 100)}** מהשיא של ${dm(epsSorted[0].peak)}. נניח שאתם ב-${dm(D[Math.min(N - 1, epsSorted[0].pkI + 120)])}, ארבעה חודשים אחרי השיא, והמחיר ירד 12 אחוזים.`, "א. מה אתם רואים בגרף שיעזור להחליט אם זה תיקון או היפוך?", "ב. איזה אישור הייתם דורשים לפני פעולה?", "ג. מה ההבדל בהחלטה של משקיע לטווח ארוך לעומת סוחר?", "ד. איזה רגש מתעורר, ואיך מתמודדים איתו?"], { y: 1.75, h: 4.9, fontSize: 19 });

  s = kit.slide("טעויות נפוצות בזיהוי היפוך", "לדון: איזו הכי מפתה.");
  await kit.cards(s, [
    { icon: "FaTimesCircle", title: "לתפוס סכין נופלת", body: "לקנות בשיא הפחד בלי אישור." },
    { icon: "FaTimesCircle", title: "לסמוך על אינדיקטור אחד", body: "RSI לבדו אינו מספיק." },
    { icon: "FaTimesCircle", title: "לראות דפוס בכל מקום", body: "העין מחפשת צורות גם ברעש." },
    { icon: "FaTimesCircle", title: "לא לקבוע יציאה", body: "ללא תנאי יציאה, הפסד גדל." },
    { icon: "FaTimesCircle", title: "להתעלם מהמגמה הראשית", body: "מסחר נגד מגמה גדולה." },
    { icon: "FaTimesCircle", title: "ללמוד רק מהצלחות", body: "מסתכלים רק על דוגמאות שעבדו." },
  ], { cols: 3, y: 1.7, h: 4.9, bodySize: 14, titleSize: 16 });

  s = kit.slide("מילון מונחים של שיעור 8", "");
  kit.table(s, ["מונח", "הסבר קצר"], [["תיקון", "ירידה זמנית בתוך מגמת עלייה"], ["היפוך", "שינוי כיוון המגמה"], ["קו צוואר", "קו התמיכה/ההתנגדות שהדפוס נשבר דרכו"], ["תחתית/פסגה כפולה", "שני שפלים/שיאים באותו אזור"], ["ראש וכתפיים", "שלושה שיאים, האמצעי הגבוה"], ["RSI", "מדד עוצמה יחסית (0 עד 100)"], ["MACD", "הפרש EMA 12 ו-26, עם קו אות EMA 9"], ["סטייה", "מחיר ואינדיקטור לא מתיישרים"], ["ירידה מקסימלית", "ההפסד הגדול ביותר משיא לשפל"]], { colW: [3.2, 8.93], rowH: 0.5, y: 1.55, fontSize: 15 });

  s = kit.slide("8 מסקנות מהשיעור", "");
  await kit.cards(s, [
    { icon: "FaExchangeAlt", title: "היפוך ידוע בדיעבד", body: "בזמן אמת יש רק הסתברויות." }, { icon: "FaRedo", title: "תיקון לעומת היפוך", body: "ההבדל נקבע בהמשך." }, { icon: "FaLayerGroup", title: "דפוסים", body: "עוזרים לארגן, לא מבטיחים." }, { icon: "FaCheckCircle", title: "אישורים", body: "מקטינים אותות שווא." },
    { icon: "FaWaveSquare", title: "RSI ו-MACD", body: "מומנטום, לא תחזית." }, { icon: "FaHistory", title: "משברים אמיתיים", body: "רובם נעצרו לפני 20 אחוזים, חלקם לא." }, { icon: "FaStopCircle", title: "יציאה מראש", body: "בלי תנאי יציאה אין שיטה." }, { icon: "FaBalanceScale", title: "ענווה", body: "אף אחד לא תופס תחתית." },
  ], { cols: 4, y: 1.7, h: 4.9, bodySize: 14, titleSize: 15 });

  s = kit.slide("שיעורי בית (ללא פתרונות)", "להגיש לפני שיעור 9.");
  kit.badge(s, "homework");
  kit.bullets(s, ["**1.** בחרו נכס (מניה, מדד או מטבע) וחפשו בגרף השבועי שלו בעשר השנים האחרונות שיא ושפל משמעותיים. רשמו תאריכים ומחירים.", "**2.** האם היה דפוס היפוך לפני כל אחד מהם? ציירו קו צוואר ורשמו מתי נשבר.", "**3.** הוסיפו RSI(14) ו-MACD. האם היתה סטייה? מה קרה אחר כך?", "**4.** חשבו יעד לפי גובה הדפוס. האם המחיר הגיע אליו?", "**5.** מצאו ירידה של 10 אחוזים ויותר בנכס שבחרתם שלא נהפכה למשבר גדול. מה הבדיל אותה?", "**6.** כתבו 5 שורות: מה היה קל לראות בדיעבד, ומה לא?"], { y: 1.45, h: 5.5, fontSize: 16, x: 0.6, w: 12.13, maxSize: 17 });

  s = kit.slide("קישורים", "");
  kit.table(s, ["נושא", "אתר", "מה תמצאו"], [["גרפים", "tradingview.com", "RSI, MACD וציור קווים"], ["נתונים", "finance.yahoo.com", "מחירים היסטוריים"], ["הסברים", "investopedia.com", "דפוסי היפוך ואינדיקטורים"], ["הבורסה", "tase.co.il", "ישראל"]], { colW: [3.0, 4.6, 4.53], rowH: 0.7, y: 1.7, fontSize: 17 });

  s = kit.slide("מה בשיעור הבא? עיתוי כניסה ויציאה", "שיעור 9.");
  await kit.cards(s, [{ icon: "FaSignInAlt", title: "כניסה", body: "פריצה, תיקון, תמיכה." }, { icon: "FaChartBar", title: "בולינגר ו-RSI", body: "בדיקה אמיתית." }, { icon: "FaBalanceScale", title: "סיכוי/סיכון", body: "סטופ וגודל פוזיציה." }, { icon: "FaGlobe", title: "מניות, מט״ח וקריפטו", body: "הבדלים בין שווקים." }], { cols: 4, y: 1.7, h: 3.8, bodySize: 15, titleSize: 16 });

  s = kit.slide("נספח: מקורות והגדרות", "למרצה.");
  by = kit.table(s, ["נתון", "סוג", "מקור / שיטה"], [["מחירי SPY, BTC", "נתוני אמת", `Yahoo Finance, נמשך ${FETCH}`], ["ירידות 10 אחוזים ומעלה", "חישוב עצמי", "SPY מתואם (adjclose): שיא עד שפל עד חזרה לשיא"], ["RSI, MACD", "חישוב עצמי", "Wilder 14; EMA 12/26/9"], ["תחתית כפולה 2022", "חישוב עצמי", "שפלי סגירה בטווחים שנקבעו מראש: מאי עד יולי, ספטמבר עד דצמבר 2022"], ["ציורי ראש וכתפיים, מחזור מגמה", "נוצר בקוד", "סכמטי"]], { colW: [3.6, 1.8, 6.73], rowH: 0.7, y: 1.5, fontSize: 14 });
  await kit.callout(s, "לא אומת: Yahoo אינו מקור רשמי. טווחי החיפוש בדוגמת 2022 נבחרו בדיעבד, ולכן אין להסיק על שכיחות דפוסים או הצלחתם.", { y: Math.min(by + 0.2, 6.0), h: 0.9, icon: "FaExclamationTriangle", color: K.accent3, fontSize: 14 });

  await kit.save(path.join(__dirname, "../output/lesson08_trend_reversals.pptx"));
  console.log("slides:", pres.slides.length, { jL: D[jL], oL: D[oL], neck, target, breakI: D[breakI], tgtI: tgtI >= 0 && D[tgtI], diverge: divText, eps: eps.length, n20, p20: D[p20], t20: D[t20], r20: r20 >= 0 && D[r20], btc: bEp.length });
})().catch(e => { console.error(e); process.exit(1); });
