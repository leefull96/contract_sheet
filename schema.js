// 엑셀 양식(열 구조)만 담긴 파일 - 회원 데이터는 포함되어 있지 않습니다.
export const SHEETS = [
 {
  "id": "fvs",
  "name": "FVS 계약",
  "tab": "FVS",
  "title": "FVS 계약 검수시트",
  "note": "[대리서명]\n①계약서 전문(카톡)전송 후 동의 캡쳐 or ②조항 전부 구두상 고지한 녹취",
  "cols": [
   {
    "k": "B",
    "i": 1,
    "label": "입금일",
    "group": "매출",
    "type": "date",
    "color": "#D9EAD3",
    "fmt": "ymd",
    "w": 87
   },
   {
    "k": "C",
    "i": 2,
    "label": "지점",
    "group": "매출",
    "type": "text",
    "color": "#D9EAD3",
    "w": 60
   },
   {
    "k": "D",
    "i": 3,
    "label": "수익본 이후 입금",
    "group": "매출",
    "type": "text",
    "color": "#D9EAD3",
    "w": 88
   },
   {
    "k": "E",
    "i": 4,
    "label": "입금 예정 계약",
    "group": "매출",
    "type": "text",
    "color": "#D9EAD3",
    "w": 88
   },
   {
    "k": "F",
    "i": 5,
    "label": "분류",
    "group": "매출",
    "type": "text",
    "color": "#D9EAD3",
    "w": 52
   },
   {
    "k": "G",
    "i": 6,
    "label": "결제방법",
    "group": "매출",
    "type": "text",
    "color": "#D9EAD3",
    "w": 62
   },
   {
    "k": "H",
    "i": 7,
    "label": "회원명",
    "group": "매출",
    "type": "text",
    "color": "#D9EAD3",
    "w": 72
   },
   {
    "k": "I",
    "i": 8,
    "label": "I열",
    "group": "매출",
    "type": "text",
    "w": 84,
    "hidden": true,
    "color": "#D9EAD3"
   },
   {
    "k": "J",
    "i": 9,
    "label": "입금금액",
    "group": "매출",
    "type": "number",
    "color": "#D9EAD3",
    "comma": true,
    "w": 69,
    "sum": true
   },
   {
    "k": "K",
    "i": 10,
    "label": "담당자",
    "group": "매출",
    "type": "text",
    "color": "#D9EAD3",
    "w": 69
   },
   {
    "k": "L",
    "i": 11,
    "label": "매출지원",
    "group": "매출",
    "type": "text",
    "color": "#D9EAD3",
    "w": 67
   },
   {
    "k": "M",
    "i": 12,
    "label": "계약분류",
    "group": "계약상세정보",
    "type": "text",
    "color": "#FCE5CD",
    "w": 64,
    "bg": "#FCE5CD"
   },
   {
    "k": "N",
    "i": 13,
    "label": "총 계약금액",
    "group": "계약상세정보",
    "type": "number",
    "color": "#FCE5CD",
    "comma": true,
    "w": 75,
    "bg": "#FCE5CD"
   },
   {
    "k": "O",
    "i": 14,
    "label": "잔금",
    "group": "계약상세정보",
    "type": "number",
    "color": "#FCE5CD",
    "comma": true,
    "w": 94,
    "bg": "#FCE5CD",
    "hidden": true
   },
   {
    "k": "P",
    "i": 15,
    "label": "잔금입금여부",
    "group": "계약상세정보",
    "type": "date",
    "color": "#FCE5CD",
    "fmt": "md",
    "w": 94,
    "bg": "#FCE5CD",
    "hidden": true
   },
   {
    "k": "Q",
    "i": 16,
    "label": "회원번호",
    "group": "계약상세정보",
    "type": "text",
    "color": "#FCE5CD",
    "w": 101,
    "bg": "#FCE5CD"
   },
   {
    "k": "R",
    "i": 17,
    "label": "계약서 기간",
    "group": "계약상세정보",
    "type": "number",
    "color": "#FCE5CD",
    "comma": false,
    "w": 122,
    "bg": "#FCE5CD"
   },
   {
    "k": "S",
    "i": 18,
    "label": "무료바우처",
    "group": "계약상세정보",
    "type": "text",
    "color": "#FCE5CD",
    "w": 64,
    "bg": "#FCE5CD"
   },
   {
    "k": "T",
    "i": 19,
    "label": "계약서 발송일",
    "group": "검수",
    "type": "date",
    "color": "#FFF2CC",
    "fmt": "md",
    "w": 75,
    "bg": "#FFF2CC"
   },
   {
    "k": "U",
    "i": 20,
    "label": "서명 일자",
    "group": "검수",
    "type": "date",
    "color": "#FFD966",
    "fmt": "md",
    "w": 68,
    "bg": "#FFD966"
   },
   {
    "k": "V",
    "i": 21,
    "label": "해피콜",
    "group": "검수",
    "type": "date",
    "color": "#FFF2CC",
    "fmt": "ymd",
    "w": 68,
    "bg": "#FFF2CC"
   },
   {
    "k": "W",
    "i": 22,
    "label": "영업콜",
    "group": "검수",
    "type": "date",
    "color": "#FFF2CC",
    "fmt": "ymd",
    "w": 68,
    "bg": "#FFF2CC"
   },
   {
    "k": "X",
    "i": 23,
    "label": "대리서명 여부",
    "group": "검수",
    "type": "date",
    "color": "#FFF2CC",
    "fmt": "ymd",
    "w": 76,
    "bg": "#FFF2CC"
   },
   {
    "k": "Y",
    "i": 24,
    "label": "선지급",
    "group": "검수",
    "type": "number",
    "color": "#FFF2CC",
    "comma": true,
    "w": 68,
    "bg": "#FFF2CC",
    "sum": true
   },
   {
    "k": "Z",
    "i": 25,
    "label": "Z열",
    "group": "검수",
    "type": "text",
    "w": 84,
    "hidden": true,
    "color": "#D9D9D9"
   },
   {
    "k": "AA",
    "i": 26,
    "label": "비고",
    "group": "비고",
    "type": "text",
    "color": "#D9D9D9",
    "w": 380,
    "bg": "#D9D9D9"
   },
   {
    "k": "AB",
    "i": 27,
    "label": "실시간 / 구디비",
    "group": "DB 출처 체크",
    "type": "select",
    "color": "#B6D7A8",
    "options": [
     "실시간",
     "구디비"
    ],
    "w": 83,
    "bg": "#B6D7A8"
   },
   {
    "k": "AC",
    "i": 28,
    "label": "DB출처",
    "group": "DB 출처 체크",
    "type": "select",
    "color": "#B6D7A8",
    "options": [
     "급등",
     "차프로(블)",
     "주식백서",
     "주식홀인원",
     "여의도세력들",
     "주식연금",
     "강남개미",
     "천이서",
     "프로의 시황노트",
     "주식톡톡",
     "압구정주식연구소",
     "청담주식연구소",
     "박프로의 심층분석",
     "공박사의 심층분석",
     "강남주식연구소",
     "호랑이극장",
     "개인DB",
     "퍼미션",
     "기타",
     "주식차트분석",
     "젠서버"
    ],
    "w": 83,
    "bg": "#B6D7A8"
   },
   {
    "k": "AD",
    "i": 29,
    "label": "환불 금액",
    "group": "환불",
    "type": "number",
    "color": "#E06666",
    "comma": true,
    "w": 77,
    "bg": "#E06666",
    "sum": true
   },
   {
    "k": "AE",
    "i": 30,
    "label": "환불 날짜",
    "group": "환불",
    "type": "date",
    "color": "#E06666",
    "fmt": "ymd",
    "w": 77,
    "bg": "#E06666"
   }
  ],
  "lastRow": 1419
 },
 {
  "id": "dh",
  "name": "DH",
  "tab": "DH",
  "title": "DH 계약 검수시트",
  "note": "[대리서명]\n①계약서 전문(카톡)전송 후 동의 캡쳐 or ②조항 전부 구두상 고지한 녹취",
  "cols": [
   {
    "k": "B",
    "i": 1,
    "label": "입금일",
    "group": "매출",
    "type": "date",
    "color": "#D9EAD3",
    "fmt": "ymd",
    "w": 87
   },
   {
    "k": "C",
    "i": 2,
    "label": "지점",
    "group": "매출",
    "type": "text",
    "color": "#D9EAD3",
    "w": 60
   },
   {
    "k": "D",
    "i": 3,
    "label": "수익본 이후 입금",
    "group": "매출",
    "type": "text",
    "color": "#D9EAD3",
    "w": 88
   },
   {
    "k": "E",
    "i": 4,
    "label": "입금 예정 계약",
    "group": "매출",
    "type": "text",
    "color": "#D9EAD3",
    "w": 88
   },
   {
    "k": "F",
    "i": 5,
    "label": "분류",
    "group": "매출",
    "type": "text",
    "color": "#D9EAD3",
    "w": 52
   },
   {
    "k": "G",
    "i": 6,
    "label": "결제방법",
    "group": "매출",
    "type": "text",
    "color": "#D9EAD3",
    "w": 62
   },
   {
    "k": "H",
    "i": 7,
    "label": "회원명",
    "group": "매출",
    "type": "text",
    "color": "#D9EAD3",
    "w": 72
   },
   {
    "k": "I",
    "i": 8,
    "label": "I열",
    "group": "매출",
    "type": "text",
    "w": 84,
    "hidden": true,
    "color": "#D9EAD3"
   },
   {
    "k": "J",
    "i": 9,
    "label": "입금금액",
    "group": "매출",
    "type": "number",
    "color": "#D9EAD3",
    "comma": true,
    "w": 69,
    "sum": true
   },
   {
    "k": "K",
    "i": 10,
    "label": "담당자",
    "group": "매출",
    "type": "text",
    "color": "#D9EAD3",
    "w": 69
   },
   {
    "k": "L",
    "i": 11,
    "label": "매출지원",
    "group": "매출",
    "type": "text",
    "color": "#D9EAD3",
    "w": 67
   },
   {
    "k": "M",
    "i": 12,
    "label": "계약분류",
    "group": "계약상세정보",
    "type": "text",
    "color": "#FCE5CD",
    "w": 64,
    "bg": "#FCE5CD"
   },
   {
    "k": "N",
    "i": 13,
    "label": "총 계약금액",
    "group": "계약상세정보",
    "type": "number",
    "color": "#FCE5CD",
    "comma": true,
    "w": 75,
    "bg": "#FCE5CD"
   },
   {
    "k": "O",
    "i": 14,
    "label": "잔금",
    "group": "계약상세정보",
    "type": "number",
    "color": "#FCE5CD",
    "comma": true,
    "w": 94,
    "bg": "#FCE5CD",
    "hidden": true
   },
   {
    "k": "P",
    "i": 15,
    "label": "잔금입금여부",
    "group": "계약상세정보",
    "type": "date",
    "color": "#FCE5CD",
    "fmt": "md",
    "w": 94,
    "bg": "#FCE5CD",
    "hidden": true
   },
   {
    "k": "Q",
    "i": 16,
    "label": "회원번호",
    "group": "계약상세정보",
    "type": "text",
    "color": "#FCE5CD",
    "w": 101,
    "bg": "#FCE5CD"
   },
   {
    "k": "R",
    "i": 17,
    "label": "계약서 기간",
    "group": "계약상세정보",
    "type": "text",
    "color": "#FCE5CD",
    "w": 122,
    "bg": "#FCE5CD"
   },
   {
    "k": "S",
    "i": 18,
    "label": "무료바우처",
    "group": "계약상세정보",
    "type": "text",
    "color": "#FCE5CD",
    "w": 64,
    "bg": "#FCE5CD"
   },
   {
    "k": "T",
    "i": 19,
    "label": "계약서 발송일",
    "group": "검수",
    "type": "date",
    "color": "#FFF2CC",
    "fmt": "md",
    "w": 75,
    "bg": "#FFF2CC"
   },
   {
    "k": "U",
    "i": 20,
    "label": "서명 일자",
    "group": "검수",
    "type": "date",
    "color": "#FFD966",
    "fmt": "md",
    "w": 68,
    "bg": "#FFD966"
   },
   {
    "k": "V",
    "i": 21,
    "label": "해피콜",
    "group": "검수",
    "type": "date",
    "color": "#FFF2CC",
    "fmt": "md",
    "w": 68,
    "bg": "#FFF2CC"
   },
   {
    "k": "W",
    "i": 22,
    "label": "영업콜",
    "group": "검수",
    "type": "date",
    "color": "#FFF2CC",
    "fmt": "md",
    "w": 68,
    "bg": "#FFF2CC"
   },
   {
    "k": "X",
    "i": 23,
    "label": "대리서명 여부",
    "group": "검수",
    "type": "text",
    "color": "#FFF2CC",
    "w": 83,
    "bg": "#FFF2CC"
   },
   {
    "k": "Y",
    "i": 24,
    "label": "선지급",
    "group": "검수",
    "type": "number",
    "color": "#FFF2CC",
    "comma": true,
    "w": 68,
    "bg": "#FFF2CC",
    "sum": true
   },
   {
    "k": "Z",
    "i": 25,
    "label": "Z열",
    "group": "검수",
    "type": "text",
    "w": 84,
    "hidden": true,
    "color": "#D9D9D9"
   },
   {
    "k": "AA",
    "i": 26,
    "label": "비고",
    "group": "비고",
    "type": "text",
    "color": "#D9D9D9",
    "w": 380,
    "bg": "#D9D9D9"
   },
   {
    "k": "AB",
    "i": 27,
    "label": "실시간 / 구디비",
    "group": "DB 출처 체크",
    "type": "select",
    "color": "#B6D7A8",
    "options": [
     "실시간",
     "구디비"
    ],
    "w": 83,
    "bg": "#B6D7A8"
   },
   {
    "k": "AC",
    "i": 28,
    "label": "DB출처",
    "group": "DB 출처 체크",
    "type": "select",
    "color": "#B6D7A8",
    "options": [
     "급등",
     "차프로(블)",
     "주식백서",
     "주식홀인원",
     "여의도세력들",
     "주식연금",
     "강남개미",
     "천이서",
     "프로의 시황노트",
     "주식톡톡",
     "압구정주식연구소",
     "청담주식연구소",
     "박프로의 심층분석",
     "공박사의 심층분석",
     "강남주식연구소",
     "호랑이극장",
     "개인DB",
     "퍼미션",
     "기타",
     "주식차트분석",
     "젠서버"
    ],
    "w": 83,
    "bg": "#B6D7A8"
   },
   {
    "k": "AD",
    "i": 29,
    "label": "퍼미션 이름",
    "group": "DB 출처 체크",
    "type": "select",
    "color": "#B6D7A8",
    "options": [
     "김진이",
     "이은희",
     "김혜정",
     "권순주",
     "한민경",
     "이선자",
     "박윤경",
     "남은주",
     "조영란",
     "김명기",
     "신성진",
     "퇴사자"
    ],
    "w": 83,
    "bg": "#B6D7A8"
   },
   {
    "k": "AE",
    "i": 30,
    "label": "환불 금액",
    "group": "환불",
    "type": "number",
    "color": "#E06666",
    "comma": true,
    "w": 77,
    "bg": "#E06666",
    "sum": true
   },
   {
    "k": "AF",
    "i": 31,
    "label": "환불 날짜",
    "group": "환불",
    "type": "date",
    "color": "#E06666",
    "fmt": "ymd",
    "w": 77,
    "bg": "#E06666"
   }
  ],
  "lastRow": 126
 },
 {
  "id": "galsan",
  "name": "FVS 계약(갈산)",
  "tab": "FVS 갈산",
  "title": "FVS 계약 검수시트",
  "note": "[대리서명]\n①계약서 전문(카톡)전송 후 동의 캡쳐 or ②조항 전부 구두상 고지한 녹취",
  "cols": [
   {
    "k": "B",
    "i": 1,
    "label": "입금일",
    "group": "매출",
    "type": "date",
    "color": "#D9EAD3",
    "fmt": "ymd",
    "w": 79
   },
   {
    "k": "C",
    "i": 2,
    "label": "지점",
    "group": "매출",
    "type": "text",
    "color": "#D9EAD3",
    "w": 61
   },
   {
    "k": "D",
    "i": 3,
    "label": "담당자",
    "group": "매출",
    "type": "text",
    "color": "#D9EAD3",
    "w": 61,
    "hidden": true
   },
   {
    "k": "E",
    "i": 4,
    "label": "수익본 이후 입금",
    "group": "매출",
    "type": "text",
    "color": "#D9EAD3",
    "w": 91
   },
   {
    "k": "F",
    "i": 5,
    "label": "분류",
    "group": "매출",
    "type": "text",
    "color": "#D9EAD3",
    "w": 69
   },
   {
    "k": "G",
    "i": 6,
    "label": "결제방법",
    "group": "매출",
    "type": "text",
    "color": "#D9EAD3",
    "w": 69
   },
   {
    "k": "H",
    "i": 7,
    "label": "회원명",
    "group": "매출",
    "type": "text",
    "color": "#D9EAD3",
    "w": 69
   },
   {
    "k": "I",
    "i": 8,
    "label": "I열",
    "group": "매출",
    "type": "number",
    "w": 84,
    "hidden": true,
    "color": "#D9EAD3",
    "comma": true
   },
   {
    "k": "J",
    "i": 9,
    "label": "입금금액",
    "group": "매출",
    "type": "number",
    "color": "#D9EAD3",
    "comma": true,
    "w": 90,
    "sum": true
   },
   {
    "k": "K",
    "i": 10,
    "label": "담당자",
    "group": "매출",
    "type": "text",
    "color": "#D9EAD3",
    "w": 70
   },
   {
    "k": "L",
    "i": 11,
    "label": "매출지원",
    "group": "매출",
    "type": "text",
    "color": "#D9EAD3",
    "w": 70
   },
   {
    "k": "M",
    "i": 12,
    "label": "계약분류",
    "group": "계약상세정보",
    "type": "text",
    "color": "#FCE5CD",
    "w": 66,
    "bg": "#FCE5CD"
   },
   {
    "k": "N",
    "i": 13,
    "label": "총 계약금액",
    "group": "계약상세정보",
    "type": "number",
    "color": "#FCE5CD",
    "comma": true,
    "w": 92,
    "bg": "#FCE5CD"
   },
   {
    "k": "O",
    "i": 14,
    "label": "잔금",
    "group": "계약상세정보",
    "type": "number",
    "color": "#FCE5CD",
    "comma": true,
    "w": 94,
    "bg": "#FCE5CD",
    "hidden": true
   },
   {
    "k": "P",
    "i": 15,
    "label": "잔금입금여부",
    "group": "계약상세정보",
    "type": "date",
    "color": "#FCE5CD",
    "fmt": "ymd",
    "w": 94,
    "bg": "#FCE5CD",
    "hidden": true
   },
   {
    "k": "Q",
    "i": 16,
    "label": "회원번호",
    "group": "계약상세정보",
    "type": "text",
    "color": "#FCE5CD",
    "w": 97,
    "bg": "#FCE5CD"
   },
   {
    "k": "R",
    "i": 17,
    "label": "계약서 기간",
    "group": "계약상세정보",
    "type": "number",
    "color": "#FCE5CD",
    "comma": false,
    "w": 138,
    "bg": "#FCE5CD"
   },
   {
    "k": "S",
    "i": 18,
    "label": "계약서 발송일",
    "group": "검수",
    "type": "date",
    "color": "#FFF2CC",
    "fmt": "md",
    "w": 85,
    "bg": "#FFF2CC"
   },
   {
    "k": "T",
    "i": 19,
    "label": "서명 일자",
    "group": "검수",
    "type": "date",
    "color": "#FFD966",
    "fmt": "md",
    "w": 85,
    "bg": "#FFD966"
   },
   {
    "k": "U",
    "i": 20,
    "label": "해피콜",
    "group": "검수",
    "type": "date",
    "color": "#FFF2CC",
    "fmt": "md",
    "w": 85,
    "bg": "#FFF2CC"
   },
   {
    "k": "V",
    "i": 21,
    "label": "영업콜",
    "group": "검수",
    "type": "date",
    "color": "#FFF2CC",
    "fmt": "md",
    "w": 85,
    "bg": "#FFF2CC"
   },
   {
    "k": "W",
    "i": 22,
    "label": "대리서명 여부",
    "group": "검수",
    "type": "text",
    "color": "#FFF2CC",
    "w": 84,
    "bg": "#FFF2CC"
   },
   {
    "k": "X",
    "i": 23,
    "label": "선지급",
    "group": "검수",
    "type": "number",
    "color": "#FFF2CC",
    "comma": true,
    "w": 93,
    "bg": "#FFF2CC",
    "sum": true
   },
   {
    "k": "Y",
    "i": 24,
    "label": "환불",
    "group": "검수",
    "type": "number",
    "color": "#FFF2CC",
    "comma": true,
    "w": 77,
    "bg": "#FFF2CC",
    "sum": true
   },
   {
    "k": "Z",
    "i": 25,
    "label": "비고",
    "group": "비고",
    "type": "text",
    "color": "#D9D9D9",
    "w": 347,
    "bg": "#D9D9D9"
   }
  ],
  "lastRow": 31
 }
];
