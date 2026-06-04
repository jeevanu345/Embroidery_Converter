import { useEffect, useRef, useState, useCallback } from 'react';

interface SSEHandlers {
  onProgress?: (data: { stage: string; progress: number; message: string }) => void;
  onComplete?: (data: unknown) => void;
  onError?: (message: string) => void;
  onHeartbeat?: () => void;
}

export function useSSE(url: string | null, handlers: SSEHandlers) {
  const [isConnected, setIsConnected] = useState(false);
  const sourceRef = useRef<EventSource | null>(null);
  const retryRef = useRef(0);
  const maxRetries = 5;
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  const connect = useCallback(() => {
    if (!url) return;

    const source = new EventSource(url, { withCredentials: true });
    sourceRef.current = source;
    setIsConnected(true);
    retryRef.current = 0;

    source.onopen = () => {
      setIsConnected(true);
    };

    source.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);

        if (data.type === 'connected') {
          return;
        }

        if (data.type === 'heartbeat') {
          handlersRef.current.onHeartbeat?.();
          return;
        }

        if (data.type === 'result' || data.event === 'complete') {
          handlersRef.current.onComplete?.(data);
          source.close();
          return;
        }

        if (data.type === 'error' || data.event === 'error') {
          handlersRef.current.onError?.(data.message || 'Processing failed');
          source.close();
          return;
        }

        // Default: treat as progress
        handlersRef.current.onProgress?.({
          stage: data.stage || '',
          progress: data.progress || 0,
          message: data.message || '',
        });
      } catch {
        // Ignore parse errors
      }
    };

    source.onerror = () => {
      source.close();
      setIsConnected(false);

      if (retryRef.current < maxRetries) {
        retryRef.current++;
        const delay = Math.min(1000 * Math.pow(2, retryRef.current), 30000);
        setTimeout(connect, delay);
      } else {
        handlersRef.current.onError?.('Connection lost after multiple retries');
      }
    };
  }, [url]);

  const close = useCallback(() => {
    sourceRef.current?.close();
    sourceRef.current = null;
    setIsConnected(false);
  }, []);

  useEffect(() => {
    if (url) {
      connect();
    } else {
      close();
    }

    return () => {
      close();
    };
  }, [url, connect, close]);

  return { isConnected, close };
}
