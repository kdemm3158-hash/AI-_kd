import type { Metadata } from "next";
import { headers } from "next/headers";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const incoming = await headers();
  const host = incoming.get("x-forwarded-host") || incoming.get("host") || "localhost:3000";
  const protocol = incoming.get("x-forwarded-proto") || (host.startsWith("localhost") ? "http" : "https");
  const origin = `${protocol}://${host}`;
  const description = "面向 3C 数码售后的 AI 客服产品 Demo：故障诊断、知识检索、资格判断、换修申请与人工兜底。";
  return {
    metadataBase: new URL(origin),
    title: {
      default: "NovaCare｜3C 数码售后智能客服",
      template: "%s｜NovaCare",
    },
    description,
    icons: { icon: "/favicon.svg", shortcut: "/favicon.svg" },
    openGraph: {
      title: "NovaCare｜3C 数码售后智能客服",
      description,
      type: "website",
      locale: "zh_CN",
      images: [{ url: `${origin}/og.png`, alt: "NovaCare 3C 数码售后智能客服" }],
    },
    twitter: {
      card: "summary_large_image",
      title: "NovaCare｜3C 数码售后智能客服",
      description,
      images: [`${origin}/og.png`],
    },
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
