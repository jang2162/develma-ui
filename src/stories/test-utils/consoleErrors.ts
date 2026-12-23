/**
 * `console.error(format, ...args)` 를 사람이 읽을 수 있는 한 줄로 합친다.
 *
 * React 는 포맷 문자열과 치환값을 **따로** 넘긴다(`console.error("… `%s` …", "dot")`). 그냥
 * 이어붙이면 sink 에 ``Received `%s` for a non-boolean attribute `%s`. … false dot dot`` 처럼
 * 남아 어떤 prop 이 샜는지 읽어낼 수 없다 — 가드가 FAIL 했을 때 정작 진단이 안 된다.
 */
const formatConsoleError = (args: unknown[]) => {
	const [format, ...rest] = args;
	if (typeof format !== "string") return args.map((arg) => String(arg)).join(" ");

	let index = 0;
	const filled = format.replace(/%[sdifoOj]/g, (token: string) => {
		if (index >= rest.length) return token;
		const value = String(rest[index]);
		index += 1;
		return value;
	});

	return [filled, ...rest.slice(index)].map((arg) => String(arg)).join(" ");
};

/**
 * 렌더 중 발생한 `console.error` 를 모은다. 반환값이 클린업이다.
 *
 * 설치 위치가 두 가지고, **무엇을 재느냐에 따라 갈린다** — 아래 "경고 예산" 항목을 볼 것.
 * - **모듈 스코프**: 파일 전체가 sink 를 공유한다. 어떤 이름이 샐지 모르는 가드는 이쪽.
 * - 스토리의 `beforeEach`: 그 스토리 동안만 모은다(반환값을 그대로 돌려주면 Storybook 이
 *   클린업으로 호출한다). 겨냥하는 prop 이름이 확정된 가드만 쓸 수 있다.
 *
 * **왜 DOM 속성 가드만으로는 안 되나 / 왜 console 가드만으로도 안 되나** — React 19.2.8 을
 * 이 하네스에서 프로브로 직접 재봤다(`react-dom-client.development.js` 의 `validateProperty`
 * / `warnUnknownProperties`). 미지 prop 은 **값 형태에 따라 갈린다**:
 *
 * | 흘린 prop | DOM 속성 | `console.error` |
 * | --- | --- | --- |
 * | `placement="top-end"` (소문자 문자열·숫자·객체) | **기록됨** | **없음** |
 * | `showZero="x"` (camelCase) | `showzero` 로 기록 | ``React does not recognize the `showZero` prop…`` |
 * | `dot={false}` (소문자 불리언) | 없음 | ``Received `false` for a non-boolean attribute `dot`.`` |
 * | `isSelected={true}` (camelCase 불리언) | 없음 | ``React does not recognize the `isSelected` prop…`` |
 * | `onPress={fn}` · `onremove={fn}` | 없음 | ``Unknown event handler property `onPress`. It will be ignored.`` |
 * | `formatter={fn}` (소문자 함수) | 없음 | ``Invalid value for prop `formatter` on <span> tag.`` |
 * | `readonly` (알려진 속성의 오타) | 없음 | ``Invalid DOM property `readonly`. Did you mean `readOnly`?`` |
 *
 * 즉 두 팔은 **서로의 사각지대를 덮는다.**
 * - camelCase·불리언·핸들러·함수 갈래는 속성이 아예 안 생긴다 → **console 팔**만 잡는다.
 * - 소문자 문자열·숫자·객체 갈래는 경고가 아예 안 난다 → **속성 팔**만 잡는다. 그리고 속성
 *   팔은 "새면 안 되는 이름"을 나열하는 denylist 여선 안 된다. 목록에 없는 이름이 새면 그대로
 *   통과하기 때문이다(실제로 `placement` 누출이 이 구멍으로 무증상 통과했다). 루트의
 *   `getAttributeNames()` 를 **기대 집합과 통째로 대조**하는 allowlist 로 쓸 것.
 *
 * **경고 예산 — 파일 안 배치에 따라 갈리는 조건부 함정.** React 는 같은 경고를 **prop 이름당
 * 한 번만** 낸다(`react-dom` 의 `warnedProperties` 가 이름을 키로 쓴다). 프로브로 확정한 조건:
 *
 * - 같은 파일에서 **같은 이름**을 두 스토리가 흘리면 뒤 스토리는 조용하다 — 앞 스토리가 예산을
 *   썼다(실측: 1건 → 0건).
 * - **다른 이름**은 서로 영향이 없다(실측: 1건).
 * - 이름은 대소문자까지 같아야 한다 — `zzAlpha` 로 예산이 소진돼도 `zzalpha` 는 다시 경고한다.
 * - **파일 사이에는 격리된다.** 다른 스토리 파일이 이미 흘린 이름도 새 파일에서 다시 경고가
 *   난다(테스트 파일마다 브라우저 컨텍스트가 새로 뜬다).
 * - 파일 안 **실행 순서는 export 순서와 같다**(실측: `--reporter=verbose`).
 *
 * 그래서 per-story 캡처를 쓰려면 그 스토리가 **검사 대상 이름의 파일 내 첫 등장**이어야 한다.
 * 겨냥하는 이름이 확정된 가드(`FieldGroupConnection` 의 `readonly` 등)는 이 배치 규율로 충분하고,
 * 실제로 성립한다.
 *
 * 반대로 **어떤 이름이 샐지 미리 모르는 가드**(rest passthrough 처럼 "아무것도 새면 안 된다"를
 * 재는 것)는 배치로 방어할 수 없다 — 같은 컴포넌트를 렌더하는 앞선 스토리가 어떤 이름이든 먼저
 * 소진시킬 수 있다. 그런 가드는 **모듈 스코프**에서 캡처해 파일 전체를 sink 로 삼을 것.
 */
const captureConsoleErrors = (sink: string[]) => {
	const original = console.error;
	sink.length = 0;

	console.error = (...args: unknown[]) => {
		sink.push(formatConsoleError(args));
		original(...args);
	};

	return () => {
		console.error = original;
	};
};

/**
 * React 19.2.8 의 "알 수 없는/잘못된 prop" 경고 문구 전부. `react-dom-client.development.js` 의
 * `validateProperty`/`warnUnknownProperties` 에서 뽑고 프로브로 실측해 맞췄다.
 *
 * **문구를 짐작해서 넣지 말 것.** 이 목록이 좁으면 가드는 경고가 났는데도 조용히 통과한다 —
 * 실제로 `non-boolean attribute`·`event handler property` 가 빠져 있어 `dot={false}` 와
 * `onPress` 누출이 무증상 통과했다. React 를 올릴 때는 위 두 함수의 `console.error` 호출을
 * 다시 훑어 대조할 것.
 *
 * 스타일 경고(`Unsupported style property`)는 일부러 뺐다 — `style` 객체의 문제지 prop 누출이
 * 아니다.
 */
const DOM_PROP_WARNING_PATTERNS = [
	// 이름을 못 알아본 갈래
	"does not recognize the", // camelCase 미지 prop
	"Invalid DOM property", // 알려진 속성의 오타 (readonly → readOnly)
	// 값 형태 때문에 DOM 에서 버려진 갈래
	"for a non-boolean attribute", // 소문자 불리언 (dot={false})
	"for the boolean attribute", // 불리언 속성에 "true"/"false" 문자열
	"Invalid value for prop", // 함수·심볼 값 1개
	"Invalid values for props", // 함수·심볼 값 여러 개
	"Received NaN for the", // NaN
	"for a string attribute `is`", // is={문자열 아닌 값}
	// 이벤트 핸들러 갈래 — "Invalid …"·"Unknown …" 을 함께 덮는다 (onPress·onremove·onclick)
	"event handler property",
	"React uses onFocus and onBlur instead of",
	// 예약어 갈래
	"The `aria` attribute is reserved",
	"Directly setting property `innerHTML`",
];

/** React 의 "알 수 없는 prop" 계열 경고만 골라낸다. */
const domPropWarnings = (messages: string[]) =>
	messages.filter((message) => DOM_PROP_WARNING_PATTERNS.some((pattern) => message.includes(pattern)));

export { captureConsoleErrors, domPropWarnings };
