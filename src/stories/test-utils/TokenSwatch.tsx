/** `--ui-*` 색 하나의 견본. 문서가 값을 베끼지 않고 지금 테마의 변수를 그대로 그린다. */
const TokenSwatch = ({ token, on, children }: { token: string; on?: string; children: string }) => (
	<div className="sb-unstyled border-border text-fg flex items-center gap-3 border-b py-2 text-base">
		<div
			className="border-border text-sub flex h-9 w-16 shrink-0 items-center justify-center rounded border font-semibold"
			style={{ background: `var(--ui-${token})`, color: on === undefined ? undefined : `var(--ui-${on})` }}
		>
			{on === undefined ? null : "가나"}
		</div>
		<code className="text-sub w-44 shrink-0">--ui-{token}</code>
		<span>{children}</span>
	</div>
);

export { TokenSwatch };
