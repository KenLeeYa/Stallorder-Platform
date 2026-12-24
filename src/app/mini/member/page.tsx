import Link from "next/link";

export default function MemberPage() {
  return <main className="space-y-4">
    <h1 className="font-bold">會員中心</h1>
    <p className="mini-card">目前以訪客身分瀏覽。示範模式不提供 LINE 登入、入會或通知設定。</p>
    <Link className="mini-primary" href="/mini/terms">條款與隱私說明</Link>
  </main>;
}
