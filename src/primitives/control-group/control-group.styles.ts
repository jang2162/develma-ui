import { cva } from "cva";

/**
 * 인접 자식을 시각적으로 잇는다 — 안쪽 모서리 제거 + 인접 테두리 겹침(음수 마진).
 * 첫/마지막만 바깥이 둥글고 가운데는 각짐. 포커스 링이 이웃에 가리지 않게 focus 시 z-10.
 *
 * 그룹은 자식의 색·스타일을 건드리지 않는다 — 모서리/테두리만. 크기는 클래스가 아니라
 * `ControlSizeContext` 로 내린다(자식마다 높이 유틸리티가 달라 CSS 로는 맞출 수 없다).
 *
 * **1px 테두리를 전제한다.** `inputFieldStyle="plain"`·`"fill"` 처럼 테두리가 없는 입력을
 * 섞으면 겹침이 어긋난다.
 *
 * `:focus-within` 이 아니라 `:focus-visible` 인 이유: 입력은 클릭만 해도 focus 를 받는데
 * 그때마다 z-lift 가 일어나면 인접 테두리가 깜빡인다. 키보드 포커스에서만 올린다.
 */
const controlGroupCva = cva({
	base: [
		"ui:inline-flex",

		// 포커스 링이 이웃 테두리에 가리지 않게 올린다. 입력은 래퍼가 아니라 안쪽
		// `<input>` 이 포커스를 받으므로 `:has()` 갈래가 필요하다.
		"ui:[&>*:focus-visible]:relative ui:[&>*:focus-visible]:z-10",
		"ui:[&>*:has(:focus-visible)]:relative ui:[&>*:has(:focus-visible)]:z-10",

		/*
		 * ## 높이는 그룹이 강제하지 않는다 — 각 컴포넌트가 이미 맞춘다
		 *
		 * `Button`·`InputBox`·`Select` 트리거·`Addon` 이 모두 `--ui-h`, `--ui-h-sm` 을 쓴다. 그룹은 같은 size 를 내려주기만 하면 된다.
		 *
		 * **`[&>*]:h-auto` 로 고정 높이를 풀어 stretch 에 맡기는 시도는 되돌렸다.**
		 * 버튼의 `h-*` 는 하한이 아니라 **내용을 클램프**하고 있어서, 풀면 `SplitButton`
		 * 의 버튼이 36 → 38px 로 커진다(그 스토리의 `Joined Geometry` 가 잡았다).
		 * blanket 규칙은 이 그룹을 쓰는 **모든 곳**으로 번진다 — 높이가 어긋나면
		 * 그룹에서 덮지 말고 **그 컴포넌트를 고쳐야 한다.**
		 *
		 * 실제로 그렇게 고쳤다: sm 에서 `NumberInput` 만 33px 이었는데, 스텝퍼 스택이
		 * 내부 공간을 1px 넘긴 것이라 그쪽에 `-my-px` 를 줬다(`NumberInput.tsx`).
		 *
		 * 잠금: `Primitives/Forms/ControlGroup` 의 `MixedHeights` — 전 size 에서
		 * **정확한** 일치를 단언한다(허용치 없음).
		 */
	].join(" "),
	variants: {
		orientation: {
			/*
			 * 안쪽 모서리 제거 + 인접 테두리 겹침.
			 *
			 * `:not(template:first-child+*)` 가 필요한 이유: react-aria 의 컬렉션 구현이
			 * (`react-aria/dist/private/collections/Hidden.mjs`) 항목을 모으려고 **빈
			 * `<template>` 을 형제로 렌더한다.** `Select`·`Combobox`·`Menu` 등 컬렉션
			 * 컴포넌트를 그룹에 넣으면 그것이 맨 앞 자식이 되어, 진짜 첫 컨트롤이
			 * `:first-child` 가 아니게 되고 **바깥쪽 모서리가 잘못 각진다.**
			 * `<template>` 은 박스가 없어 눈으로는 보이지 않는다.
			 *
			 * 중간에 낀 `<template>` 은 문제가 아니다 — 그 뒤 요소는 실제로 첫째가
			 * 아니므로 각지는 것이 맞다. 그래서 `:first-child` 로 앵커를 건다.
			 */
			/*
			 * 모서리 규칙이 **한 겹 더** 내려가는 이유: 컴포넌트에 따라 시각 요소가 직계
			 * 자식이 아니다. `Select` 의 루트는 테두리 없는 `inline-flex flex-col` 래퍼이고
			 * 실제로 보이는 것은 그 안의 트리거 버튼이다 — 직계만 겨냥하면 래퍼(반경 0)만
			 * 손대고 버튼은 둥근 채 남아 이음매가 어긋난다(실측으로 잡았다).
			 *
			 * 손자까지 내려가도 안전한 것은 이 규칙이 반경을 **없애기만** 하기 때문이다.
			 * 반경이 없는 요소에 걸리면 아무 일도 일어나지 않는다.
			 */
			horizontal: [
				"ui:flex-row",
				"ui:[&>*:not(:first-child):not(template:first-child+*)]:-ms-px",
				"ui:[&>*:not(:first-child):not(template:first-child+*)]:rounded-s-none",
				"ui:[&>*:not(:first-child):not(template:first-child+*)>*]:rounded-s-none",
				"ui:[&>*:not(:last-child)]:rounded-e-none",
				"ui:[&>*:not(:last-child)>*]:rounded-e-none",
			].join(" "),
			vertical: [
				"ui:flex-col",
				"ui:[&>*:not(:first-child):not(template:first-child+*)]:-mt-px",
				"ui:[&>*:not(:first-child):not(template:first-child+*)]:rounded-t-none",
				"ui:[&>*:not(:first-child):not(template:first-child+*)>*]:rounded-t-none",
				"ui:[&>*:not(:last-child)]:rounded-b-none",
				"ui:[&>*:not(:last-child)>*]:rounded-b-none",
			].join(" "),
		},
	},
	defaultVariants: { orientation: "horizontal" },
});

/**
 * 텍스트 세그먼트(`Addon`). 형제 컨트롤과 **같은 높이**를 갖는 것이 존재 이유다 —
 * 호출자가 span 을 직접 만들면 size 마다 높이를 손으로 맞춰야 하고 하나만 틀려도
 * 그룹 전체가 어긋난다.
 *
 * 높이 값은 `InputBox` 의 size 변형과 **같은 변수**여야 한다.
 * 잠금: `Primitives/Forms/ControlGroup` 의 `MixedHeights`.
 */
const controlGroupAddonCva = cva({
	base: "ui:border-control ui:bg-sunken ui:text-muted ui:inline-flex ui:shrink-0 ui:items-center ui:border ui:whitespace-nowrap",
	variants: {
		size: {
			sm: "ui:text-sub ui:min-h-(--ui-h-sm) ui:px-(--ui-px-sm)",
			md: "ui:text-base ui:min-h-(--ui-h) ui:px-(--ui-px)",
		},
		shape: {
			rounded: "ui:rounded",
			pill: "ui:rounded-full",
			"sharp-corner": "",
		},
	},
	defaultVariants: { size: "md", shape: "rounded" },
});

export { controlGroupAddonCva, controlGroupCva };
