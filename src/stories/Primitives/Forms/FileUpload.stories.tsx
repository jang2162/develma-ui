import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { FileUpload } from "../../../primitives/file-upload/FileUpload.tsx";
import { settleTransitions } from "../../test-utils/settleTransitions.ts";
import { uiColor } from "../../test-utils/uiColor.ts";

const meta = {
	component: FileUpload,
	tags: ["autodocs"],

	// 스타일·상태 prop 만 컨트롤로 노출한다(value·onChange·acceptedFileTypes·description 등은 제외).
	parameters: { controls: { include: ["size", "allowsMultiple", "isDisabled", "label"] } },

	argTypes: {
		size: { control: "select", options: ["sm", "md", "lg", "xl"] },
		allowsMultiple: { control: "boolean" },
		isDisabled: { control: "boolean" },
		label: { control: "text" },
	},
} satisfies Meta<typeof FileUpload>;

export default meta;
type Story = StoryObj<typeof meta>;

const makeFile = (name: string, type: string, size: number) => new File([new Uint8Array(size)], name, { type });

/**
 * FileTrigger 가 감춘 `<input type="file">` — 실측(FileTrigger.mjs): Fragment 가
 * [PressResponder(트리거 버튼), Input] 순으로 렌더하고, 그 Fragment 는 DropZone 의
 * `renderProps.children`(둘째 자식)으로 들어간다. 즉 input 의 부모가 DropZone 루트다.
 */
const findHiddenInput = (canvasElement: HTMLElement) =>
	canvasElement.querySelector('input[type="file"]') as HTMLInputElement;

/** DropZone 루트 — 위 실측대로 숨은 input 의 직계 부모. */
const findDropzone = (canvasElement: HTMLElement) => findHiddenInput(canvasElement).parentElement as HTMLElement;

/**
 * 보이는 트리거 버튼 — DropZone 은 내부에 시각적으로 숨겨진 "키보드 접근 가능
 * 드래그앤드롭 모드" 버튼도 하나 더 갖고 있어(DropZone.mjs, hasDropButton:true) 단순
 * `querySelector("button")`(document order 상 숨은 버튼이 먼저 옴)로는 못 찾는다.
 * dropzoneTriggerCva 의 cursor-pointer 클래스로 우리 트리거만 구분한다.
 */
const findTriggerButton = (canvasElement: HTMLElement) =>
	findDropzone(canvasElement).querySelector("button.ui\\:cursor-pointer") as HTMLButtonElement;

export const Playground: Story = { args: {} };

const selectRemoveOnChange = fn();

/** 회귀 가드 — 클릭 선택(FileTrigger 경로) → 목록 렌더 → 제거. */
export const SelectAndRemove: Story = {
	parameters: { controls: { disable: true } },

	render: () => <FileUpload onChange={selectRemoveOnChange} />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const input = findHiddenInput(canvasElement);
		const file = makeFile("hello.png", "image/png", 2048);

		selectRemoveOnChange.mockClear();
		await userEvent.upload(input, file);

		await expect(selectRemoveOnChange).toHaveBeenCalledTimes(1);
		await expect(selectRemoveOnChange).toHaveBeenCalledWith([file]);
		await expect(canvas.getByText("hello.png")).toBeInTheDocument();
		await expect(canvas.getByText("2KB")).toBeInTheDocument();

		selectRemoveOnChange.mockClear();
		await userEvent.click(canvas.getByRole("button", { name: "hello.png 제거" }));
		await expect(selectRemoveOnChange).toHaveBeenCalledWith([]);
		await expect(canvas.queryByText("hello.png")).not.toBeInTheDocument();
	},
};

const replaceOnChange = fn();

/** 회귀 가드 — allowsMultiple=false(기본): 새 선택이 기존 파일을 교체한다. */
export const SingleReplaces: Story = {
	parameters: { controls: { disable: true } },

	render: () => <FileUpload allowsMultiple={false} onChange={replaceOnChange} />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const input = findHiddenInput(canvasElement);

		await userEvent.upload(input, makeFile("a.png", "image/png", 10));
		await expect(canvas.getByText("a.png")).toBeInTheDocument();

		replaceOnChange.mockClear();
		await userEvent.upload(input, makeFile("b.png", "image/png", 10));

		await expect(replaceOnChange).toHaveBeenCalledTimes(1);
		const calledWith = replaceOnChange.mock.calls[0][0] as File[];
		await expect(calledWith).toHaveLength(1);
		await expect(calledWith[0].name).toBe("b.png");
		await expect(canvas.queryByText("a.png")).not.toBeInTheDocument();
		await expect(canvas.getByText("b.png")).toBeInTheDocument();
	},
};

/**
 * 회귀 가드 — allowsMultiple=true: 새 선택이 기존 목록에 누적된다. 또한 3개 중
 * "가운데" 하나만 제거했을 때 정확히 그것만 없어지고 나머지 둘은 남는지 확인한다
 * (removeFileAt 이 대상 인덱스 이후를 통째로 잘라내는 회귀를 잡는다 — 파일이 하나뿐인
 * 시나리오로는 "지우고 남은 게 0개"와 "대상만 지우고 나머지는 유지"를 구분 못한다).
 */
export const MultipleAccumulates: Story = {
	parameters: { controls: { disable: true } },

	render: () => <FileUpload allowsMultiple onChange={fn()} />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const input = findHiddenInput(canvasElement);

		await userEvent.upload(input, makeFile("a.png", "image/png", 10));
		await userEvent.upload(input, makeFile("b.png", "image/png", 10));
		await userEvent.upload(input, makeFile("c.png", "image/png", 10));

		await expect(canvas.getByText("a.png")).toBeInTheDocument();
		await expect(canvas.getByText("b.png")).toBeInTheDocument();
		await expect(canvas.getByText("c.png")).toBeInTheDocument();

		await userEvent.click(canvas.getByRole("button", { name: "b.png 제거" }));

		await expect(canvas.queryByText("b.png")).not.toBeInTheDocument();
		await expect(canvas.getByText("a.png")).toBeInTheDocument();
		await expect(canvas.getByText("c.png")).toBeInTheDocument();
	},
};

/**
 * 회귀 가드 — acceptedFileTypes 필터링(matchesAcceptedFileTypes, 클릭·드롭 두 경로가
 * 공유).
 *
 * 실측(@testing-library/user-event 14): `userEvent.upload` 는 기본 설정
 * (`applyAccept: true`)에서 **자체적으로** `input.accept` 와 안 맞는 파일을 걸러내고
 * change 이벤트조차 내지 않는다(`utility/upload.js` 의 `isAcceptableFile`) — 즉
 * 기본 `userEvent.upload` 로는 우리 쪽 `matchesAcceptedFileTypes` 가 실행되기도 전에
 * 라이브러리가 먼저 막아버려서, 그 필터가 지워져도(mutation) 테스트가 통과해버리는
 * 거짓 가드가 된다. `userEvent.setup({ applyAccept: false })` 로 라이브러리의 자체
 * 필터링을 끄고, 우리 컴포넌트의 `matchesAcceptedFileTypes` 만으로 걸러지는지 본다.
 */
const acceptedFilterOnChange = fn();
const noAcceptGateUser = userEvent.setup({ applyAccept: false });

const onReject = fn();
export const AcceptedFileTypesFilter: Story = {
	parameters: { controls: { disable: true } },

	render: () => <FileUpload acceptedFileTypes={["image/png"]} onChange={acceptedFilterOnChange} onReject={onReject} />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const input = findHiddenInput(canvasElement);

		// accept 속성이 실제로 threading 됐는지 절대값 대조
		await expect(input).toHaveAttribute("accept", "image/png");

		acceptedFilterOnChange.mockClear();
		onReject.mockClear();
		await noAcceptGateUser.upload(input, makeFile("doc.pdf", "application/pdf", 10));
		await expect(acceptedFilterOnChange).not.toHaveBeenCalled();
		await expect(canvas.queryByText("doc.pdf")).not.toBeInTheDocument();
		await expect(onReject).toHaveBeenCalledWith([expect.objectContaining({ name: "doc.pdf" })]);

		onReject.mockClear();
		await noAcceptGateUser.upload(input, makeFile("ok.png", "image/png", 10));
		await expect(acceptedFilterOnChange).toHaveBeenCalledWith([expect.objectContaining({ name: "ok.png" })]);
		await expect(canvas.getByText("ok.png")).toBeInTheDocument();
		await expect(onReject).not.toHaveBeenCalled();
	},
};

/** 회귀 가드 — isDisabled: 트리거 비활성 + 컨테이너 data-disabled + opacity 절대값. */
export const Disabled: Story = {
	parameters: { controls: { disable: true } },

	render: () => <FileUpload isDisabled />,

	play: async ({ canvasElement }) => {
		const trigger = findTriggerButton(canvasElement);
		const dropzone = findDropzone(canvasElement);

		await expect(trigger).toBeDisabled();
		await expect(dropzone).toHaveAttribute("data-disabled", "true");
		await expect(getComputedStyle(dropzone).opacity).toBe("1");
		await expect(getComputedStyle(dropzone).backgroundColor).toBe(uiColor("disabled-bg"));
	},
};

/** 회귀 가드 — 장식 아이콘(upload_file)이 트리거의 접근명을 오염시키지 않는다. */
export const AccessibleName: Story = {
	parameters: { controls: { disable: true } },

	render: () => <FileUpload label="파일 업로드" />,

	play: async ({ canvasElement }) => {
		// DropZone 은 같은 안내 문구를 접근명으로 쓰는 숨은 a11y 버튼도 갖고 있어
		// getByRole(name:...) 는 둘 다 매치해 모호해진다 — 트리거 버튼을 직접 짚어 단언한다.
		const trigger = findTriggerButton(canvasElement);
		await expect(trigger).toHaveAccessibleName("파일 업로드");
		await expect(trigger).not.toHaveAccessibleName(/upload_file/);
	},
};

const dispatchDrag = (el: Element, type: "dragenter" | "dragover" | "dragleave" | "drop", files: File[] = []) => {
	const dataTransfer = new DataTransfer();
	for (const file of files) dataTransfer.items.add(file);
	const event = new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer });
	return el.dispatchEvent(event);
};

/**
 * 회귀 가드 — drag-over 시각 강조. 놓을 수 있을 때만 테두리가 강조색이 된다.
 */
export const DragOverState: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			<FileUpload />
		</div>
	),

	play: async ({ canvasElement }) => {
		const dropzone = findDropzone(canvasElement);

		const effectAllowedDescriptor = Object.getOwnPropertyDescriptor(DataTransfer.prototype, "effectAllowed");
		Object.defineProperty(DataTransfer.prototype, "effectAllowed", {
			configurable: true,
			get: () => "all",
			set: () => {},
		});

		try {
			await expect(dropzone).not.toHaveAttribute("data-drop-target");

			dispatchDrag(dropzone, "dragenter");
			dispatchDrag(dropzone, "dragover");
			await waitFor(() => expect(dropzone).toHaveAttribute("data-drop-target", "true"));

			// dropzoneCva 의 transition-colors 때문에 border-color 는 속성이 true 로
			// 바뀐 직후에도 아직 애니메이션 도중일 수 있다 — 전환이 끝날 때까지 재시도한다.
			const accent = uiColor("accent-text");
			await waitFor(() => expect(getComputedStyle(dropzone).borderColor).toBe(accent));

			dispatchDrag(dropzone, "dragleave");
			await waitFor(() => expect(dropzone).not.toHaveAttribute("data-drop-target"));
		} finally {
			if (effectAllowedDescriptor)
				Object.defineProperty(DataTransfer.prototype, "effectAllowed", effectAllowedDescriptor);
		}
	},
};

/**
 * 회귀 가드 — WCAG 2.4.7(Focus Visible). 컨테이너(숨은 키보드 DnD 버튼 포커스)와
 * 트리거 버튼(자기 자신 포커스)이 서로 다른 포커스 대상이라 각각 독립적으로 링을
 * 켠다. 키보드 모달리티에서만 data-focus-visible 이 서므로 진짜 Tab 을
 * 재현한다.
 */
export const FocusVisibleRing: Story = {
	parameters: { controls: { disable: true } },

	render: () => <FileUpload />,

	play: async ({ canvasElement }) => {
		const dropzone = findDropzone(canvasElement);

		// 1번째 Tab: 숨은 키보드 DnD 버튼 → 컨테이너에 링
		await userEvent.tab();
		await expect(dropzone).toHaveAttribute("data-focus-visible", "true");
		await settleTransitions(dropzone);
		let style = getComputedStyle(dropzone);
		await expect(style.outlineStyle).toBe("solid");
		await expect(style.outlineWidth).not.toBe("0px");

		// 2번째 Tab: 실제 트리거 버튼 → 컨테이너 링은 꺼지고 버튼 자신에 링
		await userEvent.tab();
		await expect(dropzone).not.toHaveAttribute("data-focus-visible");
		const trigger = document.activeElement as HTMLElement;
		await settleTransitions(trigger);
		style = getComputedStyle(trigger);
		await expect(style.outlineStyle).toBe("solid");
		await expect(style.outlineWidth).not.toBe("0px");
	},
};
