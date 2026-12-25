# @develma/ui

강조색 하나와 크기 하나만 고르면 회색, 배경, 글자색, 다크까지 나오는 React 디자인 시스템이다. 부품의 기본 문구는 한국어이고
prop 으로 바꾼다.

_A React design system: pick one accent colour and one density, get a contrast-checked light and dark theme.
Docs and default strings are in Korean; every default string can be overridden by a prop. Issues in English are welcome._

![라이트와 다크로 그린 예시 화면](https://raw.githubusercontent.com/jang2162/develma-ui/main/docs/manual/images/overview.png)

- **부품 70여 개.** 버튼과 입력부터 표, 대화상자, 날짜 선택, 토스트까지. 동작과 접근성은 [React Aria](https://react-spectrum.adobe.com/react-aria/)
  위에 있다.
- **대비를 도구가 맞춘다.** 글자 4.5:1, 조작 요소의 테두리 3:1.
- **Tailwind 가 없어도 된다.** 있으면 함께 쓴다. 부품의 클래스는 `ui:` 로 시작해 앱의 것과 섞이지 않는다.
- React 19 이상과 CSS 레이어를 아는 브라우저가 필요하다. 1.0 전이라 버전마다 화면이나 API 가 바뀔 수 있다.

## 설치

```bash
pnpm add @develma/ui react react-dom react-aria react-aria-components
```

`develma-ui init` 이 설치와 배선을 안내한다. 무엇을 할지 보여 주고 멈추고, `--yes` 를 주면 실행한다. CSS 진입점은
고치지 않고 붙여 넣을 줄을 찍는다.

```bash
pnpm --package=@develma/ui dlx develma-ui init   # 아직 설치 안 했을 때
pnpm exec develma-ui init                    # 이미 설치했을 때
```

## 시작하기

**1. 앱의 색을 만든다.** 결과를 저장소에 커밋한다.

```bash
pnpm exec develma-ui theme --accent '#00708c' > src/brand.css
```

**2. CSS 진입점의 맨 앞에서 부른다.**

```css
@import "@develma/ui/styles.css";
@import "./brand.css";
```

**3. HTML 에 크기와 모드를 적고, 앱의 뿌리에 `UIProvider` 를 둔다.**

```html
<html lang="ko" data-ui-density="regular" data-ui-theme="light">
	<body class="ui-root"></body>
</html>
```

```tsx
import { Button, UIProvider } from "@develma/ui";

export const Root = () => (
	<UIProvider>
		<Button onClick={() => alert("눌렀습니다")}>시작하기</Button>
	</UIProvider>
);
```

- **다크를 준비하지 않은 앱은 꼭 `data-ui-theme="light"` 를 적는다.** 없으면 OS 설정을 따라 부품만 어두워진다.
- `class="ui-root"` 는 바탕색, 글자색, 글꼴, 본문 크기, 한글 줄바꿈(낱말 사이에서만)을 준다. 앱이 직접 정하면 빼도 된다.
- `UIProvider` 는 `useConfirm` 의 창과 `toast` 가 뜰 자리를 품는다. `ToastRegion` 을 직접 그리던 앱은 그것을
  지우거나 `toastRegion={false}` 를 준다. 둘 다 두면 토스트가 두 번 뜬다.
- 라우터를 쓰면 `<UIProvider navigate={navigate}>` 로 준다. `href` 를 받은 부품이 새로 고치지 않고 이동한다.
- 딥임포트(`@develma/ui/primitives/Button`)는 없다. 공개 API 는 `@develma/ui` 하나다.

## 색

`develma-ui theme` 이 강조색에서 색 전부를 만들고, 글자 4.5:1 과 조작 요소 테두리 3:1 을 맞춘다. 끝내 못 맞추면
이유를 적고 exit 1 이다.

| 옵션                          | 언제                                                                    |
| ----------------------------- | ----------------------------------------------------------------------- |
| `--accent`                    | 필수. 보통 로고 색                                                      |
| `--accent-dark`               | 다크 강조색을 따로 정할 때. 없으면 `--accent` 에서 만든다               |
| `--surface`, `--surface-dark` | 바탕색이 정해져 있을 때. 회색과 카드가 이 색을 따른다                   |
| `--danger`                    | 강조색이 빨강에 가까울 때. 안 주면 삭제 버튼과 구별이 안 돼 exit 1 이다 |
| `--mode light` 또는 `dark`    | 한 모드만 쓰는 앱                                                       |

색 이름은 `--ui-*` 다(`--ui-accent`, `--ui-fg`, `--ui-card` …). 전체와 뜻은 [디자인 규칙](https://github.com/jang2162/develma-ui/blob/main/docs/guides/design-system.md#색)에 있다.

- **진한 강조색(`accent`)은 주요 버튼과 켜지거나 채워진 것에만 쓴다.** 고른 항목은 옅은 강조색(`accent-soft`)이다.
- 앱이 색을 더 쓸 때도 `--ui-*` 를 쓴다. 두 모드를 저절로 따라간다.
- 손으로 덮을 때는 `brand.css` 뒤에 `:root { --ui-…: … }` 로 쓴다. 대비는 스스로 확인해야 한다. 다크까지
  덮으려면 `[data-ui-theme="dark"]` 와 `prefers-color-scheme` 둘 다 써야 하므로, 되도록 `develma-ui theme` 의 옵션으로 푼다.

**사용자가 테마를 고르는 앱**은 실행 중에 만든다. `issues` 에 기준에 못 미치는 색이 나온다. 고치지 않고 알리기만 한다.

```ts
import { applyTheme, createTheme } from "@develma/ui/theme";

const { vars, issues } = createTheme({ mode: "dark", accent: "#bd93f9", bg: "#282a36", fg: "#f8f8f2" });
applyTheme(document.documentElement, vars);
document.documentElement.dataset.uiTheme = "dark"; // `mode` 와 같게. 스크롤 막대와 네이티브 입력이 따른다
```

## 크기

`data-ui-density` 로 고른다. 버튼 높이가 `compact` 28px, `regular` 36px, `comfortable` 44px 이고 글자, 여백, 모서리가
함께 바뀐다. 부품의 `size` 는 그 안에서 `sm` 과 `md` 뿐이다.

- 화면 일부만 바꾸려면 `<UIScope density="compact">` 로 감싼다. 거기서 연 메뉴와 대화상자도 따른다.
- **터치 기기에서는 저절로 넉넉이 된다.** 막으려면 같은 요소에 `data-ui-density-lock` 을 단다(`UIScope` 는 `lock`).
- 가상 목록처럼 줄 높이를 알아야 하면 `useDensity()` 를 쓴다.
- 단위가 `px` 라 앱의 루트 글자 크기에 흔들리지 않는다.

## 다크

`data-ui-theme` 은 `light`, `dark`, `system` 이다. 달지 않으면 `system` 과 같다.

```html
<script src="/theme-boot.js" data-key="my-app-theme"></script>
```

```ts
import { readColor, setThemePreference, watchMode } from "@develma/ui/theme";

setThemePreference("dark", "my-app-theme"); // 저장하고 바로 적용한다

// CSS 변수를 못 읽는 그림(ECharts, Mermaid, xterm)에. 부르는 즉시 한 번, 그 뒤로 바뀔 때마다 부른다
const stop = watchMode(() => chart.setOption({ textStyle: { color: readColor("--ui-fg") } }));
```

`theme-boot.js`(`@develma/ui/theme-boot.js`)는 첫 화면이 번쩍이지 않게 한다. `<head>` 에서 `defer` 와 `module` 없이 부른다.

## 앱의 Tailwind 와 함께 쓰기

```css
@import "@develma/ui/styles.css"; /* tailwindcss 보다 먼저 */
@import "./brand.css";
@import "tailwindcss";
@import "@develma/ui/tailwind.css"; /* bg-ui-card, text-ui-muted, rounded-ui, ui-dark: */
```

순서가 바뀌면 앱의 유틸리티가 부품을 못 이긴다. 앱의 이름(`--color-primary`, `dark:`)은 건드리지 않는다.

**부품의 모양을 덮을 때는 `className` 을 쓴다.** 부품이 쓰는 클래스는 `ui:` 로 시작해 앱의 클래스와 섞이지 않는다.

**앱의 옛 CSS 는 `@layer legacy { … }` 로 감싼다.** 레이어 밖의 `button { … }` 은 언제나 부품을 이긴다. 레이어 안의
`!important` 는 순서가 거꾸로라 감싸도 부품을 이기니 따로 지운다.

## 묻기와 알리기

되돌릴 수 있으면 묻지 않고 되돌리기를 준다. 되돌릴 수 없을 때만 묻는다.

```tsx
remove(id);
toast.undo({ title: "메모를 삭제했습니다", onUndo: () => restore(id) });

const confirm = useConfirm();
await confirm({
	tone: "danger",
	title: "프로젝트를 삭제할까요?",
	description: "안의 파일도 삭제되며 되돌릴 수 없습니다.",
	confirmLabel: "삭제",
	onConfirm: () => api.remove(id), // 끝날 때까지 창을 지키고, 던지면 이유를 안에 보인다
});

toast({ id: "up", title: "업로드 중", progress: 0, onCancel: abort }, { timeout: 4000 });
toast.update("up", { progress: 60 });
toast.update("up", { title: "업로드했습니다", color: "success", progress: undefined });
```

진행 중이거나 실패한 토스트는 저절로 닫히지 않는다.

`confirmLabel` 에는 **하는 일을 적는다**: 「삭제」, 「내보내기」. 안 주면 「확인」 이 나오는데, 제목을 안 읽고 누르는 사람은 무엇을 확인하는지
모른다.

앱이 누름을 버려야 할 때(연타, 끌고 난 뒤)는 `document` 의 캡처 단계에서 `stopPropagation()` 으로 막는다. `window` 에서 막거나
`stopImmediatePropagation()` 을 쓰면 안 된다. 부품은 뗀 뒤 80ms 안에 `click` 을 못 보면 스스로 `click()` 을 불러, 버린 누름이 잠시 뒤에
듣는다. `ConfirmDialog` 는 창을 연 누름의 되풀이를 스스로 거르므로 앱이 막지 않아도 된다.

창이 뜬 직후에 다른 자리를 누른 것까지 버리려면 `<UIProvider confirmIgnorePressFor={350}>` 이나 창의 `ignorePressFor` 를 준다. 기본은 버리지
않는다. 켜면 창을 띄우자마자 누르는 앱의 시험도 그만큼 기다려야 한다.

## 창과 포커스

창이 닫히면 포커스가 연 자리로 돌아간다. 창에서 곧바로 다른 창을 열었어도 처음 연 자리다.

- 지운 항목의 버튼처럼 **연 자리가 사라질 수 있으면** `fallbackFocusRef` 를 준다. 언제나 정한 자리로 보내려면 `returnFocusRef` 다.
  닫힌 뒤에 목록을 다시 읽어 항목이 사라지는 화면도 `returnFocusRef` 를 쓴다.
- 닫으면서 알림 같은 곳으로 옮기려면 effect 에서 `focus()` 를 부른다. 그 포커스는 건드리지 않는다. 닫는 처리 안에서 바로 부르면 뒤 화면이
  아직 가려져 있어 듣지 않는다.
- **나갈 때 저장하는 칸이 있는 화면을 앱이 직접 바꾸면**(단축키, 타이머) 그 전에 `document.activeElement` 를 `blur()` 한다. React 는
  사라지는 칸의 `blur` 를 알리지 않아 친 글이 없어진다. `Tabs` 나 `Tree` 를 사람이 눌러 바꾸는 것은 부품이 먼저 칸을 떠난다.
- **메뉴에서 고른 일이 창을 열거나 다른 칸에 포커스를 주면 `onAfterClose` 에서 한다.** `onAction` 은 메뉴가 닫히기 전에 불려서, 거기서
  준 포커스를 닫히는 메뉴가 되가져간다. `Popover`(`PopoverContent`), `Dialog`, `Drawer` 도 같은 prop 을 받는다.

  ```tsx
  const next = useRef<() => void>(undefined);
  <Menu
  	trigger={<Button label="더 보기" />}
  	onAfterClose={() => {
  		next.current?.();
  		next.current = undefined;
  	}}
  >
  	<MenuItem onAction={() => (next.current = () => composer.current?.focus())}>답장</MenuItem>
  </Menu>;
  ```

- **창을 치우면서 새로 그리는 화면에서는 `autoFocus` 가 듣지 않는다.** 그 순간까지 뒤 화면이 가려져 있다. effect 에서 준다.
  `useEffect(() => input.current?.focus(), [])`
- `ConfirmDialog` 안의 글 입력에서 Enter 를 누르면 확인이다. 찾기와 고르기 입력, 안에 직접 둔 `<form>` 의 입력은 아니다.
  **`tone="danger"` 에서는 확인하지 않는다.** 확인 버튼을 눌러야 한다. 바꾸려면 `confirmsOnEnter` 를 준다.
- 창은 서버에서 그려지지 않는다(`renderToString` 에 안 나온다). 브라우저 없이 시험하려면 창에 넣는 내용을 부품으로 따로 뺀다.

## 부품 기본값 바꾸기

`Button`, `IconButton`, `TextInput` 의 `size` 와 `shape` 기본값을 앱 전체에 준다. 순서는 `props` > `ControlGroup` 같은
지역 값 > `UIConfigProvider` > 부품의 기본값이다.

```tsx
<UIConfigProvider defaults={{ Button: { shape: "pill" }, TextInput: { size: "sm" } }}>
	<App />
</UIConfigProvider>
```

부품이 스스로 적는 글(닫기, 취소, 불러오는 중)은 `UIProvider` 의 `labels` 로 바꾼다. 영어나 해요체를 쓰는 앱이 한곳에서 정한다. 준 것만
바뀌고, 부품에 준 prop(`closeLabel`)이 늘 먼저다. 이름은 `UILabels` 타입에 있다.

```tsx
const LABELS: Partial<UILabels> = { close: "Close", cancel: "Cancel", closeTab: (name) => `Close ${name}` };

<UIProvider labels={LABELS}>
	<App />
</UIProvider>;
```

내장 아이콘은 `<UIProvider icons={{ close: <MyClose /> }}>` 로 바꾼다. 준 이름만 바뀐다. 앱에서도 `<SystemIcon name="arrowUp" />`
처럼 쓴다. 없는 그림은 `<Icon>` 에 자기 SVG 를 넣는다.

## 엄격한 CSP

CSS 에 `data:` 그림과 바깥 주소가 없어 `default-src 'self'` 에서 그려진다.

**서버에서 그린 HTML** 의 `style` 속성은 CSP 가 막는다. 숨은 입력은 CSS 가 대신 숨기고, 막대의 폭처럼 값에 따라 달라지는 것은
스크립트가 이어받을 때 다시 넣는다. 그 전까지 막대는 비어 있다. 막힌 `style` 마다 콘솔에 CSP 경고가 남지만 화면은 맞다.
`'unsafe-inline'` 이나 `'unsafe-hashes'` 는 필요 없다.

react-aria 가 `<style>` 을 둘 넣으려 하고,
막히면 콘솔 오류가 남는다. 막혀도 부품은 동작한다.

| 언제 넣나              | 무엇                                  | 막히면                                                   |
| ---------------------- | ------------------------------------- | -------------------------------------------------------- |
| 버튼을 처음 그릴 때    | 터치 동작                             | 달라지지 않는다. 같은 규칙이 `styles.css` 에 있다        |
| iPhone 에서 창을 열 때 | 스크롤이 뒤 화면으로 번지지 않게 한다 | 창의 본문은 `styles.css` 가 막는다. 그 밖은 번질 수 있다 |

**응답마다 HTML 을 만드는 서버**는 nonce 를 준다. react-aria 가 이 `<meta>` 를 읽는다.

```html
<!-- Content-Security-Policy: default-src 'self'; style-src 'self' 'nonce-…' -->
<meta property="csp-nonce" nonce="…" />
```

**정적 HTML 을 내는 서버**는 첫째를 `<meta>` 로 끄고, 둘째는 해시로 허락한다. react-aria 를 올리면 해시가 바뀔 수 있다. 그때는
브라우저 콘솔이 새 값을 알려 준다.

```html
<!-- Content-Security-Policy: default-src 'self'; style-src 'self' 'sha256-gYiS/BvZvRcK27JIXTuwhZ3hs2+VJ1X+2gUlE+farlg=' -->
<meta id="react-aria-pressable-style" />
```

## 날짜와 언어

`DatePicker` 와 `TimeInput` 은 `Form` 이나 `<form>` 안에 둔다. 덜 채운 날짜와 없는 날짜는 폼이 전송되지 않게 막는다. react-aria 는 칸을
일부만 지우면 `onChange` 를 부르지 않으므로, `onChange` 의 값만 저장하거나 `new FormData(form)` 을 직접 읽으면 지우기 전의 날짜가 나온다.
저장하기 전에 `form.reportValidity()` 를 부르면 같은 막음을 쓸 수 있다.

날짜 부품의 순서와 표기, 막힌 이유의 글은 브라우저의 언어를 따른다. 한국어로 고정하려면 앱을 react-aria 의 `I18nProvider` 로 감싼다.

```tsx
import { I18nProvider } from "react-aria-components";

<I18nProvider locale="ko-KR">
	<App />
</I18nProvider>;
```

묶음을 줄이려고 `@react-aria/optimize-locales-plugin` 을 쓰면 `ko-KR` 과 함께 `en-US` 를 남긴다. `ko-KR` 만 남기면 영어 브라우저에서 날짜
검증이 화면을 멈춘다.

## 창 버튼이 겹치는 macOS 앱

제목 표시줄을 겹쳐 쓰는 창(`titleBarStyle: Overlay`)에서는 창 버튼이 화면 위에 떠 있다. 그 높이를 한 번 적으면 `Dialog`, `Drawer`,
`CommandPalette`, 위에 뜨는 토스트가 그만큼 비운다. 전체 화면에서는 창 버튼이 없으니 클래스를 뗀다.

```css
:root.has-window-buttons {
	--ui-inset-top: 38px; /* 단위를 뺀 0 은 안 된다 */
}
```

기본값은 휴대폰의 노치(`env(safe-area-inset-top)`)다. 화면을 채운 창의 제목을 창 버튼 옆에 두는 앱은 그 창에만
`className="[--ui-inset-top:0px]"` 를 준다.

## 끌어 옮기기와 Tauri

`ReorderList` 와 `DocTabList` 는 포인터 이벤트로 끌려서, 파일 놓기를 받는 Tauri 창에서도 된다. `DocTabList` 에 `onDragOutside` 를 주면 탭을 다른
칸이나 창 밖으로 끌 수 있다. 놓을 자리와 놓았을 때 할 일은 앱이 정한다.

```tsx
<DocTabList
	ref={strip}
	landingIndex={landing} // 다른 띠에서 온 탭이 들어갈 자리에 선을 긋는다
	onDragOutside={({ type, item, clientX, clientY, screenX, screenY, isOutsideWindow }) => {
		const target = type === "return" ? null : paneAt(clientX, clientY); // 앱이 아는 칸
		showDropZone(type === "move" ? target : null);
		if (type !== "drop") return;
		if (isOutsideWindow) openInNewWindow(item, { x: screenX, y: screenY });
		else if (target) moveTo(target, item, docTabIndexAt(target.strip, clientX));
	}}
/>
```

`Tree` 의 끌기는 HTML5 끌기다. **Tauri 앱의 창이 파일 놓기를 받으면(`dragDropEnabled`, 기본값) 마우스로 안
끌린다.** Tauri 가 끌기를 가져간다. 키보드로 옮기는 것은 된다. 파일을 받을 일이 없는 창이면 `dragDropEnabled: false` 로 푼다. 받아야 하면
지금은 앱에서 포인터로 끌게 해야 한다.

## 글꼴

기본은 시스템 글꼴이다. 웹폰트를 쓰려면 앱이 `@font-face` 를 두고 변수 둘을 덮는다.

```css
:root {
	--ui-font: "Pretendard Variable", system-ui, sans-serif;
	--ui-font-mono: "JetBrains Mono", ui-monospace, monospace;
}
```

## 버전

`pnpm add` 가 기본으로 넣는 caret 범위(지금이면 `^0.12.0`)는 1.0 미만이라 **patch(`0.12.x`)만**
자동으로 받는다 — `0.X.0`(minor bump, "코드가 깨지거나 화면이 바뀌는" 변경)은 caret 범위 밖이라
소비처가 명시적으로 올려야 들어온다. 무엇이 patch/minor/major 인지, 왜 화면이 바뀌는 변경을
patch 에 안 넣는지는 [`docs/guides/versioning.md`](https://github.com/jang2162/develma-ui/blob/main/docs/guides/versioning.md) 참고.

**릴리스마다 무엇이 바뀌었는지는 `CHANGELOG.md`**(tarball 에 실려 있으므로
`node_modules/@develma/ui/CHANGELOG.md` 로 바로 읽을 수 있다), **버전 사이를 옮기는 절차는**
저장소의 `docs/manual/migration/<이전>-to-<지금>.md` 다.

### 올릴 때는 `develma-ui upgrade` 를 쓴다

`package.json` 을 직접 고치지 않는다. 이 명령이 **올리기 전에** 그 사이 릴리스의 변경
목록과 이동 절차를 보여준다.

```bash
pnpm exec develma-ui upgrade                    # 최신으로. 보여주고 멈춘다
pnpm exec develma-ui upgrade --to 0.12.0 --yes  # 읽고 나서 실제로 올린다
pnpm exec develma-ui upgrade --yes --verify     # 올린 뒤 이 프로젝트의 build/typecheck 까지 돌린다
```

- **`0.7 → 0.9` 처럼 여러 칸 건너뛰는 것이 기본이다.** 중간 릴리스의 절을 **전부** 싣는다 —
  건너뛴 버전의 "화면이 바뀐다"를 놓치지 않기 위해서다.
- **왜 이 명령이 필요한가**: 이 패키지는 API 가 안 바뀌어도 **화면이 바뀌는** 릴리스가
  있다. 버전만 올리고 넘어가면 리뷰 없이 화면이 달라진다.
- **`--verify` 가 재는 것은 "빌드가 깨졌는가"뿐이다.** 화면이 바뀌는 변경은 빌드를 안
  깨뜨리므로 **이 플래그로는 못 잡는다** — 그쪽은 눈으로 봐야 하고, 명령이 마지막에 그
  릴리스 문서가 요구한 확인 항목을 다시 찍어 준다. 돌릴 스크립트가 없으면 조용히 통과하지
  않고 "검증되지 않았다"고 말한다.
- 상세 절차 본문(`docs/manual/migration/*.md`)은 tarball에 실리지 않는다. 저장소에서 받아 그대로 보여주고, 못 받으면 주소를 준다.
- **404 나 401 이 나면 `.npmrc` 에 `@develma:registry=…` 줄이 있는지 본다.** 이 패키지는 공개 npm 에 있어 그 줄이
  필요 없고, 있으면 다른 곳을 찾는다.

### 에이전트에게 이 명령들을 알리기

`develma-ui init` 이 마커로 감싼 블록 하나를 심어, 다음 세션이 **버전을 올릴 때**와 **`@develma/ui`
자체를 고쳐야 할 때** 무엇을 쓰는지 알게 한다. 심는 것은 **절차가 아니라 포인터**다 — 절차는
버전마다 다르므로 CLI 가 그때 말하고, 포인터는 버전과 무관해서 낡지 않는다.

| 이 저장소에서                      | 블록이 가리키는 것                                                                                           |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `@develma/ui` 버전을 올린다        | `develma-ui upgrade` — `package.json` 을 직접 고치지 않는다                                                  |
| 컴포넌트·토큰·동작이 요구와 다르다 | `develma-ui-issue` — **우회하거나 래퍼에 덧대기 전에** 이슈로 올린다(아래 "문제가 있거나 바꿔 달라고 할 때") |

**둘이 한 블록에 들어간다.** 마커를 나누면 이미 심은 저장소가 "한쪽은 있고 한쪽은 없는"
상태로 갈리는데 얻는 것이 없다 — 둘 다 `develma-ui init` 이 관리하고 `--no-pointer` 하나로
거부한다.

- **조용히 쓰지 않는다** — `--yes` 를 줄 때만 쓰고, 무엇을 어디에 쓸지 먼저 보여준다.
- **멱등하다** — 마커 블록만 교체하므로 두 번 돌려도 중복되지 않고 그 밖은 안 건드린다.
  **이미 심어 둔 저장소는 다시 돌리면 마커 안이 새 것으로 교체된다** — 덧붙지 않는다.
- **호출형은 이 프로젝트의 형태로 적힌다** — 워크스페이스면 `pnpm --filter <래퍼> exec …`.
  아직 안 깔린 저장소를 위해 설치 없이 도는 `dlx` 형태가 함께 들어간다.
- 원하지 않으면 `--no-pointer` 를 준다. 그러면 같은 문장을 찍어 주기만 하므로 직접 넣으면 된다.

**어디에 심는지는 이 저장소의 구성에 따라 갈린다.**

| 이 저장소가                          | 심는 곳                                              |
| ------------------------------------ | ---------------------------------------------------- |
| **ruler** 를 쓴다(`.ruler/` 가 있다) | `.ruler/90-develma-ui.md` — **생성물이 아니라 소스** |
| 그 밖                                | `CLAUDE.md`·`AGENTS.md`·`GEMINI.md` 중 **있는 파일** |

**생성물에는 쓰지 않는다.** 쓰기 전에 세 가지를 보고 **하나라도 걸리면 건너뛴다** —
그 파일이 `git check-ignore` 에 걸리는지(= 써도 커밋되지 않는지) · **git 이 그 물음에 답을
못 했는지**(저장소가 손상됐거나 소유권 문제로 거부당하는 경우. **모르면 안 쓴다**) ·
생성물 헤더(`<!-- Source: … -->`)를 갖고 있는지. 건너뛸 때는 **왜 건너뛰었는지 말한 뒤
블록을 찍어 준다** — 조용히 사라지는 것보다 안 쓰는 쪽이 낫기 때문이다. 애초에 git 저장소가
아니면 무시라는 개념이 없으므로 그냥 쓴다. ruler 저장소에 심었으면 **`ruler apply`
(`guideline.json` 이 있으면 `guideline apply`)를 돌려야** 생성물에 반영되고, 명령이 마지막에 그것을 안내한다.

## 워크스페이스 소비처 — `bin` 을 부르는 형태가 다르다

**pnpm 은 `bin` 을 그 패키지를 직접 의존하는 프로젝트의 `node_modules/.bin/` 에만 건다.**
모노레포에서 래퍼 패키지 하나만 `@develma/ui` 를 물면 bin 이 거기에만 걸리고, **워크스페이스
루트에서는 안 잡힌다.** 루트의 `pnpm exec` 는 재귀로 돌기 때문에 `@develma/ui` 를 안 문 첫
프로젝트에서 죽는다.

```bash
pnpm exec develma-ui-issue                  # ✗ ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL
pnpm --filter <래퍼 패키지명> exec develma-ui-issue   # ✓
pnpm -C <래퍼 경로> exec develma-ui-issue              # ✓ (같은 결과)
```

`develma-ui init` 이 이 프로젝트의 형태를 재서 **정확한 호출형을 찍어 준다** — 위 이름을 직접
찾을 필요는 없다. 심는 포인터에도 그 형태가 들어간다.

## 카탈로그 띄우기 — `develma-ui-storybook`

**테마 오버라이드가 실제로 먹었는지 확인하는 통로다.** 명령 하나로, 이 프로젝트의 테마가
적용된 `@develma/ui` 카탈로그가 뜬다. 소비처 저장소에 설정 파일을 만들지 않는다 — 설정은
`node_modules/.cache/develma-ui-storybook/` 에 생성된다.

```jsonc
// package.json — 진입점을 한 번만 적어 두면 인자 없이 돌릴 수 있다
{
	"develmaUi": { "theme": "./src/index.css" },
	"scripts": { "ui-storybook": "develma-ui-storybook" },
}
```

```bash
pnpm ui-storybook              # 또는: pnpm exec develma-ui-storybook ./src/index.css
pnpm ui-storybook --build      # 정적 카탈로그를 빌드한다(기본 출력 develma-ui-storybook-static)
```

지정하는 파일은 **앱이 실제로 쓰는 CSS 진입점**이다 — `@import "@develma/ui/styles.css"` 와 앱의 색
파일을 부르는 그 파일. 런처는 거기에 카탈로그 스토리용 Tailwind 만 추가한다. 소비처가 실제로 쓰는
CSS 를 그대로 통과시켜야 "테마가 먹었는지"를 정직하게 잴 수 있기 때문이다.

**진입점을 지정하지 않으면 뜨지 않는다.** `@develma/ui` 기본 테마로 대신 띄우면 런처는 언제나
초록으로 뜨고, 오버라이드가 먹었는지는 아무것도 확인되지 않는다.

### 툴체인은 직접 설치한다

Storybook 툴체인은 **optional peerDependency** 다. 카탈로그를 안 쓰는 프로젝트가 약 80MB
(패키지 146개)를 무는 것을 피하기 위해서다. 없으면 런처가 무엇을 설치할지 이름을 대고 죽는다.

```bash
pnpm add -D storybook @storybook/react-vite @storybook/addon-docs \
  @storybook/addon-links @storybook/addon-themes @tailwindcss/vite
```

설치가 `ERR_PNPM_IGNORED_BUILDS: esbuild` 로 끝나면 `pnpm-workspace.yaml` 에 아래를 적고 다시 설치한다. Storybook 이
esbuild 를 들여오는데, 그 설치 스크립트를 돌릴지 pnpm 이 묻는 것이다. 안 돌려도 된다.

```yaml
allowBuilds:
  esbuild: false
```

**지원 대상은 Vite 소비처다.** Storybook 이 이 프로젝트의 `vite.config` 를 읽으므로, 그 파일이
로드되지 않으면 런처도 뜨지 않는다(런처가 우회할 수 없는 지점이라 실패 시 힌트만 준다).
Next.js·webpack 소비처는 검증하지 않았다.

### 알아 둘 것

- **사이드바에 `Tests/` 그룹은 없다.** 그것은 패키지 저장소의 회귀 가드라 카탈로그에서 제외한다.
- **소비처 자신의 스토리는 합쳐지지 않는다.** 런처가 생성하는 설정은 `@develma/ui` 의 스토리만
  수집한다. 자기 컴포넌트 카탈로그가 필요하면 그
  프로젝트가 자기 Storybook 을 따로 세우고 `@develma/ui` 를 import 하면 된다.
- **다크 토글은 `data-ui-theme` 을 바꾼다.** 앱의 색 파일이 두 모드를 다 가지면 다크 색이 나온다. 한 모드로
  만든 파일(`--mode light`)이면 토글해도 그대로다.
- 포트는 `-p`/`--port` 또는 환경변수 `DEVELMA_UI_STORYBOOK_PORT` 로 바꾼다(기본 6006).

## 문제가 있거나 바꿔 달라고 할 때 — `develma-ui-issue`

`@develma/ui` 의 결함은 **대개 에러가 안 난다.** 폰트가 빠져도 `vite build` 는 EXIT 0 이고,
레이어 순서가 어긋나면 색만 다르고, 포커스 링은 클래스가 전부 붙는데 링만 안 보인다. 그래서
"무엇을 겪었는가"만큼 **어떤 버전을 어디 기준으로 쓰고 있는가**가 중요하다 — 그리고 그 쪽이
손으로 적으면 틀리는 자리다.

```bash
pnpm exec develma-ui-issue                       # 사실을 수집해 이슈 본문을 만든다
#   → 무슨 일이 있었나 · 기대/실제 · 재현 절차를 채운다
pnpm exec develma-ui-issue --submit --title "…"  # 채운 그 본문을 이슈로 올린다
```

수집되는 것: `@develma/ui` 버전과 직접 의존인지, 워크스페이스인지 단일 패키지인지, 번들러, Node 와 pnpm 의 버전. **이슈는
공개된다.** 앱 이름과 컴퓨터의 경로는 넣지 않는다. 직접 적는 칸에도 비공개 내용을 적지 않는다.

- **두 걸음이다.** `--submit` 은 갓 만든 빈 템플릿이 아니라 **채워진 그 파일**을 올리고,
  판단 칸이 비어 있으면 거부한다.
- **올리려면 `gh` 가 필요하다**(`gh auth login`). 없어도 **본문은 만들어지므로** [새 이슈 화면](https://github.com/jang2162/develma-ui/issues/new?template=change-request.md)에
  붙여넣으면 된다.
- **소비처의 다음 세션이 이 명령을 알 통로는 하나다** — `develma-ui init` 이 심는 포인터 블록이
  이 명령과 "언제 부르는가"를 함께 가리킨다(위 "에이전트에게 이 명령들을 알리기").

## 기여

부품을 고치거나 추가하는 방법은 [CONTRIBUTING.md](https://github.com/jang2162/develma-ui/blob/main/CONTRIBUTING.md), 취약점 신고는
[SECURITY.md](https://github.com/jang2162/develma-ui/blob/main/SECURITY.md) 에 있다.

## 라이선스

이 패키지의 코드, 스타일, 문서는 [MIT](https://github.com/jang2162/develma-ui/blob/main/LICENSE)다. 부품 안의 아이콘은 [lucide](https://lucide.dev)(ISC)에서 왔고 고지는
[NOTICE.md](https://github.com/jang2162/develma-ui/blob/main/NOTICE.md)에 있다.

글꼴 파일은 싣지 않는다. 앱이 쓰는 글꼴은 그 글꼴의 라이선스를 따른다.
