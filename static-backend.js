// 서버 없이 동작하는 저장소: data.json 을 읽고(누구나), 수정 모드(토큰 보유)에서는 GitHub API 로 data.json 을 갱신합니다.
import { REPO } from "./config.js";
import { SHEETS } from "./schema.js";
import { rowId, seqOf } from "./ids.js";

const TK = "contract_sheet_gh_token";
// 데이터 파일(data.json / sales.json)의 저장소 내 경로: 사이트 주소에서 자동 계산 (하위 폴더에 올려도 동작).
// config.js 의 path 는 data.json 위치를 직접 지정할 때만 사용합니다.
function filePath(name) {
  if (REPO.path && name === "data.json") return REPO.path;
  const segs = location.pathname.split("/").filter(Boolean);
  if (segs[0] === REPO.repo) segs.shift();
  if (segs.length && /\.html?$/i.test(segs[segs.length - 1])) segs.pop();
  return [...segs, name].join("/");
}
const REF = REPO.branch ? `?ref=${encodeURIComponent(REPO.branch)}` : "";
const lsGet = () => { try { return localStorage.getItem(TK) || ""; } catch { return ""; } };
const lsSet = (v) => { try { v ? localStorage.setItem(TK, v) : localStorage.removeItem(TK); } catch {} };

function toB64(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
// 행 하나당 한 줄로 저장 → GitHub 변경 기록(diff)이 읽기 쉬움
function serialize(ids, data, updatedAt, meta) {
  const parts = ids.map((id) => `${JSON.stringify(id)}:[\n${(data[id] || []).map((r) => JSON.stringify(r)).join(",\n")}\n]`);
  const m = meta && Object.keys(meta).length ? `"meta":${JSON.stringify(meta)},` : "";
  return `{"updatedAt":${JSON.stringify(updatedAt)},${m}"sheets":{\n${parts.join(",\n")}\n}}\n`;
}

// opts.file: 데이터 파일 이름 / opts.fixed: 항상 존재하는 시트 id 목록(없으면 파일 안의 시트 전부)
// opts.allowMissing: 파일이 아직 없어도 오류로 막지 않고 빈 상태로 시작 (처음 저장할 때 파일을 만듭니다)
export async function createBackend(opts = {}) {
  const FILE = opts.file || "data.json", FIXED = opts.fixed || SHEETS.map((s) => s.id), ALLOW_MISSING = !!opts.allowMissing;
  const API = `https://api.github.com/repos/${REPO.owner}/${REPO.repo}/contents/${filePath(FILE).split("/").map(encodeURIComponent).join("/")}`;
  let token = lsGet(), sha = null, updatedAt = "", dirty = false, loadFailed = false, loadedCount = 0, meta = {}, missing = false;
  const maps = {}, subs = {};
  const sheetIds = () => [...new Set([...FIXED, ...Object.keys(maps)])];
  let pendingCb = () => {};
  const setDirty = (v) => { dirty = v; pendingCb(v); };
  const emit = (sid) => subs[sid] && subs[sid](new Map(maps[sid]));
  const authH = (accept) => ({ Authorization: `Bearer ${token}`, Accept: accept, "X-GitHub-Api-Version": "2022-11-28" });

  const total = () => Object.values(maps).reduce((n, m) => n + m.size, 0);
  function ingest(json) {
    updatedAt = json.updatedAt || "";
    meta = json.meta && typeof json.meta === "object" ? json.meta : {};
    for (const k of Object.keys(maps)) delete maps[k];
    for (const id of new Set([...FIXED, ...Object.keys(json.sheets || {})])) {
      const m = new Map();
      (json.sheets?.[id] || []).forEach((d, i) => m.set(rowId(i + 1), { ...d, _o: i + 1 }));
      maps[id] = m;
    }
    loadedCount = total();
  }

  const be = {
    mode: "github",
    file: FILE,
    isReadOnly: () => loadFailed,
    isMissing: () => missing,
    getMeta: () => meta,
    // 시트 목록·열 구성 같은 부가 정보를 수정: fn(meta) 가 meta 를 직접 고친다
    setMeta(fn) { fn(meta); setDirty(true); },
    sheetData: () => maps,
    removeSheet(sid) { delete maps[sid]; setDirty(true); },
    addSheet(sid) { if (!maps[sid]) maps[sid] = new Map(); setDirty(true); },
    hasToken: () => !!token,
    isDirty: () => dirty,
    loadedCount: () => loadedCount,
    totalRows: total,
    updatedText: () => (updatedAt ? new Date(updatedAt).toLocaleString("ko-KR", { hour12: false }) : "-"),
    onPending: (cb) => (pendingCb = cb),
    onAuth(cb) { setTimeout(() => cb({ uid: "local", name: token ? "수정 모드" : "조회 전용", role: token && !loadFailed ? "admin" : "viewer" }), 0); },

    // 최신 데이터 읽기: 수정 모드는 GitHub API(항상 최신), 조회는 Pages 의 data.json
    async load() {
      try {
        if (token) {
          const resp = await fetch(API + REF, { headers: authH("application/vnd.github+json"), cache: "no-store" });
          if (resp.status === 401 || resp.status === 403) throw new Error("토큰이 올바르지 않거나 권한이 없습니다. 수정 모드를 다시 켜 주세요.");
          if (resp.status === 404 && ALLOW_MISSING) { ingest({}); missing = true; sha = null; return; }
          if (resp.status === 404) throw new Error(`저장소(${REPO.owner}/${REPO.repo})에서 ${filePath(FILE)} 파일을 찾지 못했습니다. 파일 위치/브랜치를 확인하세요. (기존 데이터는 그대로이며, 안전을 위해 수정 모드를 막았습니다)`);
          if (!resp.ok) throw new Error("GitHub 응답 오류 (" + resp.status + ")");
          const info = await resp.json();
          sha = info.sha;
          let text;
          if (info.content && info.encoding === "base64") {
            const bin = atob(info.content);                       // 1MB 이하: 응답에 내용이 들어 있음
            text = new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
          } else {
            const raw = await fetch(API + REF, { headers: authH("application/vnd.github.raw+json"), cache: "no-store" });
            if (!raw.ok) throw new Error("data.json 을 읽지 못했습니다 (" + raw.status + ")");
            text = await raw.text();
          }
          let json;
          try { json = JSON.parse(text); } catch { throw new Error("data.json 형식이 올바르지 않습니다. (JSON 읽기 실패)"); }
          if (!json || typeof json !== "object" || !json.sheets) throw new Error("data.json 에서 시트 데이터를 찾지 못했습니다. 원본 data.json 을 다시 올려 주세요.");
          ingest(json);
        } else {
          const r = await fetch(FILE + "?t=" + Date.now(), { cache: "no-store" });
          if (r.status === 404 && ALLOW_MISSING) { ingest({}); missing = true; return; }
          if (!r.ok) throw new Error(FILE + " 을 불러오지 못했습니다 (" + r.status + ")");
          ingest(await r.json());
        }
      } catch (e) {
        loadFailed = true;
        for (const id of FIXED) maps[id] = maps[id] || new Map();
        throw e;
      }
    },

    async save() {
      if (!token || loadFailed || (!sha && !missing)) throw new Error("저장할 수 없는 상태입니다. 새로고침 후 다시 시도하세요.");
      const now = new Date();
      const out = {}, ids = sheetIds();
      for (const id of ids)
        out[id] = [...(maps[id] || [])].sort((a, b) => (a[1]._o || 0) - (b[1]._o || 0)).map(([, d]) => { const { _o, ...rest } = d; return rest; });
      const stamp = now.toISOString();
      const pad = (n) => String(n).padStart(2, "0");
      const body = {
        message: `${FILE === "data.json" ? "데이터" : "매출 데이터"} 수정 ${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`,
        content: toB64(serialize(ids, out, stamp, meta)),
      };
      if (REPO.branch) body.branch = REPO.branch;
      if (sha) body.sha = sha;
      const r = await fetch(API, { method: "PUT", headers: { ...authH("application/vnd.github+json"), "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (r.status === 409 || r.status === 422) throw new Error("다른 곳에서 먼저 저장된 내용이 있습니다. 새로고침한 뒤 다시 수정해 주세요. (내 변경은 저장되지 않았습니다)");
      if (r.status === 401 || r.status === 403) throw new Error("저장 권한이 없습니다. 토큰(Contents: Read and write)을 확인하세요.");
      if (!r.ok) throw new Error("저장 실패 (" + r.status + ")");
      sha = (await r.json()).content.sha; missing = false; updatedAt = stamp; loadedCount = total(); setDirty(false);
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
      const ids = rows.map((d, i) => { const id = rowId(max + 1 + i); maps[sid].set(id, { ...d, _o: d._o ?? max + 1 + i }); return id; });
      setDirty(true); emit(sid); return ids;
    },
    async deleteRows(sid, ids) { ids.forEach((i) => maps[sid].delete(i)); setDirty(true); emit(sid); },
    async replaceAll(sid, rows) {
      const m = new Map(); rows.forEach((d, i) => m.set(rowId(i + 1), { ...d, _o: i + 1 })); maps[sid] = m; setDirty(true); emit(sid);
    },
  };
  return be;
}
