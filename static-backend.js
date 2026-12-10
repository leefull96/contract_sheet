// 서버 없이 동작하는 저장소: data.json 을 읽고(누구나), 수정 모드(토큰 보유)에서는 GitHub API 로 data.json 을 갱신합니다.
import { REPO } from "./config.js";
import { SHEETS } from "./schema.js";
import { rowId, seqOf } from "./ids.js";

const TK = "contract_sheet_gh_token";
const API = `https://api.github.com/repos/${REPO.owner}/${REPO.repo}/contents/${REPO.path}`;
const lsGet = () => { try { return localStorage.getItem(TK) || ""; } catch { return ""; } };
const lsSet = (v) => { try { v ? localStorage.setItem(TK, v) : localStorage.removeItem(TK); } catch {} };

function toB64(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
// 행 하나당 한 줄로 저장 → GitHub 변경 기록(diff)이 읽기 쉬움
function serialize(data, updatedAt) {
  const parts = SHEETS.map((s) => `"${s.id}":[\n${(data[s.id] || []).map((r) => JSON.stringify(r)).join(",\n")}\n]`);
  return `{"updatedAt":${JSON.stringify(updatedAt)},"sheets":{\n${parts.join(",\n")}\n}}\n`;
}

export async function createBackend() {
  let token = lsGet(), sha = null, updatedAt = "", dirty = false;
  const maps = {}, subs = {};
  let pendingCb = () => {};
  const setDirty = (v) => { dirty = v; pendingCb(v); };
  const emit = (sid) => subs[sid] && subs[sid](new Map(maps[sid]));
  const authH = (accept) => ({ Authorization: `Bearer ${token}`, Accept: accept, "X-GitHub-Api-Version": "2022-11-28" });

  function ingest(json) {
    updatedAt = json.updatedAt || "";
    for (const s of SHEETS) {
      const m = new Map();
      (json.sheets?.[s.id] || []).forEach((d, i) => m.set(rowId(i + 1), { ...d, _o: i + 1 }));
      maps[s.id] = m;
    }
  }

  const be = {
    mode: "github",
    hasToken: () => !!token,
    isDirty: () => dirty,
    updatedText: () => (updatedAt ? new Date(updatedAt).toLocaleString("ko-KR", { hour12: false }) : "-"),
    onPending: (cb) => (pendingCb = cb),
    onAuth(cb) { setTimeout(() => cb({ uid: "local", name: token ? "수정 모드" : "조회 전용", role: token ? "admin" : "viewer" }), 0); },

    // 최신 데이터 읽기: 수정 모드는 GitHub API(항상 최신), 조회는 Pages 의 data.json
    async load() {
      if (token) {
        const meta = await fetch(`${API}?ref=${REPO.branch}`, { headers: authH("application/vnd.github+json") });
        if (meta.status === 401 || meta.status === 403) throw new Error("토큰이 올바르지 않거나 권한이 없습니다. 수정 모드를 다시 켜 주세요.");
        if (meta.status === 404) { sha = null; ingest({}); return; }
        if (!meta.ok) throw new Error("GitHub 응답 오류 (" + meta.status + ")");
        sha = (await meta.json()).sha;
        const raw = await fetch(`${API}?ref=${REPO.branch}`, { headers: authH("application/vnd.github.raw+json") });
        if (!raw.ok) throw new Error("data.json 을 읽지 못했습니다 (" + raw.status + ")");
        ingest(JSON.parse(await raw.text()));
      } else {
        const r = await fetch("data.json?t=" + Date.now(), { cache: "no-store" });
        if (!r.ok) throw new Error("data.json 을 불러오지 못했습니다 (" + r.status + ")");
        ingest(await r.json());
      }
    },

    async save() {
      if (!token) throw new Error("수정 모드가 아닙니다.");
      const now = new Date();
      const out = {};
      for (const s of SHEETS)
        out[s.id] = [...maps[s.id]].sort((a, b) => (a[1]._o || 0) - (b[1]._o || 0)).map(([, d]) => { const { _o, ...rest } = d; return rest; });
      const stamp = now.toISOString();
      const pad = (n) => String(n).padStart(2, "0");
      const body = {
        message: `데이터 수정 ${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`,
        content: toB64(serialize(out, stamp)), branch: REPO.branch,
      };
      if (sha) body.sha = sha;
      const r = await fetch(API, { method: "PUT", headers: { ...authH("application/vnd.github+json"), "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (r.status === 409 || r.status === 422) throw new Error("다른 곳에서 먼저 저장된 내용이 있습니다. 새로고침한 뒤 다시 수정해 주세요. (내 변경은 저장되지 않았습니다)");
      if (r.status === 401 || r.status === 403) throw new Error("저장 권한이 없습니다. 토큰(Contents: Read and write)을 확인하세요.");
      if (!r.ok) throw new Error("저장 실패 (" + r.status + ")");
      sha = (await r.json()).content.sha; updatedAt = stamp; setDirty(false);
    },

    async verifyToken(t) {
      const r = await fetch(`https://api.github.com/repos/${REPO.owner}/${REPO.repo}`, { headers: { Authorization: `Bearer ${t}`, Accept: "application/vnd.github+json" } });
      if (!r.ok) throw new Error(r.status === 404 ? `저장소(${REPO.owner}/${REPO.repo})에 접근할 수 없습니다. 토큰의 저장소 선택을 확인하세요.` : "토큰이 올바르지 않습니다.");
      if (!(await r.json()).permissions?.push) throw new Error("이 토큰에는 쓰기 권한이 없습니다. Contents: Read and write 를 선택하세요.");
    },
    setToken(t) { token = t; lsSet(t); },

    subscribe(sid, cb) { subs[sid] = cb; setTimeout(() => emit(sid), 0); return () => delete subs[sid]; },
    async writeCells(sid, ops) {
      for (const o of ops) {
        const d = maps[sid].get(o.id); if (!d) continue;
        if (o.v === "" || o.v == null) delete d[o.k]; else d[o.k] = o.v;
      }
      setDirty(true); emit(sid);
    },
    async addRows(sid, rows) {
      let max = 0; for (const id of maps[sid].keys()) max = Math.max(max, seqOf(id));
      const ids = rows.map((d, i) => { const id = rowId(max + 1 + i); maps[sid].set(id, { ...d, _o: max + 1 + i }); return id; });
      setDirty(true); emit(sid); return ids;
    },
    async deleteRows(sid, ids) { ids.forEach((i) => maps[sid].delete(i)); setDirty(true); emit(sid); },
    async replaceAll(sid, rows) {
      const m = new Map(); rows.forEach((d, i) => m.set(rowId(i + 1), { ...d, _o: i + 1 })); maps[sid] = m; setDirty(true); emit(sid);
    },
  };
  return be;
}
