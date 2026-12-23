/**
 * 첫 글자가 CJK(한글·한자)인지 판정한다.
 *
 * 이 저장소는 한국어 단일 로케일이므로 그 이상 일반화하지 않는다.
 * 범위: 한글 자모(ㄱ-ㆎ) · 한글 음절(가-힣) · CJK 통합한자(一-鿿)
 */
const CJK_PATTERN = /^[ㄱ-ㆎ가-힣一-鿿]/;

/**
 * 사람 이름에서 아바타용 이니셜을 만든다.
 *
 * - CJK: 앞 2글자 그대로("한가람" → "한가"). 대소문자 변환하지 않는다.
 * - 라틴: 공백으로 나눈 각 단어의 첫 글자를 최대 2개, 대문자로("Ada Lovelace" → "AL").
 * - 만들 수 없으면 undefined 를 반환한다 — 호출자가 아이콘 폴백으로 간다.
 */
const getInitials = (name: string | undefined): string | undefined => {
	const trimmed = name?.trim();
	if (!trimmed) return undefined;

	if (CJK_PATTERN.test(trimmed)) return trimmed.slice(0, 2);

	const initials = trimmed
		.split(/\s+/)
		.slice(0, 2)
		.map((word) => word[0])
		.join("")
		.toUpperCase();

	return initials || undefined;
};

export { getInitials };
