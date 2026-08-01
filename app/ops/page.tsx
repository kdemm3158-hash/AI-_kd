import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { OpsConsole } from "./ops-console";

export const metadata: Metadata = {
  title: "运营后台",
  description: "NovaCare 会话运营、知识管理与 AI 评测控制台。",
};

export default function OpsPage() {
  return (
    <main className="site-shell app-page ops-page">
      <SiteHeader active="ops" />
      <OpsConsole />
    </main>
  );
}

