// window-resize-handle.tsx – manual drag-to-resize handle for plugin width (UI-1).
// Clamps width to 320..560px and forwards changes to main thread via ui:resize.

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { sendToMain } from '../plugin-bridge.js';

const MIN_WIDTH = 320;
const MAX_WIDTH = 560;
const DEFAULT_WIDTH = 400;
const KEYBOARD_STEP = 16;

function clampWidth(width: number): number {
  return Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.round(width)));
}

function readViewportWidth(): number {
  return clampWidth(window.innerWidth > 0 ? window.innerWidth : DEFAULT_WIDTH);
}

export function WindowResizeHandle() {
  const [currentWidth, setCurrentWidth] = useState<number>(readViewportWidth);
  const dragRef = useRef<{ startX: number; startWidth: number } | null>(null);
  const lastSentRef = useRef<number>(currentWidth);

  useEffect(() => {
    const onResize = () => {
      const next = readViewportWidth();
      lastSentRef.current = next;
      setCurrentWidth(next);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const emitResize = (rawWidth: number) => {
    const next = clampWidth(rawWidth);
    if (next === lastSentRef.current) {
      return;
    }
    lastSentRef.current = next;
    setCurrentWidth(next);
    sendToMain({ type: 'ui:resize', width: next });
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) {
      return;
    }
    event.preventDefault();
    const startWidth = readViewportWidth();
    dragRef.current = { startX: event.clientX, startWidth };
    lastSentRef.current = startWidth;
    if (typeof event.currentTarget.setPointerCapture === 'function') {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (dragRef.current === null) {
      return;
    }
    emitResize(dragRef.current.startWidth + (event.clientX - dragRef.current.startX));
  };

  const handlePointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    if (dragRef.current === null) {
      return;
    }
    dragRef.current = null;
    if (
      typeof event.currentTarget.releasePointerCapture === 'function' &&
      event.currentTarget.hasPointerCapture?.(event.pointerId)
    ) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      emitResize(currentWidth - KEYBOARD_STEP);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      emitResize(currentWidth + KEYBOARD_STEP);
    } else if (event.key === 'Home') {
      event.preventDefault();
      emitResize(MIN_WIDTH);
    } else if (event.key === 'End') {
      event.preventDefault();
      emitResize(MAX_WIDTH);
    }
  };

  return (
    <>
      <div
        className="plugin-resize-edge"
        aria-hidden="true"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
      />
      <div
        className="plugin-resize-corner"
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize plugin width"
        aria-valuemin={MIN_WIDTH}
        aria-valuemax={MAX_WIDTH}
        aria-valuenow={currentWidth}
        tabIndex={0}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onKeyDown={handleKeyDown}
      >
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
          <path
            d="M2 9L9 2M6 9L9 6"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      </div>
    </>
  );
}
