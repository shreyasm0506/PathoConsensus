export interface DiagnosisInput {
  diagnosis: string;
  confidence: number; // 1-5
}

export interface ConsensusResult {
  total_opinions: number;
  top_diagnosis: string | null;
  agreement_percent: number;   // share of pathologists who chose the top diagnosis
  weighted_percent: number;    // same, but weighted by each pathologist's confidence
  average_confidence: number;  // mean confidence (1-5) across all opinions
  level: "none" | "strong" | "moderate" | "split";
  is_tie: boolean;             // two or more diagnoses share the highest vote count
  tied_diagnoses: string[];
  verdict: string;             // one human-readable sentence for the UI / report
  breakdown: { diagnosis: string; votes: number; percent: number; avg_confidence: number }[];
}

// "Invasive Ductal Carcinoma." and "invasive ductal carcinoma" count as the same diagnosis
export const normalizeDiagnosis = (s: string) =>
  s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();

export function calculateConsensus(list: DiagnosisInput[]): ConsensusResult {
  const total = list.length;
  if (total === 0) {
    return {
      total_opinions: 0,
      top_diagnosis: null,
      agreement_percent: 0,
      weighted_percent: 0,
      average_confidence: 0,
      level: "none",
      is_tie: false,
      tied_diagnoses: [],
      verdict: "No opinions submitted yet.",
      breakdown: [],
    };
  }

  const groups = new Map<string, { label: string; votes: number; weight: number }>();
  let totalWeight = 0;
  for (const d of list) {
    const key = normalizeDiagnosis(d.diagnosis);
    const g = groups.get(key) ?? { label: d.diagnosis.trim(), votes: 0, weight: 0 };
    g.votes += 1;
    g.weight += d.confidence;
    totalWeight += d.confidence;
    groups.set(key, g);
  }

  // most votes first; confidence weight breaks ties in the ordering only
  const sorted = [...groups.values()].sort((a, b) => b.votes - a.votes || b.weight - a.weight);
  const top = sorted[0];
  const tied = sorted.filter((g) => g.votes === top.votes);
  const isTie = tied.length > 1;

  const agreement = Math.round((top.votes / total) * 100);
  const weighted = Math.round((top.weight / totalWeight) * 100);
  const avgConfidence = Math.round((totalWeight / total) * 10) / 10;

  // "strong" needs >=75% agreement AND at least 3 opinions; a tie is never a consensus
  let level: ConsensusResult["level"] = "split";
  if (!isTie && agreement >= 75 && total >= 3) level = "strong";
  else if (!isTie && agreement >= 50) level = "moderate";

  const count = `${top.votes} of ${total} pathologist${total === 1 ? "" : "s"} (${agreement}%)`;
  let verdict: string;
  if (isTie) {
    verdict = `No majority: ${tied.map((g) => g.label).join(" vs ")} are tied with ${top.votes} vote${top.votes === 1 ? "" : "s"} each.`;
  } else if (level === "strong") {
    verdict = `Strong consensus: ${top.label}, chosen by ${count}.`;
  } else if (level === "moderate") {
    verdict = `Majority opinion: ${top.label}, chosen by ${count}.`;
  } else {
    verdict = `No clear majority. Leading diagnosis: ${top.label}, chosen by ${count}.`;
  }
  if (total < 3) verdict += ` Provisional: only ${total} opinion${total === 1 ? "" : "s"} so far (3+ needed for a strong consensus).`;

  return {
    total_opinions: total,
    top_diagnosis: top.label,
    agreement_percent: agreement,
    weighted_percent: weighted,
    average_confidence: avgConfidence,
    level,
    is_tie: isTie,
    tied_diagnoses: isTie ? tied.map((g) => g.label) : [],
    verdict,
    breakdown: sorted.map((g) => ({
      diagnosis: g.label,
      votes: g.votes,
      percent: Math.round((g.votes / total) * 100),
      avg_confidence: Math.round((g.weight / g.votes) * 10) / 10,
    })),
  };
}
