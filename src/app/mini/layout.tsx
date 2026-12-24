import { Store } from "lucide-react";
import { notFound } from "next/navigation";
import { miniDemoEnabled } from "@/server/line-miniapp/runtime";
import { LineMiniAppNavigation } from "./navigation";
import "./mini.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "攤點通 LINE 點餐示範", robots: { index: false, follow: false } };

export default function MiniLayout({ children }: { children: React.ReactNode }) {
  if (!miniDemoEnabled()) notFound();
  return <div className="mini-shell">
    <header className="mini-brand">
      <span className="mini-brand-mark"><Store aria-hidden="true" /></span>
      <span><strong>攤點通</strong><small>平台官方帳號・示範模式</small></span>
    </header>
    <LineMiniAppNavigation />
    {children}
  </div>;
}
