// 행 ID 계산 (static-backend, demo-backend 공용)
export const CHUNK = 50;
export const rowId = (seq) => "r" + seq;
export const seqOf = (id) => parseInt(id.slice(1), 10);
export const chunkIdOf = (id) => "c" + String(Math.floor(seqOf(id) / CHUNK)).padStart(4, "0");
export const chunkIdOfSeq = (seq) => "c" + String(Math.floor(seq / CHUNK)).padStart(4, "0");
