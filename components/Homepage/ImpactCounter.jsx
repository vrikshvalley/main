'use client';

import { useEffect, useRef, useState } from 'react';
import { useInView, useMotionValue, useSpring } from 'framer-motion';

export function Counter({ value }) {
  const ref = useRef(null);
  const motionValue = useMotionValue(0);
  const springValue = useSpring(motionValue, {
    damping: 80,
    stiffness: 60,
    restDelta: 0.5 // stop once the last digit is right; the rest of the way cannot be seen
  });
  const isInView = useInView(ref, { once: true, margin: "-50px" });
  const [randomOffset] = useState(() => Math.floor(Math.random() * 9) + 1);
  const targetValue = value + randomOffset;

  useEffect(() => {
    if (isInView) motionValue.set(targetValue);
  }, [motionValue, isInView, targetValue]);

  // Write the number straight into the DOM: no React re-render per frame. Only when it
  // changes, and into the same text node: the spring takes 18 s to settle, and a new
  // node makes the browser redo the page's :has() rules.
  useEffect(() => {
    const unsubscribe = springValue.on("change", (latest) => {
      const text = ref.current?.firstChild;
      const shown = Math.floor(latest).toLocaleString();
      if (text && text.data !== shown) text.data = shown;
    });
    return () => unsubscribe();
  }, [springValue]);

  return <span ref={ref}>0</span>;
}
