import type { HTMLAttributes, ReactNode, Ref } from "react";

import { IconSizeContext } from "../../contexts.ts";
import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { useLabels } from "../../labels.ts";
import { twMerge } from "../../tw.ts";
import { hasContent } from "../../utils.ts";
import { InsetIconButton } from "../InsetIconButton.tsx";
import { DEFAULT_STATUS_ICON } from "../status-icon.ts";
import { type ALERT_COLOR, alertCva, alertLineCva, alertTextCva } from "./alert.styles.ts";

type AlertProps = {
	/** 상태 */
	color?: ALERT_COLOR;
	/** 제목 — 선택. heading 태그를 강제하지 않는다. */
	title?: ReactNode;
	/** 선행 아이콘. 미지정=색별 기본, null=끔, 그 외=그대로. */
	icon?: ReactNode | null;
	/** 할 일. 오른쪽에 놓이고 좁으면 아래로 내려간다. `size="sm"` 단추를 넣는다. */
	action?: ReactNode;
	/** 본문 */
	children?: ReactNode;
	/** 닫기 핸들러 — 주면 닫기 버튼을 렌더. */
	onClose?: () => void;
	/** 닫기 버튼 접근명 */
	closeLabel?: string;
	/** live-region 발화 강도. 미지정=비-live(role 없음). */
	live?: "polite" | "assertive";
	/** 바깥 상자. 처리 결과로 포커스를 옮길 때 `tabIndex={-1}` 과 함께 쓴다. */
	ref?: Ref<HTMLDivElement>;
	className?: string;
} & Omit<HTMLAttributes<HTMLDivElement>, "color" | "title" | "className" | "children">;

/**
 * 인라인·상시 상태/메시지 패널. Toast(동적·오버레이·transient)와 달리 인라인이고
 * 기본은 비-live 다(정적 "Callout" 용법이 마운트 시 발화하지 않게). 동적 알림은 `live` 로 켠다.
 *
 * 화면을 못 불러온 오류는 이것으로 보인다.
 *
 * @example
 * ```tsx
 * <Alert color="danger" action={<Button size="sm" label="다시 시도" color="neutral" />}>목록을 불러오지 못했습니다.</Alert>
 * ```
 */
const Alert = ({
	color = "default",
	title,
	icon,
	action,
	children,
	onClose,
	closeLabel,
	live,
	className,
	...rest
}: AlertProps) => {
	const labels = useLabels();
	// 색별 기본 글리프는 Toast·Banner·Result 와 같은 공유 맵에서 온다(status-icon.ts).
	const glyph = DEFAULT_STATUS_ICON[color];
	// icon 이 명시되면(null·false 포함) 그것을 따르고, undefined 일 때만 기본 아이콘을 쓴다.
	// 렌더 여부는 hasContent 가 정한다 — 빈 슬롯은 컨테이너 gap 만큼 유령 간격이 된다.
	const resolvedIcon = icon !== undefined ? icon : glyph !== undefined ? <SystemIcon name={glyph} /> : null;
	const role = live === "assertive" ? "alert" : live === "polite" ? "status" : undefined;

	const hasAction = hasContent(action);

	return (
		<div
			{...rest}
			{...(live !== undefined ? { role, "aria-live": live } : {})}
			className={twMerge(alertCva({ color }), className)}
		>
			<div className="ui:flex ui:min-w-0 ui:flex-1 ui:flex-wrap ui:items-start ui:justify-end ui:gap-x-3">
				{/* 글이 이 폭보다 좁아지면 할 일 단추가 아래로 내려간다. */}
				<div className="ui:flex ui:min-w-0 ui:flex-1 ui:basis-48 ui:items-start ui:gap-2">
					{hasContent(resolvedIcon) ? (
						<span aria-hidden="true" className={alertLineCva({ action: hasAction })}>
							<IconSizeContext value="control">{resolvedIcon}</IconSizeContext>
						</span>
					) : null}
					<div className={alertTextCva({ action: hasAction })}>
						{hasContent(title) ? <div className="ui:font-semibold">{title}</div> : null}
						{hasContent(children) ? <div>{children}</div> : null}
					</div>
				</div>
				{hasAction ? <div className="ui:flex ui:shrink-0 ui:items-center ui:gap-2">{action}</div> : null}
			</div>
			{onClose !== undefined ? (
				<div className={alertLineCva({ action: hasAction })}>
					<InsetIconButton
						size="sm"
						label={closeLabel ?? labels.close}
						icon={<SystemIcon name="close" />}
						onPress={onClose}
						className="ui:text-current"
					/>
				</div>
			) : null}
		</div>
	);
};

export { Alert };
export type { AlertProps };
