"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Menu, Trash2, X } from "lucide-react";
import { MarkdownBlockEditor } from "@stygian/markdown-editor";
import { Button } from "./components/ui/button";
import { EntryTitle } from "./EntryTitle";
import { Alert, AlertDescription } from "./components/ui/alert";
import {
  Empty,
  EmptyHeader,
  EmptyTitle,
  EmptyDescription,
} from "./components/ui/empty";
import { authClient, restoreOAuthSession } from "./auth";
import { navigate } from "./navigation";
import { openJournal, type Entry } from "./storage";
import { useTheme } from "./theme";
import { useAutosave } from "./useAutosave";
import JournalSettings from "./JournalSettings";
import { ProfileCard } from "./ProfileCard";
import { useAccountProfile } from "./useAccountProfile";
import { SidebarResize } from "./SidebarResize";
import { EntryDateField } from "./EntryDateField";

type Journal = Awaited<ReturnType<typeof openJournal>>;
const date = (value: string) =>
  new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
const entryMonth = (entry: Entry) => {
  const value = new Date(entry.entryDate ?? entry.createdAt);
  return `${value.getFullYear()}-${value.getMonth()}`;
};
const NARROW_QUERY = "(max-width: 900px)";
function useNarrowViewport() {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const query = window.matchMedia(NARROW_QUERY);
    const update = () => setNarrow(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return narrow;
}
const monthLabel = (entry: Entry) =>
  new Date(entry.entryDate ?? entry.createdAt).toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });

export default function App() {
  const [journal, setJournal] = useState<Journal>();
  const [accountDid, setAccountDid] = useState<string>();
  const account = useAccountProfile(accountDid);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [deleteConsentNeeded, setDeleteConsentNeeded] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState<number>();
  const [savingWidth, setSavingWidth] = useState(false);
  const savedSidebarWidth = useRef<number | undefined>(undefined);
  const autosave = useAutosave(journal?.saveEntry, (saved) => {
    setEntries((rows) =>
      [saved, ...rows.filter((entry) => entry.id !== saved.id)].sort(
        (a, b) =>
          Date.parse(b.entryDate ?? b.createdAt) -
            Date.parse(a.entryDate ?? a.createdAt) ||
          Date.parse(b.createdAt) - Date.parse(a.createdAt),
      ),
    );
  });
  const { title, body, createdAt, entryDate } = autosave.draft;
  const [settings, setSettings] = useState(false);
  const { theme, setTheme } = useTheme();
  const narrow = useNarrowViewport();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const sidebar = useRef<HTMLElement>(null);
  const drawerOpen = narrow && menuOpen;
  function closeMenu() {
    setMenuOpen(false);
  }
  useEffect(() => {
    if (!narrow) setMenuOpen(false);
  }, [narrow]);
  useEffect(() => {
    if (!drawerOpen) return;
    const panel = sidebar.current;
    panel
      ?.querySelector<HTMLElement>(".drawer-close, button:not(:disabled), a")
      ?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMenuOpen(false);
      menuButton.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [drawerOpen]);
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const result = await restoreOAuthSession();
        if (!result) {
          if (active) navigate("/login/?reauth=1");
          return;
        }
        // The PDS authorizes each private operation. A provider may normalize
        // returned OAuth scope strings; they are not a reliable client-side gate.
        const store = await openJournal(result.session);
        const [rows, prefs] = await Promise.all([
          store.listEntries(),
          store.getPreferences(),
        ]);
        if (active) {
          setAccountDid(result.session.did);
          setJournal(store);
          setEntries(rows);
          if (prefs) {
            setTheme(prefs.theme);
            setSidebarWidth(prefs.sidebarWidth);
            savedSidebarWidth.current = prefs.sidebarWidth;
          }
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
  async function switchEntry(entry?: Entry) {
    if (busy) return;
    if (
      entry &&
      (entry.id === autosave.draft.id ||
        entry.id.endsWith(`/${autosave.draft.id}`))
    ) {
      setSettings(false);
      closeMenu();
      return;
    }
    setBusy(true);
    try {
      if (!(await autosave.flush())) return;
      autosave.open(entry);
      setSettings(false);
      closeMenu();
    } finally {
      setBusy(false);
    }
  }
  async function signOut() {
    setBusy(true);
    try {
      if (!(await autosave.flush())) return;
      const current = await restoreOAuthSession();
      if (current) await authClient().revoke(current.session.did);
      navigate("/login/");
    } catch {
      setError("Sign-out could not be completed. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  async function deleteEntry(entry: Entry) {
    if (
      busy ||
      !window.confirm(
        `Delete “${entry.title}”? This permanently removes the entry from your private journal.`,
      )
    )
      return;
    setBusy(true);
    setError("");
    setDeleteConsentNeeded(false);
    try {
      if (!(await autosave.flush())) return;
      await journal!.deleteEntry(entry.id);
      setEntries((rows) => rows.filter((row) => row.id !== entry.id));
      if (
        autosave.draft.id === entry.id ||
        entry.id.endsWith(`/${autosave.draft.id}`)
      ) {
        autosave.open();
        setSettings(false);
      }
    } catch (failure) {
      setError("Your entry couldn’t be deleted. It is still in your journal.");
      if (
        failure &&
        typeof failure === "object" &&
        "code" in failure &&
        [
          "InsufficientScope",
          "Forbidden",
          "AuthRequired",
          "AuthenticationRequired",
          "AuthMissing",
          "InvalidToken",
          "ScopeRequired",
        ].includes(String(failure.code))
      )
        setDeleteConsentNeeded(true);
    } finally {
      setBusy(false);
    }
  }
  async function commitSidebarWidth(width: number) {
    if (!journal || busy || savingWidth) return;
    setSavingWidth(true);
    setError("");
    try {
      await journal.savePreferences({ theme, sidebarWidth: width });
      savedSidebarWidth.current = width;
    } catch {
      setSidebarWidth(savedSidebarWidth.current);
      setError("Your sidebar width could not be saved.");
    } finally {
      setSavingWidth(false);
    }
  }
  if (!journal)
    return (
      <main className="auth-gate">
        {error ? (
          <>
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
            <a href="/login/?reauth=1">Return to Sign In</a>
          </>
        ) : (
          <p role="status">Opening your private journal…</p>
        )}
      </main>
    );
  return (
    <div
      className="app"
      data-menu-open={drawerOpen || undefined}
      style={
        sidebarWidth
          ? ({ "--sidebar-width": `${sidebarWidth}px` } as CSSProperties)
          : undefined
      }
    >
      <header className="mobile-bar">
        <Button
          ref={menuButton}
          type="button"
          variant="ghost"
          size="icon"
          className="menu-toggle"
          aria-label="Open Menu"
          aria-expanded={drawerOpen}
          aria-controls="journal-sidebar"
          onClick={() => setMenuOpen(true)}
        >
          <Menu aria-hidden="true" size={22} />
        </Button>
        <span className="mobile-wordmark">Reliquary</span>
      </header>
      <div
        className="sidebar-backdrop"
        aria-hidden="true"
        hidden={!drawerOpen}
        onClick={closeMenu}
      />
      <aside
        ref={sidebar}
        id="journal-sidebar"
        className="journal-sidebar"
        aria-label="Journal Menu"
        role={drawerOpen ? "dialog" : undefined}
        aria-modal={drawerOpen || undefined}
        inert={narrow && !menuOpen}
      >
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="drawer-close"
          aria-label="Close Menu"
          onClick={() => {
            closeMenu();
            menuButton.current?.focus();
          }}
        >
          <X aria-hidden="true" size={22} />
        </Button>
        <div className="rail">
          <a
            className="wordmark"
            href="/"
            onClick={async (event) => {
              event.preventDefault();
              if (await autosave.flush()) navigate("/");
            }}
          >
            Reliquary<span>Keep a little of today.</span>
          </a>
          <nav className="journal-nav" aria-label="Journal">
            <Button
              className="new-entry"
              onClick={() => switchEntry()}
              disabled={busy}
            >
              + New Entry
            </Button>
            <Button
              variant="ghost"
              className={settings ? "nav" : "nav active"}
              onClick={() => {
                setSettings(false);
                closeMenu();
              }}
            >
              <span>All Entries</span>
            </Button>
            <Button
              variant="ghost"
              className={settings ? "nav settings active" : "nav settings"}
              disabled={!journal || busy}
              onClick={() => {
                setSettings(!settings);
                closeMenu();
              }}
            >
              Settings
            </Button>
          </nav>
        </div>
        <section className="entry-list">
          <p className="list-caption">
            {entries.length} {entries.length === 1 ? "Entry" : "Entries"}
          </p>
          {entries.length ? (
            <ol>
              {entries.map((entry, index) => (
                <li key={entry.id}>
                  {(index === 0 ||
                    entryMonth(entry) !== entryMonth(entries[index - 1])) && (
                    <h2 className="entry-month">{monthLabel(entry)}</h2>
                  )}
                  <div
                    className={
                      autosave.draft.id === entry.id ||
                      entry.id.endsWith(`/${autosave.draft.id}`)
                        ? "entry-row chosen"
                        : "entry-row"
                    }
                  >
                    <Button
                      variant="ghost"
                      className="entry"
                      onClick={() => switchEntry(entry)}
                    >
                      <strong>{entry.title}</strong>
                      <time
                        dateTime={entry.entryDate ?? entry.createdAt}
                        title={`Created ${date(entry.createdAt)}`}
                      >
                        {date(entry.entryDate ?? entry.createdAt)}
                      </time>
                      <p>
                        {entry.body.replace(/[#*_>`\[\]]/g, "").slice(0, 95)}
                      </p>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="entry-delete"
                      aria-label={`Delete Entry: ${entry.title}`}
                      title={`Delete Entry: ${entry.title}`}
                      disabled={busy}
                      onClick={() => deleteEntry(entry)}
                    >
                      <Trash2 aria-hidden="true" size={16} />
                    </Button>
                  </div>
                  {index < entries.length - 1 &&
                    entryMonth(entry) === entryMonth(entries[index + 1]) && (
                      <div className="entry-separator" aria-hidden="true" />
                    )}
                </li>
              ))}
            </ol>
          ) : (
            <Empty className="empty">
              <EmptyHeader>
                <span>❧</span>
                <EmptyTitle>Your story belongs here.</EmptyTitle>
                <EmptyDescription>
                  Begin with a thought, a small joy, or simply how today felt.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
        </section>
        <SidebarResize
          width={sidebarWidth ?? 336}
          onChange={setSidebarWidth}
          onCommit={commitSidebarWidth}
          disabled={busy || savingWidth}
        />
        <div className="sidebar-footer">
          <div className="privacy">
            <small>
              Only you and your authorized apps can access your personal space.
              Your Account Provider hosts the data.
            </small>
          </div>
          <ProfileCard
            profile={account.profile}
            avatar={account.avatar}
            loading={account.loading}
          />
        </div>
      </aside>
      <main className="paper">
        {(error || autosave.error) && (
          <Alert variant="destructive" className="error">
            <AlertDescription>{error || autosave.error}</AlertDescription>
            {deleteConsentNeeded &&
              error.startsWith("Your entry couldn’t be deleted") && (
                <a href="/login/?reauth=1">Approve Private Delete Access</a>
              )}
            {autosave.error && (
              <Button
                variant="outline"
                disabled={busy || autosave.status === "saving"}
                onClick={() => autosave.flush()}
              >
                Retry Save
              </Button>
            )}
          </Alert>
        )}
        {settings ? (
          <JournalSettings
            theme={theme}
            busy={busy || savingWidth}
            onSignOut={signOut}
            onThemeChange={async (next) => {
              setBusy(true);
              setError("");
              try {
                await journal.savePreferences({
                  theme: next,
                  ...(savedSidebarWidth.current
                    ? { sidebarWidth: savedSidebarWidth.current }
                    : {}),
                });
                setTheme(next);
              } catch {
                setError("Your preference could not be saved.");
              } finally {
                setBusy(false);
              }
            }}
          />
        ) : (
          <>
            <div className="paper-top">
              <EntryDateField
                value={entryDate ?? createdAt}
                onChange={(entryDate) => autosave.change({ entryDate })}
                disabled={busy}
              />
              <time className="created-time" dateTime={createdAt}>
                Created {date(createdAt)}
              </time>
            </div>
            <fieldset className="composer-fields" disabled={busy} inert={busy}>
              <EntryTitle
                value={title}
                onChange={(title) => autosave.change({ title })}
              />
              <div className="editor">
                <MarkdownBlockEditor
                  value={body}
                  onChange={(body) => autosave.change({ body })}
                  resolveImageURL={() => ""}
                />
              </div>
              <footer>
                <small role="status" aria-live="polite">
                  {
                    {
                      idle: "Your writing saves automatically to your private Space.",
                      pending: "Changes waiting to save…",
                      saving: "Saving…",
                      saved: "Saved to your private Space.",
                      error: "Changes haven’t been saved.",
                    }[autosave.status]
                  }
                </small>
              </footer>
            </fieldset>
          </>
        )}
      </main>
    </div>
  );
}
