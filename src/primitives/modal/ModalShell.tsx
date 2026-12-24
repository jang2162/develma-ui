import { type ReactNode, type RefObject, useEffect, useInsertionEffect, useRef, useState } from "react";
import { Dialog as AriaDialog, DialogTrigger, Heading, Modal, ModalOverlay } from "react-aria-components";

import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { useScopeAttributes } from "../../UIScope.tsx";
import { hasContent } from "../../utils.ts";
import { AfterClose } from "../after-close.tsx";
import { ComposingEscape } from "../ComposingEscape.tsx";
import { InsetIconButton } from "../InsetIconButton.tsx";
import {
	MODAL_HEADER_CONTROLS,
	MODAL_HEADER_END,
	MODAL_MAIN,
	MODAL_MAIN_BOX,
	MODAL_NAV,
	MODAL_TITLE,
	modalBodyCva,
	modalFooterCva,
	modalHeaderBoxCva,
	modalHeaderCva,
} from "./modal.styles.ts";

/** 슬롯을 값으로도, close 를 받는 함수로도 줄 수 있다 */
type ModalCloseRender<T> = T | ((opts: { close: () => void }) => T);

type ModalShellProps = {
	/** 제목 — <Heading slot="title"> 로 렌더되어 aria-labelledby 가 자동 배선된다 */
	title?: ReactNode;

	/** 본문. 함수면 { close } 를 받는다 */
	children: ModalCloseRender<ReactNode>;

	/** 하단 액션 영역. 함수면 { close } 를 받는다 */
	footer?: ModalCloseRender<ReactNode>;

	/** 머리의 제목 옆 도구. 좁으면 제목 아래로 내려간다 */
	headerEnd?: ReactNode;

	/** 본문 왼쪽의 목록. `<nav>` 안에 `List` 를 넣는다. 좁으면 본문 위로 간다. 본문과 따로 스크롤된다 */
	nav?: ReactNode;

	/** 본문의 여백을 없앤다. 그림이나 표가 창 끝까지 닿는다. 안에서 `flex-1` 을 주면 남은 높이를 채운다 */
	flush?: boolean;

	/** 트리거 요소 — 주면 DialogTrigger 로 감싼다 */
	trigger?: ReactNode;

	/** 제어 오픈 상태 */
	isOpen?: boolean;

	/** 비제어 초기 오픈 상태 */
	defaultOpen?: boolean;

	/** 오픈 상태 변경 콜백 */
	onOpenChange?: (isOpen: boolean) => void;

	/**
	 * 창이 화면에서 사라지고 포커스가 돌아간 뒤에 부른다. 다음 창을 열거나 다른 곳에 포커스를 줄 때 쓴다. 창을 통째로 치웠을 때도
	 * 부른다.
	 */
	onAfterClose?: () => void;

	/**
	 * 닫히기 직전에 부른다. `false` 를 돌려주면 닫지 않는다. 저장하지 않은 입력을 지킬 때 쓴다.
	 *
	 * 닫기 단추, Esc, 바깥 누르기, `close()` 가 모두 여기를 지난다. 앱이 `isOpen` 을 직접 내리는 것은 지나지 않는다.
	 */
	onRequestClose?: () => boolean | void;

	/**
	 * 닫힌 뒤 포커스가 언제나 갈 곳. 주지 않으면 열기 전 자리로 돌아간다. 닫을 때 읽는다.
	 *
	 * 앱이 닫으면서 effect 에서 이미 다른 곳에 포커스를 줬으면 옮기지 않는다.
	 */
	returnFocusRef?: RefObject<HTMLElement | null>;

	/**
	 * 창이 닫힐 때 열기 전 자리가 없으면 포커스가 갈 곳. 지운 항목의 단추로 연 창이면 화면 제목이나 목록을 준다.
	 *
	 * 닫힌 뒤에 목록을 다시 읽어 항목이 사라지는 화면에서는 `returnFocusRef` 를 쓴다. 닫힐 때는 아직 그 자리가 있다.
	 */
	fallbackFocusRef?: RefObject<HTMLElement | null>;

	/**
	 * 헤더의 닫기 버튼 표시.
	 * 주의: 기본값 `isDismissable=false` 라서 `showCloseButton={false}` 를 `footer` 없이 쓰면
	 * 마우스로 빠져나갈 방법이 없는 다이얼로그가 된다(Esc 만 가능). `isDismissable` 또는
	 * `footer` 의 닫기 액션 중 하나는 반드시 함께 제공하라.
	 */
	showCloseButton?: boolean;

	/** 헤더 닫기 단추의 접근명 */
	closeLabel?: string;

	/** 바깥 클릭으로 닫기 */
	isDismissable?: boolean;

	/** Esc 로 닫기 비활성화 */
	isKeyboardDismissDisabled?: boolean;

	/** 오버레이(스크림) className — 호출자의 cva 결과 */
	overlayClassName?: string;

	/** 패널 className — 호출자의 cva 결과 */
	panelClassName?: string;

	/** 닫기 단추 왼쪽에 둘 창의 단추 */
	controls?: ReactNode;

	/** 답을 꼭 받아야 하는 창이면 `alertdialog`. 설명을 `aria-describedby` 로 함께 이어 준다 */
	role?: "dialog" | "alertdialog";

	/** title 이 없을 때의 접근성 이름 */
	"aria-label"?: string;

	"aria-describedby"?: string;
};

const renderSlot = (slot: ModalCloseRender<ReactNode>, close: () => void): ReactNode =>
	typeof slot === "function" ? slot({ close }) : slot;

/** 창마다 열기 전 자리. 창에서 곧바로 다음 창을 열면 앞 창의 자리를 이어받는다 — 앞 창의 단추는 곧 사라진다. */
const openersOf = new WeakMap<Element, readonly HTMLElement[]>();

const DIALOG = '[role="dialog"], [role="alertdialog"]';

const focusedElement = (): HTMLElement | null => {
	const active = document.activeElement;
	return active instanceof HTMLElement && active !== document.body ? active : null;
};

/** 화면에 있어도 다른 창 뒤에 `inert` 로 있으면 포커스를 못 받는다. 옮겨 보고 정말 갔는지 돌려준다. */
const tryFocus = (element: HTMLElement | null | undefined): boolean => {
	element?.focus();
	return !!element && document.activeElement === element;
};

/**
 * 창이 사라진 뒤의 포커스. 열기 전 자리로 되돌리는 것은 react-aria 가 하고, 여기서는 그것이 못 하는 것만 한다:
 * 정해 준 자리로 보내기, 그 자리가 사라졌을 때, 창에서 창을 열었을 때.
 */
const ReturnFocus = ({ to, fallback }: Record<"to" | "fallback", RefObject<HTMLElement | null> | undefined>) => {
	const marker = useRef<HTMLSpanElement>(null);

	// 그리는 동안 읽는다. effect 에서는 안의 `autoFocus` 가 이미 포커스를 가져갔다.
	const [opener] = useState(focusedElement);

	const refs = useRef({ to, fallback });
	useEffect(() => {
		refs.current = { to, fallback };
	});

	useEffect(() => {
		const element = marker.current;
		const dialog = element?.closest(DIALOG);
		const before = opener?.closest(DIALOG);
		const openers = opener === null ? [] : [opener, ...((before && openersOf.get(before)) ?? [])];
		if (dialog) openersOf.set(dialog, openers);

		return () => {
			// 앱이 닫으면서 스스로 옮겼는가. react-aria 가 되돌리기(다음 그림) 전에 본다.
			let isMovedByApp = false;
			queueMicrotask(() => {
				const active = focusedElement();
				isMovedByApp = active !== null && active !== opener && !dialog?.contains(active);
			});
			requestAnimationFrame(() => {
				if (element?.isConnected || isMovedByApp) return;
				if (tryFocus(refs.current.to?.current) || focusedElement() !== null) return;
				[...openers, refs.current.fallback?.current].some(tryFocus);
			});
		};
	}, [opener]);

	return <span ref={marker} hidden />;
};

/**
 * 창 위에 띄운 창에서도 안의 `autoFocus` 가 듣게 한다.
 *
 * React 는 요소를 붙이면서 `autoFocus` 를 준다. 그때는 아래 창이 아직 포커스를 가두고 있어 곧바로 되가져가고, react-aria 는 안에
 * 포커스가 없다고 보고 창 자체에 준다. 어디에 주려 했는지 적어 두었다가 창이 자리를 잡은 뒤 다시 준다.
 */
const KeepAutoFocus = () => {
	const marker = useRef<HTMLSpanElement>(null);
	const wanted = useRef<HTMLElement | null>(null);

	// 요소가 붙고 `autoFocus` 가 불리기 전이다. `useLayoutEffect` 는 그 뒤라 늦다.
	useInsertionEffect(() => {
		const onFocusIn = (event: FocusEvent) => {
			const target = event.target as HTMLElement;
			const dialog = target.closest(DIALOG);
			if (dialog && dialog !== target && !dialog.contains(marker.current) && marker.current) return;
			if (dialog && dialog !== target) wanted.current ??= target;
		};
		document.addEventListener("focusin", onFocusIn, true);
		const stop = () => document.removeEventListener("focusin", onFocusIn, true);
		queueMicrotask(stop);
		return stop;
	}, []);

	useEffect(() => {
		const dialog = marker.current?.closest(DIALOG);
		const target = wanted.current;
		if (!dialog || !target || !dialog.contains(target)) return;
		// 창 자체에 준 뒤다. 그 사이 사람이 다른 칸으로 갔으면 두고, 창에 머물러 있을 때만 옮긴다.
		const frame = requestAnimationFrame(() => {
			if (!dialog.contains(document.activeElement) || document.activeElement === dialog) target.focus();
		});
		return () => cancelAnimationFrame(frame);
	}, []);

	return <span ref={marker} hidden />;
};

/** 토스트도 `alertdialog` 다. 창 위에 떠 있어도 창을 가로막는 것은 아니다. */
const isToast = (element: Element) => element.closest("[data-react-aria-top-layer]") !== null;

/**
 * 포커스가 `body` 로 떨어져 있을 때의 Escape 를 받는다.
 *
 * 포커스를 쥔 단추가 꺼지거나 사라지면 react-aria 가 창으로 되돌리는데, 다음 그림에서야 한다. 그 사이의 Escape 는 창 밖에서 난
 * 키라 react-aria 가 못 받는다. 포커스가 창 안에 있을 때는 여기서 아무것도 하지 않는다. 잠금: `Tests/DialogEscape`.
 */
const EscapeWithoutFocus = ({ close }: { close: () => void }) => {
	const marker = useRef<HTMLSpanElement>(null);
	const latest = useRef(close);
	useEffect(() => {
		latest.current = close;
	});

	useEffect(() => {
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key !== "Escape" || event.isComposing || event.defaultPrevented) return;
			if (document.activeElement !== null && document.activeElement !== document.body) return;
			const top = [...document.querySelectorAll(DIALOG)].filter((each) => !isToast(each)).pop();
			if (!top?.contains(marker.current)) return;
			event.preventDefault();
			latest.current();
		};
		document.addEventListener("keydown", onKeyDown);
		return () => document.removeEventListener("keydown", onKeyDown);
	}, []);

	return <span ref={marker} hidden />;
};

const ModalShell = ({
	title,
	children,
	footer,
	trigger,
	isOpen,
	defaultOpen,
	onOpenChange,
	onAfterClose,
	onRequestClose,
	returnFocusRef,
	fallbackFocusRef,
	showCloseButton = true,
	closeLabel = "닫기",
	isDismissable = false,
	isKeyboardDismissDisabled = false,
	overlayClassName,
	panelClassName,
	headerEnd,
	nav,
	flush = false,
	controls,
	role,
	"aria-label": ariaLabel,
	"aria-describedby": ariaDescribedby,
}: ModalShellProps) => {
	const scope = useScopeAttributes();

	const hasNav = hasContent(nav);
	const hasHeader = title !== undefined || showCloseButton || hasContent(headerEnd) || hasContent(controls);
	// 목록이나 창 끝까지 닿는 본문은 머리와 나뉘어 보여야 한다. 여느 창은 여백이 나눈다.
	const isDivided = hasHeader && (hasNav || flush);

	const renderBody = (close: () => void) => (
		<div className={modalBodyCva({ first: !hasHeader || isDivided, last: footer === undefined, flush })}>
			{renderSlot(children, close)}
		</div>
	);

	// 상태를 여기서 쥔다. react-aria 에 맡기면 닫힘을 되물릴 자리가 없다.
	const [ownOpen, setOwnOpen] = useState(defaultOpen ?? false);
	const open = isOpen ?? ownOpen;
	const changeOpen = (next: boolean) => {
		if (!next && onRequestClose?.() === false) return;
		setOwnOpen(next);
		onOpenChange?.(next);
	};

	// 트리거를 쓰면 상태는 DialogTrigger 가 관리한다. ModalOverlay 에도 isOpen 을
	// 주면 로컬 상태가 context 를 이겨 트리거가 동작하지 않는다(Modal.mjs:68-70).
	const overlay = (
		<ModalOverlay
			{...scope}
			className={overlayClassName}
			isDismissable={isDismissable}
			isKeyboardDismissDisabled={isKeyboardDismissDisabled}
			{...(trigger ? {} : { isOpen: open, onOpenChange: changeOpen })}
		>
			<Modal className={panelClassName}>
				<AriaDialog
					role={role}
					aria-label={ariaLabel}
					aria-describedby={ariaDescribedby}
					className="ui:flex ui:max-h-full ui:min-h-0 ui:flex-col ui:outline-none"
				>
					{({ close }) => (
						<>
							<ReturnFocus to={returnFocusRef} fallback={fallbackFocusRef} />
							<AfterClose run={onAfterClose} />
							<ComposingEscape />
							<KeepAutoFocus />
							{isKeyboardDismissDisabled ? null : <EscapeWithoutFocus close={close} />}
							{hasHeader ? (
								<div className={modalHeaderBoxCva({ measured: hasContent(headerEnd) })}>
									<div className={modalHeaderCva({ divided: isDivided })}>
										{title !== undefined ? (
											<Heading slot="title" className={MODAL_TITLE}>
												{title}
											</Heading>
										) : (
											<span className="ui:grow" />
										)}

										{hasContent(headerEnd) ? <div className={MODAL_HEADER_END}>{headerEnd}</div> : null}

										{hasContent(controls) || showCloseButton ? (
											<div className={MODAL_HEADER_CONTROLS}>
												{controls}
												{showCloseButton ? (
													<InsetIconButton
														icon={<SystemIcon name="close" />}
														label={closeLabel}
														size="sm"
														onClick={close}
													/>
												) : null}
											</div>
										) : null}
									</div>
								</div>
							) : null}

							{hasNav ? (
								<div className={MODAL_MAIN_BOX}>
									<div className={MODAL_MAIN}>
										<div className={MODAL_NAV}>{nav}</div>
										{renderBody(close)}
									</div>
								</div>
							) : (
								renderBody(close)
							)}

							{footer !== undefined ? (
								<div className={modalFooterCva({ divided: hasNav || flush })}>{renderSlot(footer, close)}</div>
							) : null}
						</>
					)}
				</AriaDialog>
			</Modal>
		</ModalOverlay>
	);

	return trigger !== undefined ? (
		<DialogTrigger isOpen={open} onOpenChange={changeOpen}>
			{trigger}
			{overlay}
		</DialogTrigger>
	) : (
		overlay
	);
};

export { ModalShell };

export type { ModalCloseRender, ModalShellProps };
