import { type KeyboardEvent, type ReactNode, type RefObject, use, useEffect, useId, useRef, useState } from "react";

import { useLabels } from "../../labels.ts";
import { DANGER_CONFIRM } from "../../primitives/button.styles.ts";
import { Button } from "../../primitives/Button.tsx";
import { Dialog } from "../../primitives/modal/Dialog.tsx";
import type { ModalShellProps } from "../../primitives/modal/ModalShell.tsx";
import {
	IgnorePressContext,
	isPressWithin,
	isRepeatOfPressBefore,
	lastPress,
	useRecentPresses,
} from "../../recent-presses.ts";

type ConfirmDialogProps = {
	isOpen: boolean;

	/** 취소하거나 `onConfirm` 이 끝나면 `false` 로 부른다. */
	onOpenChange: (isOpen: boolean) => void;

	/** 무엇을 묻는지. 「프로젝트를 삭제할까요?」 */
	title: ReactNode;

	/** 누르면 어떻게 되는지 */
	description?: ReactNode;

	/** `danger` 는 되돌릴 수 없는 일. 확인 단추가 빨강으로 채워지고 역할이 `alertdialog` 가 된다. */
	tone?: "default" | "danger";

	/**
	 * 확인 단추의 글. **하는 일을 적는다**: 「삭제」, 「내보내기」. 안 주면 「확인」 인데, 제목을 안 읽고 누르는 사람은 무엇을 확인하는지
	 * 모른다. 알림을 닫기만 하는 창에만 둔다.
	 */
	confirmLabel?: string;

	cancelLabel?: string;

	/** 확인 단추를 막는다. 이름을 똑같이 적어야 지워지는 창에서 쓴다. */
	isConfirmDisabled?: boolean;

	/** 프로미스를 돌려주면 끝날 때까지 창을 지킨다. 던지면 창을 닫지 않고 오류를 안에 보인다. */
	onConfirm?: () => unknown;

	/** 실패했을 때 보일 글. 안 주면 던진 `Error` 의 `message` 다. */
	errorMessage?: ReactNode | ((error: unknown) => ReactNode);

	/**
	 * 안의 글 입력에서 누른 Enter 가 확인인가. 기본은 `danger` 가 아닐 때만이다. 이름을 쳐야 지워지는 창에서 습관으로 누른 Enter 가
	 * 되돌릴 수 없는 일을 하지 않게 한다. 확인 단추에서 누른 Enter 와 Space 는 이 값과 무관하게 듣는다.
	 */
	confirmsOnEnter?: boolean;

	/**
	 * `false` 면 `onConfirm` 이 끝나도 스스로 닫지 않는다. 성공했을 때만 앱이 `isOpen` 을 내리는 화면에서 `isPending`, `error` 와 함께
	 * 쓴다. 프로미스를 안 돌려주는 요청 도구(`mutate`)와 잇기 쉽다.
	 */
	closesOnConfirm?: boolean;

	/**
	 * 창이 뜬 뒤 이만큼(ms) 동안의 포인터 누름을 버린다. 묻는 단추를 누른 손이 옮겨 가며 한 번 더 누르면 막 뜬 확인 단추에 떨어질 수
	 * 있다. 같은 자리를 이어 누른 것은 이 값이 없어도 거른다. 기본은 0 이다. 켜면 창을 띄우자마자 누르는 앱의 자동 시험도 기다려야 한다.
	 * 앱 전체에는 `UIProvider` 의 `confirmIgnorePressFor` 로 준다. 350 이면 사람이 읽고 누르는 데 걸리지 않는다.
	 */
	ignorePressFor?: number;

	/** 앱이 아는 진행 중. `onConfirm` 이 돌려준 프로미스와 무관하게 창을 지키고 두 번째 누름을 막는다. */
	isPending?: boolean;

	/** 앱이 아는 실패. 안에 보인다. */
	error?: ReactNode;

	/** 이름 입력 같은 추가 내용. 입력이 있으면 첫 포커스가 그 입력이다. */
	children?: ReactNode;
} & Pick<ModalShellProps, "returnFocusRef" | "fallbackFocusRef" | "onAfterClose">;

const describeError = (error: unknown, message: ConfirmDialogProps["errorMessage"], fallback: string): ReactNode => {
	if (typeof message === "function") return message(error);
	return message ?? ((error instanceof Error && error.message) || fallback);
};

const FIRST_INPUT = ["input:not([type=hidden])", "textarea", "select"].map((tag) => `${tag}:enabled`).join(", ");

/** Enter 가 확인인 입력. 찾기는 뺀다 — 그 Enter 는 찾으라는 뜻이다. */
const TEXT_INPUTS = new Set("text url tel email password number date time datetime-local month week".split(" "));

/** 고르기 목록의 입력은 아니다. 목록에 없는 말을 적고 Enter 를 누르면 글이 지워지는데, 그것을 못 보고 확인하게 된다. */
const isTextEntry = (target: EventTarget): boolean =>
	target instanceof HTMLInputElement &&
	TEXT_INPUTS.has(target.type) &&
	target.form === null &&
	target.getAttribute("role") !== "combobox";

/** 내용을 그린 뒤 첫 포커스를 정한다. 입력이 있으면 그 입력, 없으면 취소다. */
const InitialFocus = ({ cancel }: { cancel: RefObject<HTMLButtonElement | null> }) => {
	const marker = useRef<HTMLSpanElement>(null);

	useEffect(() => {
		const inputs = marker.current?.closest("section")?.querySelectorAll<HTMLElement>(FIRST_INPUT) ?? [];
		// 고르기와 날짜는 폼에 값을 싣는 입력을 숨겨 둔다.
		const input = [...inputs].find((element) => element.closest('[hidden], [aria-hidden="true"]') === null);
		(input ?? cancel.current)?.focus();
	}, [cancel]);

	return <span ref={marker} hidden />;
};

/**
 * 되돌릴 수 없는 일을 하기 전에 묻는다. 되돌릴 수 있으면 묻지 말고 `toast.undo` 를 쓴다.
 *
 * 화면을 하나 더 두기 번거로운 곳은 `useConfirm()` 을 쓴다.
 *
 * @example
 * ```tsx
 * <ConfirmDialog
 * 	isOpen={isOpen}
 * 	onOpenChange={setOpen}
 * 	tone="danger"
 * 	title="프로젝트를 삭제할까요?"
 * 	description="안에 든 파일까지 지워지고 되돌릴 수 없습니다."
 * 	confirmLabel="삭제"
 * 	onConfirm={() => api.remove(id)}
 * />
 * ```
 */
const ConfirmDialog = ({
	isOpen,
	onOpenChange,
	title,
	description,
	tone = "default",
	confirmLabel,
	cancelLabel,
	isConfirmDisabled = false,
	confirmsOnEnter = tone !== "danger",
	onConfirm,
	closesOnConfirm = true,
	isPending: isPendingInApp = false,
	error: errorOfApp,
	errorMessage,
	returnFocusRef,
	fallbackFocusRef,
	onAfterClose,
	ignorePressFor,
	children,
}: ConfirmDialogProps) => {
	const labels = useLabels();
	const descriptionId = useId();
	const cancel = useRef<HTMLButtonElement>(null);
	const confirmButton = useRef<HTMLButtonElement>(null);
	const [isRunning, setRunning] = useState(false);
	const [ownError, setError] = useState<ReactNode>(null);
	const isPending = isRunning || isPendingInApp;
	const error = isPending ? null : (ownError ?? errorOfApp ?? null);

	// 상태는 다음 그림에서야 바뀐다. 그 전에 한 번 더 눌러도 한 번만 부르게 여기서 막는다.
	const running = useRef(false);

	useRecentPresses();
	const openedAt = useRef(0);
	const isEnterStarted = useRef(false);

	const inheritedIgnore = use(IgnorePressContext);
	const ignoreFor = ignorePressFor ?? inheritedIgnore;
	const [opener, setOpener] = useState(lastPress);

	const [wasOpen, setWasOpen] = useState(isOpen);
	if (wasOpen !== isOpen) {
		setOpener(lastPress());
		setWasOpen(isOpen);
		setError(null);
		setRunning(false);
	}

	// 도는 동안 앱이 창을 닫고 다른 항목으로 다시 열거나, 창째로 치울 수 있다. 앞 창의 결과가 새 창을 닫거나 오류를
	// 남기면 안 된다.
	const session = useRef(0);
	// layout effect 로 하지 않는다. 그것은 화면이 Suspense 로 잠깐 가려질 때도 정리돼, 같은 창의 결과를 낡은 것으로 친다.
	useEffect(() => {
		running.current = false;
		openedAt.current = performance.now();
		return () => {
			session.current += 1;
		};
	}, [isOpen]);

	/**
	 * 앱이 Enter 의 `keydown` 에서 창을 열면 같은 Enter 의 `keypress` 가 새 창으로 온다. 입력에서는 확인이 되고, 단추에서는 브라우저가 그
	 * 단추를 누른다. 이 창에서 새로 누른 Enter 만 듣는다.
	 */
	useEffect(() => {
		isEnterStarted.current = false;
		if (!isOpen) return;
		const isHere = ({ key, target }: globalThis.KeyboardEvent) => {
			const box = cancel.current?.closest('[role$="dialog"]');
			return (
				key === "Enter" && box !== null && box !== undefined && (target as Element).closest('[role$="dialog"]') === box
			);
		};
		const onDown = (event: globalThis.KeyboardEvent) => {
			if (isHere(event) && !event.repeat) isEnterStarted.current = true;
		};
		const onPress = (event: globalThis.KeyboardEvent) => {
			if (isHere(event) && !isEnterStarted.current) event.preventDefault();
		};
		document.addEventListener("keydown", onDown, true);
		document.addEventListener("keypress", onPress, true);
		return () => {
			document.removeEventListener("keydown", onDown, true);
			document.removeEventListener("keypress", onPress, true);
		};
	}, [isOpen]);

	/**
	 * 창을 연 누름에 빠르게 이어 누른 것인가. 창은 가운데에 뜨므로 묻는 단추와 답하는 단추가 겹칠 수 있고, 그러면 이어진 누름이 막 뜬
	 * 창에 떨어진다. `UIProvider` 없이 한 박자 늦게 붙인 창은 앞의 누름을 못 보았으므로 `detail` 도 본다.
	 */
	const isRepeat = (event: { detail: number }): boolean =>
		event.detail > 1 ||
		isRepeatOfPressBefore(openedAt.current) ||
		(ignoreFor > 0 && isPressWithin(openedAt.current, ignoreFor, opener));

	const confirm = async () => {
		// 닫히는 움직임이 도는 동안에도 단추와 입력은 화면에 남아 있다.
		if (running.current || !isOpen) return;
		const mine = session.current;
		const isStale = () => mine !== session.current;
		running.current = true;
		setRunning(true);
		setError(null);
		try {
			await onConfirm?.();
			if (!isStale() && closesOnConfirm) onOpenChange(false);
		} catch (caught) {
			if (!isStale()) setError(describeError(caught, errorMessage, labels.actionFailed));
		} finally {
			if (!isStale()) {
				running.current = false;
				setRunning(false);
			}
		}
	};

	/**
	 * 되돌릴 수 있는 일이면 입력에서 누른 Enter 는 확인 단추를 누른 것과 같다. 막혔거나 도는 중이면 단추가 거른다.
	 *
	 * - `<form>` 으로 감싸지 않는다. 브라우저는 안쪽 폼의 `submit` 을 바깥 폼에서 멈추므로, 안에 자기 폼을 둔 앱은 그 처리가
	 *   불리지 않고 화면째 이동한다.
	 * - `keydown` 이 아니라 `keypress` 다. 브라우저가 폼을 보내는 때와 같다: 한글을 조합하는 중이거나 `keydown` 을 막았으면
	 *   오지 않고, 숫자 입력이 Enter 에서 굳힌 값이 앱에 반영된 뒤에 온다. 숫자 입력은 `keydown` 을 위로 보내지도 않는다.
	 */
	const onKeyPress = ({ key, target, currentTarget }: KeyboardEvent) => {
		// React 의 이벤트는 화면이 아니라 컴포넌트를 따라 올라온다. 안에서 연 다른 창의 Enter 는 그 창의 것이다.
		if (!confirmsOnEnter || key !== "Enter" || !currentTarget.contains(target as Node)) return;
		// 누르고 있으면 `keypress` 가 이어진다. 확인은 한 번만 하고, 여러 줄 입력의 줄바꿈은 그대로 둔다.
		if (!isEnterStarted.current || !isTextEntry(target)) return;
		isEnterStarted.current = false;
		confirmButton.current?.click();
	};

	return (
		<Dialog
			{...{ isOpen, onOpenChange, title, returnFocusRef, fallbackFocusRef, onAfterClose }}
			size="sm"
			role={tone === "danger" ? "alertdialog" : "dialog"}
			aria-describedby={description === undefined ? undefined : descriptionId}
			showCloseButton={false}
			onRequestClose={() => !running.current && !isPendingInApp}
			footer={
				<>
					{/* 진행 중에도 포커스를 잃지 않도록 두 단추를 `aria-disabled` 로 막는다. */}
					<Button
						ref={cancel}
						color="neutral"
						label={cancelLabel ?? labels.cancel}
						disabled={isPending}
						disabledMode="aria"
						onClick={(event) => {
							if (!isRepeat(event)) onOpenChange(false);
						}}
					/>
					<Button
						ref={confirmButton}
						color={tone === "danger" ? "danger" : "primary"}
						className={tone === "danger" && !isConfirmDisabled ? DANGER_CONFIRM : undefined}
						label={confirmLabel ?? labels.confirm}
						loading={isPending}
						disabled={isConfirmDisabled}
						disabledMode="aria"
						onClick={(event) => {
							if (!isRepeat(event)) void confirm();
						}}
					/>
				</>
			}
		>
			<div onKeyPress={onKeyPress} className="ui:flex ui:flex-col ui:gap-3">
				<InitialFocus cancel={cancel} />
				{description === undefined ? null : (
					<div id={descriptionId} className="ui:text-muted">
						{description}
					</div>
				)}
				{children}
				{error === null ? null : (
					<div role="alert" className="ui:text-danger-text">
						{error}
					</div>
				)}
			</div>
		</Dialog>
	);
};

export { ConfirmDialog };
export type { ConfirmDialogProps };
