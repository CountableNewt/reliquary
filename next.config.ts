import type { NextConfig } from "next";

// Next produces only static frontend assets. Journal data and OAuth stay in the browser. No backend is deployed.
const config: NextConfig = {
  output: "export",
  trailingSlash: true,
  poweredByHeader: false,
  images: { unoptimized: true },
};

export default config;
