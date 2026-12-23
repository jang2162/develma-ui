import { type RefObject, useCallback, useEffect, useState } from "react";

type UseScrollSpyOptions = {
	/** 추적할 대상 요소의 id 목록. **문서 순서대로** 준다(정렬하지 않는다). */
	ids: readonly string[];

	/**
	 * 스크롤 루트. 생략하면 문서(`document.scrollingElement`)를 쓴다.
	 *
	 * `current` 가 아직 `null` 이어도 된다 — 훅이 **프레임마다 다시 읽어** 루트가 붙는 순간
	 * 리스너를 건다(접힌 패널·탭 콘텐츠·다이얼로그 본문·`Suspense` 경계). `ref.current` 변화는
	 * 렌더를 유발하지 않으므로 이 재시도가 유일한 관측 수단이다. 재시도는 **루트를 한 번 찾으면
	 * 멈춘다** — 그 뒤 루트가 다른 요소로 교체되는 것은 계약 밖이다.
	 */
	root?: RefObject<HTMLElement | null>;
};

/** 스크롤 루트로 쓸 실제 요소. */
const resolveRoot = (root: UseScrollSpyOptions["root"]): HTMLElement | null =>
	root ? root.current : ((document.scrollingElement ?? document.documentElement) as HTMLElement);

/** 이 요소가 문서 스크롤 루트인가. 활성화 선과 이벤트 대상이 **같은 판정**을 써야 한다. */
const isDocumentRoot = (rootEl: HTMLElement): boolean =>
	rootEl === (document.scrollingElement ?? document.documentElement);

/**
 * 소수 픽셀 여유(px).
 *
 * "스크롤 가능한가"와 "바닥에 닿았는가"가 **같은 출처**를 써야 한다. 두 값이 갈리면 그 사이
 * 구간에서 둘 다 참이 되어, 최상단인데 바닥으로 판정된다(실측: 여지 1px 루트가 `scrollTop` 0
 * 에서 마지막 항목을 현재로 표시했다).
 */
const SCROLL_SLACK = 1;

/**
 * `--ui-anchor-scroll-offset` 을 px 로 읽는다.
 *
 * 루트에서 읽으므로 소비처가 `:root` 에 두든 스크롤 루트에 두든 캐스케이드가 그대로 적용된다.
 * `getPropertyValue` 는 **지정한 문자열 그대로**(`"48px"`·`"3rem"`)를 돌려주므로 계산이
 * 필요하다 — `px` 만 신뢰하고 나머지 단위는 임시 요소로 환산한다.
 *
 * **받는 것은 `<length>` 다 — `%` 가 아니다.** 이 토큰의 다른 소비자인 `scroll-margin` 이
 * 백분율을 받지 않기 때문이다(`scroll-padding` 과 다른 점이다). `%` 를 넣으면 CSS 팔은 값을
 * 무시하고 JS 팔만 움직여 착지 섹션과 표시 섹션이 어긋난다.
 *
 * 비-px 값일 때만 루트에 임시 요소를 넣었다 뺀다 — 강제 레이아웃이고, 루트를 보는 소비처
 * `MutationObserver` 를 자극한다. px 로 주면 이 경로를 아예 밟지 않는다.
 */
const readOffset = (rootEl: HTMLElement): number => {
	const raw = getComputedStyle(rootEl).getPropertyValue("--ui-anchor-scroll-offset").trim();
	if (raw === "") return 0;
	if (raw.endsWith("px")) return Number.parseFloat(raw) || 0;

	// rem·em 등 — 브라우저에 환산을 맡긴다. 루트에 넣어야 `em` 이 루트 폰트 크기로 풀린다.
	const probe = document.createElement("div");
	probe.style.cssText = `position:absolute;visibility:hidden;height:${raw}`;
	rootEl.append(probe);
	const px = probe.getBoundingClientRect().height;
	probe.remove();
	return px;
};

/**
 * 스크롤 위치로 "지금 어느 섹션인가"를 판정한다. `Anchor` 가 쓰고, 목차 크롬 없이 추적만
 * 필요한 소비자를 위해 공개한다.
 *
 * ## 왜 `IntersectionObserver` 가 아닌가 (실측)
 *
 * IO 는 "보이는가"를 답하지 "**어느 것이 현재인가**"를 답하지 않는다. 같은 스크롤 위치에서
 * `rootMargin` 을 바꾸면 답이 갈린다 — 높이 200 루트에 150 섹션 4개를 두고 잰 값이다.
 *
 * | `scrollTop` | `0 0 -80% 0` | `-40% 0 -40% 0` | `0px` |
 * | --- | --- | --- | --- |
 * | 100 | `a` | `b` | `a,b,c` |
 * | 200 | `b` | `b,c` | `b,c` |
 * | 300 | `b,c` | `c` | `b,c,d` |
 *
 * 게다가 **어느 정책도 단독으로는 옳지 않다.**
 * - 상단선(`0 0 -80% 0`)은 **마지막 섹션이 영영 현재가 되지 못한다** — 바닥(`scrollTop` 400,
 *   최대값)에서도 답이 `c` 였고 `d` 는 한 번도 나오지 않았다. 마지막 섹션이 루트 높이보다
 *   짧으면 그 위쪽 경계선이 활성화 선에 닿을 수 없기 때문이다.
 * - 중앙대(`-40% 0 -40% 0`)는 `d` 에 닿지만 `scrollTop` 350 에서 **둘**(`c,d`)을 돌려준다.
 *
 * 즉 IO 를 쓰면 그 위에 **타이브레이크 규칙과 바닥 규칙**을 또 얹어야 하고, 그러면 IO 는
 * 부정확한 중간 표현일 뿐이다. 스크롤 위치 산술은 같은 규칙을 **직접·결정적으로** 쓴다.
 *
 * ## 판정 규칙
 *
 * 1. 활성화 선 = 루트 상단 + `--ui-anchor-scroll-offset`.
 * 2. 활성 = 상단이 활성화 선 이하인 **마지막** 대상. 하나도 없으면 첫 대상.
 * 3. **바닥 규칙** — 루트가 끝까지 내려가 있으면 무조건 **마지막** 대상. 위 표의 "마지막
 *    섹션이 영영 현재가 못 되는" 구멍을 이 한 줄이 닫는다.
 *
 * ## 계약 밖
 *
 * - **가로 스크롤은 추적하지 않는다.** 세로 문서 목차가 대상이다.
 * - DOM 에 없는 id 는 조용히 건너뛴다(지연 렌더 섹션을 깨뜨리지 않기 위해).
 */
const useScrollSpy = ({ ids, root }: UseScrollSpyOptions): string | undefined => {
	const [activeId, setActiveId] = useState<string | undefined>(ids[0]);
	// id 는 공백을 포함할 수 있으므로 구분자는 NUL 이다. **이스케이프로 쓴다** — 날 NUL 을
	// 소스에 박으면 git 이 이 파일을 바이너리로 판정해 diff·blame 이 영영 안 보인다.
	const key = ids.join("\0");

	/**
	 * 루트 요소를 **상태로 승격**한다.
	 *
	 * `ref.current` 변화는 렌더를 유발하지 않는다. 그래서 아래 이펙트가 `null` 을 보고 조기
	 * 반환하면 — deps 가 전부 안정적 식별자라 — 루트가 나중에 붙어도 다시 돌지 않아 리스너가
	 * 영영 안 붙는다. 관측 수단이 이것뿐이라 **찾을 때까지 프레임마다 다시 본다.**
	 */
	const [rootEl, setRootEl] = useState<HTMLElement | null>(null);

	useEffect(() => {
		let frame = 0;

		const sync = () => {
			const next = resolveRoot(root);
			// 같은 값이면 React 가 렌더를 접는다 — 프레임마다 불러도 리렌더가 쌓이지 않는다.
			setRootEl(next);
			// 찾으면 멈춘다. 못 찾은 동안만 도는 루프이므로 정상 배치에서는 한두 프레임이다.
			if (next === null) frame = requestAnimationFrame(sync);
		};

		sync();

		return () => {
			if (frame !== 0) cancelAnimationFrame(frame);
		};
	}, [root]);

	const compute = useCallback(() => {
		if (rootEl === null) return;

		const present = key.split("\0").filter((id) => id !== "" && document.getElementById(id) !== null);
		if (present.length === 0) {
			setActiveId(undefined);
			return;
		}

		// 바닥 규칙 — 더 내려갈 곳이 없으면 마지막이 현재다.
		//
		// **스크롤이 가능한 루트에서만** 적용한다. 내용이 루트에 다 들어가면 최상단이 곧
		// 최하단이라 이 조건이 참이 되는데, 그때 마지막 항목을 가리키는 것은 틀린 표시다 —
		// 아무 데도 스크롤하지 않았으니 첫 항목이 맞다. (문서를 루트로 쓰는데 페이지가 아직
		// 짧을 때 그대로 재현된다 — `NotScrollableRoot` 가드가 이 자리를 잠근다.)
		//
		// 두 조건이 **같은 `SCROLL_SLACK`** 을 쓴다. 갈라 놓으면 그 사이 여지에서 둘 다 참이
		// 되어 최상단이 바닥으로 판정된다(`HairlineScrollRoom` 가드가 그 1px 을 찌른다).
		const room = rootEl.scrollHeight - rootEl.clientHeight;
		if (room > SCROLL_SLACK && rootEl.scrollTop >= room - SCROLL_SLACK) {
			// `.at(-1)` 이 아니라 인덱스로 잡는다 — 이 패키지의 **빌드** tsconfig 는 `lib: ES2020`
			// 이라 `Array.prototype.at`(ES2022)이 없다. `pnpm typecheck` 는 루트 tsconfig(스토리·
			// 스크립트용 `lib: ES2022`)로 돌아 통과하고, `tsconfig.build.json`(stories 제외)에서만
			// TS2550 이 난다 —
			// 실제로 이 줄이 `admin build` 를 깨뜨렸다(통합 게이트가 잡았다).
			// 빈 배열이면 둘 다 `undefined` 라 동작은 같다.
			setActiveId(present[present.length - 1]);
			return;
		}

		// 활성화 선을 뷰포트 좌표로 잡는다. 기준은 루트 **클라이언트 박스 상단**이고, 컨테이너
		// 루트와 문서 루트는 그 값을 얻는 방법이 다르다 — `<html>` 의 `getBoundingClientRect()`
		// 는 스크롤과 함께 움직여(`top === -scrollY`) 선이 섹션을 따라다니고, 그러면 판정식이
		// 스크롤에 대해 불변이 되어 활성이 첫 항목에 고정된다. 문서 루트의 클라이언트 박스
		// 상단은 정의상 항상 0 이다. (`DocumentRootTracking` 가드가 이 축을 잠근다.)
		const line = (isDocumentRoot(rootEl) ? 0 : rootEl.getBoundingClientRect().top) + readOffset(rootEl);

		let next = present[0];
		for (const id of present) {
			const el = document.getElementById(id);
			if (el === null) continue;
			// `SCROLL_SLACK` 은 경계에서 "닿았다"를 포함시키기 위한 것 — 소수 픽셀 반올림으로 한
			// 프레임 동안 활성이 앞 섹션으로 되돌아가는 깜빡임을 막는다.
			if (el.getBoundingClientRect().top <= line + SCROLL_SLACK) next = id;
		}
		setActiveId(next);
	}, [key, rootEl]);

	useEffect(() => {
		if (rootEl === null) return;

		// 문서가 루트면 스크롤 이벤트는 window 로 온다(document.scrollingElement 는 안 받는다).
		const target: EventTarget = isDocumentRoot(rootEl) ? globalThis : rootEl;

		let frame = 0;
		const onScroll = () => {
			// rAF 병합 — 스크롤은 프레임마다 여러 번 온다. 취소하지 않고 "예약됨" 플래그만 둔다.
			if (frame !== 0) return;
			frame = requestAnimationFrame(() => {
				frame = 0;
				compute();
			});
		};

		compute();
		target.addEventListener("scroll", onScroll, { passive: true });
		// 리사이즈는 섹션 높이를 바꿔 활성 판정을 바꾼다(`ResizeRecomputes` 가드).
		globalThis.addEventListener("resize", onScroll, { passive: true });

		return () => {
			if (frame !== 0) cancelAnimationFrame(frame);
			target.removeEventListener("scroll", onScroll);
			globalThis.removeEventListener("resize", onScroll);
		};
	}, [compute, rootEl]);

	return activeId;
};

export { useScrollSpy };

export type { UseScrollSpyOptions };
