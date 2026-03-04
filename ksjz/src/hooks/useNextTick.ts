import { useEffect, useRef, useState } from 'react';

// claude 初始版本
export function useNextTick_() {
  const resolversRef = useRef<Array<() => void>>([]);

  useEffect(() => {
    // Flush all pending resolvers after every render
    resolversRef.current.forEach((resolve) => resolve());
    resolversRef.current = [];
  });

  const nextTick = () =>
    new Promise<void>((resolve) => {
      resolversRef.current.push(resolve);
    });

  return nextTick;
}

// 上面的无效后，用 stateTrackMark 状态改进版本，然而一样无效
export function useNextTick__() {
  const [stateTrackMark, setStateTrackMark] = useState(false);
  const resolversRef = useRef<Array<() => void>>([]);

  useEffect(() => {
    // Flush all pending resolvers after every render
    resolversRef.current.forEach((resolve) => resolve());
    resolversRef.current = [];
  }, [stateTrackMark]);

  const nextTick = () =>
    new Promise<void>((resolve) => {
      resolversRef.current.push(resolve);
      setStateTrackMark((v) => !v);
    });

  return nextTick;
}

// 另一个无效版本，把 dep 从调用方传进来监听
export function useNextTick(dep: any) {
  const resolversRef = useRef<Array<() => void>>([]);

  useEffect(() => {
    // Flush all pending resolvers after every render
    resolversRef.current.forEach((resolve) => resolve());
    resolversRef.current = [];
  }, [dep]);

  const nextTick = () =>
    new Promise<void>((resolve) => {
      resolversRef.current.push(resolve);
    });

  return nextTick;
}
