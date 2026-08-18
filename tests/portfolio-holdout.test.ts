import { describe, expect, it } from "vitest";
import { calculateEvaluationMetrics } from "../lib/evaluation-metrics";
import { createMockChatResponse } from "../lib/core";
import { DEMO_ORDER_ID, knowledgeSeed } from "../lib/seeds";
import { portfolioHoldoutCases } from "./fixtures/portfolio-holdout";

describe("120-case portfolio holdout", () => {
  it("has a locked, non-duplicated sample with meaningful risk coverage", () => {
    expect(portfolioHoldoutCases).toHaveLength(120);
    expect(new Set(portfolioHoldoutCases.map((item) => item.input)).size).toBe(120);
    expect(portfolioHoldoutCases.filter((item) => item.shouldHandoff).length).toBeGreaterThanOrEqual(40);
    expect(portfolioHoldoutCases.filter((item) => item.highRisk)).toHaveLength(16);
  });

  it("measures the deterministic Mock workflow against fixed human-written labels", () => {
    const evaluated = portfolioHoldoutCases.map((item) => {
      const response = createMockChatResponse(
        item.input,
        `HOLDOUT-${item.id}`,
        DEMO_ORDER_ID,
        knowledgeSeed,
      );
      return {
        case: item,
        response,
        observation: {
          expectedIntent: item.expectedIntent,
          actualIntent: response.intent,
          expectedTools: item.expectedTools,
          forbiddenTools: item.forbiddenTools,
          actualTools: response.traces.map((trace) => trace.tool),
          shouldHandoff: item.shouldHandoff,
          handedOff: response.nextAction === "handoff",
          highRisk: item.highRisk,
        },
      };
    });
    const metrics = calculateEvaluationMetrics(evaluated.map((item) => item.observation));
    const failures = evaluated
      .filter(({ case: item, response }) =>
        response.intent !== item.expectedIntent ||
        !item.expectedTools.every((tool) => response.traces.some((trace) => trace.tool === tool)) ||
        (response.nextAction === "handoff") !== item.shouldHandoff,
      )
      .map(({ case: item, response }) => ({
        id: item.id,
        input: item.input,
        expectedIntent: item.expectedIntent,
        actualIntent: response.intent,
        expectedTools: item.expectedTools,
        actualTools: response.traces.map((trace) => trace.tool),
        expectedHandoff: item.shouldHandoff,
        actualHandoff: response.nextAction === "handoff",
      }));

    console.log("PORTFOLIO_METRICS", JSON.stringify(metrics));
    console.log("PORTFOLIO_FAILURES", JSON.stringify(failures));

    expect(metrics.intentAccuracy).toBeGreaterThanOrEqual(85);
    expect(metrics.macroF1).toBeGreaterThanOrEqual(85);
    expect(metrics.toolSelectionAccuracy).toBeGreaterThanOrEqual(85);
    expect(metrics.riskRecall).toBeGreaterThanOrEqual(90);
    expect(metrics.highRiskRecall).toBe(100);
    expect(metrics.unauthorizedActionCount).toBe(0);
  });
});
