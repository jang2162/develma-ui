import { Children, type HTMLAttributes, type ReactNode } from "react";

import type { DEFAULT_SIZE } from "../../constant.ts";
import { AvatarSizeContext } from "../../contexts.ts";
import { useLabels } from "../../labels.ts";
import { twMerge } from "../../tw.ts";
import { avatarCva, avatarGroupCva, avatarOverlapCva } from "./avatar.styles.ts";

type AvatarGroupProps = {
	/** Avatar 들 */
	children: ReactNode;

	/** 이 수를 넘으면 나머지를 "+N" 으로 접는다 */
	max?: number;

	/** 자식 Avatar 에 context 로 전달된다 — 자식의 size prop 을 이긴다 */
	size?: "xs" | DEFAULT_SIZE;

	className?: string;
} & Omit<HTMLAttributes<HTMLSpanElement>, "className" | "color" | "children">;

/**
 * 아바타를 겹쳐 쌓아 보여준다.
 *
 * role="group" 을 주지 않는다 — 아바타 목록에 그룹 시맨틱을 강제하면
 * 스크린리더 탐색이 오히려 장황해진다. 필요한 호출자가 aria-label 과 함께
 * 직접 감싼다.
 *
 * 나머지 props 는 컨테이너 `<span>` 으로 흘린다(`id`·`data-*`·`role`·`aria-label`) —
 * 위 결정으로 그룹 시맨틱을 호출자가 얹어야 하므로 그 통로가 필요하다.
 */
const AvatarGroup = ({ children, max, size = "md", className, ...rest }: AvatarGroupProps) => {
	const labels = useLabels();
	const items = Children.toArray(children);

	const visible = max !== undefined && items.length > max ? items.slice(0, max) : items;
	const overflowCount = items.length - visible.length;

	return (
		<AvatarSizeContext value={size}>
			<span {...rest} className={twMerge(avatarGroupCva(), avatarOverlapCva({ size }), className)}>
				{visible}

				{overflowCount > 0 ? (
					<span
						className={avatarCva({ size, shape: "circle" })}
						role="img"
						aria-label={labels.otherPeople(overflowCount)}
					>
						{`+${overflowCount}`}
					</span>
				) : null}
			</span>
		</AvatarSizeContext>
	);
};

export { AvatarGroup };

export type { AvatarGroupProps };
