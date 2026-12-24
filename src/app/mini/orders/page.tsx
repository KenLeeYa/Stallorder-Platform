import Link from "next/link";
import { ReceiptText } from "lucide-react";

export default function OrdersPage() {
  return <main className="space-y-4">
    <h1 className="font-bold">我的訂單</h1>
    <div className="mini-card mini-empty">
      <ReceiptText aria-hidden="true" />
      <p>示範模式沒有訂單，也不會讀取您的購買紀錄。</p>
      <Link className="mini-primary" href="/mini">瀏覽店家</Link>
    </div>
  </main>;
}
