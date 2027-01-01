import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";

import { ApprovalRequest } from "../../components/approval-request/ApprovalRequest.tsx";
import { CommandPalette } from "../../components/command-palette/CommandPalette.tsx";
import { useConfirm } from "../../components/confirm-dialog/useConfirm.tsx";
import { CopyButton } from "../../components/copy-field/CopyButton.tsx";
import { DiffView } from "../../components/diff-view/DiffView.tsx";
import { DocTabList } from "../../components/doc-tabs/DocTabList.tsx";
import { SettingsRow } from "../../components/settings/SettingsRow.tsx";
import { useLabels } from "../../labels.ts";
import { Alert } from "../../primitives/alert/Alert.tsx";
import { Chip } from "../../primitives/badge/Chip.tsx";
import { Button } from "../../primitives/Button.tsx";
import { FileUpload } from "../../primitives/file-upload/FileUpload.tsx";
import { NumberInput } from "../../primitives/input/NumberInput.tsx";
import { ShortcutInput } from "../../primitives/input/ShortcutInput.tsx";
import { MenuItem } from "../../primitives/menu/Menu.tsx";
import { Pagination } from "../../primitives/pagination/Pagination.tsx";
import { RelativeTime } from "../../primitives/relative-time/RelativeTime.tsx";
import { Spinner } from "../../primitives/Spinner.tsx";
import { SplitButton } from "../../primitives/split-button/SplitButton.tsx";
import { Tabs } from "../../primitives/tabs/Tabs.tsx";
import { toast } from "../../primitives/toast/toaster.ts";
import { type UILabels, UIProvider } from "../../UIProvider.tsx";

/** 부품이 스스로 적는 글을 앱이 `UIProvider` 한곳에서 바꾼다. 부품에 준 prop 이 먼저고, 안 준 것은 한국어 그대로다. */
const meta: Meta = { tags: ["!autodocs"], parameters: { controls: { disable: true } } };
export default meta;
type Story = StoryObj;

const ENGLISH: Partial<UILabels> = {
	close: "Close",
	cancel: "Cancel",
	confirm: "OK",
	undo: "Undo",
	notifications: "Notifications",
	loading: "Loading",
	copy: "Copy",
	increase: "Increase",
	commandPalette: "Commands",
	commandSearch: "Search commands",
	commandEmpty: "No results",
	remove: (name) => (name === undefined ? "Remove" : `Remove ${name}`),
	closeTab: (name) => `Close ${name}`,
	totalItems: (total) => `${total} items`,
	currentPage: (page, count) => `Page ${page} of ${count}`,
	moreActions: (action) => `${action} menu`,
	reset: "Reset to default",
	dropFiles: "Click to choose files, or drag them here",
	diffMore: (count) => `Show ${count} more lines`,
	diffLess: (count) => `Hide ${count} lines`,
	keyNames: { ",": "Comma" },
	minutesAgo: (minutes) => `${minutes} min ago`,
	allow: "Allow",
	deny: "Deny",
	approvalSeverity: (color) => ({ info: "Info", warn: "Caution", danger: "Danger" })[color],
	approvalAllowed: "Allowed",
	approvalDenied: "Denied",
	approvalExpired: "Expired",
	approvalCancelled: "Cancelled",
	approvalTooLate: "It is too late to answer.",
	timeLeft: (seconds) => `${Math.ceil(seconds / 60)} min left`,
	commandMore: (count, unit) => `Show ${count} hidden ${unit}`,
	commandLess: (count, unit) => `Hide ${count} ${unit}`,
	commandFolded: (count, unit) => `${count} ${unit} in the middle are hidden.`,
	commandCut: "Only part of it is shown.",
	commandShowAll: "Show all",
	commandShowLess: "Show less",
};

const Asks = () => {
	const confirm = useConfirm();
	return <Button label="ask" onClick={() => void confirm({ title: "Delete?" })} />;
};

const Everything = ({ labels }: { labels?: Partial<UILabels> }) => (
	<UIProvider labels={labels}>
		<Spinner />
		<CopyButton value="x" />
		<Alert onClose={() => {}}>글</Alert>
		<Alert onClose={() => {}} closeLabel="직접 준 이름">
			글
		</Alert>
		<Chip onRemove={() => {}}>가</Chip>
		<NumberInput aria-label="수" />
		<ShortcutInput aria-label="키" value="Ctrl+," onChange={() => {}} isMac={false} />
		<Pagination variant="simple" page={1} count={3} total={42} onChange={() => {}} />
		<Pagination aria-label="번호" page={2} count={9} onChange={() => {}} />
		<Tabs>
			<DocTabList label="문서" items={["나"]} getKey={String} getText={String} onClose={() => {}} />
		</Tabs>
		<CommandPalette isOpen={false} onOpenChange={() => {}} shortcut={null}>
			{[]}
		</CommandPalette>
		<SplitButton label="저장" items={<MenuItem id="a">가</MenuItem>} />
		<SettingsRow label="언어" onReset={() => {}} />
		<FileUpload />
		<DiffView
			maxRows={1}
			rows={[
				{ kind: "added", text: "가" },
				{ kind: "added", text: "나" },
			]}
		/>
		<Asks />
		<RelativeTime value={Date.now() - 180_500} />
		<ApprovalRequest title="긴 것" command={"a\n".repeat(20)} expiresAt={Date.now() + 599_500} />
		<ApprovalRequest title="잘린 것" command="a" fullCommand="ab" />
		<ApprovalRequest title="늦은 것" expiresAt={0} />
	</UIProvider>
);

const button = (name: string) => screen.getByRole("button", { name });

export const FromOnePlace: Story = {
	render: () => <Everything labels={ENGLISH} />,
	play: async () => {
		for (const name of ["Copy", "Close", "직접 준 이름", "Remove 가", "Close 나"])
			await expect(button(name)).toBeInTheDocument();
		await expect(screen.getByRole("status", { name: "Loading" })).toBeVisible();
		await expect(screen.getByRole("button", { name: /^Increase/, hidden: true })).toBeVisible();
		await expect(screen.getByRole("button", { name: /Comma/ })).toBeVisible();
		await expect(screen.getByText("42 items")).toBeVisible();
		await expect(screen.getByText("Page 2 of 9")).toBeInTheDocument();
		await expect(button("저장 menu")).toBeVisible();
		await expect(button("Reset to default")).toBeVisible();
		await expect(screen.getByText("Click to choose files, or drag them here")).toBeVisible();
		await expect(screen.getByText("Show 1 more lines")).toBeVisible();
		await userEvent.click(screen.getByText("Show 1 more lines"));
		await expect(screen.getByText("Hide 1 lines")).toBeVisible();
		await expect(screen.getByText("3 min ago")).toBeVisible();
		await expect(screen.getByText("10 min left")).toBeVisible();
		await expect(screen.getByText("Only part of it is shown.")).toBeVisible();
		await expect(button("Show all")).toBeVisible();
		const long = within(screen.getByRole("group", { name: "Caution 긴 것" }));
		await expect(long.getByRole("button", { name: "Deny" })).toBeVisible();
		await expect(long.getByRole("button", { name: "Allow" })).toHaveAccessibleDescription(
			"11 lines in the middle are hidden.",
		);
		await userEvent.click(long.getByRole("button", { name: "Show 11 hidden lines" }));
		await expect(long.getByRole("button", { name: "Hide 11 lines" })).toBeVisible();
		await expect(screen.getByText("Expired")).toBeVisible();
		await expect(screen.getByText("It is too late to answer.")).toBeVisible();
		// 안 준 것은 그대로다.
		await expect(screen.getByRole("navigation", { name: "페이지 이동" })).toBeVisible();

		await userEvent.click(button("ask"));
		const dialog = await screen.findByRole("dialog");
		await waitFor(() => expect(within(dialog).getByRole("button", { name: "OK" })).toBeVisible());
		await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

		const key = toast.undo({ title: "Deleted", onUndo: () => {} });
		await expect(await screen.findByRole("button", { name: "Undo" })).toBeInTheDocument();
		await expect(screen.getByRole("region", { name: "Notifications" })).toBeVisible();
		toast.close(key);
		await waitFor(() => expect(screen.queryByText("Deleted")).toBeNull());
	},
};

export const KoreanByDefault: Story = {
	render: () => <Everything />,
	play: async () => {
		for (const name of ["복사", "닫기", "가 제거", "나 닫기", "저장 메뉴", "기본값으로"])
			await expect(button(name)).toBeInTheDocument();
		await expect(screen.getByRole("status", { name: "불러오는 중" })).toBeVisible();
		await expect(screen.getByRole("button", { name: /쉼표/ })).toBeVisible();
		await expect(screen.getByText("전체 42건")).toBeVisible();
		await expect(screen.getByText("9페이지 중 2페이지")).toBeInTheDocument();
		await expect(screen.getByText("눌러서 파일을 선택하거나 끌어다 놓으세요")).toBeVisible();
		await userEvent.click(screen.getByText("나머지 1줄 보기"));
		await expect(screen.getByText("1줄 접기")).toBeVisible();
	},
};

const seen = fn<(labels: UILabels) => void>();
const Reader = () => {
	seen(useLabels());
	return null;
};
const reader = <Reader />;

const Rerenders = () => {
	const [count, setCount] = useState(0);
	return (
		<UIProvider labels={{ close: "Close", keyNames: { ",": "Comma" } }} toastRegion={false}>
			<Button label={`다시 ${count}`} onClick={() => setCount(count + 1)} />
			<UIProvider labels={{ cancel: "Cancel", close: undefined }}>{reader}</UIProvider>
		</UIProvider>
	);
};

/** 앱이 그릴 때마다 새 객체를 줘도 부품을 다시 그리지 않는다. 안쪽에 또 두면 바깥 것에 얹는다. */
export const SteadyAndNested: Story = {
	render: () => <Rerenders />,
	play: async () => {
		const last = seen.mock.lastCall![0];
		await expect([last.close, last.cancel, last.confirm]).toEqual(["Close", "Cancel", "확인"]);
		await expect([last.keyNames[","], last.keyNames["."]]).toEqual(["Comma", "마침표"]);
		seen.mockClear();
		await userEvent.click(button("다시 0"));
		await expect(button("다시 1")).toBeVisible();
		await expect(seen).not.toHaveBeenCalled();
	},
};

const SOURCES = import.meta.glob(["../../**/*.{ts,tsx}", "!../../stories/**"], {
	query: "?raw",
	import: "default",
	eager: true,
}) as Record<string, string>;

/** 글이 있어도 되는 파일. 이름의 첫 글자를 뽑는 정규식과, 앱이 가져다 고치는 기본 팔레트다. */
const HAS_KOREAN = ["/labels.ts", "/getInitials.ts", "/ColorPicker.tsx"];

/** 주석과 개발자가 읽는 오류를 뺀 것 */
const shownText = (source: string) =>
	source
		.replaceAll(/\/\*[\s\S]*?\*\//g, "")
		.replaceAll(/(?:^|\s)\/\/ .*$/gm, "")
		.replaceAll(/(?:throw new Error|console\.error)\([\s\S]*?\);/g, "");

/** 부품 안에 글을 바로 적으면 앱이 못 바꾼다. `labels.ts` 에 둔다. */
export const NothingIsHardCoded: Story = {
	render: () => <></>,
	play: async () => {
		await expect(Object.keys(SOURCES).length).toBeGreaterThan(100);
		const found = Object.entries(SOURCES)
			.filter(([path]) => !HAS_KOREAN.some((file) => path.endsWith(file)))
			.flatMap(([path, source]) =>
				shownText(source)
					.split("\n")
					.filter((line) => /[가-힣]/.test(line))
					.map((line) => `${path}: ${line.trim()}`),
			);
		await expect(found).toEqual([]);
	},
};
