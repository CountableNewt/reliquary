import { BookOpen } from "lucide-react";
import Link from "next/link";
import { ThemeToggle } from "./ThemeToggle";

export function LandingHeader({ page }: { page: "landing" | "login" }) {
  return (
    <header className="public-header">
      <Link className="public-wordmark" href="/">
        <BookOpen aria-hidden="true" size={22} />
        Reliquary
      </Link>
      <ThemeToggle />
      {page === "landing" ? (
        <Link href="/login/">Sign In</Link>
      ) : (
        <Link href="/">Back to Home</Link>
      )}
    </header>
  );
}
