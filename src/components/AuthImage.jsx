import React, { useState, useEffect, useRef } from 'react';
import * as api from '../api';

export function AuthImage({ relativePath, alt = '', className }) {
  const [src, setSrc] = useState(null);
  const [err, setErr] = useState(false);
  const blobUrlRef = useRef(null);

  useEffect(() => {
    if (!relativePath) return;
    const auth = api.getAuth();
    if (auth) {
      let cancelled = false;
      api.fetchFileBlob(relativePath)
        .then((blob) => {
          if (cancelled) return;
          if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
          blobUrlRef.current = URL.createObjectURL(blob);
          setSrc(blobUrlRef.current);
        })
        .catch(() => { if (!cancelled) setErr(true); });
      return () => {
        cancelled = true;
        if (blobUrlRef.current) { URL.revokeObjectURL(blobUrlRef.current); blobUrlRef.current = null; }
      };
    }
    setSrc(api.fileUrl(relativePath));
    setErr(false);
    return undefined;
  }, [relativePath]);

  if (err) return <span className={className} style={{ width: 56, height: 56, background: 'var(--surface)', display: 'inline-block' }} />;
  if (!src) return <span className={className} style={{ width: 56, height: 56, background: 'var(--surface)', display: 'inline-block' }} />;
  return <img src={src} alt={alt} className={className} />;
}
