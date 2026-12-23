# CHANGELOG

`@develma/ui` 에서 버전마다 바뀐 것이다. 등급 기준은 [`docs/guides/versioning.md`](https://github.com/jang2162/develma-ui/blob/main/docs/guides/versioning.md) 에 있다.

- 소제목은 둘을 나눠 적는다: **화면이 바뀌는가**와 **코드가 깨질 수 있는가**. 1.0 전에는 둘 다 `MINOR` 를 올리므로 숫자만으로는
  알 수 없다.
- 이 파일은 패키지에 실려 `node_modules` 안에서도 읽힌다. 그래서 링크는 절대 주소로 쓴다.
- `0.7.0` 이 처음 공개한 버전이다. 그 앞은 공개하지 않은 `@pkg/ui` 였다.

## Unreleased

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
  `PKG_UI_STORYBOOK_PORT` 는 `DEVELMA_UI_STORYBOOK_PORT` 로 바뀐다. `--ui-*`, `ui:`, `.ui-*` 는 그대로다.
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

- **React 없이 쓰는 CSS**: `develma-ui css` 가 `tokens.css` 와 `components.css` 를 라이선스 고지와 함께 앱 폴더에 넣고
  `--check` 가 낡은 것을 잡는다. React 판과 모양이 같다. 문서는 카탈로그의 `Foundations/CSS`.
- 화면을 짜는 것: `AppHeader`, `CodeBlock`, `Table` 의 `verticalAlign`, `Cell` 의 `nowrap` 과 `wide`. CSS 판에는 `.ui-stack`,
  `.ui-toolbar__group`, `.ui-card__end` 도 있다.
- `readColor`: CSS 변수의 색을 `rgb()` 로 읽는다. 차트처럼 `var()` 와 `oklch()` 를 모르는 그림에 쓴다. `watchMode` 와 함께
  `@develma/ui/theme` 과 2KB 짜리 `theme-watch.js` 에 있다.
- `ConfirmDialog`, `useConfirm`, `CopyField`, `NativeSelect`, `SettingsGroup`, `SettingsRow`.
- `toast` 의 `id`(같은 알림 바꾸기), `toast.update`, `progress` 와 `onCancel`, `toast.undo`.
- `UIProvider`, `UIScope`, `useDensity`. `@develma/ui/theme` 의 `createTheme`, `applyTheme`, `setThemePreference`, `watchMode`. 첫 화면이
  깜빡이지 않게 하는 `theme-boot.js`.
- `Dialog` 와 `Drawer` 의 `onRequestClose`(`false` 를 돌려주면 닫지 않는다), `returnFocusRef`, `role`.
- `Button`, `IconButton`, `Tab`, `Chip`, `Card`, `Pagination` 의 `href`. `IconButton` 의 `tooltip` 과 `shortcut`. `Checkbox` 의 `isInvalid`.
- `MenuItem` 의 단축키와 막힌 까닭, `MenuSection` 의 켜고 끄는 항목, `Pagination` 의 한 줄 꼴.
- iframe 안에 넣은 앱을 Firefox 로 열면 `href` 부품이 라우터를 거치지 않고 페이지를 새로 열던 것을 고친다.
- `develma-ui-storybook` 이 Storybook 11 에서 사이드바 순서를 지킨다. 10 도 그대로 된다.
