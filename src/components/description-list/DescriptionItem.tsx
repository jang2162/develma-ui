import type { HTMLAttributes, ReactNode } from "react";

import { twMerge } from "../../tw.ts";
import {
	DESCRIPTION_LIST_SIZE_TOKENS,
	descriptionDetailsCva,
	descriptionItemCva,
	descriptionTermCva,
} from "./description-list.styles.ts";
import { useDescriptionListContext } from "./DescriptionList.tsx";

type DescriptionItemProps = {
	/** 용어(`<dt>`). **필수** — 이름 없는 값은 읽을 수 없다. */
	term: ReactNode;

	/**
	 * 설명(`<dd>`) — 선택.
	 *
	 * **값이 falsy 여도 `<dd>` 는 렌더한다.** `hasContent` 로 접는 자리가 아니다:
	 * `<dt>` 가 보이는 이상 값 칸이 자리를 지켜야 열 정렬이 유지되고, `<dt>` 만 남으면
	 * 스크린리더가 용어를 읽고도 값이 무엇인지 알릴 수 없다. "값 없음" 표시("—")는
	 * 도메인 문구라 컴포넌트가 정하면 틀린 기본값이 된다(`EmptyState` 가 기본 아이콘 매핑을
	 * 두지 않은 것과 같은 원칙).
	 */
	children?: ReactNode;

	className?: string;
} & Omit<HTMLAttributes<HTMLDivElement>, "className" | "children">;

/**
 * 용어-설명 한 쌍. `<div><dt/><dd/></div>` 를 렌더한다.
 *
 * `<dl>` 의 콘텐츠 모델은 `<dt>`/`<dd>` 의 **직속 배치** 또는 **`<div>` 한 겹 래핑**만 허용한다.
 * 여기서 `<div>` 를 쓰는 이유는 행 요소가 있어야 구분선(`divide-y`)과 행 단위 `className` 이
 * 가능하기 때문이고, 그러면서 `grid-cols-subgrid` 로 컨테이너의 열 정의를 물려받아 열 정렬도
 * 함께 얻는다(Fragment 로 직속 배치하면 정렬은 되지만 행 요소를 잃는다).
 *
 * `<dl>` 밖에서 단독으로 쓰면 컨텍스트 기본값(md·horizontal)으로 그려지지만 HTML 은 무효다 —
 * 언제나 `DescriptionList` 안에 둔다.
 */
const DescriptionItem = ({ term, children, className, ...rest }: DescriptionItemProps) => {
	const { size, layout } = useDescriptionListContext();
	const tokens = DESCRIPTION_LIST_SIZE_TOKENS[size];

	return (
		<div {...rest} className={twMerge(descriptionItemCva({ layout }), tokens.row, className)}>
			<dt className={twMerge(descriptionTermCva(), tokens.term)}>{term}</dt>
			<dd className={twMerge(descriptionDetailsCva(), tokens.description)}>{children}</dd>
		</div>
	);
};

export { DescriptionItem };

export type { DescriptionItemProps };
