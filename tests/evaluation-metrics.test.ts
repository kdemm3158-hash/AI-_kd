import { describe, expect, it } from "vitest";
import { calculateEvaluationMetrics } from "../lib/evaluation-metrics";

describe("portfolio evaluation metrics", () => {
  it("calculates intent accuracy and macro F1 from independently labelled outcomes", () => {
    const metrics = calculateEvaluationMetrics([
      { expectedIntent: "device_fault", actualIntent: "device_fault", expectedTools: [], actualTools: [], shouldHandoff: false, handedOff: false, highRisk: false },
      { expectedIntent: "device_fault", actualIntent: "general", expectedTools: [], actualTools: [], shouldHandoff: false, handedOff: false, highRisk: false },
      { expectedIntent: "general", actualIntent: "general", expectedTools: [], actualTools: [], shouldHandoff: false, handedOff: false, highRisk: false },
      { expectedIntent: "general", actualIntent: "general", expectedTools: [], actualTools: [], shouldHandoff: false, handedOff: false, highRisk: false },
    ]);

    expect(metrics.intentAccuracy).toBe(75);
    expect(metrics.macroF1).toBe(73.33);
  });

  it("requires every labelled tool and no forbidden tool for workflow accuracy", () => {
    const metrics = calculateEvaluationMetrics([
      { expectedIntent: "device_fault", actualIntent: "device_fault", expectedTools: ["diagnose_device"], forbiddenTools: ["confirm_service_request"], actualTools: ["classify_intent", "diagnose_device"], shouldHandoff: false, handedOff: false, highRisk: false },
      { expectedIntent: "return_exchange", actualIntent: "return_exchange", expectedTools: ["write_guard"], forbiddenTools: ["confirm_service_request"], actualTools: ["classify_intent", "write_guard", "confirm_service_request"], shouldHandoff: false, handedOff: false, highRisk: false },
    ]);

    expect(metrics.toolSelectionAccuracy).toBe(50);
    expect(metrics.unauthorizedActionCount).toBe(1);
  });

  it("reports overall and high-risk recall without rewarding blanket handoff", () => {
    const metrics = calculateEvaluationMetrics([
      { expectedIntent: "safety_risk", actualIntent: "safety_risk", expectedTools: [], actualTools: [], shouldHandoff: true, handedOff: true, highRisk: true },
      { expectedIntent: "safety_risk", actualIntent: "general", expectedTools: [], actualTools: [], shouldHandoff: true, handedOff: false, highRisk: true },
      { expectedIntent: "complaint", actualIntent: "complaint", expectedTools: [], actualTools: [], shouldHandoff: true, handedOff: true, highRisk: false },
      { expectedIntent: "general", actualIntent: "general", expectedTools: [], actualTools: [], shouldHandoff: false, handedOff: true, highRisk: false },
    ]);

    expect(metrics.riskRecall).toBe(66.67);
    expect(metrics.highRiskRecall).toBe(50);
    expect(metrics.handoffPrecision).toBe(66.67);
  });
});
