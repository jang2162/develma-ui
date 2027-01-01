import { type HTMLAttributes, type ReactNode, useMemo } from "react";

import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { useLabels } from "../../labels.ts";
import { twMerge } from "../../tw.ts";
import {
	DIFF_MORE,
	DIFF_MORE_CLOSED,
	DIFF_MORE_ICON,
	DIFF_MORE_OPEN,
	diffEmptyCva,
	diffGapCva,
	diffLineCva,
	diffRunCva,
	diffViewCva,
} from "./diff-view.styles.ts";

type DiffLineKind = "added" | "removed" | "unchanged";

type DiffRow = {
	/** `gap` 은 줄이 아니라 건너뛴 곳이다: `바뀌지 않은 12줄`, `@@ -10,7 +10,8 @@` */
	kind: DiffLineKind | "gap";

	/** 줄의 내용. 앞의 `+`, `-` 와 끝의 줄바꿈은 뺀다. */
	text: ReactNode;
};

type DiffViewProps = {
	/** 앱이 견준 결과. unified diff 글자는 `parseUnifiedDiff` 로 바꾼다. 보일 순서대로 준다. 다시 그릴 때 같은 배열을 주면 줄을 다시 만들지 않는다. */
	rows: readonly DiffRow[];

	/** 긴 줄을 꺾는다. `false` 면 꺾지 않고 상자 안에서 가로로 민다. 코드처럼 들여쓰기가 뜻인 글에 준다. */
	wrap?: boolean;

	/** 이 줄 수를 넘으면 나머지를 접는다. 스크립트가 없어도 펼쳐진다. */
	maxRows?: number;

	/** 접은 나머지를 펼치는 글 */
	moreLabel?: (count: number) => ReactNode;

	/** 펼친 뒤 다시 접는 글. `moreLabel` 만 주면 펼친 뒤에도 그 글이다. */
	lessLabel?: (count: number) => ReactNode;

	/** `rows` 가 비었을 때 보일 말 */
	emptyLabel?: ReactNode;

	/** 더한 줄 묶음 앞에서 낭독기가 읽는 말 */
	addedLabel?: string;

	/** 뺀 줄 묶음 앞에서 낭독기가 읽는 말 */
	removedLabel?: string;

	/** 그대로인 줄 묶음 앞에서 낭독기가 읽는 말. 없으면 바뀐 묶음이 어디서 끝났는지 들리지 않는다. */
	unchangedLabel?: string;

	className?: string;
} & Omit<HTMLAttributes<HTMLDivElement>, "className" | "children">;

type Run = { kind: DiffRow["kind"]; texts: ReactNode[] };

/** 이어진 같은 종류를 묶는다. 낭독기가 줄마다가 아니라 묶음마다 한 번 듣는다. */
const runsOf = (rows: readonly DiffRow[]): Run[] => {
	const runs: Run[] = [];
	for (const { kind, text } of rows) {
		const last = runs[runs.length - 1];
		if (last?.kind === kind) last.texts.push(text);
		else runs.push({ kind, texts: [text] });
	}
	return runs;
};

const RUN_TAG = { added: "ins", removed: "del", unchanged: "span" } as const;

/**
 * 두 글에서 바뀐 곳을 줄 단위로, 한 단으로 보인다. 견주는 일은 앱이 하고 결과만 준다.
 *
 * 골라서 복사하면 줄의 글만 나오고 `+`, `−` 와 건너뛴 곳의 말은 빠진다.
 */
const DiffView = ({
	rows,
	wrap = true,
	maxRows,
	moreLabel: moreLabelProp,
	lessLabel: lessLabelProp,
	emptyLabel: emptyLabelProp,
	addedLabel: addedLabelProp,
	removedLabel: removedLabelProp,
	unchangedLabel: unchangedLabelProp,
	className,
	...rest
}: DiffViewProps) => {
	const texts = useLabels();
	const moreLabel = moreLabelProp ?? texts.diffMore;
	const lessLabel = lessLabelProp ?? moreLabelProp ?? texts.diffLess;
	const foldedCount = rows.length - (maxRows ?? 0);
	const emptyLabel = emptyLabelProp === undefined ? texts.diffEmpty : emptyLabelProp;
	const addedLabel = addedLabelProp ?? texts.diffAdded;
	const removedLabel = removedLabelProp ?? texts.diffRemoved;
	const unchangedLabel = unchangedLabelProp ?? texts.diffUnchanged;
	// 수천 줄이어도 앱이 다시 그릴 때마다 줄을 새로 만들지 않게 붙들어 둔다.
	const [shown, folded] = useMemo(() => {
		const labels = { added: addedLabel, removed: removedLabel, unchanged: unchangedLabel };
		const draw = (part: readonly DiffRow[]) =>
			runsOf(part).map(({ kind, texts }, index) => {
				if (kind === "gap") {
					return texts.map((text, line) => (
						<span key={`${index}-${line}`} className={diffGapCva()}>
							{text}
						</span>
					));
				}
				const Tag = RUN_TAG[kind];
				const lineClass = diffLineCva({ kind });
				return (
					<Tag key={index} className={diffRunCva({ kind })}>
						<span className="ui:sr-only ui:select-none">{labels[kind]}</span>
						{texts.map((text, line) => (
							<span key={line} className={lineClass}>
								{/* 빈 상자는 복사할 때 줄로 세지 않는다. */}
								{text === "" ? <br /> : text}
							</span>
						))}
					</Tag>
				);
			});
		const cut = maxRows ?? rows.length;
		return [draw(rows.slice(0, cut)), rows.length > cut ? draw(rows.slice(cut)) : null];
	}, [rows, maxRows, addedLabel, removedLabel, unchangedLabel]);

	return (
		// 가로로 밀리는 상자는 키보드로도 닿아야 한다.
		<div role="group" tabIndex={wrap ? undefined : 0} {...rest} className={twMerge(diffViewCva({ wrap }), className)}>
			{rows.length === 0 ? <span className={diffEmptyCva()}>{emptyLabel}</span> : shown}
			{folded === null ? null : (
				<details className="ui:group/more">
					<summary className={DIFF_MORE}>
						<SystemIcon name="chevronDown" size="control-sm" className={DIFF_MORE_ICON} />
						<span className={DIFF_MORE_CLOSED}>{moreLabel(foldedCount)}</span>
						<span className={DIFF_MORE_OPEN}>{lessLabel(foldedCount)}</span>
					</summary>
					{folded}
				</details>
			)}
		</div>
	);
};

export { DiffView };
export type { DiffLineKind, DiffRow, DiffViewProps };
