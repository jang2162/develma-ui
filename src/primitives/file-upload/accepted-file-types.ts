/**
 * accept/드래그앤드롭 파일 필터링에 쓰는 패턴 매칭.
 * - ".pdf" 같은 확장자 → 파일명 접미사 비교
 * - "image/*" 같은 와일드카드 mime → 대분류(subtype 앞) 비교
 * - 그 외 → mime 타입 정확히 일치
 *
 * FileTrigger 의 accept 속성은 클릭 경로(OS 파일 선택창)에만 적용되고 네이티브
 * 드래그앤드롭에는 브라우저가 관여하지 않으므로, 드롭 경로는 이 함수로 직접 걸러낸다.
 */
const matchesAcceptedFileTypes = (file: File, acceptedFileTypes?: readonly string[]): boolean => {
	if (!acceptedFileTypes || acceptedFileTypes.length === 0) return true;

	return acceptedFileTypes.some((pattern) => {
		if (pattern.startsWith(".")) return file.name.toLowerCase().endsWith(pattern.toLowerCase());
		if (pattern.endsWith("/*")) return file.type.split("/")[0] === pattern.slice(0, -2);
		return file.type === pattern;
	});
};

export { matchesAcceptedFileTypes };
