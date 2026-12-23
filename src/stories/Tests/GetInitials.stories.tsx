import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { getInitials } from "../../primitives/avatar/getInitials.ts";

/**
 * 순수 함수 회귀 가드 — 컴포넌트 렌더 없이 규칙 전수를 잠근다.
 * tests/ 그룹은 문서용 데모가 아니라 값 검증 전용이다.
 */
const meta: Meta = {
	parameters: { controls: { disable: true } },
};

export default meta;

type Story = StoryObj;

export const Rules: Story = {
	render: () => <div>getInitials 규칙 검증</div>,

	play: async () => {
		// 한글(CJK) — 앞 2글자
		await expect(getInitials("한가람")).toBe("한가");
		await expect(getInitials("김철")).toBe("김철");
		await expect(getInitials("이")).toBe("이");

		// 라틴 — 단어별 첫 글자 최대 2개, 대문자
		await expect(getInitials("Byeonghyeon Jang")).toBe("BJ");
		await expect(getInitials("Madonna")).toBe("M");
		await expect(getInitials("ada lovelace king")).toBe("AL");

		// 이니셜을 만들 수 없는 입력 → undefined (호출자가 아이콘 폴백으로 간다)
		await expect(getInitials("   ")).toBeUndefined();
		await expect(getInitials("")).toBeUndefined();
		await expect(getInitials(undefined)).toBeUndefined();
	},
};
