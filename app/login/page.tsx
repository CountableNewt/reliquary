"use client";

import dynamic from "next/dynamic";
const Login = dynamic(() => import("../../src/Login"), {
  ssr: false,
  loading: () => (
    <main className="auth-gate" role="status">
      Preparing your sign-in…
    </main>
  ),
});
export default function LoginPage() {
  return <Login />;
}
