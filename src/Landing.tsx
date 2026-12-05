import Link from "next/link";
import { Button } from "./components/ui/button";

export default function Landing() {
  return (
    <div className="public-page landing-page">
      <header className="public-header">
        <Link className="public-wordmark" href="/">
          Reliquary
        </Link>
        <Button variant="ghost" asChild>
          <Link href="/login/">Sign in</Link>
        </Button>
      </header>
      <main className="landing-main">
        <section className="landing-hero" aria-labelledby="landing-title">
          <span className="landing-flourish" aria-hidden="true">
            ❧
          </span>
          <h1 id="landing-title">Keep a little of today.</h1>
          <p>
            A quiet place for your thoughts, reflections, and everyday moments.
          </p>
          <Button size="lg" asChild>
            <Link href="/login/">Open your journal</Link>
          </Button>
          <p className="landing-whisper">Your words. Your space. Your pace.</p>
        </section>
        <section
          className="landing-features"
          aria-label="A place for your everyday moments"
        >
          <div>
            <h2>Write freely</h2>
            <p>Title, Markdown, and a little room to think.</p>
          </div>
          <div>
            <h2>Return to the small things</h2>
            <p>Every entry keeps its place in time.</p>
          </div>
          <div>
            <h2>Keep it personal</h2>
            <p>Stored in your own private ATProto Space.</p>
          </div>
        </section>
      </main>
      <footer className="public-footer">
        <span className="public-wordmark">Reliquary</span>
        <p>Private to you and your authorized apps. Your PDS hosts the data.</p>
      </footer>
    </div>
  );
}
