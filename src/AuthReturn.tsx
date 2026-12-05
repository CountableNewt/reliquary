"use client";

import { useEffect, useState } from "react";
import { completeOAuthCallback, hasOAuthCallback } from "./auth";
import { navigate } from "./navigation";

export default function AuthReturn() {
  const [pending] = useState(
    () => typeof window !== "undefined" && hasOAuthCallback(window.location),
  );
  useEffect(() => {
    if (!pending) return;
    let active = true;
    void Promise.resolve()
      .then(() => completeOAuthCallback())
      .then(
        (result) => {
          if (active) navigate(result ? "/journal/" : "/login/?error=callback");
        },
        () => {
          if (active) navigate("/login/?error=callback");
        },
      );
    return () => {
      active = false;
    };
  }, [pending]);
  return pending ? (
    <main className="auth-gate auth-callback">
      <p role="status">Opening your private journal…</p>
    </main>
  ) : null;
}
