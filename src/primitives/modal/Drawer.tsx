import { twMerge } from "../../tw.ts";
import { drawerPanelCva, modalOverlayCva } from "./modal.styles.ts";
import { ModalShell, type ModalShellProps } from "./ModalShell.tsx";

type DrawerProps = Omit<ModalShellProps, "overlayClassName" | "panelClassName" | "controls" | "nav"> & {
	/** 가장자리 배치 */
	placement?: "start" | "end" | "top" | "bottom";

	/** 크기 — start/end 는 width, top/bottom 은 height */
	size?: "sm" | "md" | "lg";

	/** 패널 className */
	className?: string;
};

const Drawer = ({ placement = "end", size = "md", className, ...props }: DrawerProps) => {
	return (
		<ModalShell
			{...props}
			overlayClassName={modalOverlayCva({ placement })}
			panelClassName={twMerge(drawerPanelCva({ placement, size }), className)}
		/>
	);
};

export { Drawer };

export type { DrawerProps };
