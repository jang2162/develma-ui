import { APP_HEADER, APP_HEADER_BRAND, APP_HEADER_END } from "../components/app-header/app-header.styles.ts";
import { descriptionItemCva, descriptionListCva } from "../components/description-list/description-list.styles.ts";
import {
	emptyStateActionsCva,
	emptyStateCva,
	emptyStateDescriptionCva,
	emptyStateTitleCva,
} from "../components/empty-state/empty-state.styles.ts";
import {
	LIST_SIZE_TOKENS,
	listCva,
	listDescriptionCva,
	listItemCva,
	listRowCva,
	listTextCva,
	listTitleCva,
} from "../components/list/list.styles.ts";
import {
	SETTINGS_BOX,
	SETTINGS_CONTROL,
	SETTINGS_DESCRIPTION,
	SETTINGS_ERROR,
	SETTINGS_GROUP,
	SETTINGS_LABEL,
	SETTINGS_ROW,
	SETTINGS_TEXT,
	SETTINGS_TITLE,
} from "../components/settings/settings.styles.ts";
import { sidebarRowCva, sidebarSectionLabelCva } from "../components/sidebar/sidebar.styles.ts";
import {
	ALIGN_CLASS,
	bodyCellCva,
	emptyStateCva as tableEmptyCva,
	headerCellCva,
	rowCva,
	TABLE_BASE,
	TABLE_CONTAINER_BASE,
} from "../components/table/table.styles.ts";
import { FIELD_DESCRIPTION, FIELD_ERROR, FIELD_LABEL, FIELD_REQUIRED, FIELD_ROOT } from "../form/field.styles.ts";
import { alertCva, alertLineCva, alertTextCva } from "../primitives/alert/alert.styles.ts";
import { badgeCva } from "../primitives/badge/badge.styles.ts";
import { chipCva } from "../primitives/badge/chip.styles.ts";
import {
	breadcrumbCurrentCva,
	breadcrumbLinkCva,
	breadcrumbListCva,
} from "../primitives/breadcrumb/breadcrumb.styles.ts";
import { type BUTTON_COLOR, buttonCva, DANGER_CONFIRM, defaultButtonStyle } from "../primitives/button.styles.ts";
import { cardBodyCva, cardCva, cardFooterCva, cardHeaderCva, cardLinkCva } from "../primitives/card/card.styles.ts";
import {
	dialogPanelCva,
	MODAL_TITLE,
	modalBodyCva,
	modalFooterCva,
	modalHeaderCva,
} from "../primitives/modal/modal.styles.ts";
import {
	paginationEllipsisCva,
	paginationListCva,
	paginationSimpleCva,
} from "../primitives/pagination/pagination.styles.ts";
import { progressBarCva, progressTrackCva } from "../primitives/progress/progress.styles.ts";
import { segmentCva, segmentedTrackCva } from "../primitives/segmented-control/segmented-control.styles.ts";
import { nativeSelectCva } from "../primitives/select/native-select.styles.ts";
import { HOVER_ITEM, SELECTED_STATE } from "../primitives/selected.styles.ts";
import {
	checkboxBoxCva,
	radioBoxCva,
	selectionLabelCva,
	switchBoxCva,
} from "../primitives/selection/selection.styles.ts";
import { tabCva, tabListCva } from "../primitives/tabs/tabs.styles.ts";
import { toastCva, toastDescriptionCva, toastTitleCva } from "../primitives/toast/toast.styles.ts";
import { codeBlockCva, codeCva, headingCva, kbdKeyCva, linkCva } from "../primitives/typography/typography.styles.ts";
import {
	BREADCRUMB_ITEM,
	BREADCRUMB_SEPARATOR,
	DETAILS,
	DETAILS_BODY,
	DETAILS_SUMMARY,
	DIALOG_BODY_EDGES,
	DIALOG_DISPLAY,
	ICON,
	LABEL_DISABLED,
	MUTED,
	NATIVE_INPUT,
	NATIVE_INPUT_KINDS,
	NATIVE_INPUT_SIZE,
	NATIVE_PROGRESS,
	NATIVE_TEXTAREA,
	nativeProgressBar,
	NAV,
	NAV_LIST,
	SPINNER,
	STACK,
	TOOLBAR,
	TOOLBAR_GROUP,
	TOOLBAR_SPACER,
} from "./css-only.styles.ts";

/** 고른 값. 클래스를 안 붙인 축은 `undefined` 다. */
// eslint 가 아니라 타입이 지킨다: 값은 언제나 그 축의 `values` 가운데 하나다.
type Chosen = Record<string, string | undefined>;

type Axis = {
	values: readonly string[];

	/** 이 요소가 그 값을 가졌는지 아는 선택자. 안 주면 `.ui-<부품>--<값>` 이 요소 자신에 붙는다. */
	match?: (value: string) => string;
};

/**
 * `.ui-*` 를 받는 요소 하나.
 *
 * `selector` 는 **요소 하나를 가리키는 꼴**(공백과 `>` 이 괄호 밖에 없다)이고 특이도가 (0,1,0) 이어야 한다.
 * React 판의 클래스 하나와 자리를 바꾸기 때문이다(`scripts/css/components.mjs`).
 */
type CssElement = {
	selector: string;
	axes?: Record<string, Axis>;
	/** 고른 값에서 `ui:` 클래스를 만든다. 겹치는 것은 뒤가 이긴다(`twMerge`). */
	classes: (chosen: Chosen) => unknown;
	/** 앱의 요소를 놓기만 한다. 부분 reset 을 하지 않아 글머리표와 제목 모양이 남는다. */
	layoutOnly?: true;
};

type Recipe = { name: string; elements: CssElement[]; sample: string };

/** `parent` 바로 아래의 태그. 클래스 없이 꾸미는 부분에 쓴다. 특이도는 `parent` 의 클래스 하나다. */
const child = (parent: string, tags: string) => `:where(${tags}):is(${parent} > *)`;

/** `parent` 안 어디에나 있는 태그. */
const inside = (parent: string, tags: string) => `:where(${tags}):is(${parent} *)`;

const own = (block: string, values: readonly string[]): Axis => ({
	values,
	match: (value) => `.ui-${block}--${value}`,
});

/** 부모에 붙은 값. */
const fromParent = (block: string, values: readonly string[]): Axis => ({
	values,
	match: (value) => `.ui-${block}--${value} > *`,
});

const fromAncestor = (block: string, values: readonly string[]): Axis => ({
	values,
	match: (value) => `.ui-${block}--${value} *`,
});

const STATUS = ["danger", "warn", "success", "info"] as const;
type Status = (typeof STATUS)[number] | undefined;
type Tone = Status | "primary";
type Size = "sm" | undefined;

const TONES = ["primary", ...STATUS] as const;

const without = (classes: string, ...removed: string[]) =>
	classes
		.split(/\s+/)
		.filter((name) => !removed.includes(name))
		.join(" ");

const choiceRecipe = (name: string, box: string, input: string): Recipe => ({
	name,
	elements: [
		{ selector: `.ui-${name}`, classes: () => [selectionLabelCva(), LABEL_DISABLED] },
		{ selector: child(`.ui-${name}`, "input"), classes: () => box },
	],
	sample: `<label class="ui-${name}"><input ${input} checked> 켜짐</label>
<label class="ui-${name}"><input ${input}> 꺼짐</label>
<label class="ui-${name}"><input ${input} disabled> 막힘</label>`,
});

const RECIPES: Recipe[] = [
	{
		name: "button",
		elements: [
			{
				selector: ".ui-button",
				axes: {
					color: {
						values: ["primary", "danger", "danger-confirm"],
						// 채운 빨강은 확인 창 안에서만 듣는다. 밖에서는 보통 단추로 보인다.
						match: (value) =>
							value === "danger-confirm" ? ".ui-dialog .ui-button--danger-confirm" : `.ui-button--${value}`,
					},
					look: own("button", ["solid", "outline", "plain"]),
					size: own("button", ["sm"]),
					shape: own("button", ["pill", "sharp-corner"]),
					sizing: own("button", ["icon"]),
				},
				classes: ({ color, look, size, shape, sizing }) => {
					const confirm = color === "danger-confirm";
					const base = (confirm ? "danger" : (color ?? "neutral")) as BUTTON_COLOR;
					const bare = sizing === "icon" && color === undefined ? "plain" : defaultButtonStyle(base);
					return [
						buttonCva({
							color: base,
							buttonStyle: (look ?? bare) as "solid",
							size: (size ?? "md") as "md",
							shape: (shape ?? "rounded") as "pill",
							sizing: sizing === "icon" ? "square" : "normal",
						}),
						confirm && DANGER_CONFIRM,
					];
				},
			},
		],
		sample: `<button class="ui-button ui-button--primary">저장</button>
<button class="ui-button">취소</button>
<button class="ui-button ui-button--plain">더 보기</button>
<button class="ui-button ui-button--danger">삭제</button>
<button class="ui-button" disabled>막힘</button>
<a class="ui-button ui-button--sm" href="#">작은 링크</a>`,
	},
	{
		name: "link",
		elements: [
			{
				selector: ".ui-link",
				axes: {
					color: own("link", ["neutral", "muted", "danger"]),
					underline: own("link", ["hover", "no-underline"]),
				},
				classes: ({ color, underline }) =>
					linkCva({
						color: (color ?? "primary") as "primary",
						underline: underline === undefined ? "always" : underline === "hover" ? "hover" : "none",
					}),
			},
		],
		sample: `<a class="ui-link" href="#">도움말</a> <a class="ui-link ui-link--muted ui-link--hover" href="#">지난 기록</a>`,
	},
	{
		name: "input",
		elements: [
			{
				selector: ".ui-input",
				axes: { size: own("input", ["sm"]) },
				classes: ({ size }) => [
					NATIVE_INPUT,
					NATIVE_INPUT_KINDS,
					NATIVE_INPUT_SIZE[(size as Size) ?? "md"],
					// `min-height` 만으로는 안쪽의 색 칸이 높이 0 으로 눌린다.
					size === "sm" ? "ui:[&[type=color]]:h-(--ui-h-sm)" : "ui:[&[type=color]]:h-(--ui-h)",
				],
			},
		],
		sample: `<input class="ui-input" value="회의록" aria-label="이름">
<input class="ui-input" placeholder="이름을 적어 주세요" aria-label="이름">
<input class="ui-input" aria-invalid="true" value="ab" aria-label="이름">
<input class="ui-input" disabled value="막힘" aria-label="이름">
<input class="ui-input" type="date" value="2026-12-22" aria-label="날짜">
<input class="ui-input" type="color" value="#00708c" aria-label="색">
<input class="ui-input" type="file" aria-label="파일">`,
	},
	{
		name: "textarea",
		elements: [{ selector: ".ui-textarea", classes: () => [NATIVE_TEXTAREA, NATIVE_INPUT_SIZE.md] }],
		sample: `<textarea class="ui-textarea" rows="3" aria-label="메모">세 줄부터</textarea>`,
	},
	{
		name: "select",
		elements: [
			{
				selector: ".ui-select",
				axes: { size: own("select", ["sm"]) },
				classes: ({ size }) => nativeSelectCva({ size: (size as Size) ?? "md", shape: "rounded" }),
			},
		],
		sample: `<select class="ui-select" aria-label="기간"><option>최근 7일</option><option>최근 30일</option></select>`,
	},
	choiceRecipe("checkbox", checkboxBoxCva(), 'type="checkbox"'),
	choiceRecipe("radio", radioBoxCva(), 'type="radio"'),
	choiceRecipe("switch", switchBoxCva(), 'type="checkbox" role="switch"'),
	{
		name: "field",
		elements: [
			{ selector: ".ui-field", classes: () => FIELD_ROOT },
			{ selector: ".ui-field__label", classes: () => FIELD_LABEL },
			{ selector: ".ui-field__required", classes: () => FIELD_REQUIRED },
			{ selector: ".ui-field__error", classes: () => FIELD_ERROR },
			{ selector: ".ui-field__description", classes: () => FIELD_DESCRIPTION },
		],
		sample: `<div class="ui-field">
	<label class="ui-field__label" for="name">이름<span class="ui-field__required" aria-hidden="true">*</span></label>
	<input class="ui-input" id="name" aria-invalid="true" aria-describedby="name-error name-help" value="ab">
	<span class="ui-field__error" id="name-error">세 글자 이상 적어 주세요.</span>
	<span class="ui-field__description" id="name-help">나중에 바꿀 수 있어요.</span>
</div>
<fieldset class="ui-field">
	<legend class="ui-field__label">주기</legend>
	<label class="ui-radio"><input type="radio" name="cycle" checked> 매일</label>
	<label class="ui-radio"><input type="radio" name="cycle"> 매주</label>
</fieldset>`,
	},
	{
		name: "toolbar",
		elements: [
			{ selector: ".ui-toolbar", classes: () => TOOLBAR },
			{ selector: ".ui-toolbar__spacer", classes: () => TOOLBAR_SPACER },
			{ selector: ".ui-toolbar__group", classes: () => TOOLBAR_GROUP },
			{
				selector: child(".ui-toolbar__group", "input, select, form, .ui-toolbar__group"),
				classes: () => "ui:min-w-0",
				layoutOnly: true,
			},
		],
		sample: `<div class="ui-toolbar" role="toolbar" aria-label="목록">
	<input class="ui-input" type="search" placeholder="찾기" aria-label="찾기">
	<span class="ui-toolbar__spacer"></span>
	<button class="ui-button ui-button--primary">새로 만들기</button>
</div>
<div class="ui-toolbar">
	<span class="ui-toolbar__group"><input class="ui-input" type="date" value="2026-12-01" aria-label="시작일"> ~ <input class="ui-input" type="date" value="2026-12-22" aria-label="종료일"></span>
	<button class="ui-button">조회</button>
</div>`,
	},
	{
		name: "segmented",
		elements: [
			{
				selector: ".ui-segmented",
				axes: { size: own("segmented", ["sm"]) },
				classes: ({ size }) => segmentedTrackCva({ size: (size as Size) ?? "md" }),
			},
			{
				selector: child(".ui-segmented", "button, a"),
				axes: { size: fromParent("segmented", ["sm"]) },
				classes: ({ size }) => segmentCva({ size: (size as Size) ?? "md" }),
			},
		],
		sample: `<div class="ui-segmented" role="group" aria-label="보기">
	<button aria-pressed="true">목록</button>
	<button aria-pressed="false">격자</button>
</div>`,
	},
	{
		name: "tabs",
		elements: [
			{
				selector: ".ui-tabs",
				axes: { look: own("tabs", ["pill"]), orientation: own("tabs", ["vertical"]) },
				classes: ({ look, orientation }) =>
					tabListCva({
						variant: look === "pill" ? "pill" : "underline",
						orientation: orientation === "vertical" ? "vertical" : "horizontal",
					}),
			},
			{
				selector: child(".ui-tabs", "button, a"),
				axes: {
					look: fromParent("tabs", ["pill"]),
					orientation: fromParent("tabs", ["vertical"]),
					size: fromParent("tabs", ["sm"]),
				},
				classes: ({ look, orientation, size }) =>
					tabCva({
						variant: look === "pill" ? "pill" : "underline",
						orientation: orientation === "vertical" ? "vertical" : "horizontal",
						size: (size as Size) ?? "md",
					}),
			},
		],
		sample: `<div class="ui-tabs" role="tablist" aria-label="화면">
	<button role="tab" aria-selected="true">세션</button>
	<button role="tab" aria-selected="false">파일</button>
	<button role="tab" aria-selected="false" disabled>기록</button>
</div>`,
	},
	{
		name: "nav",
		elements: [
			{
				selector: ".ui-nav",
				axes: { orientation: own("nav", ["horizontal"]) },
				classes: ({ orientation }) => [
					NAV,
					orientation === "horizontal" && "ui:flex-row ui:flex-wrap ui:items-center ui:gap-1",
				],
			},
			{
				selector: inside(".ui-nav", "ul"),
				axes: { orientation: fromAncestor("nav", ["horizontal"]) },
				classes: ({ orientation }) => [
					NAV_LIST,
					orientation === "horizontal" && "ui:flex-row ui:flex-wrap ui:items-center ui:gap-1",
				],
			},
			{ selector: ".ui-nav__section", classes: () => sidebarSectionLabelCva() },
			{
				selector: ".ui-nav__item",
				axes: { orientation: fromAncestor("nav", ["horizontal"]) },
				classes: ({ orientation }) => [
					sidebarRowCva(),
					"ui:ps-(--ui-px)",
					HOVER_ITEM,
					SELECTED_STATE,
					orientation === "horizontal" && "ui:w-auto",
				],
			},
		],
		sample: `<nav class="ui-nav" aria-label="주 메뉴">
	<div class="ui-nav__section">일반</div>
	<a class="ui-nav__item" href="#" aria-current="page">프로젝트</a>
	<a class="ui-nav__item" href="#">파일</a>
</nav>`,
	},
	{
		name: "app-header",
		elements: [
			{ selector: ".ui-app-header", classes: () => APP_HEADER },
			{ selector: ".ui-app-header__brand", classes: () => APP_HEADER_BRAND },
			{ selector: ".ui-app-header__end", classes: () => APP_HEADER_END },
		],
		sample: `<header class="ui-app-header">
	<a class="ui-app-header__brand" href="#">회의록</a>
	<nav class="ui-nav ui-nav--horizontal" aria-label="앱 메뉴">
		<a class="ui-nav__item" href="#" aria-current="page">프로젝트</a>
		<a class="ui-nav__item" href="#">파일</a>
	</nav>
	<div class="ui-app-header__end"><span class="ui-muted">김하늘</span><button class="ui-button ui-button--sm">로그아웃</button></div>
</header>`,
	},
	{
		name: "breadcrumb",
		elements: [
			{ selector: child(".ui-breadcrumb", "ol, ul"), classes: () => breadcrumbListCva() },
			{ selector: inside(".ui-breadcrumb", "li"), classes: () => [BREADCRUMB_ITEM, BREADCRUMB_SEPARATOR] },
			{ selector: inside(".ui-breadcrumb", "a"), classes: () => breadcrumbLinkCva() },
			{ selector: inside(".ui-breadcrumb", "[aria-current]"), classes: () => breadcrumbCurrentCva() },
		],
		sample: `<nav class="ui-breadcrumb" aria-label="경로">
	<ol><li><a href="#">프로젝트</a></li><li><a href="#">문서</a></li><li><span aria-current="page">회의록</span></li></ol>
</nav>`,
	},
	{
		name: "pagination",
		elements: [
			{ selector: ".ui-pagination", classes: () => paginationSimpleCva() },
			{ selector: inside(".ui-pagination", "ul"), classes: () => paginationListCva() },
			{
				selector: ".ui-pagination__page",
				classes: () => [
					buttonCva({ color: "neutral", buttonStyle: "plain", size: "sm" }),
					"ui:min-w-(--ui-h-sm) ui:px-1 ui:tabular-nums",
					SELECTED_STATE,
				],
			},
			{ selector: ".ui-pagination__gap", classes: () => paginationEllipsisCva() },
		],
		sample: `<nav class="ui-pagination" aria-label="페이지">
	<span>전체 42건</span>
	<ul>
		<li><a class="ui-pagination__page" href="#" aria-current="page">1</a></li>
		<li><a class="ui-pagination__page" href="#">2</a></li>
		<li class="ui-pagination__gap" aria-hidden="true">…</li>
		<li><a class="ui-pagination__page" href="#">9</a></li>
	</ul>
</nav>`,
	},
	{
		name: "badge",
		elements: [
			{
				selector: ".ui-badge",
				axes: {
					color: own("badge", TONES),
					look: own("badge", ["outline"]),
					shape: own("badge", ["pill", "sharp-corner"]),
				},
				classes: ({ color, look, shape }) =>
					badgeCva({
						color: (color as Tone) ?? "default",
						variant: look === "outline" ? "outline" : "soft",
						shape: (shape ?? "rounded") as "pill",
					}),
			},
		],
		sample: `<span class="ui-badge">꺼짐</span> <span class="ui-badge ui-badge--success">완료</span>
<span class="ui-badge ui-badge--danger ui-badge--outline">실패</span>`,
	},
	{
		name: "chip",
		elements: [
			{
				selector: ".ui-chip",
				axes: {
					color: own("chip", TONES),
					look: own("chip", ["outline"]),
					shape: own("chip", ["pill", "sharp-corner"]),
					press: { values: ["press"], match: () => ":is(button, a)" },
					remove: { values: ["remove"], match: () => ":has(> .ui-chip__remove)" },
				},
				classes: ({ color, look, shape, press, remove }) => [
					chipCva({
						color: (color as Tone) ?? "default",
						variant: look === "outline" ? "outline" : "soft",
						shape: (shape ?? "rounded") as "pill",
						interactive: press !== undefined,
					}),
					press !== undefined && [HOVER_ITEM, SELECTED_STATE, "ui:isselected:border-accent-text"],
					// 비활성은 고름보다 뒤에 와야 한다. 같은 변형끼리는 정의한 순서가 정한다.
					remove !== undefined && "ui:gap-0 ui:pe-0",
				],
			},
			{
				selector: ".ui-chip__remove",
				classes: () => [
					buttonCva({ color: "neutral", buttonStyle: "plain", size: "inset-sm", sizing: "square" }),
					"ui:-m-px ui:size-(--_ui-chip-h) ui:rounded-sm ui:text-current",
				],
			},
		],
		sample: `<button class="ui-chip" aria-pressed="true">열린 것</button> <button class="ui-chip" aria-pressed="false">닫힌 것</button>
<span class="ui-chip ui-chip--info">회의록<button class="ui-chip__remove" aria-label="회의록 제거"><svg class="ui-icon ui-icon--sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M18 6 6 18M6 6l12 12"/></svg></button></span>`,
	},
	...(["alert", "banner"] as const).map((name): Recipe => {
		const action = (match: string): Axis => ({ values: ["action"], match: () => match });
		const withActions = `:has(> .ui-${name}__actions)`;
		return {
			name,
			elements: [
				{
					selector: `.ui-${name}`,
					axes: { color: own(name, STATUS), action: action(withActions) },
					classes: ({ color, action: hasAction }) => [
						alertCva({ color: (color as Status) ?? "default" }),
						hasAction !== undefined && "ui:flex-wrap",
						name === "banner" && "ui:w-full ui:rounded-none",
					],
				},
				{
					selector: `.ui-${name}__icon`,
					axes: { action: action(`${withActions} > *`) },
					classes: ({ action: hasAction }) => alertLineCva({ action: hasAction !== undefined }),
				},
				{
					selector: `.ui-${name}__body`,
					axes: { action: action(`${withActions} > *`) },
					classes: ({ action: hasAction }) => [
						alertTextCva({ action: hasAction !== undefined }),
						hasAction !== undefined && "ui:basis-48",
					],
				},
				{ selector: `.ui-${name}__title`, classes: () => "ui:font-semibold" },
				{
					selector: `.ui-${name}__actions`,
					classes: () => "ui:ms-auto ui:flex ui:shrink-0 ui:items-center ui:gap-2",
				},
			],
			sample: `<div class="ui-${name} ui-${name}--danger" role="alert">
	<div class="ui-${name}__body">목록을 불러오지 못했어요.</div>
	<div class="ui-${name}__actions"><button class="ui-button ui-button--sm">다시 시도</button></div>
</div>`,
		};
	}),
	{
		name: "card",
		elements: [
			{
				selector: ".ui-card",
				axes: {
					look: own("card", ["filled"]),
					link: { values: ["link"], match: () => ":is(a)" },
				},
				classes: ({ look, link }) => [
					cardCva({ variant: look === "filled" ? "filled" : "outlined" }),
					link !== undefined && cardLinkCva(),
				],
			},
			...(
				[
					["header", cardHeaderCva()],
					["body", cardBodyCva()],
					["footer", cardFooterCva()],
				] as const
			).map(([part, classes]) => ({
				selector: `.ui-card__${part}`,
				// 앞 칸과 이어지면 위 여백을 겹치지 않는다. 부품은 `data-card-slot` 으로 안다.
				axes: { follows: { values: ["follows"], match: () => "[class*='ui-card__'] + *" } },
				classes: ({ follows }: Chosen) => [classes, follows !== undefined && "ui:pt-0"],
			})),
			{ selector: ".ui-card__end", classes: () => "ui:ms-auto" },
		],
		sample: `<div class="ui-card">
	<div class="ui-card__header">이번 달<span class="ui-card__end"><span class="ui-badge ui-badge--success">정상</span></span></div>
	<div class="ui-card__body">₩12,400,000</div>
	<div class="ui-card__footer"><button class="ui-button">자세히</button></div>
</div>`,
	},
	{
		name: "table",
		elements: [
			{ selector: ".ui-table", classes: () => TABLE_CONTAINER_BASE },
			{ selector: child(".ui-table", "table"), classes: () => TABLE_BASE },
			{
				selector: inside(".ui-table", "thead th"),
				axes: { align: { values: ["num"], match: () => ".ui-table__num" } },
				classes: ({ align }) => [
					// 누를 수 없는 머리글이 올릴 때 바뀌면 눌러도 될 것처럼 보인다.
					without(headerCellCva(), "ui:hovered:overlay-hover"),
					ALIGN_CLASS[align === undefined ? "start" : "end"],
				],
			},
			{
				selector: inside(".ui-table", "tbody > tr"),
				axes: {
					striped: fromAncestor("table", ["striped"]),
					// 고를 수 있는 줄만 올렸을 때 바뀐다.
					selectable: { values: ["selectable"], match: () => "[aria-selected]" },
				},
				classes: ({ striped, selectable }) => [
					without(rowCva({ selected: false, striped: striped !== undefined }), "ui:hovered:overlay-hover"),
					selectable !== undefined && [
						"ui:hovered:overlay-hover ui:isselected:bg-accent-soft ui:isselected:overlay-none ui:forced-colors:isselected:bg-[Highlight]",
					],
				],
			},
			{
				selector: inside(".ui-table", "tbody td, tbody th"),
				axes: {
					align: { values: ["num"], match: () => ".ui-table__num" },
					empty: { values: ["empty"], match: () => ".ui-table__empty" },
					top: fromAncestor("table", ["top"]),
					nowrap: { values: ["nowrap"], match: () => ".ui-table__nowrap" },
					wide: { values: ["wide"], match: () => ".ui-table__wide" },
				},
				classes: ({ align, empty, top, nowrap, wide }) => [
					bodyCellCva({ top: top !== undefined, nowrap: nowrap !== undefined, wide: wide !== undefined }),
					ALIGN_CLASS[align === undefined ? "start" : "end"],
					// React 판은 칸 안에 상자를 하나 더 두고, 여기서는 칸 자신이 그 상자다.
					empty !== undefined && without(tableEmptyCva(), "ui:block"),
				],
			},
		],
		sample: `<div class="ui-table"><table>
	<thead><tr><th scope="col">이름</th><th scope="col">상태</th><th scope="col" class="ui-table__num">메시지</th></tr></thead>
	<tbody>
		<tr><td>주간 회의</td><td><span class="ui-badge ui-badge--success">완료</span></td><td class="ui-table__num">1,204</td></tr>
		<tr aria-selected="true"><td>디자인 검토</td><td><span class="ui-badge ui-badge--warn">대기 중</span></td><td class="ui-table__num">86</td></tr>
	</tbody>
</table></div>
<div class="ui-table"><table>
	<thead><tr><th scope="col">이름</th><th scope="col">상태</th></tr></thead>
	<tbody><tr><td class="ui-table__empty" colspan="2">아직 세션이 없어요.</td></tr></tbody>
</table></div>
<div class="ui-table ui-table--top"><table>
	<thead><tr><th scope="col">시작</th><th scope="col">상태</th><th scope="col">오류</th></tr></thead>
	<tbody><tr><td class="ui-table__nowrap">2026-12-22 14:30</td><td><span class="ui-badge ui-badge--danger">실패</span></td><td class="ui-table__wide"><pre class="ui-code ui-code--plain">timeout · 응답을 기다리다 끊겼어요
2번째 시도</pre></td></tr></tbody>
</table></div>`,
	},
	{
		name: "list",
		elements: [
			{
				selector: ".ui-list",
				axes: { divider: own("list", ["divided"]) },
				classes: ({ divider }) => listCva({ divider: divider !== undefined }),
			},
			{ selector: child(".ui-list", "li"), classes: () => listItemCva() },
			{
				selector: ".ui-list__item",
				axes: {
					size: fromAncestor("list", ["sm"]),
					press: { values: ["press"], match: () => ":is(a, button)" },
				},
				classes: ({ size, press }) => [
					listRowCva({ interactive: press !== undefined }),
					LIST_SIZE_TOKENS[(size as Size) ?? "md"].row,
					press !== undefined && HOVER_ITEM,
					SELECTED_STATE,
					"ui:isdisabled:cursor-default ui:isdisabled:text-disabled-fg ui:isdisabled:overlay-none",
				],
			},
			{ selector: ".ui-list__text", classes: () => listTextCva() },
			{ selector: ".ui-list__title", classes: () => listTitleCva() },
			{
				selector: ".ui-list__description",
				axes: { disabled: { values: ["disabled"], match: () => ':is(:disabled, [aria-disabled="true"]) *' } },
				classes: ({ disabled }) => listDescriptionCva({ disabled: disabled !== undefined }),
			},
		],
		sample: `<ul class="ui-list">
	<li><a class="ui-list__item" href="#" aria-current="page"><span class="ui-list__text"><span class="ui-list__title">세션</span></span></a></li>
	<li><a class="ui-list__item" href="#"><span class="ui-list__text"><span class="ui-list__title">파일</span><span class="ui-list__description">42개, 3분 전</span></span></a></li>
</ul>`,
	},
	{
		name: "description-list",
		elements: [
			{
				selector: ".ui-description-list",
				axes: {
					layout: own("description-list", ["vertical"]),
					divider: own("description-list", ["divided"]),
				},
				classes: ({ layout, divider }) =>
					descriptionListCva({
						layout: layout === undefined ? "horizontal" : "vertical",
						divider: divider !== undefined,
					}),
			},
			{
				selector: child(".ui-description-list", "div"),
				axes: { layout: fromParent("description-list", ["vertical"]) },
				classes: ({ layout }) => [
					descriptionItemCva({ layout: layout === undefined ? "horizontal" : "vertical" }),
					"ui:gap-x-(--ui-gap) ui:py-(--_ui-cell-py)",
				],
			},
			{ selector: inside(".ui-description-list", "dt"), classes: () => "ui:text-base ui:text-muted" },
			{ selector: inside(".ui-description-list", "dd"), classes: () => "ui:m-0 ui:min-w-0 ui:text-base ui:text-fg" },
		],
		sample: `<dl class="ui-description-list ui-description-list--divided">
	<div><dt>만든 사람</dt><dd>김하늘</dd></div>
	<div><dt>크기</dt><dd>1.2MB</dd></div>
</dl>`,
	},
	{
		name: "empty",
		elements: [
			{
				selector: ".ui-empty",
				axes: { size: own("empty", ["sm"]) },
				classes: ({ size }) => emptyStateCva({ size: (size as Size) ?? "md", variant: "plain" }),
			},
			{
				selector: ".ui-empty__title",
				axes: { size: fromParent("empty", ["sm"]) },
				classes: ({ size }) => emptyStateTitleCva({ size: (size as Size) ?? "md" }),
			},
			{
				selector: ".ui-empty__description",
				axes: { size: fromParent("empty", ["sm"]) },
				classes: ({ size }) => emptyStateDescriptionCva({ size: (size as Size) ?? "md" }),
			},
			{ selector: ".ui-empty__actions", classes: () => emptyStateActionsCva() },
		],
		sample: `<div class="ui-empty ui-empty--sm">
	<div class="ui-empty__title">비어 있어요</div>
	<div class="ui-empty__description">아직 파일이 없어요.</div>
	<div class="ui-empty__actions"><button class="ui-button ui-button--primary">만들기</button></div>
</div>`,
	},
	{
		name: "spinner",
		elements: [{ selector: ".ui-spinner", classes: () => SPINNER }],
		sample: `<span class="ui-spinner" role="status" aria-label="불러오는 중"></span>`,
	},
	{
		name: "meter",
		elements: [
			{
				selector: ".ui-meter",
				axes: { native: { values: ["native"], match: () => ":is(progress)" }, color: own("meter", STATUS) },
				classes: ({ native, color }) => [
					progressTrackCva(),
					native !== undefined && [
						NATIVE_PROGRESS,
						nativeProgressBar(color === undefined ? "accent" : `${color}-text`),
					],
				],
			},
			{
				selector: child(".ui-meter", "div, span"),
				axes: { color: fromParent("meter", STATUS) },
				classes: ({ color }) => ["ui:block", progressBarCva({ color: (color as Status) ?? "primary" })],
			},
		],
		sample: `<progress class="ui-meter" aria-label="올리는 중" value="64" max="100"></progress>
<progress class="ui-meter ui-meter--danger" aria-label="저장 공간" value="92" max="100"></progress>`,
	},
	{
		name: "kbd",
		elements: [{ selector: ".ui-kbd", classes: () => kbdKeyCva({ size: "md" }) }],
		sample: `<kbd class="ui-kbd">⌘</kbd> <kbd class="ui-kbd">K</kbd>`,
	},
	{
		name: "code",
		elements: [
			{
				selector: ".ui-code",
				axes: { block: { values: ["pre"], match: () => ":is(pre)" }, look: own("code", ["plain"]) },
				classes: ({ block, look }) =>
					block === undefined
						? codeCva({ size: "md", color: "default" })
						: codeBlockCva({ variant: look === undefined ? "box" : "plain" }),
			},
		],
		sample: `<code class="ui-code">pnpm test</code><pre class="ui-code">pnpm install
pnpm build</pre>
<pre class="ui-code ui-code--plain">표 칸이나 알림 안에 넣는
작은 글</pre>`,
	},
	{
		name: "dialog",
		elements: [
			{
				selector: ".ui-dialog",
				axes: { size: own("dialog", ["sm", "lg", "xl"]) },
				classes: ({ size }) => [
					without(dialogPanelCva({ size: (size ?? "md") as "md" }), "ui:flex"),
					DIALOG_DISPLAY,
					"ui:w-[calc(100%_-_32px)]",
				],
			},
			{ selector: ".ui-dialog__header", classes: () => modalHeaderCva() },
			{ selector: ".ui-dialog__title", classes: () => MODAL_TITLE },
			{ selector: ".ui-dialog__body", classes: () => [modalBodyCva(), DIALOG_BODY_EDGES] },
			{ selector: ".ui-dialog__footer", classes: () => modalFooterCva() },
		],
		sample: `<div class="ui-dialog ui-dialog--sm" role="alertdialog" aria-labelledby="dialog-title">
	<div class="ui-dialog__header"><h2 class="ui-dialog__title" id="dialog-title">「회의록」을 지울까요?</h2></div>
	<div class="ui-dialog__body">되돌릴 수 없어요.</div>
	<div class="ui-dialog__footer"><button class="ui-button">취소</button><button class="ui-button ui-button--danger-confirm">지우기</button></div>
</div>`,
	},
	{
		name: "details",
		elements: [
			{ selector: ".ui-details", classes: () => DETAILS },
			{ selector: child(".ui-details", "summary"), classes: () => DETAILS_SUMMARY },
			{ selector: ".ui-details__body", classes: () => DETAILS_BODY },
		],
		sample: `<details class="ui-details" open><summary>무엇이 바뀌나요?</summary><div class="ui-details__body">크기와 색이 한 규칙을 따라요.</div></details>`,
	},
	{
		name: "settings",
		elements: [
			{ selector: ".ui-settings", classes: () => SETTINGS_GROUP },
			{ selector: ".ui-settings__title", classes: () => SETTINGS_TITLE },
			{ selector: ".ui-settings__box", classes: () => SETTINGS_BOX },
			{ selector: ".ui-settings__row", classes: () => SETTINGS_ROW },
			{ selector: ".ui-settings__text", classes: () => SETTINGS_TEXT },
			{ selector: ".ui-settings__label", classes: () => SETTINGS_LABEL },
			{ selector: ".ui-settings__description", classes: () => SETTINGS_DESCRIPTION },
			{ selector: ".ui-settings__control", classes: () => SETTINGS_CONTROL },
			{ selector: ".ui-settings__error", classes: () => SETTINGS_ERROR },
		],
		sample: `<section class="ui-settings" aria-labelledby="settings-title">
	<div class="ui-settings__title" id="settings-title">입력</div>
	<div class="ui-settings__box">
		<div class="ui-settings__row">
			<div class="ui-settings__text"><label class="ui-settings__label" for="autosave">자동 저장</label><div class="ui-settings__description">멈추면 바로 저장해요.</div></div>
			<div class="ui-settings__control"><label class="ui-switch"><input type="checkbox" role="switch" id="autosave" checked></label></div>
		</div>
	</div>
</section>`,
	},
	{
		name: "toast",
		elements: [
			{
				selector: ".ui-toast",
				axes: { color: own("toast", STATUS) },
				classes: ({ color }) => toastCva({ color: (color as Status) ?? "default" }),
			},
			{ selector: ".ui-toast__body", classes: () => "ui:min-w-0 ui:flex-1" },
			{ selector: ".ui-toast__title", classes: () => toastTitleCva() },
			{
				selector: ".ui-toast__description",
				axes: { color: fromAncestor("toast", STATUS) },
				classes: ({ color }) => toastDescriptionCva({ color: (color as Status) ?? "default" }),
			},
		],
		sample: `<div class="ui-toast ui-toast--success" role="status"><div class="ui-toast__body"><span class="ui-toast__title">저장했어요</span></div></div>`,
	},
	{
		name: "icon",
		elements: [
			{
				selector: ".ui-icon",
				axes: { size: own("icon", ["sm"]) },
				classes: ({ size }) => [ICON, size === "sm" && "ui:size-(--ui-icon-sm)"],
			},
		],
		sample: `<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true"><path d="M5 12h14M12 5v14"/></svg>`,
	},
	{
		name: "heading",
		elements: [
			{
				selector: ".ui-heading",
				axes: { size: own("heading", ["title"]) },
				classes: ({ size }) => headingCva({ size: size === undefined ? "sm" : "title", color: "default" }),
			},
		],
		sample: `<h1 class="ui-heading">프로젝트</h1>
<h2 class="ui-heading ui-heading--title">최근 실행</h2>`,
	},
	{
		name: "stack",
		elements: [
			{ selector: ".ui-stack", classes: () => STACK },
			{ selector: child(".ui-stack", "*"), classes: () => "ui:m-0", layoutOnly: true },
			// 격자는 칸을 늘린다. 단추와 글 크기의 부품은 제 폭을 지킨다.
			{
				selector: child(".ui-stack", ".ui-button, .ui-badge, .ui-chip, .ui-link, .ui-kbd, code"),
				classes: () => "ui:justify-self-start",
				layoutOnly: true,
			},
		],
		sample: `<div class="ui-stack">
	<h2 class="ui-heading ui-heading--title">수동 재수집</h2>
	<p class="ui-muted">기준일을 고르면 그날 것을 다시 받아요.</p>
	<button class="ui-button ui-button--primary">요청</button>
</div>`,
	},
	{
		name: "muted",
		elements: [{ selector: ".ui-muted", classes: () => MUTED }],
		sample: `<span class="ui-muted">3분 전</span>`,
	},
];

export { RECIPES };
export type { Axis, Chosen, CssElement, Recipe };
