import { Children, type HTMLAttributes, isValidElement, type ReactNode, useState } from "react";

import { HeadlessLink } from "../../headless/HeadlessLink.tsx";
import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { useLabels } from "../../labels.ts";
import { twMerge } from "../../tw.ts";
import { InsetIconButton } from "../InsetIconButton.tsx";
import {
	breadcrumbCurrentCva,
	breadcrumbLinkCva,
	breadcrumbListCva,
	breadcrumbSeparatorCva,
} from "./breadcrumb.styles.ts";

type BreadcrumbProps = {
	"aria-label"?: string;
	separator?: ReactNode;
	maxItems?: number;
	itemsBeforeCollapse?: number;
	itemsAfterCollapse?: number;
	children: ReactNode;
	className?: string;
} & Omit<HTMLAttributes<HTMLElement>, "className" | "children" | "aria-label">;

type BreadcrumbItemProps = {
	/** 있으면 <a href>, 없으면 현재 위치(aria-current="page") */
	href?: string;
	children: ReactNode;
	className?: string;
} & Omit<HTMLAttributes<HTMLElement>, "className" | "children">;

const BreadcrumbItem = ({ href, children, className, ...rest }: BreadcrumbItemProps) => {
	if (href === undefined) {
		return (
			<span {...rest} aria-current="page" className={twMerge(breadcrumbCurrentCva(), className)}>
				{children}
			</span>
		);
	}
	return (
		<HeadlessLink {...rest} href={href} className={twMerge(breadcrumbLinkCva(), className)}>
			{children}
		</HeadlessLink>
	);
};

const Breadcrumb = ({
	"aria-label": ariaLabel,
	separator = <SystemIcon name="chevronRight" size="control-sm" />,
	maxItems,
	itemsBeforeCollapse = 1,
	itemsAfterCollapse = 1,
	children,
	className,
	...rest
}: BreadcrumbProps) => {
	const labels = useLabels();
	const [expanded, setExpanded] = useState(false);
	const items = Children.toArray(children).filter(isValidElement);
	const total = items.length;
	const collapsed = maxItems !== undefined && total > maxItems && !expanded;

	// 극단 파라미터에서 앞/뒤 슬라이스가 겹치는 것을 clamp 로 방지한다.
	// itemsBeforeCollapse + itemsAfterCollapse 가 전체 항목 수 이상이면(또는 음수면) 원래는
	// 앞 슬라이스 [0, before) 와 뒤 슬라이스 [total-after, total) 가 겹쳐 항목이 중복 렌더되거나
	// after 가 total 을 넘으면 slice(음수)가 앞쪽까지 되감아 잡았다. before+after <= total-1 로
	// 묶어 두 슬라이스를 서로소로 만들고, 최소 1개는 실제로 숨겨져 생략 버튼이 의미를 갖게 한다.
	const before = Math.max(0, Math.min(itemsBeforeCollapse, total - 1));
	const after = Math.max(0, Math.min(itemsAfterCollapse, total - 1 - before));

	const rendered: ReactNode[] = collapsed
		? [
				...items.slice(0, before),
				<InsetIconButton
					key="__expand"
					size="sm"
					label={labels.expandBreadcrumb}
					icon={<SystemIcon name="more" />}
					onPress={() => setExpanded(true)}
				/>,
				...items.slice(total - after),
			]
		: items;

	return (
		<nav {...rest} aria-label={ariaLabel ?? labels.breadcrumb} className={className}>
			<ol className={breadcrumbListCva()}>
				{rendered.map((item, i) => (
					// eslint-disable-next-line react/no-array-index-key -- 목록 항목은 순서 고정, 재정렬 없음
					<li key={i} className="ui:flex ui:items-center ui:gap-1">
						{item}
						{i < rendered.length - 1 ? (
							<span aria-hidden="true" className={breadcrumbSeparatorCva()}>
								{separator}
							</span>
						) : null}
					</li>
				))}
			</ol>
		</nav>
	);
};

export { Breadcrumb, BreadcrumbItem };
export type { BreadcrumbItemProps, BreadcrumbProps };
