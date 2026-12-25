import { type ButtonHTMLAttributes, type MouseEvent, type Ref } from "react";
import {
	type AriaButtonOptions,
	mergeProps,
	useButton,
	useFocusable,
	useFocusRing,
	useHover,
	useObjectRef,
} from "react-aria";

import type { ELEMENT_STATE } from "../constant";
import { passKeysOn } from "./passKeysOn.ts";

/**
 * 비활성 상태를 무엇으로 표현할지. 아래 `HeadlessButtonOwnProps.disabledMode` 가 계약 본문이다.
 *
 * `HeadlessButton` 을 직접 렌더하지 않는 소비자(`SplitButton` 처럼 자체 prop 목록을 가진
 * 컴포넌트, `ToggleButton`·`SegmentedControl` 처럼 다른 상태를 얹는 컴포넌트)가 같은 유니온을
 * 손으로 다시 적지 않도록 여기서 내보낸다 — 값이 늘면 한 곳만 고치면 된다.
 */
export type DISABLED_MODE = "native" | "aria";

// AriaButtonOptions<"button"> 에서 이 컴포넌트가 직접 다루는 네이티브 속성을 뺀 나머지.
// HeadlessButtonProps 의 react-aria 쪽 절반이자, 아래 AriaOnlyKey 계산의 기준 타입이다.
type OmittedAriaButtonOptions = Omit<AriaButtonOptions<"button">, "type" | "href" | "target" | "rel" | "isDisabled">;

// 이 컴포넌트가 **직접 선언한** prop 절반. 아래 OWN_ONLY_PROPS 계산의 기준 타입이다.
export type HeadlessButtonOwnProps = {
	/** 버튼 상태 강제 지정 */
	overrideState?: ELEMENT_STATE;

	/** 버튼 엘리먼트 ref */
	ref?: Ref<HTMLButtonElement>;

	/**
	 * 비활성 상태에서도 포커스를 허용할지 여부.
	 * useButton.mjs 가 런타임에 실제로 소비하지만(@ts-ignore - undocumented),
	 * react-aria 타입에는 의도적으로 노출되지 않는 옵션이라 여기서 직접 선언한다.
	 * 대상 버전: @react-aria/button 3.14.4. 업스트림이 정식 타입에 추가하면
	 * 이 선언과 아래 ARIA_ONLY_PROPS 의 항목을 제거할 수 있다.
	 *
	 * **`disabledMode="aria"` 와 혼동하지 말 것.** 이 옵션은 `tabIndex` 를 `-1` 로 고정할
	 * 뿐이고, `useButton` 은 여전히 네이티브 `disabled` 속성을 낸다 — 네이티브 비활성 버튼은
	 * `tabIndex` 와 무관하게 포커스를 받지 못하므로 `<button>` 에서는 아무 효과가 없다
	 * (`useButton.mjs:57` 은 `focusableProps.tabIndex` 만 건드린다).
	 */
	allowFocusWhenDisabled?: boolean;

	/**
	 * 비활성 상태를 **무엇으로 표현할지** 고른다. 기본값 `"native"` = 기존 동작 그대로.
	 *
	 * | 값         | DOM                              | 포커스 | 툴팁·설명 전달 |
	 * | ---------- | -------------------------------- | ------ | -------------- |
	 * | `"native"` | `disabled`                       | ❌     | ❌             |
	 * | `"aria"`   | `aria-disabled="true"`(속성 없음) | ✅     | ✅             |
	 *
	 * ## 왜 있는가
	 *
	 * 네이티브 `disabled` 버튼은 **포커스를 받지 못한다.** 그래서 "왜 비활성인지" 설명하는
	 * `Tooltip` 이 키보드·스크린리더 사용자에게 절대 전달되지 않는다. react-aria 쪽 원인도
	 * 명확하다 — `useFocusable.mjs:56` 이 `isDisabled` 일 때 `TooltipTrigger` 가 내려보낸
	 * context props 를 **통째로 빈 객체로 갈아친다.**
	 *
	 * `aria-disabled` 는 **하나의 요소**가 "비활성"과 "포커스 가능"을 동시에 갖게 한다
	 * (chromium AX 실측: `role=button` · `disabled=true` · `focusable=true`). 래퍼로는
	 * 원리적으로 못 하는 일이다 — 래퍼는 `role=generic` 이고, 포커스를 받는 요소와 비활성
	 * 의미를 가진 요소가 갈린다.
	 *
	 * ## 무엇이 막히고 무엇이 안 막히는가 (전부 실측)
	 *
	 * `aria-disabled` 는 브라우저가 아무것도 막아주지 않는 것이 원칙이지만, 이 구현은
	 * `useButton` 에 **`isDisabled` 를 그대로 넘기고** 포커스만 따로 되살리므로 RAC 의
	 * 차단이 전부 살아 있다.
	 *
	 * - **RAC 가 막는다**: `onPress`·`onClick`·키보드 활성화 · 폼 제출(버튼 클릭 · 암묵 제출 ·
	 *   버튼 포커스 후 Enter · `element.click()`). 폼 계열은
	 *   `usePress.mjs:282`(`if (isDisabled) e.preventDefault()`)가 막는다.
	 * - **우리가 메우는 것 두 가지**: ① 조상으로의 **클릭 전파** — 네이티브 `disabled` 는
	 *   클릭 이벤트를 아예 디스패치하지 않으므로 조상 위임 핸들러도 안 불린다(아래
	 *   `stopAncestorClick`). ② `PressResponder` 트리거의 **키보드 경로** — RAC 가 그쪽만
	 *   `isDisabled` 게이트를 안 태운다(아래 `omitKeyboardActivation`). 잠금:
	 *   `Button/AriaDisabledStopsAncestorClick` · `Button/AriaDisabledMenuTriggerDoesNotOpen`.
	 *
	 * ### 폼 — 다섯 번째 경로와 제출 *값*
	 *
	 * - **`form.requestSubmit(btn)` 은 막히지 않는다 — 그리고 네이티브도 마찬가지다**(각
	 *   1회 실측). HTML 의 submit 알고리즘이 submitter 의 `disabled` 를 검사하지 않기
	 *   때문이다. **동률이라 회귀는 아니지만**, 위 네 경로만 읽고 "폼 경로는 전부 막힌다"고
	 *   읽지 말 것. (`type="button"` 인 버튼을 넘기면 `TypeError` 로 throw 한다 — 제출
	 *   버튼이 아니라서이고, 이건 `disabled` 와 무관한 명세상 검사다.)
	 * - **⚠️ 그때 제출되는 *값* 이 모드마다 다르다.** 그 버튼이 submitter 가 되는 순간
	 *   네이티브는 버튼의 `name`/`value` 가 폼 데이터에서 **빠지고**, aria 모드는 **들어간다.**
	 *   실측(같은 폼에 `<input name="q" value="v">` + `name="a" value="A"` 버튼, 진짜 GET
	 *   네비게이션으로 확인): aria → `?q=v&a=A` · 네이티브 → `?q=v`.
	 *   `new FormData(form, btn)` 도 같다(`["q=v","a=A"]` ↔ `["q=v"]`).
	 *   **submitter 를 안 넘기는 `new FormData(form)` 은 두 모드 동일**하므로, 흔한
	 *   `onSubmit={(e) => new FormData(e.currentTarget)}` 패턴에서는 드러나지 않는다.
	 *   → `disabledMode="aria"` 인 `type="submit"` 버튼에 `name` 이 있고 앱이 그 버튼으로
	 *   `requestSubmit` 을 부른다면 **서버가 받는 값이 달라진다.** 값이 중요한 폼이면 그
	 *   버튼에 `name` 을 주지 말고 어떤 버튼이 눌렸는지는 폼 상태로 구분한다.
	 *   잠금: `Button/AriaDisabledSubmitterPayload`.
	 * - **이 차이는 코드로 막지 않는다.** 원인이 하나뿐이기 때문이다 — 이 모드의 **유일한
	 *   의도된 DOM 차이**인 "`disabled` 속성 없음"이고, 폼 entry list 알고리즘이 보는 것도
	 *   그 속성 하나다. 증상인 `name`/`value` 를 aria 모드에서 안 내보내면 네이티브와
	 *   **새 차이가 세 개** 생긴다(실측: 네이티브 비활성 버튼도 `btn.name`·`btn.value` 를
	 *   그대로 갖고 `form.elements` 에 이름으로 잡힌다 — 빠지는 건 entry list 뿐이다).
	 *   하나를 지우려고 셋을 만드는 거래라 하지 않는다. `type="submit"`+`name` 조합에
	 *   경고를 내는 방식도 기각했다 — `<Button type="submit" name="action" disabled={…}>` 는
	 *   정상 마크업이고, 문제가 되는 건 `requestSubmit` 을 부를 때뿐이라 조건으로 좁힐 수 없다.
	 *
	 * ### 막지 않는 것 (의도) — 호출자 prop 과 DOM 이벤트를 구분해서 읽어야 한다
	 *
	 * 소비자에게 "내 핸들러가 불리는가"와 "DOM 에 이벤트가 뜨는가"는 다른 질문이고, 이
	 * 모드에서 **그 둘이 갈린다.** 아래는 네이티브 비활성·aria·활성 세 버튼에 같은 조작
	 * (클릭·더블클릭·우클릭·가운데클릭·Enter·Space·ArrowDown·Tab·CDP 실제 터치)을 가해
	 * 전수로 센 결과다.
	 *
	 * - **DOM 이벤트는 전부 발생한다.** 요소에 직접 `addEventListener` 로 걸면
	 *   `click`(6) · `keydown`(4) · `keyup`(4) · `keypress`(2) · `focus`(3) · `blur`(3) ·
	 *   `mousedown`(6) · `mouseup`(6) · `dblclick`(1) · `contextmenu`(1) · `auxclick`(2) 이
	 *   온다 — **네이티브 `disabled` 는 전부 0회**다. 툴팁이 hover/focus 로 열리려면 이게
	 *   있어야 한다 — 이 모드의 존재 이유다.
	 *   단 `pointerdown`/`pointerup`/`pointerenter` · `touchstart`/`touchend` ·
	 *   `mouseover`/`mouseenter` 는 **네이티브 비활성에서도 똑같이 발생하므로 모드 차이가
	 *   아니다**(브라우저가 `disabled` 요소에도 이것들은 보낸다).
	 * - **호출자 prop 도 대부분 그대로 불린다** — 활성 버튼과 **호출 횟수까지 동일**:
	 *   `onMouseEnter`/`onMouseLeave`/`onMouseOver`/`onMouseMove` · `onMouseDown`/`onMouseUp` ·
	 *   `onDoubleClick` · `onContextMenu` · `onAuxClick` · `onPointerDown`/`Up`/`Enter`/`Move` ·
	 *   `onTouchStart`/`onTouchEnd` · `onFocusCapture`. `rest` 로 DOM 에 그대로 스프레드되므로
	 *   RAC 를 거치지 않는다.
	 * - **⚠️ 그런데 이 다섯 prop 은 도달하지 않는다**: **`onClick` · `onFocus` · `onBlur` ·
	 *   `onKeyDown` · `onKeyUp`**(그리고 RAC 전용 `onPress`·`onPressStart`·`onPressEnd`·
	 *   `onPressUp`·`onPressChange`·`onFocusChange`). 실측 **aria 0회 / 활성 참조 3~6회**.
	 *   바로 위 목록과 달리 **DOM 이벤트는 뜨는데 호출자 핸들러만 안 불린다** — 예를 들어
	 *   DOM `focus` 는 3회 오는데 `onFocus` prop 은 0회다.
	 *   이유는 아래 `REACT_ARIA_OWNED_DOM_PROPS` 다. 그 다섯 개만 `rest` 에서 빼
	 *   `useButton`/`useFocusable` 로 넘기는데, RAC 가 `isDisabled` 면 통째로 지운다 —
	 *   `useFocus.mjs:55-56` 이 `onFocus`/`onBlur` 를 `undefined` 로, `useKeyboard.mjs:16` 이
	 *   `keyboardProps` 를 `{}` 로 내고, `usePress.mjs:220-221` 의 `triggerClick` 이
	 *   `if (isDisabled) return` 으로 `onClick` 을 삼킨다.
	 *   **"비활성 이유를 포커스 시점에 알린다"를 `onFocus` 로 직접 구현하면 죽은 핸들러가
	 *   된다** — 툴팁은 `FocusableContext` 라는 다른 경로로 도니 화면은 멀쩡해 보여 눈치채기
	 *   어렵다. 그 용도에는 `Tooltip` 을 쓰고, 정 직접 받아야 하면 `onFocusCapture` 를 쓴다
	 *   (캡처 쌍은 `rest` 에 남아 살아 있다 — 실측 aria 3회 = 활성 3회).
	 * - `onClickCapture` 도 살아 있지만 **횟수는 활성보다 많다**(aria 6 / 활성 4). 키보드
	 *   활성화 때 브라우저 기본 동작이 만드는 DOM 클릭이 aria 쪽에만 남기 때문이다 — 활성
	 *   버튼에서는 RAC 가 그 기본 동작을 `preventDefault` 로 막는다. 여기서도 활성화는
	 *   일어나지 않는다(`usePress` 가 `onClick` 단계에서 다시 막는다).
	 *
	 * 시각은 두 모드가 같다. `button.styles.ts` 는 `:disabled` 의사클래스가 아니라
	 * `data-disabled:*` 속성 변형만 쓰고, 그 속성은 두 모드 모두 `disabled` prop 에서 나온다.
	 *
	 * ## 토글 계열도 이 구현을 그대로 쓴다
	 *
	 * `ToggleButton`·`SegmentedControl`(`Segment`)은 RAC `ToggleButton` 대신 이 컴포넌트 위에
	 * 지어져 있다. RAC 의 `useToggleButton` 이 하는 일이 `useButton({...props, onPress:
	 * chain(state.toggle, props.onPress)})` + `aria-pressed` 병합**뿐**이라
	 * (`useToggleButton.mjs:18-32`), 선택 상태만 호출자가 얹으면 등가이기 때문이다.
	 * 그 결과 "비활성이면 `onPress` 가 안 불린다 → 토글도 안 일어난다"가 `usePress` 의
	 * `isDisabled` 게이트 하나에서 나오고, 토글 차단을 우리가 따로 구현하지 않는다.
	 */
	disabledMode?: DISABLED_MODE;
};

export type HeadlessButtonProps = HeadlessButtonOwnProps &
	ButtonHTMLAttributes<HTMLButtonElement> &
	OmittedAriaButtonOptions;

// ── DOM 누출 방지를 위한 "제거 목록" ──────────────────────────────────────
//
// 같은 결함(react-aria 전용 prop 이 rest 에 남아 DOM 으로 새거나 핸들러가
// 이중 호출되는 문제)이 세 차례 재발했다. 원인은 "제거 목록"과 "useButton 에
// 넘기는 원본 props(react-aria 가 실제로 소비하는 타입)"가 서로 독립적이라
// 업스트림이 옵션을 추가해도 아무 신호가 없었기 때문이다. 아래 두 상수는
// AriaButtonOptions 파생 타입에 정확히 대응하는 Record 로 선언해, 업스트림이
// 옵션을 추가/제거하면 이 파일이 컴파일 에러가 나게 한다(Record<K,V> 는
// 리터럴에 대해 초과/누락 프로퍼티를 모두 에러로 잡는다).
//
// 두 목록은 "빼야 하는 이유"가 다르므로 분리한다.

// 1) DOM <button> 에 존재하지 않는 react-aria 전용 옵션.
//    남기면 "React does not recognize the `X` prop" 경고가 난다.
//    allowFocusWhenDisabled 는 react-aria 타입에 없는 undocumented 옵션이라
//    Exclude 계산에 잡히지 않으므로 별도로 유니온한다.
type AriaOnlyKey =
	| Exclude<keyof OmittedAriaButtonOptions, keyof ButtonHTMLAttributes<HTMLButtonElement>>
	| "allowFocusWhenDisabled";

const ARIA_ONLY_PROPS: Record<AriaOnlyKey, true> = {
	onPress: true,
	onPressStart: true,
	onPressEnd: true,
	onPressChange: true,
	onPressUp: true,
	onFocusChange: true,
	preventFocusOnPress: true,
	excludeFromTabOrder: true,
	elementType: true,
	allowFocusWhenDisabled: true,
};

// 2) DOM <button> 에도 존재하지만 react-aria(useFocus/useKeyboard 경유
//    useFocusable, usePress 경유 useButton)가 "소비 후 buttonProps 로
//    재반환"하는 키. useButton 호출부(아래)에는 원본 props 를 그대로 넘기므로,
//    이 키들이 rest 에도 남아 있으면 mergeProps(rest, buttonProps, ...) 가
//    두 핸들러를 체이닝해 이벤트 1회에 핸들러가 2회 호출된다.
//    ARIA_ONLY_PROPS 와 달리 "DOM 에 없어서"가 아니라 "중복 체이닝을 막기
//    위해서" 빼는 것이라 이유가 다르다. keyof ButtonHTMLAttributes 의 부분
//    집합이라는 걸 타입으로 못박아 오타를 막는다.
type ReactAriaOwnedDomKey = Extract<
	keyof ButtonHTMLAttributes<HTMLButtonElement>,
	"onClick" | "onFocus" | "onBlur" | "onKeyDown" | "onKeyUp"
>;

const REACT_ARIA_OWNED_DOM_PROPS: Record<ReactAriaOwnedDomKey, true> = {
	onClick: true,
	onFocus: true,
	onBlur: true,
	onKeyDown: true,
	onKeyUp: true,
};

// 3) 우리가 직접 선언한 prop 중 DOM 에도 react-aria 에도 없는 것.
//    `overrideState` 는 문자열 값이라 rest 에 남으면 React 19 가 <button> 에
//    소문자 커스텀 속성(`overridestate="hover"`)으로 **실제로 써 넣고** 경고까지
//    낸다(값이 boolean 인 누출은 속성 없이 경고만 난다 — 증상이 값 타입에 따라 갈린다).
//    제외 사유가 앞의 둘("DOM 에 없는 react-aria 옵션" / "중복 체이닝 방지")과
//    다르므로 목록을 따로 둔다.
//
//    `ref` 는 스프레드 뒤 `ref={ref}` 가 덮으므로 여기서 뺀다.
//    `allowFocusWhenDisabled` 는 react-aria 가 소비하는 옵션이라 ARIA_ONLY_PROPS 쪽이다.
//    Record<K,V> 라서 자체 prop 을 새로 만들면 이 리터럴이 컴파일 에러로 알려 준다.
type OwnOnlyKey = Exclude<keyof HeadlessButtonOwnProps, "ref" | "allowFocusWhenDisabled">;

const OWN_ONLY_PROPS: Record<OwnOnlyKey, true> = {
	overrideState: true,
	disabledMode: true,
};

// rest 계산은 반드시 이 세 상수를 거친다 — 목록과 실제 제거가 어긋날 수 없다.
const DOM_EXCLUDED_KEYS: string[] = [
	...Object.keys(ARIA_ONLY_PROPS),
	...Object.keys(REACT_ARIA_OWNED_DOM_PROPS),
	...Object.keys(OWN_ONLY_PROPS),
];

/**
 * 네이티브 `disabled` 버튼은 클릭 이벤트를 **아예 디스패치하지 않으므로** 조상의 위임
 * 핸들러도 불리지 않는다. `aria-disabled` 요소는 그렇지 않다 — 이 한 줄이 그 차이를 메운다.
 *
 * `preventDefault` 는 **넣지 않는다.** 폼 제출·암묵 제출·키보드 활성화·프로그래매틱 클릭은
 * RAC 의 `usePress` 가 이미 막는다(`usePress.mjs:282` — `if (isDisabled) e.preventDefault()`).
 * 실측으로 네 경로 모두 확인했고, 여기서 한 번 더 부르면 **지워도 값이 변하지 않는 장식**이 된다.
 * 그 계약 자체는 `Button/AriaDisabledDoesNotSubmitForm` 이 잠근다.
 *
 * **버블 단계에 `mergeProps` 체인의 마지막으로 끼운다 — `onClickCapture` 로 하면 안 된다.**
 * React 19 는 캡처/버블을 **별개의 디스패치 큐**로 돌리고 각 큐를 `isPropagationStopped()`
 * 로 먼저 검사하므로, 캡처에서 끊으면 **같은 요소의 버블 리스너까지 통째로 건너뛴다** —
 * 그러면 위 `usePress` 의 `onClick` 이 실행되지 않아 `preventDefault` 가 사라지고 폼이
 * 제출된다(실측: 캡처 방식일 때 폼 제출 4/4 통과, 버블 방식일 때 0/4). `mergeProps` 가
 * 핸들러를 **체이닝**하므로 RAC 의 `onClick` 이 먼저 돌고 그다음 이 함수가 전파만 끊는다.
 */
const stopAncestorClick = (event: MouseEvent<HTMLButtonElement>) => {
	event.stopPropagation();
};

/** aria 모드에서만 `mergeProps` 체인 끝에 얹는 핸들러. 위 `stopAncestorClick` 참조. */
const ARIA_DISABLED_HANDLERS = { onClick: stopAncestorClick } as const;

/**
 * aria 모드에서 `buttonProps` 의 키보드 핸들러를 떼어낸다 — **`PressResponder` 트리거가
 * 키보드로는 살아 있기 때문이다.**
 *
 * `usePress` 는 `PressResponder` 컨텍스트를 `mergeProps(contextProps, props)` 로 합친 뒤
 * press 관련 키만 구조분해하고 **나머지는 `domProps` 로 그대로 흘려보낸다**
 * (`usePress.mjs:106` → `pressProps = mergeProps(domProps, …)`). `onKeyDown` 은 그 나머지에
 * 속하므로 `isDisabled` 게이트를 **거치지 않는다.** 그리고 `useMenuTrigger` 의 `onKeyDown`
 * 은 자기 `isDisabled`(=RAC `MenuTrigger` 의 prop)만 보므로 우리 버튼이 비활성인 것을 모른다
 * (`useMenuTrigger.mjs:34-35`).
 *
 * 실측: 이걸 떼지 않으면 `<Menu trigger={<Button disabled disabledMode="aria" />}>` 가
 * **클릭으로는 안 열리는데 Enter 로는 열린다**(클릭 0 / Enter 1). 잠금:
 * `Button/AriaDisabledMenuTriggerDoesNotOpen`.
 *
 * **떼도 안전한 이유** — 이 자리의 `onKeyDown` 은 (a) `PressResponder` 계열 트리거의 활성화
 * 키와 (b) `usePress` 자신의 키 핸들러뿐이다. 둘 다 비활성 버튼이 반응하면 안 되는 것이고,
 * 호출자의 `onKeyDown` 은 이미 RAC 가 지운다(`useKeyboard.mjs:16` 이 `isDisabled` 면 `{}`).
 *
 * **`TooltipTrigger` 의 키 핸들러는 여기 없다** — 그건 `FocusableContext` 를 타고 아래
 * `refocusProps` 로 들어오므로 그대로 살아 있다. 즉 이 제거는 **`buttonProps` 로 범위가
 * 한정된다**(잠금: `Tooltip/AriaDisabledTriggerKeepsTooltipKeyHandlers` — 두 경로를 다
 * 지우면 그 가드만 깨진다).
 *
 * 참고로 **툴팁의 Esc 닫기는 어느 경로도 아니다** — `document` 캡처 리스너다
 * (`useTooltipTrigger.mjs:47`). prop 병합과 무관하므로 그걸 재는 가드는 무엇을 지워도
 * 통과하는 장식이 된다(실측으로 확인하고 가드를 접었다). 툴팁 전반의 Esc 계약은
 * `Tooltip/Dismissible` 이 잠근다.
 */
const omitKeyboardActivation = <T extends { onKeyDown?: unknown; onKeyUp?: unknown }>(buttonProps: T) => {
	const { onKeyDown: _onKeyDown, onKeyUp: _onKeyUp, ...withoutKeyboardActivation } = buttonProps;
	return withoutKeyboardActivation;
};

/** aria 모드에서만 덧씌우는 속성. 네이티브 `disabled` 는 내리고 그 의미를 ARIA 로 옮긴다. */
const ARIA_DISABLED_ATTRS = {
	disabled: undefined,
	"aria-disabled": true,
} as const;

/**
 * `preventFocusOnPress` 를 우리가 한다. 누를 때 포커스가 옮겨 가는 것만 막는다.
 *
 * react-aria 에 맡기면 포커스가 옮겨 갔다 되돌아오는 동안의 이벤트를 문서 전체에서 없앤다. 포커스가 안 옮겨 간 누름에서는 다음
 * 그림까지 그대로라, 그 사이에 앱이 부른 `blur()` 도 사라져 치던 값이 저장에서 빠진다. 잠금: `Tests/PressKeepsFocus`.
 */
const KEEP_FOCUS_HANDLERS = {
	onMouseDown: (event: MouseEvent<HTMLButtonElement>) => {
		if (event.button === 0) event.preventDefault();
	},
} as const;

/** 네이티브 경로에서 `mergeProps` 에 넘길 빈 자리 — 렌더마다 새 객체를 만들지 않는다. */
const EMPTY_PROPS = {} as const;

const omitReactAriaOwnedProps = (props: HeadlessButtonProps) => {
	const rest: Record<string, unknown> = { ...props };
	for (const key of DOM_EXCLUDED_KEYS) delete rest[key];
	return rest as ButtonHTMLAttributes<HTMLButtonElement>;
};

export const HeadlessButton = (props: HeadlessButtonProps) => {
	const { overrideState, className, ref: forwardedRef } = props;
	// useButton/useFocusRing/useHover 에는 원본 props 를 그대로 넘긴다(아래).
	// DOM <button> 에 스프레드할 rest 만 위 두 상수 기준으로 걸러낸다.
	const rest = omitReactAriaOwnedProps(props);
	const ref = useObjectRef(forwardedRef);
	// react-aria 는 `tabIndex` 를 모르고 늘 0 으로 덮는다.
	const excludeFromTabOrder = props.excludeFromTabOrder ?? (props.tabIndex !== undefined && props.tabIndex < 0);

	const isAriaDisabled = props.disabledMode === "aria" && Boolean(props.disabled);

	const { buttonProps, isPressed } = useButton(
		{
			...props,
			onKeyDown: passKeysOn(props.onKeyDown),
			onKeyUp: passKeysOn(props.onKeyUp),
			isDisabled: props.disabled,
			excludeFromTabOrder,
			// `false` 로 두지 않는다. 메뉴의 단추에는 react-aria 가 문맥으로 `true` 를 거는데 그것까지 덮어, 마우스로 연 메뉴의
			// 첫 항목이 포커스를 받는다. `undefined` 는 문맥을 덮지 않는다. 잠금: `Tests/MenuPointerFocus`.
			preventFocusOnPress: props.preventFocusOnPress ? false : undefined,
			elementType: "button",
		},
		ref,
	);

	/*
	 * `disabledMode="aria"` 의 전부다 — **RAC 에 거짓말하지 않고 포커스만 되살린다.**
	 *
	 * 위 `useButton` 은 `isDisabled` 를 진실대로 받으므로 press·키보드·폼 차단이 전부
	 * 살아 있다. 그 대가로 `useFocusable.mjs:56·66` 이 `tabIndex` 를 지우고
	 * `FocusableContext`(=`TooltipTrigger` 가 내려보낸 `aria-describedby` + hover 핸들러)를
	 * 빈 객체로 갈아친다. 그 **두 조각만** 여기서 되찾는다.
	 *
	 * 핸들러를 하나도 넘기지 않는 것이 핵심이다 — `useFocus`/`useKeyboard` 는 핸들러가 없으면
	 * `undefined` 를 내므로(`useFocus.mjs:54-56`, `useKeyboard.mjs:16`) 위 호출과 **중복
	 * 체이닝이 생기지 않는다**. 훅 규칙상 조건부 호출은 불가하므로 항상 부르고, 병합만
	 * aria 모드에서 한다(네이티브 경로는 한 글자도 바뀌지 않는다).
	 *
	 * 안 하는 것 — `useButton` 에 `isDisabled: false` 를 주는 방식은 폐기했다.
	 * `usePress` 는 `PressResponder` 컨텍스트를 `mergeProps(contextProps, props)` 로 합치는데
	 * (`usePress.mjs:57`) `undefined` 는 컨텍스트 값을 덮지 못한다 → 우리가 `onPress` 를
	 * 지워도 `Menu` 트리거가 비활성인 채로 열린다(실측).
	 */
	const { focusableProps: refocusProps } = useFocusable({ excludeFromTabOrder }, ref);

	const { focusProps, isFocused, isFocusVisible } = useFocusRing(props);

	const { hoverProps, isHovered } = useHover({
		...props,
		isDisabled: props.disabled,
	});

	const renderProp =
		overrideState && overrideState !== "none"
			? {
					isHovered: overrideState === "hover",
					isPressed: overrideState === "active",
					isFocused: overrideState === "focus",
					isFocusVisible: overrideState === "focus-visible",
					isDisabled: overrideState === "disabled",
				}
			: {
					isHovered,
					isPressed,
					isFocused,
					isFocusVisible,
					isDisabled: props.disabled,
				};

	return (
		<button
			{...mergeProps(
				rest,
				isAriaDisabled ? omitKeyboardActivation(buttonProps) : buttonProps,
				isAriaDisabled ? refocusProps : EMPTY_PROPS,
				focusProps,
				hoverProps,
				// 잠긴 단추를 눌러도 포커스를 옮기지 않는다. 옮기면 풀린 뒤 누른 Enter 가 그 단추의 답이 된다.
				props.preventFocusOnPress || isAriaDisabled ? KEEP_FOCUS_HANDLERS : EMPTY_PROPS,
				isAriaDisabled ? ARIA_DISABLED_HANDLERS : EMPTY_PROPS,
			)}
			ref={ref}
			className={className}
			// 상태를 우리가 `data-*` 로 단다는 표시. 없으면 네이티브 `:hover` 규칙까지 함께 걸린다.
			data-rac=""
			{...(isAriaDisabled ? ARIA_DISABLED_ATTRS : null)}
			data-hovered={renderProp.isHovered || undefined}
			data-pressed={renderProp.isPressed || undefined}
			data-focused={renderProp.isFocused || undefined}
			data-focus-visible={renderProp.isFocusVisible || undefined}
			data-disabled={renderProp.isDisabled || undefined}
		/>
	);
};
