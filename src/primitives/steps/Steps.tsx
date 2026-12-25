import {
	Children,
	createContext,
	type HTMLAttributes,
	isValidElement,
	type ReactElement,
	type ReactNode,
	useContext,
} from "react";

import { IconSizeContext } from "../../contexts.ts";
import { HeadlessButton } from "../../headless/HeadlessButton.tsx";
import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { useLabels } from "../../labels.ts";
import { twMerge } from "../../tw.ts";
import {
	collapseWidth,
	type STEP_COLLAPSE,
	stepConnectorCva,
	stepDescriptionCva,
	stepIndicatorCva,
	stepItemCva,
	stepLabelCva,
	stepsListCva,
	stepTextCva,
} from "./steps.styles.ts";

type STEP_STATUS = "complete" | "current" | "pending" | "error";
type ORIENTATION = "horizontal" | "vertical";

type StepsProps = {
	/** 활성 step index(0-based) */
	current: number;
	orientation?: ORIENTATION;
	/** 주면 지나온 단계와 지금 단계를 누를 수 있다. 화면을 옮기는 것은 앱이 한다. */
	onStepChange?: (index: number) => void;
	/** 아직 안 간 단계도 누를 수 있다. 순서대로 채우지 않아도 되는 폼에 준다. 못 가는 단계는 `Step` 의 `isDisabled` 로 막는다. */
	allowsAnyStep?: boolean;
	"aria-label"?: string;
	children: ReactNode;
	className?: string;
} & Omit<HTMLAttributes<HTMLOListElement>, "className" | "children" | "aria-label">;

type StepProps = {
	/** error 상태 오버라이드 */
	error?: boolean;
	/** 누를 수 없다. `onStepChange` 를 줬을 때만 뜻이 있다. */
	isDisabled?: boolean;
	description?: ReactNode;
	children: ReactNode;
	className?: string;
};

type StepRenderInfo = {
	index: number;
	status: STEP_STATUS;
	/** 현재 위치 여부(index===current). status 와 독립 — error 오버레이가 걸려도 위치는 유지된다. */
	isCurrent: boolean;
	orientation: ORIENTATION;
	isLast: boolean;
	collapse: STEP_COLLAPSE;
	onSelect?: () => void;
};
const StepRenderContext = createContext<StepRenderInfo | null>(null);

const deriveStatus = (index: number, current: number, error: boolean | undefined): STEP_STATUS =>
	error ? "error" : index < current ? "complete" : index === current ? "current" : "pending";

/** 설정 마커이자 렌더러 — Steps 가 감싼 StepRenderContext 를 읽어 <li> 를 그린다.
 *  `error` 는 Steps 가 step.props.error 로 읽어 status 계산에 쓰므로 여기서 구조분해하지 않는다. */
const Step = ({ description, children, className }: StepProps) => {
	const ctx = useContext(StepRenderContext);
	if (ctx === null) return null; // Steps 밖에서 단독 사용 시 아무것도 안 그린다
	const { index, status, isCurrent, orientation, isLast, collapse, onSelect } = ctx;

	const indicator = (
		<span aria-hidden="true" className={stepIndicatorCva({ status })}>
			<IconSizeContext value="control-sm">
				{status === "complete" ? (
					<SystemIcon name="check" />
				) : status === "error" ? (
					<SystemIcon name="error" />
				) : (
					index + 1
				)}
			</IconSizeContext>
		</span>
	);
	const labelBlock = (
		<span className={stepTextCva({ collapse: isCurrent ? "never" : collapse })}>
			<span className={stepLabelCva({ status })}>{children}</span>
			{description !== undefined ? <span className={stepDescriptionCva()}>{description}</span> : null}
		</span>
	);
	const content = (
		<>
			{indicator}
			{labelBlock}
		</>
	);

	return (
		<li
			className={twMerge(stepItemCva({ orientation, collapse }), className)}
			// aria-current 는 status 가 아니라 위치(index===current)로 판정한다 — error 는 시각/의미
			// 오버레이일 뿐 "현재 위치"가 아니므로, error+current 단계도 aria-current="step" 를 유지한다.
			aria-current={isCurrent ? "step" : undefined}
		>
			{onSelect !== undefined ? (
				// 자체 <button>(HeadlessButton) — 포커스 링은 outline-0(NOT outline-none) +
				// data-focus-visible:outline-2. outline-none 을 쓰면 --tw-outline-style 이 none 으로
				// 고정돼 뒤에 오는 outline-2 변형이 붙어도 화면엔 링이 안 보인다(`.ruler/30-package.md` 참고).
				<HeadlessButton
					onPress={onSelect}
					className="ui:outline-focus ui:flex ui:min-w-0 ui:cursor-pointer ui:items-center ui:gap-2 ui:rounded ui:outline-0 ui:focusvisible:outline-2 ui:focusvisible:outline-offset-2"
				>
					{content}
				</HeadlessButton>
			) : (
				<span className="ui:flex ui:min-w-0 ui:items-center ui:gap-2">{content}</span>
			)}
			{/* 연결선(장식) — orientation 별 가로/세로 채움(steps.styles.ts stepConnectorCva). */}
			{!isLast ? (
				<span
					aria-hidden="true"
					data-step-connector=""
					className={stepConnectorCva({ orientation, done: status === "complete" })}
				/>
			) : null}
		</li>
	);
};

const Steps = ({
	current,
	orientation = "horizontal",
	onStepChange,
	allowsAnyStep = false,
	"aria-label": ariaLabel,
	children,
	className,
	...rest
}: StepsProps) => {
	const labels = useLabels();
	const steps = Children.toArray(children).filter(isValidElement) as ReactElement<StepProps>[];
	return (
		<ol {...rest} aria-label={ariaLabel ?? labels.steps} className={twMerge(stepsListCva({ orientation }), className)}>
			{steps.map((step, index) => {
				const status = deriveStatus(index, current, step.props.error);
				// 상태가 아니라 자리로 본다. 오류가 난 지난 단계로도 돌아가 고칠 수 있어야 한다.
				const clickable =
					onStepChange !== undefined && step.props.isDisabled !== true && (allowsAnyStep || index <= current);
				const value: StepRenderInfo = {
					index,
					status,
					isCurrent: index === current,
					orientation,
					isLast: index === steps.length - 1,
					collapse: orientation === "horizontal" ? collapseWidth(steps.length) : "never",
					onSelect: clickable ? () => onStepChange(index) : undefined,
				};
				return (
					<StepRenderContext.Provider key={index} value={value}>
						{step}
					</StepRenderContext.Provider>
				);
			})}
		</ol>
	);
};

export { Step, Steps };
export type { STEP_STATUS, StepProps, StepsProps };
