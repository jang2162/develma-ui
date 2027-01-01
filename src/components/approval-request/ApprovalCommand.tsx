import { useState } from "react";

import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { useLabels } from "../../labels.ts";
import { Button } from "../../primitives/Button.tsx";
import {
	APPROVAL_CODE,
	APPROVAL_COMMAND,
	APPROVAL_CUT,
	APPROVAL_HIDDEN_LETTER,
	APPROVAL_MORE,
} from "./approval-request.styles.ts";
import { foldCommand, revealHidden } from "./command-text.ts";

const Code = ({ children }: { children: string }) => (
	<code className={APPROVAL_CODE}>
		{revealHidden(children).map(({ text, isHidden }, index) =>
			isHidden ? (
				<span key={index} className={APPROVAL_HIDDEN_LETTER}>
					{text}
				</span>
			) : (
				text
			),
		)}
	</code>
);

type ApprovalCommandProps = {
	command: string;
	fullCommand: string | undefined;
	isCut: boolean;
	/** 길어도 접지 않는다 */
	isWhole: boolean;
	/** 다 보이지 않는다는 글의 `id`. 허용하는 단추가 가리킨다. 다 보이면 비어 있다 */
	noteId: string;
};

/** 허락을 구하는 명령. 길면 가운데를 접고, 앱이 자른 것이면 그렇다고 적는다. */
const ApprovalCommand = ({ command, fullCommand, isCut, isWhole, noteId }: ApprovalCommandProps) => {
	const labels = useLabels();
	const [isUnfolded, setUnfolded] = useState(false);
	const [isFull, setFull] = useState(false);
	const showsFull = isFull && fullCommand !== undefined;
	// Windows 의 줄바꿈은 숨은 글자가 아니다.
	const text = (showsFull ? fullCommand : command).replace(/\r\n/g, "\n");
	const fold = showsFull || isWhole ? null : foldCommand(text);

	return (
		<div>
			<div className={APPROVAL_COMMAND}>
				<Code>{fold?.head ?? text}</Code>
				{fold === null ? null : (
					<>
						<button
							type="button"
							aria-expanded={isUnfolded}
							className={APPROVAL_MORE}
							onClick={() => setUnfolded(!isUnfolded)}
						>
							<SystemIcon name="chevronsUpDown" size="control-sm" />
							{(isUnfolded ? labels.commandLess : labels.commandMore)(fold.count, fold.unit)}
						</button>
						{isUnfolded ? <Code>{fold.middle}</Code> : null}
						<Code>{fold.tail}</Code>
					</>
				)}
			</div>
			<div className={isCut ? APPROVAL_CUT : undefined}>
				<div id={noteId}>
					{fold === null || isUnfolded ? null : (
						<span className="ui:sr-only">{labels.commandFolded(fold.count, fold.unit)}</span>
					)}
					{isCut && !showsFull ? labels.commandCut : null}
				</div>
				{fullCommand === undefined ? null : (
					<Button
						size="sm"
						color="neutral"
						buttonStyle="plain"
						aria-expanded={isFull}
						label={isFull ? labels.commandShowLess : labels.commandShowAll}
						onClick={() => setFull(!isFull)}
					/>
				)}
			</div>
		</div>
	);
};

export { ApprovalCommand };
