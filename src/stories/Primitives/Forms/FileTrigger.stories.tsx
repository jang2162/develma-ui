import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, screen, userEvent } from "storybook/test";

import { Button } from "../../../primitives/Button.tsx";
import { FileTrigger } from "../../../primitives/file-upload/FileTrigger.tsx";
import { IconButton } from "../../../primitives/IconButton.tsx";
import { StoryIcon } from "../../test-utils/StoryIcon.tsx";

const meta = {
	component: FileTrigger,
	tags: ["autodocs"],
	parameters: { controls: { include: ["allowsMultiple"] } },
	argTypes: { allowsMultiple: { control: "boolean" } },
	args: { onSelect: fn(), onReject: fn(), acceptedFileTypes: [".json"], children: null },
	render: (args) => <Picker {...args} />,
} satisfies Meta<typeof FileTrigger>;

export default meta;
type Story = StoryObj<typeof meta>;

const Picker = ({ onSelect, ...props }: Omit<React.ComponentProps<typeof FileTrigger>, "children">) => {
	const [names, setNames] = useState("고른 파일 없음");
	const select = (files: File[]) => {
		setNames(files.map((file) => file.name).join(", "));
		onSelect(files);
	};
	return (
		<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
			<FileTrigger {...props} onSelect={select}>
				<Button color="neutral" label="파일 불러오기" />
			</FileTrigger>
			<FileTrigger {...props} onSelect={select}>
				<IconButton label="그림 넣기" icon={<StoryIcon name="image" />} />
			</FileTrigger>
			<span>{names}</span>
		</div>
	);
};

const fileInput = (button: HTMLElement) => button.parentElement?.querySelector<HTMLInputElement>("input[type=file]");
/** 파일 창에서 고른 것. `userEvent.upload` 는 위에서 막은 누름에 걸려 아무것도 넣지 않는다. */
const choose = (input: HTMLInputElement, file: File) => {
	const picked = new DataTransfer();
	picked.items.add(file);
	input.files = picked.files;
	input.dispatchEvent(new Event("change", { bubbles: true }));
};
const json = (name: string) => new File(["{}"], name, { type: "application/json" });

export const Playground: Story = {};

/** 단추를 누르면 파일 창이 열리고, 같은 파일을 다시 골라도 불린다. */
export const PicksAgain: Story = {
	parameters: { controls: { disable: true } },
	play: async ({ args }) => {
		for (const name of ["파일 불러오기", "그림 넣기"]) {
			const button = screen.getByRole("button", { name });
			const input = fileInput(button)!;
			await expect(getComputedStyle(input).display).toBe("none");
			const opened = fn<() => void>();
			input.addEventListener("click", (event) => {
				// 시험이 진짜 파일 창에 막히지 않게 한다.
				event.preventDefault();
				opened();
			});
			args.onSelect = fn();
			for (let time = 1; time <= 2; time += 1) {
				await userEvent.click(button);
				await expect(opened, name).toHaveBeenCalledTimes(time);
				await expect(input.value, "앞의 파일이 남으면 같은 파일을 다시 못 고른다").toBe("");
				choose(input, json("a.json"));
				await expect(screen.getByText("a.json")).toBeVisible();
			}
		}
	},
};

/** 파일 창에서 「모든 파일」로 바꿔 고른 다른 형식은 넘기지 않고 알린다. */
export const RejectsOthers: Story = {
	args: { onSelect: fn(), onReject: fn(), allowsMultiple: true },
	parameters: { controls: { disable: true } },
	play: async ({ args }) => {
		const input = fileInput(screen.getByRole("button", { name: "파일 불러오기" }))!;
		const files = [json("a.json"), new File(["x"], "b.txt", { type: "text/plain" })];
		await userEvent.setup({ applyAccept: false }).upload(input, files);
		await expect(args.onSelect).toHaveBeenCalledExactlyOnceWith([files[0]]);
		await expect(args.onReject).toHaveBeenCalledExactlyOnceWith([files[1]]);
	},
};

/** 폴더를 통째로 고른다. 파일마다 폴더 안의 경로가 있다. 형식이 다른 파일은 여기서도 거른다. */
export const PicksFolder: Story = {
	args: { acceptDirectory: true },
	parameters: { controls: { disable: true } },
	play: async ({ args }) => {
		const onSelect = args.onSelect as ReturnType<typeof fn>;
		const onReject = args.onReject as ReturnType<typeof fn>;
		onSelect.mockClear();
		onReject.mockClear();
		const input = fileInput(screen.getByRole("button", { name: "파일 불러오기" }))!;
		await expect(input).toHaveAttribute("webkitdirectory");
		const inFolder = (name: string, type: string) => {
			const file = new File(["{}"], name, { type });
			Object.defineProperty(file, "webkitRelativePath", { value: `화면/${name}` });
			return file;
		};
		// 시험에서는 폴더를 고를 수 없다. 고른 것이 온 뒤부터 본다.
		const files = [inFolder("a.json", "application/json"), inFolder(".DS_Store", "")];
		Object.defineProperty(input, "files", { configurable: true, value: files });
		input.dispatchEvent(new Event("change", { bubbles: true }));
		await expect(onSelect).toHaveBeenCalledTimes(1);
		const [picked] = onSelect.mock.calls[0]! as [File[]];
		await expect(picked.map((file) => file.webkitRelativePath)).toEqual(["화면/a.json"]);
		await expect(onReject).toHaveBeenCalledTimes(1);
	},
};
