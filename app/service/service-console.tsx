"use client";

import { useMemo, useState } from "react";
import type { ChatMessage, ChatResponse, ServiceRequestPreview } from "@/lib/types";

const conversationId = "CV-260801-1042";
const orderId = "NX202607220018";

const welcome: ChatMessage = {
  id: "welcome",
  role: "assistant",
  content: "你好，我是 NovaCare 售后助手。我已安全关联到你最近的 NovaBuds Pro 订单。请告诉我设备遇到了什么问题？",
  createdAt: "10:41",
};

const diagnosisSteps = ["放回充电盒并清洁充电触点", "在手机蓝牙设置中忽略设备", "长按充电盒功能键 10 秒复位", "重新配对并换一台手机测试"];

export function ServiceConsole() {
  const [messages, setMessages] = useState<ChatMessage[]>([welcome]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [lastResponse, setLastResponse] = useState<ChatResponse | null>(null);
  const [preview, setPreview] = useState<ServiceRequestPreview | null>(null);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);

  const progress = useMemo(() => {
    if (requestId) return 100;
    if (preview) return 82;
    if (lastResponse?.nextAction === "preview") return 66;
    if (lastResponse?.nextAction === "diagnose") return 38;
    return 18;
  }, [lastResponse, preview, requestId]);

  async function sendMessage(text: string) {
    const message = text.trim();
    if (!message || loading) return;
    const userMessage: ChatMessage = { id: `u-${Date.now()}`, role: "user", content: message, createdAt: "10:42" };
    setMessages((current) => [...current, userMessage]);
    setInput("");
    setLoading(true);
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId, orderId, message, history: messages }),
      });
      if (!response.ok) throw new Error("chat failed");
      const data = (await response.json()) as ChatResponse;
      setLastResponse(data);
      setMessages((current) => [
        ...current,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: data.answer,
          createdAt: "10:42",
          sources: data.sources,
          traces: data.traces,
        },
      ]);
    } catch {
      setMessages((current) => [
        ...current,
        { id: `e-${Date.now()}`, role: "assistant", content: "服务暂时没有响应，请稍后重试或选择转人工。", createdAt: "10:42" },
      ]);
    } finally {
      setLoading(false);
    }
  }

  async function createPreview() {
    setConfirming(true);
    try {
      const response = await fetch("/api/service-requests/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, issue: "右耳无声，完成四步标准排障后仍可复现", resolution: "exchange" }),
      });
      const data = (await response.json()) as { preview: ServiceRequestPreview };
      if (!response.ok) throw new Error("preview failed");
      setPreview(data.preview);
    } finally {
      setConfirming(false);
    }
  }

  async function confirmRequest() {
    if (!preview) return;
    setConfirming(true);
    try {
      const response = await fetch("/api/service-requests/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ previewToken: preview.previewToken, confirmed: true }),
      });
      const data = (await response.json()) as { requestId: string };
      if (!response.ok) throw new Error("confirm failed");
      setRequestId(data.requestId);
      setMessages((current) => [
        ...current,
        { id: `done-${Date.now()}`, role: "assistant", content: `换货申请已提交，售后单号 ${data.requestId}。取件前请保留主机与充电盒，无需寄回耳塞套。你可以随时在订单页查看进度。`, createdAt: "10:46" },
      ]);
    } finally {
      setConfirming(false);
    }
  }

  function toggleStep(index: number) {
    setCompletedSteps((current) => current.includes(index) ? current.filter((item) => item !== index) : [...current, index]);
  }

  return (
    <div className="service-layout">
      <aside className="service-sidebar">
        <div className="side-title"><span>售后服务中心</span><small>AFTER-SALES CENTER</small></div>
        <div className="side-menu">
          <button className="selected"><i>✦</i><span>智能客服<small>AI Service</small></span><b>1</b></button>
          <button><i>□</i><span>我的售后<small>Service records</small></span></button>
          <button><i>⌁</i><span>帮助中心<small>Help center</small></span></button>
        </div>
        <div className="flow-progress">
          <div><span>本次服务进度</span><b>{progress}%</b></div>
          <div className="progress-track"><i style={{ width: `${progress}%` }} /></div>
          <ol>
            <li className="done"><span>✓</span>问题识别</li>
            <li className={progress >= 38 ? "done" : ""}><span>{progress >= 38 ? "✓" : "2"}</span>故障排查</li>
            <li className={progress >= 66 ? "done" : ""}><span>{progress >= 66 ? "✓" : "3"}</span>资格核验</li>
            <li className={progress >= 100 ? "done" : ""}><span>{progress >= 100 ? "✓" : "4"}</span>申请提交</li>
          </ol>
        </div>
        <div className="privacy-note"><span>盾</span><p><strong>隐私保护已开启</strong>地址和手机号默认脱敏，所有操作留有审计记录。</p></div>
      </aside>

      <section className="chat-workspace">
        <div className="chat-header">
          <div className="ai-avatar">N<span /></div>
          <div><strong>NovaCare 售后助手</strong><p><span /> 在线 · 平均响应 &lt; 1 秒</p></div>
          <div className="chat-header-actions"><span className="mode-chip">{lastResponse?.modelMode === "live" ? "DEEPSEEK V4 LIVE" : lastResponse?.modelMode === "mock-fallback" ? "AI SAFE FALLBACK" : "DEMO MOCK"}</span><button onClick={() => sendMessage("我要转人工")}>转人工</button></div>
        </div>

        <div className="chat-scroll" aria-live="polite">
          <div className="service-date"><span>今天 10:41</span></div>
          {messages.map((message) => (
            <div key={message.id} className={`message-row ${message.role}`}>
              {message.role === "assistant" && <div className="mini-avatar">N</div>}
              <div className="message-stack">
                <div className="message-bubble">{message.content}</div>
                {message.sources && message.sources.length > 0 && (
                  <div className="source-strip">
                    <span>知识依据</span>
                    {message.sources.map((source) => <b key={source.id}>{source.title} · {source.version}</b>)}
                  </div>
                )}
                {message.traces && message.traces.length > 0 && (
                  <details className="trace-details">
                    <summary>查看 AI 决策轨迹 · {message.traces.length} 步</summary>
                    <div>{message.traces.map((item) => <p key={item.id} className={item.status}><span>{item.status === "success" ? "✓" : "!"}</span><b>{item.label}</b><small>{item.detail}</small><time>{item.durationMs}ms</time></p>)}</div>
                  </details>
                )}
              </div>
            </div>
          ))}

          {loading && <div className="message-row assistant"><div className="mini-avatar">N</div><div className="typing"><i /><i /><i />正在调用售后工具</div></div>}

          {lastResponse?.nextAction === "diagnose" && !preview && (
            <div className="diagnosis-card">
              <div><span>设备故障专家</span><b>标准排障清单</b><small>{completedSteps.length}/4 已完成</small></div>
              {diagnosisSteps.map((step, index) => (
                <button key={step} onClick={() => toggleStep(index)} className={completedSteps.includes(index) ? "checked" : ""}>
                  <i>{completedSteps.includes(index) ? "✓" : index + 1}</i><span>{step}</span>
                </button>
              ))}
              <button className="diagnosis-submit" onClick={() => sendMessage("四步都完成了，换手机测试后右耳仍然没有声音")}>已完成排查，仍无声音</button>
            </div>
          )}

          {lastResponse?.nextAction === "preview" && !preview && (
            <div className="next-action-card"><span>资格核验通过</span><strong>符合 15 日质量问题换货条件</strong><p>AI 只会生成预览，不会替你提交。</p><button onClick={createPreview} disabled={confirming}>{confirming ? "正在生成…" : "生成换货申请预览"}</button></div>
          )}

          {preview && !requestId && (
            <div className="application-card">
              <div className="application-title"><span>待确认</span><div><strong>换货申请预览</strong><small>提交前请核对以下信息</small></div></div>
              <dl><div><dt>商品</dt><dd>{preview.productName}</dd></div><div><dt>问题</dt><dd>{preview.issue}</dd></div><div><dt>处理方式</dt><dd>质量问题换货</dd></div><div><dt>取件地址</dt><dd>{preview.pickupAddress}</dd></div><div><dt>联系电话</dt><dd>{preview.contactPhone}</dd></div></dl>
              <p className="application-policy">依据 {preview.eligibility.policyId} · {preview.eligibility.reason}</p>
              <div className="application-actions"><button className="ghost-button" onClick={() => setPreview(null)}>返回修改</button><button className="confirm-button" onClick={confirmRequest} disabled={confirming}>{confirming ? "提交中…" : "确认并提交换货"}</button></div>
            </div>
          )}

          {requestId && <div className="success-card"><span>✓</span><div><small>申请提交成功</small><strong>{requestId}</strong><p>预计 24 小时内完成取件审核</p></div></div>}

          {lastResponse?.nextAction === "handoff" && lastResponse.handoff && (
            <div className={`handoff-card ${lastResponse.handoff.priority}`}><span>人工</span><div><strong>已进入{lastResponse.handoff.priority === "urgent" ? "紧急" : "优先"}队列</strong><p>{lastResponse.handoff.reason} · 摘要已生成，无需重复描述</p></div><b>{lastResponse.handoff.id}</b></div>
          )}
        </div>

        <div className="quick-prompts">
          <span>试试：</span>
          <button onClick={() => sendMessage("NovaBuds Pro 右耳没有声音")}>耳机右耳无声</button>
          <button onClick={() => sendMessage("物流三天没更新了")}>物流没有更新</button>
          <button onClick={() => sendMessage("充电盒冒烟发烫")}>安全风险演示</button>
        </div>
        <form className="chat-composer" onSubmit={(event) => { event.preventDefault(); sendMessage(input); }}>
          <button type="button" aria-label="添加附件">＋</button>
          <input value={input} onChange={(event) => setInput(event.target.value)} placeholder="描述售后问题，或和我随便聊聊…" aria-label="向智能客服发送消息" />
          <span>AI 可能出错，重要操作需你确认</span>
          <button type="submit" className="send-button" disabled={!input.trim() || loading} aria-label="发送消息">↑</button>
        </form>
      </section>

      <aside className="order-panel">
        <div className="panel-heading"><span>关联订单</span><b>已核验</b></div>
        <div className="order-product">
          <div className="earbuds-visual"><i /><i /></div>
          <div><strong>NovaBuds Pro</strong><p>深空蓝 · 标准版</p><span>¥799</span></div>
        </div>
        <dl className="order-meta"><div><dt>订单号</dt><dd>NX202607220018</dd></div><div><dt>签收时间</dt><dd>2026-07-26</dd></div><div><dt>设备序列号</dt><dd>NB-PRO-260721-0881</dd></div><div><dt>售后状态</dt><dd className="warranty">质保中 · 第 6 天</dd></div></dl>
        <div className="policy-match"><span>政策匹配</span><strong>15 日质量问题换货</strong><p>标准排障后仍可复现，优先换货</p><b>KB-002 · v4.1</b></div>
        <div className="panel-divider" />
        <div className="expert-route"><span>当前专家</span><div><i>{lastResponse?.intent === "general" ? "聊" : "诊"}</i><p><strong>{lastResponse?.intent === "general" ? "通用对话助手" : "设备故障专家"}</strong><small>{lastResponse?.intent === "general" ? "日常问答 · 上下文记忆" : "排障 · 资格判断 · 换修"}</small></p><b>运行中</b></div></div>
        <div className="memory-card"><span>上下文记忆</span><p>已记住订单、设备、排障进度与用户诉求；转人工时会自动生成摘要。</p><div><i style={{ width: `${Math.min(94, 28 + messages.length * 8)}%` }} /></div></div>
      </aside>
    </div>
  );
}
