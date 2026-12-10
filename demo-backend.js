// ?demo=admin | editor | viewer  → Firebase 없이 화면만 체험하는 모드 (가상 데이터, 저장되지 않음)
import { SHEETS } from "./schema.js";
import { rowId, seqOf } from "./ids.js";

const NAMES = ["가나다", "나다라", "다라마", "라마바", "마바사", "바사아", "사아자", "아자차"];
const STAFF = ["담당A", "담당B", "담당C", "담당D"];
const rnd = (a) => a[Math.floor(Math.random() * a.length)];
const iso = () => `2026-${String(1 + Math.floor(Math.random() * 12)).padStart(2, "0")}-${String(1 + Math.floor(Math.random() * 28)).padStart(2, "0")}`;

function fake(sheet, n) {
  const m = new Map();
  for (let i = 1; i <= n; i++) {
    const d = { _o: i };
    for (const c of sheet.cols) {
      if (Math.random() < 0.15 && !["입금일", "회원명", "입금금액"].includes(c.label)) continue;
      if (c.type === "date") d[c.k] = Math.random() < 0.9 ? iso() : "O";
      else if (c.type === "number") d[c.k] = c.label.includes("환불") ? (Math.random() < 0.05 ? -100000 : undefined) : rnd([0, 50000, 100000, 300000, 1200000]);
      else if (c.type === "select") d[c.k] = rnd(c.options);
      else if (c.label === "회원명") d[c.k] = rnd(NAMES) + i;
      else if (c.label === "담당자" || c.label === "매출지원") d[c.k] = rnd(STAFF);
      else if (c.label === "회원번호") d[c.k] = `010-0000-${String(1000 + i).slice(-4)}`;
      else if (c.label === "지점") d[c.k] = "인천";
      else if (c.label === "분류") d[c.k] = rnd(["신규", "업셀"]);
      else if (c.label === "결제방법") d[c.k] = rnd(["현금", "카드"]);
      else if (c.label === "계약분류") d[c.k] = rnd(["실버", "골드"]);
      else if (c.label === "비고") d[c.k] = Math.random() < 0.2 ? "가상 데이터 예시 메모" : undefined;
      if (d[c.k] === undefined) delete d[c.k];
    }
    m.set(rowId(i), d);
  }
  return m;
}

export async function createBackend(role = "admin") {
  const data = {}, subs = {};
  for (const s of SHEETS) data[s.id] = fake(s, s.id === "fvs" ? 1500 : 60);
  const emit = (sid) => subs[sid] && subs[sid](new Map(data[sid]));
  let pendingCb = () => {};
  const users = [
    { uid: "u1", loginId: "admin", name: "관리자", role: "admin" },
    { uid: "u2", loginId: "sales01", name: "영업 담당", role: "viewer" },
  ];
  return {
    mode: "demo",
    onPending: (cb) => (pendingCb = cb),
    onAuth(cb) { setTimeout(() => cb({ uid: "demo", loginId: "demo", name: "체험 계정", role }), 0); },
    async login() {}, async logout() { location.search = ""; }, async changePassword() { throw new Error("체험 모드에서는 사용할 수 없습니다."); },
    subscribe(sid, cb) { subs[sid] = cb; setTimeout(() => emit(sid), 0); return () => delete subs[sid]; },
    async writeCells(sid, ops) {
      for (const o of ops) {
        const d = data[sid].get(o.id); if (!d) continue;
        if (o.v === "" || o.v == null) delete d[o.k]; else d[o.k] = o.v;
      }
      emit(sid); pendingCb(false);
    },
    async addRows(sid, rows) {
      let max = 0; for (const id of data[sid].keys()) max = Math.max(max, seqOf(id));
      const ids = rows.map((d, i) => { const id = rowId(max + 1 + i); data[sid].set(id, { ...d, _o: max + 1 + i }); return id; });
      emit(sid); return ids;
    },
    async deleteRows(sid, ids) { ids.forEach((i) => data[sid].delete(i)); emit(sid); },
    async replaceAll(sid, rows) { const m = new Map(); rows.forEach((d, i) => m.set(rowId(i + 1), { ...d, _o: i + 1 })); data[sid] = m; emit(sid); },
    async listUsers() { return users.map((u) => ({ ...u })); },
    async createUser(u) { users.push({ uid: "u" + Date.now(), ...u }); },
    async updateUser(uid, p) { Object.assign(users.find((u) => u.uid === uid), p); },
  };
}
