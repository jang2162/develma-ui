import {
	type KeyboardEvent,
	type ReactNode,
	type RefObject,
	useEffect,
	useId,
	useLayoutEffect,
	useRef,
	useState,
} from "react";

import { DANGER_CONFIRM } from "../../primitives/button.styles.ts";
import { Button } from "../../primitives/Button.tsx";
import { Dialog } from "../../primitives/modal/Dialog.tsx";
import type { ModalShellProps } from "../../primitives/modal/ModalShell.tsx";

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

	/** 확인 단추의 글. 「삭제」처럼 할 일을 적는다. */
	confirmLabel?: string;

	cancelLabel?: string;

	/** 확인 단추를 막는다. 이름을 똑같이 적어야 지워지는 창에서 쓴다. */
	isConfirmDisabled?: boolean;

	/** 프로미스를 돌려주면 끝날 때까지 창을 지킨다. 던지면 창을 닫지 않고 오류를 안에 보인다. */
	onConfirm?: () => unknown;

	/** 실패했을 때 보일 글. 안 주면 던진 `Error` 의 `message` 다. */
	errorMessage?: ReactNode | ((error: unknown) => ReactNode);

	/** 이름 입력 같은 추가 내용. 여기서 Enter 를 누르면 확인이다. */
	children?: ReactNode;
} & Pick<ModalShellProps, "returnFocusRef" | "fallbackFocusRef">;

const DEFAULT_ERROR = "처리하지 못했습니다. 잠시 뒤 다시 시도해 주세요.";

const describeError = (error: unknown, message: ConfirmDialogProps["errorMessage"]): ReactNode => {
	if (typeof message === "function") return message(error);
	return message ?? ((error instanceof Error && error.message) || DEFAULT_ERROR);
};

const FIRST_INPUT = ["input:not([type=hidden])", "textarea", "select"].map((tag) => `${tag}:enabled`).join(", ");

/** Enter 로 폼을 보내는 입력. 체크박스와 단추 꼴은 뺀다. */
const TEXT_INPUTS = new Set("text search url tel email password number date time datetime-local month week".split(" "));

/** 내용을 그린 뒤 첫 포커스를 정한다. 입력이 있으면 그 입력, 없으면 취소다. */
const InitialFocus = ({ cancel }: { cancel: RefObject<HTMLButtonElement | null> }) => {
	const marker = useRef<HTMLSpanElement>(null);

	useEffect(() => {
		const input = marker.current?.closest("section")?.querySelector<HTMLElement>(FIRST_INPUT);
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
	confirmLabel = "확인",
	cancelLabel = "취소",
	isConfirmDisabled = false,
	onConfirm,
	errorMessage,
	returnFocusRef,
	fallbackFocusRef,
	children,
}: ConfirmDialogProps) => {
	const descriptionId = useId();
	const cancel = useRef<HTMLButtonElement>(null);
	const confirmButton = useRef<HTMLButtonElement>(null);
	const [isPending, setPending] = useState(false);
	const [error, setError] = useState<ReactNode>(null);

	// 상태는 다음 그림에서야 바뀐다. 그 전에 한 번 더 눌러도 한 번만 부르게 여기서 막는다.
	const running = useRef(false);

	const [wasOpen, setWasOpen] = useState(isOpen);
	if (wasOpen !== isOpen) {
		setWasOpen(isOpen);
		setError(null);
		setPending(false);
	}

	// 도는 동안 앱이 창을 닫고 다른 항목으로 다시 열거나, 창째로 치울 수 있다. 앞 창의 결과가 새 창을 닫거나 오류를
	// 남기면 안 된다.
	const session = useRef(0);
	useLayoutEffect(() => {
		running.current = false;
		return () => {
			session.current += 1;
		};
	}, [isOpen]);

	const confirm = async () => {
		if (running.current) return;
		const mine = session.current;
		const isStale = () => mine !== session.current;
		running.current = true;
		setPending(true);
		setError(null);
		try {
			await onConfirm?.();
			if (!isStale()) onOpenChange(false);
		} catch (caught) {
			if (!isStale()) setError(describeError(caught, errorMessage));
		} finally {
			if (!isStale()) {
				running.current = false;
				setPending(false);
			}
		}
	};

	/**
	 * 입력에서 누른 Enter 는 확인 단추를 누른 것과 같다. 막혔거나 도는 중이면 단추가 거른다.
	 *
	 * - `<form>` 으로 감싸지 않는다. 브라우저는 안쪽 폼의 `submit` 을 바깥 폼에서 멈추므로, 안에 자기 폼을 둔 앱은 그 처리가
	 *   불리지 않고 화면째 이동한다.
	 * - `keydown` 이 아니라 `keypress` 다. 브라우저가 폼을 보내는 때와 같다: 한글을 조합하는 중이거나 `keydown` 을 막았으면
	 *   오지 않고, 숫자 입력이 Enter 에서 굳힌 값이 앱에 반영된 뒤에 온다. 숫자 입력은 `keydown` 을 위로 보내지도 않는다.
	 */
	const onKeyPress = ({ key, target }: KeyboardEvent) => {
		if (key !== "Enter" || !(target instanceof HTMLInputElement) || !TEXT_INPUTS.has(target.type)) return;
		if (target.form === null) confirmButton.current?.click();
	};

	return (
		<Dialog
			{...{ isOpen, onOpenChange, title, returnFocusRef, fallbackFocusRef }}
			size="sm"
			role={tone === "danger" ? "alertdialog" : "dialog"}
			aria-describedby={description === undefined ? undefined : descriptionId}
			showCloseButton={false}
			onRequestClose={() => !running.current}
			footer={
				<>
					{/* 진행 중에도 포커스를 잃지 않도록 두 단추를 `aria-disabled` 로 막는다. */}
					<Button
						ref={cancel}
						color="neutral"
						label={cancelLabel}
						disabled={isPending}
						disabledMode="aria"
						onClick={() => onOpenChange(false)}
					/>
					<Button
						ref={confirmButton}
						color={tone === "danger" ? "danger" : "primary"}
						className={tone === "danger" && !isConfirmDisabled ? DANGER_CONFIRM : undefined}
						label={confirmLabel}
						loading={isPending}
						disabled={isConfirmDisabled}
						disabledMode="aria"
						onClick={() => void confirm()}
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
