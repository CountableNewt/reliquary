"use client";

import dynamic from "next/dynamic";

// OAuth and journal data belong exclusively to the owner's browser session.
const Journal = dynamic(() => import("../src/App"), { ssr: false });

export default function Home() {
  return <Journal />;
}
