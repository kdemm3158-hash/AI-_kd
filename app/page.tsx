import Link from "next/link";
import { SiteHeader } from "@/components/site-header";

const stages = [
  { no: "01", title: "理解问题", text: "识别故障、物流、退换与安全风险，路由到对应售后专家。" },
  { no: "02", title: "调用证据", text: "查询订单、检索知识，并把来源与工具轨迹展示给用户。" },
  { no: "03", title: "推进服务", text: "完成排障与资格判断，预填换修申请，等待用户确认。" },
  { no: "04", title: "安全兜底", text: "风险、客诉和低置信度问题自动转人工，并生成完整摘要。" },
];

export default function Home() {
  return (
    <main className="site-shell landing-shell">
      <SiteHeader active="home" />

      <section className="hero-section">
        <div className="hero-copy">
          <div className="eyebrow"><span>AI PM PORTFOLIO · 2026</span><i /></div>
          <h1>把售后从<br /><em>一问一答</em>变成可控闭环</h1>
          <p>
            NovaCare 面向 3C 数码电商，用受控 AI 完成故障诊断、订单核验、政策检索、
            换修申请与人工升级。每一步有证据、有边界、可复盘。
          </p>
          <div className="hero-actions">
            <Link href="/service" className="primary-button">体验黄金链路 <b>→</b></Link>
            <Link href="/ops" className="secondary-button">查看运营后台</Link>
          </div>
          <div className="hero-proof">
            <div><strong>20</strong><span>条售后评测集</span></div>
            <div><strong>0</strong><span>未授权写操作</span></div>
            <div><strong>&lt; 1s</strong><span>Mock 首次响应</span></div>
          </div>
        </div>

        <div className="hero-console" aria-label="NovaCare AI 决策链路预览">
          <div className="console-topbar">
            <span className="console-dot cyan" /><span className="console-dot" /><span className="console-dot" />
            <b>LIVE DECISION TRACE</b><small>CV-260801-1042</small>
          </div>
          <div className="console-order">
            <div className="product-orb"><span>N</span></div>
            <div><small>已关联订单</small><strong>NovaBuds Pro</strong><p>右耳无声 · 签收第 6 天</p></div>
            <span className="verified">已核验</span>
          </div>
          <div className="trace-flow">
            <div className="trace-node done"><span>✓</span><div><strong>售后专家路由</strong><small>设备故障 · 96%</small></div><time>18ms</time></div>
            <div className="trace-node done"><span>✓</span><div><strong>订单与设备核验</strong><small>序列号、签收时间已匹配</small></div><time>39ms</time></div>
            <div className="trace-node done"><span>✓</span><div><strong>轻量 RAG 检索</strong><small>命中排障 SOP v3.2</small></div><time>33ms</time></div>
            <div className="trace-node active"><span>4</span><div><strong>设备故障专家</strong><small>正在执行四步标准排障</small></div><time>运行中</time></div>
          </div>
          <div className="guardrail-card"><span>受控写操作</span><strong>AI 只能预填，用户确认后才可提交</strong><i>GUARDRAIL ON</i></div>
        </div>
      </section>

      <section className="journey-section">
        <div className="section-heading">
          <div><span>PRODUCT JOURNEY</span><h2>一条能讲清楚的黄金链路</h2></div>
          <p>不是“聊天框套模型”，而是从问题理解到业务执行的完整售后产品设计。</p>
        </div>
        <div className="stage-grid">
          {stages.map((stage) => (
            <article key={stage.no} className="stage-card">
              <span>{stage.no}</span><div className="stage-icon">{stage.no === "01" ? "识" : stage.no === "02" ? "证" : stage.no === "03" ? "办" : "守"}</div>
              <h3>{stage.title}</h3><p>{stage.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="case-section">
        <div className="case-copy">
          <span className="section-kicker">DEMO CASE</span>
          <h2>NovaBuds Pro<br />右耳无声怎么办？</h2>
          <p>订单 NX202607220018 · 签收第 6 天 · 门店质量问题换货政策适用</p>
          <ul>
            <li><b>01</b> 四步标准排障，不让用户重复描述</li>
            <li><b>02</b> 订单、序列号与政策资格自动核验</li>
            <li><b>03</b> 生成换货预览，用户确认后再提交</li>
          </ul>
        </div>
        <div className="case-cta">
          <span>8–10 分钟面试演示</span>
          <strong>从消费者体验到运营复盘，一次走完。</strong>
          <Link href="/service">开始演示 <b>↗</b></Link>
        </div>
      </section>

      <footer className="site-footer"><span>NovaCare · AI Product Manager Portfolio</span><span>虚构数据，仅用于学习与面试展示</span></footer>
    </main>
  );
}

