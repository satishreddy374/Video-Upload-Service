import { useEffect, useState, useRef } from 'react';
import { store } from '../../store';

interface AuthImageProps {
  src: string;
  alt: string;
  className?: string;
  fallback?: React.ReactNode;
}

/**
 * Fetches an authenticated image (with Bearer token) and renders it via
 * a local Blob URL — bypasses the browser's inability to send custom
 * headers on <img src> requests.
 */
export function AuthImage({ src, alt, className, fallback }: AuthImageProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const blobRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setFailed(false);
      setBlobUrl(null);

      try {
        const token = store.getState().auth.accessToken;
        const res = await fetch(src, {
          headers: { Authorization: `Bearer ${token ?? ''}` },
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const blob = await res.blob();
        if (cancelled) return;

        const url = URL.createObjectURL(blob);
        blobRef.current = url;
        setBlobUrl(url);
      } catch {
        if (!cancelled) setFailed(true);
      }
    };

    void load();

    return () => {
      cancelled = true;
      if (blobRef.current) {
        URL.revokeObjectURL(blobRef.current);
        blobRef.current = null;
      }
    };
  }, [src]);

  if (failed || !blobUrl) {
    return <>{fallback ?? null}</>;
  }

  return <img src={blobUrl} alt={alt} className={className} loading="lazy" />;
}
