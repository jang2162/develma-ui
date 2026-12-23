import { twMerge } from "../../tw.ts";
import { Alert, type AlertProps } from "../alert/Alert.tsx";

type BannerProps = AlertProps;

/**
 * 화면 폭을 다 쓰는 알림. `Alert` 에서 모서리를 없애고 폭을 채운 것이다.
 *
 * **고정 배치와 폭 상한은 prop 으로 두지 않는다.** 앞의 것은 `z-index` 를, 뒤의 것은 앱의 바깥 틀을 알아야
 * 정할 수 있다. 필요하면 `className="sticky top-0 z-40"` 을 주거나 앱의 틀 안에 둔다.
 */
const Banner = ({ className, ...rest }: BannerProps) => (
	<Alert {...rest} className={twMerge("ui:w-full ui:rounded-none", className)} />
);

export { Banner };

export type { BannerProps };
