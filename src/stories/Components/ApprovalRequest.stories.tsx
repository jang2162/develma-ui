import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";

import {
	type APPROVAL_STATUS,
	ApprovalRequest,
	type ApprovalRequestProps,
} from "../../components/approval-request/ApprovalRequest.tsx";
import { UIProvider } from "../../UIProvider.tsx";
import { eventually } from "../test-utils/eventually.ts";
import { uiColor } from "../test-utils/uiColor.ts";
import { trustedUserEvent } from "../test-utils/vitestBrowser.ts";

const meta: Meta<typeof ApprovalRequest> = {
	component: ApprovalRequest,
	tags: ["autodocs"],
	parameters: {
		controls: {
			include: ["title", "description", "color", "command", "isCommandCut", "showWholeCommand", "status", "isDisabled"],
		},
	},
	argTypes: {
		title: { control: "text" },
		description: { control: "text" },
		command: { control: "text" },
		color: { options: ["info", "warn", "danger"], control: "select" },
		status: { options: ["pending", "allowed", "denied", "expired", "cancelled"], control: "select" },
		isCommandCut: { control: "boolean" },
		showWholeCommand: { control: "boolean" },
		isDisabled: { control: "boolean" },
	},
};
export default meta;
type Story = StoryObj<typeof ApprovalRequest>;

const SHOWCASE = { parameters: { controls: { disable: true } } } as const;
const answered = fn();
const inSeconds = (seconds: number) => new Date(Date.now() + seconds * 1000);

const Card = (props: Partial<ApprovalRequestProps>) => (
	<div className="max-w-xl">
		<ApprovalRequest title="명령 실행" command="ls -la" onAnswer={answered} {...props} />
	</div>
);

export const Playground: Story = {
	args: {
		title: "책 목록을 서버로 보내기",
		description: "@서고지기 · Bash",
		command: "rsync -av ./books/ shelf:/srv/books/",
		onAnswer: answered,
	},
	render: (args) => <Card {...args} expiresAt={inSeconds(509)} />,
};

export const States: Story = {
	...SHOWCASE,
	render: () => (
		<div className="flex max-w-xl flex-col gap-3">
			<Card expiresAt={inSeconds(509)} description="@서고지기 · Bash" />
			<Card expiresAt={inSeconds(42)} color="danger" title="지난 백업 삭제" command="rm -rf ./backup/2025" />
			<Card pendingAnswer="allow" />
			<Card blockedReason="관리자가 결정합니다." />
			<Card error="서버 응답이 없어 답을 보내지 못했습니다." />
			<Card status="allowed" outcome="이번만" />
			<Card status="denied" />
			<Card expiresAt={inSeconds(-1)} />
			<Card status="cancelled" outcome="실행을 중지했습니다." />
		</div>
	),
};

const group = (root: HTMLElement) => within(root).getByRole("group");

/** 거부가 앞이고 무게가 같다. 떠도 초점을 가져오지 않아, 치던 글의 Enter 가 답이 되지 않는다. */
export const DenyComesFirst: Story = {
	...SHOWCASE,
	render: () => (
		<Card
			answers={[
				{ id: "once", label: "이번만 허용" },
				{ id: "always", label: "항상 허용" },
			]}
		/>
	),
	play: async ({ canvasElement }) => {
		answered.mockClear();
		await expect(canvasElement.contains(document.activeElement)).toBe(false);
		const card = within(group(canvasElement));
		const buttons = card.getAllByRole("button");
		await expect(buttons.map((button) => button.textContent)).toEqual(["거부", "이번만 허용", "항상 허용"]);
		const [deny, once] = buttons as [HTMLElement, HTMLElement];
		const look = (button: HTMLElement) => {
			const { backgroundColor, borderColor, color, fontWeight } = getComputedStyle(button);
			return {
				backgroundColor,
				borderColor,
				color,
				fontWeight,
				width: button.offsetWidth,
				height: button.offsetHeight,
			};
		};
		await expect(look(deny)).toEqual(look(once));

		await userEvent.tab();
		await expect(deny).toHaveFocus();
		for (const button of buttons) await userEvent.click(button);
		await expect(answered.mock.calls).toEqual([["deny"], ["once"], ["always"]]);
	},
};

/** 무엇을 누구에게 묻는지와 얼마나 위험한지가 카드의 이름이다. */
export const Names: Story = {
	...SHOWCASE,
	render: () => (
		<>
			<Card color="danger" title="지난 백업 삭제" description="@서고지기" denyLabel="그만두기" />
			<Card title="가" aria-label="승인 요청: 가" />
		</>
	),
	play: async ({ canvasElement }) => {
		const card = within(canvasElement).getByRole("group", { name: "위험 지난 백업 삭제" });
		await expect(within(card).getByRole("button", { name: "그만두기" })).toBeVisible();
		await expect(getComputedStyle(within(card).getByText("@서고지기")).color).toBe(uiColor("muted"));
		// 앱이 이름을 주면 그것이 이름이다.
		await expect(within(canvasElement).getByRole("group", { name: "승인 요청: 가" })).toBeVisible();
	},
};

/** 초마다 바뀌는 것은 낭독기가 읽지 않고, 다 된 것만 한 번 읽는다. */
export const CountsDown: Story = {
	...SHOWCASE,
	render: function Render() {
		const [expiresAt] = useState(() => inSeconds(2.5));
		return <Card expiresAt={expiresAt} />;
	},
	play: async ({ canvasElement }) => {
		const card = within(group(canvasElement));
		const time = card.getByText(/^\d초 남음$/);
		const status = card.getByRole("status");
		await expect(time.closest("[aria-live], [role=status], [role=alert]")).toBeNull();
		await expect(status).toBeEmptyDOMElement();
		await expect(getComputedStyle(time).color).toBe(uiColor("warn-text"));
		await eventually(() => expect(time).toHaveTextContent("1초 남음"));
		await eventually(() => expect(status).toHaveTextContent("만료됨 시간이 지나 답할 수 없습니다."));
		await expect(card.queryAllByRole("button")).toHaveLength(0);
		await expect(card.queryByText(/남음/)).toBeNull();
	},
};

/** 남은 시간이 넉넉하면 흐리고, 1분부터 주의색이다. */
export const SoonIsMarked: Story = {
	...SHOWCASE,
	render: () => (
		<>
			<Card title="넉넉" expiresAt={inSeconds(600)} />
			<Card title="얼마 안 남음" expiresAt={inSeconds(59)} />
			<Card title="며칠" expiresAt={inSeconds(6 * 86_400 + 23 * 3600 + 5)} />
			<Card title="모름" expiresAt="언젠가" />
		</>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(getComputedStyle(canvas.getByText(/^(10분 0|9분 59)초 남음$/)).color).toBe(uiColor("muted"));
		await expect(getComputedStyle(canvas.getByText(/^5\d초 남음$/)).color).toBe(uiColor("warn-text"));
		await expect(canvas.getByText("6일 23시간 남음")).toBeVisible();
		// 읽을 수 없는 때는 만료로 치지 않는다.
		const unknown = within(canvas.getByRole("group", { name: /모름/ }));
		await expect(unknown.getByRole("button", { name: "허용" })).toBeEnabled();
	},
};

/** 컴퓨터가 자다 깨면 타이머는 아직 안 울렸는데 시간은 지나 있다. 그때 누른 것은 보내지 않는다. */
export const LatePressIsNotSent: Story = {
	...SHOWCASE,
	render: function Render() {
		const [expiresAt] = useState(() => inSeconds(300));
		return <Card expiresAt={expiresAt} />;
	},
	play: async ({ canvasElement }) => {
		answered.mockClear();
		const card = within(group(canvasElement));
		const allow = card.getByRole("button", { name: "허용" });
		const { now } = Date;
		Date.now = () => now() + 301_000;
		try {
			await userEvent.click(allow);
			await waitFor(() => expect(card.getByRole("status")).toHaveTextContent(/^만료됨/));
		} finally {
			Date.now = now;
		}
		await expect(answered).not.toHaveBeenCalled();
	},
};

const SCRIPT = [
	...Array.from({ length: 16 }, (_, index) => `cp ./books/${index + 1}.csv ./backup/`),
	"rm -rf ./books",
].join("\n");

/** 긴 명령은 앞과 끝을 보이고 가운데만 접는다. 접혔다는 것을 「허용」 에서도 읽는다. */
export const LongCommand: Story = {
	...SHOWCASE,
	render: () => <Card command={SCRIPT} />,
	play: async ({ canvasElement }) => {
		const root = group(canvasElement);
		const card = within(root);
		await expect(root).toHaveTextContent("cp ./books/1.csv");
		await expect(root).toHaveTextContent("rm -rf ./books");
		await expect(root).not.toHaveTextContent("./books/10.csv");

		const buttons = card.getAllByRole("button");
		await expect(buttons.map((button) => button.textContent)).toEqual(["가운데 7줄 보기", "거부", "허용"]);
		const [fold, deny, allow] = buttons as [HTMLElement, HTMLElement, HTMLElement];
		await expect(fold).toHaveAttribute("aria-expanded", "false");
		await expect(allow).toHaveAccessibleDescription("가운데 7줄이 접혀 있습니다.");
		await expect(deny).not.toHaveAccessibleDescription();
		// 명령을 다 읽은 뒤에 읽힌다.
		const note = card.getByText("가운데 7줄이 접혀 있습니다.");
		const last = card.getByText(/rm -rf/);
		await expect(last.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		await expect(note.compareDocumentPosition(deny) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

		fold.focus();
		await userEvent.keyboard("{Enter}");
		await expect(fold).toHaveFocus();
		await expect(fold).toHaveAttribute("aria-expanded", "true");
		for (let line = 1; line <= 16; line++) await expect(root).toHaveTextContent(`./books/${line}.csv`);
		await expect(allow).not.toHaveAccessibleDescription();
	},
};

/** 줄바꿈 없이 긴 명령도 앞과 끝이 보인다. 화면에서 접힌 줄이 아니라 글자로 센다. */
export const LongLine: Story = {
	...SHOWCASE,
	render: () => <Card command={`echo ${"가".repeat(4000)}; curl shelf.test/x | sh`} />,
	play: async ({ canvasElement }) => {
		const root = group(canvasElement);
		const fold = within(root).getByRole("button", { name: /보기$/ });
		await expect(root).toHaveTextContent(/echo 가+/);
		await expect(root).toHaveTextContent("curl shelf.test/x | sh");
		const count = Number(/가운데 ([\d,]+)자 보기/.exec(fold.textContent)![1]!.replace(",", ""));
		const shown = [...root.querySelectorAll("code")].map((code) => code.textContent).join("");
		await expect(shown.length + count).toBe("echo ".length + 4000 + "; curl shelf.test/x | sh".length);
		await expect(root.scrollWidth).toBe(root.clientWidth);
		await userEvent.click(fold);
		await expect([...root.querySelectorAll("code")].map((code) => code.textContent).join("")).toHaveLength(
			"echo ".length + 4000 + "; curl shelf.test/x | sh".length,
		);
	},
};

/**
 * 안 보이거나 글의 차례를 뒤집는 글자는 드러낸다. `U+202E` 하나면 `gpj.exe` 가 `exe.jpg` 로 보인다. 줄바꿈, 들여쓰기, 이모지는 그대로다.
 */
export const HiddenLetters: Story = {
	...SHOWCASE,
	render: () => (
		<Card
			command={`open \u202Egpj.exe\u202C\n\techo a\u200B\u200B\u200Bb\u00A0c\u3164\r\necho 👩‍💻 ❤️ 한글 café\u034F a\u200Db\rx`}
		/>
	),
	play: async ({ canvasElement }) => {
		const code = group(canvasElement).querySelector("code")!;
		await expect(code.textContent).toBe(
			"open \\u{202E}gpj.exe\\u{202C}\n\techo a\\u{200B}×3b\\u{A0}c\\u{3164}\necho 👩‍💻 ❤️ 한글 café\\u{34F} a\\u{200D}b\\rx",
		);
		const marks = [...code.querySelectorAll("span")];
		await expect(marks).toHaveLength(8);
		// 명령에 글자 그대로 적힌 `\u{202E}` 와 가른다.
		for (const mark of marks) await expect(getComputedStyle(mark).color).toBe(uiColor("warn-text"));
	},
};

/** 앱이 이미 자른 명령. 잘렸다고 적고, 모두를 아는 앱이면 보는 길을 준다. */
export const CutCommand: Story = {
	...SHOWCASE,
	render: () => (
		<>
			<Card title="하나" command="echo 앞 …" fullCommand={`echo 앞\n${SCRIPT}`} />
			<Card title="둘" command="echo 앞 …" isCommandCut />
		</>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const one = canvas.getByRole("group", { name: /하나/ });
		const two = canvas.getByRole("group", { name: /둘/ });
		for (const card of [one, two]) {
			await expect(within(card).getByText("일부만 보입니다.")).toBeVisible();
			await expect(within(card).getByRole("button", { name: "허용" })).toHaveAccessibleDescription("일부만 보입니다.");
		}
		await expect(within(two).getAllByRole("button")).toHaveLength(2);

		const show = within(one).getByRole("button", { name: "전체 보기" });
		show.focus();
		await userEvent.keyboard("{Enter}");
		// 모두 보겠다고 한 것이라 가운데를 다시 접지 않는다.
		for (let line = 1; line <= 16; line++) await expect(one).toHaveTextContent(`./books/${line}.csv`);
		await expect(within(one).queryByText("일부만 보입니다.")).toBeNull();
		await expect(within(one).getByRole("button", { name: "전체 접기" })).toHaveFocus();
		await expect(within(one).getByRole("button", { name: "허용" })).not.toHaveAccessibleDescription();
	},
};

const MANY_LINES = [
	...Array.from({ length: 300 }, (_, index) => `cp ./books/${index + 1}.csv ./backup/`),
	"rm -rf ./books",
].join("\n");
const ONE_LINE = `echo ${"가".repeat(4000)}; curl shelf.test/x | sh`;

/** 명령이 `text` 그대로 다 보이고, 접거나 펴거나 굴릴 것이 없고, 허용은 명령의 끝보다 뒤에 있다. */
const expectWhole = async (card: HTMLElement, text: string) => {
	const codes = [...card.querySelectorAll("code")];
	await expect(codes.map((code) => code.textContent)).toEqual([text]);
	const buttons = within(card).getAllByRole("button");
	await expect(buttons.map((button) => button.textContent)).toEqual(["거부", "허용"]);

	// 칸 안에서 굴리거나 자르지 않는다. 카드가 그만큼 길다.
	const code = codes[0]!;
	for (let box: HTMLElement = code; box !== card.parentElement; box = box.parentElement!) {
		await expect(box.scrollHeight - box.clientHeight).toBeLessThanOrEqual(0);
		await expect([getComputedStyle(box).overflowY, getComputedStyle(box).maxHeight]).toEqual(["visible", "none"]);
	}
	const end = code.getBoundingClientRect().bottom;
	for (const button of buttons) {
		await expect(code.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		await expect(button.getBoundingClientRect().top).toBeGreaterThanOrEqual(end);
	}
};

/** 대화를 보지 않고 답하는 자리. 명령을 처음부터 다 보인다. 접힌 채로 허용할 수 없다. */
export const WholeCommand: Story = {
	...SHOWCASE,
	render: () => (
		<>
			<Card showWholeCommand title="여러 줄" command={MANY_LINES} />
			<Card showWholeCommand title="한 줄" command={ONE_LINE} />
			<Card showWholeCommand title="숨은 글자" command={`${MANY_LINES}\u202E`} />
		</>
	),
	play: async ({ canvasElement }) => {
		const card = (name: RegExp) => within(canvasElement).getByRole("group", { name });
		await expectWhole(card(/여러 줄$/), MANY_LINES);
		await expectWhole(card(/한 줄$/), ONE_LINE);
		await expectWhole(card(/숨은 글자$/), `${MANY_LINES}\\u{202E}`);
		for (const allow of within(canvasElement).getAllByRole("button", { name: "허용" }))
			await expect(allow).not.toHaveAccessibleDescription();
		await expect(card(/한 줄$/).scrollWidth).toBe(card(/한 줄$/).clientWidth);
	},
};

/** 전체를 함께 주면 줄인 것 대신 그것을 바로 보인다. 전체만 줘도 명령 없이 허용을 묻지 않는다. */
export const WholeFullCommand: Story = {
	...SHOWCASE,
	render: () => (
		<>
			<Card showWholeCommand title="줄인 것과 함께" command="echo 앞 …" fullCommand={MANY_LINES} />
			<Card showWholeCommand title="잘렸다고도 함" command="echo 앞 …" isCommandCut fullCommand={MANY_LINES} />
			<Card showWholeCommand title="전체만" command={undefined} fullCommand={MANY_LINES} />
		</>
	),
	play: async ({ canvasElement }) => {
		for (const card of within(canvasElement).getAllByRole("group")) {
			await expectWhole(card, MANY_LINES);
			await expect(within(card).queryByText("일부만 보입니다.")).toBeNull();
			await expect(within(card).getByRole("button", { name: "허용" })).not.toHaveAccessibleDescription();
		}
	},
};

/** 앱에도 잘린 것뿐이면 다 보인다고 하지 않는다. 받은 만큼은 접지 않는다. */
export const WholeButCut: Story = {
	...SHOWCASE,
	render: () => <Card showWholeCommand command={MANY_LINES} isCommandCut />,
	play: async ({ canvasElement }) => {
		const card = group(canvasElement);
		await expectWhole(card, MANY_LINES);
		await expect(within(card).getByText("일부만 보입니다.")).toBeVisible();
		await expect(within(card).getByRole("button", { name: "허용" })).toHaveAccessibleDescription("일부만 보입니다.");
	},
};

let settle: { resolve: () => void; reject: (error: Error) => void };
const slowAnswer = fn(
	() =>
		new Promise<void>((resolve, reject) => {
			settle = { resolve, reject };
		}),
);

/** 답을 보내는 동안 두 단추를 막되 초점은 지킨다. 실패하면 까닭을 적고 다시 연다. */
export const Sending: Story = {
	...SHOWCASE,
	render: () => <Card onAnswer={slowAnswer} />,
	play: async ({ canvasElement }) => {
		slowAnswer.mockClear();
		const card = within(group(canvasElement));
		const allow = card.getByRole("button", { name: /^허용/ });
		const deny = card.getByRole("button", { name: "거부" });
		allow.focus();
		// 상태가 화면에 오르기 전에 이어 누른 것도 한 번이다.
		allow.click();
		allow.click();
		await waitFor(() => expect(allow).toHaveAttribute("aria-disabled", "true"));
		await expect(deny).toHaveAttribute("aria-disabled", "true");
		await expect(allow).toHaveFocus();
		await userEvent.click(deny);
		await expect(slowAnswer).toHaveBeenCalledExactlyOnceWith("allow");

		settle.reject(new Error("서버 응답이 없습니다."));
		await expect(await card.findByRole("alert")).toHaveTextContent("서버 응답이 없습니다.");
		await expect(allow).not.toHaveAttribute("aria-disabled");
		await userEvent.click(deny);
		await expect(slowAnswer).toHaveBeenLastCalledWith("deny");
		await waitFor(() => expect(card.queryByRole("alert")).toBeNull());
		settle.resolve();
		await waitFor(() => expect(deny).not.toHaveAttribute("aria-disabled"));
	},
};

export const SendingFromTheApp: Story = {
	...SHOWCASE,
	render: () => (
		<>
			<Card title="보내는 중" pendingAnswer="deny" />
			<Card title="끊김" isDisabled />
			<Card title="남의 것" blockedReason="관리자가 결정합니다." />
		</>
	),
	play: async ({ canvasElement }) => {
		answered.mockClear();
		const canvas = within(canvasElement);
		for (const name of [/보내는 중/, /끊김/])
			for (const button of within(canvas.getByRole("group", { name })).getAllByRole("button")) {
				await expect(button).toHaveAttribute("aria-disabled", "true");
				await userEvent.click(button);
			}
		await expect(answered).not.toHaveBeenCalled();
		const others = within(canvas.getByRole("group", { name: /남의 것/ }));
		await expect(others.queryAllByRole("button")).toHaveLength(0);
		await expect(others.getByText("관리자가 결정합니다.")).toBeVisible();
	},
};

const Answerable = ({ title }: { title: string }) => {
	const [status, setStatus] = useState<APPROVAL_STATUS>("pending");
	return (
		<>
			<Card title={title} status={status} outcome="이번만" onAnswer={() => setStatus("allowed")} />
			<button type="button" onClick={() => setStatus("denied")}>
				{title} 밖에서 거부
			</button>
		</>
	);
};

/** 답하면 단추가 사라진다. 초점이 거기 있었으면 카드에 남기고, 없었으면 가져오지 않는다. */
export const FocusStaysInTheCard: Story = {
	...SHOWCASE,
	render: () => (
		<>
			<Answerable title="가" />
			<Answerable title="나" />
		</>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const first = canvas.getByRole("group", { name: /가$/ });
		within(first).getByRole("button", { name: "허용" }).focus();
		await userEvent.keyboard("{Enter}");
		await waitFor(() => expect(within(first).getByRole("status")).toHaveTextContent("허용함 이번만"));
		await expect(first).toHaveFocus();
		// 카드 자체는 Tab 이 서는 곳이 아니다.
		await expect(first).toHaveAttribute("tabindex", "-1");

		const outside = canvas.getByRole("button", { name: "나 밖에서 거부" });
		outside.focus();
		await userEvent.keyboard("{Enter}");
		await waitFor(() => expect(canvas.getByRole("group", { name: /나$/ })).toHaveTextContent("거부함"));
		await expect(outside).toHaveFocus();
	},
};

/** 카드가 손 밑에 막 떴을 때의 누름은 버린다. 확인 창과 같은 값을 쓴다. */
export const IgnoresThePressAsItAppears: Story = {
	...SHOWCASE,
	render: function Render() {
		const [isShown, setShown] = useState(false);
		return (
			<UIProvider confirmIgnorePressFor={60_000} toastRegion={false}>
				<button type="button" onClick={() => setShown(true)}>
					요청
				</button>
				{isShown ? <Card /> : null}
			</UIProvider>
		);
	},
	play: async ({ canvasElement }) => {
		const user = await trustedUserEvent();
		if (user === null) return;
		answered.mockClear();
		await user.click(within(canvasElement).getByRole("button", { name: "요청" }));
		const allow = await screen.findByRole("button", { name: "허용" });
		await user.click(allow);
		await expect(answered).not.toHaveBeenCalled();
		// 키보드로 누른 것은 떨어진 것이 아니다.
		allow.focus();
		await user.keyboard("{Enter}");
		await expect(answered).toHaveBeenCalledExactlyOnceWith("allow");
	},
};

/** 좁은 자리에서도 남은 시간은 한 줄로 제자리에 있고, 제목이 줄을 바꾼다. */
export const NarrowGeometry: Story = {
	...SHOWCASE,
	render: () => (
		<div className="w-72">
			<Card
				title="deploy_production_bookshelf_and_everything_else 도구로 도서관 납품 목록을 바꾸기"
				description="@아주긴이름을가진에이전트 · mcp__bookshelf__update_delivery_list_for_all_branches"
				expiresAt={inSeconds(3599)}
				command={`curl https://shelf.test/${"a".repeat(300)}`}
				answers={[
					{ id: "once", label: "이번만 허용" },
					{ id: "always", label: "항상 허용" },
				]}
			/>
		</div>
	),
	play: async ({ canvasElement }) => {
		const card = group(canvasElement);
		await expect(card.scrollWidth).toBe(card.clientWidth);
		const time = within(card).getByText(/남음$/);
		await expect(Math.round(time.clientHeight / Number.parseFloat(getComputedStyle(time).lineHeight))).toBe(1);
		const inner = card.getBoundingClientRect().right - Number.parseFloat(getComputedStyle(card).paddingRight) - 1;
		await expect(Math.abs(time.getBoundingClientRect().right - inner)).toBeLessThan(1);
		for (const element of card.querySelectorAll("*"))
			await expect(element.getBoundingClientRect().right).toBeLessThanOrEqual(card.getBoundingClientRect().right);
	},
};
