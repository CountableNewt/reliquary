import Link from "next/link";
import { LandingHeader } from "./LandingHeader";
import { Button } from "./components/ui/button";
import "./public.css";

export default function Landing() {
  return (
    <div className="public-page">
      <LandingHeader page="landing" />
      <main className="landing-main">
        <section className="landing-hero" aria-labelledby="landing-title">
          <h1 id="landing-title">Keep a Little of Today.</h1>
          <p>
            A private journal for the thoughts and everyday moments you want to
            remember.
          </p>
          <Button size="lg" asChild>
            <Link href="/login/">Open Your Journal</Link>
          </Button>
        </section>
        <article className="landing-sample" aria-label="Sample Journal Entry">
          <time dateTime="2026-12-28">Monday, December 28, 2026</time>
          <h2>The Long Way Home</h2>
          <p>
            I took the path along the river this afternoon. The water was low
            enough to see the old stone steps below the bridge.
          </p>
          <p>
            Someone had left a pair of red mittens on the railing, thumbs tucked
            together.
          </p>
        </article>
      </main>
      <footer className="public-footer">
        Your account provider hosts your journal. Only you and the apps you
        authorize can access it.
      </footer>
    </div>
  );
}
