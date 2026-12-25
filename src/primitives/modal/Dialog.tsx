import { useState } from "react";

import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { useLabels } from "../../labels.ts";
import { twMerge } from "../../tw.ts";
import { InsetIconButton } from "../InsetIconButton.tsx";
import { SELECTED_ITEM } from "../selected.styles.ts";
import { dialogPanelCva, FILL_ALWAYS, modalOverlayCva } from "./modal.styles.ts";
import { ModalShell, type ModalShellProps } from "./ModalShell.tsx";

type DialogProps = Omit<ModalShellProps, "overlayClassName" | "panelClassName" | "controls"> & {
	/**
	 * 크기. `sm` 384, `md` 448, `lg` 512, `xl` 672, `2xl` 896px 까지 넓어지고 높이는 내용을 따른다.
	 *
	 * `window` 는 설정이나 미리보기처럼 안을 오가는 창이다. 1200×860 까지 커지고, 내용이 바뀌어도 크기가 그대로다. 640px 보다 좁은
	 * 화면에서는 화면을 채운다.
	 */
	size?: "sm" | "md" | "lg" | "xl" | "2xl" | "window";

	/**
	 * 머리에 화면 가득 키우는 단추를 둔다. 닫았다 다시 열어도 키운 채다. 이미 화면을 채우는 좁은 화면에서는 `window` 의 이 단추가
	 * 숨는다.
	 */
	isMaximizable?: boolean;

	/** 키우는 단추의 접근명 */
	maximizeLabel?: string;

	/** 패널 className */
	className?: string;
};

const Dialog = ({ size = "md", isMaximizable = false, maximizeLabel, className, ...props }: DialogProps) => {
	const labels = useLabels();
	const [isMaximized, setMaximized] = useState(false);
	const isWindow = size === "window";
	const isFilled = isMaximizable && isMaximized;
	const fill = isWindow ? "narrow" : "never";

	return (
		<ModalShell
			{...props}
			controls={
				isMaximizable ? (
					<InsetIconButton
						icon={<SystemIcon name={isMaximized ? "minimize" : "maximize"} />}
						label={maximizeLabel ?? labels.maximize}
						size="sm"
						aria-pressed={isMaximized}
						onClick={() => setMaximized(!isMaximized)}
						className={twMerge(isMaximized && SELECTED_ITEM, isWindow && "ui:max-[640px]:hidden")}
					/>
				) : undefined
			}
			overlayClassName={twMerge(modalOverlayCva({ placement: "center", fill: isFilled ? "always" : fill }))}
			panelClassName={twMerge(dialogPanelCva({ size, fill }), className, isFilled && FILL_ALWAYS)}
		/>
	);
};

export { Dialog };

export type { DialogProps };
