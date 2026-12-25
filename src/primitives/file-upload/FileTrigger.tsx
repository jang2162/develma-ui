import type { ReactNode } from "react";
import { FileTrigger as AriaFileTrigger } from "react-aria-components";

import { matchesAcceptedFileTypes } from "./accepted-file-types.ts";

type FileTriggerProps = {
	/** 누르면 파일 창을 열 단추 하나. `Button` 이나 `IconButton` */
	children: ReactNode;

	/** 고른 파일. 같은 파일을 다시 골라도 부른다. 창을 그냥 닫으면 부르지 않는다. */
	onSelect: (files: File[]) => void;

	/** `acceptedFileTypes` 에 맞지 않아 받지 않은 파일. 파일 창에서 「모든 파일」로 바꾸면 고를 수 있다. */
	onReject?: (files: File[]) => void;

	/** 허용 파일 타입 — mime(`image/png`) · 와일드카드(`image/*`) · 확장자(`.pdf`) */
	acceptedFileTypes?: readonly string[];

	/** 여럿을 한꺼번에 고를 수 있는가 */
	allowsMultiple?: boolean;

	/**
	 * 파일이 아니라 폴더를 고른다. 안의 파일이 하위 폴더까지 모두 오고, 폴더 안의 경로는 파일마다 `webkitRelativePath` 에 있다.
	 * `.DS_Store` 같은 숨은 파일도 온다. 브라우저의 폴더 창은 형식을 거르지 않아, `acceptedFileTypes` 에 맞지 않는 것은 `onReject` 로 간다.
	 */
	acceptDirectory?: boolean;
};

/**
 * 단추만 있는 파일 고르기. 끌어다 놓는 자리와 고른 목록까지 필요하면 `FileUpload` 를 쓴다.
 *
 * 고른 파일은 쥐지 않는다. 이름을 보이거나 바로 올리는 것은 앱이 한다. 막는 것은 단추의 `disabled` 로 한다.
 *
 * @example
 * ```tsx
 * <FileTrigger acceptedFileTypes={[".json"]} onSelect={([file]) => file && load(file)}>
 *   <Button color="neutral" label="파일 불러오기" />
 * </FileTrigger>
 * ```
 */
const FileTrigger = ({
	children,
	onSelect,
	onReject,
	acceptedFileTypes,
	allowsMultiple = false,
	acceptDirectory = false,
}: FileTriggerProps) => (
	// react-aria 는 파일 입력을 인라인 `style` 로 숨긴다. 엄격한 CSP 를 건 서버 화면에서는 그것이 막혀 입력이 드러난다.
	<span className="ui:contents ui:[&>input[type=file]]:hidden">
		<AriaFileTrigger
			acceptedFileTypes={acceptedFileTypes}
			allowsMultiple={allowsMultiple}
			acceptDirectory={acceptDirectory}
			onSelect={(list) => {
				const files = [...(list ?? [])];
				const accepted = files.filter((file) => matchesAcceptedFileTypes(file, acceptedFileTypes));
				if (accepted.length < files.length) onReject?.(files.filter((file) => !accepted.includes(file)));
				if (accepted.length > 0) onSelect(accepted);
			}}
		>
			{children}
		</AriaFileTrigger>
	</span>
);

export { FileTrigger };
export type { FileTriggerProps };
