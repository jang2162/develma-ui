import { createContext, type ReactNode, use, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { type Scope, ScopeContext, useScope } from "../../UIScope.tsx";
import { ConfirmDialog, type ConfirmDialogProps } from "./ConfirmDialog.tsx";

/** 이름 입력처럼 안에 내용이 필요하면 `ConfirmDialog` 를 직접 쓴다. */
type ConfirmOptions = Omit<
	ConfirmDialogProps,
	| "isOpen"
	| "onOpenChange"
	| "isConfirmDisabled"
	| "confirmsOnEnter"
	| "children"
	// 앱이 창을 쥘 때만 뜻이 있다. 여기서는 부른 순간의 값에 멈춰 풀 길이 없고, 확인한 뒤의 취소가 `true` 가 된다.
	| "closesOnConfirm"
	| "isPending"
	| "error"
>;

/** 확인하면(그리고 `onConfirm` 이 끝나면) `true`, 취소하면 `false`. */
type Confirm = (options: ConfirmOptions) => Promise<boolean>;

type Request = { id: number; options: ConfirmOptions; scope: Scope; resolve: (result: boolean) => void };

type Ask = (options: ConfirmOptions, scope: Scope) => Promise<boolean>;

const ConfirmContext = createContext<Ask | null>(null);

/** 닫자마자 다시 물으면 앞 창이 아직 사라지는 중이다. 그 사이를 「이어 부른 것」 으로 친다. */
const CHAIN_MS = 500;

/** 확인 창 하나를 돌려 쓴다. 떠 있는 동안 온 것은 차례를 기다린다. */
const ConfirmHost = ({ children }: { children: ReactNode }) => {
	// 닫힌 뒤에도 마지막 내용을 들고 있는다. 사라지는 동안 창이 비지 않는다.
	const [request, setRequest] = useState<Request | null>(null);
	const [isOpen, setOpen] = useState(false);
	const waiting = useRef<Request[]>([]);
	const active = useRef<Request | null>(null);
	const confirmed = useRef(false);
	const count = useRef(0);

	// 이어서 물을 때 react-aria 가 기억하는 「열기 전 자리」는 앞 창의 단추라 이미 없다. 첫 창을 연 자리를 여기서 쥔다.
	const opener = useRef<HTMLElement | null>(null);
	const closedAt = useRef(-CHAIN_MS);
	const returnTo = useMemo(
		() => ({
			get current() {
				return active.current === null && opener.current?.isConnected ? opener.current : null;
			},
		}),
		[],
	);

	const showNext = useCallback(() => {
		const next = waiting.current.shift() ?? null;
		active.current = next;
		confirmed.current = false;
		if (next !== null) setRequest(next);
		setOpen(next !== null);
	}, []);

	const ask = useCallback<Ask>(
		(options, scope) =>
			new Promise((resolve) => {
				count.current += 1;
				waiting.current.push({ id: count.current, options, scope, resolve });
				if (active.current !== null) return;
				if (performance.now() - closedAt.current >= CHAIN_MS || opener.current === null)
					opener.current = document.activeElement as HTMLElement | null;
				showNext();
			}),
		[showNext],
	);

	// 화면이 통째로 사라지면 답을 기다리는 쪽이 영영 멈추지 않게 취소로 끝낸다.
	useEffect(
		() => () => {
			for (const { resolve } of [active.current, ...waiting.current].filter((item) => item !== null)) resolve(false);
			active.current = null;
			waiting.current = [];
		},
		[],
	);

	const onOpenChange = (next: boolean) => {
		if (next) return;
		active.current?.resolve(confirmed.current);
		closedAt.current = performance.now();
		showNext();
	};

	return (
		<ConfirmContext value={ask}>
			{children}
			{request === null ? null : (
				<ScopeContext value={request.scope}>
					<ConfirmDialog
						key={request.id}
						returnFocusRef={returnTo}
						{...request.options}
						isOpen={isOpen}
						onOpenChange={onOpenChange}
						onConfirm={async () => {
							await request.options.onConfirm?.();
							confirmed.current = true;
						}}
					/>
				</ScopeContext>
			)}
		</ConfirmContext>
	);
};

/**
 * 묻고 답을 기다리는 함수를 준다. 창은 부른 자리의 `UIScope` 를 따른다.
 *
 * 전역 함수로 내보내지 않는다. 훅을 빠뜨리면 이름이 같은 `window.confirm` 이 조용히 대신 불린다.
 *
 * @example
 * ```tsx
 * const confirm = useConfirm();
 * if (await confirm({ title: "나갈까요?", description: "저장하지 않은 내용이 사라집니다.", confirmLabel: "나가기" })) leave();
 * ```
 */
const useConfirm = (): Confirm => {
	const ask = use(ConfirmContext);
	const scope = useScope();
	if (ask === null) throw new Error("useConfirm 은 UIProvider 안에서 씁니다.");
	return useCallback((options) => ask(options, scope), [ask, scope]);
};

export { ConfirmContext, ConfirmHost, useConfirm };
export type { Confirm, ConfirmOptions };
