import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import useAuth from "../context/useAuth";

const GoogleLogo = () => (
  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
    />
  </svg>
);

export const GoogleAuthButton = ({ onSuccess, onError, disabled = false }) => {
  const { googleLogin } = useAuth();
  const wrapperRef = useRef(null);
  const containerRef = useRef(null);
  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [gisReady, setGisReady] = useState(false);

  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();

  useEffect(() => {
    onSuccessRef.current = onSuccess;
    onErrorRef.current = onError;
  }, [onSuccess, onError]);

  useEffect(() => {
    if (!clientId) return undefined;

    let cancelled = false;
    let pollTimer = null;

    const initializeGis = () => {
      if (cancelled || !window.google?.accounts?.id || !containerRef.current) {
        return false;
      }

      try {
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: async (response) => {
            if (!response?.credential) {
              const msg = "Google Sign-In did not return a credential.";
              toast.error(msg);
              onErrorRef.current?.(msg);
              return;
            }

            setIsAuthenticating(true);
            try {
              const result = await googleLogin(response.credential);
              if (result?.success) {
                toast.success(
                  result.message || `Welcome, ${result.user?.name || "User"}!`
                );
                onSuccessRef.current?.(result);
              }
            } catch (err) {
              const msg =
                err.response?.data?.message ||
                err.message ||
                "Google authentication failed.";
              toast.error(msg);
              onErrorRef.current?.(msg);
            } finally {
              setIsAuthenticating(false);
            }
          },
        });

        containerRef.current.innerHTML = "";
        const measuredWidth = wrapperRef.current?.offsetWidth || 360;
        const buttonWidth = Math.max(240, Math.min(400, measuredWidth));

        window.google.accounts.id.renderButton(containerRef.current, {
          type: "standard",
          theme: "outline",
          size: "large",
          text: "continue_with",
          shape: "rectangular",
          logo_alignment: "center",
          width: buttonWidth,
        });

        setGisReady(true);
        return true;
      } catch (err) {
        console.error("Failed to initialize Google Identity Services:", err);
        return false;
      }
    };

    if (!initializeGis()) {
      let script = document.querySelector(
        'script[src="https://accounts.google.com/gsi/client"]'
      );
      if (!script) {
        script = document.createElement("script");
        script.src = "https://accounts.google.com/gsi/client";
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);
      }

      const handleScriptLoad = () => {
        if (initializeGis() && pollTimer) {
          window.clearInterval(pollTimer);
        }
      };

      script.addEventListener("load", handleScriptLoad);

      let attempts = 0;
      pollTimer = window.setInterval(() => {
        attempts += 1;
        if (initializeGis() || attempts >= 60) {
          window.clearInterval(pollTimer);
        }
      }, 150);

      return () => {
        cancelled = true;
        script?.removeEventListener("load", handleScriptLoad);
        if (pollTimer) window.clearInterval(pollTimer);
      };
    }

    return () => {
      cancelled = true;
      if (pollTimer) window.clearInterval(pollTimer);
    };
  }, [clientId, googleLogin]);

  const handleFallbackClick = () => {
    if (!clientId) {
      const msg =
        "Google OAuth is not configured yet. Set VITE_GOOGLE_CLIENT_ID in frontend/.env and restart Vite.";
      toast.error(msg);
      onErrorRef.current?.(msg);
      return;
    }

    if (window.google?.accounts?.id) {
      window.google.accounts.id.prompt();
    } else {
      toast.error(
        "Google Sign-In could not load (check internet connection or script blockers)."
      );
    }
  };

  return (
    <div ref={wrapperRef} className="relative w-full min-h-[42px]">
      {/* Official Google Identity Services Button Mount (kept in flow, never display:none) */}
      {clientId && (
        <div
          ref={containerRef}
          className={`w-full flex justify-center min-h-[42px] ${
            gisReady ? "opacity-100" : "opacity-0 pointer-events-none absolute inset-0"
          } ${disabled || isAuthenticating ? "pointer-events-none opacity-60" : ""}`}
        />
      )}

      {/* Fallback button shown if client ID is missing or GIS hasn't mounted */}
      {(!clientId || !gisReady) && (
        <button
          type="button"
          onClick={handleFallbackClick}
          disabled={disabled || isAuthenticating}
          className="w-full h-[42px] px-4 rounded-xl bg-white hover:bg-[#F4F7F5] border border-[#E3EAE6] hover:border-[#047857]/35 text-[#0F1F1A] text-sm font-medium inline-flex items-center justify-center gap-2.5 shadow-2xs transition-all cursor-pointer disabled:opacity-50"
        >
          {isAuthenticating ? (
            <Loader2 className="w-4 h-4 animate-spin text-[#047857]" />
          ) : (
            <GoogleLogo />
          )}
          <span>Continue with Google</span>
        </button>
      )}

      {/* Loading Overlay during backend token verification */}
      {isAuthenticating && gisReady && (
        <div className="absolute inset-0 bg-white/80 backdrop-blur-[1px] rounded-xl flex items-center justify-center gap-2 text-xs font-semibold text-[#047857]">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Signing in with Google...</span>
        </div>
      )}
    </div>
  );
};

export default GoogleAuthButton;
