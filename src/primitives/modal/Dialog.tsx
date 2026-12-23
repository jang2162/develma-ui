import { twMerge } from "../../tw.ts";
import { dialogPanelCva, modalOverlayCva } from "./modal.styles.ts";
import { ModalShell, type ModalShellProps } from "./ModalShell.tsx";

type DialogProps = Omit<ModalShellProps, "overlayClassName" | "panelClassName"> & {
	/** 크기 (max-width) */
	size?: "sm" | "md" | "lg" | "xl";

	/** 패널 className */
	className?: string;
};

const Dialog = ({ size = "md", className, ...props }: DialogProps) => {
	return (
		<ModalShell
			{...props}
			overlayClassName={modalOverlayCva({ placement: "center" })}
			panelClassName={twMerge(dialogPanelCva({ size }), className)}
		/>
	);
};

export { Dialog };

export type { DialogProps };
