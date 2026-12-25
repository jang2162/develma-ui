import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { useLabels } from "../../labels.ts";
import { Button, type ButtonProps } from "../../primitives/Button.tsx";
import { IconButton } from "../../primitives/IconButton.tsx";
import { SwapLabel } from "./SwapLabel.tsx";
import { useCopy } from "./useCopy.ts";

type CopyButtonProps = {
	/** 복사할 글. 만드는 데 비용이 들면 함수로 준다. 누른 때 부른다. */
	value: string | (() => string);

	/** 단추의 글. 한 화면에 여럿이면 무엇을 복사하는지 적는다: `주소 복사` */
	label?: string;

	/** 복사한 뒤 잠깐 보이고 낭독기가 읽는 글 */
	copiedLabel?: string;

	/** 「복사됨」이 남는 시간(ms). 기본 2000, `Infinity` 면 계속 남는다. */
	copiedDuration?: number;

	/** 브라우저가 복사를 막았을 때 보이고 낭독기가 읽는 글 */
	failedLabel?: string;

	/** 아이콘만 보인다. 글은 접근명과 툴팁이 된다. */
	isIconOnly?: boolean;

	buttonStyle?: "outline" | "plain";

	/** 복사에 성공한 뒤 */
	onCopied?: () => void;
} & Pick<ButtonProps, "size" | "shape" | "disabled" | "className">;

/** 낭독기만 읽는다. `fixed` 인 까닭: 자리를 차지하지 않고, 스크롤 상자의 높이도 늘리지 않는다. */
const ANNOUNCEMENT =
	"ui:pointer-events-none ui:fixed ui:top-0 ui:left-0 ui:size-px ui:overflow-hidden ui:whitespace-nowrap ui:[clip-path:inset(50%)]";

/** 옆의 값을 복사하는 단추. 값도 함께 보여야 하면 `CopyField` 를 쓴다. */
const CopyButton = ({
	value,
	label,
	copiedLabel,
	copiedDuration,
	failedLabel,
	isIconOnly = false,
	buttonStyle,
	onCopied,
	...rest
}: CopyButtonProps) => {
	const texts = useLabels();
	const { state, copy, announce } = useCopy(copiedDuration);

	const onClick = async () => {
		if (await copy(typeof value === "function" ? value() : value)) onCopied?.();
	};

	const labels = {
		idle: label ?? texts.copy,
		copied: copiedLabel ?? texts.copied,
		failed: failedLabel ?? texts.copyFailed,
	};
	const icon = <SystemIcon name={state === "copied" ? "check" : state === "failed" ? "error" : "copy"} />;

	return (
		<>
			{isIconOnly ? (
				<IconButton
					{...rest}
					label={labels[state]}
					icon={icon}
					buttonStyle={buttonStyle ?? "plain"}
					onClick={() => void onClick()}
				/>
			) : (
				<Button
					{...rest}
					color="neutral"
					buttonStyle={buttonStyle ?? "outline"}
					startIcon={icon}
					onClick={() => void onClick()}
				>
					{/* 실패한 글은 길어서 자리를 미리 잡아 두지 않는다. 그때만 폭이 바뀐다. */}
					{state === "failed" ? (
						labels.failed
					) : (
						<SwapLabel labels={[labels.idle, labels.copied]} shown={state === "copied" ? 1 : 0} />
					)}
				</Button>
			)}
			<span role="status" className={ANNOUNCEMENT}>
				{state === "idle" ? "" : announce(labels[state])}
			</span>
		</>
	);
};

export { CopyButton };
export type { CopyButtonProps };
