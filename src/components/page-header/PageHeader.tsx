import type { HTMLAttributes, ReactNode, Ref } from "react";

import { Heading, type HeadingProps } from "../../primitives/typography/Heading.tsx";
import { twMerge } from "../../tw.ts";
import { hasContent } from "../../utils.ts";
import { PAGE_HEADER, PAGE_HEADER_END, PAGE_HEADER_TEXT, PAGE_HEADER_TITLE } from "./page-header.styles.ts";

type PageHeaderProps = {
	/** 화면의 제목 */
	title: ReactNode;

	/** 제목 위의 경로. `Breadcrumb` 를 넣는다. */
	breadcrumb?: ReactNode;

	/** 제목 옆의 상태. `Badge` 를 넣는다. 제목으로 읽히지 않는다. */
	badge?: ReactNode;

	/** 제목 아래의 설명 */
	children?: ReactNode;

	/** 오른쪽 끝의 단추. 좁으면 아래로 내려간다. */
	end?: ReactNode;

	level?: HeadingProps["level"];

	size?: HeadingProps["size"];

	/**
	 * 제목. 포커스를 받을 수 있다. 화면을 옮긴 뒤나, 창을 연 단추가 지운 항목과 함께 사라졌을 때
	 * (`Dialog` 의 `fallbackFocusRef`) 여기로 보낸다.
	 */
	titleRef?: Ref<HTMLHeadingElement>;

	className?: string;
} & Omit<HTMLAttributes<HTMLElement>, "title" | "children" | "className">;

/** 화면 맨 위의 제목 줄. 앱 전체의 맨 윗줄은 `AppHeader` 다. */
const PageHeader = ({
	title,
	breadcrumb,
	badge,
	children,
	end,
	level = 1,
	size,
	titleRef,
	className,
	...rest
}: PageHeaderProps) => (
	<header {...rest} className={twMerge(PAGE_HEADER, className)}>
		<div className={PAGE_HEADER_TEXT}>
			{breadcrumb}
			<div className={PAGE_HEADER_TITLE}>
				<Heading ref={titleRef} level={level} size={size} tabIndex={-1} className="ui:min-w-0 ui:wrap-anywhere">
					{title}
				</Heading>
				{badge}
			</div>
			{children}
		</div>
		{hasContent(end) ? <div className={PAGE_HEADER_END}>{end}</div> : null}
	</header>
);

export { PageHeader };
export type { PageHeaderProps };
