// שיעור 5 – מושגי יסוד למשקיע (רק נתונים אמיתיים ומתוארכים)
const fs = require("fs");
const path = require("path");
const { Kit, H } = require("../lib/kit");

// ---------- נתונים ----------
const D = path.join(__dirname, "../data");
const FETCH = "15.12.2026";
const Y = JSON.parse(fs.readFileSync(path.join(D, "lesson5_yahoo_monthly.json"), "utf8"));
const fmt = n => Math.round(n).toLocaleString("en-US");
const sg = (n, d = 1) => (n >= 0 ? "{{+" : "{{−") + Math.abs(n).toFixed(d) + "%}}";
const neg = (n, d = 0) => "{{−" + Math.abs(n).toFixed(d) + "%}}";
const ym = d => d.slice(0, 7);
const dstr = d => d.slice(0, 7).split("-").reverse().join("/");
const mapOf = (k, i = 1) => new Map(Y[k].map(x => [ym(x[0]), x[i]]));
const AD = Object.fromEntries(Object.keys(Y).map(k => [k, mapOf(k, 1)]));
const CL = Object.fromEntries(Object.keys(Y).map(k => [k, mapOf(k, 2)]));
const assets = ["SPY", "VT", "AGG", "VNQ", "GLD"];
const names = { SPY: "מניות ארה״ב (SPY)", VT: "מניות העולם (VT)", AGG: "אג״ח ארה״ב (AGG)", VNQ: "ריט אמריקאי (VNQ)", GLD: "זהב (GLD)", SHY: "אג״ח קצר (SHY)" };
const months = [...AD.SPY.keys()].filter(m => assets.every(k => AD[k].has(m))).sort();
const M0 = months[0], M1 = months[months.length - 1];
const series = k => months.map(m => AD[k].get(m));
const rets = arr => arr.slice(1).map((v, i) => v / arr[i] - 1);
const nY = (months.length - 1) / 12;
const stat = arr => {
  const r = rets(arr), mean = r.reduce((a, b) => a + b, 0) / r.length;
  const sd = Math.sqrt(r.reduce((a, b) => a + (b - mean) ** 2, 0) / (r.length - 1)) * Math.sqrt(12);
  let pk = arr[0], dd = 0, ddEnd = 0; arr.forEach((v, i) => { pk = Math.max(pk, v); if (v / pk - 1 < dd) { dd = v / pk - 1; ddEnd = i; } });
  return { cagr: (Math.pow(arr[arr.length - 1] / arr[0], 1 / nY) - 1) * 100, vol: sd * 100, dd: dd * 100, tot: (arr[arr.length - 1] / arr[0] - 1) * 100 };
};
const ST = Object.fromEntries(assets.map(k => [k, stat(series(k))]));
const corr = (a, b) => { const x = rets(a), y = rets(b), mx = x.reduce((p, q) => p + q) / x.length, my = y.reduce((p, q) => p + q) / y.length; let sxy = 0, sx = 0, sy = 0; x.forEach((v, i) => { sxy += (v - mx) * (y[i] - my); sx += (v - mx) ** 2; sy += (y[i] - my) ** 2; }); return sxy / Math.sqrt(sx * sy); };
// תיקים עם איזון חודשי
const port = (w) => { const R = {}; assets.forEach(k => R[k] = rets(series(k))); const n = R.SPY.length; let v = 10000; const out = [v]; for (let i = 0; i < n; i++) { let r = 0; for (const k in w) r += w[k] * R[k][i]; v *= 1 + r; out.push(v); } return out; };
const P100 = port({ SPY: 1 }), P6040 = port({ SPY: 0.6, AGG: 0.4 }), PAGG = port({ AGG: 1 }), PDIV = port({ SPY: 0.3, VT: 0.2, AGG: 0.3, GLD: 0.1, VNQ: 0.1 });
const SP = { p100: stat(P100), p6040: stat(P6040), pagg: stat(PAGG), pdiv: stat(PDIV) };
// שנים קלנדריות
const yr = (k, y) => { const a = AD[k].get(`${y - 1}-12`), b = AD[k].get(`${y}-12`); return a && b ? (b / a - 1) * 100 : null; };
const lastY = +M1.slice(0, 4);
const years = []; for (let y = 2018; y <= lastY; y++) years.push(y);
// חודשים טובים/גרועים
const spR = rets(series("SPY")), mLab = months.slice(1);
const spSorted = spR.map((r, i) => [r, mLab[i]]).sort((a, b) => a[0] - b[0]);
const missBest = n => { const idx = spR.map((r, i) => [r, i]).sort((a, b) => b[0] - a[0]).slice(0, n).map(x => x[1]); let v = 1; spR.forEach((r, i) => { if (!idx.includes(i)) v *= 1 + r; }); return (v - 1) * 100; };
const fullTot = (series("SPY")[series("SPY").length - 1] / series("SPY")[0] - 1) * 100;
// DCA
const spA = series("SPY"); let dcaUnits = 0, dcaPaid = 0; spA.slice(0, -1).forEach(p => { dcaUnits += 1000 / p; dcaPaid += 1000; });
const dcaVal = dcaUnits * spA[spA.length - 1], lumpVal = (dcaPaid / spA[0]) * spA[spA.length - 1];
// שילר: תשואה ריאלית לפי עשור
const sp = fs.readFileSync(path.join(D, "s-and-p-500_main_data_data.csv"), "utf8").trim().split("\n").map(l => l.split(","));
const hdr = sp[0], srows = sp.slice(1).filter(r => r[hdr.indexOf("Real Dividend")]);
const ix = n => hdr.indexOf(n);
const decade = (y0, y1) => { const rr = srows.filter(r => +r[0].slice(0, 4) >= y0 && +r[0].slice(0, 4) <= y1); let v = 1; for (let i = 1; i < rr.length; i++) v *= (+rr[i][ix("Real Price")] + +rr[i - 1][ix("Real Dividend")] / 12) / +rr[i - 1][ix("Real Price")]; const yrs = (rr.length - 1) / 12; return { cagr: (Math.pow(v, 1 / yrs) - 1) * 100, from: rr[0][0].slice(0, 7), to: rr[rr.length - 1][0].slice(0, 7) }; };
const decs = [[1930, 1939], [1940, 1949], [1950, 1959], [1960, 1969], [1970, 1979], [1980, 1989], [1990, 1999], [2000, 2009], [2010, 2019]].map(d => ({ lbl: d[0] + "s", ...decade(d[0], d[1]) }));
const allRows = sp.slice(1); const cpiRows = allRows.filter(r => r[ix("Consumer Price Index")]);
const cpiL = cpiRows[cpiRows.length - 1], cpiP = cpiRows[cpiRows.length - 13];
const usInf = (+cpiL[ix("Consumer Price Index")] / +cpiP[ix("Consumer Price Index")] - 1) * 100;
// שקל: S&P 500 מול ת״א 35 בשקלים (מחיר בלבד)
const m2 = months.filter(m => CL.TA35.has(m) && CL.ILS.has(m));
const taIdx = m2.map(m => 100 * CL.TA35.get(m) / CL.TA35.get(m2[0]));
const spIls = m2.map(m => 100 * (CL.SPY.get(m) * CL.ILS.get(m)) / (CL.SPY.get(m2[0]) * CL.ILS.get(m2[0])));
const spUsd = m2.map(m => 100 * CL.SPY.get(m) / CL.SPY.get(m2[0]));
const lbl = m => (m.slice(5) === "01" ? m.slice(0, 4) : " ");
const fv = (p, r, n) => p * Math.pow(1 + r / 100, n);

(async () => {
  let by;
  const kit = new Kit(5, "מושגי יסוד למשקיע");
  const { pres, C } = kit;
  const ySrc = `מקור: Yahoo Finance, מחירים חודשיים מתואמי דיבידנד · נמשך ב-${FETCH}`;
  const period = `מ-${dstr(M0)} עד ${dstr(M1)}`;

  // ================= פתיחה =================
  kit.newSection("פתיחה");
  kit.titleSlide("מושגי יסוד למשקיע", "שיעור 5 מתוך 11 · סיכון ותשואה, פיזור, עלויות, מסים ופסיכולוגיה", "התוכן לימודי בלבד ואינו מהווה ייעוץ השקעות, ייעוץ מס או פסיקה הלכתית");

  let s = kit.slide("הערת אחריות", "קריאה קצרה. בשיעור זה נעסוק בנושאי מס והלכה: מפנים למקורות מוסמכים ולא פוסקים.");
  await kit.cards(s, [
    { icon: "FaExclamationTriangle", title: "אין כאן ייעוץ השקעות", body: "דוגמאות לקרנות, מדדים ותיקים הן להמחשה בלבד ואינן המלצה.", color: C.accent3 },
    { icon: "FaReceipt", title: "אין כאן ייעוץ מס", body: "כללי מס משתנים ותלויים בנסיבות אישיות. לפני פעולה מתייעצים עם רו״ח או יועץ מס.", color: C.accent5 },
    { icon: "FaBookOpen", title: "אין כאן פסיקה הלכתית", body: "שאלות הלכה בהשקעות מופנות לרב מוסמך בתחום ההלכה הכלכלית.", color: C.accent2 },
  ], { cols: 3, y: 1.7, h: 3.6 });
  await kit.callout(s, "ביצועי עבר אינם מבטיחים עתיד. הגרפים והטבלאות מציגים היסטוריה כדי ללמוד.", { y: 5.7, h: 0.9, icon: "FaInfoCircle", color: C.accent1 });

  s = kit.slide("מדיניות הנתונים בשיעור זה", "הדגשה: בשיעור הזה כל מספר מבוסס על מקור אמיתי ומתוארך. מה שלא הצלחנו לאמת, לא מופיע.");
  await kit.cards(s, [
    { icon: "FaDatabase", title: "נתוני אמת בלבד", body: "כל גרף וטבלה מבוססים על נתוני שוק אמיתיים או על פרסום רשמי, עם מקור ותאריך משיכה.", color: C.accent1 },
    { icon: "FaCalculator", title: "חישובים שלנו", body: "תשואות, תנודתיות ותיקים חושבו מהנתונים האמיתיים. שיטת החישוב מצוינת בנספח.", color: C.accent5 },
    { icon: "FaSearch", title: "מה שלא אומת", body: "שיעורי מס ישראליים לא נמשכו ממקור רשמי, ולכן אינם מופיעים. התלמידים בודקים אותם באתר רשות המסים.", color: C.accent3 },
  ], { cols: 3, y: 1.7, h: 3.8 });
  await kit.callout(s, `תאריך המשיכה: ${FETCH}. כל נתון משקף את המצב ליום זה, ועלול להשתנות.`, { y: 5.8, h: 0.85, icon: "FaInfoCircle", color: C.accent1 });

  s = kit.slide("מבנה השיעור (4 שעות אקדמיות)", "הפסקה אחרי חלק ב׳ ואחרי חלק ד׳.");
  by = kit.table(s, ["חלק", "נושא", "משך משוער"], [
    ["א׳", "חזרה, סיכון ותשואה", "45 דקות"],
    ["ב׳", "פיזור והקצאת נכסים", "50 דקות"],
    ["ג׳", "זמן והתנהגות: ריבית דריבית, השקעה הדרגתית ופסיכולוגיה", "40 דקות"],
    ["ד׳", "עלויות, ריבית ואינפלציה", "35 דקות"],
    ["ה׳", "מסים והשקעה לפי ההלכה", "40 דקות"],
    ["ו׳", "בניית תוכנית השקעה וסיכום", "30 דקות"],
  ], { colW: [1.2, 8.8, 2.13], rowH: 0.6, y: 1.65, fontSize: 17 });

  s = kit.slide("חזרה קצרה: 5 שאלות משיעור 4", "5 דקות. התשובות בשקף הבא.");
  kit.badge(s, "discuss");
  kit.bullets(s, [
    "1. מה קורה לשווי של נכס אמריקאי בשקלים כשהדולר נחלש?",
    "2. מדוע סחורה כמו זהב אינה מניבה תזרים שוטף?",
    "3. מה ההבדל בין אופציית Call לחוזה עתידי?",
    "4. ירידה של 50% בנכס. מה העלייה הנדרשת כדי להחזיר את ההפסד?",
    "5. מהו מינוף, ומדוע הוא ״חרב פיפיות״?",
  ], { y: 1.7, h: 4.8, fontSize: 21 });

  s = kit.slide("תשובות לשאלות החזרה", "לוודא שכולם זוכרים לפני שמתקדמים.");
  kit.badge(s, "solution");
  by = kit.table(s, ["שאלה", "תשובה"], [
    ["1", "הוא שווה פחות שקלים, גם אם בדולרים לא השתנה דבר."],
    ["2", "הוא אינו מחלק ריבית או דיבידנד. הרווח נובע רק משינוי מחיר."],
    ["3", "Call: זכות ולא חובה. חוזה עתידי: התחייבות לבצע את העסקה."],
    ["4", "עלייה של 100%."],
    ["5", "חשיפה גדולה מההון. מגדיל רווחים אך גם הפסדים, ועלול להפסיד יותר מהסכום שהופקד."],
  ], { colW: [1.2, 10.93], rowH: 0.7, y: 1.8, fontSize: 18 });

  // ================= חלק א׳: סיכון ותשואה =================
  kit.newSection("חלק א׳: סיכון ותשואה");
  kit.sectionSlide("חלק א׳: סיכון ותשואה", "הקשר הבסיסי ביותר בהשקעות");

  s = kit.slide("מהו סיכון?", "סיכון הוא אי־ודאות, לא רק ״סכנה״. שלוש דרכים למדוד אותו.");
  await kit.cards(s, [
    { icon: "FaChartLine", title: "תנודתיות", body: "כמה המחיר ״קופץ״ סביב הממוצע. נמדדת בסטיית תקן שנתית.", color: C.accent1 },
    { icon: "FaArrowDown", title: "ירידה מקסימלית", body: "הירידה הגדולה ביותר מהשיא עד השפל (Maximum Drawdown). מראה את הכאב הצפוי.", color: C.accent3 },
    { icon: "FaTimesCircle", title: "סיכון הפסד קבוע", body: "הסיכוי שלא נחזור לאחר הירידה, למשל פשיטת רגל של חברה, או מכירה בשפל.", color: C.accent6 },
  ], { cols: 3, y: 1.7, h: 3.8, bodySize: 15 });
  await kit.callout(s, "תנודתיות אינה זהה להפסד: היא הדרך הנפוצה למדוד אי־ודאות. את ההפסד האמיתי מחוללת בדרך כלל מכירה בזמן ירידה.", { y: 5.8, h: 0.9, icon: "FaInfoCircle", color: C.accent1, fontSize: 15 });

  s = kit.slide("סיכון ותשואה: חמישה נכסים, כ-10 שנים", `נתוני אמת. ${period}. תשואה שנתית ממוצעת (CAGR) כולל דיבידנדים. תנודתיות = סטיית תקן של תשואות חודשיות × √12. הנתונים עד ${dstr(M1)} (חודש חלקי).`);
  kit.tag(s, true, `${ySrc} · חישוב עצמי · ${period}`);
  by = kit.table(s, ["נכס", "תשואה שנתית ממוצעת", "תנודתיות שנתית", "ירידה מקסימלית"], assets.map(k => [names[k], sg(ST[k].cagr), ST[k].vol.toFixed(1) + "%", neg(ST[k].dd)]), { colW: [4.2, 2.9, 2.6, 2.43], rowH: 0.52, y: 1.9, fontSize: 16 });
  await kit.callout(s, "בדרך כלל, נכסים שהניבו יותר סבלו גם מירידות חדות יותר. אין נכס שהניב הרבה בלי תנודתיות. התקופה קצרה, ולכן אין להסיק ממנה על העתיד.", { y: Math.min(by + 0.25, 6.0), h: 0.9, icon: "FaBalanceScale", color: C.accent1, fontSize: 15 });

  s = kit.slide("תשואות לפי שנה קלנדרית: מי הוביל?", `נתוני אמת. תשואה כוללת בדולרים לכל שנה. ${lastY} עד ${dstr(M1)}. שימו לב שהנכס המוביל משתנה משנה לשנה, ואי אפשר לנחש מראש.`);
  kit.tag(s, true, `${ySrc} · חישוב עצמי (דצמבר לדצמבר; ${lastY}: עד ${dstr(M1)})`);
  by = kit.table(s, ["שנה", ...assets.map(k => names[k])], years.map(y => [String(y) + (y === lastY ? " (חלקית)" : ""), ...assets.map(k => { const v = yr(k, y); return v == null ? "-" : sg(v); })]), { colW: [2.1, 2.0, 2.0, 2.0, 2.0, 2.03], rowH: 0.45, y: 1.9, fontSize: 14 });

  s = kit.slide("ירידות חדות קורות: החודשים הגרועים", `נתוני אמת. S&P 500 (SPY) ${period}. מתוך ${spR.length} חודשים, אלה החודשים הגרועים ביותר. תשואה חודשית כוללת.`);
  kit.tag(s, true, `${ySrc} · חישוב עצמי`);
  by = kit.table(s, ["חודש", "תשואה חודשית של SPY"], spSorted.slice(0, 6).map(x => [dstr(x[1]), sg(x[0] * 100)]), { colW: [4.0, 4.5], rowH: 0.5, y: 1.9, fontSize: 17, x: 4.2 });
  await kit.callout(s, `בתקופה כולה: SPY הניב ${sg(fullTot, 0)} כולל דיבידנדים, למרות החודשים האלה. מי שמוכר בפאניקה מממש את ההפסד.`, { y: by + 0.3, h: 0.95, icon: "FaLightbulb", color: C.accent2, fontSize: 16 });

  s = kit.slide("מניות לטווח ארוך: תשואה ריאלית לפי עשור", `נתוני אמת (Robert Shiller). S&P 500 כולל דיבידנדים, אחרי ניכוי אינפלציה (ריאלי). עשור אחד לא מייצג את הבא: ${decs[0].from.split("-").reverse().join("/")} עד ${decs[decs.length - 1].to.split("-").reverse().join("/")}.`);
  s.addChart(pres.charts.BAR, [{ name: "תשואה ריאלית שנתית ממוצעת (%)", labels: decs.map(d => d.lbl), values: decs.map(d => +d.cagr.toFixed(1)) }], kit.chartBase({ x: 0.6, y: 1.9, w: 8.3, h: 4.65, barDir: "col", chartColors: decs.map(d => (d.cagr >= 0 ? H.accent1 : H.accent3)), showLegend: false, showValue: true, dataLabelFormatCode: '0.0"%"', valAxisLabelFormatCode: '0"%"', showValAxisTitle: true, valAxisTitle: "תשואה ריאלית שנתית (%)" }));
  kit.tag(s, true, `מקור: מאגר datasets (S&P 500 לפי Robert Shiller) · נמשך ב-14.12.2026 · חישוב עצמי · ללא מסים ועמלות`);
  const bestD = [...decs].sort((a, b) => b.cagr - a.cagr)[0], worstD = [...decs].sort((a, b) => a.cagr - b.cagr)[0];
  kit.bullets(s, [`עשור הטוב ביותר: **${bestD.lbl}** (${bestD.cagr.toFixed(1)}% לשנה).`, `הגרוע ביותר: **${worstD.lbl}** (${"{{" + (worstD.cagr < 0 ? "−" : "+") + Math.abs(worstD.cagr).toFixed(1) + "%}}"} לשנה).`, "הטווח רחב מאוד בין עשורים.", "העשור האחרון בגרף הוא 2010s. עשור 2020s עוד לא הסתיים."], { x: 9.2, y: 2.0, w: 3.53, h: 4.5, fontSize: 15 });

  s = kit.slide("סבילות לסיכון מול יכולת לשאת סיכון", "שני מושגים שונים. סבילות היא פסיכולוגית, יכולת היא כלכלית.");
  by = kit.table(s, ["", "סבילות לסיכון (רצון)", "יכולת לשאת סיכון (צורך)"], [
    ["מה זה", "כמה ירידה אני מסוגל לראות בלי להילחץ", "כמה הפסד התוכנית הפיננסית שלי יכולה לספוג"],
    ["תלוי ב", "אופי, ניסיון, מצב רוח", "גיל, הכנסה, חובות, מטרות, אופק הזמן"],
    ["דוגמה", "מישהו שמתקשה לישון כשהתיק יורד 15%", "מי שצריך את הכסף לשכר דירה בעוד שנה"],
  ], { colW: [2.0, 5.0, 5.13], rowH: 0.8, y: 1.7, fontSize: 16 });
  await kit.callout(s, "מקבלים את הרמה **הנמוכה יותר** משתיהן. תיק שמתאים לחשבון הבנק אך לא לעצבים ייפרק בפאניקה.", { y: by + 0.3, h: 0.95, icon: "FaBalanceScale", color: C.accent1 });

  s = kit.slide("תרגיל 1: ירידה מקסימלית אמיתית", "8 דקות. מבוסס על הטבלה בשקף ״סיכון ותשואה״.");
  kit.badge(s, "exercise", 8);
  kit.bullets(s, [
    `לפי הטבלה בשקף ״סיכון ותשואה״ (${period}):`,
    "א. איזה נכס סבל מהירידה המקסימלית הגדולה ביותר? ואיזה מהקטנה ביותר?",
    "ב. משקיע השקיע 50,000 ש״ח בנכס עם ירידה מקסימלית של 25%. מה השווי בשפל? כמה עליה נדרשת כדי לחזור?",
    "ג. אם אתה יודע שלא תעמוד בירידה של 25% בלי למכור, איזה נכס מהטבלה מתאים לך פחות? הסבר.",
  ], { y: 1.7, h: 5.0, fontSize: 20 });

  const ddv = assets.map(k => [k, ST[k].dd]).sort((a, b) => a[1] - b[1]);
  s = kit.slide("פתרון תרגיל 1", "ב׳: 50,000 × 0.75 = 37,500. הנדרש: 50,000 ÷ 37,500 − 1 = 33.3%.");
  kit.badge(s, "solution");
  kit.bullets(s, [
    `**א׳.** הירידה הגדולה ביותר: ${names[ddv[0][0]].replace(/\(.*\)/, "")} , ירידה של ${neg(ddv[0][1])}. הקטנה ביותר: ${names[ddv[ddv.length - 1][0]].replace(/\(.*\)/, "")}, ירידה של ${neg(ddv[ddv.length - 1][1])}.`,
    "**ב׳.** שווי בשפל: {{50,000 × 0.75 = 37,500}} ש״ח. עלייה נדרשת: {{50,000 ÷ 37,500 − 1 ≈ 33.3%}}.",
    "**ג׳.** נכס עם הירידה המקסימלית הגדולה ביותר בטבלה. מי שלא יעמוד בירידה לא ישאר בו, ויממש הפסד.",
  ], { y: 1.75, h: 4.9, fontSize: 20 });

  // ================= חלק ב׳: פיזור =================
  kit.newSection("חלק ב׳: פיזור והקצאת נכסים");
  kit.sectionSlide("חלק ב׳: פיזור והקצאת נכסים", "לא לשים את כל הביצים בסל אחד");

  s = kit.slide("מהו פיזור (Diversification)?", "הרעיון: נכסים שלא נעים בדיוק יחד מקטינים את הסיכון הכולל.");
  kit.bullets(s, ["**פיזור** הוא החזקה של נכסים רבים ושונים, כך שנפילה של אחד לא מפילה את כל התיק.", "הפיזור יעיל כשהנכסים **אינם נעים בדיוק יחד** (מתאם נמוך).", "פיזור מקטין סיכון חברה וענף, אך **אינו מבטל סיכון שוק**.", "פיזור בין סוגי נכסים (מניות, אג״ח, זהב), בין אזורים ובין מטבעות."], { x: 5.4, y: 1.7, w: 7.33, h: 4.6, fontSize: 20 });
  await kit.cards(s, [{ icon: "FaLayerGroup", title: "דימוי", body: "תיק מפוזר הוא כמו נבחרת: לא כל השחקנים טובים באותו יום, אך יחד הם יציבים יותר.", color: C.accent1 }], { cols: 1, x: 0.6, y: 1.7, w: 4.5, h: 4.4, bodySize: 16 });

  s = kit.slide("מתאם בין נכסים: נתוני אמת", `נתוני אמת. מתאם בין תשואות חודשיות, ${period}. 1 = נעים יחד לגמרי, 0 = אין קשר, מתחת ל-0 = נעים הפוך.`);
  kit.tag(s, true, `${ySrc} · חישוב עצמי (מקדם מתאם פירסון)`);
  const cm = assets.map(a => [names[a], ...assets.map(b => corr(series(a), series(b)).toFixed(2))]);
  by = kit.table(s, ["", ...assets.map(k => k)], cm.map((r, i) => [assets[i] + " · " + r[0].replace(/\(.*\)/, ""), ...r.slice(1)]), { colW: [3.6, 1.7, 1.7, 1.7, 1.7, 1.73], rowH: 0.5, y: 1.9, fontSize: 15 });
  await kit.callout(s, "מתאם נמוך מוצא ערך בפיזור. שימו לב: בתקופות משבר, מתאמים עלולים לעלות, והפיזור פחות יעיל.", { y: Math.min(by + 0.25, 6.0), h: 0.9, icon: "FaInfoCircle", color: C.accent1, fontSize: 15 });

  s = kit.slide("מניות מול אג״ח מול תיק משולב: נתוני אמת", `נתוני אמת. 10,000$ ב-${dstr(M0)}, איזון חודשי. 60/40: 60% SPY ו-40% AGG. ${period}.`);
  const L = months.map(lbl);
  s.addChart(pres.charts.LINE, [{ name: "100% מניות (SPY)", labels: L, values: P100.map(Math.round) }, { name: "60% מניות / 40% אג״ח", labels: L, values: P6040.map(Math.round) }, { name: "100% אג״ח (AGG)", labels: L, values: PAGG.map(Math.round) }], kit.chartBase({ x: 0.6, y: 1.9, w: 8.3, h: 4.65, chartColors: [H.accent3, H.accent1, H.accent5], lineSize: 3, lineDataSymbol: "none", showLegend: true, valAxisLabelFormatCode: "#,##0" }));
  kit.tag(s, true, `${ySrc} · תיקים מדומים, ללא מסים ועמלות · ${period}`);
  kit.bullets(s, [`מניות בלבד: **${fmt(P100[P100.length - 1])}$**, ירידה מקס׳ ${neg(SP.p100.dd)}.`, `60/40: **${fmt(P6040[P6040.length - 1])}$**, ירידה מקס׳ ${neg(SP.p6040.dd)}.`, `אג״ח בלבד: **${fmt(PAGG[PAGG.length - 1])}$**, ירידה מקס׳ ${neg(SP.pagg.dd)}.`, "התיק המשולב נתן פשרה: פחות ירידה, וגם פחות תשואה."], { x: 9.2, y: 2.0, w: 3.53, h: 4.5, fontSize: 14 });

  s = kit.slide("תיק מפוזר רחב יותר: נתוני אמת", `נתוני אמת. תיק לדוגמה בלבד, אינו המלצה: 30% SPY, 20% VT, 30% AGG, 10% GLD, 10% VNQ, איזון חודשי. ${period}.`);
  kit.tag(s, true, `${ySrc} · תיקים מדומים, ללא מסים ועמלות`);
  by = kit.table(s, ["תיק", "שווי סופי (מ-10,000$)", "תשואה שנתית ממוצעת", "תנודתיות", "ירידה מקסימלית"], [
    ["100% מניות (SPY)", fmt(P100[P100.length - 1]), sg(SP.p100.cagr), SP.p100.vol.toFixed(1) + "%", neg(SP.p100.dd)],
    ["60/40 (SPY/AGG)", fmt(P6040[P6040.length - 1]), sg(SP.p6040.cagr), SP.p6040.vol.toFixed(1) + "%", neg(SP.p6040.dd)],
    ["תיק רחב (דוגמה)", fmt(PDIV[PDIV.length - 1]), sg(SP.pdiv.cagr), SP.pdiv.vol.toFixed(1) + "%", neg(SP.pdiv.dd)],
    ["100% אג״ח (AGG)", fmt(PAGG[PAGG.length - 1]), sg(SP.pagg.cagr), SP.pagg.vol.toFixed(1) + "%", neg(SP.pagg.dd)],
  ], { colW: [3.2, 2.7, 2.4, 1.8, 2.03], rowH: 0.55, y: 1.9, fontSize: 15 });
  await kit.callout(s, "אין תיק ״נכון״. כל תיק הוא פשרה בין תשואה לתנודתיות, ומשקף את התקופה שנבדקה. הרכב התיק תלוי במטרה ובאופק.", { y: Math.min(by + 0.25, 6.0), h: 0.9, icon: "FaBalanceScale", color: C.accent1, fontSize: 15 });

  s = kit.slide("הטיית הבית: משקיע ישראלי בבורסה מקומית מול זרה", `נתוני אמת. מחירי שוק בלבד (ללא דיבידנדים), אינדקס 100 ב-${dstr(m2[0])}. ת״א 35 בשקלים; S&P 500 (SPY) בדולרים ובשקלים לפי שער הדולר החודשי.`);
  s.addChart(pres.charts.LINE, [{ name: "ת״א 35 (בשקלים)", labels: m2.map(lbl), values: taIdx.map(Math.round) }, { name: "S&P 500 בשקלים", labels: m2.map(lbl), values: spIls.map(Math.round) }, { name: "S&P 500 בדולרים", labels: m2.map(lbl), values: spUsd.map(Math.round) }], kit.chartBase({ x: 0.6, y: 1.9, w: 8.3, h: 4.65, chartColors: [H.accent2, H.accent1, H.accent5], lineSize: 3, lineDataSymbol: "none", showLegend: true, valAxisLabelFormatCode: "#,##0" }));
  kit.tag(s, true, `${ySrc} · SPY, TA35.TA, USDILS=X, סגירת חודש`);
  kit.bullets(s, [`ת״א 35: **${fmt(taIdx[taIdx.length - 1])}**.`, `S&P 500 בשקלים: **${fmt(spIls[spIls.length - 1])}**.`, `S&P 500 בדולרים: **${fmt(spUsd[spUsd.length - 1])}**.`, "השער משפיע על ההפרש בין הדולרים לשקלים. הרבה משקיעים מקומיים מחזיקים בעיקר נכסים מקומיים (הטיית בית)."], { x: 9.2, y: 2.0, w: 3.53, h: 4.5, fontSize: 14 });

  s = kit.slide("הקצאת נכסים (Asset Allocation)", "ההקצאה בין סוגי הנכסים היא ההחלטה החשובה ביותר, לא בחירת מניה מסוימת.");
  await kit.cards(s, [
    { icon: "FaBullseye", title: "מטרה", body: "לשם מה הכסף? דירה בעוד 5 שנים, פנסיה בעוד 30 שנה, קרן חירום.", color: C.accent1 },
    { icon: "FaClock", title: "אופק", body: "ככל שהאופק ארוך יותר, אפשר לשאת יותר תנודתיות. כסף שדרוש בקרוב לא מסתכנים בו.", color: C.accent5 },
    { icon: "FaUser", title: "אישיות והכנסה", body: "יציבות ההכנסה, חובות וסבילות לסיכון קובעים כמה אפשר לשאת.", color: C.accent4 },
  ], { cols: 3, y: 1.7, h: 3.8, bodySize: 15 });
  await kit.callout(s, "עיקרון נפוץ: מפרידים בין כסף לטווח קצר (חירום, הוצאות קרובות) לכסף לטווח ארוך. אין חלוקה אחת ״נכונה״.", { y: 5.8, h: 0.9, icon: "FaInfoCircle", color: C.accent1, fontSize: 15 });

  s = kit.slide("שלוש ״קופסאות״ לכסף (מסגרת חשיבה)", "הצגה של מסגרת חשיבה בלבד, לא של אחוזים מומלצים.");
  by = kit.table(s, ["קופסה", "מטרה", "אופק", "אופי הנכסים"], [
    ["חירום", "הוצאות בלתי צפויות", "מיידי", "נזילים ויציבים: פיקדון, קרן כספית"],
    ["טווח בינוני", "דירה, חתונה, לימודים", "עד כ-5 שנים", "יציבים יחסית: אג״ח קצרות, פיקדונות"],
    ["טווח ארוך", "פרישה, הון עתידי", "10 שנים ויותר", "מניות מפוזרות, תנודתיות גבוהה יותר"],
  ], { colW: [2.2, 3.5, 2.4, 4.03], rowH: 0.75, y: 1.7, fontSize: 16 });
  await kit.callout(s, "כשהמטרה קרובה, מקטינים חשיפה לנכסים תנודתיים. מי שצריך את הכסף בעוד שנה לא צריך להיות תלוי במצב השוק.", { y: by + 0.3, h: 0.95, icon: "FaShieldAlt", color: C.accent4, fontSize: 15 });

  s = kit.slide("איזון מחדש (Rebalancing)", "מיישרים תיק שנע מהיעד, במקום לתת לנכס אחד להשתלט.");
  kit.bullets(s, ["עם הזמן, נכס שעלה מקבל משקל גדול יותר, והתיק נעשה מסוכן מהתכנון המקורי.", "**איזון מחדש:** מוכרים חלק מהנכס שעלה וקונים את זה שירד, כדי לחזור למשקלים שתוכננו.", "ביצוע: במועד קבוע (פעם בשנה) או כשהסטייה עוברת סף (למשל 5 נקודות אחוז).", "יש לשקול עלויות עסקה ומסים לפני איזון."], { x: 5.4, y: 1.7, w: 7.33, h: 4.6, fontSize: 20 });
  await kit.cards(s, [{ icon: "FaBalanceScale", title: "דוגמה", body: "תיק 60/40 שהפך ל-70/30 אחרי עליית מניות: מוכרים מניות וקונים אג״ח כדי לחזור ל-60/40.", color: C.accent1 }], { cols: 1, x: 0.6, y: 1.7, w: 4.5, h: 4.4, bodySize: 16 });

  s = kit.slide("תרגיל 2: תיק משולב ואיזון מחדש", "8 דקות.");
  kit.badge(s, "exercise", 8);
  const y22a = yr("SPY", 2022), y22b = yr("AGG", 2022);
  kit.bullets(s, [
    `תשואות אמיתיות בשנת 2022 (מהטבלה, מדצמבר 2021 עד דצמבר 2022): SPY ${sg(y22a)}, AGG ${sg(y22b)}.`,
    "א. מהי תשואת תיק של 60% SPY ו-40% AGG בשנת 2022?",
    "ב. השוו לתשואת SPY לבדו ושל AGG לבדו. מה למדתם על פיזור?",
    "ג. תיק של 100,000 ש״ח הוא 60% מניות ו-40% אג״ח. אחרי שנה המניות שוות 72,000 והאג״ח 41,000. מהם המשקלים החדשים וכמה צריך למכור או לקנות כדי לחזור ל-60/40?",
  ], { y: 1.7, h: 5.0, fontSize: 19 });

  const r60 = 0.6 * y22a + 0.4 * y22b;
  s = kit.slide("פתרון תרגיל 2", "ג׳: 113,000 × 60% = 67,800. מוכרים 4,200 מניות וקונים 4,200 אג״ח.");
  kit.badge(s, "solution");
  kit.bullets(s, [
    `**א׳.** {{0.6 × (${y22a.toFixed(1)}) + 0.4 × (${y22b.toFixed(1)}) ≈ ${r60.toFixed(1)}%}}. (תוצאה שנתית משוערת, ללא איזון חודשי.)`,
    "**ב׳.** התיק המשולב הפסיד פחות ממניות בלבד, אך לא ״הצליח״ להימנע מהפסד, כי בשנה זו גם האג״ח ירדו. הפיזור מקטין סיכון, לא מבטל אותו.",
    "**ג׳.** סך התיק: {{72,000 + 41,000 = 113,000}}. משקלים: {{72,000 ÷ 113,000 ≈ 63.7%}} מניות ו-36.3% אג״ח. יעד המניות: {{0.6 × 113,000 = 67,800}}, כלומר מוכרים כ-4,200 מניות וקונים כ-4,200 אג״ח.",
  ], { y: 1.75, h: 4.9, fontSize: 18 });

  // ================= חלק ג׳: זמן והתנהגות =================
  kit.newSection("חלק ג׳: זמן והתנהגות");
  kit.sectionSlide("חלק ג׳: זמן והתנהגות", "הכוח של ריבית דריבית, והאויב הגדול של המשקיע: הוא עצמו");

  s = kit.slide("ריבית דריבית ואופק זמן (נוצר בקוד)", "הדגמה: 10,000 ש״ח בתשואה שנתית משוערת של 5%, 7% ו-9% (הנחה להמחשה, לא תחזית). שימו לב לאפקט של הזמן.");
  const yrsArr = []; for (let n = 0; n <= 40; n += 2) yrsArr.push(n);
  s.addChart(pres.charts.LINE, [5, 7, 9].map(r => ({ name: `${r}% לשנה`, labels: yrsArr.map(String), values: yrsArr.map(n => Math.round(fv(10000, r, n))) })), kit.chartBase({ x: 0.6, y: 1.9, w: 8.3, h: 4.65, chartColors: [H.accent5, H.accent1, H.accent2], lineSize: 3, lineDataSymbol: "none", showLegend: true, valAxisLabelFormatCode: "#,##0", showCatAxisTitle: true, catAxisTitle: "שנים", showValAxisTitle: true, valAxisTitle: "ש״ח" }));
  kit.tag(s, false);
  kit.bullets(s, [`אחרי 20 שנה בתשואה 7%: **${fmt(fv(10000, 7, 20))}**.`, `אחרי 40 שנה: **${fmt(fv(10000, 7, 40))}**.`, "הזמן עושה את רוב העבודה: הכפלה בכל כ-10 שנים בתשואה של 7%.", "ההנחות להמחשה בלבד."], { x: 9.2, y: 2.0, w: 3.53, h: 4.5, fontSize: 15 });

  s = kit.slide("השקעה הדרגתית (DCA) מול סכום חד־פעמי: נתוני אמת", `נתוני אמת. SPY ${period}. 1,000$ בכל חודש מול סכום שווה ערך (${fmt(dcaPaid)}$) בהשקעה בתחילת התקופה.`);
  kit.tag(s, true, `${ySrc} · חישוב עצמי · ללא מסים ועמלות · ${period}`);
  by = kit.table(s, ["אסטרטגיה", "סך שהושקע", "שווי סופי", "שינוי מסך ההשקעה"], [
    ["1,000$ בכל חודש (DCA)", fmt(dcaPaid) + "$", fmt(dcaVal) + "$", sg((dcaVal / dcaPaid - 1) * 100, 0)],
    ["סכום חד־פעמי בתחילת התקופה", fmt(dcaPaid) + "$", fmt(lumpVal) + "$", sg((lumpVal / dcaPaid - 1) * 100, 0)],
  ], { colW: [4.4, 2.5, 2.6, 2.63], rowH: 0.65, y: 1.9, fontSize: 17 });
  await kit.callout(s, `${dcaVal < lumpVal ? "בתקופה זו השוק עלה, והסכום החד־פעמי ניצח כי היה חשוף לשוק זמן רב יותר." : "בתקופה זו DCA ניצח."} היתרון של DCA הוא בעיקר הפחתת הסיכון להשקיע הכול בשיא, ונוחות התנהגותית. התוצאה תלויה בתקופה, ובתקופות שוק יורד DCA עשוי להצליח יותר.`, { y: by + 0.3, h: 1.3, icon: "FaInfoCircle", color: C.accent1, fontSize: 15 });

  s = kit.slide("מחיר ההתרחקות מהשוק: החודשים הטובים ביותר", `נתוני אמת. SPY ${period} (${spR.length} חודשים). מה קורה לתשואה אם מחמיצים את החודשים הטובים ביותר? כולל דיבידנדים.`);
  kit.tag(s, true, `${ySrc} · חישוב עצמי`);
  by = kit.table(s, ["תרחיש", "תשואה מצטברת בתקופה"], [
    ["נשארים מושקעים כל התקופה", sg(fullTot, 0)],
    ["מחמיצים את 3 החודשים הטובים ביותר", sg(missBest(3), 0)],
    ["מחמיצים את 6 החודשים הטובים ביותר", sg(missBest(6), 0)],
    ["מחמיצים את 12 החודשים הטובים ביותר", sg(missBest(12), 0)],
  ], { colW: [6.4, 4.2], rowH: 0.62, y: 1.9, fontSize: 18, x: 1.9 });
  await kit.callout(s, "החודשים הטובים ביותר קרובים לעיתים קרובות לחודשים הגרועים ביותר. קשה מאוד לתזמן יציאה וכניסה, וטעות עולה ביוקר.", { y: by + 0.3, h: 0.95, icon: "FaExclamationTriangle", color: C.accent3, fontSize: 15 });

  s = kit.slide("הטיות התנהגותיות נפוצות", "להזכיר: הפסיכולוגיה היא הגורם החשוב ביותר בתשואה בפועל של משקיעים פרטיים.");
  await kit.cards(s, [
    { icon: "FaBolt", title: "FOMO (פחד להחמיץ)", body: "קונים אחרי שהנכס זינק, כי ״כולם מרוויחים״.", color: C.accent3 },
    { icon: "FaArrowDown", title: "שנאת הפסד", body: "כאב הפסד חזק מהנאת רווח דומה. מחזיקים מפסידים וממהרים לממש רווחים.", color: C.accent5 },
    { icon: "FaUsers", title: "אפקט העדר", body: "קונים כשכולם קונים ומוכרים בפאניקה.", color: C.accent6 },
    { icon: "FaUserCheck", title: "ביטחון יתר", body: "מעריכים יתר על המידה את היכולת לנבא את השוק.", color: C.accent2 },
    { icon: "FaCheckCircle", title: "הטיית אישוש", body: "מחפשים מידע שמאשר את דעתנו ומתעלמים ממה שסותר.", color: C.accent1 },
    { icon: "FaHourglassHalf", title: "התמקדות בטווח קצר", body: "בודקים את התיק כל יום ומגיבים לרעש.", color: C.accent4 },
  ], { cols: 3, y: 1.7, h: 4.9, bodySize: 14, titleSize: 16 });

  s = kit.slide("כלי נגד ההטיות: תוכנית כתובה", "הצעת כלים מעשיים.");
  await kit.cards(s, [
    { icon: "FaFileAlt", title: "מדיניות השקעה כתובה", body: "מגדירים מראש מטרה, הקצאה, וכללי איזון. כשהשוק נסער, לא מחליטים מחדש.", color: C.accent1 },
    { icon: "FaCalendarAlt", title: "הוראת קבע", body: "השקעה אוטומטית חודשית מפחיתה החלטות רגשיות.", color: C.accent4 },
    { icon: "FaBook", title: "יומן החלטות", body: "רושמים סיבה לכל עסקה. אחר כך בודקים: האם הסיבה הייתה טובה?", color: C.accent5 },
  ], { cols: 3, y: 1.7, h: 3.8, bodySize: 15 });
  await kit.callout(s, "שוק יורד חד מבחן אמיתי של סבילות לסיכון. כדאי להכין תוכנית לפני שהוא מגיע.", { y: 5.8, h: 0.9, icon: "FaLightbulb", color: C.accent2 });

  s = kit.slide("תרגיל 3: השקעה הדרגתית", "7 דקות.");
  kit.badge(s, "exercise", 7);
  kit.bullets(s, [
    "משקיע משקיע 1,000 ש״ח בכל חודש בקרן. מחירי היחידה ב-4 החודשים הראשונים: 100, 80, 125, 100.",
    "א. כמה יחידות נקנו בכל חודש, וכמה בסך הכל?",
    "ב. מהו מחיר הקנייה הממוצע לשקל שהושקע (העלות הממוצעת ליחידה)?",
    "ג. אם מחיר היחידה בסוף החודש הרביעי הוא 100, מה השווי ומה הרווח או ההפסד?",
    "ד. השוו לקניית 4,000 ש״ח בחודש הראשון במחיר 100.",
  ], { y: 1.7, h: 5.0, fontSize: 19 });

  const u = [1000 / 100, 1000 / 80, 1000 / 125, 1000 / 100], tu = u.reduce((a, b) => a + b);
  s = kit.slide("פתרון תרגיל 3", "ממוצע הרמוני: העלות הממוצעת נמוכה מהממוצע החשבוני של המחירים (101.25).");
  kit.badge(s, "solution");
  kit.bullets(s, [
    `**א׳.** יחידות: {{1,000 ÷ 100 = 10}}; {{1,000 ÷ 80 = 12.5}}; {{1,000 ÷ 125 = 8}}; {{1,000 ÷ 100 = 10}}. סה״כ: **${tu} יחידות**.`,
    `**ב׳.** עלות ממוצעת ליחידה: {{4,000 ÷ ${tu} ≈ ${(4000 / tu).toFixed(2)}}} ש״ח.`,
    `**ג׳.** שווי: {{${tu} × 100 = ${fmt(tu * 100)}}} ש״ח. רווח: {{${fmt(tu * 100)} − 4,000 = ${fmt(tu * 100 - 4000)}}} ש״ח.`,
    "**ד׳.** קניית 4,000 ש״ח ב-100: 40 יחידות, שווי בסוף 4,000 (ללא רווח). ב-DCA נקנו יותר יחידות כשהמחיר ירד, ולכן הרווח.",
  ], { y: 1.75, h: 4.9, fontSize: 18 });

  // ================= חלק ד׳: עלויות, ריבית ואינפלציה =================
  kit.newSection("חלק ד׳: עלויות, ריבית ואינפלציה");
  kit.sectionSlide("חלק ד׳: עלויות, ריבית ואינפלציה", "מה שאנחנו משלמים, ומה שנשחק");

  s = kit.slide("סוגי עלויות בהשקעה", "העלויות הן הגורם הקל ביותר לשליטה.");
  by = kit.table(s, ["עלות", "מה זה", "איך מקטינים"], [
    ["דמי ניהול", "אחוז שנתי מהנכסים, נגבה בקרן", "בוחרים קרנות מחקות זולות"],
    ["עמלת קנייה ומכירה", "עמלה על כל עסקה אצל ברוקר/בנק", "מקטינים תדירות עסקאות, משווים ברוקרים"],
    ["Spread", "הפער בין Bid ל-Ask", "נכסים נזילים, פקודת Limit"],
    ["עמלת המרת מטבע", "בעת קנייה בנכס זר", "משווים עמלות מט״ח"],
    ["מסים", "על רווחים ודיבידנדים", "מכירים כללים ותכנון מס חוקי"],
  ], { colW: [2.8, 4.8, 4.53], rowH: 0.7, y: 1.7, fontSize: 16 });

  s = kit.slide("דמי ניהול של קרנות אמיתיות על אותו מדד", "נתוני אמת מאתרי המנפיקות (נמשכו 14.12.2026). שתי קרנות על S&P 500. ללא המלצה.");
  kit.tag(s, true, "מקור: אתרי State Street ו-Vanguard · נמשך ב-14.12.2026");
  by = kit.table(s, ["קרן", "מדד", "דמי ניהול שנתיים"], [
    ["SPY (State Street)", "S&P 500", "0.0945%"],
    ["VOO (Vanguard)", "S&P 500", "0.03%"],
  ], { colW: [4.4, 3.5, 4.23], rowH: 0.62, y: 1.9, fontSize: 18 });
  const f1 = fv(100000, 7 - 0.0945, 30), f2 = fv(100000, 7 - 0.03, 30), f3 = fv(100000, 7 - 1.5, 30);
  await kit.callout(s, `הדגמה בקוד (אינה נתוני אמת): 100,000$ ל-30 שנה, תשואה ברוטו 7% (הנחה להמחשה). אחרי דמי ניהול 0.0945% מתקבלים ${fmt(f1)}$. אחרי 0.03%: ${fmt(f2)}$. אחרי דמי ניהול של 1.5%: ${fmt(f3)}$.`, { y: by + 0.4, h: 1.4, icon: "FaCalculator", color: C.accent1, fontSize: 16 });

  s = kit.slide("ריבית ואינפלציה: מצב נוכחי (נתוני אמת)", "מצב עדכני לפי פרסומי הבנקים המרכזיים וביחס לתאריך המשיכה. כדי לבדוק שוב לפני ההרצאה: boi.org.il, federalreserve.gov.");
  kit.tag(s, true, "מקור: בנק ישראל (הודעת הוועדה המוניטרית 23.11.2026), הפדרל ריזרב (הודעת FOMC 9.12.2026) · נמשך ב-15.12.2026");
  by = kit.table(s, ["נתון", "ערך", "תאריך / מקור"], [
    ["ריבית בנק ישראל", "3.25% (ללא שינוי)", "החלטה מ-23.11.2026"],
    ["אינפלציה בישראל (12 חודשים)", "1.1%", "אוקטובר 2026, לפי בנק ישראל"],
    ["ריבית הפדרל ריזרב (טווח יעד)", "4% עד 4.25%", "החלטת FOMC מ-9.12.2026 (העלאה של רבע נקודה)"],
  ], { colW: [4.2, 3.0, 4.93], rowH: 0.7, y: 1.9, fontSize: 16 });
  await kit.callout(s, "הנתונים נאספו ביום המשיכה, ואינם תחזית. ריבית ואינפלציה משתנות, ולכן חובה לבדוק את המקור העדכני.", { y: by + 0.3, h: 0.9, icon: "FaInfoCircle", color: C.accent1, fontSize: 15 });

  s = kit.slide("ריבית ריאלית: מה נשאר אחרי האינפלציה?", "ריבית ריאלית = ריבית נומינלית פחות אינפלציה (בקירוב). לשים לב: הדוגמה מבוססת על נתוני אמת מתוארכים.");
  await kit.cards(s, [
    { icon: "FaPercent", title: "נומינלית", body: "הריבית שמופיעה בחוזה או בפיקדון, ללא התחשבות באינפלציה.", color: C.accent5 },
    { icon: "FaShoppingBasket", title: "ריאלית", body: "הריבית אחרי ניכוי עליית המחירים. מראה את הכוח הקנייה שנוסף או נשחק.", color: C.accent1 },
  ], { cols: 2, y: 1.7, h: 2.5, bodySize: 17 });
  await kit.callout(s, `**דוגמה מנתוני האמת:** ריבית בנק ישראל 3.25% פחות אינפלציה של 1.1% (לפי ההודעות שצוינו): {{3.25 − 1.1 = 2.15%}}. זו הדגמת חישוב בלבד: ריבית בנק ישראל אינה ריבית הפיקדון שמקבל לקוח.`, { y: 4.6, h: 1.2, icon: "FaCalculator", color: C.accent2, fontSize: 16 });
  await kit.callout(s, "חיסכון שמניב פחות מהאינפלציה מאבד כוח קנייה, גם אם הסכום הנומינלי גדל.", { y: 6.0, h: 0.8, icon: "FaExclamationTriangle", color: C.accent3, fontSize: 15 });

  s = kit.slide("תרגיל 4: עלויות וריבית ריאלית", "8 דקות.");
  kit.badge(s, "exercise", 8);
  kit.bullets(s, [
    "א. קרן א׳ גובה 0.0945% דמי ניהול וקרן ב׳ גובה 0.03%. על השקעה של 200,000$, כמה דמי ניהול משלמים בשנה בכל קרן, וכמה ההפרש?",
    "ב. תשואה ברוטו של קרן 6%, דמי ניהול 1.2%. מה התשואה נטו, וכמה נשאר מ-100,000 ש״ח אחרי 10 שנים?",
    "ג. פיקדון בריבית נומינלית 4% כשהאינפלציה 1.1%. מהי הריבית הריאלית בקירוב? ומה היה קורה אילו האינפלציה הייתה 4.3%?",
  ], { y: 1.7, h: 5.0, fontSize: 19 });

  s = kit.slide("פתרון תרגיל 4", "בסעיף ג׳, ריבית ריאלית ≈ נומינלית פחות אינפלציה.");
  kit.badge(s, "solution");
  kit.bullets(s, [
    `**א׳.** {{200,000 × 0.000945 = 189}}$ מול {{200,000 × 0.0003 = 60}}$. ההפרש: **129$** בשנה.`,
    `**ב׳.** נטו: {{6% − 1.2% = 4.8%}}. אחרי 10 שנים: {{100,000 × 1.048^10 ≈ ${fmt(fv(100000, 4.8, 10))}}} ש״ח.`,
    "**ג׳.** {{4 − 1.1 = 2.9%}} ריאלית. אם האינפלציה 4.3%: {{4 − 4.3 = −0.3%}}, כלומר כוח הקנייה נשחק.",
  ], { y: 1.75, h: 4.9, fontSize: 19 });

  // ================= חלק ה׳: מסים והלכה =================
  kit.newSection("חלק ה׳: מסים והשקעה לפי ההלכה");
  kit.sectionSlide("חלק ה׳: מסים והלכה", "מה חשוב לדעת ולמי לפנות");

  s = kit.slide("מסים בהשקעות: מסגרת כללית", "לא ניתן כאן ייעוץ מס. שיעורי המס בישראל לא נמשכו ממקור רשמי ולכן לא מוצגים.");
  await kit.cards(s, [
    { icon: "FaCoins", title: "רווח הון", body: "הפרש בין מחיר מכירה לקנייה. בישראל חל מס על רווח הון ממניות וקרנות, בשיעורים ובכללים שקבעה רשות המסים.", color: C.accent1 },
    { icon: "FaReceipt", title: "דיבידנד וריבית", body: "הכנסה שוטפת שגם היא חייבת במס. השיעור תלוי בסוג ההכנסה ובנסיבות המשקיע.", color: C.accent5 },
    { icon: "FaExchangeAlt", title: "מטבע", body: "בנכס זר, גם שינוי השער נכנס בדרך כלל לחישוב הרווח לצורכי מס.", color: C.accent4 },
  ], { cols: 3, y: 1.7, h: 3.8, bodySize: 15 });
  await kit.callout(s, "בודקים שיעורים עדכניים באתר **רשות המסים** (gov.il) ומתייעצים עם רו״ח. מי שמשקיע דרך בנק או ברוקר ישראלי: בדרך כלל המוסד מנכה מס במקור, וכדאי לדעת איך זה עובד.", { y: 5.75, h: 1.05, icon: "FaInfoCircle", color: C.accent1, fontSize: 15 });

  s = kit.slide("משקיע ישראלי בניירות ערך אמריקאיים: ניכוי במקור", "נתוני אמת מטבלת ה-IRS. הטבלה היא מעדכון מאי 2023, ויש לאמת מול המקור לפני הוראה.");
  kit.tag(s, true, "מקור: IRS, Table 1 – Tax Rates on Income Other Than Personal Service Income (Rev. May 2023), שורת ישראל · נמשך ב-15.12.2026");
  by = kit.table(s, ["סוג הכנסה מארה״ב", "שיעור לפי אמנת המס ישראל-ארה״ב"], [
    ["ריבית מחייבים אמריקאיים (כללי)", "17.5%"],
    ["דיבידנד מחברות אמריקאיות (כללי)", "25%"],
    ["דיבידנד לחברה המחזיקה ישירות בהחזקה מהותית", "12.5%"],
  ], { colW: [7.2, 4.93], rowH: 0.65, y: 1.9, fontSize: 17 });
  await kit.callout(s, "לפי הטבלה, דיבידנד מקרן או ריט אמריקאי למשקיע פרטי גם הוא בשיעור 25%. חשוב לבדוק גם איך המס מנוכה אצל הבנק או הברוקר.", { y: by + 0.3, h: 1.0, icon: "FaExclamationTriangle", color: C.accent3, fontSize: 15 });

  s = kit.slide("תרגיל 5: דיבידנד אמריקאי אחרי מס", "5 דקות. מבוסס על השיעור מהשקף הקודם (25%).");
  kit.badge(s, "exercise", 5);
  kit.bullets(s, [
    "משקיע ישראלי מחזיק מניות של חברה אמריקאית שמשלמת דיבידנד שנתי של 3$ למניה. הוא מחזיק 400 מניות.",
    "א. מהו הדיבידנד ברוטו?",
    "ב. כמה מנוכה במקור אם השיעור הוא 25% לפי הטבלה?",
    "ג. כמה נשאר לו אחרי הניכוי ומהי תשואת הדיבידנד נטו אם מחיר המניה 120$?",
    "ד. מה ההשפעה על תכנון: מדוע כדאי לדעת מראש את שיעור הניכוי?",
  ], { y: 1.7, h: 5.0, fontSize: 19 });

  s = kit.slide("פתרון תרגיל 5", "הדגשה: הניכוי במקור אינו בהכרח המס הסופי: ייתכן קיזוז או החזר לפי כללי המס. לבדוק עם רו״ח.");
  kit.badge(s, "solution");
  kit.bullets(s, [
    "**א׳.** {{400 × 3 = 1,200}}$ ברוטו.",
    "**ב׳.** {{1,200 × 25% = 300}}$ מנוכים במקור.",
    "**ג׳.** נשאר {{1,200 − 300 = 900}}$. תשואה נטו: {{900 ÷ (400 × 120) = 900 ÷ 48,000 ≈ 1.9%}}, לעומת 2.5% ברוטו.",
    "**ד׳.** המס מקטין את התשואה בפועל, ולכן בבחירת נכס מביטים בתשואה אחרי מס.",
  ], { y: 1.75, h: 4.9, fontSize: 18 });

  s = kit.slide("מס עיזבון אמריקאי: נקודת אזהרה", "מסבירים רק שהנושא קיים. ללא מספרים, כי לא אומתו. מפנים ל-IRS וליועץ מס.");
  await kit.cards(s, [
    { icon: "FaGavel", title: "מה הבעיה", body: "מי שאינו אזרח או תושב ארה״ב והחזיק נכסים אמריקאיים במועד פטירתו, עלול להיות חשוף למס עיזבון אמריקאי, בהתאם לכללים ולסף מסוים.", color: C.accent3 },
    { icon: "FaSearch", title: "איפה בודקים", body: "באתר ה-IRS (נושא מס עיזבון ללא-תושבים, טופס 706-NA) ובייעוץ של רו״ח המתמחה בנושא.", color: C.accent1 },
    { icon: "FaLayerGroup", title: "חלופות", body: "יש מוצרים מחוץ לארה״ב המשקיעים בנכסים אמריקאיים ומשנים את החשיפה. בודקים עם יועץ לפני החלטה.", color: C.accent5 },
  ], { cols: 3, y: 1.7, h: 3.9, bodySize: 15 });
  await kit.callout(s, "הנושא רלוונטי למי שמחזיק ישירות מניות וקרנות אמריקאיות. לא להסתמך על השקף: בודקים ביועץ.", { y: 5.9, h: 0.85, icon: "FaExclamationTriangle", color: C.accent3, fontSize: 15 });

  s = kit.slide("השקעות והלכה: שאלות שכדאי לשאול רב", "מציגים שאלות. לא פוסקים. כדאי להזמין רב מומחה להלכה כלכלית כדי לענות.");
  await kit.cards(s, [
    { icon: "FaBook", title: "ריבית", body: "אג״ח, פיקדונות והלוואות: האם יש איסור ריבית, ואיזה מנגנון (כגון היתר עסקה) משמש בפועל?", color: C.accent2 },
    { icon: "FaBuilding", title: "אופי החברה", body: "האם מותר להשקיע בחברה, בהתחשב בתחום פעילותה, בבעלות ובמוצריה?", color: C.accent5 },
    { icon: "FaCalendarAlt", title: "שבת וחג", body: "מסחר בימי חג, הוראות אוטומטיות ובעלות על מניות של חברות שפועלות בשבת.", color: C.accent3 },
    { icon: "FaLayerGroup", title: "קרנות וקרנות סל", body: "קרנות מחזיקות מגוון חברות. האם יש הנחיות לקרנות מסוימות?", color: C.accent1 },
    { icon: "FaBolt", title: "נגזרים ומינוף", body: "אופציות, חוזים עתידיים ו-CFD מעוררים שאלות מיוחדות.", color: C.accent6 },
    { icon: "FaBitcoin", title: "קריפטו", body: "מעמד המטבעות הדיגיטליים, ובעיית ״משחק״ ומסחר.", color: C.accent4 },
  ], { cols: 3, y: 1.7, h: 4.9, bodySize: 14, titleSize: 16 });

  s = kit.slide("איך עובדים נכון: מי אחראי להלכה?", "מומלץ להזמין רב מומחה להרצאת אורח בשיעור הבא או בסיום הקורס.");
  await kit.callout(s, "**השיטה המומלצת:** מבררים מראש עם רב מוסמך בתחום ההלכה הכלכלית, ומתעדים את התשובות לפני שמתחילים להשקיע. אין להסתמך על מידע מקרי באינטרנט.", { y: 1.9, h: 1.6, icon: "FaBookOpen", color: C.accent2, fontSize: 20 });
  await kit.cards(s, [
    { icon: "FaClipboardCheck", title: "שאלה מדויקת", body: "מגדירים: איזה מוצר, אצל איזה גוף, ומה מטרת ההשקעה.", color: C.accent1 },
    { icon: "FaUserTie", title: "רב מומחה", body: "רב שמכיר גם את המוצרים הפיננסיים, ולא רק את ההלכה.", color: C.accent5 },
    { icon: "FaFileAlt", title: "תיעוד", body: "שומרים את התשובה ואת תנאי המוצר.", color: C.accent4 },
  ], { cols: 3, y: 3.9, h: 2.5, bodySize: 14 });

  // ================= חלק ו׳ =================
  kit.newSection("חלק ו׳: תוכנית השקעה");
  kit.sectionSlide("חלק ו׳: תוכנית השקעה", "מכל מה שלמדנו: מסמך אחד כתוב");

  s = kit.slide("תבנית מדיניות השקעה אישית", "התלמידים ימלאו בהמשך הקורס. לשקף יש גם גרסה להדפסה.");
  by = kit.table(s, ["סעיף", "שאלה", "התשובה שלי"], [
    ["1. מטרות", "לשם מה הכסף, ובעוד כמה זמן?", "_____"],
    ["2. סכום וקצב", "כמה, ובאיזה תדירות?", "_____"],
    ["3. סבילות ויכולת", "מהי הירידה שאוכל לשאת?", "_____"],
    ["4. הקצאה", "אחוזי מניות / אג״ח / אחר", "_____"],
    ["5. כלים", "אילו קרנות או נכסים, ובאיזו עלות?", "_____"],
    ["6. כללי איזון", "מתי ואיך מאזנים?", "_____"],
    ["7. מסים והלכה", "מה בדקתי עם רו״ח ועם רב?", "_____"],
  ], { colW: [2.6, 6.2, 3.33], rowH: 0.56, y: 1.65, fontSize: 15 });

  s = kit.slide("טעויות נפוצות בהשקעה", "לדון: איזו טעות הכי קלה לעשות.");
  await kit.cards(s, [
    { icon: "FaTimesCircle", title: "אין מטרה", body: "משקיעים בלי לדעת לשם מה." },
    { icon: "FaTimesCircle", title: "ריכוז", body: "כל הכסף בנכס או בחברה אחת." },
    { icon: "FaTimesCircle", title: "תיזמון שוק", body: "מנסים לקנות בשפל ולמכור בשיא." },
    { icon: "FaTimesCircle", title: "עלויות גבוהות", body: "לא בודקים דמי ניהול ועמלות." },
    { icon: "FaTimesCircle", title: "מחפשים תשואה מהירה", body: "מוצרים מסוכנים ״מתנה לעשירים״." },
    { icon: "FaTimesCircle", title: "מדלגים על מסים והלכה", body: "מגלים בעיה אחרי הפעולה." },
  ], { cols: 3, y: 1.7, h: 4.9, bodySize: 14, titleSize: 16 });

  s = kit.slide("תרגול בסימולטור: תיק מפוזר", "15 דקות. מיישמים את מה שלמדנו בלי כסף אמיתי.");
  kit.badge(s, "exercise", 15);
  await kit.cards(s, [
    { icon: "FaLaptop", title: "1. בנו תיק מדומה", body: "בסימולטור (למשל TradingView): תיק של 4 עד 5 קרנות שונות: מניות, אג״ח, זהב. רשמו את המשקלים." },
    { icon: "FaBalanceScale", title: "2. הגדירו כללים", body: "ביומן: תדירות איזון, תנאי יציאה, סכום החודשי." },
    { icon: "FaChartLine", title: "3. עקבו חודש", body: "בסוף החודש: מה הייתה התנודתיות? האם נטייתם לשנות את התוכנית?" },
  ], { cols: 3, y: 1.8, h: 3.6, bodySize: 15 });

  s = kit.slide("מילון מונחים של שיעור 5", "שמירה כדף עזר.");
  const gl = [["תנודתיות", "מדד לכמה המחיר משתנה"], ["ירידה מקסימלית", "הירידה הגדולה מהשיא לשפל"], ["מתאם", "מידת הנעה משותפת בין נכסים"], ["פיזור", "החזקת נכסים שונים להקטנת סיכון"], ["הקצאת נכסים", "חלוקת התיק בין סוגי נכסים"], ["איזון מחדש", "החזרת התיק למשקלים המתוכננים"], ["DCA", "השקעה הדרגתית בסכום קבוע"], ["ריבית ריאלית", "ריבית אחרי ניכוי אינפלציה"], ["דמי ניהול", "עמלה שנתית כאחוז מהנכסים"], ["ניכוי במקור", "מס שמנוכה בעת תשלום ההכנסה"], ["FOMO", "פחד להחמיץ"], ["מדיניות השקעה", "מסמך כתוב של מטרות וכללים"]];
  kit.table(s, ["מונח", "הסבר קצר"], gl, { colW: [3.2, 8.93], rowH: 0.39, y: 1.55, fontSize: 14 });

  s = kit.slide("8 מסקנות מהשיעור", "לשאול איזו מסקנה הכי חדשה.");
  await kit.cards(s, [
    { icon: "FaBalanceScale", title: "סיכון ותשואה קשורים", body: "אין תשואה גבוהה בלי תנודתיות." },
    { icon: "FaLayerGroup", title: "פיזור מקטין סיכון", body: "אך אינו מבטל אותו." },
    { icon: "FaBullseye", title: "הקצאה לפי מטרה ואופק", body: "כסף קרוב אינו בנכסים תנודתיים." },
    { icon: "FaClock", title: "זמן הוא בעל ברית", body: "ריבית דריבית." },
    { icon: "FaUsers", title: "הפסיכולוגיה קובעת", body: "קשה להימנע מהטיות, לכן יש תוכנית." },
    { icon: "FaTags", title: "עלויות מצטברות", body: "בוחרים קרנות זולות." },
    { icon: "FaReceipt", title: "מסים משנים תשואה", body: "בודקים אחרי מס, ועם רו״ח." },
    { icon: "FaBookOpen", title: "הלכה: שואלים לפני", body: "פונים לרב מומחה." },
  ], { cols: 4, y: 1.7, h: 4.9, bodySize: 14, titleSize: 15 });

  s = kit.slide("שיעורי בית (ללא פתרונות)", "להגיש לפני שיעור 6.");
  kit.badge(s, "homework");
  kit.bullets(s, [
    "**1.** באתר בנק ישראל מצאו את ההחלטה האחרונה על הריבית ואת נתון האינפלציה העדכני. חשבו ריבית ריאלית (בקירוב) ורשמו תאריך המשיכה.",
    "**2.** באתר רשות המסים (gov.il) מצאו את שיעורי מס רווח הון ממניות וקרנות הנסחרות בבורסה. רשמו מקור ותאריך, וכתבו שלוש שורות על כללי הניכוי במקור.",
    "**3.** בחרו שתי קרנות סל על אותו מדד באתר הבורסה. השוו דמי ניהול והיקף. חשבו את הפרש העלות לשנה על 100,000 ש״ח.",
    "**4.** תיק של 200,000 ש״ח: 60% מניות, 40% אג״ח. שנה אחת המניות עלו 10% והאג״ח ירדו 5%. חשבו את המשקלים החדשים ואת האיזון הנדרש.",
    "**5.** השקעה הדרגתית של 800 ש״ח בחודש: מחירי יחידה 50, 40, 45, 50, 60. חשבו יחידות, עלות ממוצעת, ושווי סופי.",
    "**6.** מלאו את תבנית מדיניות ההשקעה האישית (השקף ״תבנית מדיניות השקעה אישית״) עבור מטרה אחת, מבלי להשקיע בפועל.",
    "**7.** רשמו שלוש שאלות הלכתיות שהייתם שואלים רב לפני השקעה. הביאו אותן לשיעור הבא.",
  ], { y: 1.45, h: 5.5, fontSize: 15, x: 0.6, w: 12.13, maxSize: 17 });

  s = kit.slide("קישורים ואתרים רלוונטיים", "שומרים לעיון.");
  kit.table(s, ["נושא", "אתר", "מה תמצאו"], [
    ["בנק ישראל", "boi.org.il", "ריבית, אינפלציה, שערים"],
    ["הפדרל ריזרב", "federalreserve.gov", "ריבית בארה״ב והחלטות FOMC"],
    ["רשות המסים", "gov.il (רשות המסים)", "שיעורי מס על ניירות ערך"],
    ["IRS", "irs.gov", "מסים אמריקאיים ללא-תושבים, טבלאות אמנה"],
    ["הבורסה בתל אביב", "tase.co.il", "קרנות סל, דמי ניהול, מדדים"],
    ["מידע על קרנות", "morningstar.com", "דמי ניהול, החזקות"],
    ["רשות ניירות ערך", "isa.gov.il", "הגנת הציבור, אזהרות"],
    ["גרפים ומסחר מדומה", "tradingview.com", "תיק מדומה, השוואת נכסים"],
  ], { colW: [3.0, 4.6, 4.53], rowH: 0.5, y: 1.6, fontSize: 15 });

  s = kit.slide("מה בשיעור הבא? ניתוח פונדמנטלי", "שיעור 6 פותח את חלק הניתוח: מהי חברה טובה ומה היא שווה.");
  await kit.cards(s, [
    { icon: "FaFileAlt", title: "דוחות כספיים", body: "מאזן, דוח רווח והפסד ותזרים מזומנים." },
    { icon: "FaCalculator", title: "מכפילים", body: "P/E, P/B, תשואת דיבידנד." },
    { icon: "FaBuilding", title: "ניתוח חברה וענף", body: "יתרון תחרותי, ניהול וסיכונים." },
    { icon: "FaBalanceScale", title: "שווי מול מחיר", body: "האם המניה ״יקרה״ או ״זולה״?" },
  ], { cols: 4, y: 1.7, h: 3.8, bodySize: 15, titleSize: 17 });
  await kit.callout(s, "אחרי שיעור זה נעבור יחד על כל חמשת השיעורים הראשונים, כפי שהתחייבנו.", { y: 5.8, h: 0.9, icon: "FaInfoCircle", color: C.accent1 });

  s = kit.slide("נספח: מקורות הנתונים ושיטת החישוב", "למרצה. כל הנתונים נמשכו ב-15.12.2026.");
  by = kit.table(s, ["נושא", "סוג", "מקור / שיטה"], [
    ["תשואה, תנודתיות, ירידה, מתאם, תיקים", "נתוני אמת וחישוב עצמי", "Yahoo Finance, מחירים חודשיים מתואמי דיבידנד: SPY, VT, AGG, VNQ, GLD. תנודתיות = סטיית תקן חודשית × √12. תיקים: איזון חודשי"],
    ["תשואה ריאלית לפי עשור", "נתוני אמת וחישוב עצמי", "מאגר datasets (S&P 500 לפי Shiller), מחיר ודיבידנד ריאליים · נמשך 14.12.2026"],
    ["ת״א 35 מול S&P 500", "נתוני אמת", "Yahoo Finance: TA35.TA, SPY, USDILS=X (מחיר, ללא דיבידנדים)"],
    ["ריבית ואינפלציה", "פרסום רשמי", "בנק ישראל (23.11.2026) ו-Federal Reserve (9.12.2026)"],
    ["דמי ניהול SPY ו-VOO", "פרסום המנפיק", "אתרי State Street ו-Vanguard · 14.12.2026"],
    ["ניכוי במקור לישראלים", "פרסום רשמי", "IRS Table 1 (Rev. May 2023)"],
    ["ריבית דריבית, איזון, DCA בתרגילים", "נוצר בקוד", "חישוב ישיר, הנחות להמחשה"],
  ], { colW: [3.6, 2.4, 6.13], rowH: 0.55, y: 1.45, fontSize: 12 });
  await kit.callout(s, "לא אומת ולכן לא הוצג: שיעורי מס רווח הון בישראל וסף מס העיזבון האמריקאי (האתרים הרלוונטיים לא היו נגישים). יש לבדוק במקור לפני הוראה.", { y: Math.min(by + 0.2, 6.0), h: 0.9, icon: "FaExclamationTriangle", color: C.accent3, fontSize: 14 });

  await kit.save(path.join(__dirname, "../output/lesson05_investor_concepts.pptx"));
  console.log("slides:", pres.slides.length);
})().catch(e => { console.error(e); process.exit(1); });
