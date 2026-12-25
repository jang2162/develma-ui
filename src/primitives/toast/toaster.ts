import type { ReactNode } from "react";
import type { UNSTABLE_ToastQueue } from "react-aria-components";

import { ManagedToastQueue } from "./toast-queue.ts";
import type { TOAST_COLOR } from "./toast.styles.ts";

/** toast 하나의 내용 */
type ToastContent = {
	/**
	 * 같은 `id` 가 떠 있으면 새로 쌓지 않고 그 자리의 내용을 바꾼다. 같은 알림이 줄줄이 쌓이는 것을 막고,
	 * 진행 토스트를 `toast.update(id, …)` 로 고칠 때 쓴다.
	 */
	id?: string;

	/** 접근명(aria-labelledby) 대상 — 필수 */
	title: string;

	/** 보조 설명 */
	description?: ReactNode;

	/** 색 — default 는 중립 표면, 나머지는 container 표면 */
	color?: TOAST_COLOR;

	/**
	 * 선행 아이콘. undefined → color 별 기본, null → 없음, ReactNode → 교체.
	 *
	 * **항상 장식으로 취급된다** — 접근성 트리에서 제거되므로 여기에만 있는 정보는
	 * 스크린리더 사용자에게 전달되지 않는다. 의미는 `title`/`description` 에 담을 것.
	 */
	icon?: ReactNode | null;

	/** 인라인 액션. 되돌리기는 `toast.undo` 를 쓴다 */
	action?: { label: string; onPress: () => void };

	/** 진행률 0\~100, 또는 얼마나 남았는지 모를 때 `"indeterminate"`. 있는 동안 저절로 닫히지 않는다. */
	progress?: number | "indeterminate";

	/** 주면 진행 중에 취소 단추가 나온다. 누르면 토스트를 닫고 한 번 부른다. */
	onCancel?: () => void;

	/** 취소 단추의 글. 기본 「취소」 */
	cancelLabel?: string;
};

/** RAC ToastOptions 와 같은 모양 */
type ToastShowOptions = {
	/**
	 * 자동 닫힘까지의 ms. 없으면 수동으로만 닫힌다. 올리거나 포커스가 있는 동안은 멈춘다.
	 *
	 * 진행 중(`progress`)이거나 실패(`color: "danger"`)인 토스트에는 듣지 않는다. 읽기 전에 사라지면 안 된다.
	 */
	timeout?: number;

	onClose?: () => void;
};

/**
 * 큐 갱신 래퍼.
 * RAC 이 ToastStateProps 를 export 하지 않으므로 직접 선언한다 —
 * 구조적 타이핑으로 UNSTABLE_ToastQueue 생성자에 그대로 들어간다.
 */
type ToastUpdateAction = "add" | "remove" | "clear";

type WrapUpdate = (fn: () => void, action: ToastUpdateAction) => void;

type CreateToasterOptions = {
	/** 동시에 보일 최대 개수 (RAC ToastQueue 옵션) */
	maxVisibleToasts?: number;

	/** 기본값은 View Transition 퇴장 애니메이션 */
	wrapUpdate?: WrapUpdate;
};

/**
 * `id` 는 **같은 것을 다시 지울 때만** 준다. 다른 것을 지우며 같은 `id` 를 쓰면 앞의 「되돌리기」 가 사라져
 * 먼저 지운 것을 되살릴 길이 없다.
 */
type ToastUndoOptions = Pick<ToastContent, "id" | "title" | "description"> &
	ToastShowOptions & {
		/** 되살리는 일. 정말 되살릴 수 있을 때만 쓴다. 아니면 지우기 전에 `ConfirmDialog` 로 묻는다. */
		onUndo: () => void;

		/** 단추의 글. 기본 「되돌리기」 */
		label?: string;
	};

type Toaster = {
	/** toast 를 띄우고 key 를 반환한다. 같은 `id` 가 떠 있으면 그것을 바꾸고 그 key 를 준다 */
	(content: ToastContent, options?: ToastShowOptions): string;

	/**
	 * 떠 있는 토스트의 일부만 바꾼다. 닫을 시간은 처음부터 다시 잰다.
	 *
	 * 이미 닫혔으면 `false` 를 주고 다시 띄우지 않는다 — 사용자가 닫은 진행 토스트가 되살아나면 안 된다.
	 *
	 * @example
	 * ```ts
	 * toast({ id: "upload", title: "업로드 중", progress: 0 }, { timeout: 4000 });
	 * toast.update("upload", { progress: 60 });
	 * toast.update("upload", { title: "업로드했습니다", color: "success", progress: undefined }); // 4초 뒤 닫힌다
	 * ```
	 */
	update(
		idOrKey: string,
		patch: Partial<Omit<ToastContent, "id">>,
		options?: Pick<ToastShowOptions, "timeout">,
	): boolean;

	/** 「되돌리기」 단추가 있는 토스트. 8초 뒤 닫힌다. */
	undo(options: ToastUndoOptions): string;

	close(idOrKey: string): void;

	clear(): void;

	/** ToastRegion 에 넘길 큐 */
	queue: UNSTABLE_ToastQueue<ToastContent>;
};

const supportsViewTransition = () =>
	typeof document !== "undefined" && typeof document.startViewTransition === "function";

const prefersReducedMotion = () =>
	typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** 도는 중인 전환의 수. 이어 닫으면 앞의 것이 끝나기 전에 다음 것이 시작한다. */
let moving = 0;

/**
 * 기본 wrapUpdate.
 *
 * RAC Toast 에는 data-[entering]/[exiting] 이 없어 상태 기반 애니메이션이 불가능하다.
 * 그래서 진입은 CSS(마운트 시 1회 재생), 퇴장·재배치는 View Transition 이 맡는다.
 * action === "add" 를 그냥 통과시키는 것이 핵심 — 그러지 않으면 CSS 진입 애니메이션과
 * View Transition 이 같은 프레임에서 겹친다.
 */
const viewTransitionWrapUpdate: WrapUpdate = (fn, action) => {
	if (action === "add") return fn();

	if (!supportsViewTransition() || prefersReducedMotion()) return fn();

	// 그냥 부르면 화면 전체가 전환에 들어가, 끝날 때까지 앱의 어디도 안 눌린다. 토스트만 움직이게 `ui.css` 가 이 표시를 본다.
	const root = document.documentElement;
	root.setAttribute("data-ui-toast-moving", "");
	moving += 1;
	const transition = document.startViewTransition(fn);
	void transition.finished.finally(() => {
		moving -= 1;
		if (moving === 0) root.removeAttribute("data-ui-toast-moving");
	});

	// 연속 전환에서 앞 전환이 skip 되는 것은 정상 동작이다 — ready 를 방치하면
	// AbortError 가 unhandledrejection 으로 새어나가 모니터링에 오탐으로 잡힌다.
	transition.ready.catch(() => {});
};

/**
 * 독립된 토스터(큐 + 명령형 표면)를 만든다.
 * 앱은 보통 아래 싱글톤 `toast` 만 쓰고, 스토리·테스트가 격리를 위해 이걸 쓴다.
 */
const createToaster = (options: CreateToasterOptions = {}): Toaster => {
	// RAC ToastQueue 클래스 생성자의 기본값은 Infinity 다(훅 useToastState 의 기본값 1 과 다름) —
	// 명시적으로 캡을 주지 않으면 무제한으로 쌓인다.
	const { maxVisibleToasts = 5, wrapUpdate = viewTransitionWrapUpdate } = options;

	const queue = new ManagedToastQueue({ maxVisibleToasts, wrapUpdate });

	const toaster = ((content: ToastContent, showOptions?: ToastShowOptions) =>
		queue.add(content, showOptions)) as Toaster;

	toaster.update = (idOrKey, patch, updateOptions) => queue.update(idOrKey, patch, updateOptions?.timeout);

	toaster.undo = ({ id, title, description, onUndo, label, timeout = UNDO_MS, onClose }) => {
		let isUndone = false;
		const key = queue.add(
			{
				id,
				title,
				description,
				action: {
					// 안 줬으면 비워 둔다. 앱이 `UIProvider` 에 정한 글은 토스트를 그리는 자리에서만 안다.
					label: label as string,
					onPress: () => {
						// 닫히는 동안에도 단추가 잠깐 남는다. 두 번 눌러도 한 번만 되돌린다.
						if (isUndone) return;
						isUndone = true;
						queue.close(key);
						onUndo();
					},
				},
			},
			{ timeout, onClose },
		);
		return key;
	};

	toaster.close = (idOrKey: string) => queue.close(idOrKey);
	toaster.clear = () => queue.clear();
	toaster.queue = queue;

	return toaster;
};

/** 되돌리기 토스트가 떠 있는 시간. */
const UNDO_MS = 8000;

/** 기본 싱글톤 — React 트리 밖에서도 호출할 수 있다 */
const toast = createToaster();

export { createToaster, toast, viewTransitionWrapUpdate };

export type {
	CreateToasterOptions,
	Toaster,
	ToastContent,
	ToastShowOptions,
	ToastUndoOptions,
	ToastUpdateAction,
	WrapUpdate,
};
