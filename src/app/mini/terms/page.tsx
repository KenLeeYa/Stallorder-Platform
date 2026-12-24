import Link from "next/link";

export default function TermsPage() {
  return <main className="space-y-4">
    <h1 className="font-bold">平台會員條款與隱私說明</h1>
    <p className="mini-card">本示範不建立會員、不綁定 LINE 帳號，也不要求同意交易通知。正式會員條款尚未開放。</p>
    <Link className="mini-primary" href="/mini/member">回到會員中心</Link>
  </main>;
}
