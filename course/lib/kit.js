// ספריית עזר משותפת לכל מצגות הקורס (RTL, עברית, ערכת נושא אחידה)
const pptxgen = require("pptxgenjs");
const React = require("react");
const RDS = require("react-dom/server");
const sharp = require("sharp");
const fa = require("react-icons/fa");
const path = require("path");
const fs = require("fs");

const THEME = {
  name: "Capital Markets Course",
  headFontFace: "Arial",
  bodyFontFace: "Arial",
  colors: {
    dk1: "1B2A33", lt1: "FFFFFF", dk2: "0B3C49", lt2: "EEF3F5",
    accent1: "0B7A75", accent2: "E0A526", accent3: "C8553D",
    accent4: "2E7D5B", accent5: "5B6B8C", accent6: "8A4F7D",
    hlink: "0B5FA5", folHlink: "6B4C9A",
  },
};
const H = THEME.colors; // hex, למקומות שדורשים hex בלבד

const iconCache = {};
async function icon(name, color = "FFFFFF", size = 256) {
  const key = name + color;
  if (iconCache[key]) return iconCache[key];
  const svg = RDS.renderToStaticMarkup(React.createElement(fa[name], { color: "#" + color, size }));
  const buf = await sharp(Buffer.from(svg)).resize(size, size, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  return (iconCache[key] = "image/png;base64," + buf.toString("base64"));
}

// {{משוואה}} -> הטמעה משמאל-לימין (LRE..PDF) כדי שנוסחאות יוצגו בסדר מתמטי תקין בתוך עברית
const LTR = s => String(s).replace(/\{\{([\s\S]*?)\}\}/g, (m, x) => "\u202A" + x + "\u202C");
// "**מודגש** רגיל" -> runs
function runs(str, base = {}) {
  const parts = LTR(str).split("**");
  return parts.map((p, i) => ({ text: p, options: Object.assign({}, base, i % 2 ? { bold: true, color: H.accent1 } : {}) })).filter(r => r.text !== "");
}

// הערכת גודל גופן שמתאים לתיבה (עברית ~0.55 רוחב-אם לתו)
function strip(s) { return String(s).replace(/\*\*/g, "").replace(/\{\{|\}\}/g, ""); }
function estHeight(paras, size, wIn, gapPt) {
  let lines = 0;
  for (const p of paras) lines += Math.max(1, Math.ceil(strip(p).length * size * 0.56 / (wIn * 72)));
  return (lines * size * 1.22 + (paras.length - 1) * gapPt) / 72;
}
function fitSize(paras, wIn, hIn, base, max, gapPt = 8) {
  let best = base;
  for (let sz = base; sz <= max; sz += 1) { if (estHeight(paras, sz, wIn, gapPt) <= hIn * 0.86) best = sz; else break; }
  return best;
}

async function postprocessRTL(file) {
  const JSZip = require("jszip");
  const zip = await JSZip.loadAsync(fs.readFileSync(file));
  const names = Object.keys(zip.files).filter(n => /^ppt\/(slides|slideLayouts|slideMasters)\/[^/]+\.xml$/.test(n));
  for (const n of names) {
    let x = await zip.file(n).async("string");
    x = x.replace(/<a:p>([\s\S]*?)<\/a:p>/g, (m, inner) => {
      const re = /<a:pPr\b[^>]*?(?:\/>|>[\s\S]*?<\/a:pPr>)/g;
      const found = inner.match(re) || [];
      let body = inner;
      if (found.length) {
        body = inner.replace(re, "");
        let first = found[0];
        if (!/\brtl=/.test(first.slice(0, first.indexOf(">")))) first = first.replace("<a:pPr", '<a:pPr rtl="1"');
        body = first + body;
      } else {
        body = '<a:pPr algn="r" rtl="1"/>' + body;
      }
      return "<a:p>" + body + "</a:p>";
    });
    zip.file(n, x);
  }
  fs.writeFileSync(file, await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
}

class Kit {
  constructor(lessonNo, lessonTitle) {
    this.pres = new pptxgen();
    this.pres.layout = "LAYOUT_WIDE"; // 13.33 x 7.5
    this.pres.rtlMode = true;
    this.pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
    this.pres.title = `מבוא לשוק ההון – שיעור ${lessonNo}: ${lessonTitle}`;
    this.pres.author = "קורס מבוא לשוק ההון";
    this.C = this.pres.SchemeColor;
    this.lessonNo = lessonNo;
    this.lessonTitle = lessonTitle;
    this.section = null;
    this.defineLayouts();
  }

  defineLayouts() {
    const C = this.C, p = this.pres;
    const footer = `מבוא לשוק ההון  |  שיעור ${this.lessonNo}: ${this.lessonTitle}`;
    p.defineSlideMaster({
      title: "CONTENT", background: { color: C.background1 },
      objects: [
        { text: { text: footer, options: { x: 6.2, y: 7.05, w: 6.53, h: 0.3, fontSize: 10, color: "7A8A93", align: "right", rtlMode: true, margin: 0 } } },
        { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.35, w: 12.13, h: 0.95, fontSize: 32, bold: true, color: C.text2, align: "right", valign: "middle", margin: 0, rtlMode: true }, text: "" } },
      ],
      slideNumber: { x: 0.6, y: 7.05, w: 0.8, h: 0.3, fontSize: 10, color: "7A8A93", align: "left" },
    });
    p.defineSlideMaster({
      title: "SECTION", background: { color: C.text2 },
      slideNumber: { x: 0.6, y: 7.05, w: 0.8, h: 0.3, fontSize: 10, color: "9FB8BF", align: "left" },
      objects: [
        { placeholder: { options: { name: "title", type: "title", x: 0.9, y: 2.6, w: 11.5, h: 1.5, fontSize: 54, bold: true, color: C.background1, align: "right", valign: "middle", margin: 0, rtlMode: true }, text: "" } },
        { placeholder: { options: { name: "body", type: "body", x: 0.9, y: 4.2, w: 11.5, h: 1.2, fontSize: 22, color: "CFE3E6", align: "right", valign: "top", margin: 0, rtlMode: true }, text: "" } },
      ],
    });
    p.defineSlideMaster({
      title: "TITLE", background: { color: C.text2 },
      objects: [
        { placeholder: { options: { name: "title", type: "title", x: 0.9, y: 2.0, w: 11.5, h: 1.7, fontSize: 56, bold: true, color: C.background1, align: "right", valign: "middle", margin: 0, rtlMode: true }, text: "" } },
        { placeholder: { options: { name: "body", type: "body", x: 0.9, y: 3.8, w: 11.5, h: 1.2, fontSize: 26, color: "CFE3E6", align: "right", valign: "top", margin: 0, rtlMode: true }, text: "" } },
      ],
    });
  }

  newSection(title) { this.section = title; this.pres.addSection({ title }); }

  slide(title, notes) {
    const s = this.pres.addSlide({ masterName: "CONTENT", sectionTitle: this.section });
    s.addText(title, { placeholder: "title" });
    if (notes) s.addNotes(notes);
    return s;
  }

  titleSlide(title, sub, small) {
    const s = this.pres.addSlide({ masterName: "TITLE", sectionTitle: this.section });
    s.addText(title, { placeholder: "title" });
    s.addText(sub, { placeholder: "body" });
    if (small) s.addText(small, { x: 0.9, y: 6.4, w: 11.5, h: 0.6, fontSize: 14, color: "9FB8BF", align: "right", rtlMode: true, isTextBox: true, margin: 0 });
    return s;
  }

  sectionSlide(title, sub, notes) {
    const s = this.pres.addSlide({ masterName: "SECTION", sectionTitle: this.section });
    s.addText(title, { placeholder: "title" });
    s.addText(sub || "", { placeholder: "body" });
    if (notes) s.addNotes(notes);
    return s;
  }

  // ---------- רכיבי עיצוב ----------
  text(s, str, o = {}) {
    s.addText(Array.isArray(str) ? str : runs(str), Object.assign({ x: 0.6, y: 1.6, w: 12.13, h: 0.6, fontSize: 18, color: this.C.text1, align: "right", valign: "top", rtlMode: true, isTextBox: true, margin: 0, fontFace: "Arial" }, o));
  }

  bullets(s, items, o = {}) {
    const bw = (o.w || 12.13), bh = (o.h || 4.8);
    const size = o.autosize === false ? (o.fontSize || 18) : fitSize(items.map(i => typeof i === "object" ? i.t : i), bw - 0.45, bh, o.fontSize || 18, o.maxSize || 26, o.paraSpaceAfter || 9);
    const arr = [];
    items.forEach((it, i) => {
      const sub = typeof it === "object";
      const str = sub ? it.t : it;
      const rs = runs(str, { fontSize: sub ? size - 2 : size });
      rs.forEach((r, j) => {
        if (j === 0) { r.options.bullet = sub ? { indent: 18 } : { indent: 20 }; r.options.indentLevel = sub ? 1 : 0; }
        if (j === rs.length - 1 && i < items.length - 1) r.options.breakLine = true;
        arr.push(r);
      });
    });
    s.addText(arr, Object.assign({ x: 0.6, y: 1.6, w: 12.13, h: 4.8, fontSize: size, color: this.C.text1, align: "right", valign: "top", rtlMode: true, isTextBox: true, margin: 0, paraSpaceAfter: 9, fontFace: "Arial" }, o));
  }

  async circleIcon(s, name, x, y, d, fill, iconColor = "FFFFFF") {
    s.addShape(this.pres.ShapeType.ellipse, { x, y, w: d, h: d, fill: { color: fill }, line: { color: fill, width: 0 } });
    const k = d * 0.52;
    s.addImage({ data: await icon(name, iconColor), x: x + (d - k) / 2, y: y + (d - k) / 2, w: k, h: k, altText: name });
  }

  // כרטיסיות: [{icon,title,body,color}]
  async cards(s, arr, o = {}) {
    const cols = o.cols || arr.length, x0 = o.x || 0.6, y0 = o.y || 1.7, W = o.w || 12.13, gap = 0.3;
    const rows = Math.ceil(arr.length / cols);
    const cw = (W - gap * (cols - 1)) / cols, ch = o.h ? (o.h - gap * (rows - 1)) / rows : 2.3;
    for (let i = 0; i < arr.length; i++) {
      const c = arr[i], r = Math.floor(i / cols), k = i % cols;
      const x = x0 + W - (k + 1) * cw - k * gap, y = y0 + r * (ch + gap);
      s.addShape(this.pres.ShapeType.roundRect, { x, y, w: cw, h: ch, rectRadius: 0.12, fill: { color: this.C.background2 }, line: { color: this.C.background2, width: 0 }, objectName: "card" });
      let ty = y + 0.2;
      if (c.icon) { await this.circleIcon(s, c.icon, x + cw - 0.2 - 0.62, y + 0.2, 0.62, c.color || this.C.accent1); }
      const tw = c.icon ? cw - 1.15 : cw - 0.4;
      const baseB = (o.bodySize || 15) + 2;
      const bsize = c.body ? fitSize(String(c.body).split("\n"), cw - 0.4, ch - 1.1, baseB, o.maxBody || 22, 4) : baseB;
      s.addText(c.title, { x: x + 0.2, y: y + 0.2, w: tw, h: 0.62, fontSize: (o.titleSize || 18) + 2, bold: true, color: this.C.text2, align: "right", valign: "middle", rtlMode: true, isTextBox: true, margin: 0 });
      if (c.body) s.addText(runs(c.body), { x: x + 0.2, y: y + 0.95, w: cw - 0.4, h: ch - 1.1, fontSize: bsize, color: this.C.text1, align: "right", valign: "top", rtlMode: true, isTextBox: true, margin: 0, paraSpaceAfter: 4 });
    }
  }

  // תיבה בולטת (רעיון מרכזי / אזהרה)
  async callout(s, str, o = {}) {
    const x = o.x || 0.6, y = o.y || 6.0, w = o.w || 12.13, h = o.h || 0.85, col = o.color || this.C.accent2;
    if (y + h > 6.98) console.warn("WARN callout low:", y.toFixed(2), String(str).slice(0, 30));
    s.addShape(this.pres.ShapeType.roundRect, { x, y, w, h, rectRadius: 0.12, fill: { color: o.fill || "FFF4D6" }, line: { color: o.fill || "FFF4D6", width: 0 }, objectName: "callout" });
    await this.circleIcon(s, o.icon || "FaLightbulb", x + w - 0.75, y + (h - 0.55) / 2, 0.55, col);
    s.addText(runs(str), { x: x + 0.3, y, w: w - 1.3, h, fontSize: o.fontSize || 17, color: this.C.text1, align: "right", valign: "middle", rtlMode: true, isTextBox: true, margin: 0 });
  }

  // תג מקור נתונים: real=true => נתוני אמת
  tag(s, real, src) {
    const label = real ? "נתוני אמת" : "גרף שנוצר בקוד · נתונים להמחשה בלבד";
    const w = real ? 1.5 : 3.3;
    s.addShape(this.pres.ShapeType.roundRect, { x: 12.73 - w, y: 1.45, w, h: 0.34, rectRadius: 0.17, fill: { color: real ? this.C.accent4 : this.C.accent5 }, line: { color: real ? this.C.accent4 : this.C.accent5, width: 0 } });
    s.addText(label, { x: 12.73 - w, y: 1.45, w, h: 0.34, fontSize: 12, bold: true, color: this.C.background1, align: "center", valign: "middle", rtlMode: true, isTextBox: true, margin: 0 });
    if (src) s.addText(src, { x: 0.6, y: 6.62, w: 12.13, h: 0.4, fontSize: 11, color: "5B6B73", align: "right", valign: "top", rtlMode: true, isTextBox: true, margin: 0 });
  }

  // סרגל כותרת למשימה: kind = 'exercise' | 'solution' | 'homework'
  badge(s, kind, minutes) {
    const map = { exercise: ["תרגיל בכיתה", this.C.accent3], solution: ["פתרון", this.C.accent4], homework: ["שיעורי בית", this.C.accent6], discuss: ["דיון", this.C.accent5], case: ["מקרה בוחן", this.C.accent5] };
    const [t, col] = map[kind];
    s.addShape; // no-op to keep linter quiet
    s.addShape(this.pres.ShapeType.roundRect, { x: 0.6, y: 0.55, w: 1.9, h: 0.5, rectRadius: 0.25, fill: { color: col }, line: { color: col, width: 0 } });
    s.addText(t, { x: 0.6, y: 0.55, w: 1.9, h: 0.5, fontSize: 15, bold: true, color: this.C.background1, align: "center", valign: "middle", rtlMode: true, isTextBox: true, margin: 0 });
    if (minutes) s.addText(`זמן עבודה מוצע: ${minutes} דקות`, { x: 2.65, y: 0.55, w: 3.2, h: 0.5, fontSize: 14, color: "5B6B73", align: "left", valign: "middle", rtlMode: true, isTextBox: true, margin: 0 });
  }

  // טבלה בכיוון RTL: העמודה הראשונה מופיעה מימין. מחזירה את ה-y של תחתית הטבלה (משוער)
  table(s, head, rows, o = {}) {
    const fs = o.fontSize || 15, W = o.w || 12.13, minH = o.rowH || 0.5;
    const rev = a => a.slice().reverse();
    const colW = o.colW || head.map(() => W / head.length);
    const need = cells => Math.max(minH, ...cells.map((c, i) => Math.max(1, Math.ceil(strip(c).length * fs * 0.56 / ((colW[i] - 0.3) * 72))) * fs * 1.28 / 72 + 0.16));
    const heights = [need(head), ...rows.map(r => need(r.map(String)))];
    const hdr = rev(head).map(x => ({ text: LTR(x), options: { bold: true, color: this.C.background1, fill: { color: this.C.text2 }, align: "right", rtlMode: true, fontSize: fs, valign: "middle" } }));
    const body = rows.map((r, ri) => rev(r).map(x => ({ text: LTR(String(x)), options: { align: "right", rtlMode: true, fontSize: fs, color: this.C.text1, valign: "middle", fill: { color: ri % 2 ? this.C.background1 : this.C.background2 } } })));
    const y = o.y || 1.7;
    s.addTable([hdr, ...body], { x: o.x || 0.6, y, w: W, colW: rev(colW), rowH: heights, border: { type: "solid", pt: 0.75, color: "D5DEE2" }, margin: [0.05, 0.12, 0.05, 0.12], fontFace: "Arial", autoPage: false });
    return y + heights.reduce((a, b) => a + b, 0);
  }

  arrow(s, x1, y1, x2, y2, color, o = {}) {
    const x = Math.min(x1, x2), y = Math.min(y1, y2), w = Math.abs(x2 - x1), h = Math.abs(y2 - y1);
    s.addShape(this.pres.ShapeType.line, { x, y, w, h, flipH: x2 < x1, flipV: y2 < y1, line: { color: color || this.C.accent1, width: o.width || 2.5, endArrowType: "triangle" } });
  }

  chartBase(extra = {}) {
    return Object.assign({
      catAxisLabelColor: "4A5A63", valAxisLabelColor: "4A5A63", catAxisLabelFontFace: "+mn-lt", valAxisLabelFontFace: "+mn-lt",
      catAxisLabelFontSize: 12, valAxisLabelFontSize: 12,
      valGridLine: { color: "DDE4E8", size: 0.75 }, catGridLine: { style: "none" },
      legendFontFace: "+mn-lt", legendFontSize: 13, legendColor: H.dk1, legendPos: "b",
      titleFontFace: "+mn-lt", titleFontSize: 16, titleColor: H.dk2,
      catAxisTitleFontFace: "+mn-lt", valAxisTitleFontFace: "+mn-lt", catAxisTitleFontSize: 13, valAxisTitleFontSize: 13,
      catAxisTitleColor: "4A5A63", valAxisTitleColor: "4A5A63",
    }, extra);
  }

  async save(file) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await this.pres.writeFile({ fileName: file });
    await postprocessRTL(file);
    const { applyTheme } = require(process.env.PPTX_SKILL_DIR + "/scripts/apply_theme.js");
    await applyTheme(file, THEME);
  }
}

module.exports = { Kit, THEME, H, icon, runs };
