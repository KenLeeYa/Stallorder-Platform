import Link from "next/link";

export default function HelpPage() {
  return <main className="space-y-4">
    <h1 className="font-bold">需要協助</h1>
    <p className="mini-card">這是平台官方帳號的示範入口。若要查詢實際訂單，請回到原點餐頁面或聯絡店家。</p>
    <Link className="mini-primary" href="/mini">瀏覽店家</Link>
  </main>;
}
