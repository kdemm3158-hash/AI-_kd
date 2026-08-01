import Link from "next/link";

export function SiteHeader({ active }: { active?: "home" | "service" | "ops" }) {
  return (
    <header className="site-header">
      <Link href="/" className="brand" aria-label="NovaCare 首页">
        <span className="brand-mark">N</span>
        <span>
          <strong>NovaCare</strong>
          <small>AI 售后服务中枢</small>
        </span>
      </Link>
      <nav className="main-nav" aria-label="主导航">
        <Link className={active === "home" ? "active" : ""} href="/">项目概览</Link>
        <Link className={active === "service" ? "active" : ""} href="/service">消费者端</Link>
        <Link className={active === "ops" ? "active" : ""} href="/ops">运营后台</Link>
      </nav>
      <div className="header-status"><span /> Mock 演示就绪</div>
    </header>
  );
}

