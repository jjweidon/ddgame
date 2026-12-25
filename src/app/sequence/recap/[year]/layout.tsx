import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "Recap",
  other: {
    "mobile-web-app-capable": "yes",
    "apple-mobile-web-app-capable": "yes",
    "apple-mobile-web-app-status-bar-style": "black-translucent",
  },
};

export async function generateViewport({
  params,
}: {
  params: Promise<{ year: string }>;
}): Promise<Viewport> {
  const { year } = await params;
  return {
    width: "device-width",
    initialScale: 1,
    maximumScale: 1,
    userScalable: false,
    viewportFit: "cover",
    // 2026은 시퀀스 테이블의 펠트 녹색
    themeColor: Number(year) === 2026 ? "#0F3D2E" : "#581c87",
  };
}

export default function RecapLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <>{children}</>;
}

