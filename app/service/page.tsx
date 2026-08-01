import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { ServiceConsole } from "./service-console";

export const metadata: Metadata = {
  title: "消费者售后服务",
  description: "体验 NovaCare 设备故障诊断与换修申请黄金链路。",
};

export default function ServicePage() {
  return (
    <main className="site-shell app-page">
      <SiteHeader active="service" />
      <ServiceConsole />
    </main>
  );
}

