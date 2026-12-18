import { match } from "ts-pattern";

import { SCROLL_END_TOLERANCE_PX, SCROLL_WHEEL_LINE_PX } from "@/components/scroll/constants";

export const getWheelDeltaPx = (event: WheelEvent, pageHeight: number) =>
  match(event.deltaMode)
    .with(WheelEvent.DOM_DELTA_LINE, () => event.deltaY * SCROLL_WHEEL_LINE_PX)
    .with(WheelEvent.DOM_DELTA_PAGE, () => event.deltaY * pageHeight)
    .otherwise(() => event.deltaY);

export const isScrolledToEnd = (scroll: HTMLElement) =>
  scroll.scrollTop + scroll.clientHeight >= scroll.scrollHeight - SCROLL_END_TOLERANCE_PX;
