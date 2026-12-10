# 계약 검수시트 (GitHub Pages, 서버 없음)

- **누구나**: 주소로 접속해 조회만 가능 (로그인 없음)
- **나(수정 모드)**: 사이트에서 직접 입력·붙여넣기·행 추가/삭제 후 **저장** → 저장소의 `data.json` 이 갱신됨
- 직원 화면에는 저장 후 **1~2분 뒤** 반영됩니다. (GitHub Pages가 새로 배포되는 시간)

> ⚠ 주소를 아는 사람은 누구나 회원 이름·전화번호를 볼 수 있습니다. 링크를 외부에 공유하지 마세요.
> 저장소를 Private 으로 만들어도 Pages 주소는 공개라서 해결되지 않고, 무료 요금제에서는 Private 저장소 Pages 자체가 안 됩니다.

## 1. 배포
1. GitHub 에서 저장소 **contract_sheet** 생성 (Public)
2. 이 폴더의 파일 **전부**(`data.json` 포함)를 업로드 (Add file → Upload files)
3. **Settings → Pages → Branch: main / (root)** → Save
4. 1~2분 뒤 `https://leefull96.github.io/contract_sheet/` 접속

계정명(leefull96)/저장소 이름이 다르면 `config.js` 를 수정하세요.
`data.json` 위치는 사이트 주소 기준으로 자동 계산되므로, 파일을 저장소 맨 위에 올리든 하위 폴더에 올리든 상관없습니다.

## 2. 수정 모드 켜기 (처음 한 번, 내 PC에서)
1. GitHub 우측 상단 프로필 → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**
2. Token name: `contract_sheet`, Expiration: 원하는 기간(최대 1년)
3. **Repository access → Only select repositories → contract_sheet**
4. **Permissions → Repository permissions → Contents: Read and write**
5. Generate → 나온 `github_pat_...` 값을 복사 (한 번만 보임)
6. 사이트 우측 상단 **⋯ → 수정 모드 켜기** → 붙여넣기 → 확인

토큰은 내 브라우저에만 저장되고 저장소에는 올라가지 않습니다. 이 토큰은 contract_sheet 저장소 파일만 수정할 수 있습니다.
다른 PC에서 수정하려면 그 PC에서도 토큰을 넣어야 합니다. 끄려면 **⋯ → 수정 모드 끄기**.

## 3. 사용법
| 동작 | 방법 |
|---|---|
| 셀 수정 | 클릭 후 바로 입력 / 더블클릭 / Enter·F2 |
| 새 행 입력 | 맨 아래에 항상 빈 행이 60개 있습니다. 거기에 바로 입력하거나 엑셀 내용을 붙여넣으면 새 행이 됩니다 |
| 이동 | 방향키, Tab, Enter(아래로) |
| 엑셀 내용 붙여넣기 | 셀 선택 후 Ctrl+V (아래로 넘치면 새 행 추가) |
| 지우기 / 되돌리기 | Delete / Ctrl+Z |
| 끝까지 이동 / 선택 | Ctrl+방향키 (데이터 끝으로 점프), Ctrl+Shift+방향키 (끝까지 선택), Ctrl+Home / Ctrl+End, Ctrl+A |
| 값만 붙여넣기 | Ctrl+Shift+V |
| 선택하여 붙여넣기 | Ctrl+Alt+V (값만 / 값+행 색상 / 행 색상만) |
| 채우기 | Ctrl+D (아래로), Ctrl+R (오른쪽으로), Ctrl+; (오늘 날짜) |
| 행 색상 (용돈·잔금·환불) | 행 번호를 클릭해 행 선택 → 상단 **용돈 / 잔금 / 환불** 버튼 (해제: **색 해제**) |
| **저장** | 상단 **저장** 버튼 또는 Ctrl+S (저장하기 전에는 내 화면에만 반영) |
| 행 삭제 | 왼쪽 행 번호 클릭 → 선택 행 삭제 |
| 정렬·검색·열 필터 | 열 제목 클릭 / 검색창 / 열 필터 |
| 엑셀 통째로 교체 | ⋯ → 엑셀 가져오기 → **저장** |
| 엑셀로 내보내기 | ⋯ → 현재 시트 엑셀로 내보내기 |

- 행 색상은 이 사이트 안에서 복사·붙여넣기(Ctrl+V)할 때 함께 따라갑니다. 엑셀에서 복사한 내용은 값만 들어갑니다. 엑셀 가져오기도 값만 가져오므로, 가져온 뒤에는 용돈·잔금·환불 색을 다시 지정해야 합니다.
- 저장할 때마다 GitHub 에 변경 기록(커밋)이 남아, 잘못 고쳤을 때 저장소의 History 에서 이전 `data.json` 으로 되돌릴 수 있습니다.
- 다른 PC/탭에서 먼저 저장한 내용이 있으면 "다른 곳에서 먼저 저장됨" 안내가 뜨고 저장되지 않습니다. 새로고침 후 다시 수정하세요.
- 저장하지 않고 창을 닫으려 하면 경고가 뜹니다.
- `data.json` 은 현재 엑셀(FVS 계약 검수시트 4)의 내용으로 미리 만들어져 있습니다.
- `index.html` 을 파일로 직접 열면(주소가 file://) 데이터를 못 불러옵니다. Pages 주소로 여세요.
- `?demo=admin` 을 주소 뒤에 붙이면 가상 데이터로 화면만 체험할 수 있습니다(저장 안 됨).
