'use client';

const showThisYear = (el) => {
  if (el) el.textContent = new Date().getFullYear();
};

/**
 * This year, for copyright lines. Pages are built once and opened for weeks, so
 * after New Year their HTML holds last year: React is told to accept that, or it
 * would throw the whole page away and draw it again, and the ref puts it right.
 */
export default function Year() {
  return (
    <time ref={showThisYear} suppressHydrationWarning>
      {new Date().getFullYear()}
    </time>
  );
}
