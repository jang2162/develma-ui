import type { ReactNode } from "react";
import { Dialog, DialogTrigger, Popover as AriaPopover } from "react-aria-components";

import { HideOutside } from "../../hide-outside.tsx";
import { twMerge } from "../../tw.ts";
import { useScopeAttributes } from "../../UIScope.tsx";
import { AfterClose } from "../after-close.tsx";
import { ComposingEscape } from "../ComposingEscape.tsx";
import { OVERLAY_SURFACE_BASE } from "../overlay.styles.ts";
import { OverlayEscape } from "../OverlayEscape.tsx";

type PopoverProps = {
	/** 제어 오픈 상태 */
	isOpen?: boolean;

	/** 비제어 초기 오픈 상태 */
	defaultOpen?: boolean;

	/** 오픈 상태 변경 콜백 */
	onOpenChange?: (isOpen: boolean) => void;

	/** PopoverTrigger + PopoverContent */
	children: ReactNode;
};

const Popover = ({ isOpen, defaultOpen, onOpenChange, children }: PopoverProps) => {
	return (
		<DialogTrigger isOpen={isOpen} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
			{children}
		</DialogTrigger>
	);
};

type PopoverTriggerProps = {
	/** 트리거로 사용할 단일 요소(예: Button) */
	children: ReactNode;
};

const PopoverTrigger = ({ children }: PopoverTriggerProps) => {
	return <>{children}</>;
};

type PopoverContentProps = {
	/** 배치. `bottom` 은 단추의 가운데에, `bottom start` 는 단추의 왼쪽 끝에 맞춘다. 자리가 없으면 반대쪽으로 뒤집힌다 */
	placement?: "top" | "top start" | "top end" | "bottom" | "bottom start" | "bottom end" | "start" | "end";

	/** 앵커와의 거리(px) */
	offset?: number;

	/** 패널 className */
	className?: string;

	/** 상자가 화면에서 사라지고 포커스가 돌아간 뒤에 부른다. 다음 창을 열거나 다른 곳에 포커스를 줄 때 쓴다 */
	onAfterClose?: () => void;

	/** 접근성 라벨(제목 없는 다이얼로그용) */
	"aria-label"?: string;

	/** 패널 내용 */
	children: ReactNode;
};

const PopoverContent = ({
	placement = "bottom",
	offset = 8,
	className,
	onAfterClose,
	"aria-label": ariaLabel,
	children,
}: PopoverContentProps) => {
	const scope = useScopeAttributes();

	return (
		<AriaPopover
			{...scope}
			placement={placement}
			offset={offset}
			className={twMerge(OVERLAY_SURFACE_BASE, "ui:min-w-40 ui:p-(--ui-gap)", className)}
		>
			<Dialog aria-label={ariaLabel} className="ui:outline-none">
				{({ close }) => (
					<>
						<HideOutside />
						<AfterClose run={onAfterClose} />
						<ComposingEscape />
						<OverlayEscape close={close} />
						{children}
					</>
				)}
			</Dialog>
		</AriaPopover>
	);
};

export { Popover, PopoverContent, PopoverTrigger };

export type { PopoverContentProps, PopoverProps, PopoverTriggerProps };
