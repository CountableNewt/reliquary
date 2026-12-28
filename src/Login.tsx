"use client";

import { LandingHeader } from "./LandingHeader";
import { useEffect, useState } from "react";
import { restoreOAuthSession, startOAuthSignIn } from "./auth";
import { navigate } from "./navigation";
import { Button } from "./components/ui/button";
import { AccountInput } from "./AccountInput";
import { Field, FieldGroup, FieldLabel } from "./components/ui/field";
import { Alert, AlertDescription } from "./components/ui/alert";

import "./public.css";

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
      .then(() => restoreOAuthSession())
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
    <div className="public-page">
      <LandingHeader page="login" />
      <main className="login-main">
        <div className="login-panel">
          <h1>Open Your Journal</h1>
          <p>Enter your handle to continue to your account provider.</p>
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
                await startOAuthSignIn(handle.trim());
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
                <FieldLabel htmlFor="handle">ATProto Handle</FieldLabel>
                <AccountInput
                  id="handle"
                  placeholder="you.bsky.social"
                  value={handle}
                  onValueChange={setHandle}
                  required
                  disabled={busy}
                  autoCapitalize="none"
                  autoCorrect="off"
                />
              </Field>
            </FieldGroup>
            <Button type="submit" size="lg" disabled={busy}>
              {busy ? "Opening your journal…" : "Continue"}
            </Button>
          </form>
          <small>
            Your entries are stored in a private ATProto Space.
            <br />
            No public posts. No analytics.
          </small>
        </div>
      </main>
    </div>
  );
}
