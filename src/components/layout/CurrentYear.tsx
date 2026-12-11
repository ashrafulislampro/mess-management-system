"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

// বর্তমান বছর ব্রাউজারে বসে। সার্ভারে (prerender-এর সময়) new Date() ডাকা হয় না,
// তাই "unstable value new Date() while prerendering" এরর আসে না।
export default function CurrentYear() {
  const year = useSyncExternalStore(
    subscribe,
    () => String(new Date().getFullYear()),
    () => ""
  );
  return <span suppressHydrationWarning>{year}</span>;
}
