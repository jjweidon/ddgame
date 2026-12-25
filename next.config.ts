import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 공유 카드가 fs로 읽는 폰트를 배포 번들에 포함한다
  outputFileTracingIncludes: {
    "/api/sequence/recap/2026/card": ["./src/components/recap/2026/fonts/*.woff"],
  },
};

export default nextConfig;
