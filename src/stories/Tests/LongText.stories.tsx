import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactNode } from "react";
import { expect } from "storybook/test";

import { DescriptionItem } from "../../components/description-list/DescriptionItem.tsx";
import { DescriptionList } from "../../components/description-list/DescriptionList.tsx";
import { List } from "../../components/list/List.tsx";
import { ListItem } from "../../components/list/ListItem.tsx";
import { PageHeader } from "../../components/page-header/PageHeader.tsx";
import { SettingsGroup } from "../../components/settings/SettingsGroup.tsx";
import { SettingsRow } from "../../components/settings/SettingsRow.tsx";
import { Stat } from "../../components/stat/Stat.tsx";
import { Timeline } from "../../components/timeline/Timeline.tsx";
import { TimelineItem } from "../../components/timeline/TimelineItem.tsx";
import { Tree } from "../../components/tree/Tree.tsx";
import { TreeItem } from "../../components/tree/TreeItem.tsx";
import { Field } from "../../form/Field.tsx";
import { Accordion, AccordionItem } from "../../primitives/accordion/Accordion.tsx";
import { Alert } from "../../primitives/alert/Alert.tsx";
import { Badge } from "../../primitives/badge/Badge.tsx";
import { Chip } from "../../primitives/badge/Chip.tsx";
import { Banner } from "../../primitives/banner/Banner.tsx";
import { Button } from "../../primitives/Button.tsx";
import { Combobox, ComboboxItem } from "../../primitives/combobox/Combobox.tsx";
import { TextInput } from "../../primitives/input/TextInput.tsx";
import { NativeSelect } from "../../primitives/select/NativeSelect.tsx";
import { Select, SelectItem } from "../../primitives/select/Select.tsx";
import { Checkbox } from "../../primitives/selection/Checkbox.tsx";
import { Switch } from "../../primitives/selection/Switch.tsx";
import { Step, Steps } from "../../primitives/steps/Steps.tsx";
import { ToggleButton } from "../../primitives/toggle-button/ToggleButton.tsx";

/**
 * 이름이 아무리 길어도 놓인 자리를 넘지 않는다. 한 줄짜리는 말줄임하고 나머지는 줄을 바꾼다.
 *
 * 넘치면 좁은 화면에서 페이지 전체가 옆으로 밀린다.
 */
const meta: Meta = { tags: ["!autodocs"], parameters: { controls: { disable: true } } };
export default meta;
type Story = StoryObj;

const noop = () => {};

const PARTS: Record<string, (text: string) => ReactNode> = {
	Button: (text) => <Button label={text} />,
	ToggleButton: (text) => <ToggleButton>{text}</ToggleButton>,
	Badge: (text) => <Badge>{text}</Badge>,
	"Chip, 누르는": (text) => <Chip onPress={noop}>{text}</Chip>,
	"Chip, 링크": (text) => <Chip href="#x">{text}</Chip>,
	"Chip, 지우는": (text) => <Chip onRemove={noop}>{text}</Chip>,
	Select: (text) => (
		<Select aria-label="고르기" defaultSelectedKey="a">
			<SelectItem id="a">{text}</SelectItem>
		</Select>
	),
	Combobox: (text) => (
		<Combobox aria-label="찾기" defaultSelectedKey="a">
			<ComboboxItem id="a">{text}</ComboboxItem>
		</Combobox>
	),
	NativeSelect: (text) => (
		<NativeSelect aria-label="기본">
			<option>{text}</option>
		</NativeSelect>
	),
	Checkbox: (text) => <Checkbox>{text}</Checkbox>,
	Switch: (text) => <Switch>{text}</Switch>,
	Field: (text) => (
		<Field label={text} description={text} errorMessage={text} isInvalid>
			<TextInput />
		</Field>
	),
	Alert: (text) => (
		<Alert title={text} onClose={noop}>
			{text}
		</Alert>
	),
	Banner: (text) => <Banner title={text} onClose={noop} />,
	Accordion: (text) => (
		<Accordion>
			<AccordionItem title={text}>{text}</AccordionItem>
		</Accordion>
	),
	"Steps, 세로": (text) => (
		<Steps current={0} orientation="vertical">
			<Step description={text}>{text}</Step>
			<Step>둘</Step>
		</Steps>
	),
	Tree: (text) => (
		<Tree aria-label="트리">
			<TreeItem id="a" title={text} />
		</Tree>
	),
	List: (text) => (
		<List aria-label="목록">
			<ListItem title={text}>{text}</ListItem>
		</List>
	),
	DescriptionList: (text) => (
		<DescriptionList>
			<DescriptionItem term={text}>{text}</DescriptionItem>
		</DescriptionList>
	),
	Timeline: (text) => (
		<Timeline>
			<TimelineItem title={text} time={text}>
				{text}
			</TimelineItem>
		</Timeline>
	),
	Stat: (text) => <Stat label={text} value={text} change={text} trend="up" />,
	SettingsRow: (text) => (
		<SettingsGroup title={text}>
			<SettingsRow label={text} description={text} status="changed" onReset={noop}>
				<Switch aria-label="값" />
			</SettingsRow>
		</SettingsGroup>
	),
	PageHeader: (text) => <PageHeader title={text} badge={<Badge>{text}</Badge>} end={<Button label="저장" />} />,
};

const TEXTS = {
	한글: "받침 많은 아주 긴 한글 이름과 띄어쓰기없이이어지는아주아주긴낱말도함께넣습니다",
	영어: "Supercalifragilisticexpialidocious_ConfigurationManager_internationalization long label",
};

export const StaysInside: Story = {
	render: () => (
		<div className="ui-root flex flex-wrap gap-4">
			{Object.entries(TEXTS).map(([language, text]) =>
				Object.entries(PARTS).map(([name, draw]) => (
					<div key={`${name}, ${language}`} data-part={`${name}, ${language}`} style={{ width: 240 }}>
						{draw(text)}
					</div>
				)),
			)}
		</div>
	),
	play: async ({ canvasElement }) => {
		const over = [...canvasElement.querySelectorAll<HTMLElement>("[data-part]")]
			.map((part) => `${part.dataset["part"]}: ${part.scrollWidth - part.clientWidth}`)
			.filter((line) => !line.endsWith(": 0"));
		await expect(over).toEqual([]);
	},
};
