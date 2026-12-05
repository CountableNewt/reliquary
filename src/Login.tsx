"use client";

import Link from "next/link";
import { ThemeToggle } from "./ThemeToggle";
import { useEffect, useState } from "react";
import { authClient } from "./auth";
import { navigate } from "./navigation";
import { Button } from "./components/ui/button";
import { Input } from "./components/ui/input";
import { Field, FieldGroup, FieldLabel } from "./components/ui/field";
import { Alert, AlertDescription } from "./components/ui/alert";

export default function Login() {
  const [handle, setHandle] = useState("");
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(window.location.search);
    if (params.get("error") === "callback")
      setError("Sign-in could not be completed. Please try again.");
    if (params.get("reauth") === "1" || params.get("error") === "callback") {
      setBusy(false);
      return;
    }
    void Promise.resolve()
      .then(() => authClient().initRestore())
      .then(
        (result) => {
          if (active) {
            if (result) navigate("/journal/");
            else setBusy(false);
          }
        },
        () => {
          if (active) {
            setError(
              "Your session could not be restored. You can sign in again.",
            );
            setBusy(false);
          }
        },
      );
    return () => {
      active = false;
    };
  }, []);
  return (
    <div className="public-page login-page">
      <header className="public-header">
        <Link className="public-wordmark" href="/">
          Reliquary<span>Keep a little of today.</span>
        </Link>
        <div className="public-actions">
          <ThemeToggle />
          <Link className="quiet-link" href="/">
            Back to Home
          </Link>
        </div>
      </header>
      <main className="login-main">
        <div className="login-panel">
          <span className="flourish" aria-hidden>
            ❧
          </span>
          <h1>
            A moment,
            <br />
            just for you.
          </h1>
          <p>Open your private journal with your ATProto account.</p>
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <form
            onSubmit={async (event) => {
              event.preventDefault();
              if (busy) return;
              setBusy(true);
              setError("");
              try {
                const renewing =
                  new URLSearchParams(window.location.search).get("reauth") ===
                  "1";
                if (renewing)
                  await authClient().signInRedirect(handle.trim(), {
                    prompt: "consent",
                  });
                else await authClient().signInRedirect(handle.trim());
              } catch {
                setError(
                  "Sign-in could not start. Check your handle and try again.",
                );
                setBusy(false);
              }
            }}
          >
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="handle">Your ATProto Handle</FieldLabel>
                <Input
                  id="handle"
                  placeholder="you.bsky.social"
                  value={handle}
                  onChange={(event) => setHandle(event.target.value)}
                  required
                  disabled={busy}
                  autoCapitalize="none"
                  autoCorrect="off"
                />
              </Field>
            </FieldGroup>
            <Button type="submit" size="lg" disabled={busy}>
              {busy ? "Opening your journal…" : "Open My Journal"}
            </Button>
          </form>
          <small>
            Stored in an owner-only ATProto Space.
            <br />
            No public posts. No analytics. No remote images.
          </small>
        </div>
      </main>
      <footer className="public-footer">
        A quiet place for your everyday moments.
      </footer>
    </div>
  );
}
