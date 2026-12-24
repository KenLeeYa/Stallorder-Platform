import Link from "next/link";
import { notFound } from "next/navigation";
import { demoStore } from "@/server/line-miniapp/demo-store";

export default async function MiniStorePage({ params }: { params: Promise<{ identifier: string }> }) {
  if ((await params).identifier !== demoStore.code) notFound();
  return <main className="space-y-4">
    <h1 className="font-bold">{demoStore.name}</h1>
    <p className="mini-muted">僅供瀏覽，暫不提供自取、外送或付款。</p>
    <dl className="mini-card mini-detail-rows">
      {demoStore.menu.map(item => <div key={item.name}>
        <dt>{item.name}</dt><dd>NT$ {item.price}</dd>
      </div>)}
    </dl>
    <Link className="mini-primary" href="/mini">回到店家列表</Link>
  </main>;
}
