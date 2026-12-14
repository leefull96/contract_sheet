import { SHEETS } from "./schema.js";
import { REPO } from "./config.js";
import { parseWorkbook } from "./importer.js";
import { SALES_COLS, salesSheets, salesId } from "./sales-schema.js";

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const show = (el, on = true) => el.classList.toggle("hidden", !on);

/* ───────── 부팅 ───────── */
const params = new URLSearchParams(location.search);
const demoRole = params.get("demo");
let be = null, beC = null, beS = null, me = null;   // be: 지금 보고 있는 쪽 / beC: 계약시트(data.json) / beS: 매출시트(sales.json)
const STATIC = !demoRole;

if (demoRole) beC = await (await import("./demo-backend.js")).createBackend(["admin", "editor", "viewer"].includes(demoRole) ? demoRole : "admin");
else {
  const mod = await import("./static-backend.js");
  beC = await mod.createBackend();
  beS = await mod.createBackend({ file: "sales.json", fixed: [], allowMissing: true });
}
be = beC;

const errs = [];
try { await beC.load?.(); } catch (e) { errs.push(e.message); }
try { await beS?.load?.(); } catch (e) { errs.push("[매출시트] " + e.message); }
if (errs.length) { show($("#loadErr")); $("#loadErr").textContent = errs.join("  /  "); }
const anyDirty = () => [beC, beS].some((b) => b?.isDirty?.());

beC.onAuth((user) => {
  me = user;
  show($("#app"));
  document.body.classList.toggle("viewer", user.role === "viewer");
  document.body.classList.toggle("admin", user.role === "admin");
  $("#who").textContent = user.role === "viewer" ? "조회 전용" : "수정 모드";
  $("#hint").textContent = canEdit() ? "셀 더블클릭/입력으로 수정 · Ctrl+V 엑셀 붙여넣기 · Delete 지우기 · Ctrl+Z 되돌리기 · Ctrl+S 저장" : "";
  $("#mEdit").textContent = STATIC && beC.hasToken() ? "수정 모드 끄기" : "수정 모드 켜기";
  show($("#mEdit"), STATIC);
  show($("#sections"), !!beS);
  [beC, beS].forEach((b) => b?.onPending((p) => setSync(STATIC ? anyDirty() : p)));
  openSection("contract");
});
addEventListener("beforeunload", (e) => { if (anyDirty()) { e.preventDefault(); e.returnValue = ""; } });
const canEdit = () => !!me && me.role !== "viewer" && !(be && be.isReadOnly && be.isReadOnly());

/* ───────── 상태 ───────── */
const RN = 46, ROWH = 28, GH = 26, CH = 34, FH = 28;
const grid = $("#grid");
let S = { ...SHEETS[0] }, unsub = null, rowMap = new Map(), allRows = [], view = [];
let vcols = [], frozenN = 0, offs = [], totalW = 0, headH = GH + CH;
let sel = null;                       // {ar,ac,fr,fc}
let editing = null;                   // {id,r,c,k,orig}
let filters = {}, search = "", sortK = null, sortDir = 1, showFilters = false, showHidden = false;
let gridActive = false, dirty = false, undoStack = [], redoStack = [], pendingFocusId = null, popIdx = -1, ready = false;
let body = null;
let clip = null, pasteFlag = null;
const savedPos = {};      // 탭별 스크롤/선택 위치 기억
let pendingRestore = null;
const PAD = 60; // 맨 아래에 항상 남겨 두는 빈 행 수 (붙여넣기/입력용)
const TAGS = {
  a: { name: "용돈", bg: "#0b5394", fg: "#fff" },
  b: { name: "잔금", bg: "#000000", fg: "#fff" },
  r: { name: "환불", bg: "#ff0000", fg: "#000" },
  p: { name: "선지급", bg: "#ff9900", fg: "#000" },
};
// 셀 단위 서식: 행 데이터에 "_s:<열키>" = a/b/r/p 로 저장. 용돈·잔금·환불은 계약상세정보/검수 열만, 선지급은 담당자 열만.
const SK = "_s:";
const GROUPS_OK = new Set(["계약상세정보", "검수"]);
// 환불(r)은 행 전체(_c="r"), 용돈·잔금은 셀 단위.
const tagOk = (tag, col) => !tag || (tag === "p" ? col.label === "담당자" : tag !== "r" && GROUPS_OK.has(col.group));
const padOn = () => canEdit() && !search.trim() && !Object.values(filters).some(Boolean) && !sortK;
const nRows = () => view.length + (padOn() ? PAD : 0);
const isVirtual = (id) => typeof id === "string" && id.startsWith("v:");
const rowAt = (r) => (r < view.length ? view[r] : { id: "v:" + (r - view.length), d: {} });

function teardown() { if (unsub) unsub(); unsub = null; rowMap = new Map(); allRows = []; view = []; grid.innerHTML = ""; ready = false; }

/* ───────── 값 표시/해석 ───────── */
const ISO = /^\d{4}-\d{2}-\d{2}$/;
function display(col, v) {
  if (v === undefined || v === null || v === "") return "";
  if (col.type === "date" && typeof v === "string" && ISO.test(v)) return col.fmt === "md" ? `${+v.slice(5, 7)}/${+v.slice(8, 10)}` : v;
  if (typeof v === "number") return col.comma ? v.toLocaleString("ko-KR") : String(v);
  return String(v);
}
const rawText = (v) => (v === undefined || v === null ? "" : String(v));
function parseDate(t) {
  t = t.replace(/\s+/g, "").replace(/\.$/, "");
  let m, y, mo, d;
  if ((m = t.match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})$/))) { y = +m[1]; mo = +m[2]; d = +m[3]; }
  else if ((m = t.match(/^(\d{2})[-./](\d{1,2})[-./](\d{1,2})$/))) { y = 2000 + +m[1]; mo = +m[2]; d = +m[3]; }
  else if ((m = t.match(/^(\d{1,2})[/.](\d{1,2})$/))) { y = new Date().getFullYear(); mo = +m[1]; d = +m[2]; }
  else return null;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}
function parseInput(col, text) {
  const t = String(text ?? "").trim();
  if (t === "") return "";
  if (col.type === "number") { const n = t.replace(/[,\s원]/g, ""); if (/^-?\d+(\.\d+)?$/.test(n)) return Number(n); return t; }
  if (col.type === "date") return parseDate(t) || t;
  return t;
}
const same = (a, b) => rawText(a) === rawText(b);

/* ───────── 탭 / 시트 전환 ───────── */
const section = { cur: "contract", year: null };
const lastOpen = { contract: SHEETS[0].id, sales: null };
const layoutOf = (b, id, fallback) => (b?.getMeta?.().layout || {})[id] || fallback;
const salesList = () => (beS ? salesSheets(beS.getMeta()) : []);
const withLayout = (def) => ({ ...def, cols: layoutOf(be, def.id, def.cols) });
const findDef = (id) => (section.cur === "contract" ? SHEETS : salesList()).find((x) => x.id === id);

function buildTabs() {
  $("#sections").innerHTML = `<button data-sec="contract">계약시트</button><button data-sec="sales">매출시트</button>`;
  [...$("#sections").children].forEach((b) => b.classList.toggle("on", b.dataset.sec === section.cur));
  const sales = section.cur === "sales", ed = canEdit();
  show($("#ytabs"), sales);
  if (sales) {
    const years = [...new Set(salesList().map((x) => x.year))];
    $("#ytabs").innerHTML = years.map((y) => `<button data-y="${y}" class="${y === section.year ? "on" : ""}">${y}년</button>`).join("") + (ed ? `<button class="add" data-add="year" title="연도 추가">＋ 연도</button>` : "");
    $("#tabs").innerHTML = salesList().filter((x) => x.year === section.year).map((x) => `<button data-id="${x.id}">${x.month}월</button>`).join("") + (ed ? `<button class="add" data-add="month" title="월 추가">＋ 월</button>` : "");
  } else {
    $("#tabs").innerHTML = SHEETS.map((x) => `<button data-id="${x.id}">${esc(x.tab)}</button>`).join("");
  }
  document.body.classList.toggle("sec-sales", sales);
}
$("#sections").addEventListener("click", (e) => { const b = e.target.closest("button[data-sec]"); if (b && b.dataset.sec !== section.cur) openSection(b.dataset.sec); });
$("#ytabs").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.add) return dlgAddYear();
  const y = +b.dataset.y; if (y === section.year) return;
  section.year = y; buildTabs();
  const list = salesList().filter((x) => x.year === y), cur = list.find((x) => x.id === lastOpen.sales) || list[0];
  if (cur) openSheet(cur.id); else { teardown(); $("#tabs").querySelectorAll("button").forEach((x) => x.classList.remove("on")); }
});
$("#tabs").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.add === "month") return dlgAddMonth();
  if (b.dataset.id) openSheet(b.dataset.id);
});

function openSection(name) {
  if (editing) commitEdit();
  if (ready && body) savedPos[S.id] = { top: grid.scrollTop, left: grid.scrollLeft, sel: sel && { ...sel } };
  section.cur = name;
  be = name === "sales" && beS ? beS : beC;
  document.title = name === "sales" ? "FVS 매출시트" : "FVS 계약 검수시트";
  show($(".legend"), name === "contract");
  show($("#mImport"), name === "contract"); show($("#mDelMonth"), name === "sales");
  $("#q").placeholder = name === "sales" ? "전체 검색 (회원명, 담당자 …)" : "전체 검색 (회원명, 번호, 담당자 …)";
  if (name === "sales") {
    const list = salesList();
    const now = new Date(), ys = [...new Set(list.map((x) => x.year))];
    section.year = (findDef(lastOpen.sales) || {}).year || (ys.includes(now.getFullYear()) ? now.getFullYear() : ys[ys.length - 1] ?? null);
    const inYear = list.filter((x) => x.year === section.year);
    const cur = list.find((x) => x.id === lastOpen.sales) || inYear.find((x) => x.month === now.getMonth() + 1) || inYear[0];
    buildTabs();
    if (cur) return openSheet(cur.id);
    teardown(); S = { id: "", name: "", tab: "", note: "", cols: SALES_COLS.map((c) => ({ ...c })) }; layout();
    $("#note").textContent = beS.isMissing() ? "매출 데이터(sales.json)가 저장소에 아직 없습니다. 수정 모드에서 ＋ 연도 로 시작하거나 sales.json 을 올려 주세요." : "";
    return;
  }
  buildTabs(); openSheet(lastOpen.contract);
}

function openSheet(id) {
  if (editing) commitEdit();
  if (ready && body) savedPos[S.id] = { top: grid.scrollTop, left: grid.scrollLeft, sel: sel && { ...sel } };
  if (unsub) unsub();
  const def = findDef(id) || (section.cur === "contract" ? SHEETS[0] : salesList()[0]);
  if (!def) return;
  lastOpen[section.cur] = def.id;
  S = withLayout(def); sel = null; filters = {}; pendingRestore = savedPos[S.id] || null; search = ""; sortK = null; undoStack = []; redoStack = []; ready = false;
  $("#q").value = ""; rowMap = new Map(); allRows = []; view = [];
  [...$("#tabs").children].forEach((b) => b.classList.toggle("on", b.dataset.id === def.id));
  const note = (S.note || "").replace(/\s*\n\s*/g, " ");
  $("#note").textContent = note; $("#note").title = S.note || "";
  setSync(anyDirty() ? true : false, "불러오는 중…");
  grid.scrollTop = 0; grid.scrollLeft = 0;
  layout();
  unsub = be.subscribe(S.id, onData);
}

function onData(map, err) {
  if (err) { setSync(false, "불러오기 실패"); toast("데이터를 불러오지 못했습니다: " + (err.code || err.message)); return; }
  ready = true;
  rowMap = map;
  allRows = [...map].map(([id, d]) => {
    let s = "";
    for (const c of S.cols) { const v = d[c.k]; if (v !== undefined) s += display(c, v) + "\u0001"; }
    return { id, d, s: s.toLowerCase() };
  }).sort((a, b) => (a.d._o || 0) - (b.d._o || 0));
  refreshView();
  if (pendingRestore) {   // 탭을 다시 열었을 때 이전 스크롤/선택 위치로 복원
    const p = pendingRestore; pendingRestore = null;
    if (p.sel) sel = { ...p.sel, ar: Math.min(p.sel.ar, nRows() - 1), fr: Math.min(p.sel.fr, nRows() - 1) };
    grid.scrollTop = p.top; grid.scrollLeft = p.left;
    renderRows();
  }
  if (!$("#sync").classList.contains("pending")) setSync(false);
}

/* ───────── 뷰(필터/정렬) ───────── */
function refreshView() {
  const q = search.trim().toLowerCase();
  const fl = Object.entries(filters).filter(([, v]) => v);
  const colBy = Object.fromEntries(S.cols.map((c) => [c.k, c]));
  view = allRows.filter((r) => {
    if (q && !r.s.includes(q)) return false;
    for (const [k, v] of fl) {
      const c = colBy[k], t = display(c, r.d[k]).toLowerCase();
      if (c.type === "select" ? t !== v.toLowerCase() : !t.includes(v.toLowerCase())) return false;
    }
    return true;
  });
  if (sortK) {
    const c = colBy[sortK];
    view = view.slice().sort((a, b) => {
      const x = a.d[sortK], y = b.d[sortK];
      const bx = x === undefined || x === "", by = y === undefined || y === "";
      if (bx || by) return bx === by ? 0 : bx ? 1 : -1;
      if (typeof x === "number" && typeof y === "number") return (x - y) * sortDir;
      return String(display(c, x)).localeCompare(String(display(c, y)), "ko") * sortDir;
    });
  }
  if (sel) { const n = nRows(); sel.ar = Math.min(sel.ar, n - 1); sel.fr = Math.min(sel.fr, n - 1); if (sel.ar < 0) sel = null; }
  if (body) body.style.height = nRows() * ROWH + "px";
  updateFoot();
  if (pendingFocusId) {
    const i = view.findIndex((r) => r.id === pendingFocusId);
    if (i >= 0) { pendingFocusId = null; gridActive = true; setSel(i, 0); ensureVisible(i, 0); startEdit(); return; }
  }
  renderRows();
}

function updateFoot() {
  $("#count").innerHTML = `표시 <b>${view.length.toLocaleString()}</b>행 / 전체 <b>${allRows.length.toLocaleString()}</b>행`;
  $("#sums").innerHTML = S.cols.filter((c) => c.sum && vcols.includes(c)).map((c) => {
    let t = 0; for (const r of view) { const v = r.d[c.k]; if (typeof v === "number") t += v; }
    return `${esc(c.label)} 합계 <b>${t.toLocaleString("ko-KR")}</b>`;
  }).join("　");
}

/* ───────── 레이아웃(헤더) ───────── */
let refundK = null;   // 매출시트: 이 열의 값이 음수(환불)이면 행 전체를 빨갛게 칠한다
function layout() {
  refundK = section.cur === "sales" ? S.cols.find((c) => c.label === "매출액")?.k ?? null : null;
  vcols = S.cols.filter((c) => showHidden || !c.hidden);
  const fi = vcols.findIndex((c) => c.label === "회원명");
  frozenN = innerWidth < 900 ? 0 : fi >= 0 ? fi + 1 : 0;
  offs = []; let x = RN;
  for (const c of vcols) { offs.push(x); x += c.w; }
  totalW = x;
  headH = GH + CH + (showFilters ? FH : 0);
  const segs = [];
  vcols.forEach((c, i) => {
    const l = segs[segs.length - 1];
    if (l && l.g === c.group && i !== frozenN) { l.w += c.w; l.n++; } else segs.push({ g: c.group, w: c.w, i, n: 1, color: c.color });
  });
  const fz = (i) => (i < frozenN ? ` f${i === frozenN - 1 ? " fl" : ""}` : "");
  let h = `<div class="hrow"><div class="hg f" style="left:0;width:${RN}px"></div>`;
  for (const g of segs) {
    const fr = g.i < frozenN, end = g.i + g.n === frozenN;
    h += `<div class="hg${fr ? " f" : ""}${fr && end ? " fl" : ""}" style="width:${g.w}px;background:${g.color};${fr ? `left:${offs[g.i]}px` : ""}">${esc(g.g)}</div>`;
  }
  h += `</div><div class="hrow"><div class="hc f" style="left:0;width:${RN}px;cursor:default"></div>`;
  vcols.forEach((c, i) => {
    const si = sortK === c.k ? `<span class="si">${sortDir > 0 ? "▲" : "▼"}</span>` : "";
    h += `<div class="hc${fz(i)}" data-h="${i}" title="${esc(c.label)}" style="width:${c.w}px;background:${c.color};${i < frozenN ? `left:${offs[i]}px` : ""}">${esc(c.label)}${si}</div>`;
  });
  h += "</div>";
  if (showFilters) {
    h += `<div class="hrow"><div class="hf f" style="left:0;width:${RN}px"></div>`;
    vcols.forEach((c, i) => {
      const st = `width:${c.w}px;${i < frozenN ? `left:${offs[i]}px` : ""}`;
      const v = filters[c.k] || "";
      h += c.type === "select"
        ? `<div class="hf${fz(i)}" style="${st}"><select data-f="${c.k}"><option value="">전체</option>${c.options.map((o) => `<option${o === v ? " selected" : ""}>${esc(o)}</option>`).join("")}</select></div>`
        : `<div class="hf${fz(i)}" style="${st}"><input data-f="${c.k}" value="${esc(v)}" placeholder="필터"></div>`;
    });
    h += "</div>";
  }
  const keepT = grid.scrollTop, keepL = grid.scrollLeft;
  grid.innerHTML = `<div id="gin" style="width:${totalW}px"><div class="hdr">${h}</div><div id="body" style="height:${nRows() * ROWH}px"></div></div>`;
  body = $("#body");
  updateFoot();
  grid.scrollTop = keepT; grid.scrollLeft = keepL;
  renderRows();
}

grid.addEventListener("click", (e) => {
  const h = e.target.closest(".hc[data-h]");
  if (!h) return;
  const k = vcols[+h.dataset.h].k;
  if (sortK !== k) { sortK = k; sortDir = 1; } else if (sortDir === 1) sortDir = -1; else sortK = null;
  layout(); refreshView();
});
const onFilter = (e) => { const k = e.target.dataset.f; if (k === undefined) return; filters[k] = e.target.value; refreshView(); };
grid.addEventListener("input", onFilter);
grid.addEventListener("change", onFilter);

/* ───────── 행 렌더링 ───────── */
function selRange() {
  if (!sel) return null;
  return { r1: Math.min(sel.ar, sel.fr), r2: Math.max(sel.ar, sel.fr), c1: Math.min(sel.ac, sel.fc), c2: Math.max(sel.ac, sel.fc) };
}
function renderRows() {
  if (!body) return;
  if (editing) { dirty = true; return; }
  const st = grid.scrollTop, vh = grid.clientHeight;
  const first = Math.max(0, Math.floor(st / ROWH) - 3), last = Math.min(nRows() - 1, Math.ceil((st + vh) / ROWH) + 3);
  const rg = selRange(), ed = canEdit();
  let h = "";
  for (let r = first; r <= last; r++) {
    const row = rowAt(r);
    const inRows = rg && r >= rg.r1 && r <= rg.r2;
    const wholeRow = inRows && rg.c1 === 0 && rg.c2 === vcols.length - 1;
    h += `<div class="row${r % 2 ? " alt" : ""}" style="top:${r * ROWH}px;width:${totalW}px"><div class="cell rn f${wholeRow ? " rs" : ""}" data-rn="${r}" style="left:0;width:${RN}px${r >= view.length ? ";color:#c3cad2" : ""}">${r + 1}</div>`;
    for (let c = 0; c < vcols.length; c++) {
      const col = vcols[c], v = row.d[col.k];
      let cls = "cell";
      if (c < frozenN) cls += " f" + (c === frozenN - 1 ? " fl" : "");
      if (col.type === "number") cls += " num";
      if (typeof v === "number" && v < 0) cls += " neg";
      const active = sel && r === sel.ar && c === sel.ac;
      if (rg && inRows && c >= rg.c1 && c <= rg.c2 && !(active && rg.r1 === rg.r2 && rg.c1 === rg.c2)) cls += " rng";
      if (active) cls += " sel";
      if (col.type === "select" && ed && !v) cls += " caret";
      let paint = col.bg ? `background:${col.bg};` : "";
      const refund = row.d._c === "r" || (refundK && Number(row.d[refundK]) < 0);
      const tag = refund ? TAGS.r : TAGS[row.d[SK + col.k]];
      if (tag && (refund || tagOk(row.d[SK + col.k], col))) paint = `background:${tag.bg};color:${tag.fg};font-weight:700;`;
      const style = `width:${col.w}px;${paint}${c < frozenN ? `left:${offs[c]}px` : ""}`;
      const inner = active && ed ? `${esc(display(col, v))}<input class="ed ghost" autocomplete="off" spellcheck="false" autocapitalize="off" aria-label="셀 입력">` : esc(display(col, v));
      h += `<div class="${cls}" data-r="${r}" data-c="${c}" style="${style}">${inner}</div>`;
    }
    h += "</div>";
  }
  body.innerHTML = h;
  focusActive();
}
function focusActive() {
  if (!gridActive) return;
  const inp = body.querySelector("input.ed");
  (inp || grid).focus({ preventScroll: true });
}
let progScroll = false;
grid.addEventListener("scroll", () => {
  if (progScroll) progScroll = false;
  else if (editing) {
    const first = Math.floor(grid.scrollTop / ROWH) - 1, last = Math.ceil((grid.scrollTop + grid.clientHeight) / ROWH) + 1;
    if (editing.r < first || editing.r > last) commitEdit();
    return;
  }
  requestAnimationFrame(renderRows);
});
addEventListener("resize", () => { if (ready) { layout(); } });
document.addEventListener("focusin", (e) => { if (!(body && body.contains(e.target)) && !$("#pop").contains(e.target) && e.target !== grid) gridActive = false; });

/* ───────── 선택 / 마우스 ───────── */
function setSel(r, c, extend = false) {
  r = Math.max(0, Math.min(nRows() - 1, r)); c = Math.max(0, Math.min(vcols.length - 1, c));
  if (extend && sel) { sel.fr = r; sel.fc = c; } else sel = { ar: r, ac: c, fr: r, fc: c };
}
function ensureVisible(r, c) {
  const vh = grid.clientHeight - headH, top = r * ROWH, st0 = grid.scrollTop, sl0 = grid.scrollLeft;
  if (top < grid.scrollTop) grid.scrollTop = top;
  else if (top + ROWH > grid.scrollTop + vh) grid.scrollTop = top + ROWH - vh;
  if (c >= frozenN) {
    const fw = frozenN ? offs[frozenN - 1] + vcols[frozenN - 1].w : RN;
    const L = offs[c], R = L + vcols[c].w;
    if (L < grid.scrollLeft + fw) grid.scrollLeft = L - fw;
    else if (R > grid.scrollLeft + grid.clientWidth) grid.scrollLeft = R - grid.clientWidth;
  }
  if (grid.scrollTop !== st0 || grid.scrollLeft !== sl0) progScroll = true;
}
let dragging = false, lastDown = { t: 0, r: -1, c: -1 };
grid.addEventListener("mousedown", (e) => {
  if (e.target.closest(".hdr") || !body || !body.contains(e.target)) return;
  if (e.target.classList.contains("ed") && editing) return;
  const cell = e.target.closest(".cell"); if (!cell) return;
  if (editing) commitEdit(true);
  gridActive = true; hidePop();
  if (cell.dataset.rn !== undefined) {
    const r = +cell.dataset.rn;
    if (e.shiftKey && sel) { sel.fr = r; sel.fc = vcols.length - 1; } else sel = { ar: r, ac: 0, fr: r, fc: vcols.length - 1 };
    dragging = "row";
  } else {
    const r = +cell.dataset.r, c = +cell.dataset.c;
    const dbl = Date.now() - lastDown.t < 400 && lastDown.r === r && lastDown.c === c;
    lastDown = { t: Date.now(), r, c };
    setSel(r, c, e.shiftKey);
    dragging = "cell";
    if (dbl && canEdit()) { dragging = false; renderRows(); startEdit(); e.preventDefault(); return; }
  }
  e.preventDefault();
  renderRows();
});
document.addEventListener("mousemove", (e) => {
  if (!dragging || !sel) return;
  const el = document.elementFromPoint(e.clientX, e.clientY), cell = el && el.closest && el.closest(".cell");
  if (!cell) return;
  let r, c;
  if (dragging === "row") { if (cell.dataset.rn === undefined && cell.dataset.r === undefined) return; r = +(cell.dataset.rn ?? cell.dataset.r); c = vcols.length - 1; }
  else { if (cell.dataset.r === undefined) return; r = +cell.dataset.r; c = +cell.dataset.c; }
  if (r !== sel.fr || c !== sel.fc) { sel.fr = r; sel.fc = c; renderRows(); }
});
document.addEventListener("mouseup", () => { dragging = false; });

/* ───────── 편집 ───────── */
function liveInput() { return body && body.querySelector("input.ed"); }
function startEdit(initial) {
  if (!canEdit() || !sel || editing) return;
  renderRows();
  const inp = liveInput(); if (!inp) return;
  const col = vcols[sel.ac], row = rowAt(sel.ar);
  editing = { id: row.id, r: sel.ar, c: sel.ac, k: col.k, orig: row.d[col.k] };
  inp.classList.remove("ghost"); inp.classList.add("live");
  inp.value = initial !== undefined ? initial : rawText(editing.orig);
  gridActive = true; inp.focus({ preventScroll: true });
  const n = inp.value.length; inp.setSelectionRange(n, n);
  showPop();
}
function cancelEdit() { editing = null; hidePop(); const had = dirty; dirty = false; renderRows(); return had; }
function commitEdit(noMove) {
  if (!editing) return;
  const e = editing, inp = liveInput(); editing = null; hidePop();
  const val = inp ? inp.value : "";
  const col = S.cols.find((c) => c.k === e.k);
  if (rowMap.has(e.id) || isVirtual(e.id)) {
    const nv = parseInput(col, val);
    if (!same(nv, e.orig)) doWrite([{ id: e.id, k: e.k, v: nv }]);
  }
  dirty = false; renderRows();
}
function move(dr, dc, extend = false) {
  if (!sel) return;
  if (extend) { sel.fr = Math.max(0, Math.min(nRows() - 1, sel.fr + dr)); sel.fc = Math.max(0, Math.min(vcols.length - 1, sel.fc + dc)); ensureVisible(sel.fr, sel.fc); }
  else { setSel(sel.ar + dr, sel.ac + dc); ensureVisible(sel.ar, sel.ac); }
  renderRows();
}

let pendingEnter = false;
grid.addEventListener("compositionstart", (e) => { if (e.target.classList.contains("ed") && !editing) beginLive(); });
grid.addEventListener("compositionend", (e) => {
  if (pendingEnter && editing) { pendingEnter = false; setTimeout(() => { commitEdit(); move(1, 0); }, 0); }
});
function beginLive() {
  if (!canEdit() || !sel || editing) return;
  const inp = liveInput(); if (!inp) return;
  const col = vcols[sel.ac], row = rowAt(sel.ar);
  editing = { id: row.id, r: sel.ar, c: sel.ac, k: col.k, orig: row.d[col.k] };
  inp.classList.remove("ghost"); inp.classList.add("live");
}
grid.addEventListener("input", (e) => {
  if (!e.target.classList.contains("ed")) return;
  if (!editing) beginLive();
  editing.typed = true;
  showPop();
});

grid.addEventListener("keydown", (e) => {
  if (!sel || !body) return;
  if (e.target.dataset && e.target.dataset.f !== undefined) return;
  const meta = e.ctrlKey || e.metaKey;
  if (meta && e.key.toLowerCase() === "z") { e.preventDefault(); if (editing) cancelEdit(); else if (e.shiftKey) redo(); else undo(); return; }
  if (meta && e.key.toLowerCase() === "y") { e.preventDefault(); if (!editing) redo(); return; }
  if (editing) {
    if (e.isComposing || e.keyCode === 229) { if (e.key === "Enter") pendingEnter = true; return; }
    if (e.key === "Enter") { e.preventDefault(); commitEdit(); move(1, 0); }
    else if (e.key === "Tab") { e.preventDefault(); commitEdit(); move(0, e.shiftKey ? -1 : 1); }
    else if (e.key === "Escape") { e.preventDefault(); cancelEdit(); }
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const items = [...$("#pop").children].filter((x) => x.dataset.v !== undefined);
      if (!$("#pop").classList.contains("hidden") && items.length) {
        popIdx = (popIdx + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
        items.forEach((x, i) => x.classList.toggle("hi", i === popIdx));
        liveInput().value = items[popIdx].dataset.v;
      } else { commitEdit(); move(e.key === "ArrowDown" ? 1 : -1, 0); }
    }
    return;
  }
  if (e.code === "Space" && !e.altKey && (e.shiftKey !== meta) && sel) {   // Shift+Space: 행 전체 선택 / Ctrl+Space: 열 전체 선택
    e.preventDefault();
    const rg = selRange();
    if (e.shiftKey) sel = { ar: rg.r1, ac: 0, fr: rg.r2, fc: vcols.length - 1 };
    else sel = { ar: 0, ac: rg.c1, fr: Math.max(0, view.length - 1), fc: rg.c2 };
    renderRows(); return;
  }
  if (meta) {
    const k = e.key.toLowerCase();
    if (k === "v" && e.altKey) { e.preventDefault(); if (canEdit()) dlgPasteSpecial(); return; }       // Ctrl+Alt+V 선택하여 붙여넣기
    if (k === "v" && e.shiftKey) { pasteFlag = "values"; setTimeout(() => (pasteFlag = null), 800); return; } // Ctrl+Shift+V 값만 붙여넣기
    const dir = { arrowup: [-1, 0], arrowdown: [1, 0], arrowleft: [0, -1], arrowright: [0, 1] }[k];
    if (dir) { e.preventDefault(); jumpSel(dir[0], dir[1], e.shiftKey); return; }                      // Ctrl+방향키
    if (k === "home") { e.preventDefault(); setSel(0, 0, e.shiftKey); ensureVisible(sel.fr, sel.fc); renderRows(); return; }
    if (k === "end") { e.preventDefault(); setSel(Math.max(0, view.length - 1), vcols.length - 1, e.shiftKey); ensureVisible(sel.fr, sel.fc); renderRows(); return; }
    if (k === "a") { e.preventDefault(); sel = { ar: 0, ac: 0, fr: Math.max(0, view.length - 1), fc: vcols.length - 1 }; renderRows(); return; }
    if (k === "d" && canEdit()) { e.preventDefault(); fillSel("down"); return; }                        // Ctrl+D 아래로 채우기
    if (k === "r" && canEdit()) { e.preventDefault(); fillSel("right"); return; }                       // Ctrl+R 오른쪽으로 채우기
    if (k === ";" && canEdit()) {                                                                       // Ctrl+; 오늘 날짜
      e.preventDefault(); const d = new Date(), p = (n) => String(n).padStart(2, "0");
      doWrite([{ id: rowAt(sel.ar).id, k: vcols[sel.ac].k, v: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` }]); return;
    }
    return; // 복사/붙여넣기는 copy·paste 이벤트에서 처리
  }
  const ext = e.shiftKey;
  switch (e.key) {
    case "ArrowDown": e.preventDefault(); move(1, 0, ext); break;
    case "ArrowUp": e.preventDefault(); move(-1, 0, ext); break;
    case "ArrowLeft": e.preventDefault(); move(0, -1, ext); break;
    case "ArrowRight": e.preventDefault(); move(0, 1, ext); break;
    case "Tab": e.preventDefault(); move(0, e.shiftKey ? -1 : 1); break;
    case "PageDown": e.preventDefault(); move(15, 0, ext); break;
    case "PageUp": e.preventDefault(); move(-15, 0, ext); break;
    case "Home": e.preventDefault(); setSel(sel.ar, 0, ext); ensureVisible(sel.fr, 0); renderRows(); break;
    case "End": e.preventDefault(); setSel(sel.ar, vcols.length - 1, ext); ensureVisible(sel.fr, vcols.length - 1); renderRows(); break;
    case "Enter": case "F2": e.preventDefault(); if (canEdit()) startEdit(); else move(1, 0); break;
    case "Delete": case "Backspace": e.preventDefault(); clearSelection(); break;
  }
});

/* ───────── 엑셀식 이동/채우기/행 색상 ───────── */
function jumpSel(dr, dc, extend) {
  const R = nRows(), C = vcols.length;
  const has = (r, c) => { const v = rowAt(r).d[vcols[c].k]; return v !== undefined && v !== null && v !== ""; };
  const inb = (r, c) => r >= 0 && r < R && c >= 0 && c < C;
  let r = extend ? sel.fr : sel.ar, c = extend ? sel.fc : sel.ac;
  let nr = r + dr, nc = c + dc;
  if (!inb(nr, nc)) return;
  if (has(r, c) && has(nr, nc)) { while (inb(nr + dr, nc + dc) && has(nr + dr, nc + dc)) { nr += dr; nc += dc; } }
  else { while (inb(nr, nc) && !has(nr, nc)) { nr += dr; nc += dc; } if (!inb(nr, nc)) { nr -= dr; nc -= dc; } }
  setSel(nr, nc, extend); ensureVisible(sel.fr, sel.fc); renderRows();
}
function fillSel(dir) {
  const rg = selRange(), ops = [];
  if (dir === "down") {
    let from = rg.r1; const to = rg.r2;
    if (rg.r1 === rg.r2) { if (rg.r1 === 0) return; from = rg.r1 - 1; }
    for (let c = rg.c1; c <= rg.c2; c++) { const sd = rowAt(from).d, v = sd[vcols[c].k] ?? "", st = sd[SK + vcols[c].k] ?? ""; for (let r = from + 1; r <= Math.max(to, from + 1); r++) { if (c === rg.c1) ops.push({ id: rowAt(r).id, k: "_c", v: sd._c ?? "" }); ops.push({ id: rowAt(r).id, k: vcols[c].k, v }); ops.push({ id: rowAt(r).id, k: SK + vcols[c].k, v: st }); } }
  } else {
    let from = rg.c1; const to = rg.c2;
    if (rg.c1 === rg.c2) { if (rg.c1 === 0) return; from = rg.c1 - 1; }
    for (let r = rg.r1; r <= rg.r2; r++) { const row = rowAt(r), v = row.d[vcols[from].k] ?? "", st = row.d[SK + vcols[from].k] ?? ""; for (let c = from + 1; c <= Math.max(to, from + 1); c++) { ops.push({ id: row.id, k: vcols[c].k, v }); ops.push({ id: row.id, k: SK + vcols[c].k, v: tagOk(st, vcols[c]) ? st : "" }); } }
  }
  doWrite(ops);
}
function applyTag(tag) {
  if (!canEdit()) return;
  if (!sel) return toast("색을 넣을 셀을 먼저 선택하세요.");
  const rg = selRange(), ops = [];
  for (let r = rg.r1; r <= Math.min(rg.r2, view.length - 1); r++) {
    const row = view[r];
    if (tag === "r") { if (row.d._c !== "r") ops.push({ id: row.id, k: "_c", v: "r" }); continue; }   // 환불: 행 전체
    if (tag === "" && row.d._c) ops.push({ id: row.id, k: "_c", v: "" });
    for (let c = rg.c1; c <= rg.c2; c++) {
      const col = vcols[c], key = SK + col.k, cur = row.d[key] ?? "";
      if (tag === "") { if (cur) ops.push({ id: row.id, k: key, v: "" }); continue; }
      if (!tagOk(tag, col)) continue;
      if (cur !== tag) ops.push({ id: row.id, k: key, v: tag });
    }
  }
  if (!ops.length) return toast(tag === "p" ? "선지급(주황)은 '담당자' 열의 셀에만 넣을 수 있습니다." : tag ? "용돈·잔금 색은 '계약상세정보' / '검수' 열의 셀에만 넣을 수 있습니다." : "해제할 색이 없습니다.");
  doWrite(ops); gridActive = true; renderRows();
}
document.querySelectorAll(".chip").forEach((b) => {
  b.addEventListener("mousedown", (e) => e.preventDefault());
  b.addEventListener("click", () => applyTag(b.dataset.tag));
});

/* ───────── 쓰기 / 되돌리기 ───────── */
// 되돌리기 한 단계 = { cells:[{id,k,v}] (이전 값), created:[새로 만든 행 id] }  /  다시 실행용 = { cells, rows:{ids,snaps} }
const snapRow = (id) => ({ ...(rowMap.get(id) || {}) });   // _o(행 순서)도 함께 보관해서 되살릴 때 제자리로 돌아옴
const curVal = (id, k) => rowMap.get(id)?.[k] ?? "";
async function doWrite(ops, record = true) {
  if (!canEdit() || !ops.length) return;
  const real = ops.filter((o) => !isVirtual(o.id)), virt = ops.filter((o) => isVirtual(o.id) && o.v !== "" && o.v != null);
  const entry = { cells: real.map((o) => ({ id: o.id, k: o.k, v: curVal(o.id, o.k) })), created: null };
  setSync(true);
  try {
    if (real.length) await be.writeCells(S.id, real);
    if (virt.length) {   // 맨 아래 빈 행에 입력 → 새 행으로 저장 (사이의 빈 행도 위치 유지를 위해 함께 생성)
      const n = Math.max(...virt.map((o) => +o.id.slice(2))) + 1, rows = Array.from({ length: n }, () => ({}));
      for (const o of virt) rows[+o.id.slice(2)][o.k] = o.v;
      entry.created = await be.addRows(S.id, rows);
    }
    if (record && (entry.cells.length || entry.created)) { undoStack.push(entry); redoStack = []; if (undoStack.length > 50) undoStack.shift(); }
  } catch (e) { toast("저장 실패: " + (e.code === "permission-denied" ? "수정 권한이 없습니다." : e.message)); setSync(false, "저장 실패"); }
}
// 한 단계를 적용하고, 그 반대 단계(다시 실행/되돌리기용)를 돌려준다
async function applyEntry(e) {
  const inv = { cells: e.cells.map((c) => ({ id: c.id, k: c.k, v: curVal(c.id, c.k) })), created: null, rows: null };
  setSync(true);
  if (e.rows) {   // 지워졌던 새 행을 다시 만든다 (id가 바뀔 수 있어 스택 안의 id도 함께 바꾼다)
    const nids = await be.addRows(S.id, e.rows.snaps), map = new Map(e.rows.ids.map((o, i) => [o, nids[i]]));
    const fix = (c) => { if (map.has(c.id)) c.id = map.get(c.id); };
    [...undoStack, ...redoStack].forEach((x) => { x.cells.forEach(fix); if (x.created) x.created = x.created.map((i) => map.get(i) || i); if (x.rows) x.rows.ids = x.rows.ids.map((i) => map.get(i) || i); });
    inv.created = nids;
  }
  const ops = e.cells.map((c) => ({ id: c.id, k: c.k, v: c.v }));
  if (ops.length) await be.writeCells(S.id, ops);
  if (e.created) {   // 이 단계에서 만들어진 행을 지운다 (내용은 보관해 두었다가 다시 실행 때 복원)
    inv.rows = { ids: e.created, snaps: e.created.map(snapRow) };
    await be.deleteRows(S.id, e.created);
  }
  return inv;
}
async function undo() {
  const e = undoStack.pop(); if (!e) return toast("되돌릴 내용이 없습니다.");
  try { redoStack.push(await applyEntry(e)); } catch (err) { toast("되돌리기 실패: " + err.message); }
}
async function redo() {
  const e = redoStack.pop(); if (!e) return toast("다시 실행할 내용이 없습니다.");
  try { undoStack.push(await applyEntry(e)); } catch (err) { toast("다시 실행 실패: " + err.message); }
}
function clearSelection() {
  if (!canEdit()) return;
  const rg = selRange(), ops = [];
  for (let r = rg.r1; r <= Math.min(rg.r2, view.length - 1); r++) for (let c = rg.c1; c <= rg.c2; c++) if (view[r].d[vcols[c].k] !== undefined) ops.push({ id: view[r].id, k: vcols[c].k, v: "" });
  if (ops.length > 30 && !confirm(`${ops.length}개 셀의 내용을 지울까요?`)) return;
  doWrite(ops);
}

/* ───────── 복사 / 붙여넣기 ───────── */
function parseTSV(t) {
  const rows = []; let row = [], cur = "", q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"' && cur === "") q = true;
    else if (ch === "\t") { row.push(cur); cur = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && t[i + 1] === "\n") i++; row.push(cur); rows.push(row); row = []; cur = ""; }
    else cur += ch;
  }
  if (cur !== "" || row.length) { row.push(cur); rows.push(row); }
  return rows;
}
document.addEventListener("copy", (e) => {
  if (!gridActive || editing || !sel) return;
  const rg = selRange(), lines = [], styles = [], rowTags = [], whole = rg.c1 === 0 && rg.c2 === vcols.length - 1;
  for (let r = rg.r1; r <= rg.r2; r++) {
    const cells = [], row = rowAt(r), st = [];
    for (let c = rg.c1; c <= rg.c2; c++) {
      st.push(row.d[SK + vcols[c].k] || "");
      const t = rawText(row.d[vcols[c].k]);
      cells.push(/[\t\n"]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t);
    }
    lines.push(cells.join("\t")); styles.push(st); rowTags.push(row.d._c || "");
  }
  const text = lines.join("\n");
  clip = { text, styles, rowTags: whole ? rowTags : null };         // 이 사이트 안에서 복사한 경우 셀 색상(서식)도 함께 붙여넣기 위해 기억
  e.clipboardData.setData("text/plain", text);
  e.preventDefault();
});
const norm = (t) => String(t).replace(/\r\n/g, "\n").replace(/\n+$/, "");
document.addEventListener("paste", (e) => {
  if (!gridActive || editing || !sel || !canEdit()) return;
  e.preventDefault();
  const mode = pasteFlag || "all"; pasteFlag = null;
  doPaste(e.clipboardData.getData("text/plain"), mode);
});
// mode: all(값+셀 색상, 이 사이트에서 복사한 경우) / values(값만) / format(셀 색상만)
async function doPaste(text, mode = "all") {
  if (!canEdit() || !sel) return;
  const useClip = !!clip && norm(clip.text) === norm(text);
  if (mode === "format" && !useClip) return toast("서식(셀 색상)은 이 사이트 안에서 복사한 내용만 붙여넣을 수 있습니다.");
  const rg = selRange(), ops = [];
  const m = parseTSV(text);
  if (mode !== "format") {
    if (!m.length) return;
    if (m.length === 1 && m[0].length === 1 && (rg.r2 > rg.r1 || rg.c2 > rg.c1)) {
      for (let r = rg.r1; r <= rg.r2; r++) for (let c = rg.c1; c <= rg.c2; c++) ops.push({ id: rowAt(r).id, k: vcols[c].k, v: parseInput(vcols[c], m[0][0]) });
    } else {
      // 구글시트/엑셀에서 복사한 내용은 숨김 열(I, O, P, Z …)의 칸도 포함하므로, 숨김 열까지 포함한 전체 열 순서에 맞춰 붙입니다.
      // 이 사이트 안에서 복사한 내용은 화면에 보이는 열 기준으로 붙입니다.
      const cols = useClip ? vcols : S.cols, c0 = cols.findIndex((c) => c.k === vcols[rg.c1].k);
      m.forEach((line, i) => line.forEach((t, j) => {
        const col = cols[c0 + j]; if (!col) return;
        ops.push({ id: rowAt(rg.r1 + i).id, k: col.k, v: parseInput(col, t) });
      }));
    }
  }
  if (mode !== "values" && useClip) {
    if (clip.rowTags) clip.rowTags.forEach((t, i) => ops.push({ id: rowAt(rg.r1 + i).id, k: "_c", v: t }));   // 행 전체를 복사한 경우 환불(행 색)도 함께
    const cs = clip.styles, h = cs.length, w = cs[0].length;
    const fillAll = h === 1 && w === 1 && (rg.r2 > rg.r1 || rg.c2 > rg.c1);
    const H = fillAll ? rg.r2 - rg.r1 + 1 : h, W = fillAll ? rg.c2 - rg.c1 + 1 : w;
    for (let i = 0; i < H; i++) for (let j = 0; j < W; j++) {
      const c = rg.c1 + j; if (c >= vcols.length) continue;
      const t = fillAll ? cs[0][0] : cs[i][j];
      ops.push({ id: rowAt(rg.r1 + i).id, k: SK + vcols[c].k, v: tagOk(t, vcols[c]) ? t : "" });
    }
  }
  const nv = new Set(ops.filter((o) => isVirtual(o.id)).map((o) => o.id)).size;
  if (ops.length > 60 && !confirm(`붙여넣기: 셀 ${ops.length}개를 입력합니다${nv ? ` (새 행 ${nv}개 추가)` : ""}. 진행할까요?`)) return;
  await doWrite(ops);
}
function dlgPasteSpecial() {
  openDlg(`<h2>선택하여 붙여넣기</h2>
    <p class="muted" style="margin:0">클립보드에 복사한 내용을 선택한 셀부터 붙여넣습니다.</p>
    <button type="button" class="btn" data-ps="values">값만 붙여넣기 <span class="muted">(Ctrl+Shift+V)</span></button>
    <button type="button" class="btn" data-ps="all">값 + 셀 색상 붙여넣기 <span class="muted">(Ctrl+V)</span></button>
    <button type="button" class="btn" data-ps="format">셀 색상(서식)만 붙여넣기</button>
    <div class="err" id="pserr"></div>${actions()}`);
  dlgBody.querySelectorAll("[data-ps]").forEach((b) => (b.onclick = async () => {
    try { const t = await navigator.clipboard.readText(); dlg.close(); gridActive = true; await doPaste(t, b.dataset.ps); renderRows(); }
    catch { $("#pserr").textContent = "클립보드를 읽지 못했습니다. 브라우저의 붙여넣기 허용을 눌러 주세요."; }
  }));
}

/* ───────── 행 추가 / 삭제 ───────── */
$("#bDel").onclick = async () => {
  if (!sel) return toast("삭제할 행의 번호(왼쪽 숫자)를 먼저 선택하세요.");
  const rg = selRange(), ids = view.slice(rg.r1, rg.r2 + 1).map((r) => r.id);
  if (!ids.length) return toast("삭제할 행은 데이터가 있는 행이어야 합니다.");
  if (!confirm(`선택한 ${ids.length}개 행을 삭제할까요?\n(Ctrl+Z 로 되돌릴 수 있습니다)`)) return;
  setSync(true);
  try {
    const snaps = ids.map(snapRow);
    await be.deleteRows(S.id, ids); sel = null;
    undoStack.push({ cells: [], rows: { ids, snaps } }); redoStack = [];
  } catch (e) { toast("삭제 실패: " + e.message); }
};
$("#bUndo").onclick = () => undo();

/* ───────── 행 추가 / 열 추가 ───────── */
// 선택한 행(여러 행이면 그 개수만큼) 위/아래에 빈 행을 끼워 넣는다
async function insertRows(where) {
  if (!canEdit()) return;
  if (!sel) return toast("기준이 될 행(셀)을 먼저 선택하세요.");
  if (!padOn()) return toast("검색·열 필터·정렬을 끈 상태에서 행을 추가할 수 있습니다.");
  const rg = selRange(), n = Math.min(200, rg.r2 - rg.r1 + 1);
  const at = Math.min(view.length, where === "above" ? rg.r1 : rg.r2 + 1);
  const prevO = at > 0 ? view[at - 1].d._o || 0 : 0, nextO = at < view.length ? view[at].d._o || prevO + 1 : prevO + 1;
  const rows = Array.from({ length: n }, (_, i) => ({ _o: prevO + ((nextO - prevO) * (i + 1)) / (n + 1) }));
  setSync(true);
  try {
    const ids = await be.addRows(S.id, rows);
    undoStack.push({ cells: [], created: ids }); redoStack = [];
    sel = { ar: at, ac: rg.c1, fr: at + n - 1, fc: rg.c2 }; gridActive = true;
    ensureVisible(at, rg.c1); renderRows(); focusActive();
  } catch (e) { toast("행 추가 실패: " + e.message); }
}
$("#bRowUp").onclick = () => insertRows("above");
$("#bRowDn").onclick = () => insertRows("below");

// 선택한 열의 왼쪽/오른쪽에 새 열을 끼워 넣는다 (이름을 입력받음). 열 구성은 데이터 파일에 함께 저장된다.
function insertCol(where) {
  if (!canEdit()) return;
  if (!sel) return toast("기준이 될 열(셀)을 먼저 선택하세요.");
  const base = vcols[where === "left" ? Math.min(sel.ac, sel.fc) : Math.max(sel.ac, sel.fc)];
  openDlg(`<h2>열 추가</h2>
    <p class="muted" style="margin:0">「${esc(base.label)}」 열의 ${where === "left" ? "왼쪽" : "오른쪽"}에 새 열을 추가합니다.</p>
    <label>열 이름<input id="ncn" autocomplete="off" placeholder="예: 메모2"></label>
    <label>형식<select id="nct"><option value="text">글자</option><option value="number">숫자 (합계 표시)</option><option value="date">날짜</option></select></label>
    <div class="err" id="ncerr"></div>${actions(`<button type="button" class="btn primary" id="ncok">추가</button>`)}`);
  setTimeout(() => $("#ncn")?.focus(), 30);
  const go = () => {
    const name = $("#ncn").value.trim();
    if (!name) return ($("#ncerr").textContent = "열 이름을 입력하세요.");
    const type = $("#nct").value, idx = S.cols.findIndex((c) => c.k === base.k) + (where === "right" ? 1 : 0);
    const nc = { k: "x" + Date.now().toString(36), i: -1, label: name, group: base.group, type, w: type === "text" ? 130 : 100, color: base.color, added: true };
    if (type === "number") { nc.comma = true; nc.sum = true; }
    if (type === "date") nc.fmt = "ymd";
    const cols = S.cols.slice(); cols.splice(idx, 0, nc);
    be.setMeta((m) => { (m.layout ||= {})[S.id] = cols; });
    S.cols = cols; dlg.close();
    rebuildRows(); layout(); refreshView();
    const ci = vcols.findIndex((c) => c.k === nc.k), r = sel ? Math.min(sel.ar, sel.fr) : 0;
    if (ci >= 0) { sel = { ar: r, ac: ci, fr: r, fc: ci }; gridActive = true; ensureVisible(r, ci); renderRows(); }
  };
  $("#ncok").onclick = go;
  $("#ncn").onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); go(); } };
}
$("#bColL").onclick = () => insertCol("left");
$("#bColR").onclick = () => insertCol("right");
$("#bColDel").onclick = () => {
  if (!canEdit() || !sel) return toast("삭제할 열(셀)을 먼저 선택하세요.");
  const col = vcols[sel.ac];
  if (!col.added) return toast("직접 추가한 열만 삭제할 수 있습니다.");
  if (!confirm(`추가한 열 「${col.label}」 을 삭제할까요?\n(이 열에 입력한 내용은 화면에서 사라집니다)`)) return;
  const cols = S.cols.filter((c) => c.k !== col.k);
  be.setMeta((m) => { (m.layout ||= {})[S.id] = cols; });
  S.cols = cols; sel = null; layout(); refreshView();
};
function rebuildRows() {   // 열 구성이 바뀐 뒤 검색용 문자열을 다시 만든다
  allRows = allRows.map((r) => { let t = ""; for (const c of S.cols) { const v = r.d[c.k]; if (v !== undefined) t += display(c, v) + "\u0001"; } return { ...r, s: t.toLowerCase() }; });
}

/* ───────── 연도 / 월 추가 (매출시트) ───────── */
function dlgAddYear() {
  if (!canEdit()) return;
  const years = [...new Set(salesList().map((x) => x.year))], next = years.length ? Math.max(...years) + 1 : new Date().getFullYear();
  openDlg(`<h2>연도 추가</h2>
    <label>연도<input id="ny" type="number" min="2000" max="2100" value="${next}"></label>
    <label style="flex-direction:row;align-items:center;gap:8px;font-weight:500"><input type="checkbox" id="nyall" checked style="width:auto"> 1월~12월 빈 시트를 한꺼번에 만들기 <span class="muted">(끄면 1월만 만들고, 나머지는 ＋ 월 로 추가)</span></label>
    <div class="err" id="nyerr"></div>${actions(`<button type="button" class="btn primary" id="nyok">추가</button>`)}`);
  $("#nyok").onclick = () => {
    const y = +$("#ny").value;
    if (!(y >= 2000 && y <= 2100)) return ($("#nyerr").textContent = "2000~2100 사이의 연도를 입력하세요.");
    if (years.includes(y)) return ($("#nyerr").textContent = `${y}년은 이미 있습니다.`);
    const base = salesList().filter((x) => x.year === Math.max(...years, y)).slice(-1)[0];
    const months = $("#nyall").checked ? Array.from({ length: 12 }, (_, i) => i + 1) : [1];
    beS.setMeta((m) => {
      (m.years ||= {})[y] = months;
      if (base && m.layout?.[base.id]) for (const i of months) (m.layout ||= {})[salesId(y, i)] = m.layout[base.id].map((c) => ({ ...c }));
    });
    for (const i of months) beS.addSheet(salesId(y, i));
    dlg.close(); section.year = y; buildTabs(); openSheet(salesId(y, 1)); setSync(true);
  };
}
// 비어 있는 월 시트 삭제 (잘못 만든 월 정리용)
function deleteMonth() {
  if (section.cur !== "sales" || !canEdit() || !S.id) return;
  if (allRows.length) return toast(`${S.name} 시트에 데이터가 ${allRows.length}행 있어 삭제할 수 없습니다. 비어 있는 월만 삭제할 수 있습니다.`);
  if (!confirm(`${S.name} 빈 시트를 삭제할까요?`)) return;
  const [y, m] = [S.year ?? section.year, +S.id.split("-")[1]], id = S.id;
  if (unsub) { unsub(); unsub = null; }
  beS.setMeta((mt) => { mt.years[y] = (mt.years[y] || []).filter((x) => x !== m); if (!mt.years[y].length) delete mt.years[y]; if (mt.layout) delete mt.layout[id]; });
  beS.removeSheet(id);
  lastOpen.sales = null; openSection("sales");
}
function dlgAddMonth() {
  if (!canEdit() || section.year == null) return;
  const have = new Set(salesList().filter((x) => x.year === section.year).map((x) => x.month));
  const miss = Array.from({ length: 12 }, (_, i) => i + 1).filter((m) => !have.has(m));
  if (!miss.length) return toast(`${section.year}년은 1월~12월이 모두 있습니다.`);
  openDlg(`<h2>월 추가 (${section.year}년)</h2>
    <label>추가할 월<select id="nm">${miss.map((m) => `<option value="${m}">${m}월</option>`).join("")}</select></label>
    ${actions(`<button type="button" class="btn primary" id="nmok">추가</button>`)}`);
  $("#nmok").onclick = () => {
    const m = +$("#nm").value, y = section.year, id = salesId(y, m);
    const base = salesList().filter((x) => x.year === y).slice(-1)[0];
    beS.setMeta((mt) => {
      const a = ((mt.years ||= {})[y] ||= []); if (!a.includes(m)) a.push(m); a.sort((p, q) => p - q);
      if (base && mt.layout?.[base.id]) (mt.layout ||= {})[id] = mt.layout[base.id].map((c) => ({ ...c }));
    });
    beS.addSheet(id);
    dlg.close(); buildTabs(); openSheet(id); setSync(true);
  };
}

/* ───────── 검색 / 보기 옵션 ───────── */
$("#q").addEventListener("input", (e) => { search = e.target.value; refreshView(); });
$("#bFilter").onclick = () => { showFilters = !showFilters; if (!showFilters) filters = {}; layout(); refreshView(); };
$("#bHidden").onclick = () => { showHidden = !showHidden; $("#bHidden").textContent = showHidden ? "숨김 열 감추기" : "숨김 열 보기"; sel = null; layout(); refreshView(); };

/* ───────── 선택지 팝업 ───────── */
function showPop() {
  const pop = $("#pop"), inp = liveInput();
  if (!editing || !inp) return hidePop();
  const col = vcols[editing.c];
  if (col.type !== "select") return hidePop();
  const q = editing.typed ? inp.value.trim().toLowerCase() : "";
  const items = col.options.filter((o) => !q || o.toLowerCase().includes(q));
  popIdx = -1;
  pop.innerHTML = items.length ? items.map((o) => `<div data-v="${esc(o)}">${esc(o)}</div>`).join("") : `<div class="muted">일치 항목 없음 (직접 입력 가능)</div>`;
  const r = inp.getBoundingClientRect();
  pop.style.left = r.left + "px"; pop.style.top = r.bottom + 2 + "px";
  show(pop);
}
function hidePop() { show($("#pop"), false); }
$("#pop").addEventListener("mousedown", (e) => {
  const it = e.target.closest("[data-v]"); if (!it) return;
  e.preventDefault();
  const inp = liveInput(); if (!inp) return;
  inp.value = it.dataset.v; commitEdit(); move(1, 0); gridActive = true; focusActive();
});

/* ───────── 상태 표시 / 토스트 ───────── */
function setSync(pending, text) {
  const el = $("#sync");
  const p = !!pending || (STATIC && anyDirty());
  el.classList.toggle("pending", p);
  el.textContent = text || (p ? (STATIC ? "● 저장 안 된 변경 있음" : "저장 중…") : !ready ? "불러오는 중…" : STATIC && !canEdit() ? `최종 수정 ${be.updatedText()}` : "✓ 저장됨");
  $("#bSave").disabled = !p;
}
let toastT;
function toast(msg) {
  let t = $("#toast");
  if (!t) { t = document.createElement("div"); t.id = "toast"; t.style.cssText = "position:fixed;left:50%;bottom:44px;transform:translateX(-50%);background:#1f2933;color:#fff;padding:10px 16px;border-radius:8px;z-index:100;font-size:13px;max-width:90vw"; document.body.appendChild(t); }
  t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 4500);
}

/* ───────── 저장 / 메뉴 / 대화상자 ───────── */
async function doSave() {
  if (!STATIC) return;
  const dirtyBes = [beC, beS].filter((b) => b?.isDirty?.());
  if (!dirtyBes.length) return;
  for (const b of dirtyBes) {   // 변경이 있는 쪽(계약시트 / 매출시트)을 모두 저장
    const was = b.loadedCount(), now = b.totalRows();
    if (was >= 20 && now < was * 0.7 && !confirm(`전체 행 수가 ${was.toLocaleString()}행에서 ${now.toLocaleString()}행으로 크게 줄었습니다.\n\n기존 내용이 사라지는 것이 아닌지 확인하세요. 정말 저장할까요?`)) return;
  }
  $("#bSave").disabled = true; setSync(true, "저장 중…");
  try { for (const b of dirtyBes) await b.save(); toast("저장되었습니다. 다른 사람 화면에는 1~2분 뒤 반영됩니다."); setSync(false); }
  catch (e) { toast(e.message); setSync(true); $("#bSave").disabled = false; }
}
$("#bSave").onclick = doSave;
addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); if (editing) commitEdit(); doSave(); } });

const menu = $("#menu"), dlg = $("#dlg"), dlgBody = $("#dlgBody");
$("#bMenu").onclick = (e) => { e.stopPropagation(); menu.classList.toggle("hidden"); };
document.addEventListener("click", (e) => { if (!menu.contains(e.target)) menu.classList.add("hidden"); });
menu.addEventListener("click", (e) => {
  const a = e.target.closest("button")?.dataset.act; if (!a) return;
  menu.classList.add("hidden");
  ({ edit: toggleEdit, import: dlgImport, export: doExport, delmonth: deleteMonth })[a]();
});
function openDlg(html) { dlgBody.innerHTML = html; if (!dlg.open) dlg.showModal(); }
dlgBody.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) dlg.close(); });
const actions = (extra = "") => `<div class="dlg-actions">${extra}<button type="button" class="btn" data-close>닫기</button></div>`;

function toggleEdit() {
  if (beC.hasToken()) {
    if (anyDirty() && !confirm("저장하지 않은 변경이 있습니다. 그래도 수정 모드를 끌까요?")) return;
    beC.setToken(""); location.reload(); return;
  }
  openDlg(`<h2>수정 모드 켜기</h2>
    <p class="muted" style="margin:0">GitHub 에서 발급한 토큰(저장소 <code>${esc(REPO.owner)}/${esc(REPO.repo)}</code> 의 Contents 읽기·쓰기 권한)을 붙여넣으세요. 토큰은 이 브라우저에만 저장되고, 저장소에는 올라가지 않습니다. 발급 방법은 README.md 를 참고하세요.</p>
    <label>토큰<input id="tk" type="password" autocomplete="off" placeholder="github_pat_..."></label>
    <div class="err" id="terr"></div>${actions(`<button type="button" class="btn primary" id="tok">확인</button>`)}`);
  $("#tok").onclick = async () => {
    const t = $("#tk").value.trim(); if (!t) return;
    $("#terr").textContent = "확인 중…";
    try { await beC.verifyToken(t); beC.setToken(t); location.reload(); } catch (e) { $("#terr").textContent = e.message; }
  };
}

let xlsxP;
function loadXLSX() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  return (xlsxP ||= new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js";
    s.onload = () => res(window.XLSX); s.onerror = () => rej(new Error("엑셀 라이브러리를 불러오지 못했습니다. 인터넷 연결을 확인하세요."));
    document.head.appendChild(s);
  }));
}
function dlgImport() {
  openDlg(`<h2>엑셀 가져오기</h2>
    <p class="muted" style="margin:0">기존 「FVS 계약 검수시트」 양식(시트명: ${SHEETS.map((s) => esc(s.name)).join(", ")})의 .xlsx 파일을 선택하세요. 파일은 브라우저에서만 읽습니다. 가져온 뒤 상단 <b>저장</b> 버튼을 눌러야 GitHub 에 반영됩니다.</p>
    <input type="file" id="xf" accept=".xlsx,.xlsm">
    <div id="xr"></div><div class="err" id="xerr"></div>${actions()}`);
  $("#xf").onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    $("#xr").textContent = "읽는 중…";
    try {
      const X = await loadXLSX();
      const wb = X.read(await f.arrayBuffer());
      const res = parseWorkbook(X, wb, SHEETS);
      $("#xr").innerHTML = `<table class="t"><tr><th>가져오기</th><th>시트</th><th>엑셀 행 수</th></tr>${SHEETS.map((s) => `<tr><td><input type="checkbox" data-s="${s.id}" ${res[s.id] ? "checked" : "disabled"}></td><td>${esc(s.name)}</td><td>${res[s.id] ? res[s.id].length.toLocaleString() : '<span class="muted">시트 없음</span>'}</td></tr>`).join("")}</table>
        <p class="err" style="margin:6px 0">⚠ 선택한 시트의 기존 데이터는 모두 엑셀 내용으로 교체됩니다. (저장 전에는 새로고침으로 취소 가능)</p>
        <button type="button" class="btn primary" id="xgo">선택한 시트 가져오기</button>`;
      $("#xgo").onclick = async () => {
        const ids = [...$("#xr").querySelectorAll("input[data-s]:checked")].map((i) => i.dataset.s);
        if (!ids.length) return;
        if (!confirm(`${ids.length}개 시트의 기존 데이터를 삭제하고 엑셀 내용으로 교체합니다. 진행할까요?`)) return;
        $("#xgo").disabled = true;
        try {
          for (const id of ids) { await beC.replaceAll(id, res[id]); }
          $("#xerr").textContent = ""; dlg.close(); toast("가져왔습니다. 상단 [저장] 버튼을 눌러 반영하세요.");
        } catch (err) { $("#xerr").textContent = "가져오기 실패: " + (err.code || err.message); $("#xgo").disabled = false; }
      };
    } catch (err) { $("#xr").textContent = ""; $("#xerr").textContent = err.message; }
  };
}
async function doExport() {
  try {
    const X = await loadXLSX();
    const cols = S.cols;
    const aoa = [cols.map((c) => c.group), cols.map((c) => c.label)];
    for (const r of allRows) aoa.push(cols.map((c) => r.d[c.k] ?? ""));
    const ws = X.utils.aoa_to_sheet(aoa);
    ws["!cols"] = cols.map((c) => ({ wch: Math.round(c.w / 7) }));
    const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, S.name.slice(0, 31));
    X.writeFile(wb, `${S.name}_${new Date().toISOString().slice(0, 10)}.xlsx`);
  } catch (e) { toast(e.message); }
}
