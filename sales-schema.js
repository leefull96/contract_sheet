// 매출시트 열 양식. 엑셀 'OO월 Record' 시트의 A~L 열과 같은 순서(숨김 열 B, H 포함)라서
// 엑셀에서 복사한 내용을 그대로 붙여넣어도 열이 맞습니다.
const COLOR = "#dbe5f1";
export const SALES_COLS = [
  { k: "A", i: 0, label: "날짜", group: "매출 기록", type: "date", fmt: "ymd", w: 96, color: COLOR },
  { k: "B", i: 1, label: "팀", group: "매출 기록", type: "text", w: 70, color: COLOR, hidden: true },
  { k: "C", i: 2, label: "담당자", group: "매출 기록", type: "text", w: 100, color: COLOR },
  { k: "D", i: 3, label: "매출지원 담당자", group: "매출 기록", type: "text", w: 120, color: COLOR },
  { k: "E", i: 4, label: "분류", group: "매출 기록", type: "select", options: ["신규", "업셀", "빌드업셀"], w: 80, color: COLOR },
  { k: "F", i: 5, label: "결제방법", group: "매출 기록", type: "text", w: 80, color: COLOR },
  { k: "G", i: 6, label: "회원명", group: "매출 기록", type: "text", w: 100, color: COLOR },
  { k: "H", i: 7, label: "H열", group: "매출 기록", type: "text", w: 60, color: COLOR, hidden: true },
  { k: "I", i: 8, label: "매출액", group: "매출 기록", type: "number", comma: true, sum: true, w: 110, color: COLOR },
  { k: "J", i: 9, label: "담당자 입력칸", group: "매출 기록", type: "text", w: 110, color: COLOR },
  { k: "K", i: 10, label: "매출지원 담당자 입력칸", group: "매출 기록", type: "text", w: 150, color: COLOR },
  { k: "L", i: 11, label: "비고", group: "매출 기록", type: "text", w: 320, color: COLOR },
];
export const salesId = (y, m) => `${y}-${String(m).padStart(2, "0")}`;
export const parseSalesId = (id) => { const [y, m] = id.split("-"); return { y: +y, m: +m }; };
// meta.years = { "2026": [1,2,...], "2027": [...] } 로 연도·월 목록을 저장
export function salesSheets(meta) {
  const out = [];
  const years = Object.keys(meta.years || {}).map(Number).sort((a, b) => a - b);
  for (const y of years)
    for (const m of [...(meta.years[y] || [])].sort((a, b) => a - b))
      out.push({ id: salesId(y, m), year: y, month: m, name: `${y}년 ${m}월`, tab: `${m}월`, title: `${y}년 ${m}월 매출`, note: "", cols: (meta.layout || {})[salesId(y, m)] || SALES_COLS.map((c) => ({ ...c })) });
  return out;
}
