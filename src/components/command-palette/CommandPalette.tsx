import { createContext, type ReactNode, useContext, useEffect, useMemo } from "react";
import {
	type Key,
	Autocomplete,
	AutocompleteStateContext,
	Dialog as AriaDialog,
	Input as AriaInput,
	Menu as AriaMenu,
	MenuItem as AriaMenuItem,
	MenuSection as AriaMenuSection,
	Modal as AriaModal,
	ModalOverlay as AriaModalOverlay,
	TextField as AriaTextField,
	FieldInputContext,
	Header,
	SelectableCollectionContext,
	useFilter,
} from "react-aria-components";

import type { COLOR } from "../../constant.ts";
import { IconSizeContext } from "../../contexts.ts";
import { HideOutside } from "../../hide-outside.tsx";
import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { useLabels } from "../../labels.ts";
import { isMacPlatform } from "../../platform.ts";
import { ComposingEscape } from "../../primitives/ComposingEscape.tsx";
import { TOUCH_INPUT_TEXT } from "../../primitives/input-shell.styles.ts";
import { InsetIconButton } from "../../primitives/InsetIconButton.tsx";
import { menuSectionLabelCva } from "../../primitives/menu/menu.styles.ts";
import { OverlayEscape } from "../../primitives/OverlayEscape.tsx";
import { Spinner } from "../../primitives/Spinner.tsx";
import { Kbd } from "../../primitives/typography/Kbd.tsx";
import { twMerge } from "../../tw.ts";
import { useScopeAttributes } from "../../UIScope.tsx";
import { hasContent } from "../../utils.ts";
import {
	commandItemCva,
	commandPaletteInputRowCva,
	commandPaletteListCva,
	commandPaletteOverlayCva,
	commandPalettePanelCva,
} from "./command-palette.styles.ts";
import { KeepPick, PickContext, usePick } from "./keep-pick.ts";

/**
 * 팔레트가 자식 `CommandItem` 에게 "실행 후 닫기"를 전달하는 통로.
 * `CommandItem` 은 `AriaMenuItem` 의 `onAction` 안에서 이 `close` 를 호출해 `onOpenChange(false)` 를
 * 요청한다 — 클릭·Enter 두 실행 경로 모두 `onAction` 을 지나므로 한 곳만 감싸면 된다.
 * 모듈 밖으로 내보내지 않는다(공개 API 는 컴포지션 3종뿐).
 */
const CommandPaletteContext = createContext<{ close: () => void }>({ close: () => {} });

/**
 * "mod+k" 같은 단축키 문자열이 keydown 이벤트와 일치하는지 판정한다.
 * `mod` 는 mac 에서 ⌘(metaKey), 그 외에서 Ctrl(ctrlKey). 나머지 수식어(ctrl/meta/shift/alt)는 그대로.
 * 지정하지 않은 수식어가 눌려 있으면 불일치로 본다(정확 매칭).
 */
const matchesShortcut = (event: KeyboardEvent, shortcut: string): boolean => {
	const parts = shortcut
		.toLowerCase()
		.split("+")
		.map((part) => part.trim())
		.filter(Boolean);
	if (parts.length === 0) return false;

	const key = parts[parts.length - 1];
	const modifiers = new Set(parts.slice(0, -1));
	const mac = isMacPlatform();
	const wantMeta = modifiers.has("meta") || (modifiers.has("mod") && mac);
	const wantCtrl = modifiers.has("ctrl") || (modifiers.has("mod") && !mac);

	return (
		event.key.toLowerCase() === key &&
		event.metaKey === wantMeta &&
		event.ctrlKey === wantCtrl &&
		event.shiftKey === modifiers.has("shift") &&
		event.altKey === modifiers.has("alt")
	);
};

type CommandPaletteProps = {
	isOpen: boolean;
	onOpenChange: (isOpen: boolean) => void;

	/** ⌘K 전역 단축키. 기본 "mod+k"(mac ⌘ / 그 외 Ctrl). null 이면 내장 단축키 비활성. */
	shortcut?: string | null;

	/** 검색 입력 placeholder. 기본 "명령 검색…" */
	placeholder?: string;

	/** 무결과 표시. 기본 "검색 결과가 없습니다". */
	emptyState?: ReactNode;

	/** 입력한 글(제어). 안 주면 부품이 쥐고, 닫으면 비운다. 앱이 쥐면 비우는 것도 앱이 한다 */
	inputValue?: string;

	/** 입력한 글이 바뀔 때 */
	onInputChange?: (value: string) => void;

	/** `"none"` 이면 거르지 않는다. 앱이 정한 결과를 준 순서대로 보인다. 기본은 글이 든 항목만 보인다 */
	filter?: "contains" | "none";

	/** 글이 비어 있을 때 골라져 있을 항목의 `id`. 기본은 첫 항목이다. 글이 있으면 언제나 첫 결과다 */
	defaultFocusedKey?: Key;

	/** 입력칸 오른쪽 끝의 자리. 거르기 단추를 둔다 */
	inputEnd?: ReactNode;

	/** 결과를 불러오는 중. 입력칸 앞의 그림이 돌고, 아직 아무것도 없으면 목록에 그렇게 적는다 */
	isLoading?: boolean;

	/** 패널 className */
	className?: string;

	/** Dialog 접근명. 기본 "명령 팔레트" */
	"aria-label"?: string;

	/** CommandSection / CommandItem */
	children: ReactNode;
};

type CommandListProps = Pick<
	CommandPaletteProps,
	"placeholder" | "emptyState" | "defaultFocusedKey" | "inputEnd" | "isLoading" | "children"
>;

/**
 * 이 안의 메뉴와 입력은 찾기 창의 것이 아니다. react-aria 는 문맥으로 잇기 때문에, 두지 않으면 필터 메뉴의 항목이 찾는 글로 걸러져
 * 사라지고 방향키도 결과 목록으로 간다.
 */
const OutsideSearch = ({ children }: { children: ReactNode }) => (
	<SelectableCollectionContext value={null}>
		<FieldInputContext value={null}>
			<AutocompleteStateContext value={null}>{children}</AutocompleteStateContext>
		</FieldInputContext>
	</SelectableCollectionContext>
);

const CommandList = ({
	placeholder,
	emptyState,
	defaultFocusedKey,
	inputEnd,
	isLoading = false,
	children,
}: CommandListProps) => {
	const labels = useLabels();
	const { close } = useContext(CommandPaletteContext);
	const pick = usePick(defaultFocusedKey);

	return (
		<>
			<div className={commandPaletteInputRowCva()}>
				{isLoading ? (
					<Spinner decorative size="control" className="ui:shrink-0 ui:text-muted" />
				) : (
					<SystemIcon name="search" className="ui:shrink-0 ui:text-muted" size="control" />
				)}
				<AriaTextField aria-label={labels.commandSearch} className="ui:min-w-0 ui:flex-1">
					<AriaInput
						ref={pick.input}
						autoFocus
						placeholder={placeholder ?? labels.commandPlaceholder}
						className={`ui:h-[calc(var(--ui-h)_+_8px)] ui:w-full ui:text-base ui:outline-none ${TOUCH_INPUT_TEXT.md}`}
					/>
				</AriaTextField>
				{hasContent(inputEnd) ? (
					<OutsideSearch>
						<div className="ui:flex ui:shrink-0 ui:items-center ui:gap-1">{inputEnd}</div>
					</OutsideSearch>
				) : null}
				<span className="ui:-me-2 ui:hidden ui:shrink-0 ui:pointer-coarse:flex">
					<InsetIconButton label={labels.close} icon={<SystemIcon name="close" />} onPress={close} />
				</span>
			</div>

			<PickContext value={pick}>
				<AriaMenu
					className={commandPaletteListCva()}
					renderEmptyState={() => (
						<div className="ui:px-(--ui-px) ui:py-1.5 ui:text-base ui:text-muted">
							{isLoading ? labels.loading : emptyState === undefined ? labels.commandEmpty : emptyState}
						</div>
					)}
				>
					{children}
				</AriaMenu>
			</PickContext>
		</>
	);
};

const CommandPalette = ({
	isOpen,
	onOpenChange,
	shortcut = "mod+k",
	placeholder,
	emptyState,
	inputValue,
	onInputChange,
	filter = "contains",
	defaultFocusedKey,
	inputEnd,
	isLoading,
	className,
	"aria-label": ariaLabel,
	children,
}: CommandPaletteProps) => {
	const labels = useLabels();
	const { contains } = useFilter({ sensitivity: "base" });
	const scope = useScopeAttributes();

	// 내장 ⌘K — 컴포넌트는 상태를 소유하지 않고 토글을 "요청"만 한다(제어 전용).
	// 리스너는 마운트에 등록/언마운트에 정리하고, shortcut={null} 이면 미등록.
	useEffect(() => {
		if (shortcut === null) return;

		const handleKeyDown = (event: KeyboardEvent) => {
			if (matchesShortcut(event, shortcut)) {
				event.preventDefault();
				onOpenChange(!isOpen);
			}
		};

		document.addEventListener("keydown", handleKeyDown);
		return () => document.removeEventListener("keydown", handleKeyDown);
	}, [shortcut, isOpen, onOpenChange]);

	const contextValue = useMemo(() => ({ close: () => onOpenChange(false) }), [onOpenChange]);

	return (
		<AriaModalOverlay
			{...scope}
			isOpen={isOpen}
			onOpenChange={onOpenChange}
			isDismissable
			className={commandPaletteOverlayCva()}
		>
			<AriaModal className={twMerge(commandPalettePanelCva(), className)}>
				<AriaDialog
					aria-label={ariaLabel ?? labels.commandPalette}
					className="ui:flex ui:min-h-0 ui:flex-col ui:outline-none"
				>
					<HideOutside />
					<ComposingEscape />
					<OverlayEscape close={contextValue.close} withoutFocus />
					<CommandPaletteContext.Provider value={contextValue}>
						<Autocomplete
							filter={filter === "none" ? undefined : contains}
							inputValue={inputValue}
							onInputChange={onInputChange}
						>
							<CommandList {...{ placeholder, emptyState, defaultFocusedKey, inputEnd, isLoading }}>
								{children}
							</CommandList>
						</Autocomplete>
					</CommandPaletteContext.Provider>
				</AriaDialog>
			</AriaModal>
		</AriaModalOverlay>
	);
};

type CommandSectionProps = {
	/** 선택적 그룹 라벨 — RAC Header 로 렌더 */
	label?: ReactNode;

	children: ReactNode;

	className?: string;
};

const CommandSection = ({ label, children, className }: CommandSectionProps) => {
	return (
		<AriaMenuSection className={twMerge(className)}>
			{label !== undefined ? <Header className={menuSectionLabelCva()}>{label}</Header> : null}
			{children}
		</AriaMenuSection>
	);
};

type CommandItemProps = {
	/** 실행 콜백 (선택 시 호출 + 팔레트 닫힘) */
	onAction: () => void;

	/** 골라도 창을 닫지 않는다. 결과를 이어 붙이는 「더 보기」처럼 창 안에서 끝나는 일에 쓴다 */
	keepOpen?: boolean;

	/** 라벨(가시 텍스트 = 접근명) */
	children: ReactNode;

	/**
	 * 좌측 장식 아이콘. **항상 장식으로 취급된다** — 접근성 트리에서 제거된다.
	 * 의미를 담아야 하면 `children` 텍스트에 넣을 것(MenuItem 과 동일 계약).
	 */
	icon?: ReactNode;

	/** 둘째 줄. 흐리고 작다. 길면 두 줄까지 보인다 */
	description?: ReactNode;

	/** 줄 오른쪽 끝의 흐린 글: 어느 채널인지, 언제인지 */
	end?: ReactNode;

	/**
	 * 우측 단축키 힌트. 글리프/문자열을 넘긴다 — **`Kbd` 로 감싸는 것은 이 컴포넌트가 한다**
	 * (직접 감싸면 키캡이 이중으로 그려진다). 장식이라 접근명에 합류하지 않는다.
	 */
	shortcut?: ReactNode;

	/** 별칭 필터 매칭 ("config"→"설정"). 가시 라벨과 함께 textValue 로 합쳐 필터에 걸린다. */
	keywords?: readonly string[];

	isDisabled?: boolean;

	/** 텍스트·아이콘 색만(실행형 결). 기본 default(중립). */
	color?: "default" | COLOR;

	id?: Key;

	className?: string;
};

const CommandItem = ({
	onAction,
	keepOpen = false,
	children,
	icon,
	description,
	end,
	shortcut,
	keywords,
	isDisabled,
	color = "default",
	id,
	className,
}: CommandItemProps) => {
	const { close } = useContext(CommandPaletteContext);

	// 필터는 노드의 textValue 기반. 가시 라벨(문자열일 때) + keywords 를 합쳐 별칭까지 매칭시킨다.
	// keywords 가 없으면 undefined 로 두어 RAC 가 렌더 텍스트에서 textValue 를 추출하게 한다.
	// 단축키는 textValue 에 넣지 않는다(검색어가 아니다).
	const labelText = typeof children === "string" ? children : undefined;
	const textValue = keywords && keywords.length > 0 ? [labelText, ...keywords].filter(Boolean).join(" ") : labelText;

	return (
		<AriaMenuItem
			id={id}
			isDisabled={isDisabled}
			textValue={textValue}
			onAction={() => {
				onAction();
				if (!keepOpen) close();
			}}
			className={twMerge(commandItemCva({ color }), className)}
		>
			<KeepPick />
			<span className="ui:flex ui:min-w-0 ui:flex-1 ui:items-center ui:gap-2">
				{/*
				 * icon 슬롯 계약 — 무조건 장식(aria-hidden). MenuItem 과 동일한 슬롯 방어.
				 *
				 * 렌더 여부는 공용 `hasContent` 가 정한다 — `icon={권한 && <Icon/>}` 의 `false` 를
				 * `!== undefined` 로만 걸러내면 빈 래퍼가 flex 자식으로 끼어 `gap` 만큼 유령 간격이 된다.
				 */}
				{hasContent(icon) ? (
					<span aria-hidden="true" className="ui:flex ui:shrink-0 ui:items-center">
						<IconSizeContext value="control">{icon}</IconSizeContext>
					</span>
				) : null}
				{hasContent(description) ? (
					<span className="ui:flex ui:min-w-0 ui:flex-col">
						<span className="ui:line-clamp-2 ui:break-keep ui:wrap-anywhere">{children}</span>
						<span className="ui:line-clamp-2 ui:break-keep ui:wrap-anywhere ui:text-sub ui:text-muted">
							{description}
						</span>
					</span>
				) : (
					<span className="ui:truncate">{children}</span>
				)}
			</span>
			{hasContent(end) ? (
				<span className="ui:max-w-1/2 ui:shrink-0 ui:truncate ui:text-sub ui:text-muted">{end}</span>
			) : null}

			{/*
			 * 단축키 힌트 — "표시용" 이라 장식으로 처리(접근명 오염 방지).
			 *
			 * `Kbd` 는 **시각 표현만** 바꾼다: `<kbd>` 는 ARIA role 매핑이 없어 접근성 트리에
			 * 더해지는 정보가 0 이므로, 5-B 가 남긴 aria-hidden 결론(`aria-keyshortcuts` 는
			 * 팔레트 안에서 동작하지 않는 전역 힌트에 부정확)이 그대로 유효하다.
			 * size="sm" 은 밀도 보존용이다 — 기본 md(14px)를 쓰면 행이 커진다.
			 *
			 * 렌더 여부는 공용 `hasContent` 가 정한다. `Kbd` 는 키캡(테두리·배경·패딩)을 그리므로
			 * `shortcut={isMac && "⌘K"}` 의 `false` 를 흘리면 **빈 키캡 상자**가 보인다 — 텍스트
			 * 힌트였을 때보다 눈에 띄는 회귀다.
			 */}
			{hasContent(shortcut) ? (
				<span aria-hidden="true" className="ui:flex ui:shrink-0 ui:items-center">
					<Kbd size="sm">{shortcut}</Kbd>
				</span>
			) : null}
		</AriaMenuItem>
	);
};

export { CommandItem, CommandPalette, CommandSection };

export type { CommandItemProps, CommandPaletteProps, CommandSectionProps };
