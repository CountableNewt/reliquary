"use client";

import { Button } from "./components/ui/button";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from "./components/ui/field";
import {
  NativeSelect,
  NativeSelectOption,
} from "./components/ui/native-select";
import { Separator } from "./components/ui/separator";
import "./settings.css";

type JournalSettingsProps = {
  theme: "light" | "dark";
  busy: boolean;
  onThemeChange: (theme: "light" | "dark") => void;
  onSignOut: () => void;
};

export default function JournalSettings({
  theme,
  busy,
  onThemeChange,
  onSignOut,
}: JournalSettingsProps) {
  return (
    <section
      className="journal-settings"
      aria-labelledby="settings-heading"
      aria-busy={busy}
    >
      <header className="settings-intro">
        <h2 id="settings-heading">Make Yourself at Home</h2>
        <p>Your preferences stay in your private space, too.</p>
      </header>

      <section
        className="settings-section"
        aria-labelledby="appearance-heading"
      >
        <h3 id="appearance-heading">Appearance</h3>
        <Field
          orientation="horizontal"
          className="settings-appearance"
          data-disabled={busy || undefined}
        >
          <FieldContent>
            <FieldLabel htmlFor="appearance">Color Theme</FieldLabel>
            <FieldDescription id="appearance-description">
              Choose the light that feels right for your journal.
            </FieldDescription>
          </FieldContent>
          <NativeSelect
            id="appearance"
            value={theme}
            disabled={busy}
            aria-describedby="appearance-description"
            onChange={(event) => {
              const next = event.target.value;
              if (next === "light" || next === "dark") onThemeChange(next);
            }}
          >
            <NativeSelectOption value="light">Warm Paper</NativeSelectOption>
            <NativeSelectOption value="dark">Evening</NativeSelectOption>
          </NativeSelect>
        </Field>
      </section>

      <Separator className="settings-divider" />

      <section className="settings-section" aria-labelledby="account-heading">
        <h3 id="account-heading">Account</h3>
        <div className="settings-account">
          <p>
            Only you and your authorized apps can access your personal space.
            Your Account Provider hosts the data.
          </p>
          <Button
            type="button"
            variant="outline"
            className="settings-signout"
            disabled={busy}
            onClick={onSignOut}
          >
            Sign Out
          </Button>
        </div>
      </section>
    </section>
  );
}
