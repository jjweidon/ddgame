import type { Metadata, Viewport } from "next";

// 카카오톡 등은 절대 주소로 된 이미지만 미리보기에 띄운다
const SITE = "https://ddeung.vercel.app";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ year: string }>;
}): Promise<Metadata> {
  const { year } = await params;
  const title = `시퀀스 ${year} Recap`;
  const description = `다섯 명이 함께한 ${year}년 시퀀스 돌아보기`;
  const images =
    Number(year) === 2026
      ? [{ url: "/og/sequence-recap-2026.png?v=2", width: 1200, height: 630, alt: title }]
      : undefined;
  return {
    metadataBase: new URL(SITE),
    title,
    description,
    openGraph: {
      type: "website",
      locale: "ko_KR",
      siteName: "뚱팸",
      url: `/sequence/recap/${year}`,
      title,
      description,
      images,
    },
    twitter: { card: images ? "summary_large_image" : "summary", title, description, images },
    other: {
      "mobile-web-app-capable": "yes",
      "apple-mobile-web-app-capable": "yes",
      "apple-mobile-web-app-status-bar-style": "black-translucent",
    },
  };
}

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

