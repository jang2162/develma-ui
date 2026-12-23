import { Fragment, type HTMLAttributes, type ReactNode, type Ref } from "react";

import { twMerge } from "../../tw.ts";
import { kbdGroupCva, kbdKeyCva, type MONO_SIZE } from "./typography.styles.ts";

/**
 * `keys`(조합) 와 `children`(단일 키) 중 **정확히 하나**를 받는 판별 유니온.
 * 둘 다 받으면 "어느 쪽이 이기는가"라는 질문이 생기고, 그 답은 문서에만 살게 된다
 * (`ListItem`·`SidebarItem` 이 같은 이유로 판별 유니온을 쓴다).
 */
type KbdProps = {
	/** `<kbd>`. 조합형에서는 **바깥** 것이다. */
	ref?: Ref<HTMLElement>;

	/** 크기 — `md`=`text-code`(14) · `sm`=`text-caption`(12). */
	size?: MONO_SIZE;

	/** className — 조합형에서는 **바깥** `<kbd>` 에 붙는다. */
	className?: string;
} & (
	| {
			/** 조합 키 목록. 2개 이상이면 바깥 `<kbd>` 안에 키마다 `<kbd>` 를 중첩한다. */
			keys: readonly ReactNode[];
			children?: never;
			/** 키 사이 구분자. 기본 `"+"`. */
			separator?: ReactNode;
	  }
	| { keys?: never; children: ReactNode; separator?: never }
) &
	Omit<HTMLAttributes<HTMLElement>, "className" | "children" | "color">;

/**
 * 키보드 키 primitive — 항상 `<kbd>` 다.
 *
 * 조합은 HTML 명세가 못박은 마크업을 그대로 낸다:
 * `<kbd><kbd>Ctrl</kbd>+<kbd>N</kbd></kbd>`. 바깥 `<kbd>` 는 "이건 하나의 입력이다"라는
 * 묶음일 뿐이라 키캡 크롬을 받지 않는다 — 주면 이중 키캡이 그려진다. 같은 이유로
 * **키가 1개면 감싸지 않는다.**
 *
 * 구분자에 `aria-hidden` 을 걸지 않는다 — "Control **plus** N" 은 스크린리더가 읽어야
 * 정확한 정보다.
 *
 * **플랫폼을 모른다.** `⌘` 를 쓸지 `Ctrl` 을 쓸지는 호출자가 정한다 — 렌더 중에
 * `navigator.userAgent` 를 읽으면 SSR 하이드레이션 불일치가 난다(`CommandPalette` 의
 * `isMacPlatform()` 이 effect 안에서만 불리는 이유가 이것이다).
 *
 * 색 축이 없다 — 키캡은 물리적 키의 그림이지 의미 색을 갖는 대상이 아니다.
 */
const Kbd = ({ keys, separator = "+", size = "md", className, children, ...rest }: KbdProps) => {
	if (keys !== undefined && keys.length > 1) {
		return (
			<kbd {...rest} className={twMerge(kbdGroupCva({ size }), className)}>
				{keys.map((key, i) => (
					// eslint-disable-next-line react/no-array-index-key -- 키 목록은 순서 고정, 재정렬 없음
					<Fragment key={i}>
						<kbd className={kbdKeyCva({ size })}>{key}</kbd>
						{i < keys.length - 1 ? separator : null}
					</Fragment>
				))}
			</kbd>
		);
	}

	return (
		// className 을 rest 뒤에 둬 호출자 rest 가 병합 결과를 덮지 못하게 한다.
		<kbd {...rest} className={twMerge(kbdKeyCva({ size }), className)}>
			{keys !== undefined ? keys[0] : children}
		</kbd>
	);
};

export { Kbd };

export type { KbdProps };
