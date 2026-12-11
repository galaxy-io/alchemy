import { useSyncExternalStore } from "react";

const subscribers = new Map<number, (onTick: () => void) => () => void>();

const createSubscribe = (interval: number) => {
  const listeners = new Set<() => void>();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const schedule = () => {
    timer = setTimeout(
      () => {
        for (const listener of listeners) {
          listener();
        }
        schedule();
      },
      interval - (Date.now() % interval),
    );
  };

  return (onTick: () => void) => {
    listeners.add(onTick);
    if (timer === undefined) {
      schedule();
    }

    return () => {
      listeners.delete(onTick);
      if (listeners.size === 0) {
        clearTimeout(timer);
        timer = undefined;
      }
    };
  };
};

const getSubscribe = (interval: number) => {
  const existing = subscribers.get(interval);
  if (existing) {
    return existing;
  }
  const subscribe = createSubscribe(interval);
  subscribers.set(interval, subscribe);
  return subscribe;
};

export const useNow = (interval: number) =>
  useSyncExternalStore(getSubscribe(interval), () => Math.floor(Date.now() / interval) * interval);
