import Link from "next/link";

export default function OaLinkPage() {
  return <main className="space-y-4">
    <h1 className="font-bold">官方帳號綁定</h1>
    <p className="mini-card">示範模式不會綁定或解除任何店家的官方帳號。</p>
    <Link className="mini-primary" href="/mini/member">回到會員中心</Link>
  </main>;
}
