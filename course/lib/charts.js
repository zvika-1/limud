// ציור גרפי נרות ומחירים כצורות PowerPoint (ניתנים לעריכה), על בסיס נתונים אמיתיים
const GREEN = "2E7D5B", RED = "C8553D", GRID = "D9E1E5", TXT = "4A5A62";
const LRE = "‪", PDF = "‬";
const ltr = s => LRE + s + PDF;

function line(pres, s, x1, y1, x2, y2, color, width, dash) {
  const x = Math.min(x1, x2), y = Math.min(y1, y2), w = Math.max(Math.abs(x2 - x1), 0.001), h = Math.max(Math.abs(y2 - y1), 0.001);
  const flipV = (x2 - x1) * (y2 - y1) < 0;
  s.addShape(pres.ShapeType.line, { x, y, w, h, flipV, line: { color, width: width || 1, dashType: dash || "solid" }, objectName: "chartLine" });
}
const nice = (min, max, n) => {
  const span = max - min, raw = span / n, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p;
  const step = (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p;
  const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step, t = []; for (let v = lo; v <= hi + 1e-9; v += step) t.push(v);
  return t;
};
const fmtN = (v, step) => (step >= 1 ? Math.round(v).toLocaleString("en-US") : v.toFixed(step >= 0.1 ? 1 : step >= 0.01 ? 2 : 3));

/**
 * opts: x,y,w,h (אינצ׳ים), rows: [[date,o,h,l,c,v]...], mode: "candle" | "line"
 * overlays: [{vals:[..], color, width, dash}], hlines:[{v,color,label,dash}], volume: bool (אזור תחתון)
 * markers:[{i, v, text, color, dy}] (dy: אינץ׳ היסט אנכי; שלילי = מעל), xLabels: מספר תוויות, logY
 */
function priceChart(pres, s, o) {
  const { x, y, w, h, rows } = o;
  const volH = o.volume ? h * 0.2 : 0, ph = h - volH - 0.3, px = x + 0.75, pw = w - 0.85;
  const n = rows.length;
  let lo = Infinity, hi = -Infinity;
  rows.forEach(r => { lo = Math.min(lo, r[3]); hi = Math.max(hi, r[2]); });
  (o.overlays || []).forEach(ov => ov.vals.forEach(v => { if (v != null) { lo = Math.min(lo, v); hi = Math.max(hi, v); } }));
  (o.hlines || []).forEach(l => { lo = Math.min(lo, l.v); hi = Math.max(hi, l.v); });
  const f = o.logY ? Math.log : v => v;
  const pad = (f(hi) - f(lo)) * 0.05; let flo = f(lo) - pad, fhi = f(hi) + pad;
  let tk;
  if (!o.logY) { tk = nice(lo - pad, hi + pad, 5); flo = tk[0]; fhi = tk[tk.length - 1]; }
  else { tk = []; const p0 = Math.pow(10, Math.floor(Math.log10(lo))); const mult = Math.log10(hi / lo) > 1 ? 10 : 2; for (let v = p0; v <= hi * 1.5; v *= mult) { if (v >= lo / 1.5) tk.push(v); } if (tk.length < 2) tk = [lo, hi]; }
  const Y = v => y + ph - ((f(v) - flo) / (fhi - flo)) * ph;
  const step = tk.length > 1 ? tk[1] - tk[0] : 1;
  s.addShape(pres.ShapeType.rect, { x: px, y, w: pw, h: ph, fill: { color: "FFFFFF" }, line: { color: GRID, width: 0.75 }, objectName: "chartBg" });
  tk.forEach(v => {
    const yy = Y(v); if (yy < y - 0.01 || yy > y + ph + 0.01) return;
    line(pres, s, px, yy, px + pw, yy, GRID, 0.5);
    s.addText(ltr(fmtN(v, step)), { x: x, y: yy - 0.11, w: 0.72, h: 0.22, fontSize: 9, color: TXT, align: "right", valign: "middle", margin: 0, fontFace: "Arial", isTextBox: true });
  });
  const cw = pw / n, X = i => px + cw * (i + 0.5);
  // תוויות ציר X
  const k = o.xLabels || 6;
  for (let t = 0; t < k; t++) {
    const i = Math.round(((n - 1) * t) / (k - 1 || 1));
    s.addText(ltr(rows[i][0].slice(o.dateLen === "m" ? 0 : 0, o.dateLen === "m" ? 7 : 10)), { x: X(i) - 0.55, y: y + h - 0.27, w: 1.1, h: 0.22, fontSize: 9, color: TXT, align: "center", margin: 0, fontFace: "Arial", isTextBox: true });
  }
  // נרות / קו
  if (o.mode === "line") {
    for (let i = 1; i < n; i++) line(pres, s, X(i - 1), Y(rows[i - 1][4]), X(i), Y(rows[i][4]), o.lineColor || "0B7A75", o.lineWidth || 1.75);
  } else {
    const bw = Math.max(cw * 0.62, 0.012);
    rows.forEach((r, i) => {
      const up = r[4] >= r[1], col = up ? GREEN : RED;
      line(pres, s, X(i), Y(r[2]), X(i), Y(r[3]), col, Math.max(0.75, Math.min(1.25, cw * 14)));
      const top = Y(Math.max(r[1], r[4])), bh = Math.max(Math.abs(Y(r[1]) - Y(r[4])), 0.012);
      s.addShape(pres.ShapeType.rect, { x: X(i) - bw / 2, y: top, w: bw, h: bh, fill: { color: up ? (o.hollowUp ? "FFFFFF" : col) : col }, line: { color: col, width: 0.75 }, objectName: "candle" });
    });
  }
  // שכבות
  (o.overlays || []).forEach(ov => {
    let prev = null;
    ov.vals.forEach((v, i) => { if (v == null) { prev = null; return; } if (prev != null) line(pres, s, X(i - 1), Y(prev), X(i), Y(v), ov.color, ov.width || 2, ov.dash); prev = v; });
  });
  (o.hlines || []).forEach(l => {
    line(pres, s, px, Y(l.v), px + pw, Y(l.v), l.color || "5B6B8C", 1.5, l.dash || "dash");
    if (l.label) s.addText(l.label, { x: px + 0.05, y: Y(l.v) - 0.24, w: 3.2, h: 0.22, fontSize: 9, color: l.color || "5B6B8C", align: "left", margin: 0, bold: true, isTextBox: true, rtlMode: true });
  });
  (o.markers || []).forEach(m => {
    const mx = X(m.i), my = Y(m.v) + (m.dy || -0.3);
    s.addShape(pres.ShapeType.ellipse, { x: mx - 0.06, y: Y(m.v) - 0.06, w: 0.12, h: 0.12, fill: { color: m.color || "E0A526" }, line: { color: "FFFFFF", width: 0.75 }, objectName: "marker" });
    if (m.text) s.addText(m.text, { x: mx - 0.8, y: my - 0.1, w: 1.6, h: 0.28, fontSize: 10, bold: true, color: m.color || "8A4F7D", align: "center", valign: "middle", margin: 0, isTextBox: true, rtlMode: true });
  });
  // נפח
  if (o.volume) {
    const vy = y + ph + 0.05, vh = volH - 0.05; const vmax = Math.max(...rows.map(r => r[5] || 0)) || 1;
    rows.forEach((r, i) => { const bh = Math.max((r[5] / vmax) * vh, 0.005); s.addShape(pres.ShapeType.rect, { x: X(i) - Math.max(cw * 0.35, 0.006), y: vy + vh - bh, w: Math.max(cw * 0.7, 0.012), h: bh, fill: { color: r[4] >= r[1] ? "9FCDB6" : "E3A596" }, line: { color: "FFFFFF", width: 0 }, objectName: "vol" }); });
    s.addText("Volume", { x: x, y: vy, w: 0.72, h: 0.22, fontSize: 8, color: TXT, align: "right", margin: 0, isTextBox: true });
  }
  return { X, Y, px, pw, ph };
}

module.exports = { priceChart, line, ltr, GREEN, RED };
