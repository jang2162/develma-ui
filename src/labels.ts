import { createContext, use, useState } from "react";

/**
 * 부품이 스스로 적는 글. 화면에 보이거나 낭독기가 읽는다.
 *
 * 앱은 `UIProvider` 의 `labels` 로 한곳에서 바꾼다. 부품에 준 prop(`closeLabel`)이 늘 먼저다. 날짜 부품의 달 이름과 검증 글은 react-aria 의
 * 것이라 여기 없다(`I18nProvider`).
 */
type UILabels = {
	/** 닫기 단추: `Dialog`, `Drawer`, `Alert`, 토스트 */
	close: string;
	/** `ConfirmDialog` 의 확인 단추. 앱은 `confirmLabel` 로 하는 일을 적는다: 「삭제」 */
	confirm: string;
	/** `ConfirmDialog` 와 진행 중인 토스트의 취소 단추 */
	cancel: string;
	/** `ConfirmDialog` 의 일이 까닭 없이 실패했을 때 */
	actionFailed: string;
	/** `toast.undo` 의 단추 */
	undo: string;
	/** 토스트 자리의 이름 */
	notifications: string;
	/** `Dialog isMaximizable` 의 키우는 단추 */
	maximize: string;
	/** `Spinner`, 진행 중인 단추 */
	loading: string;

	/** `CopyButton`, `CopyField` */
	copy: string;
	copied: string;
	copyFailed: string;
	/** 값이 옆에 보이는 `CopyField` 에서 */
	copyFieldFailed: string;

	/** 항목 하나를 빼는 단추: `Chip`, `FileUpload`. 이름을 모르면 `undefined` 다. */
	remove: (name: string | undefined) => string;
	/** `TagInput`. 앞의 둘은 낭독기가 읽고, 셋째는 같은 값을 또 넣었을 때 보인다. */
	tagAdded: (name: string) => string;
	tagRemoved: (name: string) => string;
	tagDuplicate: string;
	/** `EditableText` 의 고치는 단추 */
	rename: string;
	/** `Tree` 의 줄을 펴고 접는 단추 */
	expand: string;
	collapse: string;
	/** `SplitButton` 의 메뉴 단추 */
	moreActions: (action: string) => string;
	/** `ContextMenu`, `ContextMenuPopup` */
	contextMenu: string;

	/** `CommandPalette` */
	commandPalette: string;
	commandSearch: string;
	commandPlaceholder: string;
	commandEmpty: string;

	/** `DocTabList` */
	closeTab: (name: string) => string;
	unsaved: string;
	reorderTabs: string;

	/** `SearchInput` */
	clearSearch: string;
	/** `PasswordInput` */
	showPassword: string;
	hidePassword: string;
	/** `NumberInput` 의 두 단추 */
	increase: string;
	decrease: string;
	/** `PinInput` 의 칸. 첫 칸이 1 이다. */
	pinCell: (position: number) => string;
	/** `Slider` 의 두 손잡이 */
	rangeStart: string;
	rangeEnd: string;
	/** `DatePicker`, `TimeInput` 이 폼을 막은 까닭 */
	dateIncomplete: string;
	dateImpossible: string;
	timeIncomplete: string;
	dayPeriodMissing: string;
	/** `ColorPicker` */
	colorPalette: string;
	hexColor: string;
	pickColor: string;
	/** `ColorPicker` 의 기본 팔레트 여덟 색의 이름 */
	paletteColors: readonly string[];
	/** `FileUpload` */
	dropFiles: string;
	/** `ShortcutInput` */
	shortcutEmpty: string;
	shortcutRecording: string;
	clearShortcut: string;
	/** 낭독기가 건너뛰는 키의 이름. 준 것만 바뀐다. */
	keyNames: Readonly<Record<string, string>>;

	/** `SettingsRow` */
	saved: string;
	changed: string;
	reset: string;

	/** 자리의 이름: `SidebarNav`, `StatusBar`, `Anchor`, `Breadcrumb`, `Pagination`, `Steps` */
	mainMenu: string;
	statusBar: string;
	tableOfContents: string;
	breadcrumb: string;
	pagination: string;
	steps: string;
	/** `Breadcrumb` 의 접힌 자리를 펴는 단추 */
	expandBreadcrumb: string;
	/** `Pagination` */
	firstPage: string;
	previousPage: string;
	nextPage: string;
	lastPage: string;
	/** 좁아서 「5/10」 만 보일 때 낭독기가 읽는 글 */
	currentPage: (page: number, count: number) => string;
	previous: string;
	next: string;
	totalItems: (total: number) => string;

	/** `DiffView` */
	diffAdded: string;
	diffRemoved: string;
	diffUnchanged: string;
	diffEmpty: string;
	/** 접은 줄을 펼치고, 다시 접는다. */
	diffMore: (count: number) => string;
	diffLess: (count: number) => string;

	/** `Stat` 의 오르내림 */
	trendUp: string;
	trendDown: string;
	trendFlat: string;
	/** `Meter` 의 구간 */
	meterOptimal: string;
	meterSuboptimal: string;
	meterPoor: string;
	/** 이름을 안 준 `Meter` 와 `Progress` */
	meter: string;
	progress: string;
	/** `AvatarGroup` 에서 넘친 수 */
	otherPeople: (count: number) => string;
	/** `ResizeHandle` 의 값 */
	pixels: (size: number) => string;
	/** `Link external` 뒤에 낭독기만 읽는 글 */
	opensInNewWindow: string;

	/** `RelativeTime` */
	justNow: string;
	minutesAgo: (minutes: number) => string;
	hoursAgo: (hours: number) => string;
	daysAgo: (days: number) => string;
	/** `RelativeTime` 이 때를 적는 꼴: 「오후 4:47」, 「12월 31일」, 「2026. 12. 31.」 */
	timeOfDay: (date: Date) => string;
	monthDay: (date: Date) => string;
	yearMonthDay: (date: Date) => string;
	/** `RelativeTime` 에 마우스를 올리면 보이는 정확한 때 */
	exactTime: (date: Date) => string;

	/** `ApprovalRequest` 의 단추 */
	allow: string;
	deny: string;
	/** 얼마나 위험한가. 그림 대신 낭독기가 읽는다 */
	approvalSeverity: (color: "info" | "warn" | "danger") => string;
	/** 답한 뒤의 결과 */
	approvalAllowed: string;
	approvalDenied: string;
	approvalExpired: string;
	approvalCancelled: string;
	approvalTooLate: string;
	/** 답할 수 있는 시간이 얼마나 남았나 */
	timeLeft: (seconds: number) => string;
	/** 긴 명령의 접힌 가운데. 한 줄이 길면 줄이 아니라 글자로 센다 */
	commandMore: (count: number, unit: "lines" | "letters") => string;
	commandLess: (count: number, unit: "lines" | "letters") => string;
	commandFolded: (count: number, unit: "lines" | "letters") => string;
	/** 앱이 자른 명령 */
	commandCut: string;
	commandShowAll: string;
	commandShowLess: string;
};

// `Intl` 로 적지 않는다. 서버의 Node 와 브라우저가 빈칸을 다른 글자로 넣으면 이어받을 때 어긋난다.
const timeOfDay = (date: Date): string => {
	const hours = date.getHours();
	return `${hours < 12 ? "오전" : "오후"} ${hours % 12 || 12}:${String(date.getMinutes()).padStart(2, "0")}`;
};
const monthDay = (date: Date): string => `${date.getMonth() + 1}월 ${date.getDate()}일`;

/** 큰 단위 둘만 적는다: 「6일 23시간 남음」, 「8분 29초 남음」. 초를 세는 동안에는 0 도 적어 폭이 덜 흔들린다. */
const timeLeft = (seconds: number): string => {
	const days = Math.floor(seconds / 86_400);
	const hours = Math.floor(seconds / 3600) % 24;
	const minutes = Math.floor(seconds / 60) % 60;
	if (days > 0) return `${days}일${hours > 0 ? ` ${hours}시간` : ""} 남음`;
	if (hours > 0) return `${hours}시간${minutes > 0 ? ` ${minutes}분` : ""} 남음`;
	return `${minutes > 0 ? `${minutes}분 ` : ""}${seconds % 60}초 남음`;
};
const amount = (count: number, unit: "lines" | "letters"): string =>
	`${count.toLocaleString("ko-KR")}${unit === "lines" ? "줄" : "자"}`;

const DEFAULT_LABELS: UILabels = {
	close: "닫기",
	confirm: "확인",
	cancel: "취소",
	actionFailed: "처리하지 못했습니다. 잠시 후 다시 시도하세요.",
	undo: "되돌리기",
	notifications: "알림",
	maximize: "크게 보기",
	loading: "불러오는 중",
	copy: "복사",
	copied: "복사됨",
	copyFailed: "복사하지 못했습니다",
	copyFieldFailed: "복사하지 못했습니다. 선택된 값을 직접 복사하세요.",
	remove: (name) => (name === undefined ? "제거" : `${name} 제거`),
	tagAdded: (name) => `${name} 추가됨`,
	tagRemoved: (name) => `${name} 제거됨`,
	tagDuplicate: "이미 추가했습니다",
	rename: "이름 바꾸기",
	expand: "펼치기",
	collapse: "접기",
	moreActions: (action) => `${action} 메뉴`,
	contextMenu: "컨텍스트 메뉴",
	commandPalette: "명령 팔레트",
	commandSearch: "명령 검색",
	commandPlaceholder: "명령 검색…",
	commandEmpty: "검색 결과가 없습니다",
	closeTab: (name) => `${name} 닫기`,
	unsaved: "저장 안 됨",
	reorderTabs: "순서를 바꾸려면 Alt(Option)+Enter를 누르세요.",
	clearSearch: "검색어 지우기",
	showPassword: "비밀번호 표시",
	hidePassword: "비밀번호 숨기기",
	increase: "증가",
	decrease: "감소",
	pinCell: (position) => `${position}번째 자리`,
	rangeStart: "최솟값",
	rangeEnd: "최댓값",
	dateIncomplete: "날짜를 끝까지 입력하세요.",
	dateImpossible: "없는 날짜입니다. 다시 확인하세요.",
	timeIncomplete: "시각을 끝까지 입력하세요.",
	dayPeriodMissing: "오전이나 오후를 선택하세요.",
	colorPalette: "색상 팔레트",
	hexColor: "HEX 색상 값",
	pickColor: "색 직접 선택",
	paletteColors: ["먹색", "회색", "빨강", "주황", "노랑", "초록", "파랑", "보라"],
	dropFiles: "눌러서 파일을 선택하거나 끌어다 놓으세요",
	shortcutEmpty: "없음",
	shortcutRecording: "키를 누르세요 (Esc 취소)",
	clearShortcut: "단축키 지우기",
	keyNames: {
		"↑": "위쪽 화살표",
		"↓": "아래쪽 화살표",
		"←": "왼쪽 화살표",
		"→": "오른쪽 화살표",
		"`": "백틱",
		"\\": "역슬래시",
		"[": "여는 대괄호",
		"]": "닫는 대괄호",
		",": "쉼표",
		"=": "등호",
		"-": "빼기",
		".": "마침표",
		"'": "작은따옴표",
		";": "세미콜론",
		"/": "슬래시",
	},
	saved: "저장됨",
	changed: "변경됨",
	reset: "기본값으로",
	mainMenu: "주 메뉴",
	statusBar: "상태 표시줄",
	tableOfContents: "목차",
	breadcrumb: "현재 위치",
	pagination: "페이지 이동",
	steps: "단계",
	expandBreadcrumb: "생략된 경로 펼치기",
	firstPage: "처음 페이지",
	previousPage: "이전 페이지",
	nextPage: "다음 페이지",
	lastPage: "마지막 페이지",
	currentPage: (page, count) => `${count}페이지 중 ${page}페이지`,
	previous: "이전",
	next: "다음",
	totalItems: (total) => `전체 ${total.toLocaleString("ko-KR")}건`,
	diffAdded: "추가",
	diffRemoved: "삭제",
	diffUnchanged: "변경 없음",
	diffEmpty: "변경 사항이 없습니다",
	diffMore: (count) => `나머지 ${count}줄 보기`,
	diffLess: (count) => `${count}줄 접기`,
	trendUp: "증가",
	trendDown: "감소",
	trendFlat: "변동 없음",
	meterOptimal: "정상 범위",
	meterSuboptimal: "주의 범위",
	meterPoor: "위험 범위",
	meter: "측정값",
	progress: "진행률",
	otherPeople: (count) => `외 ${count}명`,
	pixels: (size) => `${size}픽셀`,
	opensInNewWindow: "(새 창에서 열림)",
	justNow: "방금",
	minutesAgo: (minutes) => `${minutes}분 전`,
	hoursAgo: (hours) => `${hours}시간 전`,
	daysAgo: (days) => `${days}일 전`,
	timeOfDay,
	monthDay,
	yearMonthDay: (date) => `${date.getFullYear()}. ${date.getMonth() + 1}. ${date.getDate()}.`,
	exactTime: (date) => `${date.getFullYear()}년 ${monthDay(date)} ${timeOfDay(date)}`,
	allow: "허용",
	deny: "거부",
	approvalSeverity: (color) => ({ info: "정보", warn: "주의", danger: "위험" })[color],
	approvalAllowed: "허용함",
	approvalDenied: "거부함",
	approvalExpired: "만료됨",
	approvalCancelled: "취소됨",
	approvalTooLate: "시간이 지나 답할 수 없습니다.",
	timeLeft,
	commandMore: (count, unit) => `가운데 ${amount(count, unit)} 보기`,
	commandLess: (count, unit) => `가운데 ${amount(count, unit)} 접기`,
	commandFolded: (count, unit) => `가운데 ${amount(count, unit)}${unit === "lines" ? "이" : "가"} 접혀 있습니다.`,
	commandCut: "일부만 보입니다.",
	commandShowAll: "전체 보기",
	commandShowLess: "전체 접기",
};

const LabelsContext = createContext<UILabels>(DEFAULT_LABELS);

/** 부품이 쓸 글 */
const useLabels = (): UILabels => use(LabelsContext);

const isSame = (a: object, b: object): boolean => {
	const [left, right] = [a, b] as Record<string, unknown>[];
	const keys = Object.keys(left!);
	return keys.length === Object.keys(right!).length && keys.every((key) => Object.is(left![key], right![key]));
};

/** 바깥의 글에 앱이 준 것을 얹는다. 앱이 그릴 때마다 새 객체를 줘도 내용이 같으면 앞의 것을 쓴다. */
const useMergedLabels = (given: Partial<UILabels> | undefined): UILabels => {
	const inherited = useLabels();
	const merged =
		given === undefined
			? inherited
			: {
					...inherited,
					// `undefined` 를 준 것은 안 준 것이다.
					...(Object.fromEntries(
						Object.entries(given).filter(([, value]) => value !== undefined),
					) as Partial<UILabels>),
					keyNames: given.keyNames ? { ...inherited.keyNames, ...given.keyNames } : inherited.keyNames,
				};
	const [kept, setKept] = useState(merged);
	const isKept =
		kept === merged ||
		(isSame({ ...kept, keyNames: null }, { ...merged, keyNames: null }) && isSame(kept.keyNames, merged.keyNames));
	if (!isKept) setKept(merged);
	return isKept ? kept : merged;
};

export { LabelsContext, useLabels, useMergedLabels };
export type { UILabels };
