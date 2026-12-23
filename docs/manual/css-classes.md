<!-- 생성물이다. 손으로 고치지 말고 `pnpm gen:css-docs` 를 돌린다. 원본은 src/css/recipes.ts. -->

# `.ui-*` 클래스와 견본

`develma-ui css` 가 넣는 `components.css` 의 클래스다. 견본의 HTML 을 그대로 복사해 쓴다. 넣는 법은
[README 의 「React 없이 쓰기」](../../README.md#react-없이-쓰기)에 있다.

- 기본값에는 클래스가 없다. `.ui-button` 하나면 회색 테두리 단추다.
- 상태는 HTML 로 적는다: `disabled`, `checked`, `aria-invalid="true"`, `aria-current="page"`, `aria-selected="true"`.

[button](#button) · [link](#link) · [input](#input) · [textarea](#textarea) · [select](#select) · [checkbox](#checkbox) · [radio](#radio) · [switch](#switch) · [field](#field) · [toolbar](#toolbar) · [segmented](#segmented) · [tabs](#tabs) · [nav](#nav) · [app-header](#app-header) · [breadcrumb](#breadcrumb) · [pagination](#pagination) · [badge](#badge) · [chip](#chip) · [alert](#alert) · [banner](#banner) · [card](#card) · [table](#table) · [list](#list) · [description-list](#description-list) · [empty](#empty) · [spinner](#spinner) · [meter](#meter) · [kbd](#kbd) · [code](#code) · [dialog](#dialog) · [details](#details) · [settings](#settings) · [toast](#toast) · [icon](#icon) · [heading](#heading) · [stack](#stack) · [muted](#muted)

## button

`.ui-button` `.ui-button--primary` `.ui-button--danger` `.ui-button--danger-confirm` `.ui-button--solid` `.ui-button--outline` `.ui-button--plain` `.ui-button--sm` `.ui-button--pill` `.ui-button--sharp-corner` `.ui-button--icon`

```html
<button class="ui-button ui-button--primary">저장</button>
<button class="ui-button">취소</button>
<button class="ui-button ui-button--plain">더 보기</button>
<button class="ui-button ui-button--danger">삭제</button>
<button class="ui-button" disabled>막힘</button>
<a class="ui-button ui-button--sm" href="#">작은 링크</a>
```

## link

`.ui-link` `.ui-link--neutral` `.ui-link--muted` `.ui-link--danger` `.ui-link--hover` `.ui-link--no-underline`

```html
<a class="ui-link" href="#">도움말</a> <a class="ui-link ui-link--muted ui-link--hover" href="#">지난 기록</a>
```

## input

`.ui-input` `.ui-input--sm`

```html
<input class="ui-input" value="회의록" aria-label="이름">
<input class="ui-input" placeholder="이름을 적어 주세요" aria-label="이름">
<input class="ui-input" aria-invalid="true" value="ab" aria-label="이름">
<input class="ui-input" disabled value="막힘" aria-label="이름">
<input class="ui-input" type="date" value="2026-12-22" aria-label="날짜">
<input class="ui-input" type="color" value="#00708c" aria-label="색">
<input class="ui-input" type="file" aria-label="파일">
```

## textarea

`.ui-textarea`

```html
<textarea class="ui-textarea" rows="3" aria-label="메모">세 줄부터</textarea>
```

## select

`.ui-select` `.ui-select--sm`

```html
<select class="ui-select" aria-label="기간"><option>최근 7일</option><option>최근 30일</option></select>
```

## checkbox

`.ui-checkbox`

```html
<label class="ui-checkbox"><input type="checkbox" checked> 켜짐</label>
<label class="ui-checkbox"><input type="checkbox"> 꺼짐</label>
<label class="ui-checkbox"><input type="checkbox" disabled> 막힘</label>
```

## radio

`.ui-radio`

```html
<label class="ui-radio"><input type="radio" checked> 켜짐</label>
<label class="ui-radio"><input type="radio"> 꺼짐</label>
<label class="ui-radio"><input type="radio" disabled> 막힘</label>
```

## switch

`.ui-switch`

```html
<label class="ui-switch"><input type="checkbox" role="switch" checked> 켜짐</label>
<label class="ui-switch"><input type="checkbox" role="switch"> 꺼짐</label>
<label class="ui-switch"><input type="checkbox" role="switch" disabled> 막힘</label>
```

## field

`.ui-field` `.ui-field__label` `.ui-field__required` `.ui-field__error` `.ui-field__description`

```html
<div class="ui-field">
	<label class="ui-field__label" for="name">이름<span class="ui-field__required" aria-hidden="true">*</span></label>
	<input class="ui-input" id="name" aria-invalid="true" aria-describedby="name-error name-help" value="ab">
	<span class="ui-field__error" id="name-error">세 글자 이상 적어 주세요.</span>
	<span class="ui-field__description" id="name-help">나중에 바꿀 수 있어요.</span>
</div>
<fieldset class="ui-field">
	<legend class="ui-field__label">주기</legend>
	<label class="ui-radio"><input type="radio" name="cycle" checked> 매일</label>
	<label class="ui-radio"><input type="radio" name="cycle"> 매주</label>
</fieldset>
```

## toolbar

`.ui-toolbar` `.ui-toolbar__spacer` `.ui-toolbar__group`

```html
<div class="ui-toolbar" role="toolbar" aria-label="목록">
	<input class="ui-input" type="search" placeholder="찾기" aria-label="찾기">
	<span class="ui-toolbar__spacer"></span>
	<button class="ui-button ui-button--primary">새로 만들기</button>
</div>
<div class="ui-toolbar">
	<span class="ui-toolbar__group"><input class="ui-input" type="date" value="2026-12-01" aria-label="시작일"> ~ <input class="ui-input" type="date" value="2026-12-22" aria-label="종료일"></span>
	<button class="ui-button">조회</button>
</div>
```

## segmented

`.ui-segmented` `.ui-segmented--sm`

```html
<div class="ui-segmented" role="group" aria-label="보기">
	<button aria-pressed="true">목록</button>
	<button aria-pressed="false">격자</button>
</div>
```

## tabs

`.ui-tabs` `.ui-tabs--pill` `.ui-tabs--vertical` `.ui-tabs--sm`

```html
<div class="ui-tabs" role="tablist" aria-label="화면">
	<button role="tab" aria-selected="true">세션</button>
	<button role="tab" aria-selected="false">파일</button>
	<button role="tab" aria-selected="false" disabled>기록</button>
</div>
```

## nav

`.ui-nav` `.ui-nav--horizontal` `.ui-nav__section` `.ui-nav__item`

```html
<nav class="ui-nav" aria-label="주 메뉴">
	<div class="ui-nav__section">일반</div>
	<a class="ui-nav__item" href="#" aria-current="page">프로젝트</a>
	<a class="ui-nav__item" href="#">파일</a>
</nav>
```

## app-header

`.ui-app-header` `.ui-app-header__brand` `.ui-app-header__end`

```html
<header class="ui-app-header">
	<a class="ui-app-header__brand" href="#">회의록</a>
	<nav class="ui-nav ui-nav--horizontal" aria-label="앱 메뉴">
		<a class="ui-nav__item" href="#" aria-current="page">프로젝트</a>
		<a class="ui-nav__item" href="#">파일</a>
	</nav>
	<div class="ui-app-header__end"><span class="ui-muted">김하늘</span><button class="ui-button ui-button--sm">로그아웃</button></div>
</header>
```

## breadcrumb

`.ui-breadcrumb`

```html
<nav class="ui-breadcrumb" aria-label="경로">
	<ol><li><a href="#">프로젝트</a></li><li><a href="#">문서</a></li><li><span aria-current="page">회의록</span></li></ol>
</nav>
```

## pagination

`.ui-pagination` `.ui-pagination__page` `.ui-pagination__gap`

```html
<nav class="ui-pagination" aria-label="페이지">
	<span>전체 42건</span>
	<ul>
		<li><a class="ui-pagination__page" href="#" aria-current="page">1</a></li>
		<li><a class="ui-pagination__page" href="#">2</a></li>
		<li class="ui-pagination__gap" aria-hidden="true">…</li>
		<li><a class="ui-pagination__page" href="#">9</a></li>
	</ul>
</nav>
```

## badge

`.ui-badge` `.ui-badge--primary` `.ui-badge--danger` `.ui-badge--warn` `.ui-badge--success` `.ui-badge--info` `.ui-badge--outline` `.ui-badge--pill` `.ui-badge--sharp-corner`

```html
<span class="ui-badge">꺼짐</span> <span class="ui-badge ui-badge--success">완료</span>
<span class="ui-badge ui-badge--danger ui-badge--outline">실패</span>
```

## chip

`.ui-chip` `.ui-chip--primary` `.ui-chip--danger` `.ui-chip--warn` `.ui-chip--success` `.ui-chip--info` `.ui-chip--outline` `.ui-chip--pill` `.ui-chip--sharp-corner` `.ui-chip__remove`

```html
<button class="ui-chip" aria-pressed="true">열린 것</button> <button class="ui-chip" aria-pressed="false">닫힌 것</button>
<span class="ui-chip ui-chip--info">회의록<button class="ui-chip__remove" aria-label="회의록 제거"><svg class="ui-icon ui-icon--sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M18 6 6 18M6 6l12 12"/></svg></button></span>
```

## alert

`.ui-alert` `.ui-alert--danger` `.ui-alert--warn` `.ui-alert--success` `.ui-alert--info` `.ui-alert__actions` `.ui-alert__icon` `.ui-alert__body` `.ui-alert__title`

```html
<div class="ui-alert ui-alert--danger" role="alert">
	<div class="ui-alert__body">목록을 불러오지 못했어요.</div>
	<div class="ui-alert__actions"><button class="ui-button ui-button--sm">다시 시도</button></div>
</div>
```

## banner

`.ui-banner` `.ui-banner--danger` `.ui-banner--warn` `.ui-banner--success` `.ui-banner--info` `.ui-banner__actions` `.ui-banner__icon` `.ui-banner__body` `.ui-banner__title`

```html
<div class="ui-banner ui-banner--danger" role="alert">
	<div class="ui-banner__body">목록을 불러오지 못했어요.</div>
	<div class="ui-banner__actions"><button class="ui-button ui-button--sm">다시 시도</button></div>
</div>
```

## card

`.ui-card` `.ui-card--filled` `.ui-card__header` `.ui-card__body` `.ui-card__footer` `.ui-card__end`

```html
<div class="ui-card">
	<div class="ui-card__header">이번 달<span class="ui-card__end"><span class="ui-badge ui-badge--success">정상</span></span></div>
	<div class="ui-card__body">₩12,400,000</div>
	<div class="ui-card__footer"><button class="ui-button">자세히</button></div>
</div>
```

## table

`.ui-table` `.ui-table__num` `.ui-table--striped` `.ui-table__empty` `.ui-table--top` `.ui-table__nowrap` `.ui-table__wide`

```html
<div class="ui-table"><table>
	<thead><tr><th scope="col">이름</th><th scope="col">상태</th><th scope="col" class="ui-table__num">메시지</th></tr></thead>
	<tbody>
		<tr><td>주간 회의</td><td><span class="ui-badge ui-badge--success">완료</span></td><td class="ui-table__num">1,204</td></tr>
		<tr aria-selected="true"><td>디자인 검토</td><td><span class="ui-badge ui-badge--warn">대기 중</span></td><td class="ui-table__num">86</td></tr>
	</tbody>
</table></div>
<div class="ui-table"><table>
	<thead><tr><th scope="col">이름</th><th scope="col">상태</th></tr></thead>
	<tbody><tr><td class="ui-table__empty" colspan="2">아직 세션이 없어요.</td></tr></tbody>
</table></div>
<div class="ui-table ui-table--top"><table>
	<thead><tr><th scope="col">시작</th><th scope="col">상태</th><th scope="col">오류</th></tr></thead>
	<tbody><tr><td class="ui-table__nowrap">2026-12-22 14:30</td><td><span class="ui-badge ui-badge--danger">실패</span></td><td class="ui-table__wide"><pre class="ui-code ui-code--plain">timeout · 응답을 기다리다 끊겼어요
2번째 시도</pre></td></tr></tbody>
</table></div>
```

## list

`.ui-list` `.ui-list--divided` `.ui-list__item` `.ui-list--sm` `.ui-list__text` `.ui-list__title` `.ui-list__description`

```html
<ul class="ui-list">
	<li><a class="ui-list__item" href="#" aria-current="page"><span class="ui-list__text"><span class="ui-list__title">세션</span></span></a></li>
	<li><a class="ui-list__item" href="#"><span class="ui-list__text"><span class="ui-list__title">파일</span><span class="ui-list__description">42개, 3분 전</span></span></a></li>
</ul>
```

## description-list

`.ui-description-list` `.ui-description-list--vertical` `.ui-description-list--divided`

```html
<dl class="ui-description-list ui-description-list--divided">
	<div><dt>만든 사람</dt><dd>김하늘</dd></div>
	<div><dt>크기</dt><dd>1.2MB</dd></div>
</dl>
```

## empty

`.ui-empty` `.ui-empty--sm` `.ui-empty__title` `.ui-empty__description` `.ui-empty__actions`

```html
<div class="ui-empty ui-empty--sm">
	<div class="ui-empty__title">비어 있어요</div>
	<div class="ui-empty__description">아직 파일이 없어요.</div>
	<div class="ui-empty__actions"><button class="ui-button ui-button--primary">만들기</button></div>
</div>
```

## spinner

`.ui-spinner`

```html
<span class="ui-spinner" role="status" aria-label="불러오는 중"></span>
```

## meter

`.ui-meter` `.ui-meter--danger` `.ui-meter--warn` `.ui-meter--success` `.ui-meter--info`

```html
<progress class="ui-meter" aria-label="올리는 중" value="64" max="100"></progress>
<progress class="ui-meter ui-meter--danger" aria-label="저장 공간" value="92" max="100"></progress>
```

## kbd

`.ui-kbd`

```html
<kbd class="ui-kbd">⌘</kbd> <kbd class="ui-kbd">K</kbd>
```

## code

`.ui-code` `.ui-code--plain`

```html
<code class="ui-code">pnpm test</code><pre class="ui-code">pnpm install
pnpm build</pre>
<pre class="ui-code ui-code--plain">표 칸이나 알림 안에 넣는
작은 글</pre>
```

## dialog

`.ui-dialog` `.ui-dialog--sm` `.ui-dialog--lg` `.ui-dialog--xl` `.ui-dialog__header` `.ui-dialog__title` `.ui-dialog__body` `.ui-dialog__footer`

```html
<div class="ui-dialog ui-dialog--sm" role="alertdialog" aria-labelledby="dialog-title">
	<div class="ui-dialog__header"><h2 class="ui-dialog__title" id="dialog-title">「회의록」을 지울까요?</h2></div>
	<div class="ui-dialog__body">되돌릴 수 없어요.</div>
	<div class="ui-dialog__footer"><button class="ui-button">취소</button><button class="ui-button ui-button--danger-confirm">지우기</button></div>
</div>
```

## details

`.ui-details` `.ui-details__body`

```html
<details class="ui-details" open><summary>무엇이 바뀌나요?</summary><div class="ui-details__body">크기와 색이 한 규칙을 따라요.</div></details>
```

## settings

`.ui-settings` `.ui-settings__title` `.ui-settings__box` `.ui-settings__row` `.ui-settings__text` `.ui-settings__label` `.ui-settings__description` `.ui-settings__control` `.ui-settings__error`

```html
<section class="ui-settings" aria-labelledby="settings-title">
	<div class="ui-settings__title" id="settings-title">입력</div>
	<div class="ui-settings__box">
		<div class="ui-settings__row">
			<div class="ui-settings__text"><label class="ui-settings__label" for="autosave">자동 저장</label><div class="ui-settings__description">멈추면 바로 저장해요.</div></div>
			<div class="ui-settings__control"><label class="ui-switch"><input type="checkbox" role="switch" id="autosave" checked></label></div>
		</div>
	</div>
</section>
```

## toast

`.ui-toast` `.ui-toast--danger` `.ui-toast--warn` `.ui-toast--success` `.ui-toast--info` `.ui-toast__body` `.ui-toast__title` `.ui-toast__description`

```html
<div class="ui-toast ui-toast--success" role="status"><div class="ui-toast__body"><span class="ui-toast__title">저장했어요</span></div></div>
```

## icon

`.ui-icon` `.ui-icon--sm`

```html
<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true"><path d="M5 12h14M12 5v14"/></svg>
```

## heading

`.ui-heading` `.ui-heading--title`

```html
<h1 class="ui-heading">프로젝트</h1>
<h2 class="ui-heading ui-heading--title">최근 실행</h2>
```

## stack

`.ui-stack`

```html
<div class="ui-stack">
	<h2 class="ui-heading ui-heading--title">수동 재수집</h2>
	<p class="ui-muted">기준일을 고르면 그날 것을 다시 받아요.</p>
	<button class="ui-button ui-button--primary">요청</button>
</div>
```

## muted

`.ui-muted`

```html
<span class="ui-muted">3분 전</span>
```
