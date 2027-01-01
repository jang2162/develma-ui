import { twMerge } from "../../tw.ts";

/** 두 글을 겹쳐 두고 하나만 보인다. 글이 바뀌어도 단추의 폭이 움직이지 않는다. */
const SwapLabel = ({ labels, shown }: { labels: readonly string[]; shown: number }) => (
	<span className="ui:grid ui:text-start">
		{labels.map((label, index) => (
			<span
				key={index}
				aria-hidden={index !== shown || undefined}
				className={twMerge("ui:col-start-1 ui:row-start-1", index !== shown && "ui:invisible")}
			>
				{label}
			</span>
		))}
	</span>
);

export { SwapLabel };
