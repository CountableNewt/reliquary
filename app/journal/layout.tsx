import type { Metadata } from "next";
export const metadata: Metadata = { title: "Your journal — Reliquary" };
export default function JournalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
