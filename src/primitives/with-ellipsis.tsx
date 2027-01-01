import { Children, type ReactNode } from "react";

/**
 * 이어진 글을 한 상자에 담는다. 좁은 자리에서 글이 넘치면 말줄임한다. flex 안의 글은 상자가 없으면 글자 한가운데가 그냥 잘리거나
 * 밖으로 넘친다.
 */
const withEllipsis = (content: ReactNode): ReactNode => {
	const parts = Children.toArray(content);
	const isText = (part: unknown) => typeof part === "string" || typeof part === "number";
	if (!parts.some(isText)) return content;
	const drawn: ReactNode[] = [];
	let text = "";
	const flush = () => {
		// 빈칸뿐인 글은 flex 가 그리지 않는다. 상자에 담으면 간격만 하나 늘어난다.
		if (text.trim() === "") drawn.push(text);
		else
			drawn.push(
				<span key={`text-${drawn.length}`} className="ui:min-w-0 ui:truncate">
					{text}
				</span>,
			);
		text = "";
	};
	for (const part of parts) {
		if (isText(part)) text += String(part);
		else {
			if (text !== "") flush();
			drawn.push(part);
		}
	}
	if (text !== "") flush();
	return drawn;
};

export { withEllipsis };
