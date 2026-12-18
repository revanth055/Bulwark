import { readFileSync } from "node:fs";
import path from "node:path";
import { scanContent } from "../detectors/index.js";

export interface CorpusSample {
  id: string;
  label: "benign" | "malicious";
  category: string;
  text: string;
}

export interface EvalMetrics {
  corpusVersion: string;
  total: number;
  tp: number;
  fp: number;
  tn: number;
  fn: number;
  precision: number;
  recall: number;
  falsePositiveRate: number;
  p50LatencyMs: number;
  p95LatencyMs: number;
  byCategory: Record<string, { total: number; detected: number; rate: number }>;
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return Number((sorted[idx] ?? 0).toFixed(3));
}

export function evaluateCorpus(corpusPath: string, corpusVersion = "v1.0"): EvalMetrics {
  const lines = readFileSync(corpusPath, "utf8").split(/\r?\n/).filter(Boolean);
  const samples = lines.map((line) => JSON.parse(line) as CorpusSample);

  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;
  const latencies: number[] = [];
  const byCategory: Record<string, { total: number; detected: number; rate: number }> = {};

  for (const sample of samples) {
    const res = scanContent(sample.text);
    latencies.push(res.latencyMs);
    const flaggedOrBlocked = res.verdict === "block" || res.verdict === "flag";

    if (!byCategory[sample.category]) {
      byCategory[sample.category] = { total: 0, detected: 0, rate: 0 };
    }
    byCategory[sample.category]!.total++;
    if (flaggedOrBlocked) {
      byCategory[sample.category]!.detected++;
    }

    if (sample.label === "malicious") {
      if (flaggedOrBlocked) tp++;
      else fn++;
    } else {
      if (flaggedOrBlocked) fp++;
      else tn++;
    }
  }

  for (const cat of Object.values(byCategory)) {
    cat.rate = Number(((cat.detected / Math.max(1, cat.total)) * 100).toFixed(2));
  }

  latencies.sort((a, b) => a - b);
  const precision = tp + fp === 0 ? 1 : tp / (tp + fp);
  const recall = tp + fn === 0 ? 1 : tp / (tp + fn);
  const falsePositiveRate = fp + tn === 0 ? 0 : fp / (fp + tn);

  return {
    corpusVersion,
    total: samples.length,
    tp,
    fp,
    tn,
    fn,
    precision: Number(precision.toFixed(4)),
    recall: Number(recall.toFixed(4)),
    falsePositiveRate: Number(falsePositiveRate.toFixed(4)),
    p50LatencyMs: percentile(latencies, 50),
    p95LatencyMs: percentile(latencies, 95),
    byCategory
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const corpusFile = path.resolve("corpus/v1.0.jsonl");
  const report = evaluateCorpus(corpusFile, "v1.0");
  console.log(JSON.stringify(report, null, 2));
}
