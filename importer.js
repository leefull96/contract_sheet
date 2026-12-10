// 엑셀(xlsx) → 시트별 행 데이터 변환 (브라우저/노드 공용)
export function serialToISO(XLSX, n) {
  const p = XLSX.SSF.parse_date_code(n);
  if (!p) return null;
  return `${p.y}-${String(p.m).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
}

export function parseSheet(XLSX, ws, schema) {
  const R = XLSX.utils.decode_range(ws["!ref"]);
  const copy = { ...ws, "!ref": XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: R.e }) };
  const aoa = XLSX.utils.sheet_to_json(copy, { header: 1, raw: true, defval: null, blankrows: true });
  const out = [];
  for (let r = 9; r < aoa.length; r++) {
    const line = aoa[r] || [];
    const d = {};
    let any = false;
    for (const c of schema.cols) {
      let v = line[c.i];
      if (v === null || v === undefined || v === "") continue;
      if (v instanceof Date) v = v.toISOString().slice(0, 10);
      if (typeof v === "number") {
        if (c.type === "date" && v > 20000 && v < 80000) v = serialToISO(XLSX, v);
      } else if (typeof v === "string") {
        v = v.trim();
        if (v === "") continue;
      } else v = String(v);
      d[c.k] = v;
      any = true;
    }
    if (any) out.push(d);
  }
  return out;
}

export function parseWorkbook(XLSX, wb, SHEETS) {
  const res = {};
  for (const s of SHEETS) {
    const ws = wb.Sheets[s.name];
    res[s.id] = ws ? parseSheet(XLSX, ws, s) : null;
  }
  return res;
}
