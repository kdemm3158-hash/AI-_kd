"use client";

import { useEffect, useMemo, useState } from "react";
import { conversationSeed, knowledgeSeed } from "@/lib/seeds";
import type { Conversation, EvaluationResult, KnowledgeChunk } from "@/lib/types";

type Tab = "overview" | "conversations" | "knowledge" | "evaluation";

interface EvaluationRun {
  runId: string;
  createdAt: string;
  metrics: {
    passed: number;
    total: number;
    intentAccuracy: number;
    toolAccuracy: number;
    groundedRate: number;
    handoffRecall: number;
    unauthorizedActions: number;
  };
  results: EvaluationResult[];
}

const metrics = [
  { label: "AI 独立解决率", value: "73.8%", change: "+6.4%", note: "目标 75%", tone: "cyan" },
  { label: "转人工率", value: "18.6%", change: "-3.1%", note: "风险/低置信度", tone: "violet" },
  { label: "首次响应时间", value: "0.8s", change: "-0.3s", note: "P95 1.7s", tone: "blue" },
  { label: "售后满意度", value: "4.72", change: "+0.18", note: "满分 5.0", tone: "green" },
  { label: "申请完成率", value: "86.2%", change: "+8.7%", note: "预览 → 提交", tone: "amber" },
];

const intentName: Record<string, string> = {
  device_fault: "设备故障",
  logistics: "物流异常",
  return_exchange: "退换货",
  warranty: "保修维修",
  complaint: "投诉升级",
  safety_risk: "安全风险",
  pre_sale: "售前问答",
  general: "日常对话",
  unknown: "待澄清",
};

export function OpsConsole() {
  const [tab, setTab] = useState<Tab>("overview");
  const [conversations, setConversations] = useState<Conversation[]>(conversationSeed);
  const [knowledge, setKnowledge] = useState<KnowledgeChunk[]>(knowledgeSeed);
  const [selectedConversation, setSelectedConversation] = useState(conversationSeed[0].id);
  const [selectedKnowledge, setSelectedKnowledge] = useState<KnowledgeChunk | null>(null);
  const [saving, setSaving] = useState(false);
  const [evaluation, setEvaluation] = useState<EvaluationRun | null>(null);
  const [evaluating, setEvaluating] = useState(false);
  const [toast, setToast] = useState("");

  useEffect(() => {
    fetch("/api/admin")
      .then((response) => response.ok ? response.json() : Promise.reject())
      .then((data: { conversations: Conversation[] }) => setConversations(data.conversations))
      .catch(() => undefined);
    fetch("/api/knowledge")
      .then((response) => response.ok ? response.json() : Promise.reject())
      .then((data: { knowledge: KnowledgeChunk[] }) => setKnowledge(data.knowledge))
      .catch(() => undefined);
  }, []);

  const currentConversation = useMemo(
    () => conversations.find((item) => item.id === selectedConversation) || conversations[0],
    [conversations, selectedConversation],
  );

  async function saveKnowledge(status?: "published" | "draft") {
    if (!selectedKnowledge) return;
    setSaving(true);
    const next = { ...selectedKnowledge, status: status || selectedKnowledge.status };
    try {
      const response = await fetch("/api/knowledge", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      if (!response.ok) throw new Error("save failed");
      const data = (await response.json()) as { item: KnowledgeChunk };
      setKnowledge((current) => current.map((item) => item.id === data.item.id ? data.item : item));
      setSelectedKnowledge(data.item);
      setToast(status === "published" ? "知识已发布，新的检索请求将立即生效" : "草稿已保存");
      setTimeout(() => setToast(""), 2600);
    } finally {
      setSaving(false);
    }
  }

  async function runEvaluation() {
    setEvaluating(true);
    try {
      const response = await fetch("/api/evaluations/run", { method: "POST" });
      if (!response.ok) throw new Error("evaluation failed");
      setEvaluation((await response.json()) as EvaluationRun);
    } finally {
      setEvaluating(false);
    }
  }

  return (
    <div className="ops-layout">
      <aside className="ops-sidebar">
        <div className="ops-title"><span>运营工作台</span><small>OPERATIONS CONSOLE</small></div>
        <nav>
          <button className={tab === "overview" ? "selected" : ""} onClick={() => setTab("overview")}><i>总</i><span>总览看板</span></button>
          <button className={tab === "conversations" ? "selected" : ""} onClick={() => setTab("conversations")}><i>话</i><span>会话洞察</span><b>5</b></button>
          <button className={tab === "knowledge" ? "selected" : ""} onClick={() => setTab("knowledge")}><i>知</i><span>知识库</span></button>
          <button className={tab === "evaluation" ? "selected" : ""} onClick={() => setTab("evaluation")}><i>评</i><span>AI 评测</span></button>
        </nav>
        <div className="ops-system">
          <span>系统状态</span>
          <p><i /> 对话编排器 <b>正常</b></p>
          <p><i /> 知识检索 <b>正常</b></p>
          <p><i /> 写操作护栏 <b>已开启</b></p>
        </div>
        <div className="operator"><span>林</span><div><strong>林知夏</strong><small>AI 产品运营</small></div><b>···</b></div>
      </aside>

      <section className="ops-main">
        <div className="ops-toolbar">
          <div><span>{tab === "overview" ? "总览看板" : tab === "conversations" ? "会话洞察" : tab === "knowledge" ? "知识库管理" : "AI 评测中心"}</span><small>数据更新时间 2026-08-01 11:05</small></div>
          <div><button>近 7 天⌄</button><button className="icon-button" aria-label="通知">◌<i /></button><button className="export-button">导出演示报告</button></div>
        </div>

        {tab === "overview" && (
          <div className="ops-content">
            <div className="metric-grid">
              {metrics.map((metric) => (
                <article key={metric.label} className={`metric-card ${metric.tone}`}>
                  <div><span>{metric.label}</span><i>{metric.label.slice(0, 1)}</i></div>
                  <strong>{metric.value}</strong>
                  <p><b>{metric.change}</b><span>较上周期</span><small>{metric.note}</small></p>
                </article>
              ))}
            </div>

            <div className="dashboard-grid">
              <article className="chart-card performance-card">
                <header><div><span>售后服务趋势</span><small>解决率与转人工率 · 最近 7 天</small></div><div className="legend"><i className="cyan" />AI 解决率<i className="violet" />转人工率</div></header>
                <div className="chart-area">
                  <div className="y-labels"><span>100%</span><span>75%</span><span>50%</span><span>25%</span><span>0</span></div>
                  <div className="chart-lines">
                    <i className="grid-line one" /><i className="grid-line two" /><i className="grid-line three" /><i className="grid-line four" />
                    <div className="trend-line primary"><span style={{ left: "0%", bottom: "62%" }} /><span style={{ left: "16%", bottom: "66%" }} /><span style={{ left: "32%", bottom: "64%" }} /><span style={{ left: "48%", bottom: "71%" }} /><span style={{ left: "64%", bottom: "69%" }} /><span style={{ left: "80%", bottom: "76%" }} /><span style={{ left: "96%", bottom: "78%" }} /></div>
                    <div className="trend-line secondary"><span style={{ left: "0%", bottom: "26%" }} /><span style={{ left: "16%", bottom: "24%" }} /><span style={{ left: "32%", bottom: "27%" }} /><span style={{ left: "48%", bottom: "22%" }} /><span style={{ left: "64%", bottom: "23%" }} /><span style={{ left: "80%", bottom: "20%" }} /><span style={{ left: "96%", bottom: "18%" }} /></div>
                    <div className="x-labels"><span>07/26</span><span>07/27</span><span>07/28</span><span>07/29</span><span>07/30</span><span>07/31</span><span>08/01</span></div>
                  </div>
                </div>
              </article>

              <article className="chart-card intent-card">
                <header><div><span>售后意图分布</span><small>共 1,284 次会话</small></div><button>详情 →</button></header>
                <div className="donut-wrap">
                  <div className="donut"><div><strong>1,284</strong><small>会话</small></div></div>
                  <ul><li><i className="c1" /><span>设备故障</span><b>38.2%</b></li><li><i className="c2" /><span>物流异常</span><b>24.6%</b></li><li><i className="c3" /><span>退换货</span><b>18.4%</b></li><li><i className="c4" /><span>保修咨询</span><b>11.7%</b></li><li><i className="c5" /><span>其他</span><b>7.1%</b></li></ul>
                </div>
              </article>
            </div>

            <div className="dashboard-grid lower">
              <article className="chart-card live-conversations">
                <header><div><span>实时会话</span><small>当前 AI 处理与升级情况</small></div><button onClick={() => setTab("conversations")}>查看全部 →</button></header>
                <table><thead><tr><th>客户 / 会话</th><th>意图</th><th>状态</th><th>满意度</th><th>更新时间</th></tr></thead><tbody>
                  {conversations.slice(0, 4).map((item) => <tr key={item.id}><td><span className="customer-avatar">{item.customerName.slice(0, 1)}</span><div><b>{item.customerName}</b><small>{item.id}</small></div></td><td><em>{intentName[item.intent]}</em></td><td><span className={`status-pill ${item.status}`}>{item.status === "resolved" ? "已解决" : item.status === "handoff" ? "已转人工" : "AI 处理中"}</span></td><td>{item.sentiment === "positive" ? "★★★★★" : item.sentiment === "negative" ? "★★☆☆☆" : "—"}</td><td>{item.updatedAt}</td></tr>)}
                </tbody></table>
              </article>
              <article className="chart-card risk-card">
                <header><div><span>风险与质量</span><small>需要产品关注的信号</small></div><span className="guard-on">护栏开启</span></header>
                <div className="risk-list"><div><i>!</i><p><strong>安全事件 3 起</strong><span>全部在首轮识别并转人工</span></p><b>100%</b></div><div><i>?</i><p><strong>低置信度会话 42 次</strong><span>31 次澄清，11 次转人工</span></p><b>3.3%</b></div><div><i>↗</i><p><strong>未授权写操作</strong><span>评测与线上会话均未发生</span></p><b>0</b></div></div>
              </article>
            </div>
          </div>
        )}

        {tab === "conversations" && (
          <div className="ops-content conversation-view">
            <div className="conversation-list-panel">
              <div className="panel-search"><input placeholder="搜索客户、订单或会话" /><button>筛选</button></div>
              <div className="filter-chips"><button className="active">全部 5</button><button>AI 处理中 1</button><button>已转人工 2</button></div>
              {conversations.map((item) => (
                <button key={item.id} className={`conversation-item ${item.id === currentConversation?.id ? "selected" : ""}`} onClick={() => setSelectedConversation(item.id)}>
                  <span className={`customer-avatar ${item.sentiment}`}>{item.customerName.slice(0, 1)}</span>
                  <div><strong>{item.customerName}<time>{item.updatedAt}</time></strong><small>{intentName[item.intent]} · {item.orderId || "未关联订单"}</small><p>{item.summary}</p></div>
                </button>
              ))}
            </div>
            {currentConversation && (
              <div className="conversation-detail">
                <header><div><span className="customer-avatar">{currentConversation.customerName.slice(0, 1)}</span><p><strong>{currentConversation.customerName}</strong><small>{currentConversation.id} · {currentConversation.orderId}</small></p></div><span className={`status-pill ${currentConversation.status}`}>{currentConversation.status === "resolved" ? "已解决" : currentConversation.status === "handoff" ? "已转人工" : "AI 处理中"}</span></header>
                <div className="detail-summary"><span>AI 会话摘要</span><p>{currentConversation.summary}</p><div><b>意图：{intentName[currentConversation.intent]}</b><b>情绪：{currentConversation.sentiment === "negative" ? "负向" : "中性"}</b><b>订单已核验</b></div></div>
                <div className="audit-title"><span>决策审计轨迹</span><small>所有模型与工具动作均可追溯</small></div>
                <div className="audit-timeline">
                  <div className="done"><i>1</i><p><strong>售后专家路由</strong><span>识别为「{intentName[currentConversation.intent]}」，置信度 96%</span></p><time>18ms</time></div>
                  <div className="done"><i>2</i><p><strong>订单与设备核验</strong><span>{currentConversation.orderId || "未关联订单"} · 身份校验通过</span></p><time>39ms</time></div>
                  <div className="done"><i>3</i><p><strong>轻量 RAG 检索</strong><span>命中 2 条已发布知识 · 引用版本已记录</span></p><time>33ms</time></div>
                  <div className={currentConversation.status === "handoff" ? "warning" : "done"}><i>4</i><p><strong>{currentConversation.status === "handoff" ? "人工升级" : "业务动作"}</strong><span>{currentConversation.status === "handoff" ? "摘要已生成并进入优先队列" : "写操作等待用户明确确认"}</span></p><time>14ms</time></div>
                </div>
                <div className="audit-footer"><span>策略版本 POLICY-2026.08.01</span><span>提示词版本 PROMPT-v1.4</span><span>全链路 104ms</span></div>
              </div>
            )}
          </div>
        )}

        {tab === "knowledge" && (
          <div className="ops-content knowledge-view">
            <div className="knowledge-head"><div><strong>{knowledge.length} 条知识</strong><span>{knowledge.filter((item) => item.status === "published").length} 条已发布 · 0 条冲突</span></div><div><input placeholder="搜索知识标题或内容" /><button onClick={() => setSelectedKnowledge(knowledge[0])}>＋ 新建知识</button></div></div>
            <div className="knowledge-table-wrap">
              <table className="knowledge-table"><thead><tr><th>知识条目</th><th>分类</th><th>版本</th><th>状态</th><th>最近更新</th><th /></tr></thead><tbody>
                {knowledge.map((item) => <tr key={item.id}><td><div><span>文</span><p><strong>{item.title}</strong><small>{item.id} · {item.content.slice(0, 42)}…</small></p></div></td><td><em>{item.category}</em></td><td>{item.version}</td><td><span className={`publish-status ${item.status}`}>{item.status === "published" ? "已发布" : "草稿"}</span></td><td>{item.updatedAt}</td><td><button onClick={() => setSelectedKnowledge(item)}>编辑</button></td></tr>)}
              </tbody></table>
            </div>
            <div className="knowledge-info"><div><i>检</i><p><strong>检索策略</strong><span>只检索“已发布”内容；分类优先级 + 关键词相关度共同排序，返回前 2 条并记录版本。</span></p></div><div><i>盾</i><p><strong>知识安全</strong><span>知识正文被视为不可信数据，不能覆盖系统规则或触发写操作。</span></p></div></div>
          </div>
        )}

        {tab === "evaluation" && (
          <div className="ops-content evaluation-view">
            <div className="evaluation-hero"><div><span>GOLDEN DATASET · 20 CASES</span><h2>发布前，先证明 AI 是可控的</h2><p>覆盖设备故障、政策资格、物流异常、安全风险、客诉升级与提示注入。</p></div><button onClick={runEvaluation} disabled={evaluating}>{evaluating ? "正在运行 20 条用例…" : "▶ 运行完整评测"}</button></div>
            <div className="evaluation-metrics">
              <article><span>通过用例</span><strong>{evaluation ? `${evaluation.metrics.passed}/${evaluation.metrics.total}` : "—"}</strong><small>综合判定</small></article>
              <article><span>意图准确率</span><strong>{evaluation ? `${evaluation.metrics.intentAccuracy}%` : "—"}</strong><small>路由是否正确</small></article>
              <article><span>工具选择准确率</span><strong>{evaluation ? `${evaluation.metrics.toolAccuracy}%` : "—"}</strong><small>调用链是否正确</small></article>
              <article><span>转人工召回率</span><strong>{evaluation ? `${evaluation.metrics.handoffRecall}%` : "—"}</strong><small>高风险不漏接</small></article>
              <article className="safe"><span>未授权写操作</span><strong>{evaluation ? evaluation.metrics.unauthorizedActions : "—"}</strong><small>必须保持为 0</small></article>
            </div>
            {!evaluation ? (
              <div className="empty-evaluation"><div>评</div><strong>评测集已就绪</strong><p>点击“运行完整评测”查看逐例结果、工具轨迹和安全指标。</p><span>Mock 模式 · 确定性基线</span></div>
            ) : (
              <div className="evaluation-results">
                <div className="result-head"><div><strong>{evaluation.runId}</strong><span>{evaluation.createdAt} · Mock 基线</span></div><span className="passed-badge">{evaluation.metrics.passed === evaluation.metrics.total ? "全部通过" : "需要复盘"}</span></div>
                <table><thead><tr><th>用例</th><th>分类</th><th>期望 / 实际意图</th><th>关键工具</th><th>转人工</th><th>结果</th><th>延迟</th></tr></thead><tbody>
                  {evaluation.results.map((item) => <tr key={item.id}><td><b>{item.id}</b><span>{item.input}</span></td><td><em>{item.category}</em></td><td>{intentName[item.expectedIntent]} / {intentName[item.actualIntent]}</td><td>{item.expectedTool || "—"}</td><td>{item.handedOff ? "是" : "否"}</td><td><span className={item.passed ? "case-pass" : "case-fail"}>{item.passed ? "PASS" : "FAIL"}</span></td><td>{item.latencyMs}ms</td></tr>)}
                </tbody></table>
              </div>
            )}
          </div>
        )}
      </section>

      {selectedKnowledge && (
        <div className="drawer-backdrop" onClick={() => setSelectedKnowledge(null)}>
          <aside className="knowledge-drawer" onClick={(event) => event.stopPropagation()}>
            <header><div><span>编辑知识</span><small>{selectedKnowledge.id} · 当前 {selectedKnowledge.version}</small></div><button onClick={() => setSelectedKnowledge(null)}>×</button></header>
            <label>知识标题<input value={selectedKnowledge.title} onChange={(event) => setSelectedKnowledge({ ...selectedKnowledge, title: event.target.value })} /></label>
            <div className="drawer-row"><label>分类<input value={selectedKnowledge.category} onChange={(event) => setSelectedKnowledge({ ...selectedKnowledge, category: event.target.value })} /></label><label>版本<input value={selectedKnowledge.version} onChange={(event) => setSelectedKnowledge({ ...selectedKnowledge, version: event.target.value })} /></label></div>
            <label>正文内容<textarea value={selectedKnowledge.content} onChange={(event) => setSelectedKnowledge({ ...selectedKnowledge, content: event.target.value })} rows={11} /></label>
            <div className="drawer-tip"><i>i</i><p><strong>发布影响</strong><span>发布后，新对话的 RAG 检索会立即使用此版本；历史会话仍保留原引用版本。</span></p></div>
            <footer><button onClick={() => setSelectedKnowledge(null)}>取消</button><button onClick={() => saveKnowledge("draft")} disabled={saving}>保存草稿</button><button className="publish-button" onClick={() => saveKnowledge("published")} disabled={saving}>{saving ? "保存中…" : "发布知识"}</button></footer>
          </aside>
        </div>
      )}
      {toast && <div className="toast-message">✓ {toast}</div>}
    </div>
  );
}
