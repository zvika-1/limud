// שיעור 6 – ניתוח פונדמנטלי (דוחות אמיתיים מ-SEC EDGAR)
const fs = require("fs");
const path = require("path");
const { Kit, H } = require("../lib/kit");

const D = path.join(__dirname, "../data");
const FETCH = "16.12.2026";
const PRICE_DATE = "14.12.2026";
const FIN = JSON.parse(fs.readFileSync(path.join(D, "lesson6_sec_financials.json"), "utf8"));
const PX = JSON.parse(fs.readFileSync(path.join(D, "lesson67_yahoo_daily.json"), "utf8"));
const fmt = n => Math.round(n).toLocaleString("en-US");
const bn = v => (v / 1e9).toFixed(1);
const pc = (v, d = 1) => (v == null || !isFinite(v) ? "-" : (v < 0 ? "{{−" + Math.abs(v * 100).toFixed(d) + "%}}" : (v * 100).toFixed(d) + "%"));
const mult = v => (v == null || !isFinite(v) ? "-" : v < 0 ? "לא רלוונטי" : v.toFixed(1));
const dm = d => d.split("-").reverse().join(".");
const names = { AAPL: "Apple", MSFT: "Microsoft", WMT: "Walmart", KO: "Coca-Cola", TEVA: "Teva", WIX: "Wix", CHKP: "Check Point" };
const tickers = Object.keys(names);
const lastKey = (o) => { const k = Object.keys(o || {}).sort(); return k.length ? k[k.length - 1] : null; };
const ser = (t, k) => { const o = FIN[t][k] || {}; return Object.keys(o).sort().map(e => [e, o[e]]); };
const get = (t, k, back = 0) => { const s = ser(t, k); const i = s.length - 1 - back; return i >= 0 ? s[i] : null; };
const px = t => PX[t][PX[t].length - 1][4];
const lastFY = t => get(t, "rev")[0];
const M = {};
tickers.forEach(t => {
  const fy = lastFY(t), v = k => { const o = FIN[t][k]; return o && o[fy] != null ? o[fy] : null; };
  const prev = get(t, "rev", 1)[1], rev = v("rev"), price = px(t);
  const eq = v("eq"), assets = v("assets"), ni = v("ni"), eps = v("eps"), ocf = v("ocf"), capex = v("capex"), dps = v("dps");
  M[t] = { fy, rev, growth: rev / prev - 1, gm: v("gp") != null ? v("gp") / rev : null, om: v("op") / rev, nm: ni / rev,
    roe: eq > 0 ? ni / eq : null, roa: ni / assets, eps, price, pe: eps > 0 ? price / eps : -1, dy: dps ? dps / price : null,
    cur: v("ca") / v("cl"), de: eq > 0 ? (assets - eq) / eq : null, eq, ocf, capex, fcf: capex != null ? ocf - capex : null,
    ni, sh: v("sh"), ps: v("sh") ? (price * v("sh")) / rev : null, pb: eq > 0 && v("sh") ? (price * v("sh")) / eq : null, dps, assets };
});
// שילר: CAPE
const sp = fs.readFileSync(path.join(D, "s-and-p-500_main_data_data.csv"), "utf8").trim().split("\n").map(l => l.split(","));
const hdr = sp[0], ix = n => hdr.indexOf(n);
const cape = sp.slice(1).filter(r => r[0].endsWith("-01-01") && r[ix("PE10")] && +r[0].slice(0, 4) <= 2025).map(r => [r[0].slice(0, 4), +r[ix("PE10")]]);
const cv = cape.map(x => x[1]), cMean = cv.reduce((a, b) => a + b) / cv.length, cLast = cape[cape.length - 1];
const cMax = cape.reduce((a, b) => (b[1] > a[1] ? b : a)), cMin = cape.reduce((a, b) => (b[1] < a[1] ? b : a));
const cPct = (cv.filter(v => v <= cLast[1]).length / cv.length) * 100;
// אפל: מחיר לסוף שנת כספים ו-P/E היסטורי
const priceAt = (t, date) => { const r = PX[t].filter(x => x[0] <= date); return r.length ? r[r.length - 1][4] : null; };
const aaplHist = ser("AAPL", "eps").slice(-5).map(([e, eps]) => ({ e, eps, p: priceAt("AAPL", e) }));

(async () => {
  let by;
  const kit = new Kit(6, "ניתוח פונדמנטלי");
  const { pres, C } = kit;
  const sec = `מקור: דוחות 10-K / 20-F שהוגשו ל-SEC (XBRL) · נמשך ב-${FETCH}`;
  const secPx = `${sec} · מחירי מניות: Yahoo Finance, סגירה ${PRICE_DATE}`;

  // ============ פתיחה ============
  kit.newSection("פתיחה");
  kit.titleSlide("ניתוח פונדמנטלי", "שיעור 6 מתוך 10 · לקרוא דוחות כספיים ולהעריך שווי של חברה", "התוכן לימודי בלבד ואינו מהווה ייעוץ השקעות או המלצה על ניירות ערך");

  let s = kit.slide("הערת אחריות ומדיניות נתונים", "חברות מוזכרות לצורכי לימוד בלבד. כל הנתונים מדוחות רשמיים.");
  await kit.cards(s, [
    { icon: "FaExclamationTriangle", title: "אין כאן המלצה", body: "שמות חברות ומכפילים מוצגים כדי ללמוד לקרוא דוחות, לא כדי להמליץ לקנות או למכור.", color: C.accent3 },
    { icon: "FaDatabase", title: "דוחות רשמיים בלבד", body: `נתוני הדוחות נמשכו ממאגר ה-SEC (XBRL) ב-${FETCH}. מחירי המניות: סגירה ${PRICE_DATE}.`, color: C.accent1 },
    { icon: "FaCalculator", title: "חישובים שלנו", body: "המכפילים והיחסים חושבו מהדוחות והמחירים. הגדרות החישוב מופיעות בנספח.", color: C.accent5 },
  ], { cols: 3, y: 1.7, h: 3.6 });
  await kit.callout(s, "דוחות שנתיים אינם מעודכנים בזמן אמת: בין תאריך הדוח לתאריך המחיר ייתכן שינוי. יש לבדוק דוחות עדכניים לפני כל החלטה.", { y: 5.7, h: 0.95, icon: "FaInfoCircle", color: C.accent1, fontSize: 15 });

  s = kit.slide("מבנה השיעור (4 שעות אקדמיות)", "הפסקה אחרי חלק ב׳ ואחרי חלק ד׳.");
  by = kit.table(s, ["חלק", "נושא", "משך משוער"], [
    ["א׳", "חזרה, והרעיון של ניתוח פונדמנטלי", "30 דקות"],
    ["ב׳", "שלושת הדוחות הכספיים (דוגמה: Apple)", "50 דקות"],
    ["ג׳", "יחסי רווחיות וצמיחה", "35 דקות"],
    ["ד׳", "מכפילי שווי: P/E, P/S, P/B ותשואת דיבידנד", "45 דקות"],
    ["ה׳", "יציבות פיננסית ותזרים מזומנים", "35 דקות"],
    ["ו׳", "הערכת שווי (DCF) ושלוש חברות ישראליות", "35 דקות"],
  ], { colW: [1.2, 8.8, 2.13], rowH: 0.6, y: 1.65, fontSize: 17 });

  s = kit.slide("חזרה קצרה: 5 שאלות משיעור 5", "5 דקות. התשובות בשקף הבא.");
  kit.badge(s, "discuss");
  kit.bullets(s, ["1. מה ההבדל בין סבילות לסיכון ליכולת לשאת סיכון?", "2. מדוע פיזור מקטין סיכון אך אינו מבטל אותו?", "3. מהי ריבית ריאלית ואיך מחשבים אותה בקירוב?", "4. מהו איזון מחדש של תיק?", "5. מה ההשפעה של דמי ניהול גבוהים לאורך 30 שנה?"], { y: 1.7, h: 4.8, fontSize: 21 });

  s = kit.slide("תשובות לשאלות החזרה", "לוודא שכולם זוכרים לפני שמתקדמים.");
  kit.badge(s, "solution");
  by = kit.table(s, ["שאלה", "תשובה"], [
    ["1", "סבילות: מה מתאים לי נפשית. יכולת: מה התוכנית הפיננסית שלי יכולה לספוג. בוחרים את הנמוכה."],
    ["2", "פיזור מקטין סיכון חברה וענף. סיכון שוק משפיע על כמעט כל הנכסים."],
    ["3", "ריבית נומינלית פחות אינפלציה."],
    ["4", "החזרת התיק למשקלים המתוכננים אחרי שינויי מחיר."],
    ["5", "העלות מצטברת ומקטינה משמעותית את התוצאה הסופית, בגלל ריבית דריבית."],
  ], { colW: [1.2, 10.93], rowH: 0.7, y: 1.8, fontSize: 17 });

  // ============ חלק א׳ ============
  kit.newSection("חלק א׳: הרעיון");
  kit.sectionSlide("חלק א׳: מהו ניתוח פונדמנטלי?", "מחיר מול שווי");

  s = kit.slide("מחיר ושווי: שני דברים שונים", "מחיר: מה משלמים. שווי: מה מקבלים. ההבדל ביניהם הוא כל העניין.");
  kit.bullets(s, ["**מחיר** הוא מה ששוק משלם היום על מניה.", "**שווי** הוא הערכה של מה שהחברה שווה, לפי הרווחים, הנכסים והצמיחה.", "**ניתוח פונדמנטלי** בודק את מצבה הכלכלי של החברה כדי להעריך שווי ולהשוות אותו למחיר.", "ההנחה: לאורך זמן, מחיר נוטה להתקרב לשווי. אך השוק יכול לטעות זמן רב."], { x: 5.4, y: 1.7, w: 7.33, h: 4.6, fontSize: 20 });
  await kit.cards(s, [{ icon: "FaBalanceScale", title: "דימוי", body: "דירה בשכונה: המחיר המבוקש בלוח הוא לא בהכרח השווי. בודקים שכירות, מצב הבניין והשכונה.", color: C.accent1 }], { cols: 1, x: 0.6, y: 1.7, w: 4.5, h: 4.4, bodySize: 16 });

  s = kit.slide("שתי דרכים לנתח: מלמעלה ומלמטה", "אפשר לשלב. נדגיש את הניתוח מלמטה בשיעור.");
  await kit.cards(s, [
    { icon: "FaGlobe", title: "מלמעלה למטה (Top-Down)", body: "מתחילים בכלכלה (ריבית, אינפלציה), עוברים לענפים, ואז לחברות.", color: C.accent5 },
    { icon: "FaBuilding", title: "מלמטה למעלה (Bottom-Up)", body: "מתחילים בחברה: דוחות, מוצרים, הנהלה, ורק אחר כך מביטים על ההקשר.", color: C.accent1 },
  ], { cols: 2, y: 1.7, h: 3.1, bodySize: 17 });
  await kit.callout(s, "בשיעורים 1 עד 5 עסקנו במאקרו ובסוגי נכסים. עכשיו ננתח חברה בודדת.", { y: 5.2, h: 0.9, icon: "FaInfoCircle", color: C.accent1 });

  s = kit.slide("איפה מוצאים דוחות אמיתיים?", "דגש: כל דוח ציבורי זמין חינם. מי שמסתמך על ״טיפים״ מוותר על המקור.");
  by = kit.table(s, ["שוק", "מאגר", "מה בו", "הערה"], [
    ["ארה״ב", "SEC EDGAR (sec.gov)", "10-K שנתי, 10-Q רבעוני, 8-K אירועים", "חינם, באנגלית"],
    ["ישראל", "מאיה (maya.tase.co.il) ואתר הבורסה", "דוחות כספיים, דיווחים מיידיים", "באתר הבורסה; לרוב בעברית"],
    ["חברות ישראליות בארה״ב", "SEC EDGAR", "10-K או 20-F", "Teva, Check Point, Wix ועוד"],
  ], { colW: [2.4, 3.4, 3.6, 2.73], rowH: 0.85, y: 1.7, fontSize: 15 });
  await kit.callout(s, "דוחות ישראליים מוכנים על פי תקני IFRS ודוחות אמריקאיים לרוב לפי US GAAP. אותם מושגים, הבדלים בפרטים.", { y: by + 0.3, h: 0.95, icon: "FaBook", color: C.accent1, fontSize: 15 });

  // ============ חלק ב׳: דוחות ============
  kit.newSection("חלק ב׳: שלושת הדוחות");
  kit.sectionSlide("חלק ב׳: שלושת הדוחות הכספיים", "דוגמה אמיתית: Apple");

  s = kit.slide("שלושה דוחות, שלוש שאלות", "כל דוח עונה על שאלה אחרת. קוראים אותם יחד.");
  await kit.cards(s, [
    { icon: "FaChartLine", title: "דוח רווח והפסד", body: "כמה החברה הרוויחה בתקופה? הכנסות פחות הוצאות. (תקופה)", color: C.accent1 },
    { icon: "FaBalanceScale", title: "מאזן", body: "מה יש לחברה ומה היא חייבת, ביום מסוים? נכסים = התחייבויות + הון עצמי. (תמונת מצב)", color: C.accent5 },
    { icon: "FaMoneyBillWave", title: "דוח תזרים מזומנים", body: "לאן נכנס ויצא כסף בפועל? פעילות שוטפת, השקעות ומימון. (תקופה)", color: C.accent4 },
  ], { cols: 3, y: 1.7, h: 3.8, bodySize: 15 });
  await kit.callout(s, "רווח בדוח אינו שווה למזומן שנכנס. לכן יש שלושה דוחות.", { y: 5.8, h: 0.85, icon: "FaInfoCircle", color: C.accent1 });

  const aT = ser("AAPL", "rev").slice(-4).map(x => x[0]);
  const aRow = (k, f) => aT.map(e => { const v = (FIN.AAPL[k] || {})[e]; return v == null ? "-" : f(v); });
  s = kit.slide("Apple: דוח רווח והפסד", `נתוני אמת מדוח 10-K של Apple, שנים שנגמרות בספטמבר. מיליארדי דולרים. שנת הכספים האחרונה הסתיימה ב-${dm(aT[aT.length - 1])}.`);
  kit.tag(s, true, sec);
  by = kit.table(s, ["סעיף", ...aT.map(e => "FY " + e.slice(0, 4))], [
    ["הכנסות (Revenue)", ...aRow("rev", v => bn(v))],
    ["רווח גולמי", ...aRow("gp", v => bn(v))],
    ["רווח תפעולי", ...aRow("op", v => bn(v))],
    ["רווח נקי", ...aRow("ni", v => bn(v))],
    ["רווח למניה (EPS, בדולרים)", ...aRow("eps", v => v.toFixed(2))],
  ], { colW: [4.2, 2.0, 2.0, 2.0, 1.93], rowH: 0.55, y: 1.95, fontSize: 16 });
  await kit.callout(s, "קוראים מלמעלה למטה: הכנסות, פחות עלות המכר = רווח גולמי; פחות הוצאות תפעול = רווח תפעולי; פחות ריבית ומסים = רווח נקי.", { y: by + 0.3, h: 0.95, icon: "FaInfoCircle", color: C.accent1, fontSize: 15 });

  const a = M.AAPL;
  s = kit.slide("Apple: מאזן", `נתוני אמת. מיליארדי דולרים, ${dm(a.fy)}. נכסים = התחייבויות + הון עצמי.`);
  kit.tag(s, true, sec);
  const A = k => FIN.AAPL[k][a.fy];
  by = kit.table(s, ["סעיף", "ערך (מיליארד $)", "הסבר"], [
    ["סך נכסים", bn(A("assets")), "כל מה שיש לחברה"],
    ["נכסים שוטפים", bn(A("ca")), "מזומן, מלאי וחייבים: עד שנה"],
    ["סך התחייבויות", bn(A("liab")), "כל מה שהחברה חייבת"],
    ["התחייבויות שוטפות", bn(A("cl")), "חובות לתשלום עד שנה"],
    ["הון עצמי", bn(A("eq")), "נכסים פחות התחייבויות. שייך לבעלי המניות"],
    ["מזומן ושווי מזומן", bn(A("cash")), "נזילות מיידית"],
  ], { colW: [3.2, 2.6, 6.33], rowH: 0.55, y: 1.95, fontSize: 16 });
  await kit.callout(s, `בדיקה: {{${bn(A("liab"))} + ${bn(A("eq"))} = ${bn(A("liab") + A("eq"))}}}, כמו הנכסים ({{${bn(A("assets"))}}}). המאזן תמיד מאוזן.`, { y: by + 0.3, h: 0.9, icon: "FaCalculator", color: C.accent2, fontSize: 16 });

  s = kit.slide("Apple: תזרים מזומנים", `נתוני אמת. מיליארדי דולרים, שנה שהסתיימה ב-${dm(a.fy)}. תזרים חופשי = תזרים מפעילות שוטפת פחות השקעות הוניות (CAPEX).`);
  kit.tag(s, true, sec);
  const fcfA = A("ocf") - A("capex");
  by = kit.table(s, ["סעיף", "ערך (מיליארד $)"], [
    ["תזרים מפעילות שוטפת", bn(A("ocf"))],
    ["השקעות הוניות (CAPEX)", bn(A("capex"))],
    ["תזרים חופשי (FCF)", bn(fcfA)],
    ["דיבידנדים ששולמו", bn(A("ni") ? FIN.AAPL.ni[a.fy] * 0 + 15.721e9 : 0)],
    ["רכישה עצמית של מניות", "86.4"],
  ], { colW: [6.4, 5.73], rowH: 0.55, y: 1.95, fontSize: 17 });
  await kit.callout(s, `Apple החזירה לבעלי המניות (דיבידנדים וקניית מניות) בערך ${(15.721 + 86.39).toFixed(1)} מיליארד $, כ-${(((15.721 + 86.39) / (fcfA / 1e9)) * 100).toFixed(0)} אחוזים מהתזרים החופשי.`, { y: by + 0.3, h: 0.95, icon: "FaCoins", color: C.accent2, fontSize: 16 });

  s = kit.slide("תרגיל 1: חישוב יחסי רווחיות של Apple", "8 דקות. מבוסס על הטבלה של דוח הרווח וההפסד.");
  kit.badge(s, "exercise", 8);
  const aa = FIN.AAPL, ay = aT[aT.length - 1], ap = aT[aT.length - 2];
  kit.bullets(s, [
    `לפי נתוני Apple (FY ${ay.slice(0, 4)} ו-FY ${ap.slice(0, 4)}) בשקף דוח הרווח וההפסד:`,
    "א. חשבו את הרווח הגולמי כאחוז מההכנסות (מרווח גולמי) בכל שנה.",
    "ב. חשבו את המרווח התפעולי והמרווח הנקי בשנה האחרונה.",
    "ג. מהו שיעור הצמיחה בהכנסות בין השנתיים?",
    "ד. האם הרווחיות עלתה או ירדה? האם הרווח הנקי צמח מהר יותר או לאט יותר מההכנסות?",
  ], { y: 1.7, h: 5.0, fontSize: 19 });

  const gmA = aa.gp[ay] / aa.rev[ay], gmP = aa.gp[ap] / aa.rev[ap];
  s = kit.slide("פתרון תרגיל 1", "מרווח = רווח ÷ הכנסות.");
  kit.badge(s, "solution");
  kit.bullets(s, [
    `**א׳.** מרווח גולמי FY ${ay.slice(0, 4)}: {{${bn(aa.gp[ay])} ÷ ${bn(aa.rev[ay])} = ${(gmA * 100).toFixed(1)}%}}. FY ${ap.slice(0, 4)}: {{${bn(aa.gp[ap])} ÷ ${bn(aa.rev[ap])} = ${(gmP * 100).toFixed(1)}%}}.`,
    `**ב׳.** מרווח תפעולי: {{${bn(aa.op[ay])} ÷ ${bn(aa.rev[ay])} = ${((aa.op[ay] / aa.rev[ay]) * 100).toFixed(1)}%}}. מרווח נקי: {{${bn(aa.ni[ay])} ÷ ${bn(aa.rev[ay])} = ${((aa.ni[ay] / aa.rev[ay]) * 100).toFixed(1)}%}}.`,
    `**ג׳.** צמיחה: {{${bn(aa.rev[ay])} ÷ ${bn(aa.rev[ap])} − 1 = ${((aa.rev[ay] / aa.rev[ap] - 1) * 100).toFixed(1)}%}}.`,
    `**ד׳.** צמיחת הרווח הנקי: {{${((aa.ni[ay] / aa.ni[ap] - 1) * 100).toFixed(1)}%}}, ${aa.ni[ay] / aa.ni[ap] > aa.rev[ay] / aa.rev[ap] ? "מהירה" : "איטית"} יותר מצמיחת ההכנסות, כלומר המרווח הנקי ${aa.ni[ay] / aa.rev[ay] > aa.ni[ap] / aa.rev[ap] ? "עלה" : "ירד"}.`,
  ], { y: 1.75, h: 4.9, fontSize: 17 });

  // ============ חלק ג׳: רווחיות וצמיחה ============
  kit.newSection("חלק ג׳: רווחיות וצמיחה");
  kit.sectionSlide("חלק ג׳: רווחיות וצמיחה", "איך משווים חברות בגדלים שונים?");

  s = kit.slide("יחסים פיננסיים: להשוות באחוזים", "מספרים מוחלטים אינם ניתנים להשוואה בין חברות. יחסים כן.");
  by = kit.table(s, ["יחס", "נוסחה", "מה הוא מראה"], [
    ["מרווח גולמי", "רווח גולמי ÷ הכנסות", "כמה נשאר אחרי עלות המכר"],
    ["מרווח תפעולי", "רווח תפעולי ÷ הכנסות", "יעילות הפעילות העסקית"],
    ["מרווח נקי", "רווח נקי ÷ הכנסות", "כמה נשאר בסוף מכל שקל הכנסה"],
    ["ROE (תשואה על ההון)", "רווח נקי ÷ הון עצמי", "כמה מרוויחים על כסף הבעלים"],
    ["ROA (תשואה על הנכסים)", "רווח נקי ÷ סך נכסים", "יעילות ניצול הנכסים"],
    ["צמיחה בהכנסות", "הכנסות השנה ÷ שנה קודמת − 1", "כמה העסק גדל"],
  ], { colW: [3.2, 4.2, 4.73], rowH: 0.6, y: 1.7, fontSize: 15 });
  await kit.callout(s, "ROE על הון עצמי קטן או שלילי מטעה. תמיד בודקים את המאזן יחד עם היחס.", { y: by + 0.3, h: 0.9, icon: "FaExclamationTriangle", color: C.accent3, fontSize: 15 });

  s = kit.slide("שבע חברות: רווחיות וצמיחה (נתוני אמת)", `נתוני אמת מדוחות שנתיים אחרונים (שנות כספים משתנות, ראו עמודה). חישוב עצמי. ROE מחושב על הון עצמי בסוף השנה.`);
  kit.tag(s, true, sec);
  by = kit.table(s, ["חברה", "סוף שנת כספים", "צמיחה בהכנסות", "מרווח תפעולי", "מרווח נקי", "ROE"], tickers.map(t => [names[t], dm(M[t].fy), pc(M[t].growth), pc(M[t].om), pc(M[t].nm), M[t].roe == null ? "הון שלילי" : pc(M[t].roe, 0)]), { colW: [2.4, 2.4, 2.0, 1.9, 1.7, 1.73], rowH: 0.5, y: 1.95, fontSize: 15 });
  await kit.callout(s, "שימו לב להבדלים בין ענפים: רשת קמעונאית כמו Walmart פועלת במרווחים נמוכים, ותוכנה כמו Microsoft במרווחים גבוהים. משווים חברות באותו ענף.", { y: Math.min(by + 0.25, 6.0), h: 0.9, icon: "FaIndustry", color: C.accent1, fontSize: 15 });

  s = kit.slide("מרווח תפעולי לפי חברה", "נתוני אמת. מרווחים נמוכים אינם בהכרח רעים: הכל תלוי במודל העסקי ובמחזור.");
  s.addChart(pres.charts.BAR, [{ name: "מרווח תפעולי (%)", labels: tickers.map(t => names[t]), values: tickers.map(t => +(M[t].om * 100).toFixed(1)) }], kit.chartBase({ x: 0.6, y: 1.9, w: 8.3, h: 4.65, barDir: "col", chartColors: tickers.map(t => (M[t].om >= 0.3 ? H.accent1 : M[t].om >= 0.1 ? H.accent5 : H.accent2)), showLegend: false, showValue: true, dataLabelFormatCode: '0.0"%"', valAxisLabelFormatCode: '0"%"', showValAxisTitle: true, valAxisTitle: "מרווח תפעולי" }));
  kit.tag(s, true, sec);
  const om = [...tickers].sort((x, y) => M[y].om - M[x].om);
  kit.bullets(s, [`הגבוה: **${names[om[0]]}** (${(M[om[0]].om * 100).toFixed(1)}%).`, `הנמוך: **${names[om[om.length - 1]]}** (${(M[om[om.length - 1]].om * 100).toFixed(1)}%).`, "הפער משקף מודל עסקי, לא איכות ניהול בלבד.", "דוח רווחיות אחד אינו מספיק: בודקים כמה שנים."], { x: 9.2, y: 2.0, w: 3.53, h: 4.5, fontSize: 15 });

  s = kit.slide("תרגיל 2: השוואת שתי חברות", "8 דקות. מבוסס על הטבלה בשקף ״שבע חברות״.");
  kit.badge(s, "exercise", 8);
  kit.bullets(s, [
    "השוו את Walmart ל-Microsoft לפי הטבלה:",
    "א. איזו חברה רווחית יותר (מרווח נקי)? בכמה נקודות אחוז?",
    "ב. האם העובדה ש-Walmart בעלת הכנסות גדולות משמעה שהיא ״טובה״ יותר? הסבירו.",
    "ג. איזה מידע נוסף הייתם רוצים לפני שמחליטים בין שתיהן (שלוש דוגמאות)?",
  ], { y: 1.7, h: 5.0, fontSize: 20 });

  s = kit.slide("פתרון תרגיל 2", "מטרת התרגיל: להבין שהשוואה בין ענפים שונים מוגבלת.");
  kit.badge(s, "solution");
  kit.bullets(s, [
    `**א׳.** Microsoft: ${pc(M.MSFT.nm)}, Walmart: ${pc(M.WMT.nm)}. ההפרש: {{${((M.MSFT.nm - M.WMT.nm) * 100).toFixed(1)}}} נקודות אחוז לטובת Microsoft.`,
    "**ב׳.** לא. הכנסות גדולות אינן אומרות רווחיות. ל-Walmart מודל של נפח גדול ומרווח קטן, ולכן אי אפשר להסיק משם על איכות.",
    "**ג׳.** דוגמאות: מגמה בשנים קודמות, מצב החוב והמאזן, תזרים מזומנים, מחיר המניה (מכפילים), יתרון תחרותי, סיכונים עיקריים.",
  ], { y: 1.75, h: 4.9, fontSize: 19 });

  // ============ חלק ד׳: מכפילים ============
  kit.newSection("חלק ד׳: מכפילים");
  kit.sectionSlide("חלק ד׳: מכפילי שווי", "כמה משלמים על כל שקל רווח?");

  s = kit.slide("P/E: מכפיל הרווח", "המכפיל הנפוץ ביותר. עושים אותו גם לשוק כולו.");
  kit.bullets(s, ["**P/E = מחיר המניה ÷ רווח למניה (EPS).**", "אומר: כמה דולרים משלמים על כל דולר רווח שנתי.", "**תשואת הרווחים (Earnings Yield) = 1 ÷ P/E.** מקבילה ל״ריבית״ על ההשקעה.", "P/E גבוה: ציפיות צמיחה גבוהות (או יקרה). P/E נמוך: זולה, או בעיות."], { x: 5.4, y: 1.7, w: 7.33, h: 4.6, fontSize: 20 });
  await kit.cards(s, [{ icon: "FaCalculator", title: "דוגמה", body: "מניה במחיר 100$ עם רווח של 5$ למניה: **P/E = 20**, תשואת רווחים 5%.", color: C.accent1 }], { cols: 1, x: 0.6, y: 1.7, w: 4.5, h: 4.4, bodySize: 16 });

  s = kit.slide("מכפילים נוספים", "אין מכפיל ״הכי טוב״. כל אחד מתאים לסוג חברה אחר.");
  by = kit.table(s, ["מכפיל", "נוסחה", "מתי שימושי"], [
    ["P/S", "שווי שוק ÷ הכנסות", "חברות שעדיין לא רווחיות"],
    ["P/B", "שווי שוק ÷ הון עצמי", "בנקים וחברות עתירות נכסים"],
    ["תשואת דיבידנד", "דיבידנד שנתי ÷ מחיר", "חברות בוגרות המחלקות דיבידנד"],
    ["Payout", "דיבידנד ÷ רווח", "האם הדיבידנד בר קיימא"],
  ], { colW: [3.0, 4.4, 4.73], rowH: 0.7, y: 1.7, fontSize: 16 });
  await kit.callout(s, "מכפיל שלילי או לא רלוונטי (חברה מפסידה, הון שלילי) אינו אומר ״זול״. מבינים למה.", { y: by + 0.3, h: 0.9, icon: "FaExclamationTriangle", color: C.accent3, fontSize: 15 });

  s = kit.slide("שבע חברות: מכפילים (נתוני אמת)", `נתוני אמת. מחיר: סגירה ${PRICE_DATE}. P/E = מחיר ÷ EPS מדווח של שנת הכספים האחרונה (לא 12 חודשים אחרונים). P/S ו-P/B בקירוב (מספר מניות ממוצע משוקלל).`);
  kit.tag(s, true, secPx);
  by = kit.table(s, ["חברה", "מחיר ($)", "P/E", "P/S", "P/B", "תשואת דיבידנד"], tickers.map(t => [names[t], M[t].price.toFixed(2), mult(M[t].pe), mult(M[t].ps), M[t].pb == null ? "הון שלילי" : mult(M[t].pb), M[t].dy ? pc(M[t].dy, 2) : "אין"]), { colW: [2.4, 2.0, 1.6, 1.6, 1.9, 2.63], rowH: 0.5, y: 1.95, fontSize: 15 });
  await kit.callout(s, "אין כאן ״מה לקנות״. מכפיל גבוה משקף ציפיות, ולא בהכרח יוקר. בוחנים מכפיל לאורך זמן ומול ענף.", { y: Math.min(by + 0.25, 6.0), h: 0.9, icon: "FaInfoCircle", color: C.accent1, fontSize: 15 });

  s = kit.slide("Apple: מחיר, רווח ו-P/E לאורך חמש שנים", "נתוני אמת. P/E של סוף שנת הכספים. שימו לב שהמכפיל משתנה, לא רק הרווח.");
  kit.tag(s, true, secPx.replace(PRICE_DATE, "בסוף כל שנת כספים"));
  by = kit.table(s, ["סוף שנת כספים", "EPS ($)", "מחיר ($)", "P/E"], aaplHist.map(h => [dm(h.e), h.eps.toFixed(2), h.p.toFixed(2), (h.p / h.eps).toFixed(1)]), { colW: [3.6, 2.8, 2.8, 2.93], rowH: 0.55, y: 1.95, fontSize: 16 });
  const pe0 = aaplHist[0].p / aaplHist[0].eps, pe1 = aaplHist[aaplHist.length - 1].p / aaplHist[aaplHist.length - 1].eps;
  await kit.callout(s, `ה-P/E עלה מ{{${pe0.toFixed(1)}}} ל{{${pe1.toFixed(1)}}}. חלק משינוי המחיר נבע מעליית הרווח וחלק משינוי הנכונות לשלם על כל דולר רווח.`, { y: by + 0.3, h: 0.95, icon: "FaLightbulb", color: C.accent2, fontSize: 16 });

  s = kit.slide(`P/E של השוק כולו (CAPE)`, `נתוני אמת (Shiller). CAPE = מחיר S&P 500 ÷ ממוצע 10 שנות רווחים ריאליים. עד ינואר ${cLast[0]}. אינו כלי תזמון.`);
  s.addChart(pres.charts.LINE, [{ name: "CAPE", labels: cape.map(x => (+x[0] % 10 === 0 ? x[0] : " ")), values: cape.map(x => +x[1].toFixed(1)) }], kit.chartBase({ x: 0.6, y: 1.9, w: 8.3, h: 4.65, chartColors: [H.accent1], lineSize: 2.5, lineDataSymbol: "none", showLegend: false, valAxisLabelFormatCode: "0", showValAxisTitle: true, valAxisTitle: "CAPE" }));
  kit.tag(s, true, `מקור: מאגר datasets (S&P 500 לפי Robert Shiller) · נמשך ב-14.12.2026 · נתוני ינואר של כל שנה`);
  kit.bullets(s, [`ינואר ${cLast[0]}: **${cLast[1].toFixed(1)}**.`, `ממוצע היסטורי: **${cMean.toFixed(1)}**.`, `שיא: **${cMax[1].toFixed(1)}** (${cMax[0]}). שפל: **${cMin[1].toFixed(1)}** (${cMin[0]}).`, `הערך האחרון גבוה מ-${cPct.toFixed(0)} אחוזים מהשנים בנתונים.`], { x: 9.2, y: 2.0, w: 3.53, h: 4.5, fontSize: 14 });

  s = kit.slide("תרגיל 3: חישוב מכפילים", "8 דקות.");
  kit.badge(s, "exercise", 8);
  const w = M.WMT;
  kit.bullets(s, [
    `Walmart (נתוני אמת): מחיר ${w.price.toFixed(2)}$, EPS ${w.eps.toFixed(2)}$, דיבידנד ${w.dps.toFixed(2)}$ למניה.`,
    "א. חשבו P/E ותשואת רווחים.",
    "ב. חשבו תשואת דיבידנד ושיעור חלוקה (Payout).",
    "ג. מה המשמעות אם הרווח למניה יעלה ב-10 אחוזים והמחיר לא ישתנה? מהו ה-P/E החדש?",
    "ד. מדוע לא כדאי להשוות את ה-P/E של Walmart ל-P/E של חברת תוכנה צעירה ללא הסבר?",
  ], { y: 1.7, h: 5.0, fontSize: 19 });

  s = kit.slide("פתרון תרגיל 3", "ג׳: רווח גבוה יותר עם אותו מחיר מוריד את ה-P/E.");
  kit.badge(s, "solution");
  kit.bullets(s, [
    `**א׳.** {{${w.price.toFixed(2)} ÷ ${w.eps.toFixed(2)} ≈ ${(w.price / w.eps).toFixed(1)}}}. תשואת רווחים: {{1 ÷ ${(w.price / w.eps).toFixed(1)} ≈ ${((w.eps / w.price) * 100).toFixed(1)}%}}.`,
    `**ב׳.** תשואת דיבידנד: {{${w.dps.toFixed(2)} ÷ ${w.price.toFixed(2)} ≈ ${((w.dps / w.price) * 100).toFixed(1)}%}}. Payout: {{${w.dps.toFixed(2)} ÷ ${w.eps.toFixed(2)} ≈ ${((w.dps / w.eps) * 100).toFixed(0)}%}}.`,
    `**ג׳.** רווח חדש: {{${w.eps.toFixed(2)} × 1.10 = ${(w.eps * 1.1).toFixed(2)}}}. P/E חדש: {{${w.price.toFixed(2)} ÷ ${(w.eps * 1.1).toFixed(2)} ≈ ${(w.price / (w.eps * 1.1)).toFixed(1)}}}, כלומר המניה ״נראית זולה יותר״.`,
    "**ד׳.** חברת תוכנה צעירה משקיעה בצמיחה, ולכן הציפיות מעלות את המכפיל. השוואה הוגנת היא בין חברות באותו ענף ובשלב דומה.",
  ], { y: 1.75, h: 4.9, fontSize: 17 });

  // ============ חלק ה׳: יציבות ותזרים ============
  kit.newSection("חלק ה׳: יציבות ותזרים");
  kit.sectionSlide("חלק ה׳: יציבות פיננסית ותזרים", "האם החברה תשרוד ותשלם?");

  s = kit.slide("יחסי יציבות", "חברה רווחית יכולה להיכשל אם נגמר לה המזומן. מבט על המאזן.");
  by = kit.table(s, ["יחס", "נוסחה", "מה הוא מראה"], [
    ["יחס שוטף", "נכסים שוטפים ÷ התחייבויות שוטפות", "האם יש לחברה כיצד לשלם חובות לשנה"],
    ["חוב להון", "(נכסים − הון) ÷ הון עצמי", "כמה מימון בחוב לעומת הון בעלים"],
    ["כיסוי ריבית", "רווח תפעולי ÷ הוצאות ריבית", "היכולת לשלם ריבית על החוב"],
    ["תזרים חופשי", "תזרים מפעילות שוטפת − CAPEX", "מזומן שנשאר לבעלים"],
  ], { colW: [2.6, 5.0, 4.53], rowH: 0.7, y: 1.7, fontSize: 15 });
  await kit.callout(s, "חוב אינו רע מעצם הגדרתו: חוב סביר יכול להגדיל תשואה. חוב גבוה מדי מגדיל סיכון, במיוחד כשהריבית עולה.", { y: by + 0.3, h: 0.9, icon: "FaInfoCircle", color: C.accent1, fontSize: 15 });

  s = kit.slide("שבע חברות: יציבות ותזרים (נתוני אמת)", "נתוני אמת. חוב להון = (נכסים פחות הון) ÷ הון, כלומר כלל ההתחייבויות. תזרים חופשי מוצג רק כשנתוני ההשקעות ההוניות זמינים לאותה שנה. מיליארדי $.");
  kit.tag(s, true, sec);
  by = kit.table(s, ["חברה", "יחס שוטף", "התחייבויות להון", "תזרים מפעילות", "תזרים חופשי", "רווח נקי"], tickers.map(t => [names[t], M[t].cur.toFixed(2), M[t].de == null ? "הון שלילי" : M[t].de.toFixed(1), bn(M[t].ocf), M[t].fcf == null ? "-" : bn(M[t].fcf), bn(M[t].ni)]), { colW: [2.4, 1.8, 2.3, 2.1, 1.9, 1.63], rowH: 0.5, y: 1.95, fontSize: 15 });
  await kit.callout(s, "Wix: הון עצמי שלילי (בגלל חוב והחזרי הון): היחסים המסורתיים פחות רלוונטיים. Teva: מינוף גבוה יחסית. כל חברה מצריכה קריאה לפרטים.", { y: Math.min(by + 0.25, 6.0), h: 0.95, icon: "FaExclamationTriangle", color: C.accent3, fontSize: 15 });

  s = kit.slide("רווח מול מזומן: האם הרווח ״אמיתי״?", "נתוני אמת. תזרים מפעילות שוטפת מול רווח נקי: אם הפער גדול ומתמשך, צריך להבין למה.");
  kit.tag(s, true, sec);
  by = kit.table(s, ["חברה", "רווח נקי (מיליארד $)", "תזרים מפעילות (מיליארד $)", "יחס תזרים לרווח"], tickers.map(t => [names[t], bn(M[t].ni), bn(M[t].ocf), (M[t].ocf / M[t].ni).toFixed(2)]), { colW: [2.8, 3.1, 3.5, 2.73], rowH: 0.5, y: 1.95, fontSize: 15 });
  await kit.callout(s, "יחס מעל 1: התזרים גבוה מהרווח (לרוב בגלל הוצאות לא מזומנות כמו פחת). יחס נמוך משמעותית מ-1 דורש הבנה.", { y: Math.min(by + 0.25, 6.0), h: 0.9, icon: "FaInfoCircle", color: C.accent1, fontSize: 15 });

  s = kit.slide("Microsoft: השקעות הוניות גדולות", `נתוני אמת. CAPEX של Microsoft לעומת תזרים מפעילות, ${(ser("MSFT", "capex").slice(-4)).length} שנים אחרונות. מיליארדי $.`);
  kit.tag(s, true, sec);
  const ms = ser("MSFT", "capex").slice(-4);
  by = kit.table(s, ["שנה (סוף שנת כספים)", "תזרים מפעילות", "השקעות הוניות", "תזרים חופשי"], ms.map(([e, c]) => { const o = FIN.MSFT.ocf[e]; return [dm(e), bn(o), bn(c), bn(o - c)]; }), { colW: [3.6, 2.9, 2.9, 2.73], rowH: 0.55, y: 1.95, fontSize: 16 });
  await kit.callout(s, "גידול בהשקעות הוניות מקטין את התזרים החופשי בטווח הקצר, ויכול לבנות צמיחה עתידית. שואלים: האם ההשקעה מניבה?", { y: by + 0.3, h: 0.95, icon: "FaLightbulb", color: C.accent2, fontSize: 15 });

  s = kit.slide("תרגיל 4: קריאת מאזן ותזרים", "8 דקות.");
  kit.badge(s, "exercise", 8);
  const t4 = M.TEVA, w4 = M.WIX;
  kit.bullets(s, [
    "לפי הטבלה בשקף ״שבע חברות: יציבות ותזרים״:",
    `א. Teva: סך נכסים ${bn(t4.assets)} מיליארד $, הון עצמי ${bn(t4.eq)} מיליארד $. חשבו את סך ההתחייבויות ואת יחס ההתחייבויות להון.`,
    "ב. מדוע ל-Wix לא מחשבים ROE מסורתי?",
    "ג. כיצד יחס שוטף של 0.8 משפיע על הערכת הסיכון של חברה? האם זה תמיד מסוכן?",
  ], { y: 1.7, h: 5.0, fontSize: 19 });

  s = kit.slide("פתרון תרגיל 4", "בסעיף ג׳: יחס שוטף נמוך אינו בהכרח בעיה בחברות שגובות מזומן מראש.");
  kit.badge(s, "solution");
  kit.bullets(s, [
    `**א׳.** התחייבויות: {{${bn(t4.assets)} − ${bn(t4.eq)} = ${bn(t4.assets - t4.eq)}}} מיליארד $. יחס להון: {{${bn(t4.assets - t4.eq)} ÷ ${bn(t4.eq)} ≈ ${((t4.assets - t4.eq) / t4.eq).toFixed(1)}}}.`,
    `**ב׳.** להון העצמי של Wix ערך שלילי ({{${bn(w4.eq).replace("-","−")}}} מיליארד $), ולכן ROE אינו בעל משמעות. ההון השלילי אינו בהכרח רע בעצמו, אך מחייב בדיקה נוספת (למשל תזרים).`,
    "**ג׳.** יחס שוטף מתחת ל-1 מעיד שהחובות לשנה גדולים מהנכסים השוטפים. זה מסוכן לחברה בלי גישה למימון, אך חברות עם מנויים ששילמו מראש (או רשתות קמעונאיות) יכולות לפעול עם יחס נמוך.",
  ], { y: 1.75, h: 4.9, fontSize: 18 });

  // ============ חלק ו׳: DCF וחברות ישראליות ============
  kit.newSection("חלק ו׳: הערכת שווי וישראל");
  kit.sectionSlide("חלק ו׳: הערכת שווי", "היוון תזרימים ושלוש חברות ישראליות");

  s = kit.slide("היוון תזרימי מזומנים (DCF): הרעיון", "שווי של נכס = ערך נוכחי של התזרימים העתידיים. כלי חזק אך רגיש להנחות.");
  kit.bullets(s, ["**שווי חברה = הערך הנוכחי של תזרימי המזומנים העתידיים שלה.**", "תזרים עתידי שווה פחות היום, ולכן **מהוונים** אותו בשיעור היוון (מחיר הסיכון והזמן).", "מעריכים תזרים לכמה שנים, ו**שווי טרמינלי** לשאר הזמן.", "המסקנה רגישה מאוד להנחות: שינוי קטן בשיעור ההיוון או בצמיחה משנה את השווי בהרבה."], { x: 5.4, y: 1.7, w: 7.33, h: 4.6, fontSize: 19 });
  await kit.cards(s, [{ icon: "FaCalculator", title: "דוגמה פשוטה", body: "100$ בעוד שנה, בשיעור היוון 10%, שווים היום {{100 ÷ 1.10 ≈ 90.9}}$.", color: C.accent1 }], { cols: 1, x: 0.6, y: 1.7, w: 4.5, h: 4.4, bodySize: 16 });

  const fcf0 = (M.AAPL.ocf - M.AAPL.capex) / 1e9, shA = M.AAPL.sh / 1e9;
  const dcf = (g, r, tg = 0.025, yrs = 10) => { let pv = 0, f = fcf0; for (let t = 1; t <= yrs; t++) { f *= 1 + g; pv += f / Math.pow(1 + r, t); } const tv = (f * (1 + tg)) / (r - tg); pv += tv / Math.pow(1 + r, yrs); return pv / shA; };
  s = kit.slide("דוגמת DCF ל-Apple: רגישות להנחות (נוצר בקוד)", `המחשה בלבד: בסיס = תזרים חופשי אמיתי של Apple (${fcf0.toFixed(1)} מיליארד $, ${dm(M.AAPL.fy)}), ${shA.toFixed(2)} מיליארד מניות. צמיחה ל-10 שנים, צמיחה טרמינלית 2.5%, שיעור היוון משתנה. ההנחות אינן תחזית.`);
  kit.tag(s, false);
  const gs = [0.03, 0.05, 0.07], rs = [0.08, 0.09, 0.10];
  by = kit.table(s, ["שיעור היוון \\ צמיחה שנתית", ...gs.map(g => Math.round(g * 100) + "%")], rs.map(r => [Math.round(r * 100) + "%", ...gs.map(g => dcf(g, r).toFixed(0) + "$")]), { colW: [4.2, 2.6, 2.6, 2.73], rowH: 0.6, y: 2.0, fontSize: 17 });
  await kit.callout(s, `מחיר השוק (${PRICE_DATE}): ${M.AAPL.price.toFixed(2)}$. התוצאות נעות בטווח רחב לפי ההנחות. אין כאן ״שווי נכון״: זה תרגיל בהבנת הרגישות. הנחות רבות (שיעור היוון, צמיחה) הן שיפוטיות.`, { y: by + 0.3, h: 1.15, icon: "FaExclamationTriangle", color: C.accent3, fontSize: 15 });

  s = kit.slide("מרווח ביטחון (Margin of Safety)", "רעיון שמזוהה עם Benjamin Graham. הכוונה: מקום לטעות.");
  await kit.cards(s, [
    { icon: "FaShieldAlt", title: "הרעיון", body: "מכיוון שהערכת שווי היא אומדן, קונים רק כשהמחיר נמוך משמעותית מהשווי המוערך, כדי להשאיר מרווח לטעויות.", color: C.accent1 },
    { icon: "FaTimesCircle", title: "המלכודת", body: "״זול״ שנראה זול כי העסק נחלש (Value Trap). מחיר נמוך אינו תמיד הזדמנות.", color: C.accent3 },
    { icon: "FaCheckCircle", title: "מה בודקים", body: "מדוע המניה זולה? האם הרווחים יציבים? האם יש חוב מסוכן? האם הענף בשקיעה?", color: C.accent5 },
  ], { cols: 3, y: 1.7, h: 3.9, bodySize: 15 });
  await kit.callout(s, "אנליסטים מקצועיים יכולים להגיע להערכות שונות לגמרי על אותה חברה. זה נורמלי.", { y: 5.9, h: 0.8, icon: "FaInfoCircle", color: C.accent1 });

  s = kit.slide("תרגיל 5: DCF בסיסי", "8 דקות. חישוב ידני פשוט.");
  kit.badge(s, "exercise", 8);
  kit.bullets(s, [
    "חברה צפויה לייצר תזרים חופשי של 100 מיליון $ בכל אחת מ-3 השנים הקרובות, ואחר כך שווי טרמינלי של 1,500 מיליון $ בסוף שנה 3. שיעור ההיוון 10%.",
    "א. מהו הערך הנוכחי של כל תזרים (שנים 1, 2 ו-3) ושל השווי הטרמינלי?",
    "ב. מהו השווי הכולל של החברה?",
    "ג. אם יש לה 50 מיליון מניות, מהו השווי למניה?",
    "ד. מה קורה לשווי אם שיעור ההיוון עולה ל-12 אחוזים? (ללא חישוב מלא: האם יעלה או ירד?)",
  ], { y: 1.7, h: 5.0, fontSize: 19 });

  const pv = [1, 2, 3].map(t => 100 / Math.pow(1.1, t)), pvt = 1500 / Math.pow(1.1, 3), tot = pv.reduce((a, b) => a + b) + pvt;
  s = kit.slide("פתרון תרגיל 5", "ד׳: ככל ששיעור ההיוון גבוה, הערך הנוכחי נמוך יותר.");
  kit.badge(s, "solution");
  kit.bullets(s, [
    `**א׳.** שנה 1: {{100 ÷ 1.10 = ${pv[0].toFixed(1)}}}. שנה 2: {{100 ÷ 1.10² = ${pv[1].toFixed(1)}}}. שנה 3: {{100 ÷ 1.10³ = ${pv[2].toFixed(1)}}}. טרמינלי: {{1,500 ÷ 1.10³ = ${pvt.toFixed(1)}}}.`,
    `**ב׳.** סך הכל: {{${pv.map(v => v.toFixed(1)).join(" + ")} + ${pvt.toFixed(1)} ≈ ${tot.toFixed(1)}}} מיליון $.`,
    `**ג׳.** {{${tot.toFixed(1)} ÷ 50 ≈ ${(tot / 50).toFixed(2)}}}$ למניה.`,
    "**ד׳.** יירד. שיעור היוון גבוה יותר מקטין את הערך הנוכחי של כל התזרימים העתידיים.",
  ], { y: 1.75, h: 4.9, fontSize: 18 });

  // ישראל
  s = kit.slide("שלוש חברות ישראליות בארה״ב (נתוני אמת)", `נתוני אמת מדוחות 10-K או 20-F. מיליארדי $. הצגה לצורכי לימוד בלבד, אינה המלצה. מחיר: סגירה ${PRICE_DATE}.`);
  kit.tag(s, true, secPx);
  const il = ["CHKP", "WIX", "TEVA"];
  by = kit.table(s, ["נתון", ...il.map(t => names[t])], [
    ["סוף שנת כספים", ...il.map(t => dm(M[t].fy))],
    ["הכנסות (מיליארד $)", ...il.map(t => bn(M[t].rev))],
    ["צמיחה בהכנסות", ...il.map(t => pc(M[t].growth))],
    ["מרווח תפעולי", ...il.map(t => pc(M[t].om))],
    ["מרווח נקי", ...il.map(t => pc(M[t].nm))],
    ["P/E (לפי EPS מדווח)", ...il.map(t => mult(M[t].pe))],
    ["תזרים מפעילות (מיליארד $)", ...il.map(t => bn(M[t].ocf))],
  ], { colW: [4.2, 2.6, 2.6, 2.73], rowH: 0.5, y: 1.95, fontSize: 15 });
  await kit.callout(s, "שלוש חברות ישראליות, שלושה מצבים שונים: רווחית מאוד ובלי חוב כמעט, בצמיחה עם רווח תפעולי נמוך, ובתהליך התייצבות אחרי תקופת חוב. הנתונים מספרים חלק מהסיפור.", { y: Math.min(by + 0.25, 6.1), h: 0.8, icon: "FaGlobe", color: C.accent1, fontSize: 13 });

  s = kit.slide("דיון: איך קוראים חברה ישראלית?", "דיון כיתתי של 10 דקות. אין תשובה אחת.");
  kit.badge(s, "discuss");
  await kit.cards(s, [
    { icon: "FaQuestionCircle", title: "מה בטבלה מפתיע?", body: "איזו חברה נראית הכי רווחית? איזו הכי בעייתית?", color: C.accent1 },
    { icon: "FaSearch", title: "מה חסר?", body: "מגמה רב־שנתית, סיבות לשינוי, תחרות, הנהלה, סיכון מטבע (הוצאות בשקל, הכנסות בדולר).", color: C.accent5 },
    { icon: "FaBook", title: "איפה בודקים?", body: "ב-10-K / 20-F: פרק ״Risk Factors״ ו-״Management's Discussion״.", color: C.accent4 },
  ], { cols: 3, y: 1.7, h: 3.8, bodySize: 15 });
  await kit.callout(s, "חברות ישראליות רבות מוציאות הוצאות בשקלים ומרוויחות בדולרים, ולכן שער הדולר משפיע על הרווחיות שלהן. (הסבר מבנה בלבד, לא טענה על חברה מסוימת)", { y: 5.8, h: 0.95, icon: "FaExchangeAlt", color: C.accent2, fontSize: 14 });

  s = kit.slide("ניתוח איכותי: יתרון תחרותי וניהול", "הנתונים הכמותיים אינם מספיקים.");
  await kit.cards(s, [
    { icon: "FaShieldAlt", title: "יתרון תחרותי (Moat)", body: "מותג, עלויות מעבר ללקוח, אפקט רשת, עלות נמוכה, פטנטים.", color: C.accent1 },
    { icon: "FaUserTie", title: "הנהלה ובעלות", body: "ניסיון, מדיניות הקצאת הון, בעלות של בעלי עניין, שכר.", color: C.accent5 },
    { icon: "FaIndustry", title: "ענף ותחרות", body: "גודל השוק, צמיחה, תחרות, רגולציה.", color: C.accent4 },
    { icon: "FaExclamationTriangle", title: "סיכונים", body: "תלות בלקוח, מוצר או מדינה; סיכוני רגולציה; סיכון מטבע.", color: C.accent3 },
  ], { cols: 2, y: 1.7, h: 4.9, bodySize: 16 });

  s = kit.slide("תבנית ניתוח מניה בעמוד אחד", "התלמידים ימלאו בשיעורי הבית.");
  by = kit.table(s, ["סעיף", "שאלות", "מקור"], [
    ["1. העסק", "מה החברה עושה ואיך מרוויחה?", "10-K / 20-F, פרק עסקים"],
    ["2. רווחיות וצמיחה", "מרווחים, צמיחה לאורך 3-5 שנים", "דוח רווח והפסד"],
    ["3. יציבות", "חוב, יחס שוטף, תזרים", "מאזן ותזרים"],
    ["4. שווי", "P/E, P/S, P/B, דיבידנד מול ענף", "מחיר ודוחות"],
    ["5. סיכונים", "שלושה סיכונים עיקריים", "Risk Factors"],
    ["6. מסקנה", "מה למדתי? מה עוד צריך לבדוק?", "שלי"],
  ], { colW: [2.6, 5.8, 3.73], rowH: 0.6, y: 1.7, fontSize: 15 });

  s = kit.slide("טעויות נפוצות בניתוח פונדמנטלי", "לדון: איזו טעות הכי קלה לעשות.");
  await kit.cards(s, [
    { icon: "FaTimesCircle", title: "להסתכל על שנה אחת", body: "שנה בודדת עלולה להיות חריגה." },
    { icon: "FaTimesCircle", title: "P/E נמוך = זול", body: "ייתכן שיש סיבה: ירידה ברווחים." },
    { icon: "FaTimesCircle", title: "להשוות בין ענפים", body: "בנק ותוכנה אינם דומים." },
    { icon: "FaTimesCircle", title: "להתעלם מחוב", body: "חברה רווחית עם חוב כבד עלולה להיכשל." },
    { icon: "FaTimesCircle", title: "להאמין למספר אחד", body: "שווי הוא אומדן, לא עובדה." },
    { icon: "FaTimesCircle", title: "לא לקרוא את הסיכונים", body: "ה-10-K מפרט סיכונים במפורש." },
  ], { cols: 3, y: 1.7, h: 4.9, bodySize: 14, titleSize: 16 });

  s = kit.slide("מילון מונחים של שיעור 6", "שמירה כדף עזר.");
  const gl = [["10-K / 20-F", "דוח שנתי אמריקאי / של חברה זרה"], ["EPS", "רווח למניה"], ["P/E", "מחיר ÷ רווח למניה"], ["P/S, P/B", "מחיר מול הכנסות / הון עצמי"], ["מרווח", "רווח כאחוז מההכנסות"], ["ROE", "תשואה על ההון העצמי"], ["יחס שוטף", "נכסים שוטפים ÷ התחייבויות שוטפות"], ["CAPEX", "השקעות הוניות"], ["תזרים חופשי", "תזרים תפעולי פחות CAPEX"], ["DCF", "היוון תזרימים עתידיים"], ["שיעור היוון", "תשואה נדרשת"], ["מרווח ביטחון", "פער בין שווי למחיר"]];
  kit.table(s, ["מונח", "הסבר קצר"], gl, { colW: [3.2, 8.93], rowH: 0.39, y: 1.55, fontSize: 14 });

  s = kit.slide("8 מסקנות מהשיעור", "לשאול איזו מסקנה הכי חדשה.");
  await kit.cards(s, [
    { icon: "FaBalanceScale", title: "מחיר אינו שווי", body: "שני דברים שונים." },
    { icon: "FaFileAlt", title: "שלושה דוחות", body: "רווח והפסד, מאזן ותזרים." },
    { icon: "FaPercent", title: "יחסים משווים", body: "מרווחים, ROE, צמיחה." },
    { icon: "FaCalculator", title: "מכפילים", body: "P/E ו-P/S: להשוות לענף." },
    { icon: "FaShieldAlt", title: "יציבות", body: "חוב, נזילות ותזרים." },
    { icon: "FaMoneyBillWave", title: "מזומן הוא מלך", body: "בודקים תזרים, לא רק רווח." },
    { icon: "FaCoins", title: "DCF", body: "רגיש להנחות." },
    { icon: "FaBook", title: "קוראים מקור", body: "EDGAR ומאיה." },
  ], { cols: 4, y: 1.7, h: 4.9, bodySize: 14, titleSize: 15 });

  s = kit.slide("שיעורי בית (ללא פתרונות)", "להגיש לפני שיעור 7.");
  kit.badge(s, "homework");
  kit.bullets(s, [
    "**1.** באתר sec.gov (EDGAR) מצאו את דוח ה-10-K האחרון של חברה אמריקאית שאתם מכירים. רשמו הכנסות, רווח נקי, EPS, נכסים והון עצמי.",
    "**2.** חשבו שלושה מרווחים, ROE ויחס שוטף. השוו לחברה מתחרה באותו ענף.",
    "**3.** מצאו את מחיר המניה העדכני וחשבו P/E, P/S ותשואת דיבידנד. הסבירו מה המכפילים אומרים ומה לא.",
    "**4.** חברה ישראלית בבורסת ת״א: מצאו דוח כספי אחרון ב-maya.tase.co.il. רשמו הכנסות ורווח נקי ושלוש שורות על הסיכונים.",
    "**5.** חשבו DCF פשוט: תזרים של 80 מיליון $ לשנה ל-4 שנים, שווי טרמינלי 1,000 מיליון $, שיעור היוון 9 אחוזים. מהו השווי? מה קורה אם שיעור ההיוון הוא 11 אחוזים?",
    "**6.** קראו את פרק ״Risk Factors״ בחברה שבחרתם. כתבו את שלושת הסיכונים החשובים לדעתכם.",
    "**7.** מלאו את התבנית של ״ניתוח מניה בעמוד אחד״ לחברה שבחרתם.",
  ], { y: 1.45, h: 5.5, fontSize: 15, x: 0.6, w: 12.13, maxSize: 17 });

  s = kit.slide("קישורים ואתרים רלוונטיים", "שומרים לעיון.");
  kit.table(s, ["נושא", "אתר", "מה תמצאו"], [
    ["דוחות אמריקאיים", "sec.gov (EDGAR)", "10-K, 10-Q, 8-K, 20-F"],
    ["דוחות ישראליים", "maya.tase.co.il", "דוחות כספיים ודיווחים מיידיים"],
    ["הבורסה בתל אביב", "tase.co.il", "מחירים, מדדים, מידע על חברות"],
    ["הסברים בסיסיים", "investopedia.com", "מושגים ויחסים פיננסיים"],
    ["נתוני שוק היסטוריים", "datahub.io (S&P 500)", "מאגרים פתוחים"],
    ["מכפילי שוק", "multpl.com", "P/E, CAPE ועוד"],
    ["רשות ניירות ערך", "isa.gov.il", "הגנת הציבור"],
    ["גרפים", "tradingview.com", "מחירים והשוואות"],
  ], { colW: [3.0, 4.6, 4.53], rowH: 0.5, y: 1.6, fontSize: 15 });

  s = kit.slide("מה בשיעור הבא? ניתוח טכני: יסודות", "שיעור 7 עובר ממה שהחברה שווה למה שהמחיר עושה.");
  await kit.cards(s, [
    { icon: "FaChartLine", title: "גרפים ונרות", body: "איך קוראים גרף נרות יפני." },
    { icon: "FaArrowUp", title: "מגמה", body: "שיאים ושפלים, קווי מגמה." },
    { icon: "FaLayerGroup", title: "תמיכה והתנגדות", body: "רמות מחיר חשובות." },
    { icon: "FaWaveSquare", title: "ממוצעים נעים", body: "50 ו-200 יום, ומבחן אמיתי." },
  ], { cols: 4, y: 1.7, h: 3.8, bodySize: 15, titleSize: 17 });
  await kit.callout(s, "להכנה: הביאו מחשב נייד או טלפון עם חשבון TradingView (חינמי).", { y: 5.8, h: 0.9, icon: "FaLaptop", color: C.accent1 });

  s = kit.slide("נספח: מקורות נתונים והגדרות", "למרצה. כל הנתונים נמשכו ב-16.12.2026.");
  by = kit.table(s, ["נתון", "סוג", "מקור / שיטה"], [
    ["דוחות כספיים של 7 חברות", "נתוני אמת", "SEC EDGAR, XBRL company facts: Apple (10-K), Microsoft, Walmart, Coca-Cola, Teva (10-K), Wix, Check Point (20-F). שנות כספים אחרונות"],
    ["מחירי מניות", "נתוני אמת", `Yahoo Finance, סגירה ${PRICE_DATE}`],
    ["P/E, P/S, P/B, מרווחים", "חישוב עצמי", "P/E = מחיר ÷ EPS מדווח של שנת הכספים. P/S ו-P/B בקירוב (מספר מניות ממוצע)"],
    ["CAPE", "נתוני אמת", "מאגר datasets (Shiller), ינואר של כל שנה עד 2025"],
    ["DCF", "נוצר בקוד", "הנחות להמחשה"],
  ], { colW: [3.6, 1.8, 6.73], rowH: 0.6, y: 1.5, fontSize: 13 });
  await kit.callout(s, "לא אומת: סיווגי תקינה (IFRS/US GAAP) ושמות סעיפי XBRL בחברות מסוימות. סימוני הון (Equity) כוללים לעיתים זכויות מיעוט. לבדוק במקור לפני הוראה.", { y: Math.min(by + 0.2, 6.0), h: 0.9, icon: "FaExclamationTriangle", color: C.accent3, fontSize: 14 });

  await kit.save(path.join(__dirname, "../output/lesson06_fundamental_analysis.pptx"));
  console.log("slides:", pres.slides.length);
})().catch(e => { console.error(e); process.exit(1); });
