import { useCallback, useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import {
	type QueuedToast,
	Text,
	UNSTABLE_Toast as AriaToast,
	UNSTABLE_ToastContent as AriaToastContent,
	UNSTABLE_ToastQueue,
	UNSTABLE_ToastRegion as AriaToastRegion,
} from "react-aria-components";

import { IconSizeContext } from "../../contexts.ts";
import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { useLabels } from "../../labels.ts";
import { twMerge } from "../../tw.ts";
import { useScopeAttributes } from "../../UIScope.tsx";
import { alertLineCva, alertTextCva } from "../alert/alert.styles.ts";
import { Button } from "../Button.tsx";
import { InsetIconButton } from "../InsetIconButton.tsx";
import { Progress } from "../progress/Progress.tsx";
import { DEFAULT_STATUS_ICON } from "../status-icon.ts";
import { ManagedToastQueue } from "./toast-queue.ts";
import { toastCva, toastDescriptionCva, toastRegionCva, toastTitleCva } from "./toast.styles.ts";
import { toast as defaultToaster, type ToastContent } from "./toaster.ts";

type ToastRegionProps = {
	/** 구독할 큐 — 기본 = 싱글톤 toast.queue */
	queue?: UNSTABLE_ToastQueue<ToastContent>;

	/** 화면상 배치 */
	placement?: "top-start" | "top" | "top-end" | "bottom-start" | "bottom" | "bottom-end";

	/** 닫기 버튼 접근명 */
	closeLabel?: string;

	/** 리전 랜드마크 접근명 */
	"aria-label"?: string;

	className?: string;
};

type ToastItemProps = {
	toast: QueuedToast<ToastContent>;
	queue: UNSTABLE_ToastQueue<ToastContent>;
	closeLabel: string;
	enter: "top" | "bottom";
};

/** `toast.update` 로 바뀐 내용. 앱이 react-aria 의 큐를 직접 넘겼으면 처음 내용 그대로다. */
const useToastContent = (toast: QueuedToast<ToastContent>, queue: UNSTABLE_ToastQueue<ToastContent>): ToastContent => {
	const managed = queue instanceof ManagedToastQueue ? queue : undefined;
	const { key } = toast;
	const read = () => managed?.contentOf(key) ?? toast.content;
	const subscribe = useCallback((listener: () => void) => managed?.subscribeContent(listener) ?? (() => {}), [managed]);

	useEffect(() => managed?.show(key), [managed, key]);

	return useSyncExternalStore(subscribe, read, read);
};

/**
 * 토스트 안의 할 일 단추. 진행이 끝나 단추만 사라질 때 거기 있던 포커스를 닫기 단추로 옮긴다.
 *
 * 그냥 사라지면 포커스가 `body` 로 떨어지고, 영역은 포커스가 나간 줄을 몰라 시간이 영영 멈춘다.
 */
const ToastButton = ({
	label,
	onPress,
	onVanish,
}: {
	label: string;
	onPress: () => void;
	/** 포커스를 가진 채 사라질 때 */
	onVanish: () => void;
}) => {
	const button = useRef<HTMLButtonElement>(null);
	const vanish = useRef(onVanish);

	useLayoutEffect(() => {
		const element = button.current;
		return () => {
			if (element === document.activeElement) vanish.current();
		};
	}, []);

	return (
		<Button
			ref={button}
			size="sm"
			color="neutral"
			buttonStyle="plain"
			sizing="compact"
			label={label}
			onPress={onPress}
			className="ui:shrink-0"
		/>
	);
};

const ToastItem = ({ toast, queue, closeLabel, enter }: ToastItemProps) => {
	const labels = useLabels();
	const {
		title,
		description,
		color = "default",
		icon,
		action,
		progress,
		onCancel,
		cancelLabel = labels.cancel,
	} = useToastContent(toast, queue);

	// 색별 기본 글리프는 Alert·Banner·Result 와 같은 공유 맵에서 온다(status-icon.ts).
	// 색만으로 의미를 전달하지 않게 해 WCAG 1.4.1 을 만족시킨다.
	const defaultGlyph = DEFAULT_STATUS_ICON[color];

	// icon 이 명시되면(null 포함) 그것을 따르고, undefined 일 때만 기본 아이콘을 쓴다.
	const resolvedIcon =
		icon !== undefined ? icon : defaultGlyph !== undefined ? <SystemIcon name={defaultGlyph} /> : null;

	const closeButton = useRef<HTMLButtonElement>(null);
	// 토스트째 닫히는 중이면 닫기 단추도 함께 사라진다. 그때는 react-aria 가 다음 자리를 정한다.
	const keepFocus = () => {
		if (queue instanceof ManagedToastQueue && queue.contentOf(toast.key) !== undefined) closeButton.current?.focus();
	};
	const canCancel = progress !== undefined && onCancel !== undefined;
	// 첫 줄의 높이는 `Alert` 와 같은 규칙이다.
	const hasAction = action !== undefined || canCancel;

	return (
		<AriaToast
			toast={toast}
			className={toastCva({ color, enter })}
			style={{ viewTransitionName: `toast-${toast.key}` }}
		>
			{/*
			 * 여기서 막는 것은 **접근명 오염이 아니다.** useToast 가 role="alertdialog" 에
			 * aria-labelledby=titleId 를 명시하므로(useToast.mjs) 접근명은 title 로 고정되고
			 * 형제 텍스트는 애초에 집계되지 않는다 — MenuItem 과 전제가 다르다.
			 * 막는 것은 아이콘이 **다이얼로그 콘텐츠**로 AT 탐색에 노출되는 것이다.
			 *
			 * `Icon` 은 라벨이 없으면 스스로 `aria-hidden` 을 달므로 이 래퍼 없이도 안전하다.
			 * 래퍼가 남아 있는 이유는 `icon` 의 타입이 `ReactNode` 라서, 그 보호를 받지 못하는
			 * 노드(`<img alt="...">`·이모지 `<span>` 등)도 들어올 수 있기 때문이다.
			 * 즉 `Icon` 을 위한 중복 방어가 아니라 **슬롯 계약**이다(Menu.tsx 와 같은 이유).
			 */}
			{resolvedIcon !== null ? (
				<span aria-hidden="true" className={alertLineCva({ action: hasAction })}>
					<IconSizeContext value="control">{resolvedIcon}</IconSizeContext>
				</span>
			) : null}

			<div className={alertTextCva({ action: hasAction })}>
				<AriaToastContent>
					<Text slot="title" className={toastTitleCva()}>
						{title}
					</Text>

					{description !== undefined ? (
						<Text slot="description" className={toastDescriptionCva({ color })}>
							{description}
						</Text>
					) : null}
				</AriaToastContent>

				{/* `AriaToastContent` 는 `role="alert"` 라 바뀔 때마다 읽힌다. 진행률은 그 밖에 둔다. */}
				{progress === undefined ? null : (
					<Progress
						aria-label={title}
						{...(progress === "indeterminate" ? { isIndeterminate: true } : { value: progress, showValue: true })}
						className="ui:mt-1"
					/>
				)}
			</div>

			{canCancel ? (
				<ToastButton
					label={cancelLabel}
					onPress={() => {
						queue.close(toast.key);
						onCancel();
					}}
					onVanish={keepFocus}
				/>
			) : null}

			{action !== undefined ? (
				<ToastButton label={action.label ?? labels.undo} onPress={action.onPress} onVanish={keepFocus} />
			) : null}

			{/*
			 * RAC 의 ButtonContext 슬롯(slot="close")을 쓰지 않는다 — 슬롯 소비에는
			 * useSlottedContext 어댑터가 필요한데(NumberInput 스텝퍼 전례) 여기선
			 * queue.close 를 직접 부르면 끝이다. 대신 로케일 문자열이 오지 않으므로
			 * 접근명은 closeLabel prop 이 책임진다.
			 */}
			<div className={alertLineCva({ action: hasAction })}>
				<InsetIconButton
					ref={closeButton}
					size="sm"
					label={closeLabel}
					icon={<SystemIcon name="close" />}
					onPress={() => queue.close(toast.key)}
				/>
			</div>
		</AriaToast>
	);
};

const FIRST_BUTTON = '[role="alertdialog"] button';

/**
 * react-aria 의 랜드마크 이동(F6)이 데려온 포커스를 가장 새 알림의 첫 단추로 보낸다. 다른 랜드마크가 없으면 F6 을 다시 눌렀을 때
 * 있던 자리로 돌려보낸다. 그냥 두면 차례가 이 영역 하나라 제자리를 돈다.
 */
const followF6 = (region: HTMLDivElement | null) => {
	if (region === null) return;
	let cameFrom: EventTarget | null = null;
	const onFocusIn = ({ target, relatedTarget }: FocusEvent) => {
		if (!region.contains(relatedTarget as Node | null)) cameFrom = relatedTarget;
		if (target === region) region.querySelector<HTMLElement>(FIRST_BUTTON)?.focus();
	};
	// 차례의 끝에서 나온다. 이 뒤에 react-aria 가 처음 랜드마크로 간다. 그래도 그대로면 갈 곳이 없는 것이다.
	const onLastLandmark = () => {
		const { activeElement } = document;
		queueMicrotask(() => {
			if (document.activeElement !== activeElement || !region.contains(activeElement)) return;
			if (cameFrom instanceof HTMLElement && cameFrom.isConnected) cameFrom.focus();
			else if (activeElement instanceof HTMLElement) activeElement.blur();
		});
	};
	region.addEventListener("focusin", onFocusIn);
	region.addEventListener("react-aria-landmark-navigation", onLastLandmark);
	return () => {
		region.removeEventListener("focusin", onFocusIn);
		region.removeEventListener("react-aria-landmark-navigation", onLastLandmark);
	};
};

/** 보이는 알림이 있나 */
const useHasToasts = (queue: UNSTABLE_ToastQueue<ToastContent>) =>
	useSyncExternalStore(
		useCallback((listener) => queue.subscribe(listener), [queue]),
		() => queue.visibleToasts.length > 0,
		() => false,
	);

const ToastRegion = ({
	queue = defaultToaster.queue,
	placement = "bottom-end",
	closeLabel,
	"aria-label": ariaLabel,
	className,
}: ToastRegionProps) => {
	const labels = useLabels();
	const scope = useScopeAttributes();

	// placement 6종 중 진입 애니메이션에 영향을 주는 것은 세로축뿐이다.
	const enter = placement.startsWith("top") ? "top" : "bottom";

	// react-aria 는 처음 그릴 때 한 번만 랜드마크로 올리는데, 알림이 없으면 그때 올릴 요소가 없다. 첫 알림과 함께 세운다.
	if (!useHasToasts(queue)) return <></>;

	return (
		<AriaToastRegion
			{...scope}
			ref={followF6}
			queue={queue}
			aria-label={ariaLabel ?? labels.notifications}
			className={twMerge(toastRegionCva({ placement }), className)}
		>
			{({ toast }) => <ToastItem toast={toast} queue={queue} closeLabel={closeLabel ?? labels.close} enter={enter} />}
		</AriaToastRegion>
	);
};

export { ToastRegion };

export type { ToastRegionProps };
