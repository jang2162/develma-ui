import { Button, EmptyState, Field, Icon, TextInput, UIConfigProvider } from "@develma/ui";

/**
 * 각 probe 래퍼는 **스타일이 없는 순수 div** 다. 판정은 래퍼가 아니라
 * `firstElementChild`(= 실제 컴포넌트가 낸 요소)를 잰다 — 래퍼를 재면
 * padding 이 항상 0px 이라 무조건 실패한다.
 */
export function App() {
	return (
		<div>
			<div data-probe="primitive">
				<Button>버튼</Button>
			</div>

			<div data-probe="component">
				<EmptyState title="비어 있음" />
			</div>

			<div data-probe="form">
				<Field label="이름">
					<TextInput />
				</Field>
			</div>

			<div data-probe="icon">
				<Icon aria-label="닫기">
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
						<path d="M18 6 6 18M6 6l12 12" />
					</svg>
				</Icon>
			</div>

			<div data-probe="default">
				<UIConfigProvider defaults={{ Button: { size: "sm" } }}>
					<Button>기본값</Button>
				</UIConfigProvider>
			</div>

			<div data-probe="brand">
				<Button color="primary">브랜드</Button>
			</div>

			<div data-probe="app-tokens" className="app-box">
				앱의 색
			</div>
		</div>
	);
}
