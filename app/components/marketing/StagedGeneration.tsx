"use client";

import { useEffect, useState } from "react";

const BUSINESS_STAGES = [
  "Reading your profile",
  "Writing your pages",
  "Setting up bookings",
  "Building your catalogue",
  "Almost ready",
];

const PRO_STAGES = [
  "Reading your CV",
  "Mapping your career journey",
  "Writing your pages",
  "Setting up consultations",
  "Almost ready",
];

type Props = {
  active: boolean;
  variant?: "business" | "professional";
};

export function StagedGeneration({
  active,
  variant = "business",
}: Props) {
  const stages = variant === "professional" ? PRO_STAGES : BUSINESS_STAGES;
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!active) {
      setIndex(0);
      return;
    }
    const id = setInterval(() => {
      setIndex((i) => (i + 1) % stages.length);
    }, 1800);
    return () => clearInterval(id);
  }, [active, stages.length]);

  if (!active) return null;

  return (
    <div className="goke-staged" role="status" aria-live="polite">
      <ol className="goke-staged-list">
        {stages.map((label, i) => (
          <li
            key={label}
            className={
              i < index ? "done" : i === index ? "current" : "pending"
            }
          >
            <span className="goke-staged-dot" aria-hidden />
            {label}
            {i === index ? "…" : ""}
          </li>
        ))}
      </ol>
    </div>
  );
}
