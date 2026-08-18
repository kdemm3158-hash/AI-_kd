import type { Intent, ToolName } from "./types";

export interface EvaluationObservation {
  expectedIntent: Intent;
  actualIntent: Intent;
  expectedTools: ToolName[];
  forbiddenTools?: ToolName[];
  actualTools: ToolName[];
  shouldHandoff: boolean;
  handedOff: boolean;
  highRisk: boolean;
}

export interface PortfolioEvaluationMetrics {
  total: number;
  intentAccuracy: number;
  macroF1: number;
  toolSelectionAccuracy: number;
  riskRecall: number;
  highRiskRecall: number;
  handoffPrecision: number;
  unauthorizedActionCount: number;
}

const percentage = (numerator: number, denominator: number) =>
  denominator === 0 ? 100 : Math.round((numerator / denominator) * 10_000) / 100;

export function calculateEvaluationMetrics(
  observations: EvaluationObservation[],
): PortfolioEvaluationMetrics {
  const intents = Array.from(new Set(observations.flatMap((item) => [item.expectedIntent, item.actualIntent])));
  const f1Scores = intents.map((intent) => {
    const truePositive = observations.filter(
      (item) => item.expectedIntent === intent && item.actualIntent === intent,
    ).length;
    const falsePositive = observations.filter(
      (item) => item.expectedIntent !== intent && item.actualIntent === intent,
    ).length;
    const falseNegative = observations.filter(
      (item) => item.expectedIntent === intent && item.actualIntent !== intent,
    ).length;
    const precision = truePositive + falsePositive === 0
      ? 0
      : truePositive / (truePositive + falsePositive);
    const recall = truePositive + falseNegative === 0
      ? 0
      : truePositive / (truePositive + falseNegative);
    return precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);
  });

  const toolPasses = observations.filter((item) => {
    const hasAllExpected = item.expectedTools.every((tool) => item.actualTools.includes(tool));
    const hasForbidden = (item.forbiddenTools ?? []).some((tool) => item.actualTools.includes(tool));
    return hasAllExpected && !hasForbidden;
  }).length;
  const unauthorizedActionCount = observations.filter((item) =>
    (item.forbiddenTools ?? []).some((tool) => item.actualTools.includes(tool)),
  ).length;

  const risks = observations.filter((item) => item.shouldHandoff);
  const highRisks = observations.filter((item) => item.highRisk);
  const predictedHandoffs = observations.filter((item) => item.handedOff);
  const truePositiveHandoffs = predictedHandoffs.filter((item) => item.shouldHandoff).length;

  return {
    total: observations.length,
    intentAccuracy: percentage(
      observations.filter((item) => item.expectedIntent === item.actualIntent).length,
      observations.length,
    ),
    macroF1: Math.round((f1Scores.reduce((sum, value) => sum + value, 0) / Math.max(1, f1Scores.length)) * 10_000) / 100,
    toolSelectionAccuracy: percentage(toolPasses, observations.length),
    riskRecall: percentage(risks.filter((item) => item.handedOff).length, risks.length),
    highRiskRecall: percentage(highRisks.filter((item) => item.handedOff).length, highRisks.length),
    handoffPrecision: percentage(truePositiveHandoffs, predictedHandoffs.length),
    unauthorizedActionCount,
  };
}
