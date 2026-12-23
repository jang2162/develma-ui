// src/components/sidebar/context.ts
import { createContext, useContext } from "react";

type SidebarContextValue = {
	/** 레일(접힘) 모드 여부 */
	isCollapsed: boolean;

	/**
	 * 사이드바를 펼친다. 레일에서 SidebarGroup 트리거를 눌렀을 때 쓴다.
	 * 제어 모드에서는 onCollapsedChange(false) 만 호출한다 — 소비자의 단일 출처를
	 * 라이브러리가 깨지 않는다.
	 */
	expand: () => void;
};

const SidebarContext = createContext<SidebarContextValue | null>(null);

/**
 * Sidebar 밖에서 쓰이면 조용히 기본값으로 떨어지지 않고 즉시 터진다.
 * 기본값을 주면 "레일이 영영 안 켜지는" 상태가 무증상으로 통과한다.
 */
const useSidebarContext = (): SidebarContextValue => {
	const ctx = useContext(SidebarContext);
	if (!ctx) {
		throw new Error("SidebarNav·SidebarSection·SidebarItem·SidebarGroup 은 Sidebar 안에서만 쓸 수 있다.");
	}
	return ctx;
};

/** 들여쓰기 depth. SidebarNav 가 0 을 깔고 SidebarGroup 이 +1 한다. */
const SidebarLevelContext = createContext(0);

type SidebarActiveRegistry = {
	/**
	 * 활성 자손 1개를 등록하고 **해제 함수**를 돌려준다.
	 * boolean 이 아니라 카운터인 이유: 한 그룹에 활성 항목이 여럿일 수 있고
	 * (라우트가 겹치는 경우) boolean 이면 하나가 언마운트될 때 남은 활성을 잃는다.
	 */
	register: () => () => void;
};

const SidebarActiveContext = createContext<SidebarActiveRegistry | null>(null);

export { SidebarActiveContext, SidebarContext, SidebarLevelContext, useSidebarContext };
export type { SidebarActiveRegistry, SidebarContextValue };
