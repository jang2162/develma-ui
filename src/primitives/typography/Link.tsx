import type { AnchorHTMLAttributes, ReactNode, Ref } from "react";

import { HeadlessLink } from "../../headless/HeadlessLink.tsx";
import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { useLabels } from "../../labels.ts";
import { twMerge } from "../../tw.ts";
import {
	type LINK_COLOR,
	type LINK_UNDERLINE,
	linkCva,
	type TEXT_SIZE,
	type TEXT_WEIGHT,
} from "./typography.styles.ts";

/** `target="_blank"` 가 여는 창이 opener 를 만지지 못하게 하는 최소 토큰 집합. */
const BLANK_TARGET_REL = ["noopener", "noreferrer"] as const;

/**
 * `target="_blank"` 이면 `rel` 에 `noopener noreferrer` 를 **보장**한다.
 *
 * 호출자가 준 토큰은 순서를 지켜 보존하고 부족한 것만 뒤에 붙인다 — `rel="nofollow"` 를
 * 준 호출자에게서 그 의미를 빼앗지 않으면서, 보안 하드닝은 opt-out 할 수 없게 한다.
 * `_blank` 가 아니면 속성 자체를 만들지 않는다(호출자가 준 게 없는 한).
 */
const hardenRel = (target: string | undefined, rel: string | undefined): string | undefined => {
	if (target !== "_blank") return rel;

	const tokens = (rel ?? "").split(/\s+/).filter(Boolean);
	for (const required of BLANK_TARGET_REL) {
		if (!tokens.includes(required)) tokens.push(required);
	}
	return tokens.join(" ");
};

type LinkProps = {
	/** 안의 `<a>` */
	ref?: Ref<HTMLAnchorElement>;

	/**
	 * 이동할 주소. **필수다** — `href` 없는 `<a>` 는 포커스를 못 받고 키보드로 활성화되지
	 * 않으며 AT 가 링크로 읽지 않는다. 동작만 필요하면 그건 `Button` 이다.
	 */
	href: string;

	/** 본문 크기 램프. **생략하면 둘러싼 텍스트 크기를 그대로 물려받는다**(인라인 기본 용례). */
	size?: TEXT_SIZE;

	/** 글자색 — 기본 `primary`. 색 표면(`Alert`·`Toast`·`Banner`) 안에서는 `inherit`. */
	color?: LINK_COLOR;

	/** 밑줄 정책 — 기본 `always`(본문 안의 링크를 색만으로 구분하면 WCAG 1.4.1 위반). */
	underline?: LINK_UNDERLINE;

	/** 굵기. 생략하면 상속. */
	weight?: TEXT_WEIGHT;

	/**
	 * 외부(새 창) 링크 **표시·고지** 스위치.
	 *
	 * `target` 기본값을 `_blank` 로 만들고, 뒤에 장식 아이콘을 붙이고, `externalLabel` 을
	 * `sr-only` 로 접근명에 **덧붙인다**(덮지 않는다 — 음성 제어의 "가시 라벨 일치"를 깨지
	 * 않기 위해). 보안 `rel` 하드닝은 이 prop 과 무관하게 `target="_blank"` 면 항상 걸린다.
	 */
	external?: boolean;

	/** `external` 이 접근명에 덧붙이는 문구. */
	externalLabel?: string;

	/** className */
	className?: string;

	/** children */
	children?: ReactNode;
} & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "className" | "children" | "color">;

/**
 * 인라인 텍스트 링크.
 *
 * **순수 `<a href>` 다 — RAC `Link` 를 쓰지 않는다.** RAC `Link` 는 `usePress` 를 거쳐
 * 포인터 다운 시 대상 요소의 `user-select` 를 `none` 으로 써 넣고(`usePress.mjs` →
 * `textSelection.mjs`), 그래서 **본문 링크를 드래그 선택할 수 없게** 만든다. 또 `href` 가
 * 없거나 `isDisabled` 면 `<span role="link">` 로 떨어진다. 레일 항목(`SidebarItem`)에서는
 * 둘 다 무해하지만 문단 한가운데 있는 링크에는 결함이다.
 *
 * **`size` 를 생략하면 크기를 상속한다** — `<Text size="lg">…<Link/>…</Text>` 가 기대대로 된다.
 *
 * **`:visited` 스타일은 없다.** 브라우저 프라이버시 샌드박스가 `getComputedStyle` 에
 * 미방문 값을 돌려주므로 이 저장소의 가드 방식(절대값 실측)으로 검증할 수 없고, 색만
 * 바꿀 수 있어 새 색 토큰도 필요하다.
 */
const Link = ({
	href,
	size,
	color = "primary",
	underline = "always",
	weight,
	external = false,
	externalLabel,
	className,
	children,
	...rest
}: LinkProps) => {
	const labels = useLabels();
	// external 은 기본값만 제공한다 — 같은 탭에서 여는 외부 링크도 정당하므로
	// 호출자가 명시한 target 이 항상 이긴다.
	const target = rest.target ?? (external ? "_blank" : undefined);
	const rel = hardenRel(target, rest.rel);

	return (
		<HeadlessLink
			{...rest}
			href={href}
			target={target}
			rel={rel}
			// className 을 rest 뒤에 둬 호출자 rest 가 병합 결과를 덮지 못하게 한다.
			className={twMerge(linkCva({ size, color, underline, weight }), className)}
		>
			{children}
			{external ? (
				// 링크 전체를 기준으로 삼지 않는다. 카드를 통째로 누르게 하려고 링크의 `::after` 를 카드에 펴는 앱이 있다.
				<span className="ui:relative ui:inline-block">
					{/*
					 * Icon 의 base 가 `block` 이라 인라인 문맥에서 줄이 깨진다 — inline-block 으로 덮는다
					 * (Icon 이 twMerge(icon(...), className) 이라 뒤가 이긴다).
					 * 라벨을 주지 않으므로 Icon 이 스스로 aria-hidden 을 단다(장식).
					 */}
					<SystemIcon name="externalLink" size="control-sm" className="ui:ms-0.5" />
					<span className="ui:sr-only">{externalLabel ?? labels.opensInNewWindow}</span>
				</span>
			) : null}
		</HeadlessLink>
	);
};

export { Link };

export type { LinkProps };
