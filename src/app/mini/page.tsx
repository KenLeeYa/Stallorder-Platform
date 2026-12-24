import Link from "next/link";
import { Store, ArrowUpRight } from "lucide-react";
import { demoStore } from "@/server/line-miniapp/demo-store";

export default function MiniAppPage() {
  return <main className="space-y-6">
    <div className="mini-hero">
      <p className="mini-eyebrow">每一餐，都有好照應</p>
      <h1 className="font-bold">今天，想吃點什麼？</h1>
      <p className="mini-muted mt-2">歡迎瀏覽示範菜單。這裡不會送出訂單或收款。</p>
    </div>
    <Link href={`/mini/store/${demoStore.code}?view=menu`} className="mini-card mini-store">
      <span className="mini-store-icon"><Store aria-hidden="true" /></span>
      <span><strong>{demoStore.name}</strong><small>查看菜單</small></span>
      <ArrowUpRight aria-hidden="true" />
    </Link>
  </main>;
}
