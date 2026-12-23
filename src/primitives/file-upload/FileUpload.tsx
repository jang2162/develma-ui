import { type ReactNode, useState } from "react";
import {
	DropZone as AriaDropZone,
	FileTrigger as AriaFileTrigger,
	Text as AriaText,
	isFileDropItem,
} from "react-aria-components";

import type { CONTROL_SIZE } from "../../constant.ts";
import { HeadlessButton } from "../../headless/HeadlessButton.tsx";
import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { twMerge } from "../../tw.ts";
import { InsetIconButton } from "../InsetIconButton.tsx";
import { LIST_RESET } from "../list-reset.styles.ts";
import { dropzoneCva, dropzoneHintCva, dropzoneTriggerCva, fileRowCva } from "./file-upload.styles.ts";

const DEFAULT_LABEL = "파일을 드래그하여 놓거나 클릭하여 선택하세요";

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

const formatFileSize = (bytes: number): string => {
	if (bytes < 1024) return `${bytes}B`;

	const units = ["KB", "MB", "GB"];
	let value = bytes / 1024;
	let unitIndex = 0;

	while (value >= 1024 && unitIndex < units.length - 1) {
		value /= 1024;
		unitIndex += 1;
	}

	// 소수 1자리로 반올림하되 ".0" 같은 무의미한 꼬리는 남기지 않는다(2048B → "2KB", 아님 "2.0KB").
	const rounded = Math.round(value * 10) / 10;
	const formatted = Number.isInteger(rounded) ? rounded.toString() : rounded.toFixed(1);

	return `${formatted}${units[unitIndex]}`;
};

type FileUploadProps = {
	/** 선택된 파일 목록(controlled) */
	value?: File[];

	/** 초기 선택 파일 목록(uncontrolled) */
	defaultValue?: File[];

	/** 선택/드롭/제거로 목록이 바뀔 때마다 새 배열 전체를 준다 */
	onChange?: (files: File[]) => void;

	/** `acceptedFileTypes` 에 맞지 않아 받지 않은 파일. 까닭을 알리는 것은 앱이 한다. 안 주면 말없이 버려진다. */
	onReject?: (files: File[]) => void;

	/** 허용 파일 타입 — mime(`image/png`) · 와일드카드(`image/*`) · 확장자(`.pdf`) */
	acceptedFileTypes?: readonly string[];

	/** 다중 선택 허용. false(기본)면 새 선택/드롭이 기존 목록을 교체한다 */
	allowsMultiple?: boolean;

	isDisabled?: boolean;

	/** 드롭존 크기(패딩·아이콘 크기) */
	size?: CONTROL_SIZE;

	/** 드롭존 안내 문구 — 동시에 접근명(RAC Text slot="label")이 된다 */
	label?: string;

	/** 보조 설명(허용 형식·용량 등) */
	description?: ReactNode;

	className?: string;
};

/**
 * 드래그앤드롭 + 클릭(OS 파일 선택창) 겸용 파일 업로드. RAC `DropZone`(드래그앤드롭
 * aria·onDrop) + `FileTrigger`(클릭 → 파일 선택창)를 합성한다 — 둘 다 접근성/이벤트를
 * RAC 가 소유하고, 이 컴포넌트는 스타일과 "선택된 파일 목록" 상태만 얹는다.
 *
 * 트리거 안내 문구(`label`)는 `<Text slot="label">`로 렌더해 DropZone 내부의
 * 시각적으로 숨겨진 키보드 드래그앤드롭 버튼의 접근명으로 RAC 가 자동 채택하게 한다 —
 * `aria-label` 을 손으로 주지 않는다("DropZone 의 aria 는 RAC 소유").
 */
const FileUpload = (props: FileUploadProps) => {
	const {
		value,
		defaultValue,
		onChange,
		onReject,
		acceptedFileTypes,
		allowsMultiple = false,
		isDisabled = false,
		size = "md",
		label = DEFAULT_LABEL,
		description,
		className,
	} = props;

	const [internalFiles, setInternalFiles] = useState<File[]>(defaultValue ?? []);
	const files = value ?? internalFiles;

	const commit = (next: File[]) => {
		if (value === undefined) setInternalFiles(next);
		onChange?.(next);
	};

	const addFiles = (incoming: File[]) => {
		if (incoming.length === 0) return;

		const filtered = incoming.filter((file) => matchesAcceptedFileTypes(file, acceptedFileTypes));
		if (filtered.length < incoming.length) onReject?.(incoming.filter((file) => !filtered.includes(file)));

		if (filtered.length === 0) return;

		commit(allowsMultiple ? [...files, ...filtered] : filtered.slice(0, 1));
	};

	const removeFileAt = (index: number) => {
		commit([...files.slice(0, index), ...files.slice(index + 1)]);
	};

	return (
		<div className={twMerge("ui:flex ui:flex-col ui:gap-2", className)}>
			<AriaDropZone
				isDisabled={isDisabled}
				className={dropzoneCva()}
				onDrop={(e) => {
					const fileItems = e.items.filter(isFileDropItem);
					if (fileItems.length === 0) return;
					void Promise.all(fileItems.map((item) => item.getFile())).then(addFiles);
				}}
			>
				<AriaFileTrigger
					acceptedFileTypes={acceptedFileTypes}
					allowsMultiple={allowsMultiple}
					onSelect={(fileList) => addFiles(fileList ? Array.from(fileList) : [])}
				>
					<HeadlessButton disabled={isDisabled} className={dropzoneTriggerCva({ size })}>
						<SystemIcon name="upload" size="md" className={dropzoneHintCva({ disabled: isDisabled })} />
						<AriaText slot="label">{label}</AriaText>
						{description ? <span className={dropzoneHintCva({ disabled: isDisabled })}>{description}</span> : null}
					</HeadlessButton>
				</AriaFileTrigger>
			</AriaDropZone>

			{files.length > 0 ? (
				<ul className={`ui:flex ui:flex-col ui:gap-1 ${LIST_RESET}`}>
					{files.map((file, index) => (
						<li
							key={`${file.name}-${file.size}-${file.lastModified}-${index}`}
							// 색·테두리 코어만 공유한다(`SURFACE_BASE`) — 둥글기·패딩·레이아웃은 이 타일 고유값이라
							// 그 상수에 넣지 않는다(Card `rounded-lg` 와 다르다). 인라인으로 두면 `bg-surface-0`
							// 램프를 바꿀 때 이 타일만 조용히 갈라진다.
							className={fileRowCva()}
						>
							<SystemIcon name="file" size="control" className="ui:text-muted" />
							<span className="ui:min-w-0 ui:flex-1 ui:truncate">{file.name}</span>
							<span className="ui:shrink-0 ui:text-sub ui:text-muted ui:tabular-nums">{formatFileSize(file.size)}</span>
							<InsetIconButton
								size="sm"
								label={`${file.name} 제거`}
								icon={<SystemIcon name="close" />}
								disabled={isDisabled}
								onPress={() => removeFileAt(index)}
							/>
						</li>
					))}
				</ul>
			) : null}
		</div>
	);
};

export { FileUpload };
export type { FileUploadProps };
