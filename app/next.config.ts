import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@anchor-lang/core", "@magicblock-labs/ephemeral-rollups-sdk"],
};

export default nextConfig;
