"use client";

import dynamic from "next/dynamic";
import Landing from "../src/Landing";

// Preserve existing root OAuth callbacks without putting journal UI on the landing page.
const AuthReturn = dynamic(() => import("../src/AuthReturn"), { ssr: false });

export default function Home() {
  return (
    <>
      <Landing />
      <AuthReturn />
    </>
  );
}
