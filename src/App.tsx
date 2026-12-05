"use client";

import { useEffect, useState } from "react";
import {
  MarkdownBlockEditor,
  BlockDocumentRenderer,
  importMarkdownDocument,
} from "@stygian/markdown-editor";
import { Button } from "./components/ui/button";
import { Input } from "./components/ui/input";
import { Field, FieldGroup, FieldLabel } from "./components/ui/field";
import { Alert, AlertDescription } from "./components/ui/alert";
import {
  NativeSelect,
  NativeSelectOption,
} from "./components/ui/native-select";
import {
  Empty,
  EmptyHeader,
  EmptyTitle,
  EmptyDescription,
} from "./components/ui/empty";
import { authClient } from "./auth";
import { openJournal, type Entry } from "./storage";

type Journal = Awaited<ReturnType<typeof openJournal>>;
const date = (value: string) =>
  new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
export default function App() {
  const [journal, setJournal] = useState<Journal>();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [handle, setHandle] = useState("");
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<Entry>();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [createdAt, setCreatedAt] = useState(new Date().toISOString());
  const [preview, setPreview] = useState(false);
  const [settings, setSettings] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const result = await authClient().init();
        if (!result) return;
        const store = await openJournal(result.session);
        const [rows, prefs] = await Promise.all([
          store.listEntries(),
          store.getPreferences(),
        ]);
        if (active) {
          setJournal(store);
          setEntries(rows);
          if (prefs) setTheme(prefs.theme);
        }
      } catch {
        if (active)
          setError(
            "Your private space could not be opened. Nothing has been stored publicly. Try signing in again.",
          );
      } finally {
        if (active) setBusy(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  useEffect(() => {
    const listener = (event: BeforeUnloadEvent) => {
      if (title || body) {
        event.preventDefault();
      }
    };
    window.addEventListener("beforeunload", listener);
    return () => window.removeEventListener("beforeunload", listener);
  }, [title, body]);
  function newEntry() {
    if ((title || body) && !window.confirm("Discard this unsaved entry?"))
      return;
    setSelected(undefined);
    setTitle("");
    setBody("");
    setPreview(false);
    setCreatedAt(new Date().toISOString());
    setSettings(false);
  }
  function select(entry: Entry) {
    if (busy) return;
    if ((title || body) && !window.confirm("Discard this unsaved entry?"))
      return;
    setTitle("");
    setBody("");
    setSelected(entry);
    setSettings(false);
  }
  async function save() {
    if (!journal || !title.trim() || !body.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      const saved = await journal.createEntry({
        title: title.trim(),
        body,
        createdAt,
      });
      setEntries((rows) =>
        [saved, ...rows].sort(
          (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
        ),
      );
      setSelected(saved);
      setTitle("");
      setBody("");
    } catch {
      setError(
        "We couldn’t save your entry. Your writing is still here. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="app">
      <aside className="rail">
        <a className="wordmark" href="/">
          Reliquary<span>keep a little of today.</span>
        </a>
        <Button
          variant="ghost"
          className="nav active"
          onClick={() => setSettings(false)}
        >
          ▤ <span>All entries</span>
          <small>{entries.length}</small>
        </Button>
        <div className="privacy">
          <span aria-hidden>♧</span>
          <p>
            A quiet place for your thoughts, reflections, and everyday moments.
          </p>
          <small>
            Only you and your authorized apps can access your personal space.
            Your PDS hosts the data.
          </small>
        </div>
        <Button
          variant="ghost"
          className="nav settings"
          disabled={!journal || busy}
          onClick={() => setSettings(!settings)}
        >
          Settings
        </Button>
      </aside>
      <section className="entry-list">
        <header>
          <h1>Your journal</h1>
          <Button size="lg" onClick={newEntry} disabled={busy}>
            + New entry
          </Button>
        </header>
        <p className="list-caption">A little room to remember.</p>
        {entries.length ? (
          <ol>
            {entries.map((entry) => (
              <li key={entry.id}>
                <Button
                  variant="ghost"
                  className={
                    selected?.id === entry.id ? "entry chosen" : "entry"
                  }
                  onClick={() => select(entry)}
                >
                  <strong>{entry.title}</strong>
                  <time dateTime={entry.createdAt}>
                    {date(entry.createdAt)}
                  </time>
                  <p>{entry.body.replace(/[#*_>`\[\]]/g, "").slice(0, 95)}</p>
                </Button>
              </li>
            ))}
          </ol>
        ) : (
          <Empty className="empty">
            <EmptyHeader>
              <span>❧</span>
              <EmptyTitle>Your story belongs here.</EmptyTitle>
              <EmptyDescription>
                {journal
                  ? "Begin with a thought, a small joy, or simply how today felt."
                  : "Sign in to open your private journal. Your entries will appear here."}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
      </section>
      <main className="paper">
        {error && (
          <Alert variant="destructive" className="error">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        {settings ? (
          <>
            <h2>Make yourself at home</h2>
            <p>Your preferences stay in your private space, too.</p>
            <Field className="theme">
              <FieldLabel htmlFor="appearance">Appearance</FieldLabel>
              <NativeSelect
                id="appearance"
                value={theme}
                disabled={!journal || busy}
                onChange={async (e) => {
                  const next = e.target.value as "light" | "dark";
                  setBusy(true);
                  try {
                    await journal!.savePreferences({ theme: next });
                    setTheme(next);
                  } catch {
                    setError("Your preference could not be saved.");
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <NativeSelectOption value="light">
                  Warm paper
                </NativeSelectOption>
                <NativeSelectOption value="dark">Evening</NativeSelectOption>
              </NativeSelect>
            </Field>
            <Button
              variant="outline"
              onClick={async () => {
                if (
                  (title || body) &&
                  !window.confirm("Sign out and discard unsaved writing?")
                )
                  return;
                await authClient().revoke(
                  (await authClient().initRestore())!.session.did,
                );
                window.location.reload();
              }}
            >
              Sign out
            </Button>
          </>
        ) : !journal ? (
          <div className="welcome">
            <span className="flourish">❧</span>
            <h2>
              A moment,
              <br />
              just for you.
            </h2>
            <p>
              Gather your thoughts. Keep the small things.
              <br />
              Let the day settle onto the page.
            </p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                setError("");
                try {
                  await authClient().signInRedirect(handle.trim());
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
                  <FieldLabel htmlFor="handle">Your ATProto handle</FieldLabel>
                  <Input
                    id="handle"
                    placeholder="you.bsky.social"
                    value={handle}
                    onChange={(e) => setHandle(e.target.value)}
                    required
                    autoCapitalize="none"
                    autoCorrect="off"
                  />
                </Field>
              </FieldGroup>
              <Button type="submit" size="lg" disabled={busy}>
                {busy ? "Opening your journal…" : "Open my journal"}
              </Button>
            </form>
            <small>
              Stored in an owner-only ATProto Space.
              <br />
              No public posts. No analytics. No remote images.
            </small>
          </div>
        ) : (
          <>
            <div className="paper-top">
              <time dateTime={selected?.createdAt ?? createdAt}>
                {date(selected?.createdAt ?? createdAt)}
              </time>
              <span>{selected ? "Saved entry" : "A fresh page"}</span>
            </div>
            {selected ? (
              <>
                <h2 className="entry-title">{selected.title}</h2>
                <BlockDocumentRenderer
                  resolveImageURL={() => ""}
                  document={importMarkdownDocument(selected.body)}
                />
              </>
            ) : (
              <fieldset
                className="composer-fields"
                disabled={busy}
                inert={busy}
              >
                <Input
                  className="title"
                  aria-label="Entry title"
                  placeholder="Give today a title…"
                  value={title}
                  maxLength={300}
                  onChange={(e) => setTitle(e.target.value)}
                />
                <div className="toolbar">
                  <span>Markdown</span>
                  <Button variant="ghost" onClick={() => setPreview(!preview)}>
                    {preview ? "Keep writing" : "Preview"}
                  </Button>
                </div>
                <div className="editor">
                  {preview ? (
                    <BlockDocumentRenderer
                      resolveImageURL={() => ""}
                      document={importMarkdownDocument(body)}
                    />
                  ) : (
                    <MarkdownBlockEditor
                      value={body}
                      onChange={setBody}
                      resolveImageURL={() => ""}
                    />
                  )}
                </div>
                <footer>
                  <small>Your words stay in this tab until saved.</small>
                  <Button
                    size="lg"
                    disabled={busy || !title.trim() || !body.trim()}
                    onClick={save}
                  >
                    {busy ? "Saving…" : "Save entry"}
                  </Button>
                </footer>
              </fieldset>
            )}
          </>
        )}
      </main>
    </div>
  );
}
