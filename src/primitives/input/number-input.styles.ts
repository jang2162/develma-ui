/**
 * 터치에서는 글의 자리를 먼저 지키고(96px, 좁으면 칸의 65%), 남는 만큼 두 단추가 갖는다. `InputBox` 가 이 변수를 읽는다.
 *
 * 조건은 크기 3단계와 같은 `pointer: coarse` 다. 눌린 것이 손가락인지 마우스인지 보고 바꾸면 둘을 함께 쓰는 기기에서 배치가 튄다.
 */
const NUMBER_BOX =
	"ui:w-full ui:pointer-coarse:[--_ui-input-min:min(96px,65%)] ui:pointer-coarse:[--_ui-input-shrink:9999] ui:pointer-coarse:[--_ui-suffix-min:0px] ui:pointer-coarse:[--_ui-suffix-shrink:1]";

/**
 * 두 단추의 자리. 마우스에서는 20px, 터치에서는 80px 에서 시작해 20px 까지 줄어든다. 터치의 폭은 높이 없는 조각 둘이 만든다. 폭을 바로
 * 적으면 좁은 칸이 그만큼을 최소 폭으로 친다.
 */
const STEPPERS = [
	"ui:relative ui:w-5 ui:self-stretch",
	"ui:pointer-coarse:flex ui:pointer-coarse:flex-wrap ui:pointer-coarse:w-auto ui:pointer-coarse:min-w-5 ui:pointer-coarse:shrink",
	"ui:pointer-coarse:before:w-10 ui:pointer-coarse:before:content-[''] ui:pointer-coarse:after:w-10 ui:pointer-coarse:after:content-['']",
].join(" ");

/**
 * 두 단추가 입력창의 안쪽 높이에 맞춰진다. 고정 크기면 촘촘에서 입력창을 밀어 키운다.
 *
 * 폭이 80px 이면 옆으로, 모자라면 위아래로 선다. 먼저 나오는 늘리기가 옆으로는 오른쪽, 위아래로는 위에 오도록 오른쪽부터 채운다.
 */
const STEPPER_GRID =
	"ui:absolute ui:inset-0 ui:grid ui:auto-rows-[minmax(0,1fr)] ui:grid-cols-[repeat(auto-fit,minmax(min(40px,100%),1fr))] ui:[direction:rtl]";

/** 칸을 채운다. */
const STEPPER_BUTTON = "ui:h-auto ui:min-h-0 ui:w-full ui:min-w-0 ui:border-0";

export { NUMBER_BOX, STEPPER_BUTTON, STEPPER_GRID, STEPPERS };
