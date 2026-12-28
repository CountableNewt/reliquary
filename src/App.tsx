"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  BookOpen,
  Check,
  ChevronLeft,
  Ellipsis,
  PanelLeft,
  Trash2,
} from "lucide-react";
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
import { ThemeButton } from "./ThemeToggle";
import "./journal-sidebar.css";
import { useTheme } from "./theme";
import { useAutosave } from "./useAutosave";
import JournalSettings from "./JournalSettings";
import { ProfileCard } from "./ProfileCard";
import { useAccountProfile } from "./useAccountProfile";
import {
  SidebarResize,
  SIDEBAR_MIN_WIDTH,
  SIDEBAR_MAX_WIDTH,
} from "./SidebarResize";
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
const NARROW_QUERY = "(max-width: 767px)";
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
  const [maxWidth, setMaxWidth] = useState(SIDEBAR_MAX_WIDTH);
  useEffect(() => {
    const update = () =>
      setMaxWidth(
        Math.max(
          SIDEBAR_MIN_WIDTH,
          Math.min(SIDEBAR_MAX_WIDTH, Math.floor(window.innerWidth * 0.42)),
        ),
      );
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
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
  const [collapsed, setCollapsed] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const returnButton = useRef<HTMLButtonElement>(null);
  const sidebarVisible = narrow ? listOpen : !collapsed;
  function closeMenu() {
    setListOpen(false);
  }
  useEffect(() => {
    if (!listOpen) return;
    if (!narrow) {
      setListOpen(false);
      return;
    }
    returnButton.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setListOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      menuButton.current?.focus();
    };
  }, [listOpen, narrow]);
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
  useEffect(() => {
    if (error || autosave.error) closeMenu();
  }, [error, autosave.error]);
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
  async function changeTheme(next: typeof theme) {
    if (!journal || busy || savingWidth) return;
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
      data-split={(!narrow && sidebarVisible) || undefined}
      style={
        sidebarWidth
          ? ({ "--sidebar-width": `${sidebarWidth}px` } as CSSProperties)
          : undefined
      }
    >
      <aside
        id="journal-sidebar"
        className="journal-sidebar"
        aria-label="Journal Menu"
        hidden={!sidebarVisible}
      >
        {narrow && (
          <Button
            ref={returnButton}
            variant="ghost"
            className="return-entry"
            onClick={closeMenu}
          >
            <ChevronLeft aria-hidden="true" />
            Return to Entry
          </Button>
        )}
        <div className="rail">
          <a
            className="wordmark"
            href="/"
            onClick={async (event) => {
              event.preventDefault();
              if (await autosave.flush()) navigate("/");
            }}
          >
            <BookOpen aria-hidden="true" />
            Reliquary
          </a>

          <Button
            className="new-entry"
            onClick={() => switchEntry()}
            disabled={busy}
          >
            + New Entry
          </Button>
        </div>
        <section className="entry-list">
          <h2 className="list-caption">
            All Entries <span>{entries.length}</span>
          </h2>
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
                      <time
                        aria-hidden="true"
                        dateTime={entry.entryDate ?? entry.createdAt}
                        title={`Created ${date(entry.createdAt)}`}
                      >
                        {new Date(entry.entryDate ?? entry.createdAt).getDate()}
                      </time>
                      <strong>{entry.title}</strong>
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
                </li>
              ))}
            </ol>
          ) : (
            <Empty className="empty">
              <EmptyHeader>
                <span>❧</span>
                <EmptyTitle>Your Story Belongs Here</EmptyTitle>
                <EmptyDescription>
                  Begin with a thought, a small joy, or simply how today felt.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
        </section>
        {!narrow && (
          <SidebarResize
            width={sidebarWidth ?? 336}
            maxWidth={maxWidth}
            onChange={setSidebarWidth}
            onCommit={commitSidebarWidth}
            disabled={busy || savingWidth}
          />
        )}
        <div className="sidebar-footer">
          <ProfileCard
            profile={account.profile}
            avatar={account.avatar}
            loading={account.loading}
          />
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
        </div>
      </aside>
      <main className="paper" hidden={narrow && listOpen}>
        <div className="journal-tools">
          <Button
            ref={menuButton}
            variant="ghost"
            aria-expanded={sidebarVisible}
            aria-controls="journal-sidebar"
            aria-label={
              narrow
                ? "All Entries"
                : collapsed
                  ? "Show Sidebar"
                  : "Hide Sidebar"
            }
            onClick={() =>
              narrow ? setListOpen(true) : setCollapsed(!collapsed)
            }
          >
            {narrow ? (
              <>
                <ChevronLeft />
                All Entries
              </>
            ) : (
              <PanelLeft />
            )}
          </Button>
          {!sidebarVisible && (
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() => switchEntry()}
            >
              + New Entry
            </Button>
          )}
          <small role="status" aria-live="polite">
            {autosave.status === "saved" && (
              <Check aria-hidden="true" size={16} />
            )}
            {
              {
                idle: "",
                pending: "Pending…",
                saving: "Saving…",
                saved: "Saved",
                error: "Not Saved",
              }[autosave.status]
            }
          </small>
          <ThemeButton
            theme={theme}
            disabled={busy || savingWidth}
            onChange={changeTheme}
          />
          <details className="journal-details">
            <summary aria-label="Journal Options">
              <Ellipsis aria-hidden="true" />
            </summary>
            <div>
              {!settings && (
                <time className="created-time" dateTime={createdAt}>
                  Created {date(createdAt)}
                </time>
              )}
              <Button
                variant="ghost"
                onClick={(event) => {
                  event.currentTarget
                    .closest("details")
                    ?.removeAttribute("open");
                  setSettings(!settings);
                }}
              >
                {settings ? "Return to Entry" : "Journal Settings"}
              </Button>
            </div>
          </details>
        </div>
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
            onThemeChange={changeTheme}
          />
        ) : (
          <>
            <div className="paper-top">
              <EntryDateField
                value={entryDate ?? createdAt}
                onChange={(entryDate) => autosave.change({ entryDate })}
                disabled={busy}
              />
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
            </fieldset>
          </>
        )}
      </main>
    </div>
  );
}
