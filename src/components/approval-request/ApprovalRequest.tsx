import {
	type HTMLAttributes,
	type ReactNode,
	type Ref,
	use,
	useEffect,
	useId,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import { useObjectRef } from "react-aria";

import { describeError } from "../../describe-error.ts";
import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { useLabels } from "../../labels.ts";
import { Button } from "../../primitives/Button.tsx";
import { TONE_TEXT } from "../../primitives/status-color.styles.ts";
import { STATUS_GLYPH_MAP } from "../../primitives/status-icon.ts";
import {
	IgnorePressContext,
	isPressWithin,
	isRepeatOfPressBefore,
	lastPress,
	useRecentPresses,
} from "../../recent-presses.ts";
import { useNow, useWakeAt } from "../../shared-clock.ts";
import { twMerge } from "../../tw.ts";
import { hasContent } from "../../utils.ts";
import {
	APPROVAL,
	APPROVAL_ANSWERS,
	APPROVAL_DESCRIPTION,
	APPROVAL_ERROR,
	APPROVAL_HEAD,
	APPROVAL_ICON,
	APPROVAL_NOTE,
	APPROVAL_PAIR,
	APPROVAL_RESULT,
	APPROVAL_TITLE,
	approvalTimeCva,
} from "./approval-request.styles.ts";
import { ApprovalCommand } from "./ApprovalCommand.tsx";

type APPROVAL_STATUS = "pending" | "allowed" | "denied" | "expired" | "cancelled";

/** 허용하는 답 하나. `id` 가 `onAnswer` 로 온다 */
type ApprovalAnswer = { id: string; label: string };

type ApprovalRequestProps = {
	ref?: Ref<HTMLDivElement>;

	/** 무엇을 하려는가. 「지난 백업 삭제」 */
	title: ReactNode;

	/** 누가, 무엇으로 */
	description?: ReactNode;

	/** 얼마나 위험한가. 기본 `warn` */
	color?: "info" | "warn" | "danger";

	/** 제목과 명령 사이에 둘 것: 바뀌는 내용, 허용하면 넓어지는 것 */
	children?: ReactNode;

	/**
	 * 하려는 명령. 받은 글자 그대로 보인다. 길면 앞과 끝을 두고 가운데만 접고, 안 보이거나 글의 차례를 뒤집는 글자는 `\u{202E}` 처럼
	 * 드러낸다
	 */
	command?: string;

	/** `command` 가 앱이 줄인 것일 때의 전체. 「전체 보기」 가 생긴다 */
	fullCommand?: string;

	/** `command` 가 잘린 것인가. 그렇다고 적는다. `fullCommand` 를 주면 저절로 그렇다 */
	isCommandCut?: boolean;

	/**
	 * 명령을 처음부터 다 보인다. 가운데를 접지 않고, `fullCommand` 가 있으면 `command` 대신 그것을 보인다. 길면 카드가 길어진다. 앞뒤의
	 * 이야기를 보지 않고 답하는 자리에 쓴다. 전체도 앱이 자른 것이면 그것을 `command` 로 주고 `isCommandCut` 을 켠다
	 */
	showWholeCommand?: boolean;

	/** 이때가 지나면 답할 수 없다. 남은 시간이 보인다 */
	expiresAt?: Date | number | string;

	/** 지금의 상태. `pending` 이 아니면 단추 자리에 결과를 적는다 */
	status?: APPROVAL_STATUS;

	/** 결과에 덧붙일 글: 무엇을 골랐는지, 왜 닫혔는지 */
	outcome?: ReactNode;

	/** 허용하는 단추들. 기본은 「허용」(`allow`) 하나다 */
	answers?: readonly ApprovalAnswer[];

	/** 거부하는 단추의 글. 기본 「거부」 */
	denyLabel?: string;

	/**
	 * 답했다. 거부는 `"deny"`, 나머지는 `answers` 의 `id` 다. 만료된 뒤에 누른 것은 오지 않는다. 프로미스를 돌려주면 끝날 때까지 단추를
	 * 막고, 던지면 까닭을 적고 다시 연다
	 */
	onAnswer?: (answer: string) => unknown;

	/** 앱이 보내고 있는 답. 서버가 확정할 때까지 막아 두려면 쓴다 */
	pendingAnswer?: string;

	/** 지금은 답을 보낼 수 없다: 연결이 끊겼을 때 */
	isDisabled?: boolean;

	/** 이 사람이 답할 수 없는 까닭. 단추 대신 보인다 */
	blockedReason?: ReactNode;

	/** 앱이 아는 실패 */
	error?: ReactNode;

	/** `onAnswer` 가 던졌을 때 보일 글. 안 주면 던진 `Error` 의 `message` 다 */
	errorMessage?: ReactNode | ((error: unknown) => ReactNode);
} & Omit<HTMLAttributes<HTMLDivElement>, "title" | "children" | "color" | "role">;

/** 남은 시간을 주의색으로 적기 시작하는 때(초) */
const SOON = 60;

const RESULT = {
	allowed: { icon: "success", label: "approvalAllowed" },
	denied: { icon: "ban", label: "approvalDenied" },
	expired: { icon: "clock", label: "approvalExpired" },
	cancelled: { icon: "ban", label: "approvalCancelled" },
} as const;

const TimeLeft = ({ expires }: { expires: number }) => {
	const labels = useLabels();
	const now = useNow();
	const left = now === null ? 0 : Math.ceil((expires - now) / 1000);
	useWakeAt(left > 0 ? expires - (left - 1) * 1000 : null);
	return left > 0 ? <span className={approvalTimeCva({ soon: left <= SOON })}>{labels.timeLeft(left)}</span> : null;
};

type AnswersProps = Pick<ApprovalRequestProps, "answers" | "denyLabel" | "isDisabled" | "pendingAnswer"> & {
	noteId: string | undefined;
	onPress: (answer: string, press: { detail: number }) => void;
	/** 초점을 쥔 채 사라진다 */
	onLeaveWithFocus: () => void;
};

const Answers = ({
	answers,
	denyLabel,
	isDisabled = false,
	pendingAnswer,
	noteId,
	onPress,
	onLeaveWithFocus,
}: AnswersProps) => {
	const labels = useLabels();
	const box = useRef<HTMLDivElement>(null);
	const leave = useRef(onLeaveWithFocus);
	// 단추가 화면에서 빠지기 바로 앞이다. 빠진 뒤에는 초점이 어디 있었는지 알 수 없다.
	useLayoutEffect(
		() => () => {
			if (box.current?.contains(document.activeElement)) leave.current();
		},
		[],
	);

	const render = ({ id, label }: ApprovalAnswer, describedBy?: string) => (
		<Button
			key={id}
			size="sm"
			color="neutral"
			label={label}
			aria-describedby={describedBy}
			loading={pendingAnswer === id}
			disabled={isDisabled || (pendingAnswer !== undefined && pendingAnswer !== id)}
			// 막아도 초점을 잃지 않는다.
			disabledMode="aria"
			onClick={(event) => onPress(id, event)}
		/>
	);
	const [first, ...others] = answers ?? [{ id: "allow", label: labels.allow }];
	return (
		<div ref={box} className={APPROVAL_ANSWERS}>
			<span className={APPROVAL_PAIR}>
				{render({ id: "deny", label: denyLabel ?? labels.deny })}
				{first === undefined ? null : render(first, noteId)}
			</span>
			{others.map((answer) => render(answer, noteId))}
		</div>
	);
};

/**
 * 사람의 허락을 구하는 카드. 누가 무엇을 하려는지, 그 명령과 남은 시간을 보이고 답을 받는다. 답한 뒤에도 남아 결과를 보인다.
 *
 * 거부가 앞이고 무게가 같다. 떠도 초점을 가져오지 않으므로, 떴다는 것은 앱이 알린다(알림, 입력칸 위의 줄). 카드로 데려갈 때는 `ref` 에
 * 초점을 준다. 초점은 카드에 서고 단추에 서지 않는다.
 *
 * **한 자리에서 요청을 갈아 끼우면 요청마다 `key` 를 준다.** 없으면 앞 요청의 단추에 있던 초점이 다음 요청의 단추에 그대로 있다.
 *
 * @example
 * ```tsx
 * <ApprovalRequest
 * 	key={request.id}
 * 	title="지난 백업 삭제"
 * 	description="@서고지기 · Bash"
 * 	color="danger"
 * 	command={request.command}
 * 	expiresAt={request.expiresAt}
 * 	status={request.status}
 * 	onAnswer={(answer) => api.answer(request.id, answer)}
 * />
 * ```
 */
const ApprovalRequest = ({
	ref: forwardedRef,
	title,
	description,
	color = "warn",
	children,
	command,
	fullCommand,
	isCommandCut = fullCommand !== undefined,
	showWholeCommand = false,
	expiresAt,
	status = "pending",
	outcome,
	answers,
	denyLabel,
	onAnswer,
	pendingAnswer,
	isDisabled,
	blockedReason,
	error: errorOfApp,
	errorMessage,
	className,
	...rest
}: ApprovalRequestProps) => {
	const labels = useLabels();
	const [severityId, titleId, noteId] = [useId(), useId(), useId()];
	const card = useObjectRef(forwardedRef);

	const expires = expiresAt === undefined ? Number.NaN : new Date(expiresAt).getTime();
	const now = useNow();
	const isLate = status === "pending" && now !== null && expires <= now;
	useWakeAt(status === "pending" && !isLate && !Number.isNaN(expires) ? expires : null);
	const shown = isLate ? "expired" : status;
	const isPending = shown === "pending";
	const canAnswer = isPending && !hasContent(blockedReason);
	// 처음부터 전체를 보이면 줄인 것과 펴는 단추는 둘 까닭이 없다.
	const isFullShown = showWholeCommand && fullCommand !== undefined;
	const shownCommand = isFullShown ? fullCommand : command;

	useRecentPresses();
	const ignoreFor = use(IgnorePressContext);
	const [opener] = useState(lastPress);
	const appearedAt = useRef(0);
	useEffect(() => {
		appearedAt.current = performance.now();
	}, []);

	const [ownAnswer, setOwnAnswer] = useState<string>();
	const [ownError, setOwnError] = useState<ReactNode>(null);
	const [, redraw] = useState(0);
	// 상태는 다음 그림에서야 바뀐다. 그 전에 이어 누른 것도 여기서 막는다.
	const isSending = useRef(false);
	const error = ownAnswer === undefined ? (ownError ?? errorOfApp) : null;

	const press = async (answer: string, { detail }: { detail: number }) => {
		if (isSending.current) return;
		if (detail > 1 || isRepeatOfPressBefore(appearedAt.current)) return;
		if (ignoreFor > 0 && isPressWithin(appearedAt.current, ignoreFor, opener)) return;
		// 컴퓨터가 자다 깨면 타이머가 아직 안 울렸을 수 있다.
		if (expires <= Date.now()) {
			redraw((count) => count + 1);
			return;
		}
		isSending.current = true;
		setOwnError(null);
		try {
			const answering = onAnswer?.(answer);
			if (answering instanceof Promise) setOwnAnswer(answer);
			await answering;
		} catch (caught) {
			setOwnError(describeError(caught, errorMessage, labels.actionFailed));
		} finally {
			isSending.current = false;
			setOwnAnswer(undefined);
		}
	};

	const hadFocus = useRef(false);
	useLayoutEffect(() => {
		if (!hadFocus.current) return;
		hadFocus.current = false;
		card.current?.focus({ preventScroll: true });
	}, [canAnswer, card]);

	return (
		<div
			ref={card}
			tabIndex={-1}
			aria-labelledby={rest["aria-label"] === undefined ? `${severityId} ${titleId}` : undefined}
			{...rest}
			role="group"
			className={twMerge(APPROVAL, className)}
		>
			<div className={APPROVAL_HEAD}>
				<span id={severityId} role="img" aria-label={labels.approvalSeverity(color)} className={APPROVAL_ICON}>
					<SystemIcon
						name={STATUS_GLYPH_MAP[color]}
						size="control"
						className={isPending ? TONE_TEXT[color] : "ui:text-muted"}
					/>
				</span>
				<div className="ui:min-w-0">
					<div id={titleId} className={APPROVAL_TITLE}>
						{title}
					</div>
					{hasContent(description) ? <div className={APPROVAL_DESCRIPTION}>{description}</div> : null}
				</div>
				{isPending ? <TimeLeft expires={expires} /> : null}
			</div>
			{children}
			{shownCommand === undefined ? null : (
				<ApprovalCommand
					command={shownCommand}
					fullCommand={isFullShown ? undefined : fullCommand}
					isCut={isCommandCut && !isFullShown}
					isWhole={showWholeCommand}
					noteId={noteId}
				/>
			)}
			<div>
				{canAnswer ? (
					<Answers
						{...{ answers, denyLabel, isDisabled }}
						pendingAnswer={pendingAnswer ?? ownAnswer}
						noteId={shownCommand === undefined ? undefined : noteId}
						onPress={(answer, event) => void press(answer, event)}
						onLeaveWithFocus={() => {
							hadFocus.current = true;
						}}
					/>
				) : null}
				{isPending && !canAnswer ? <div className={APPROVAL_NOTE}>{blockedReason}</div> : null}
				{/* 비어 있을 때부터 있어야 낭독기가 채워진 것을 읽는다. */}
				<div role="status">
					{isPending ? null : (
						<div className={APPROVAL_RESULT}>
							<SystemIcon
								name={RESULT[shown].icon}
								size="control"
								className={shown === "allowed" ? "ui:text-success-text" : "ui:text-muted"}
							/>
							<span className="ui:shrink-0 ui:font-semibold">{labels[RESULT[shown].label]}</span>{" "}
							<span className={APPROVAL_NOTE}>{isLate ? labels.approvalTooLate : outcome}</span>
						</div>
					)}
				</div>
			</div>
			{hasContent(error) && canAnswer ? (
				<div role="alert" className={APPROVAL_ERROR}>
					{error}
				</div>
			) : null}
		</div>
	);
};

export { ApprovalRequest };
export type { APPROVAL_STATUS, ApprovalAnswer, ApprovalRequestProps };
