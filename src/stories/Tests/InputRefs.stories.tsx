import type { Meta, StoryObj } from "@storybook/react-vite";
import { createRef } from "react";
import { expect } from "storybook/test";

import { CopyField } from "../../components/copy-field/CopyField.tsx";
import { NumberInput } from "../../primitives/input/NumberInput.tsx";
import { PasswordInput } from "../../primitives/input/PasswordInput.tsx";
import { SearchInput } from "../../primitives/input/SearchInput.tsx";
import { Textarea } from "../../primitives/input/Textarea.tsx";
import { TextInput } from "../../primitives/input/TextInput.tsx";
import { NativeSelect } from "../../primitives/select/NativeSelect.tsx";

/** 입력의 `ref` 는 껍데기가 아니라 안의 네이티브 요소다. 앱이 `focus()` 와 `value` 를 바로 쓴다. 타입이 없으면 여기서 컴파일이 멈춘다. */
const meta = {} satisfies Meta;
export default meta;

const refs = {
	text: createRef<HTMLInputElement>(),
	password: createRef<HTMLInputElement>(),
	search: createRef<HTMLInputElement>(),
	number: createRef<HTMLInputElement>(),
	copy: createRef<HTMLInputElement>(),
	area: createRef<HTMLTextAreaElement>(),
	copyArea: createRef<HTMLTextAreaElement>(),
	select: createRef<HTMLSelectElement>(),
};

export const ReachTheNativeElement: StoryObj = {
	parameters: { controls: { disable: true } },
	render: () => (
		<>
			<TextInput ref={refs.text} aria-label="글" />
			<PasswordInput ref={refs.password} aria-label="비밀번호" />
			<SearchInput ref={refs.search} aria-label="찾기" />
			<NumberInput ref={refs.number} aria-label="수" />
			<CopyField ref={refs.copy} aria-label="복사" value="a" />
			<Textarea ref={refs.area} aria-label="여러 줄" />
			<CopyField ref={refs.copyArea} aria-label="여러 줄 복사" value="a" rows={2} />
			<NativeSelect ref={refs.select} aria-label="고르기">
				<option>하나</option>
			</NativeSelect>
		</>
	),
	play: async () => {
		for (const [name, { current }] of Object.entries(refs)) {
			current?.focus();
			await expect(document.activeElement, name).toBe(current);
			await expect(current?.tagName, name).toMatch(/^(INPUT|TEXTAREA|SELECT)$/);
		}
	},
};
