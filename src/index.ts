/**
 * 공개 API 배럴 — **소비자가 닿을 수 있는 심볼은 이 파일이 내보내는 것뿐이다.**
 *
 * `scripts/gen-barrel.ts` 로 초안을 만들고 사람이 검토해 확정했다. 초안은
 * `src/**\/*.{ts,tsx}` 에서 `stories/`·`headless/`·`*.styles.ts` 만 뺀 기계적 목록이라,
 * 아래 두 축을 손으로 더 좁혔다 — **다시 생성기를 돌리면 이 조정이 날아간다.**
 *
 * ## 뺀 것
 *
 * - `FieldContext.ts` 의 `FieldContext` 자체(원시 컨텍스트 객체) — 훅(`useFieldControl`·
 *   `useFieldGroupControl`)과 타입(`FieldControlProps`)만 공개한다. 원시 컨텍스트를 그대로
 *   내보내면 소비자가 `Field` 계약을 우회해 직접 값을 주입할 수 있게 된다.
 * - `components/sidebar/context.ts` — `Sidebar` 밖에서 쓰면 즉시 던지는 내부 배선용
 *   컨텍스트(컴파운드 컴포넌트 간 좌표 공유). 소비자가 커스텀 사이드바 항목을 만들
 *   경로가 없다.
 * - `form/FormSubmitContext.ts`·`form/useFormField.ts` — `Field`/`Form` 자동 배선
 *   브리지(내부 구현). `Field`·`Form` 을 그대로 쓰면 충분하다. 단 `Validate` 타입은
 *   `FieldProps.validate` 의 타입이라 예외로 공개한다(아래) — 훅 자체는 여전히 비공개다.
 * - `primitives/avatar/getInitials.ts` — `Avatar` 가 이름에서 폴백 이니셜을 계산하는
 *   내부 헬퍼. 계산 결과는 `Avatar` 자체가 렌더한다.
 * - `primitives/status-icon.ts` — 상태색 → 기본 글리프 단일 출처. `Alert`·`Banner`·
 *   `Result`·toast 내부가 공유하는 매핑이고, 그 자체로 소비자 API 는 아니다.
 *
 * ## 넣은 것 (`.tsx` 가 아니지만 포함)
 *
 * - `primitives/anchor/useScrollSpy.ts` — 파일 자체 문서가 "목차 크롬 없이 추적만 필요한
 *   소비자를 위해 공개한다"고 명시한다. `Anchor` 없이 스크롤 추적만 쓰고 싶은 소비자의
 *   진입점이다.
 * - `primitives/toast/toaster.ts` — `ToastRegion` 은 공개 컴포넌트지만 그것을 마운트하는
 *   것만으로는 toast 를 띄울 방법이 없다. 소비자가 실제로 호출하는 것은 이 파일의 `toast`
 *   싱글톤(문서상 "앱은 보통 아래 싱글톤 `toast` 만 쓴다")이다 — 빼면 `ToastRegion` 이
 *   무용해진다.
 *
 * ## 구현은 닫고 타입만 연 것
 *
 * `*.styles.ts`·`headless/` 의 cva 객체·클래스 문자열·스타일 함수는 여전히 비공개다(위
 * "뺀 것"과 같은 이유). 다만 그 파일들이 선언한 union/별칭 타입 중 **공개 Props 가 실제로
 * 참조하는 것**은 이름으로 얻을 수 없으면 그 Props 자체를 못 쓴다(`color: BUTTON_COLOR` 를
 * 소비자가 변수 타입으로 못 씀). 그래서 36종만 `export type` 으로 따로 뺐다 — 아래
 * 전용 블록 참고.
 *
 * ## 조립 타입도 같은 이유로 연다
 *
 * `XProps = XOwnProps & …` 처럼 조립된 공개 Props 의 **조각**(`HeadlessButtonOwnProps`·
 * `TreeOwnProps`·`ChipBaseProps` 등 21종)을 각 모듈에서 `export type` 하고 아래 `export *`
 * 가 실어 나른다. 위 블록과 같은 이유에 하나가 더 붙는다 — **이름을 안 열면 그 안의 prop 을
 * 바꿔도 `etc/develma-ui.api.md` 표면 스냅샷이 안 움직인다**(api-extractor 가 조각의 선언을
 * 리포트에 넣지 않고 `ae-forgotten-export` 경고만 남긴다). 즉 배럴을 좁히는 것이 게이트의
 * 사각지대를 만든다.
 *
 * **`export type` 이라 런타임 export 수는 그대로 150 이고 번들·판정 `E` 에 영향이 없다.**
 * 아직 안 연 것은
 * 스냅샷 안의 `ae-forgotten-export` 경고가 목록이다.
 */
export { useFieldControl, useFieldGroupControl } from "./FieldContext.ts";
export type { FieldControlProps } from "./FieldContext.ts";
export type { Validate } from "./form/useFormField.ts";

// ── 구현은 비공개, 타입만 공개 ──────────────────────────────────────────────
// *.styles.ts·headless/ 의 cva·클래스 문자열·스타일 함수는 여전히 닫혀 있다. 공개 Props 가
// 참조하는 union/별칭 타입만 골라 재export한다 — export type 은 런타임 값을 만들지 않으므로
// 판정 E(트리셰이킹)에 영향이 없다.
export type { DISABLED_MODE, HeadlessButtonOwnProps, HeadlessButtonProps } from "./headless/HeadlessButton.tsx";
export type {
	DESCRIPTION_LIST_LAYOUT,
	DESCRIPTION_LIST_SIZE,
} from "./components/description-list/description-list.styles.ts";
export type { EMPTY_STATE_SIZE, EMPTY_STATE_VARIANT } from "./components/empty-state/empty-state.styles.ts";
export type { STAT_SIZE, STAT_TREND, STAT_TREND_COLOR } from "./components/stat/stat.styles.ts";
export type { TableAlign } from "./components/table/table.styles.ts";
export type { TIMELINE_COLOR, TIMELINE_SIZE } from "./components/timeline/timeline.styles.ts";
export type { ALERT_COLOR } from "./primitives/alert/alert.styles.ts";
export type { BADGE_COLOR, BADGE_VARIANT } from "./primitives/badge/badge.styles.ts";
export type { CHIP_COLOR, CHIP_VARIANT } from "./primitives/badge/chip.styles.ts";
export type { BUTTON_COLOR } from "./primitives/button.styles.ts";
export type { CARD_VARIANT } from "./primitives/card/card.styles.ts";
export type { LAYOUT_TAG, SPACING } from "./primitives/layout/layout.styles.ts";
export type { RELATIVE_TIME_VARIANT } from "./primitives/relative-time/describe-time.ts";
export { SystemIcon } from "./icons/SystemIcon.tsx";
export type { SYSTEM_ICON, SystemIconProps } from "./icons/SystemIcon.tsx";
export type { STATUS_COLOR } from "./primitives/status-color.styles.ts";
export type { TABS_ORIENTATION, TABS_VARIANT } from "./primitives/tabs/tabs.styles.ts";
export type {
	HEADING_LEVEL,
	HEADING_SIZE,
	LINK_COLOR,
	LINK_UNDERLINE,
	MONO_SIZE,
	TEXT_COLOR,
	TEXT_SIZE,
	TEXT_WEIGHT,
	TRUNCATE,
} from "./primitives/typography/typography.styles.ts";

export * from "./components/app-header/AppHeader.tsx";
export * from "./components/approval-request/ApprovalRequest.tsx";
export * from "./components/command-palette/CommandPalette.tsx";
export * from "./components/confirm-dialog/ConfirmDialog.tsx";
export { useConfirm } from "./components/confirm-dialog/useConfirm.tsx";
export type { Confirm, ConfirmOptions } from "./components/confirm-dialog/useConfirm.tsx";
export * from "./components/copy-field/CopyButton.tsx";
export * from "./components/copy-field/CopyField.tsx";
export * from "./components/description-list/DescriptionItem.tsx";
export * from "./components/description-list/DescriptionList.tsx";
export * from "./components/diff-view/DiffView.tsx";
export * from "./components/diff-view/unified-diff.ts";
export * from "./components/doc-tabs/DocTabList.tsx";
export * from "./components/editable-text/EditableText.tsx";
export * from "./components/empty-state/EmptyState.tsx";
export * from "./components/list/List.tsx";
export * from "./components/list/ListItem.tsx";
export * from "./components/nav-bar/NavBar.tsx";
export * from "./components/page-header/PageHeader.tsx";
export * from "./components/reorder-list/ReorderList.tsx";
export * from "./components/resize-handle/ResizeHandle.tsx";
export * from "./components/result/Result.tsx";
export * from "./components/sidebar/Sidebar.tsx";
export * from "./components/sidebar/SidebarGroup.tsx";
export * from "./components/sidebar/SidebarItem.tsx";
export * from "./components/sidebar/SidebarNav.tsx";
export * from "./components/settings/SettingsGroup.tsx";
export * from "./components/settings/SettingsRow.tsx";
export * from "./components/stat/Stat.tsx";
export * from "./components/status-bar/StatusBar.tsx";
export * from "./components/table/Table.tsx";
export * from "./components/timeline/Timeline.tsx";
export * from "./components/timeline/TimelineItem.tsx";
export * from "./components/toolbar/Toolbar.tsx";
export * from "./components/tree/Tree.tsx";
export * from "./components/tree/TreeExpandButton.tsx";
export * from "./components/tree/TreeItem.tsx";
export * from "./components/virtual-list/VirtualList.tsx";
export * from "./constant.ts";
export * from "./contexts.ts";
export * from "./form/Field.tsx";
export * from "./form/Form.tsx";
export * from "./primitives/Button.tsx";
export * from "./primitives/Divider.tsx";
export * from "./primitives/Icon.tsx";
export * from "./primitives/IconButton.tsx";
export * from "./primitives/Skeleton.tsx";
export * from "./primitives/Spinner.tsx";
export * from "./primitives/Stack.tsx";
export * from "./primitives/accordion/Accordion.tsx";
export * from "./primitives/alert/Alert.tsx";
export * from "./primitives/anchor/Anchor.tsx";
export * from "./primitives/anchor/useScrollSpy.ts";
export * from "./primitives/avatar/Avatar.tsx";
export * from "./primitives/avatar/AvatarGroup.tsx";
export * from "./primitives/badge/Badge.tsx";
export * from "./primitives/badge/BadgeWrapper.tsx";
export * from "./primitives/badge/Chip.tsx";
export * from "./primitives/banner/Banner.tsx";
export * from "./primitives/breadcrumb/Breadcrumb.tsx";
export * from "./primitives/card/Card.tsx";
export * from "./primitives/color-picker/ColorPicker.tsx";
export * from "./primitives/combobox/Combobox.tsx";
export * from "./primitives/context-menu/ContextMenu.tsx";
export * from "./primitives/context-menu/ContextMenuPopup.tsx";
export { contextMenuPoint } from "./primitives/context-menu/contextMenuPoint.ts";
export type { ContextMenuEvent, ContextMenuPoint } from "./primitives/context-menu/contextMenuPoint.ts";
export * from "./primitives/control-group/ControlGroup.tsx";
export * from "./primitives/date-picker/DatePicker.tsx";
export * from "./primitives/date-picker/TimeInput.tsx";
export * from "./primitives/fab/FAB.tsx";
export * from "./primitives/file-upload/FileTrigger.tsx";
export * from "./primitives/file-upload/FileUpload.tsx";
export * from "./primitives/hover-card/HoverCard.tsx";
export * from "./primitives/input/InputBox.tsx";
export * from "./primitives/input/NumberInput.tsx";
export * from "./primitives/input/PasswordInput.tsx";
export * from "./primitives/input/PinInput.tsx";
export * from "./primitives/input/SearchInput.tsx";
export * from "./primitives/input/TextInput.tsx";
export * from "./primitives/input/ShortcutInput.tsx";
export * from "./primitives/input/TagInput.tsx";
export * from "./primitives/input/Textarea.tsx";
export * from "./primitives/layout/AspectRatio.tsx";
export * from "./primitives/layout/Box.tsx";
export * from "./primitives/layout/Container.tsx";
export * from "./primitives/layout/Grid.tsx";
export * from "./primitives/layout/Spacer.tsx";
export * from "./primitives/menu/Menu.tsx";
export * from "./primitives/meter/Meter.tsx";
export * from "./primitives/modal/Dialog.tsx";
export * from "./primitives/modal/Drawer.tsx";
export * from "./primitives/modal/ModalShell.tsx";
export * from "./primitives/pagination/Pagination.tsx";
export * from "./primitives/popover/Popover.tsx";
export * from "./primitives/progress/Progress.tsx";
export * from "./primitives/relative-time/RelativeTime.tsx";
export * from "./primitives/segmented-control/SegmentedControl.tsx";
export * from "./primitives/select/NativeSelect.tsx";
export * from "./primitives/select/Select.tsx";
export * from "./primitives/selection/Checkbox.tsx";
export * from "./primitives/selection/ChoiceGroup.tsx";
export * from "./primitives/selection/RadioGroup.tsx";
export * from "./primitives/selection/Switch.tsx";
export * from "./primitives/slider/Slider.tsx";
export * from "./primitives/split-button/SplitButton.tsx";
export * from "./primitives/status-dot/StatusDot.tsx";
export * from "./primitives/steps/Steps.tsx";
export * from "./primitives/tabs/Tabs.tsx";
export * from "./primitives/toast/ToastRegion.tsx";
export * from "./primitives/toast/toaster.ts";
export * from "./primitives/toggle-button/ToggleButton.tsx";
export { Tooltip } from "./primitives/tooltip/Tooltip.tsx";
export type { TooltipProps } from "./primitives/tooltip/Tooltip.tsx";
export * from "./primitives/typography/Code.tsx";
export * from "./primitives/typography/CodeBlock.tsx";
export * from "./primitives/typography/Heading.tsx";
export * from "./primitives/typography/Kbd.tsx";
export * from "./primitives/typography/Link.tsx";
export * from "./primitives/typography/Text.tsx";
export * from "./tw.ts";
export * from "./UIConfigProvider.tsx";
export { UIProvider } from "./UIProvider.tsx";
export type { Navigate, UILabels, UIProviderProps } from "./UIProvider.tsx";
export { UIScope, useDensity } from "./UIScope.tsx";
export type { Density, ThemePreference, UIScopeProps } from "./UIScope.tsx";
export * from "./utils.ts";
