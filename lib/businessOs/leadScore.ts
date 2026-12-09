/**
 * Transparent heuristic lead prioritization for website enquiries.
 * Adapted from Engine 03 scoring ideas — form/contact signals only
 * (no visitor SDK required). Not proof of purchase intent.
 */

export type LeadScoreBand = "high" | "medium" | "low";

export type LeadScoreInput = {
  hasName?: boolean;
  hasEmail?: boolean;
  hasPhone?: boolean;
  messageLength?: number;
  source?: string;
};

export type LeadScoreResult = {
  score: number;
  band: LeadScoreBand;
  reasons: string[];
  suggestedPriority: "low" | "normal" | "high" | "urgent";
  suggestedStage: "new" | "qualified";
};

export function scoreWebsiteEnquiry(input: LeadScoreInput): LeadScoreResult {
  let score = 8; // baseline for any form submit
  const reasons: string[] = ["Website enquiry received"];

  if (input.hasEmail) {
    score += 22;
    reasons.push("+22 email provided");
  }
  if (input.hasPhone) {
    score += 18;
    reasons.push("+18 phone provided");
  }
  if (input.hasName) {
    score += 8;
    reasons.push("+8 name provided");
  }

  const len = Math.max(0, Number(input.messageLength) || 0);
  if (len >= 200) {
    score += 20;
    reasons.push("+20 detailed message");
  } else if (len >= 80) {
    score += 14;
    reasons.push("+14 substantive message");
  } else if (len >= 20) {
    score += 8;
    reasons.push("+8 short message");
  }

  const src = (input.source || "").toLowerCase();
  if (src.includes("website") || src.includes("instagram") || src === "handle") {
    score += 6;
    reasons.push("+6 primary channel source");
  }

  // Both email and phone = easier follow-up
  if (input.hasEmail && input.hasPhone) {
    score += 10;
    reasons.push("+10 dual contact methods");
  }

  score = Math.max(0, Math.min(100, Math.round(score)));

  const band: LeadScoreBand =
    score >= 70 ? "high" : score >= 40 ? "medium" : "low";

  const suggestedPriority =
    band === "high" ? "urgent" : band === "medium" ? "high" : "normal";

  // High-signal enquiries can start as qualified for sales focus
  const suggestedStage = band === "high" ? "qualified" : "new";

  return { score, band, reasons, suggestedPriority, suggestedStage };
}

export function scoreBandColor(band: LeadScoreBand): string {
  if (band === "high") return "#34d399";
  if (band === "medium") return "#fbbf24";
  return "#9ca3af";
}
