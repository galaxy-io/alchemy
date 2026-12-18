import { useEffect, useRef } from "react";

import { getWheelDeltaPx, isScrolledToEnd } from "@/components/scroll/utils";

export const useScrollTakeover = () => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const takeoverRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const scroll = scrollRef.current;
    if (scroll === null) return;

    const handleWheel = (event: WheelEvent) => {
      const takeover = takeoverRef.current;
      if (event.deltaY <= 0 || event.ctrlKey || takeover === null) return;
      if (!(event.target instanceof Node) || !takeover.contains(event.target)) return;
      if (isScrolledToEnd(scroll)) return;
      event.preventDefault();
      scroll.scrollBy({ top: getWheelDeltaPx(event, scroll.clientHeight) });
    };

    scroll.addEventListener("wheel", handleWheel, { passive: false });
    return () => scroll.removeEventListener("wheel", handleWheel);
  }, []);

  return { scrollRef, takeoverRef };
};
