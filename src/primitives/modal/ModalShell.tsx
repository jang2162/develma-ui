import { type ReactNode, type RefObject, useEffect, useRef, useState } from "react";
import { Dialog as AriaDialog, DialogTrigger, Heading, Modal, ModalOverlay } from "react-aria-components";

import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { useScopeAttributes } from "../../UIScope.tsx";
import { InsetIconButton } from "../InsetIconButton.tsx";
import { MODAL_TITLE, modalBodyCva, modalFooterCva, modalHeaderCva } from "./modal.styles.ts";

/** 슬롯을 값으로도, close 를 받는 함수로도 줄 수 있다 */
type ModalCloseRender<T> = T | ((opts: { close: () => void }) => T);

type ModalShellProps = {
	/** 제목 — <Heading slot="title"> 로 렌더되어 aria-labelledby 가 자동 배선된다 */
	title?: ReactNode;

	/** 본문. 함수면 { close } 를 받는다 */
	children: ModalCloseRender<ReactNode>;

	/** 하단 액션 영역. 함수면 { close } 를 받는다 */
	footer?: ModalCloseRender<ReactNode>;

	/** 트리거 요소 — 주면 DialogTrigger 로 감싼다 */
	trigger?: ReactNode;

	/** 제어 오픈 상태 */
	isOpen?: boolean;

	/** 비제어 초기 오픈 상태 */
	defaultOpen?: boolean;

	/** 오픈 상태 변경 콜백 */
	onOpenChange?: (isOpen: boolean) => void;

	/**
	 * 닫히기 직전에 부른다. `false` 를 돌려주면 닫지 않는다. 저장하지 않은 입력을 지킬 때 쓴다.
	 *
	 * 닫기 단추, Esc, 바깥 누르기, `close()` 가 모두 여기를 지난다. 앱이 `isOpen` 을 직접 내리는 것은 지나지 않는다.
	 */
	onRequestClose?: () => boolean | void;

	/** 닫힌 뒤 포커스가 갈 곳. 주지 않으면 열기 전 자리로 돌아간다. 그 자리가 사라지는 화면에서 쓴다. */
	returnFocusRef?: RefObject<HTMLElement | null>;

	/**
	 * 헤더의 닫기 버튼 표시.
	 * 주의: 기본값 `isDismissable=false` 라서 `showCloseButton={false}` 를 `footer` 없이 쓰면
	 * 마우스로 빠져나갈 방법이 없는 다이얼로그가 된다(Esc 만 가능). `isDismissable` 또는
	 * `footer` 의 닫기 액션 중 하나는 반드시 함께 제공하라.
	 */
	showCloseButton?: boolean;

	/** 바깥 클릭으로 닫기 */
	isDismissable?: boolean;

	/** Esc 로 닫기 비활성화 */
	isKeyboardDismissDisabled?: boolean;

	/** 오버레이(스크림) className — 호출자의 cva 결과 */
	overlayClassName?: string;

	/** 패널 className — 호출자의 cva 결과 */
	panelClassName?: string;

	/** 답을 꼭 받아야 하는 창이면 `alertdialog`. 설명을 `aria-describedby` 로 함께 이어 준다 */
	role?: "dialog" | "alertdialog";

	/** title 이 없을 때의 접근성 이름 */
	"aria-label"?: string;

	"aria-describedby"?: string;
};

const renderSlot = (slot: ModalCloseRender<ReactNode>, close: () => void): ReactNode =>
	typeof slot === "function" ? slot({ close }) : slot;

/** 창이 실제로 사라진 뒤에만 옮긴다. react-aria 의 되돌리기는 포커스가 이미 다른 데 있으면 물러난다. */
const ReturnFocus = ({ to }: { to: RefObject<HTMLElement | null> }) => {
	const marker = useRef<HTMLSpanElement>(null);

	useEffect(() => {
		const element = marker.current;
		return () => {
			requestAnimationFrame(() => {
				if (!element?.isConnected) to.current?.focus();
			});
		};
	}, [to]);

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
	onRequestClose,
	returnFocusRef,
	showCloseButton = true,
	isDismissable = false,
	isKeyboardDismissDisabled = false,
	overlayClassName,
	panelClassName,
	role,
	"aria-label": ariaLabel,
	"aria-describedby": ariaDescribedby,
}: ModalShellProps) => {
	const scope = useScopeAttributes();

	const hasHeader = title !== undefined || showCloseButton;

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
							{returnFocusRef ? <ReturnFocus to={returnFocusRef} /> : null}
							{hasHeader ? (
								<div className={modalHeaderCva()}>
									{title !== undefined ? (
										<Heading slot="title" className={MODAL_TITLE}>
											{title}
										</Heading>
									) : (
										<span className="ui:grow" />
									)}

									{showCloseButton ? (
										<InsetIconButton
											icon={<SystemIcon name="close" />}
											label="닫기"
											size="sm"
											onClick={close}
											className="ui:-me-1"
										/>
									) : null}
								</div>
							) : null}

							<div className={modalBodyCva({ first: !hasHeader, last: footer === undefined })}>
								{renderSlot(children, close)}
							</div>

							{footer !== undefined ? <div className={modalFooterCva()}>{renderSlot(footer, close)}</div> : null}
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
