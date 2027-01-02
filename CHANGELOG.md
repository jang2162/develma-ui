# CHANGELOG

`@develma/ui` 에서 버전마다 바뀐 것이다. 등급 기준은 [`docs/guides/versioning.md`](https://github.com/jang2162/develma-ui/blob/main/docs/guides/versioning.md) 에 있다.

- 소제목은 둘을 나눠 적는다: **화면이 바뀌는가**와 **코드가 깨질 수 있는가**. 1.0 전에는 둘 다 `MINOR` 를 올리므로 숫자만으로는
  알 수 없다.
- 이 파일은 패키지에 실려 `node_modules` 안에서도 읽힌다. 그래서 링크는 절대 주소로 쓴다.
- `0.7.0` 이 처음 공개한 버전이다. 그 앞은 공개하지 않은 `@pkg/ui` 였다.

## 0.15.0

설명이 붙은 체크박스, 라디오, 스위치의 상자를 글의 첫 줄에 맞췄다. 한 줄짜리는 그대로다. 없어진 부품과 prop 은 없다. 이동 절차:
<https://github.com/jang2162/develma-ui/blob/main/docs/manual/migration/0.14-to-0.15.md>

### 화면이 바뀐다

- **`Checkbox`, `Radio`, `Switch` 의 글이 여러 줄이면 상자가 첫 줄에 선다.** 글 전체의 가운데에 있어, 설명이 붙은 항목은 상자가 이름보다 9px 에서
  20px 쯤 아래에 있었다. 이름이 길어 넘어간 것도 같다.
- **여러 줄인 항목이 위아래로 4px 씩 높아진다**(촘촘 0, 넉넉 6px). 다음 항목의 이름과 앞 항목의 설명이 붙어 있었다.
- 한 줄짜리는 그대로다. 배지, 단축키, 아이콘, 24px 아바타가 든 한 줄도, 옆의 입력에 맞춰 늘어난 줄도 그렇다. 24px(넉넉 28px)보다 큰 것을 넣은 한
  줄만 8px(넉넉 12px)까지 높아진다.
- 가로로 늘어놓은 `RadioGroup` 과 `CheckboxGroup` 에서 여러 줄인 것과 한 줄인 것의 상자가 나란하다.
- **앱이 상자를 미리 첫 줄에 맞춰 두었어도 두 번 올라가지 않는다.** `className` 의 `items-start`, `py-*` 와 상자에 준 `margin`, `self-start` 는
  그대로 두어도 맞는다. `top` 이나 `translate` 로 올린 것은 한 번 더 올라가니 지운다.
- **`CommandPalette` 와 `Popover` 위에 띄운 것이 막 닫힌 때의 Escape 를 놓치지 않는다.** 포커스가 돌아오기 전에 한 번 더 누르면 아무 일도 없었다.
  `inputEnd` 에 둔 필터 상자를 닫고 바로 찾기 창을 닫을 때 그랬다.

### 코드가 깨질 수 있다

- 글이 있는 `Checkbox`, `Radio`, `Switch` 의 상자가 `label` 바로 아래에서 한 겹 안으로 들어갔다. 입력 옆의 형제로 상자를 찾던 시험을 고친다.
- 그 `label` 이 `inline-flex` 에서 `inline-grid` 가 됐다. `className` 에 `flex-row-reverse` 나 `flex-col` 을 주던 곳은 `flex` 를 함께 준다.

### 더해진 것

- `CommandItem` 의 `keepOpen`. 골라도 찾기 창이 닫히지 않는다. 결과를 이어 붙이는 「더 보기」에 쓴다.

## 0.14.1

결함만 고쳤다. 더하거나 없앤 prop 은 없고 이동 안내도 없다.

### 화면이 바뀐다

- **`https` 가 아닌 주소에서도 `CopyButton` 과 `CopyField` 가 복사한다.** 브라우저는 `http://10.0.0.5:8080` 같은 주소에 `navigator.clipboard` 를
  주지 않아 늘 「복사하지 못했습니다」 로 끝났다. 없거나 거절하면 다른 길로 한 번 더 한다. 그동안 포커스와 골라 둔 글과 화면은 그대로이고, 줄바꿈과
  앞뒤 공백까지 글자 그대로 들어간다. 그것도 안 되면 전처럼 값을 골라 두고 알린다. `https` 에서 되던 것은 그대로다. 이것 때문에 앱이 복사를 따로
  만든 곳은 지워도 된다.

## 0.14.0

에이전트와 일하는 화면에서 앱마다 따로 그리던 것을 부품으로 만들었다: 허락을 구하는 카드, 상태 점, 지난 때, 줄 끝의 수와 메뉴, 찾기 결과. 없어진 부품과
prop 은 없다. 이동 절차: <https://github.com/jang2162/develma-ui/blob/main/docs/manual/migration/0.13-to-0.14.md>

### 화면이 바뀐다

- **터치 기기에서 `CommandPalette` 의 입력칸 끝에 닫기 버튼이 있다.** 휴대폰에는 Esc 가 없고, 키보드가 올라오면 누를 바깥도 거의 없다. 마우스
  기기에는 안 보인다.

### 코드가 깨질 수 있다

- **`Field` 의 오류가 생기면 낭독기가 읽는다.** 앱이 `Field` 를 감싸 스스로 알리던 것은 지운다. 두 번 읽는다. 모습은 그대로이고, 오류가 없을 때도 빈
  `<div aria-live>` 가 하나 있다. 오류 글의 태그는 `span` 에서 `div` 가 됐다.
- `UILabels` 를 `Partial` 없이 모두 적은 앱은 새 글을 더해야 타입이 통과한다. 이동 안내에 영어 글이 있다.

### 더해진 것

- **`ApprovalRequest`**: 사람의 허락을 구하는 카드. 명령, 남은 시간, 거부와 허용, 답한 뒤의 결과를 보인다. 긴 명령은 앞과 끝을 두고 가운데만 접고, 안 보이는
  글자는 `\u{202E}` 처럼 드러낸다. 만료된 뒤에 누른 것은 보내지 않는다. 대화를 보지 않고 답하는 자리에는 `showWholeCommand` 로 명령을 처음부터
  다 보인다.
- **`StatusDot`**: 상태 점과 그 이름. 꺼짐은 빈 동그라미, 주의와 위험은 세모다. 글이나 `aria-label` 이 없으면 타입이 막는다.
- **`RelativeTime`**: 「3분 전」 과 「오후 4:47」. 화면을 열어 두면 스스로 바뀌고, 마우스를 올리면 정확한 때가 나온다. 몇 개를 두든 타이머는 하나다.
- `Badge` 의 `count`, `max`, `label`, `showZero` 와 `variant="solid"`. 줄 끝의 수다. 99 를 넘으면 「99+」, 0 이면 사라진다.
- `Accordion` 의 `variant="plain"` 과 `AccordionItem` 의 `count`. 테두리 없이 목록 위에 두는 묶음 머리다.
- `SidebarItem` 의 `end`(수와 상태), `menu`(「⋯」), `rootProps`(바깥 `<li>` 의 `ref` 와 이벤트). 줄 전체를 끄는 도구를 `rootProps` 로 잇는다.
- `CommandItem` 의 `description`(둘째 줄)과 `end`(줄 끝의 흐린 글), `CommandPalette` 의 `inputEnd`(필터 자리)와 `isLoading`.
- `UIProvider` 의 `labels` 에 `RelativeTime` 의 글 여덟과 `ApprovalRequest` 의 글 열다섯.
- 내장 아이콘 `ban`, `clock`.

## 0.13.0

부품을 한 번에 점검해 화면 제목, 서랍, 진행 중인 버튼, 좁은 화면을 다듬고, 메뉴와 목록이 포커스를 놓치던 것을 고쳤다. 없어진 부품과 prop 은 없다.
이동 절차: <https://github.com/jang2162/develma-ui/blob/main/docs/manual/migration/0.12-to-0.13.md>

### 화면이 바뀐다

- **`PageHeader` 의 제목이 28px 에서 20px 로 작아진다**(촘촘 22 → 16, 넉넉 32 → 24). 화면 제목의 크기로 정한 `--ui-text-heading` 이고, 28px 은 큰
  숫자의 것이다. `size` 를 준 곳과 앱의 CSS 로 크기를 정한 곳은 그대로다. `Heading level={1}` 을 바로 쓴 곳도 28px 그대로다.
- **`PageHeader` 의 버튼이 제목의 첫 줄과 나란하다.** 설명까지 다 지난 아래쪽에 있었다. 좁으면 제목 아래로 내려간다. 낭독기와 Tab 의 순서는 그대로다.
- **진행 중인 `Button` 이 회색이 되지 않고 제 색을 지킨다.** 막힌 버튼과 같아서 무엇을 눌렀는지 안 남았다. 눌리지 않고 `aria-busy` 로 알리는 것은
  그대로이고, `disabled` 도 함께 준 버튼은 막힌 모양이다. 움직임을 줄인 사람에게 도는 표시가 40% 까지 흐려지던 것을 75% 까지로 했다.
- **`Drawer` 의 화면에 붙은 쪽은 모서리와 테두리가 없고, 반대쪽은 48px 을 남긴다.** 휴대폰에서 6px 만 남아 바깥을 눌러 닫을 수 없었다. 노치와 홈 막대를
  화면 끝에 닿는 모든 쪽에서 비운다.
- **읽기 전용 입력의 바탕과 테두리가 옅다.** 고칠 수 있는 칸과 똑같아서 눌러 봐야 알았다. 글자는 진한 그대로다. `CopyField` 도 그렇다.
- **좁아서 번호가 다 안 들어가는 `Pagination` 은 「5/10」 한 줄이다.** 「다음」 만 둘째 줄로 떨어졌다. 낭독기는 「10페이지 중 5페이지」 로 읽고,
  이전과 다음 버튼에도 그 설명이 붙는다.
- **정렬할 수 있는 `Table` 의 열에 위아래 화살표가 늘 있다.** 화살표는 24px 에서 작은 아이콘의 크기가 되고, 숫자 열은 이름이 숫자의 끝에 맞는다. 열이
  18px 쯤 넓어질 수 있다.
- **터치에서 `NumberInput` 의 늘리기와 줄이기가 40px 씩 옆으로 선다.** 20×21px 둘이 위아래로 붙어 있었다. 좁은 칸은 숫자의 자리를 먼저 지킨다.
- 부품의 글 넷이 바뀐다. `DiffView` 는 펼친 뒤 「3줄 접기」, `SplitButton` 의 메뉴 버튼은 「저장 메뉴」(전에는 「저장 더 보기」), `SettingsRow` 의 버튼은
  「기본값으로」(「되돌리기」), `FileUpload` 는 「눌러서 파일을 선택하거나 끌어다 놓으세요」 다.
- `SettingsRow` 의 되돌리는 버튼이 값 옆에서 이름 옆으로 간다. 값을 바꾸는 순간 줄이 둘로 접히지 않는다.
- `Alert`, `Banner` 의 할 일 버튼이 좁아서 내려오면 글의 왼쪽에 맞는다.
- `Tree` 의 접힌 가지는 화살표가 오른쪽, 편 가지는 아래를 본다. 아래와 위를 봤다.
- `Combobox` 의 목록이 칸의 양 끝에 맞고, `Select` 와 함께 4px 아래에 뜬다.
- 넘친 `TabList` 와 `DocTabList` 는 더 있는 쪽의 끝이 흐리다.
- `ColorPicker` 의 색 칸에 테두리가 있고, 넉넉에서 28px 이다. 어두운 화면에서 먹색 칸이 안 보였다.
- `CommandPalette` 의 아이콘이 24px 에서 16px 이 된다. 크기를 준 아이콘도 메뉴처럼 이 크기를 따른다.
- 체크박스가 있는 `Tree` 의 줄이 4px 낮아져 크기 3단계의 값(28, 36, 44px)과 같다.
- 자리보다 긴 글이 넘치거나 글자 한가운데서 잘리지 않는다. `Button`, `ToggleButton`, `Badge`, 누르는 `Chip`, `Select` 는 말줄임하고,
  `DescriptionList` 의 이름은 절반 폭에서 줄을 바꾼다.
- `Select`, `Combobox`, `NativeSelect` 의 화살표가 같은 자리에 선다. `NativeSelect` 는 폭이 4px 쯤 넓어지고, 넉넉에서 화살표가 커진다.
- 접힌 `Table` 의 머리글, `ColorPicker` 의 색 칸, 배지가 없는 `DocTabList` 의 ×, `Stat` 의 화살표, `CommandPalette` 의 단축키가 1px 에서
  12px 까지 움직여 옆의 것과 나란하다. 막힌 `Textarea` 에는 크기 손잡이가 없다.
- `StatusBar` 의 오른쪽 첫 항목을 앱이 감춰도 나머지가 오른쪽 끝에 붙는다.
- 메뉴, 선택 목록, 창이 떠 있는 동안 뒤의 iframe 이 가져간 포커스를 곧바로 되찾는다. 다음 그림까지 기다려서 그 사이의 Escape 가 iframe 으로
  갔고, 목록이 포커스를 잡기 전에 뺏기면 되찾지 못했다.
- `ReorderList`, `Table`, `Tree` 의 줄 안 단추나 입력에 바로 준 포커스가 거기 남는다. 키보드를 쓰던 중이면 첫 줄로 튀었다. Tab 으로 들어올 때는
  전과 같다.
- F6 으로 알림에 간다. 다시 누르면 있던 자리로 돌아온다. react-aria 의 랜드마크를 쓰는 앱에서는 그 차례에 든다.
- 터치 기기에서 입력창 안의 단추, `ReorderList` 의 손잡이는 44px, 창과 알림의 닫기는 40px 로 받는다. 보이는 크기는 그대로다.
- 모두 막힌 `ColorPicker` 의 팔레트와 `DiffView` 의 펼치는 줄에서 키보드 포커스가 온전히 보인다.
- 화면 양 끝에 닿는 `Select`, `Combobox` 의 목록이 문서를 옆으로 넘치지 않는다. Firefox 는 그때 `Combobox` 의 목록을 닫았다.
- 카탈로그(`develma-ui-storybook`)에서도 한글이 낱말 사이에서만 나뉜다.

### 코드가 깨질 수 있다

- 부품의 기본 글로 요소를 찾던 시험은 새 글로 고친다: 「… 더 보기」, 「되돌리기」(`SettingsRow`), 「파일을 끌어다 놓거나 …」. 알림의 「되돌리기」 는 그대로다.
- `Drawer` 에 폭을 꽉 채우던 `className="w-full"` 은 이제 48px 을 남긴다. 다 채우려면 `max-w-none` 을 함께 준다. 서랍 안에서 직접 비운
  `env(safe-area-inset-*)` 는 지운다. 두 번 빈다.
- `Button`, `ToggleButton`, `Badge`, `Chip` 의 글이 안쪽 `span` 에 한 겹 더 들어간다. 시험에서 `getByText` 로 찾은 요소의 모양을 재면
  `closest` 나 역할로 찾는다.
- `Pagination` 에는 좁을 때 보일 「5/10」 이 늘 문서에 있다. 넓으면 감춰져 있어 역할로 찾는 시험에는 안 걸린다.
- 알림이 없으면 `ToastRegion` 안의 react-aria 영역도 없다. 첫 알림과 함께 선다.
- 앱이 iframe 의 `focusin` 을 듣고 메뉴의 포커스를 되찾거나, F6 을 스스로 받아 알림으로 가던 코드는 지워도 된다.

### 더해진 것

- `UIProvider` 의 `labels` 에 `currentPage`(좁은 `Pagination` 을 낭독기가 읽는 글)와 `diffLess`(`DiffView` 를 다시 접는 글). 영어 앱이면
  `` (page, count) => `Page ${page} of ${count}` `` 와 `` (count) => `Hide ${count} lines` `` 를 준다.
- `DiffView` 의 `lessLabel`. `moreLabel` 만 준 곳은 펼친 뒤에도 그 글이다.
- 내장 아이콘 `chevronsUpDown`.

## 0.12.0

명령 창에서 한글로 찾은 뒤의 Enter 가 듣고, 긴 목록을 구역으로 나누고, 태그 입력이 생겼다. 없어진 부품과 prop 은 없다.
이동 절차: <https://github.com/jang2162/develma-ui/blob/main/docs/manual/migration/0.11-to-0.12.md>

### 화면이 바뀐다

- **`CommandPalette` 는 늘 첫 결과가 선택되어 있다.** 열자마자 Enter 를 누르면 첫 항목이 실행된다. 지우기, 붙여넣기, 되돌리기 뒤에도 그렇다. macOS
  의 WKWebView(Tauri 앱)는 한글의 마지막 글자를 조합 이벤트 없이 바꿔 넣어서, 「회의」 를 치고 누른 Enter 가 듣지 않았다. ←, → 로 커서를
  옮기거나 입력칸을 다시 눌러도 고르던 항목이 남는다.
- `CommandPalette` 에서 한글을 확정하는 Enter 가 항목을 실행하지 않는다. Safari 와 Tauri 앱에서 그랬다.
- `VirtualList` 에 `onAction` 과 `selectionMode` 를 함께 주면 마우스로 누르기가 선택이고 두 번 누르기가 열기다. 설명에는 그렇게 적혀 있었는데,
  `selectionBehavior` 를 안 주면 누를 때마다 열려서 마우스로 선택할 수 없었다.
- `ListItem` 이 앱이 준 `aria-current` 를 버리지 않는다. 그것만 줘도 선택한 항목의 모양이다. `isCurrent` 와 함께 주면 읽는 말은 `aria-current` 다
  ([#3](https://github.com/jang2162/develma-ui/issues/3)).
- 노치가 있는 휴대폰에서 `viewport-fit=cover` 를 쓰는 앱은 `Dialog`, `Drawer`, 위에 뜨는 토스트가 노치만큼 비운다. 화면을 채운 `Dialog` 만 그랬다.

### 코드가 깨질 수 있다

- 앱이 `CommandPalette` 를 열면서 ↓ 를 만들어 보냈으면 지운다. 둘째 항목이 선택된다.
- `VirtualListProps` 가 합집합 타입이 됐다. `interface` 로 넓힌 앱은 `VirtualListOwnProps` 를 쓴다.

### 더해진 것

- **`TagInput`**: 짧은 글 여럿을 하나씩 추가하고 제거한다. 쉼표가 든 값도 넣을 수 있고, 한글을 조합하는 중의 Enter 로는 추가하지 않고, 키보드만으로
  다 된다. 값마다 하나씩 폼에 실린다([#6](https://github.com/jang2162/develma-ui/issues/6)).
- `VirtualList` 의 `sections`(구역의 머리)와 `opensOn="press"`(누르면 선택하고 바로 열기).
- `CommandPalette` 의 `inputValue`, `onInputChange`, `filter="none"`, `defaultFocusedKey`. 앱이 결과와 순서를 정할 수 있다.
- `--ui-inset-top`: 화면 위쪽에서 비워 둘 높이. 제목 표시줄을 겹쳐 쓰는 macOS 앱이 창 버튼의 높이를 주면 창과 토스트가 그 밑에 깔리지 않는다.
- `ConfirmDialog` 의 `ignorePressFor` 와 `UIProvider` 의 `confirmIgnorePressFor`: 창이 뜬 직후의 누름을 버린다. 기본은 버리지 않는다.
- `FileTrigger` 의 `acceptDirectory`: 폴더를 통째로 고른다([#5](https://github.com/jang2162/develma-ui/issues/5)).
- `Form` 의 `aria-label`, `aria-labelledby`, `id`, `data-*`. 말없이 버렸다([#2](https://github.com/jang2162/develma-ui/issues/2)).
- `Select`, `Combobox`, `DatePicker`, `TimeInput`, `NumberInput` 의 타입에 `autoFocus` 가 있다
  ([#4](https://github.com/jang2162/develma-ui/issues/4)).

## 0.11.1

결함만 고쳤다. 더하거나 없앤 prop 은 없고 이동 안내도 없다.

### 화면이 바뀐다

- **화면이 낮으면 메뉴 안이 스크롤된다.** `Menu`, `ContextMenu`, `ContextMenuPopup` 의 항목이 많으면 넘친 항목이 상자 밖으로 나가고, 화면 밖이면
  닿을 수 없었다. 휴대폰과 낮은 데스크톱 창에서 그랬다. `Popover`, `HoverCard`, `DatePicker` 의 달력도 같고, `Select` 와 `Combobox` 의
  목록은 끝이 상자 밖으로 나가지 않는다. 끝까지 스크롤해도 바깥 화면이 따라 밀리지 않는다.
- `Combobox` 의 목록이 열린 채 낮아져도(휴대폰의 키보드) 고르던 항목이 보인다.
- **터치가 주된 입력인 기기에서 입력의 글자가 16px 아래로 내려가지 않는다.** iOS Safari 는 그보다 작은 입력에 포커스가 가면 화면을 확대한다.
  `size="sm"` 과 `data-ui-density-lock` 을 단 자리의 입력, `NativeSelect`, `Select`, `DatePicker`, `CommandPalette` 가 바뀐다. 칸의 높이는 그대로이고,
  마우스를 쓰는 기기에서는 아무것도 바뀌지 않는다. 앱이 직접 만든 `contenteditable` 과 `className` 으로 글자를 줄인 입력은 앱에서
  `@media (pointer: coarse)` 일 때 16px 로 한다.
- **안쪽만 스크롤하는 화면에서 문서가 따로 밀리지 않는다.** `Checkbox`, `Radio`, `Switch`, `Choice`, `Link` 의 `external`, `CopyField`, `Meter`, `Stat`,
  접은 `Sidebar`, 좁은 `Table` 이 숨겨 둔 입력과 낭독기용 글이 문서의 높이를 늘렸다. 앱이 `Switch`, `Field` 의 라벨, `ListItem`,
  `SidebarItem`, `Tab` 안에 넣은 `sr-only` 글도 그랬다.

## 0.11.0

마우스로 끌어 옮기기가 Tauri 창에서도 되고, 메뉴와 창이 빨리 뜨고, 부품의 글을 한곳에서 바꾼다. 없어진 부품과 prop 은 없다.
이동 절차: <https://github.com/jang2162/develma-ui/blob/main/docs/manual/migration/0.10-to-0.11.md>

### 화면이 바뀐다

- **`ReorderList` 와 `DocTabList` 를 마우스로 끌면 끄는 것이 포인터를 따라오고 나머지가 비켜 준다.** 전에는 브라우저가 흐린 그림을 끌고
  놓일 자리에 선을 그었다. 브라우저의 끌기가 아니라 포인터 이벤트라, 파일 놓기를 받는 Tauri 창(`dragDropEnabled`)에서도 된다. 목록 밖에
  놓거나 Escape 를 누르면 되돌아간다. 키보드로 옮기는 방법은 그대로다. `ReorderList` 는 손가락으로도 손잡이를 바로 끈다.
- **`DatePicker` 가 없는 날짜(2월 30일)를 그 달의 마지막 날로 바꾸지 않는다.** 칸을 떠나는 순간 28일이 되어, 전송 버튼을 누르면 사람이
  적지 않은 날짜가 나갔다. 적은 대로 두고 이유를 보이며 폼을 막는다.
- **`ConfirmDialog` 는 묻는 버튼을 빠르게 여러 번 눌러도 답하지 않는다.** 둘째 누름만 걸러서 셋째나 넷째가 확인이 됐다. 묻는 순간 창을
  처음 붙이는 앱도 같다.
- `ContextMenuPopup` 을 마우스로 열면 `Menu` 처럼 아무 항목도 칠하지 않는다. 키보드와 낭독기로 열면 첫 항목에 선다.
- 창 안의 `SearchInput` 에서 글을 지운 Escape 는 창을 닫지 않는다. 한 번 더 누르면 닫힌다.
- `ReorderList` 의 줄 안에 포커스가 있어도 Escape 가 목록을 담은 창을 닫는다.
- 잠긴 버튼(`disabledMode="aria"`)을 마우스로 눌러도 포커스가 옮겨 가지 않는다. 잠금이 풀린 뒤 누른 Enter 가 그 버튼의 답이 됐다.
- `Tabs`, `DocTabList`, `Tree`, `Table`, `VirtualList` 를 낭독기나 `element.click()` 으로 골라도, 치던 칸이 먼저 저장된다. 마우스만 그랬다.
- 토스트가 닫히는 0.25초 동안에도 앱이 눌린다. 화면 전체가 전환에 들어가 아무것도 안 눌렸다. 토스트만 움직인다. 이것을 피하려고
  `createToaster({ wrapUpdate })` 를 쓰던 앱은 지워도 된다.
- 부품의 기본 글을 널리 쓰는 말로 바꿨다. `FileUpload` 「파일을 끌어다 놓거나 눌러서 선택하세요」, `Spinner` 「불러오는 중」,
  `PasswordInput` 「비밀번호 숨기기」, `CommandPalette` 「검색 결과가 없습니다」, `DiffView` 「변경 사항이 없습니다」, `DatePicker` 와
  `TimeInput` 의 오류 「날짜를 끝까지 입력하세요.」, 낭독기가 읽는 이름 「페이지 이동」(`Pagination`)과 「현재 위치」(`Breadcrumb`) 등이다.
  앞뒤를 모두 적은 표는 이동 절차의 4번에 있다.

### 코드가 깨질 수 있다

- **메뉴나 창이 떠 있는 동안 바깥이 `inert` 가 아니라 `aria-hidden="true"` 다.** 역할로 찾는 시험(`getByRole`)은 그동안 바깥의 요소를 못
  찾는다. 창 위에 확인 창을 띄우면 아래 창도 그렇다. Testing Library 는 `{ hidden: true }`, Playwright 는 `{ includeHidden: true }` 를
  준다. jsdom 은 처음부터 이랬다. 눌리지 않고 포커스가 못 가는 것은 그대로다.
- 손잡이나 탭에 앱이 포인터 끌기를 따로 얹었으면 지운다. 둘 다 돌아 순서가 두 번 바뀐다.
- `Button` 에 준 `tabIndex={-1}` 을 지킨다. 말없이 `0` 으로 덮었다.

### 더해진 것

- **메뉴와 창이 빨리 뜬다.** react-aria 가 앱의 뿌리에 `inert` 를 걸 때마다 브라우저가 그 아래 모든 요소의 스타일을 다시 계산했다. 요소
  1만 개 화면에서 메뉴를 눌러 보일 때까지 WebKit 59 → 22ms, Chromium 29 → 8ms, Firefox 75 → 32ms 다. 메뉴에서 창을 여는 화면은 이 값을
  여러 번 치렀다. react-aria 로 직접 만든 창은 그대로다.
- 창 위에 창을 한 번 띄운 뒤 `body` 의 맨 앞에 무엇이 들어올 때 WebKit 이 문서 전체를 다시 계산하지 않는다(57 → 0ms).
- `UIProvider` 의 `labels`: 부품이 스스로 적는 글을 한곳에서 바꾼다. 영어나 해요체를 쓰는 앱이 부품마다 prop 을 줄 일이 없다. 부품에 준
  prop 이 늘 먼저다. 이름은 `UILabels` 타입에 있다.
- `DocTabList` 의 `onDragOutside`: 탭을 다른 칸, 다른 띠, 창 밖으로 끈다. 어디에 놓을 수 있는지는 앱이 정한다. 받는 띠에는
  `landingIndex` 로 자리를 긋고, 자리는 `docTabIndexAt` 으로 잰다. `ref` 도 받는다.
- `DocTabList` 의 `preventFocusOnPress`: 마우스로 탭을 눌러도 편집기가 포커스를 쥔다.
- `ReorderList` 의 `isFixed`(제자리를 지키는 줄), `onReorderPreview`(끄는 동안의 순서).
- `ColorPicker` 의 `opensNativePicker`: 미리보기를 누르면 브라우저의 색 창이 열린다.
- `Row` 의 `ref`, `data-*`, `aria-current`. `ToggleButton` 과 `Segment` 의 `ref`, `id`, `title`, `data-*`, `aria-describedby`.
- `ListItem` 의 `isCurrent` 가 `"step"`, `"location"`, `"true"` 같은 말을 받는다. 늘 `page` 로 읽혔다.
- 입력에 `className` 으로 준 글꼴(`font-mono`)이 안의 글자까지 간다.

## 0.10.1

결함만 고쳤다. 더하거나 없앤 prop 은 없고 이동 안내도 없다.

### 화면이 바뀐다

- 마우스로 연 `Menu` 가 첫 항목에 포커스를 주지 않는다. 메뉴 자신이 받고, 화살표를 누르면 첫 항목으로 간다. `0.8.0` 까지 이랬는데
  `0.9.0` 과 `0.10.0` 에서 첫 항목이 칠해진 채 열렸다. 키보드로 열면 전처럼 첫 항목이 받는다. `PointerEvent` 가 없는 jsdom 에서
  `userEvent.click` 으로 메뉴가 안 열리던 것도 같은 까닭이다. 시험에서 `fireEvent.click` 으로 돌아간 앱은 되돌려도 된다.
- 위에 띄운 창이 사라지는 동안(약 0.15초) 누른 Escape 가 아래의 `Dialog`, `Drawer`, `Popover`, `CommandPalette` 를 닫는다. 닫히는 창이 그
  키를 먹어서, 빠르게 두 번 누르면 아래 창이 남았다. 이 상황을 스스로 처리하던 앱은 그 코드를 지워도 된다.
- 누르고 있는 Escape 하나는 창 하나만 닫는다. `react-aria` 가 옛 판(`3.50`)이면 이어지는 키가 아래 창까지 닫았다.
- 마지막 `TimelineItem` 안에 넣은 `Timeline` 이 연결선과 간격을 지킨다. 바깥의 마지막 항목이라는 이유로 안쪽 것까지 모두 지워졌다.

### 더해진 것

- **화면이 큰 앱에서 툴팁, 메뉴, 창이 가볍게 뜬다.** `styles.css` 의 규칙 몇 개 때문에 `body` 끝에 무엇이 붙거나 떨어질 때마다 문서
  전체의 스타일이 다시 계산됐다. 그 부품을 안 쓰는 화면도 그랬고, `0.10.0` 까지 모든 판이 그랬다. 부품을 가득 그린 요소 1만 개 화면에서
  `body` 끝에 상자 하나를 붙였다 떼는 데 Chromium 25ms, WebKit 43ms 이던 것이 0.1ms 아래다. 창 위에 창을 띄우거나 명령 창을 닫은
  뒤에도 그렇다. 툴팁은 이 값이 전부다. 메뉴와 창은 뒤의 화면을 막느라(`inert`) 한 번은 다시 계산하므로 절반쯤 남는다. 이것을 피하려고
  `#root` 뒤에 빈 요소를 둔 앱은 지워도 된다.
- `body` 나 `html` 의 클래스를 바꿔도 문서 전체를 다시 계산하지 않는다. Chromium 에서 같은 화면에 25ms 가 들었다.
- 앱이 자기 Tailwind 로 쓰는 `divide-*`, `space-*`, `group-last:`, `[&>*:not(:last-child)]:` 는 WebKit 에서 같은 값을 치른다. 앱의 CSS 라
  여기서 못 고친다. 요소가 많은 화면이면 `gap-*` 이나 `[&>*:nth-last-child(n+2)]:border-b` 로 바꾼다.

## 0.10.0

치던 글이 사라지거나 뜻하지 않게 확인되던 것을 고치고, 큰 창과 누른 자리에 여는 메뉴를 더하고, 단추가 많은 화면을 빠르게 했다.
없어진 부품과 prop 은 없다.
이동 절차: <https://github.com/jang2162/develma-ui/blob/main/docs/manual/migration/0.9-to-0.10.md>

### 화면이 바뀐다

- `aria-pressed` 가 참인 `IconButton` 은 고른 항목과 같은 모양이 된다. 속성만 있고 모양은 그대로였다. `color` 를 준 단추도 켜진 동안은 같은 모양이다. 앱이 `className` 으로 직접 칠했으면 지운다.
- `ContextMenu` 가 열린 채 다른 곳을 오른쪽으로 누르면 닫히고, 그 자리에 메뉴가 있으면 그 메뉴가 열린다. 메뉴가 남은 채 브라우저의 메뉴가 떴었다.
- `Dialog` 는 포커스를 쥔 단추가 막히거나 사라진 직후의 Escape 로도 닫힌다. 다음 그림까지의 짧은 틈에 누르면 안 닫혔다.
- `ConfirmDialog` 와 `useConfirm` 은 묻는 단추를 두 번 빠르게 누른 것의 둘째 누름에 답하지 않는다. 확인 단추가 묻던 자리에 뜨면
  바로 확인됐다. 휴대폰에서 두 번 두드린 것과, 앱이나 브라우저가 둘째 `click` 을 없앤 뒤 react-aria 가 대신 부르는 `click()` 도 거른다.
- 좁은 자리의 `TabList`(가로 `underline`)는 화면을 넘지 않고 안에서 가로로 밀린다. 고른 탭은 처음, 고를 때, 폭이 바뀔 때 보이는 자리로 온다. 배지가 안 잘리게 줄의
  위에 여백 4px 를 두고 같은 만큼 당겼으니, `className` 으로 위 여백을 주던 앱은 4px 를 본다. `Tab` 안의 아이콘은 단추의 것과 같은 크기가 된다. 24px 로 나왔었다.
- `SettingsRow` 의 입력이 좁은 화면에서 라벨 아래로 내려가면 왼쪽을 라벨에 맞춘다.
- `Menu`, `ContextMenu`, `ContextMenuPopup` 안에서 Tab 을 누르면 닫히고 연 자리로 돌아간다. 메뉴 안에서 돌기만 해 Escape 를 모르면 못 나갔다.
- **`Tabs`, `DocTabList`, `Tree`, `Table`, `VirtualList` 를 마우스로 눌러 고를 때, 치던 칸의 글이 사라지지 않는다.** 누르는 순간 골라서,
  고르면 사라지는 칸은 `blur` 를 받지 못했다. 나갈 때 저장하는 칸과 `NumberInput` 이 값을 잃었다. 이제 칸의 `onBlur` 가 먼저, 그다음
  `onSelectionChange` 가 온다. 칸을 떠나면 닫히는 목록(자동 완성)에서도 고른 것이 온다. `0.9.0` 까지 모든 판에 있던 결함이다. 줄의
  체크박스를 뺀 터치와 키보드는 처음부터 이 순서였다. 목록의 바깥에서 `onMouseDownCapture` 로 포커스를 지키던 앱은
  `onPointerDownCapture` 로 바꾼다.
- 떠 있는 `Tooltip` 과 `IconButton` 의 툴팁이 Escape 를 삼키지 않는다. 툴팁이 닫히면서 같은 키로 창과 메뉴도 닫히고, 앱의 단축키도
  그 키를 받는다. 닫기 단추에 포커스만 있어도 툴팁이 떠서 창을 닫으려면 두 번 눌러야 했다.
- `Dialog`, `Drawer`, `Popover`, `CommandPalette` 는 한글 조합을 취소하는 Escape 로 닫히지 않고, `SearchInput` 은 글을 지우지 않는다.
  Safari 와 macOS 의 Tauri 앱에서 닫혀 적던 글이 사라졌다.
- `ConfirmDialog` 를 앱이 Enter 의 `keydown` 에서 열면, 같은 Enter 가 새 창으로 가서 바로 확인되거나 취소됐다. 창이 열린 뒤에 새로 누른
  Enter 만 듣는다. 누르고 있는 Enter 는 한 번만 듣는다.
- `SearchInput` 의 × 를 키보드로 눌러도 포커스가 입력에 남는다.
- 앱이 `opacity` 로 숨겼다 보이는 단추와 칩은 바로 바뀐다. 전환 효과가 걸려, 줄이 많은 목록에서 마우스가 지날 때마다 애니메이션이
  돌았다.
- `parseUnifiedDiff` 는 `@@` 줄이 없는 글도 그대로 보인다. 빈 배열을 돌려줘 다른데도 「바뀐 내용이 없습니다」로 보였다.

### 코드가 깨질 수 있다

- **`tone="danger"` 인 `ConfirmDialog` 는 글 입력에서 누른 Enter 로 확인하지 않는다.** 이름을 쳐야 지워지는 창에서, 다 치고 습관으로
  누른 Enter 가 바로 지웠다. 확인 단추에서 누른 Enter 와 Space 는 그대로 듣는다. `danger` 가 아닌 창도 그대로다. `0.8.0` 부터 있던
  동작이라 기대고 있었으면 그 창에 `confirmsOnEnter` 를 준다. 앱이 그 입력의 Enter 를 막아 두었으면 지울 수 있다.
- 단추(`Button`, `IconButton` 과 링크로 쓴 것)에 준 `onKeyDown`, `onKeyUp` 의 키가 바깥까지 간다. 모든 키가 단추에서 멈춰, 처리기를
  단 것만으로 앱의 단축키가 말없이 안 들었다. 바깥에서 같은 키를 받으면 이제 둘 다 불린다. 막으려면 처리기에서
  `event.stopPropagation()` 을 부른다. 누름으로 쓰인 Enter 와 Space 는 전처럼 단추에서 멈춘다.
- `onClear` 를 안 준 `SearchInput` 은 × 나 Escape 로 지우면 빈 값으로 `onChange` 를 부른다. `value` 만 준 앱에서는 × 가 보이는데
  눌러도 아무 일이 없었다. `onClear` 를 준 앱은 그대로다.
- 부모를 다시 그려도 내용이 그대로인 `Button`, `IconButton`, `Menu` 의 안쪽은 다시 그리지 않는다. **단추 안에 둔 앱의 부품이 props,
  상태, 컨텍스트가 아닌 값(전역 변수, 제자리에서 고친 객체)을 읽으면 옛것이 남는다.** `memo` 와 같다. 그 값을 prop 으로 넘기거나
  `useSyncExternalStore` 로 읽는다.
- `ResizeHandle` 의 되돌리기는 화면의 크기가 그대로여도 `onChange` 와 `onChangeEnd` 를 부른다. 저장된 크기가 지금의 최대보다 크면
  되돌려도 저장된 값이 안 고쳐졌다.

### 더해진 것

- `FileTrigger`: 단추만 있는 파일 고르기. 끌어다 놓는 자리가 필요 없으면 `Button` 이나 `IconButton` 을 감싼다. 같은 파일을 다시
  골라도 부르고, 형식이 다른 파일은 `onReject` 로 알린다.
- `Menu`, `ContextMenu`, `ContextMenuPopup`, `PopoverContent`, `Dialog`, `Drawer`, `ConfirmDialog` 의 `onAfterClose`: 화면에서
  사라지고 포커스가 돌아간 뒤에 부른다. 고른 일이 창을 열거나 다른 곳에 포커스를 주면 여기서 한다.
- `ConfirmDialog` 의 `closesOnConfirm={false}`, `isPending`, `error`: 진행과 실패를 앱이 쥐고, 성공했을 때만 앱이 닫는 화면에 쓴다.
- `ResizeHandle` 의 `onCollapsedChange`: 최소의 절반보다 더 끌면 접는다. 끌기 전의 크기가 남는다.
- `NumberInput` 의 `onInputChange`: 치는 동안 글자마다 부른다. `Switch` 의 `disabledMode="aria"`: 막힌 동안 포커스를 지킨다.
- `Button` 의 `align`(`start`, `between`): 폭을 넓힌 단추에서 내용의 자리.
- `href` 를 준 `Button`, `IconButton` 이 `aria-expanded` 처럼 받은 `aria-*` 를 모두 단다. 몇 가지를 말없이 버렸다.
- 부모가 다시 그려져도 내용이 그대로인 `Button`, `IconButton`, `Menu` 는 안쪽을 다시 그리지 않는다. 단추가 수백 개인 화면에서
  끌거나 스크롤하면서 다시 그릴 때의 시간이 열 배쯤 줄었다. 처리기는 언제나 최신 것을 부른다. 아이콘에 `style` 이 아닌 객체
  (`sx={{ … }}`)를 새로 만들어 넘기면 빨라지지 않는다.
- `ConfirmDialog` 의 `confirmsOnEnter`: 글 입력의 Enter 가 확인인지 정한다. 기본은 `danger` 가 아닐 때만이다.
- `IconButton` 의 `count`, `dot`, `badgeColor`(아이콘 귀퉁이의 개수와 점), `tooltipPlacement`.
- `ContextMenuPopup` 과 `contextMenuPoint`: 감쌀 수 없는 트리의 줄이나 탭에서 좌표로 여는 메뉴. 키보드(`Shift+F10`, 메뉴 키)로도 같은 함수로 연다. 메뉴로 줄을 지우는 화면은 `fallbackFocusRef` 를 준다.
- `Menu` 의 `placement` 에 `bottom start`, `bottom end`, `top start`, `top end`.
- `Dialog` 의 `size="2xl"`(896px)과 `size="window"`(1200×860, 내용이 바뀌어도 크기가 그대로, 좁은 화면에서는 가득), `nav`(왼쪽 목록), `headerEnd`(머리의 도구), `isMaximizable`(크게 보기), `flush`(여백 없는 본문). `headerEnd` 와 `flush` 는 `Drawer` 도 받는다.
- `SystemIcon` 의 `maximize`, `minimize`.
- `SegmentedControl` 의 `value={null}`: 고른 것이 없음. 값이 서로 다른 여럿을 한꺼번에 고치는 화면에 쓴다.
- `NumberInput` 의 `commitBehavior="validate"`: 범위나 단위에 안 맞는 값을 고치지 않고 그대로 두며 폼을 막는다.
- `parseUnifiedDiff(text, { keepSides: true })`: 어느 쪽이 무엇인지 적은 `---`, `+++` 줄을 남긴다.
- `Checkbox` 의 `id`(밖에 둔 `<label htmlFor>` 와 잇기), `Card` 의 `ref`, `Popover` 의 `placement` 에 `bottom start`, `bottom end`, `top start`, `top end`.
- `develma-ui upgrade` 가 pnpm 10 워크스페이스의 하위 패키지에만 든 `@develma/ui` 도 찾는다.

## 0.9.0

여러 앱이 따로 만들던 부품 여섯을 더하고, 틀린 날짜가 전송되던 것과 서버에서 HTML 을 그리는 앱, 좁은 화면, 표 안의 입력에서
어긋나던 것을 고쳤다. 없어진 부품과 prop 은 없다.
이동 절차: <https://github.com/jang2162/develma-ui/blob/main/docs/manual/migration/0.8-to-0.9.md>

### 화면이 바뀐다

- 좁은 `AppHeader`(640px 아래)에서 `NavBar` 의 항목이 넷 이상이면 메뉴가 아랫줄 하나로 가고 가로로 밀린다. 지금 화면의 항목이
  보이게 놓이고, 더 있는 쪽이 흐려진다. 여러 줄로 접혔었다. 셋까지와 넓은 화면은 그대로다.
- `Steps` 는 자리가 모자라면 지금 단계의 글만 보이고 나머지는 번호만 남는다. 낭독기에는 이름이 그대로 있다. 넘치거나 글이 한
  글자씩 세로로 접혔었다. 제목과 설명이 왼쪽에 맞고, 설명이 없는 단계의 번호도 나란하다.
- 펼친 `SidebarHeader` 의 내용이 메뉴의 아이콘과 같은 자리에서 시작한다. 8px 에서 시작해 어긋나 있었다. 앱이 직접 밀어 두었으면
  그 여백을 지운다.
- `DatePicker` 와 `TimeInput` 은 몇 칸만 채우고 떠나거나 보내면 테두리가 빨개지고 아래에 까닭이 나온다. 범위 밖이거나 비어서 전송이
  막혔을 때의 까닭도 `Field` 없이 보인다. `Field` 나 앱이 이미 오류를 보이면 겹쳐 적지 않는다.
- `Field name` 의 오류가 `Invalid value.` 로 바뀌지 않고 처음 까닭을 이어서 보인다.
- `<List divider flush>` 의 구분선이 카드의 글과 나란하다. 카드 끝에 닿을 듯 말 듯 하게 끊겼었다.

### 코드가 깨질 수 있다

- **`Table` 의 칸에 든 입력이 제 키를 받는다. 이런 칸에서 나가는 길은 이제 Tab 이다.** 선택 상자의 위아래, 글 입력의 커서 이동과
  Home·End, 숫자와 날짜의 화살표를 표가 가로채 옆 칸이나 줄로 옮겼다. 줄 이름과 같은 글자를 치면 포커스가 그 줄로 튀던 것도 고쳤다.
  Tab 은 표를 통째로 벗어나지 않고 단추와 고르기 체크박스를 지나 다음 입력으로 간다. 단추와 글만 든 칸은 전처럼 화살표로 옮긴다.
- 고르거나 정렬하는 표에서 입력에 친 빈칸과 Enter 가 줄을 고르거나 정렬하지 않는다. 빈칸이 안 쳐졌었다. 정렬하는 머리글 안의 입력을
  눌러도 정렬하지 않는다.
- **`Field name` 안에서는 `Form` 의 `validationErrors` 로 온 서버 오류가 보이기만 하고 다음 전송을 막지 않는다.** 날짜, 숫자, `Select` 같은 부품은 그 칸을 고칠
  때까지 폼이 막혔다. 고칠 곳이 다른 칸이면 보낼 길이 없었다. 글 입력은 전부터 막지 않았다.
- **덜 채운 `DatePicker` 와 `TimeInput` 은 다 채울 때까지 폼이 전송되지 않는다.** 「일」만 지운 채 보내면 지우기 전 날짜가 실렸다.
  2월 30일처럼 없는 날짜와, 12시간제에서 오전과 오후를 안 고른 시각도 막는다. 폼이 없으면 막을 수 없으므로 `Form` 이나 `<form>`
  안에 둔다. 전송을 거치지 않고 `new FormData(form)` 을 직접 읽어도 마찬가지다.

### 더해진 것

- **`Field name` 안의 부품이 한 번 막히면 값을 채워도 폼이 다시 나가지 않던 것을 고쳤다.** 비었던 필수 `DatePicker`, `TimeInput`,
  `Select`, `Combobox`, `NumberInput`, `RadioGroup`, `CheckboxGroup` 이 그랬다. 값을 바꾸면 오류가 바로 풀리고, 앱이 값을 넣어 줘도
  풀린다.
- **`Field name` 안에서 `value` 를 준 `TextInput`, `Textarea`, `SearchInput` 에 친 첫 글자가 사라지던 것을 고쳤다.** 처음 칠 때와 폼을
  보낸 뒤에 그랬다.
- `Field` 의 `validate` 와 부품의 범위·필수 검사가 서로를 지우지 않는다. `validate` 가 있으면 범위 밖의 날짜가 나갔었다.
- `Field` 의 `validate` 가 `RadioGroup` 과 `Checkbox` 의 고른 값을 받는다. 늘 첫 항목의 값이 왔었다. 아무것도 안 골랐으면 빈 글이다.
  `NumberInput` 에 친 값을 바로 보내도 `validate` 를 지나치지 않는다.
- 폼을 되돌리면 되돌린 값으로 `validate` 를 다시 잰다. `Select` 는 화면에 보이는 값이 나간다. 빈 값이 나갔었다.
- 입력을 떠나며 오류 글이 생기거나 사라질 때 누르던 단추가 움직여 클릭이 빗나가지 않는다.
- 창 위에 띄운 `Dialog` 와 `ConfirmDialog` 에서도 안의 `autoFocus` 가 듣는다. 창 자체가 포커스를 가져갔었다.
- `preventFocusOnPress` 를 준 단추가 누른 직후의 `blur` 를 없애지 않는다. 치던 칸의 `onBlur` 에서 저장하던 값이 빠졌었다.
- `DocTabList` 에서 탭을 닫자마자 다른 탭으로 옮기면 포커스를 되돌리지 않는다. 이어서 누른 Delete 가 엉뚱한 문서를 닫을 수 있었다.
- `Table` 의 붙박이 머리글이 표 위에 띄운 앱의 요소를 덮지 않는다.
- `Table` 의 `narrow="stack"`: 640px 보다 좁은 자리에서 줄마다 접어 「열 이름, 값」으로 쌓는다. 단추가 든 칸에는 `<Cell label="">` 을 준다.
- `Skeleton`, `AspectRatio`, `CardMedia` 에 넘긴 `ref` 가 불린다.
- `DocTabList`: 닫을 수 있고 순서를 바꿀 수 있는 문서 탭 띠. `Tabs` 안에서 `TabList` 자리에 둔다.
- `VirtualList`: 수천 줄이어도 보이는 줄만 그리는, 고르는 목록. Vitest 의 브라우저 모드로 시험하는 앱은 설정에
  `define: { "process.env.VIRT_ON": '"1"' }` 을 넣는다. 없으면 react-aria 가 `process is not defined` 로 멈춘다.
- `StatusBar`, `StatusBarItem`, `StatusBarButton`: 창 아래의 상태 줄.
- `ShortcutInput`: 누른 단축키를 받는 입력. 저장 형식은 앱이 정할 수 있고 기본은 `CmdOrCtrl+Shift+N` 꼴이다.
- `DiffView`: 바뀐 곳을 줄 단위로 보인다. unified diff 글자는 `parseUnifiedDiff` 로 바꾼다. 이름만 바뀐 파일과 바이너리 파일도 남긴다.
  긴 줄은 꺾거나(`wrap`) 상자 안에서 밀고, 긴 차이는 접는다(`maxRows`).
- `PageHeader`: 화면 맨 위의 제목 줄. 경로, 제목, 상태, 설명, 오른쪽 단추.
- `Steps` 의 `allowsAnyStep`(아직 안 간 단계도 누를 수 있다)과 `Step` 의 `isDisabled`. 오류가 난 지난 단계로도 돌아갈 수 있다.
- `ListItem` 의 `rootRef`: `footer` 까지 담은 `<li>`. 링크 항목도 `onClick` 을 받는다.
- `DatePicker`, `TimeInput` 의 `aria-labelledby` 와 `incompleteLabel`, `CheckboxGroup` 의 `aria-label`, `Alert` 의 `ref`.
- `FileUpload` 의 `onReject`: 형식이 맞지 않아 받지 않은 파일. `SystemIcon` 의 `redo`.
- `Heading`, `Text`, `Code`, `CodeBlock`, `Kbd`, `Link` 의 타입에 `ref` 가 있다.
- 서버에서 그린 HTML 에 엄격한 CSP 를 걸어도 `Checkbox`, `Switch`, `RadioGroup`, `Select`, `DatePicker`, `Slider`, `FileUpload` 의
  네이티브 입력이 드러나지 않는다. `Progress`, `Meter`, `Slider`, `Skeleton`, `ColorPicker`, `UIScope` 처럼 값에 따라 폭과 색이
  정해지는 부품도 스크립트가 이어받으면 제 모양이 된다. CSP 에 넣었던 `'unsafe-hashes'` 는 지워도 된다.
- 스크립트가 꺼져 있어도 단추에 포커스 테두리가 보인다.
- WebKit 에서 끌어 놓은 뒤 첫 클릭이 무시되던 것을 고쳤다. `UIProvider` 안에서만 된다.
- `CopyButton`, `CopyField` 는 완료 문구가 남아 있을 때 다시 복사해도 낭독기가 읽는다.

## 0.8.0

앱이 부품을 쓰면서 따로 만들던 것을 `ui` 에 넣었다. 없어진 부품과 prop 은 없다.
이동 절차: <https://github.com/jang2162/develma-ui/blob/main/docs/manual/migration/0.7-to-0.8.md>

### 화면이 바뀐다

- `.ui-root` 안의 한글이 낱말 사이에서만 줄바꿈된다. 띄어쓰기 없는 긴 글은 넘치지 않게 나뉜다. 앱이 직접 그린
  표의 칸은 그대로다. 예전처럼 하려면 `word-break: normal` 을 준다.
- `ListItem` 의 `action` 에 단추를 여럿 넣으면 사이가 8px 벌어진다. 붙어 있었다.
- `tabIndex={-1}` 인 `Heading` 은 포커스를 받아도 링이 없다. 화면을 바꾼 뒤 포커스를 옮기는 제목을 위한 것이다.

### 코드가 깨질 수 있다

- `ConfirmDialog` 안의 글 입력에서 누른 Enter 가 확인이 된다. 입력의 `onKeyDown` 에서 Enter 를 직접 처리하던 앱은 두 번 불리므로 그
  처리를 지운다. 안에 `<form>` 을 두고 처리하던 앱은 그대로 돌아간다.
- 아이콘 라이선스 파일이 `THIRD_PARTY.md` 에서 `NOTICE.md` 로 바뀐다. 흔한 라이선스 수집 도구는 `LICENSE*` 와 `NOTICE*` 만 모아서
  빠졌었다. 파일 이름으로 직접 읽던 앱만 고치면 된다.

### 더해진 것

- `NavBar`, `NavBarItem`: 가로로 놓는 화면 메뉴. 링크이고, 지금 화면을 표시하고, 좁으면 다음 줄로 내려간다.
- `List` 의 `wrap`(긴 이름을 줄바꿈하고 좁으면 단추를 내린다), `flush`(카드의 글과 나란히 맞춘다), `as="ol"`, `ListItem` 의 `footer`.
- `Dialog`, `Drawer` 의 `fallbackFocusRef`(연 자리가 사라졌을 때 갈 곳)와 `closeLabel`. `ConfirmDialog` 도 `fallbackFocusRef` 를 받는다.
- `CopyField` 의 `rows`(긴 값을 여러 줄로 다 보인다). `CopyField`, `CopyButton` 의 `copiedDuration`.
- `Grid` 의 `minColWidth`: 놓인 자리에 들어가는 만큼 칸을 놓는다.
- `SystemIcon`: 부품이 쓰는 내장 아이콘을 앱에서도 쓴다.
- 엄격한 CSP 에서 react-aria 의 `<style>` 을 nonce 나 해시로 허락하는 방법을 README 에 적었다.
- `ConfirmDialog` 가 닫히는 움직임 동안의 누르기를 받지 않는다. WebKit 과 Firefox 에서 빠르게 두 번 누르면 두 번 확인됐었다.
- `ConfirmDialog` 의 첫 내용이 `Select` 나 `DatePicker` 면 첫 포커스가 취소 단추로 간다. 숨은 입력으로 갔었다.
- `ConfirmDialog` 를 치운 뒤에 `onConfirm` 이 끝나도 `onOpenChange` 를 부르지 않는다. 그사이 연 다른 창이 닫혔었다.
- 창에서 창을 이어 열어도 닫으면 처음 연 자리로 포커스가 돌아간다. `returnFocusRef` 가 앱이 이미 옮긴 포커스를 빼앗지 않는다.
- `TextInput`, `PasswordInput`, `SearchInput`, `NumberInput`, `Textarea`, `NativeSelect`, `CopyField` 의 타입에 `ref` 가 있다. 안의
  네이티브 요소를 준다. `NumberInput` 은 타입을 속여 넘겨도 바깥 상자가 왔었다.

## 0.7.0

**새 디자인 시스템이다. 색, 크기, 모양이 모두 바뀌고 CSS 를 부르는 방법과 여러 prop 이 바뀐다.**
이동 절차: <https://github.com/jang2162/develma-ui/blob/main/docs/manual/migration/0.6-to-0.7.md>

### 화면이 바뀐다

- **모든 부품의 색, 크기, 모서리가 바뀐다.** 색은 앱의 강조색 하나에서 만들고, 크기는 촘촘, 기본, 넉넉 셋이다.
  기본 크기의 본문은 14px 이다. 그림자는 떠 있는 창에만 있다.
- **고른 항목은 어디서나 옅은 강조색, 켜지거나 채워진 것은 진한 강조색이다.** 밑줄 탭은 글자와 밑줄로, 표의 고른 줄은
  바탕으로만 보인다.
- **아무것도 적지 않으면 OS 의 다크 설정을 따른다.** 다크를 준비하지 않은 앱은 `data-ui-theme="light"` 로 고정해야 한다.
- 터치 기기에서는 저절로 넉넉한 크기가 된다.
- 내장 아이콘이 글꼴에서 SVG(lucide)로 바뀐다. 기본 글꼴은 시스템 글꼴이다.
- `Alert` 의 할 일이 오른쪽에 놓이고 좁으면 아래로 내려간다. `Field` 의 오류는 설명 위에 나오고 설명은 남는다.
- `Table` 이 테두리 있는 카드 모양이 되고 머리글은 줄바꿈하지 않는다.
- `Progress` 의 숫자가 라벨 줄 끝(라벨이 없으면 막대 오른쪽)으로 옮겨 간다.
- 실패 토스트(`color="danger"`)는 `timeout` 을 줘도 저절로 닫히지 않는다.
- `AvatarGroup` 의 겹침이 줄어 두 글자 이름이 가리지 않는다. 가장 작은 `xs` 는 겹치지 않는다. `Avatar` 의 글자는 지름에 맞춰
  고정이라 크기 3단계를 따라 커지지 않는다.
- 표 본문의 한글이 낱말 사이에서만 줄바꿈된다. 좁은 화면에서 한 글자 폭으로 눌리지 않고 표가 옆으로 밀린다.
- 색 입력(`<TextInput type="color">`)에 고른 색이 보인다.
- `TimeInput` 의 칸이 벌어지지 않고, `NumberInput` 이 준 폭을 채운다. `ColorPicker` 의 `layout="stack"` 항목이 줄 폭으로
  늘어나지 않는다.

### 코드가 깨질 수 있다

- **이름**: 패키지가 `@pkg/ui` 에서 `@develma/ui` 로 바뀐다. 명령은 `pkg-ui`, `pkg-ui-storybook`, `pkg-ui-issue` 에서
  `develma-ui`, `develma-ui-storybook`, `develma-ui-issue` 로, `package.json` 의 `pkgUi` 는 `develmaUi` 로,
  `PKG_UI_STORYBOOK_PORT` 는 `DEVELMA_UI_STORYBOOK_PORT` 로 바뀐다. `--ui-*` 와 `ui:` 는 그대로다.
  옛 `pkg-ui upgrade` 는 이 판을 찾지 못하므로 이동 절차대로 직접 옮긴다.
- **CSS 진입점**: `theme.css` 대신 `@develma/ui/styles.css` 를 `tailwindcss` 보다 먼저 부른다. 앱에 Tailwind 가 없어도 된다.
  `presets/green.css` 와 `pkg-ui-gen-palette` 는 없어지고 `develma-ui theme --accent …` 이 대신한다.
- **토큰 이름**: `--color-primary` 등이 `--ui-*` 로 바뀐다. `.dark` 대신 `data-ui-theme` 이다.
- **`size`**: 조작 부품은 `sm` `md` 뿐이다. `Checkbox`, `Radio`, `Switch`, `Badge`, `Chip`, `Slider`, `Meter` 에는 없다.
- **`Button`, `IconButton`**: `color` 는 `primary` `neutral` `danger`, `buttonStyle` 은 `solid` `outline` `plain` 이다. `danger` 와
  `neutral` 은 `solid` 를 못 쓴다.
- **`secondary` 색**이 모든 부품에서 없어진다. 고르거나 켜는 부품(`Tabs`, `SegmentedControl`, `ToggleButton`, `Tree`, `Sidebar`,
  `ChoiceGroup`, `Checkbox`, `Radio`, `Switch`, `Slider`)과 `Select`, `Combobox`, `DatePicker`, `TimeInput` 의 `color` 는 통째로 없어진다.
- 입력의 `inputFieldStyle` 은 `default` `plain` 뿐이고 `TextInput` 의 `invalid`, `align` 이 없어진다. `Table` 의 `density`, `Alert` 와
  `Banner` 의 `variant`, `Badge` 와 `Chip` 의 `solid`, `Card` 의 `elevated` 가 없어진다. `Alert`, `Banner`, `toast` 의 `color` 에서
  `primary` 가 빠진다.
- **`Icon`** 의 `gl` 등 글꼴 아이콘 prop 과 `MATERIAL_SYMBOLS` 가 없어진다. `<Icon><svg …/></Icon>` 으로 쓴다.
- `UIProvider` 를 쓰면 토스트 자리가 함께 온다. 앱이 그리던 `ToastRegion` 은 지우거나 `toastRegion={false}` 를 준다.
- **`fonts.css` 가 없어진다.** 글꼴 패키지도 딸려 오지 않는다. 웹폰트는 앱이 `@font-face` 를 두고 `--ui-font` 와
  `--ui-font-mono` 로 정한다.
- 저장소는 GitHub 의 `jang2162/develma-ui` 다. `develma-ui-issue` 가 `gh` 로 이슈를 올린다.
- `cva` 와 `tailwind-merge` 는 직접 의존이 되고 `tailwindcss` 는 선택 peer 가 된다. 앱이 할 일은 없다.

### 더해진 것

- 여러 앱이 따로 만들던 것: `ResizeHandle`(패널 폭 손잡이), `ReorderList`(끌어서 순서 바꾸기), `Toolbar` 와 `ToolbarGroup`,
  `EditableText`(그 자리에서 이름 바꾸기), `CopyButton`.
- 화면을 짜는 것: `AppHeader`, `CodeBlock`, `Table` 의 `verticalAlign`, `Cell` 의 `nowrap` 과 `wide`.
- `readColor`: CSS 변수의 색을 `rgb()` 로 읽는다. 차트처럼 `var()` 와 `oklch()` 를 모르는 그림에 쓴다. `watchMode` 와 함께
  `@develma/ui/theme` 에 있다.
- `ConfirmDialog`, `useConfirm`, `CopyField`, `NativeSelect`, `SettingsGroup`, `SettingsRow`.
- `toast` 의 `id`(같은 알림 바꾸기), `toast.update`, `progress` 와 `onCancel`, `toast.undo`.
- `UIProvider`, `UIScope`, `useDensity`. `@develma/ui/theme` 의 `createTheme`, `applyTheme`, `setThemePreference`, `watchMode`. 첫 화면이
  깜빡이지 않게 하는 `theme-boot.js`.
- `Dialog` 와 `Drawer` 의 `onRequestClose`(`false` 를 돌려주면 닫지 않는다), `returnFocusRef`, `role`.
- `Button`, `IconButton`, `Tab`, `Chip`, `Card`, `Pagination` 의 `href`. `IconButton` 의 `tooltip` 과 `shortcut`. `Checkbox` 의 `isInvalid`.
- `MenuItem` 의 단축키와 막힌 까닭, `MenuSection` 의 켜고 끄는 항목, `Pagination` 의 한 줄 꼴.
- iframe 안에 넣은 앱을 Firefox 로 열면 `href` 부품이 라우터를 거치지 않고 페이지를 새로 열던 것을 고친다.
- `develma-ui init` 이 공용 지침(`guideline.json`)을 받는 저장소에는 `ruler apply` 대신 `guideline apply` 를 안내한다.
- `develma-ui-storybook` 이 Storybook 11 에서 사이드바 순서를 지킨다. 10 도 그대로 된다.
