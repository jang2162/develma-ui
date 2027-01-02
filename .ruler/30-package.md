# UI 패키지

## 새로 클론했을 때

`mise trust && mise install && pnpm install` 을 차례로 돌린다. 끝나면 `.git/hooks/pre-commit`·`pre-push` 와 루트의 `AGENTS.md` 가 있어야 한다.
없으면 `prepare` 가 왜 안 돌았는지부터 본다. 훅은 push 전에 `pnpm smoke` 와 포맷을 보고, `AGENTS.md` 는 지침이 에이전트에게 닿는 유일한
길이다.

## 소스 계층 규칙

의존은 항상 아래로만 흐른다: **공용 계약 → primitives → components(form 등)**. 상위 계층으로 import 하지 않는다.

- **공용 계약/인프라**(`src/` 루트 평면 파일): `FieldContext.ts`, `contexts.ts`, `tw.ts`, `utils.ts`, `constant.ts`.
  - `FieldContext.ts` = 필드 **계약**(React context + `useFieldControl`/`useFieldGroupControl` 훅). Field 컴포넌트가 아니라, 입력요소가 Field 안에 놓였을 때 aria/native 속성을 자동 배선하는 글루다. primitives 가 소비하므로 최하위에 둔다.
- **primitives** (`src/primitives/**`): TextInput·Checkbox·RadioGroup·Switch 등. `FieldContext` 계약을 **소비**만 한다. `form/` 등 상위로 import 금지.
- **components/form** (`src/form/**`): `Field` = 계약을 **제공**(provider)하고 label/error/설명 chrome 을 조합하는 상위 컴포넌트.

주의: primitive 가 `form/` 을 import 하면 계층 역전이다. 공용 계약이 필요하면 그 계약을 루트 공용 파일로 두고 양쪽이 아래로 의존하게 한다(예: `FieldContext.ts` 를 `form/` 에서 루트로 승격한 이력).

### 명명 규칙 — 입력 primitive 는 `Field` 접미사 금지

`components/form/Field` 와 이름이 겹치므로 **입력 primitive 이름에 `Field` 를 쓰지 않는다.** 기존 `TextInput` 을 기준으로 `~Input` 접미사(예: `PasswordInput`·`SearchInput`·`NumberInput`)를 쓰고, 단일 명사가 자연스러운 것은 그대로 둔다(`Textarea`·`Select`). react-aria 의 `NumberField`/`SearchField` 등은 **내부 import 별칭**(`NumberField as AriaNumberField`)으로만 등장하고, 밖으로 내보내는 컴포넌트/타입 이름에는 쓰지 않는다.

## 스타일 관례

### 포커스 링을 끌 때는 `outline-none` 이 아니라 `outline-0`

Tailwind v4 에서 두 유틸리티는 **같지 않다.**

```css
@property --tw-outline-style {
	initial-value: solid;
}
.outline-none {
	--tw-outline-style: none;
	outline-style: none;
} /* 프로퍼티를 고정한다 */
.outline-0 {
	outline-style: var(--tw-outline-style);
	outline-width: 0;
}
.outline-2 {
	outline-style: var(--tw-outline-style);
	outline-width: 2px;
}
```

`outline-none` 은 `--tw-outline-style` 을 `none` 으로 **고정**하므로, 같은 요소에 나중에 오는 `data-[focus-visible]:outline-2` 가 굵기·색을 줘도 `outline-style` 은 계속 `none` 으로 resolve 된다 — **클래스는 전부 붙는데 화면엔 링이 안 보인다.** 변형(variant)이 특이도가 더 높아도 소용없다. 값이 아니라 커스텀 프로퍼티가 이미 덮여 있기 때문이다.

- 기본 상태에서 링을 숨기고 포커스 시 보이려면 → **`outline-0`** (`button.styles.ts` 패턴)
- 이미 `outline-none` 이 박힌 곳을 고칠 수 없다면 → 포커스 변형에 **`outline-solid` 를 함께** 준다(`toast.styles.ts` 패턴)
- 링이 애초에 필요 없는 컨테이너(`Popover`·`ModalShell`·`ListBox`·`AriaMenu` 등)는 `outline-none` 그대로 둬도 된다

**`toHaveClass` 로는 이 결함을 잡을 수 없다.** 회귀 가드는 반드시 `getComputedStyle(el).outlineStyle` 을 단언할 것 — `Select.stories.tsx` 의 `FocusVisibleRing`, `ToastRegion.stories.tsx` 의 `FocusVisibleRing` 참고.

### 색과 크기는 `--ui-*` 변수로만 쓴다

규칙 전문은 `docs/guides/design-system.md` 다.

- 유틸리티는 `ui:`, 변수는 `--ui-*`, 부품 안에서만 쓰는 변수는 `--_ui-*` 다. 입구는 `src/styles/ui.css` 이고
  `pnpm build` 가 `dist/styles.css` 로 미리 컴파일한다. 앱에 Tailwind 가 없어도 돈다.
- 색은 `src/theme/createTheme.ts` 가 강조색 하나에서 만든다. 글자 4.5:1, 테두리 3:1 을 거기서 푼다.
  부품에서 색을 섞거나 유틸리티에 `/N` 을 붙이지 않는다. 필요한 색이 없으면 그 파일에 토큰을 더한다.
- `src/styles/tokens.css` 는 생성물이다. `src/theme/` 를 고치면 `pnpm gen:tokens` 를 돌린다.
- 높이와 여백은 크기 3단계 표(`src/theme/density.ts`)에서 온다. 부품의 `size` 는 `sm`, `md` 뿐이다.
- **상태는 `ui.css` 의 변형으로 쓴다**: `hovered` `pressed` `isselected` `isopen` `isreadonly` `isinvalid`
  `focusvisible` `isdisabled`, 상자용 `box*`. react-aria 요소와 네이티브 요소를 함께 받는다. `data-[…]:` 나 `hover:` 를 바로 쓰지 않는다.
- 올림과 누름은 `overlay-hover`, `overlay-press` 로 위에 겹친다. 바탕을 갈지 않는다.
- 고른 항목의 모양은 `selected.styles.ts` 하나다. 진한 `accent` 는 주요 단추와 켜짐·채워짐에만 쓴다.
- 비활성은 `opacity` 가 아니라 `disabled-bg`, `disabled-fg` 다. 누를 때 `scale` 을 쓰지 않는다. 그림자는 떠 있는 창에만 있다.
- **`calc()` 의 `-` 와 `+` 양쪽에 `_` 를 넣는다**: `calc(var(--a)_-_var(--b))`. 빼면 Tailwind 가 못 푼 선언을
  경고만 찍고 버린다. 스위치 손잡이가 안 움직인 적이 있다. `pnpm build` 가 이 경고를 실패로 친다.
- **꾸밀 요소의 앞에 자리를 두지 않는다**: `[&>*:not(:last-child)>*]`, `divide-y`, `space-y`, `group-last:` 를 쓰지 않는다. 부품의 CSS 는 한 파일이라,
  이런 규칙 하나가 있으면 툴팁이 뜰 때마다 앱 전체의 스타일이 다시 계산된다. 줄 사이의 선은 `ui:rows` 를 쓰고, 마지막이 아닌 자식은
  `:not(:last-child)` 가 아니라 `:nth-last-child(n+2)` 로, 첫째가 아닌 자식은 `:nth-child(n+2)` 로 짚는다. 새로 연 화면만 재지 말고 창을 열고 닫은 뒤에도 잰다. `pnpm build` 와
  `Tests/SelectorCost` 가 막고, 까닭과 잰 값은 `scripts/css-cost.mjs` 에 있다.
- **메뉴나 창을 새로 만들면 안에 `<HideOutside />` 를 둔다**(`src/hide-outside.tsx`). 없으면 react-aria 가 앱의 뿌리에 `inert` 를 걸어 뜰 때마다
  문서 전체를 다시 계산한다. `Tests/HideOutside` 의 `EveryOverlay` 에도 더한다.
- **떠 있는 상자는 `overlay.styles.ts` 의 `OVERLAY_LIST_PANEL` 과 `OVERLAY_LIST`(목록), `OVERLAY_CONTENT_PANEL`(앱의 글) 을 쓴다.** react-aria 는
  상자에 최대 높이만 준다. 스크롤을 빼면 낮은 화면에서 아래 항목에 닿지 못한다. `Tests/LowScreen` 에도 더한다.
- **`sr-only` 나 react-aria 가 숨기는 입력을 두면 가장 가까운 우리 요소에 `ui:relative` 를 준다.** 없으면 문서의 높이가 늘어난다.
  `Tests/HiddenStaysInside` 에도 더한다.
- **글을 넣는 요소는 `INPUT_SHELL_SIZE` 나 `TOUCH_INPUT_TEXT` 를 쓴다.** iOS 는 16px 보다 작은 입력을 누르면 화면을 확대한다.
- **끌어서 옮기는 부품은 `src/pointer-reorder.ts` 를 쓴다.** HTML5 의 끌기는 파일 놓기를 받는 Tauri 창에서 안 된다.
- 클래스는 `*.tsx` 안에 흩지 말고 `*.styles.ts` 에 둔다.
- 옛 이름(`surface-0`, `primary` 등)이 다시 들어오면 `Tests/NoLegacyStyle` 이 막는다.
- 확인 창은 `ConfirmDialog` 와 `useConfirm`, 되돌리기는 `toast.undo` 다. 채운 빨강(`DANGER_CONFIRM`)은 확인 창의 마지막 단추에만 쓴다.

시험은 클래스가 아니라 계산된 값으로 잰다. `test-utils/` 의 `uiColor`, `densityRows`, `selectedLook` 을 쓴다.
글줄의 높이에 기대는 것은 글꼴 여럿으로 잰다(`Tests/FirstLine` 의 `FONTS`). 글자가 위아래로 차지하는 몫이 글꼴마다 달라, 한 글꼴로 맞춘 값이 리눅스와
윈도우에서 어긋난다. 허용 폭을 넓혀 지나가지 않는다.
부품의 타이머가 정한 시간에 도는지는 `waitFor` 의 `timeout` 이 아니라 `test-utils/eventually.ts` 로 잰다. 느린 CI 가 멈춘 시간을 세지 않는다.
네이티브 요소의 `:hover` 는 합성 이벤트로 안 선다. 그 변형은 `Tests/StateVariants` 가 신뢰 이벤트로 잰다.

**창을 열거나 칸을 펼친 뒤 크기와 자리를 재기 전에 `test-utils/motion.ts` 의 `settleMotion()` 을 부른다.** 움직이는 도중의 값을 재면
빠른 기계에서는 통과하고 느린 CI 에서만 가끔 실패한다. 시간을 정해 기다리지 않는다. 도중을 일부러 재려면 `duringMotion` 으로 붙들어 둔다.

### 엔진 셋 — Chromium 만 보면 놓친다

`pnpm test` 는 Chromium 이다. **입력, 표, 링크, 끌기를 고쳤으면 `pnpm test:webkit` 과 `pnpm test:firefox` 도 돌린다**(각각 약 25초, 40초).
macOS 의 Tauri 앱 화면은 WebKit 이다. 브라우저는 한 번 받아 둔다: `pnpm exec playwright install webkit firefox`.
CI 는 셋 다 돌린다. 로컬 훅은 시험을 돌리지 않는다.

**Firefox 는 한 브라우저에 한 페이지만 연다.** 여러 페이지가 함께 돌면 서로의 마우스를 빼앗는다. `pnpm test:firefox` 가 브라우저를
나눠 띄우고, `UI_TEST_ENGINE=firefox vitest run` 을 직접 부르면 하나씩 돈다. 마우스를 놓쳤다고 다시 올리는 코드를 시험에 넣지 않는다.

실제로 Chromium 에서 안 보이던 것: WebKit 은 `min-height` 로 키운 날짜 입력의 글자를 위에 붙였고, Firefox 는 iframe 안에서
안 적은 `link.target` 을 `"_parent"` 로 돌려줘 라우터가 안 탔다. **`link.target` 대신 `getAttribute("target")` 을 쓴다.**

계산된 값은 엔진마다 표기가 다르다(`9999px` 모서리, 소수 자리). `test-utils/engine.ts` 의 `plainValue` 로 맞춰 견준다.
네이티브 입력의 글자 자리는 `test-utils/inkOf.ts` 로 찍어서 잰다. 엔진을 보고 건너뛰거나 달리 하는 시험은 이것이 전부다.

| 시험                                                       | 엔진                 | 까닭                                |
| ---------------------------------------------------------- | -------------------- | ----------------------------------- |
| `DensityTokens/TouchDevice`, `ScopePortal/UseDensity` 뒤쪽 | Chromium 만          | 터치 흉내가 CDP 다                  |
| `TouchInputText` 의 터치 쪽 둘                             | Chromium 만          | 터치 흉내가 CDP 다                  |
| `TouchReach`                                               | Chromium 만          | 터치 흉내가 CDP 다                  |
| `SidebarItem/MenuOnTouch`, `CommandPalette/TouchClose`     | Chromium 만          | 터치 흉내가 CDP 다                  |
| `SidebarItem/MenuShowsWhenNeeded` 끝                       | WebKit 빼고          | Safari 의 Tab 은 단추를 건너뛴다    |
| `CopyWithoutHttps`                                         | WebKit 은 흉내       | 돌리는 사람의 클립보드를 덮는다     |
| `FirstLine` 의 글꼴                                        | WebKit 은 적게       | `ascent-override` 를 모른다         |
| `ForcedColors` 둘                                          | WebKit 빼고          | WebKit 에는 고대비 모드가 없다      |
| `ColorMathParity/CompositingMatchesCanvas`                 | Chromium 만 정확히   | 겹친 색의 반올림이 2 까지 갈린다    |
| `Anchor/FocusVisibleRing`                                  | WebKit 은 Option+Tab | Safari 의 Tab 은 링크를 건너뛴다    |
| `LeaveField/ByTouch`, `LeaveField/WhileComposing`          | Chromium 만          | 터치와 조합의 흉내가 CDP 다         |
| `ConfirmDialog/FrozenDoublePressOnlyAsks`                  | Firefox 빼고         | 멈춘 동안의 누름을 풀린 뒤에 만든다 |
| `PointerReorder/TabOutOfTheWindow` 뒤쪽                    | Firefox 빼고         | Playwright 가 창 밖으로 못 옮긴다   |
| `ConfirmDialog/ComposingEnterIsNotConfirm`                 | Chromium 만          | 진짜 글자 조합 흉내가 CDP 다        |

## Storybook 구성

- 설정: `.storybook/` (main.ts, preview.tsx, manager.ts, themes.ts). **저장소 전용이다** — `files` 에 없어 배포되지 않는다. 소비처용 설정은 런처가 생성한다(아래 "앱 카탈로그 런처").
- 스토리/문서 소스: `src/stories/**` (`*.stories.tsx`, `*.mdx`)
- 사이드바 최상위 그룹 배열: `src/stories/story-groups.ts` — **`.storybook/` 이 아니다.** 소비처 런처가 이 배열을 읽어 생성 main 의 `storySorts`·생성 preview 의 `storySort.order` 리터럴을 찍으므로 tarball 에 실려야 한다. `src/stories/` 에 두면 `files: ["src"]` 로 실리면서도 빌드 엔트리(`vite.config.ts` 가 `src/stories/**` 제외) 밖이라 `dist` 에 안 들어가고, 배포 CSS 는 `src/styles/ui.css` 를 미리 컴파일한 것이고 그 `@source not "../stories"` 가 스토리를 뺀다.

  **가드에 주는 함의**: 스토리가 쓰는 클래스는 저장소의 스토리북과 vitest 에서 CSS 가 생긴다. `src/` 에서 클래스 문자열을 손으로 베낀 프로브는 `src/` 가 그 클래스를 버려도 계속 값을 얻어 **가드가 초록인 채로 갈린다**. 프로브는 `cva`/컴포넌트에서 클래스를 받을 것.

- 스토리 전용 테스트 헬퍼: `src/stories/test-utils/` — `.stories.` 접미사를 쓰지 않는다(Storybook glob 이 `*.stories.tsx` 만 수집하므로, 접미사를 붙이면 헬퍼가 사이드바에 스토리로 노출된다). `src/stories/Tests/`(회귀 가드 **스토리**, `play` 로 토큰/컴포넌트 값을 검증)와는 용도가 다르다 — `test-utils` 는 다른 스토리의 `play` 함수가 import 해 쓰는 순수 함수 모음이다.

### 컨트롤(argTypes) 관례 (중요)

`tags: ["autodocs"]` 를 쓰면 Storybook 이 컴포넌트 prop 타입에서 **모든 prop 에 대해 컨트롤을 자동 생성**한다. 그대로 두면 핸들러(`onChange`·`onClear`·`onSelectionChange`)·`ReactNode`(`children`·`prefix`·`suffix`)·`className`·`id`·객체(`formatOptions`) 같은 **조작 불가능하거나 무의미한 컨트롤이 잔뜩** 뜬다. 스토리를 추가할 때는 아래를 지켜 "적합한 컨트롤만" 노출한다.

1. **노출할 prop 만 화이트리스트** — `parameters.controls.include: [...]` 에 스타일·상태·범위 prop 만 나열한다. (반대로 소수만 숨길 땐 `exclude` 사용.)
2. **각 컨트롤에 타입·옵션 지정** — 유니온 타입은 런타임에 옵션을 추론하지 못하므로 `options` 를 **명시**해야 드롭다운이 값으로 채워진다. 공통 옵션:
   - `color`: `["default", ...Object.values(SEMANTIC_COLOR_MAP)]`
   - `size`: `["sm","md"]` · `shape`: `["rounded","pill","sharp-corner"]`
   - `inputFieldStyle`: `["default","plain"]`
   - boolean 상태(`disabled`/`readonly` 또는 `isDisabled`/`isReadOnly`/`isRequired`/`isInvalid`): `{ control: "boolean" }`
   - 숫자(`minValue`/`maxValue`/`step`/`rows`): `{ control: "number" }` · 문자열(`placeholder` 등): `{ control: "text" }`
3. **쇼케이스 스토리는 컨트롤 비활성** — args 로 구동되지 않고 고정 `render` 를 쓰는 스토리(States/Showcase/Preselected 등)에는 `parameters: { controls: { disable: true } }` 를 붙여 무의미한 컨트롤 패널을 숨긴다.
4. **자체 구현 vs RAC 로 prop 이름이 갈린다** — 순수 HTML 계열은 `disabled`/`readonly`, RAC 계열은 `isDisabled`/`isReadOnly` 를 노출하므로 `include`/`argTypes` 키도 그에 맞춘다.
5. **예외 — 입력의 `prefix`/`suffix` 는 노출한다**. 위 1번은 `ReactNode` 컨트롤을 빼라고 하지만, 입력 계열 5종(`TextInput`·`Textarea`·`PasswordInput`·`SearchInput`·`NumberInput`)은 `{ control: "text" }` 로 **넣는다**. `kg`·`%`·`₩` 를 직접 타이핑해 즉시 확인하는 것이 단위 기능을 배우는 통로이기 때문이다. 다른 `ReactNode` prop 에는 적용하지 않는다.

예시는 `src/stories/Primitives/Forms/{NumberInput,PasswordInput,PinInput,SearchInput,Textarea,Select}.stories.tsx` 참고.

### 입력에 단위 붙이기 (`prefix`/`suffix`)

`kg`·`%`·`₩` 같은 단위는 `InputBox` 의 affix 슬롯에 **텍스트로** 넣는다. 전용 prop 은 없다.

```tsx
<TextInput suffix="kg" />
<NumberInput prefix="₩" />
```

- 색은 `InputBox` 가 보조 글자색으로 준다.
- **스크린리더에 단위를 알리려면 라벨에 넣는다** — `<Field label="무게 (kg)">`. affix 는 시각 보조일 뿐 값의 일부가 아니다.
- **입력에 `aria-describedby` 를 직접 주지 마라.** `useFieldControl`/`useFieldGroupControl` 은 **props 가 context 를 이긴다(병합이 아니라 교체)** — `Field` 가 배선한 설명·에러 메시지가 **조용히 사라진다**. 경고도 타입 에러도 없다(`FieldContext.ts` 병합 루프).
- `NumberInput` 은 `suffix` 슬롯을 스텝퍼와 공유한다. 호출자 affix 가 앞, 스텝퍼가 뒤다. 잠금: `Primitives/Forms/NumberInput` 의 `UnitAffix`.
- `PinInput`·`ColorPicker` 는 affix 를 열지 않았다 — 단위 개념이 없다. 필요해지면 그때 연다.

### 사이드바 명명 규칙 (중요)

사이드바 트리는 각 스토리/문서의 **title** 로 만들어지고, **title 의 출처는 파일 경로 하나뿐이다.**

1. **`.stories.tsx` 에 `title:` 을 쓰지 않는다.** mdx 도 `<Meta>` 를 쓰지 않는다. 경로만 보면 사이드바 위치가 확정되고, 반대로 사이드바에서 파일을 바로 찾을 수 있다.
2. **최상위 그룹은 `STORY_GROUPS` 에 나열된 것뿐이다**(현재 6개) — `src/stories/story-groups.ts` 가 유일한 출처다. 가드(`Tests/StoryTitleShape`)는 이 배열을 **값으로** import 해 멤버십을 검사한다. 저장소 사이드바 순서는 `.storybook/main.ts` 의 `storySorts` 가 이 배열을 **값으로** import 해 정한다(Storybook 11 부터 preview 의 `storySort` 는 읽히지 않는다. main 은 정적 파싱이 아니라 평가되므로 사본이 필요 없다).

   ```
   Foundations → Primitives → Components → Templates → Examples → Tests
   ```

3. **깊이는 그룹마다 고정한다.**

   | 종류             | 파일 경로                                           | 사이드바 |
   | ---------------- | --------------------------------------------------- | -------- |
   | 컴포넌트 스토리  | `src/stories/<Group>/<Name>.stories.tsx`            | **2단**  |
   | 〃 (하위 그룹)   | `src/stories/<Group>/<SubGroup>/<Name>.stories.tsx` | **3단**  |
   | Foundations 문서 | `src/stories/Foundations/<Topic>/<DocName>.mdx`     | **3단**  |

   **한 그룹은 둘 중 하나만 쓴다** — 평면이면 그 그룹 전부가 2단, 하위 그룹을 쓰면 전부 3단이다. 섞이면 가드가 실패한다. **하위 그룹은 한 겹까지**이고, mdx 는 `Foundations/` 안에만 둔다.

   현재: `Primitives` 는 3단(`Actions`·`DataDisplay`·`Feedback`·`Forms`·`Layout`·`Navigation`·`Overlays`·`Typography`), `Components`·`Tests` 는 2단.

4. **모든 세그먼트는 PascalCase** (`^[A-Z][A-Za-z0-9]*$`). 공백·하이픈·언더스코어 금지. 약어는 소스 심볼 표기를 따른다(`FAB`·`Kbd`).
5. **leaf 이름 = 소스가 export 하는 심볼명.** `src/primitives/Button.tsx` → `Primitives/Button`.
   - **`Tests/` 는 예외다.** 회귀 가드는 대응하는 export 심볼이 없는 것이 보통이므로(대부분 `component:` 조차 없다) **무엇을 재는지**가 곧 이름이 된다 — `TwMergeContract`·`ColorSurfaceTokens`·`PaginationRange`.
6. **파일명을 상위 세그먼트와 같게 두거나 `index` 로 두지 않는다.** autotitle 이 그 세그먼트를 접어 사이드바 깊이가 형제와 갈린다 — `Foundations/Colors/Colors.mdx` 는 3단 경로인데 title 은 `Foundations/Colors` 2단이 되고, `Primitives/Primitives.stories.tsx` 는 title 이 최상위 leaf `Primitives` 하나가 된다. 대소문자만 다른 것(`COLORS.mdx`)도 같다. 가드가 막는다.

`src/stories/test-utils/` 는 스토리가 아니라 사이드바에 뜨지 않으므로 규칙 밖이다 — 소문자 그대로 둔다.

#### 왜 "그룹 안에서 깊이 고정" 인가

한때는 **하위 폴더를 아예 금지**했다. 근거는 이랬다 — Storybook 의 autotitle 은 **폴더명 == 파일명이면(대소문자 무시) 폴더 세그먼트를 버리고 파일명을 남긴다.** 그래서 "폴더 이름이 컴포넌트 이름과 같은가" 라는, 사이드바와 아무 상관 없는 조건이 깊이를 정했다 — `primitives/button/Button` 은 2단이 되고 `primitives/icon-button/IconButton` 은 3단으로 남는다. **정리 전** 실측(title 101개): **2단 39 · 3단 62**, 소문자·kebab 그룹 노드 **35개**, `Badge`(컴포넌트)와 `badge`(폴더)처럼 대소문자만 다른 노드가 같은 층에 **4쌍**.

문제의 정체는 **깊이가 3단이라서가 아니라, 같은 그룹 안에서 깊이가 갈렸다는 것**이다. 그 접힘은 지금 위 규칙 6과 가드(`foldViolations`)가 따로 막으므로, 폴더 자체를 금지할 이유가 없어졌다. 남은 위험 하나 — "그룹 안에서 2단과 3단이 섞이는 것" — 은 `groupDepthViolations` 가 전수로 막는다.

그래서 `Primitives` 가 62개로 불어났을 때 하위 그룹 한 겹을 허용했다. 넓은 금지를 **더 좁고 정확한 검사 둘**로 바꾼 것이다.

접힘은 깊이와 무관하게 남는다 — 2단이든 3단이든 파일명이 상위 세그먼트와 같거나 `index` 면 접힌다(위 규칙 6). 그래서 가드가 그 두 형태를 따로 잡는다.

#### 가드

`Tests/StoryTitleShape` 가 `src/stories/**` 의 스토리·문서 **전부**를 훑어 다음을 단언한다. 새 스토리를 잘못된 자리에 두면 스위트가 실패한다.

| 무엇을                          | 어떻게                                                       |
| ------------------------------- | ------------------------------------------------------------ |
| 경로 형태(2단·3단)·그룹 멤버십  | `import.meta.glob` **키**만 본다 (모듈 평가 없음)            |
| 그룹 안 깊이 일관성             | 〃 — 한 그룹에 2단과 3단이 섞이면 실패                       |
| 세그먼트 PascalCase             | 〃                                                           |
| autotitle 이 **접히지 않는지**  | 〃 — 파일명 == 상위 세그먼트(대소문자 무시) / 파일명 `index` |
| `.stories.tsx` 의 명시 `title:` | 소스를 `?raw` 로 읽어 **텍스트 스캔**                        |
| mdx 의 `<Meta>`                 | 〃                                                           |

뒤 두 줄은 텍스트 스캔이라 정규식이 닿는 범위까지만 전수다 — 동적 값(`title: CONST`)이나 별칭(`Meta as M`)은 못 잡는다.

잡지 **못하는** 것은 가드 자신의 JSDoc "이 가드가 못 잡는 것" 절이 장부로 관리한다. 가드를 고칠 때 그 장부를 함께 갱신할 것 — 사각지대를 적지 않은 가드는 있는 것보다 위험하다.

### 각 최상위 그룹

- **Foundations** — 디자인 시스템 기반 문서(mdx 전용). `Colors`, `Typography`, `Layout`(크기 3단계). **마크다운 표를 쓰지 말고 `test-utils/DocTable` 을 쓴다** — Storybook 의 MDX 는 표를 글자로 흘린다. 사용자에게 보여주는 문서다.
- **Primitives** — 저수준 컴포넌트 스토리. 하위 그룹을 쓴다(가장 큰 그룹).
- **Components** — primitives 를 조합한 상위 컴포넌트. 예: `Components/Field`. **primitive 를 Field 로 감싸는 조합 데모는 여기(Field 스토리)에 둔다** — primitive 스토리는 상위 컴포넌트를 import 하면 안 되므로, 그룹 데모는 `aria-label` 로 순수하게 하고 Field 조합은 Components 에서 한다.
- **Examples** — 부품이 아니라 규칙으로 두는 것의 예시(`Examples/PermissionRequest`). **Templates** 는 선언만 되어 있다.
- **Tests** — 순수 회귀 가드 스토리. 문서용 데모가 아니라 토큰/컴포넌트 값이 깨지지 않았는지 `play` 로 검증하는 것만 여기 둔다. 사이드바 최하단.
  - `Tests/TypeScale` — 글자 역할 다섯이 크기 3단계에서 내는 값 (예: `text-display` → 22·28·32px)
  - `Tests/StateVariants` — 상태 변형이 react-aria 와 네이티브에서 같은 모양을 내는지
  - `Tests/StoryTitleShape` — 위 사이드바 규칙 자체의 가드

일반 컴포넌트 스토리는 `component:` + `autodocs` 를 쓰고 자체 `play` 에 테스트를 둔다. 이 둘은 autodocs 페이지와 argTypes 추론에만 쓰이며 **title 과는 무관하다**(title 은 위 "사이드바 명명 규칙"대로 파일 경로가 혼자 정한다).
독립적인 순수 검증 스토리만 `Tests/` 로 분리한다.

### 스토리를 새로 만들 때

파일 하나만 만든다(`title:` 은 쓰지 않는다). **그 그룹이 이미 쓰는 깊이에 맞춘다** — `Primitives` 면 하위 그룹 안에, `Components`·`Tests` 면 그룹 바로 아래.

상대 깊이는 그 파일이 몇 단인지로 정해진다.

<!-- prettier-ignore -->
```ts
// 3단 — src/stories/Primitives/<SubGroup>/<Name>.stories.tsx
import { Button } from "../../../primitives/Button.tsx";
import { TextInput } from "../../../primitives/input/TextInput.tsx";
import { SEMANTIC_COLOR_MAP } from "../../../constant.ts";
import { hoverTrigger } from "../../test-utils/pointerModality.ts"; // 헬퍼는 한 단계 덜 깊다

// 2단 — src/stories/Components/<Name>.stories.tsx · src/stories/Tests/<Name>.stories.tsx
import { Sidebar } from "../../components/sidebar/Sidebar.tsx";
import { Field } from "../../form/Field.tsx";
import { hoverTrigger } from "../test-utils/pointerModality.ts";
```

`Foundations/` 의 mdx 도 3단이라 깊이가 같다.

### 스토리를 옮길 때

- 사이드바 위치를 바꾸려면 **파일을 옮기는 것이 유일한 방법**이다(`title:` 은 없다).
- **깊이가 다른 그룹으로 옮기면 상대 import 를 한 단 조정해야 한다** — `Primitives/<Sub>/X`(3단) ↔ `Components/X`(2단)는 `../../../` ↔ `../../`, 헬퍼는 `../../test-utils/` ↔ `../test-utils/`. 같은 깊이 안에서 옮기는 것(하위 그룹 간 이동)은 그대로다.
- `Foundations/` 는 문서 전용이라 스토리를 넣지 않는다(가드가 막는다).
- macOS 는 대소문자를 무시하는 파일시스템이다. 대소문자만 바꾸는 rename 은 **임시 이름을 경유**하고 `git ls-files` 로 확인한다.

## 배포물 — 저장소 밖에서 쓰는 앱과의 약속

아래는 앱이 설치해 쓸 때 깨지지 않게 지키는 규칙이다.

### 공개 API

- **공개 API 는 `src/index.ts` 하나다.** 새 부품을 만들면 배럴에 넣는다. 안 넣으면 앱이 못 쓰는데 저장소 안에서는 증상이 없다.
  `Tests/PublicApiShape` 가 막는다.
- **표면이 바뀌면 스냅샷을 갱신한다**: `pnpm build && pnpm api:report` 로 `etc/develma-ui.api.md` 와 `etc/develma-ui.package-contract.json`
  을 다시 만들고 **diff 를 읽고** 커밋한다. 등급은 `docs/guides/versioning.md` 로 정한다. `dist` 가 소스보다 낡으면 스크립트가 죽는다.
- **공개 Props 가 쓰는 타입은 배럴에서 이름을 얻을 수 있어야 한다.** 안 그러면 그 안의 prop 을 바꿔도 스냅샷이 안 움직인다.
  스냅샷 안의 `ae-forgotten-export` 경고가 그 목록이고, 경고가 늘면 사각지대가 는 것이다.
- **TypeScript 와 `vite-plugin-dts` 를 올릴 때는 `pnpm api:check` 를 함께 본다.** api-extractor 는 자기가 품은 TypeScript 로 `.d.ts` 를
  읽어서, 새 문법이 나오면 죽는다.
- **토큰 이름(`--ui-*`), `data-ui-*` 속성, 명령의 인자와 종료 코드, `exports` 경로도 공개 API 다.**

### CSS

- **`@source` 를 계층별로 나열하지 않는다.** `@source "./"` 와 `@source not` 형태를 지킨다. `Tests/SourceCoverage` 가 막는다.
- **`src/styles/theme-names.css` 의 이름을 고치면 `pnpm gen:tw-tokens` 를 돌린다.** 안 돌리면 앱의 `className` 이 부품을 이긴다는 약속이
  깨진다. `Tests/TwMergeContract` 가 잡는다.
- **글꼴을 싣지도 가리키지도 않는다.** 기본은 시스템 글꼴이고 앱이 `--ui-font` 로 정한다. `system-ui` 를 빼거나 뒤로 보내지 않는다. macOS 의
  Chromium 은 `-apple-system` 을 몰라서 영문이 다른 글꼴이 된다. 한글 글꼴을 `@font-face` 와 `local()` 로 앞에 두면 빨라지지만, 빈칸까지
  맡겨야 해서 줄의 기준 글꼴이 바뀐다: 글자가 1px 올라가고 폭을 안 정한 입력이 달라진다.
- `UIConfigProvider` 의 값은 `props` > 지역 컨텍스트 > provider > 부품의 기본값 순서로 정한다. `Tests/UIConfigDefaults` 가 잠근다.

### 명령

- `bin` 은 셋이다: `develma-ui`(`init`, `upgrade`, `theme`), `develma-ui-storybook`, `develma-ui-issue`. 이름을 없애면 major 다.
- **앱의 파일을 쓰는 것은 `init` 의 포인터뿐이다.** 포인터는 생성물이거나 gitignore 된 파일에는 쓰지 않고, git 이 답을 못
  하면(모르면) 안 쓴다. 까닭은 `scripts/cli/pointer.mjs` 머리에 있다.
- **레지스트리를 만지는 `npm` 호출은 앱의 워크스페이스 최상위에서 돌린다.** npm 은 `.npmrc` 를 위로 훑지 않는다. pnpm 은 훑는다.
- 앱에 찍어 주는 명령은 `version-probe.mjs` 의 `invocationFor()` 를 거친다. 워크스페이스에서는 맨 `pnpm exec` 가 안 돈다.
- `scripts/cli/issue-contract.mjs` 에 node 내장 모듈을 import 하지 않는다. 브라우저에서 도는 `Tests/IssueLabelContract` 가 읽는다.
- `.github/ISSUE_TEMPLATE/change-request.md` 는 GitHub 의 새 이슈 화면과 `develma-ui-issue` 가 함께 읽는다. 안의
  `develma-ui-issue:환경` 마커를 지우면 명령이 죽는다.
- 옛 이름(`@pkg/ui`, `pkg-ui`)은 옮겨 오는 앱을 알아보는 자리에만 남긴다: `pointer.mjs`, `upgrade.mjs`, `storybook.mjs`.

### 스모크

저장소 안 시험이 다 통과해도 앱에서 깨질 수 있다. 스모크는 tarball 을 저장소 **밖** 임시 폴더에 설치해 잰다.

| 명령                   | 앱의 형태                               | 재는 것                                                                                            |
| ---------------------- | --------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `pnpm smoke`           | 단일 패키지, Tailwind 있는 것과 없는 것 | 설치, 타입, 번들 크기, CSS 순서, 명령, 서버에서 그리고 CSP 를 건 화면, 배포물에 사내 주소가 없는지 |
| `pnpm smoke:workspace` | pnpm 워크스페이스                       | 명령이 그 형태에서 도는지, `upgrade` 가 설치 전에 보여 주고 멈추는지                               |
| `pnpm smoke:launcher`  | 둘 다. Storybook 을 설치한다            | `develma-ui-storybook` 의 빌드와 dev 서버                                                          |

- **`scripts/smoke/fixture/` 는 작게 둔다.** 커지면 앱 자신의 Tailwind 가 만든 클래스가 우리 쪽 누락을 가린다.
- **판정이 개발자 기계의 전역 설정에 기대면 안 된다.** `~/.npmrc` 의 매핑이나 git 의 전역 excludes 가 결함을 가린 적이 있다.
- `upgrade` 판정의 레지스트리와 CHANGELOG 는 스모크가 직접 만든다(`scripts/smoke/registry.ts`).

## 버전을 올릴 때

절차는 `docs/guides/releasing.md` 에 있다. **1. CHANGELOG 절을 쓴다. 2. `MINOR` 가 오르면 이동 안내를 쓰고 그 절에서 링크한다. 3. `package.json` 의
판을 올린다. 4. `v<판>` 태그를 민다. 5. `pnpm issue:close --released <판>` 으로 실려 나간 이슈를 닫는다.** 1과 2가 빠지면
`scripts/release-docs.mjs` 가 배포를 막는다.

빌드의 판은 `dist/build.json` 이다(`scripts/build-info.mjs`). 태그를 단 깨끗한 커밋에서 만든 것만 `0.7.0` 이고 나머지는
`0.7.0-dev+<커밋>` 이다.

## 앱 카탈로그 런처 (`develma-ui-storybook`)

앱에서 **그 앱의 색이 입혀진** 카탈로그를 띄운다. 앱에 파일을 만들지 않고 설정을 `node_modules/.cache/develma-ui-storybook/` 에 만든다.

- Storybook 툴체인은 optional peer 다. 없으면 무엇을 설치할지 이름을 대고 멈춘다. `dependencies` 로 옮기지 않는다. 카탈로그를 안 쓰는
  앱까지 약 80 MB 를 받게 된다.
- **사이드바 순서는 두 곳에 찍는다**: 만드는 main 의 `storySorts`(Storybook 11)와 preview 의 `storySort`(10). 뒤의 것은 **배열
  리터럴**이어야 한다. Storybook 10 이 소스를 글자로 읽는다.
- **만드는 설정은 `config.root` 를 앱의 루트로 되돌린다.** 안 그러면 dev 에서만 화면이 빈다. `--build` 는 멀쩡해서 `J:dev` 로만 잡힌다.
- **`server.fs.allow` 에 값을 주지 않는다.** 확장이 아니라 덮어쓰기다. `configResolved` 에서 더한다.
- `Tests/` 는 앱의 카탈로그에서 뺀다. 그룹 이름은 `story-groups.ts` 의 `GUARD_GROUP` 에서 받는다.
- `vitest/browser` 는 앱에서 빈 모듈로 alias 한다. 없으면 빌드가 죽는다.
- 지원하는 것은 Vite 앱이다. Next.js 와 webpack 은 확인하지 않았다.
