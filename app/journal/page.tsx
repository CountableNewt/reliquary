"use client";

import dynamic from "next/dynamic";
const Journal = dynamic(() => import("../../src/App"), {
  ssr: false,
  loading: () => (
    <main className="auth-gate" role="status">
      Opening your journal…
    </main>
  ),
});
export default function JournalPage() {
  return <Journal />;
}
