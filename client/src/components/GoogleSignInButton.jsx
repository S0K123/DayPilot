import { useEffect, useRef, useState } from 'react';

const GIS_SRC = 'https://accounts.google.com/gsi/client';
let gisLoader = null;

function loadGisScript() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (gisLoader) return gisLoader;
  gisLoader = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = GIS_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gisLoader = null;
      reject(new Error('Failed to load Google Sign-In.'));
    };
    document.head.appendChild(script);
  });
  return gisLoader;
}

/**
 * Renders Google's official "Sign in with Google" button using Google Identity Services.
 * Renders nothing when VITE_GOOGLE_CLIENT_ID is not configured, so the app keeps working
 * with email/password only. On success it hands the ID token back via onCredential.
 */
export function GoogleSignInButton({ onCredential, onError }) {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  const buttonRef = useRef(null);
  const onCredentialRef = useRef(onCredential);
  const onErrorRef = useRef(onError);
  const [failed, setFailed] = useState(false);

  onCredentialRef.current = onCredential;
  onErrorRef.current = onError;

  useEffect(() => {
    if (!clientId) return undefined;
    let cancelled = false;

    loadGisScript()
      .then(() => {
        if (cancelled || !window.google?.accounts?.id || !buttonRef.current) return;
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: (response) => {
            if (response?.credential) {
              onCredentialRef.current?.(response.credential);
            } else {
              onErrorRef.current?.('Google sign-in was cancelled.');
            }
          },
        });
        buttonRef.current.innerHTML = '';
        window.google.accounts.id.renderButton(buttonRef.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'pill',
          logo_alignment: 'left',
          width: 320,
        });
      })
      .catch((err) => {
        if (!cancelled) {
          setFailed(true);
          onErrorRef.current?.(err.message);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [clientId]);

  if (!clientId || failed) return null;

  return <div ref={buttonRef} className="flex justify-center" />;
}
