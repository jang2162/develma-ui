import { Children, type ReactNode } from "react";

/**
 * 고르면 굵어지는 글자의 자리를 미리 잡는다. 없으면 고를 때마다 칸 폭이 바뀌어 옆의 것들이 밀린다.
 *
 * 굵은 글자를 `::after` 로 겹쳐 폭만 차지하게 한다. 글자가 아닌 내용은 그대로 그린다.
 */
const SteadyText = ({ children }: { children?: ReactNode }) => {
	// `설정 {3}` 처럼 글자와 값이 섞이면 배열로 온다.
	const parts = Children.toArray(children);
	const isText = parts.length > 0 && parts.every((part) => typeof part === "string" || typeof part === "number");
	if (!isText) return children;

	const text = parts.join("");
	return (
		<span
			data-text={text}
			className="ui:inline-flex ui:min-w-0 ui:flex-col ui:after:invisible ui:after:h-0 ui:after:overflow-hidden ui:after:font-semibold ui:after:content-[attr(data-text)/'']"
		>
			{/* 줄을 바꾸는지는 놓인 곳이 정한다. 안 바꾸는 곳에서는 넘친 글을 말줄임한다. */}
			<span className="ui:overflow-hidden ui:text-ellipsis">{text}</span>
		</span>
	);
};

export { SteadyText };
