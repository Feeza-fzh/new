// use-plugin-message.ts – subscribe to validated main-thread -> UI messages.
// A-01, N-20: parse incoming messages with MainToUiMessage and drop invalid ones.

import { useEffect, useRef } from 'react';
import { MainToUiMessage, type MainToUi } from '@ddl/shared';

type Handler<T extends MainToUi['type']> = (msg: Extract<MainToUi, { type: T }>) => void;

export function usePluginMessage<T extends MainToUi['type']>(type: T, handler: Handler<T>): void {
  const handlerRef = useRef<Handler<T>>(handler);
  handlerRef.current = handler;

  useEffect(() => {
    const listener = (event: MessageEvent<unknown>) => {
      if (typeof event.data !== 'object' || event.data === null) {
        return;
      }
      const raw = (event.data as { pluginMessage?: unknown }).pluginMessage;
      const result = MainToUiMessage.safeParse(raw);
      if (!result.success || result.data.type !== type) {
        return;
      }
      handlerRef.current(result.data as Extract<MainToUi, { type: T }>);
    };

    window.addEventListener('message', listener);
    return () => {
      window.removeEventListener('message', listener);
    };
  }, [type]);
}
