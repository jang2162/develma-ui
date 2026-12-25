import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react";

import { useLabels } from "../../labels.ts";
import { twMerge } from "../../tw.ts";
import { resizeHandleCva } from "./resize-handle.styles.ts";

type ResizeHandleProps = {
	/** 무엇의 크기인지. 낭독기가 읽는다: `목록 폭` */
	label: string;

	/** 패널의 지금 크기(px) */
	value: number;
	minValue: number;
	maxValue: number;

	/** 두 번 누르거나 Enter 를 누르면 돌아갈 크기. 안 주면 되돌리기가 없다. */
	defaultValue?: number;

	/** 움직이는 동안 계속 부른다. 최소와 최대를 넘지 않는 정수다. */
	onChange: (value: number) => void;

	/** 다 움직인 뒤 한 번. 저장은 여기서 한다. */
	onChangeEnd?: (value: number) => void;

	/**
	 * 최소의 절반보다 더 끌거나, 최소에서 줄이는 화살표를 한 번 더 누르면 `true` 로 부른다. 앱이 패널을 접는다. 크기는 끌기 전으로
	 * 되돌려 두므로 다시 펴면 쓰던 크기다. 놓지 않고 다시 끌어 나오면 `false` 로 부른다.
	 */
	onCollapsedChange?: (isCollapsed: boolean) => void;

	/** 크기를 바꾸는 패널이 손잡이의 앞(왼쪽, 위)에 있는가 뒤(오른쪽, 아래)에 있는가 */
	panel?: "start" | "end";

	/** 선의 방향. 좌우를 나누면 `vertical`, 위아래를 나누면 `horizontal` */
	orientation?: "vertical" | "horizontal";

	/** 화살표 한 번에 움직이는 크기(px) */
	step?: number;

	/** 낭독기가 읽을 값. 기본은 `240픽셀` 꼴이다. */
	formatValue?: (value: number) => string;

	isDisabled?: boolean;
	className?: string;
};

/** 손이 손잡이 밖으로 나가도 커서를 지키고 글이 골라지지 않게 한다. */
const lockPage = (cursor: string | null) => {
	const { style } = document.documentElement;
	for (const [name, value] of [
		["cursor", cursor],
		["user-select", cursor && "none"],
		["-webkit-user-select", cursor && "none"],
	] as const) {
		if (value) style.setProperty(name, value);
		else style.removeProperty(name);
	}
};

type Drag = {
	pointerId: number;
	from: number;
	startValue: number;
	sign: 1 | -1;
	last: number;
	moved: boolean;
	isCollapsed: boolean;
};

/**
 * 두 칸 사이에서 패널의 크기를 바꾸는 손잡이. 크기는 앱이 들고 있고, 손잡이는 `flex` 줄에서 두 칸 사이에 둔다.
 *
 * 끌기, 화살표, Home 과 End(최소와 최대), 두 번 누르기와 Enter(기본값)를 받는다.
 */
const ResizeHandle = ({
	label,
	value,
	minValue,
	maxValue,
	defaultValue,
	onChange,
	onChangeEnd,
	onCollapsedChange,
	panel = "start",
	orientation = "vertical",
	step = 16,
	formatValue: formatValueProp,
	isDisabled = false,
	className,
}: ResizeHandleProps) => {
	const labels = useLabels();
	const formatValue = formatValueProp ?? labels.pixels;
	const [isDragging, setDragging] = useState(false);
	const drag = useRef<Drag>(null);

	const clamp = (size: number) => Math.max(minValue, Math.min(maxValue, Math.round(size)));

	/** 오른쪽(아래)으로 갈 때 패널이 커지면 1. 오른쪽에서 쓰는 글에서는 좌우가 뒤집힌다. */
	const signOf = (element: Element): 1 | -1 => {
		const isFlipped = orientation === "vertical" && getComputedStyle(element).direction === "rtl";
		return (panel === "start") === isFlipped ? -1 : 1;
	};

	const finish = () => {
		const current = drag.current;
		if (!current) return;
		drag.current = null;
		lockPage(null);
		setDragging(false);
		if (current.moved) onChangeEnd?.(current.last);
	};

	// 끄는 중에 사라지면(패널을 접었다) 놓는 이벤트가 오지 않는다. 페이지를 풀고 그때까지를 끝으로 친다.
	const finishRef = useRef(finish);
	useEffect(() => {
		finishRef.current = finish;
	});
	useEffect(() => () => finishRef.current(), []);

	const set = (size: number) => {
		const next = clamp(size);
		if (next === value) return;
		onChange(next);
		onChangeEnd?.(next);
	};

	/** 되돌리기는 화면의 크기가 그대로여도 알린다. 앱에 저장된 값이 지금의 최대보다 크면 보이는 것과 다르다. */
	const reset = () => {
		if (defaultValue === undefined) return;
		const next = clamp(defaultValue);
		onChange(next);
		onChangeEnd?.(next);
	};

	const positionOf = (event: PointerEvent) => (orientation === "vertical" ? event.clientX : event.clientY);

	const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
		if (isDisabled || event.button !== 0 || drag.current) return;
		try {
			// 붙잡아 두지 않으면 iframe 위로 나간 순간 움직임이 끊긴다.
			event.currentTarget.setPointerCapture(event.pointerId);
		} catch {
			// 앱의 시험이 만든 포인터는 붙잡을 수 없고, jsdom 에는 이 함수가 없다.
		}
		drag.current = {
			pointerId: event.pointerId,
			from: positionOf(event),
			startValue: value,
			sign: signOf(event.currentTarget),
			last: value,
			moved: false,
			isCollapsed: false,
		};
		lockPage(orientation === "vertical" ? "col-resize" : "row-resize");
		setDragging(true);
	};

	const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
		const current = drag.current;
		if (current?.pointerId !== event.pointerId) return;
		const wanted = current.startValue + (positionOf(event) - current.from) * current.sign;
		const isCollapsed = onCollapsedChange !== undefined && wanted < minValue / 2;
		const next = isCollapsed ? clamp(current.startValue) : clamp(wanted);
		if (isCollapsed !== current.isCollapsed) {
			current.isCollapsed = isCollapsed;
			// 크기가 그대로여도 접힌 것을 저장하게 끝을 알린다.
			current.moved = true;
			onCollapsedChange?.(isCollapsed);
		}
		if (next === current.last) return;
		current.last = next;
		current.moved = true;
		onChange(next);
	};

	const onPointerEnd = (event: PointerEvent<HTMLDivElement>) => {
		if (drag.current?.pointerId === event.pointerId) finish();
	};

	const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
		if (isDisabled || event.altKey || event.ctrlKey || event.metaKey) return;
		const [back, forward] = orientation === "vertical" ? ["ArrowLeft", "ArrowRight"] : ["ArrowUp", "ArrowDown"];
		const sign = signOf(event.currentTarget);
		const next = {
			[back as string]: value - step * sign,
			[forward as string]: value + step * sign,
			Home: minValue,
			End: maxValue,
		}[event.key];
		if (event.key === "Enter" && defaultValue !== undefined) {
			event.preventDefault();
			reset();
			return;
		}
		if (next === undefined) return;
		event.preventDefault();
		// 누르고 있어서 최소에 닿은 것은 접으려는 것이 아니다.
		if (next < value && value <= minValue && !event.repeat) onCollapsedChange?.(true);
		set(next);
	};

	return (
		<div
			role="separator"
			aria-label={label}
			aria-orientation={orientation}
			aria-valuenow={value}
			aria-valuemin={minValue}
			aria-valuemax={maxValue}
			aria-valuetext={formatValue(value)}
			aria-disabled={isDisabled || undefined}
			tabIndex={isDisabled ? undefined : 0}
			data-dragging={isDragging || undefined}
			className={twMerge(resizeHandleCva({ orientation, isDisabled, isDragging }), className)}
			onPointerDown={onPointerDown}
			onPointerMove={onPointerMove}
			onPointerUp={onPointerEnd}
			onPointerCancel={onPointerEnd}
			onLostPointerCapture={onPointerEnd}
			onDoubleClick={() => {
				if (!isDisabled) reset();
			}}
			onKeyDown={onKeyDown}
		/>
	);
};

export { ResizeHandle };
export type { ResizeHandleProps };
