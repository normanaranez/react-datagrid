'use client';
import { forwardRef, useImperativeHandle, useRef, useState } from 'react';

export interface AnnouncerHandle {
  announce: (text: string) => void;
}

/**
 * A visually hidden live region. Each message is cleared first and set on the next frame,
 * so the same message twice in a row is read again.
 */
export const Announcer = forwardRef<AnnouncerHandle>(function Announcer(_, ref) {
  const [text, setText] = useState('');
  const frame = useRef(0);
  useImperativeHandle(ref, () => ({
    announce: (next) => {
      setText('');
      cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(() => setText(next));
    },
  }));
  return (
    <div className="dg-sr" role="status" aria-live="polite" aria-atomic="true">
      {text}
    </div>
  );
});
