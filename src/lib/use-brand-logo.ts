"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PlanFeatures } from "@/components/ReportPlanTools";

/**
 * The account logo, and a way to wait for it. A file that is made before the
 * logo arrived would be made without it.
 */
export function useBrandLogo() {
  const [brandLogo, setBrandLogo] = useState<string | null>(null);
  const request = useRef<Promise<void> | null>(null);

  useEffect(() => {
    request.current = fetch("/api/account/plan")
      .then((res) => (res.ok ? res.json() : null))
      .then((plan: PlanFeatures | null) => {
        setBrandLogo(plan?.brandLogo ?? null);
      })
      .catch(() => setBrandLogo(null));
  }, []);

  /** Resolves after the logo arrived and the screen was drawn with it. */
  const logoReady = useCallback(async () => {
    await request.current;
    await new Promise((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(resolve));
    });
  }, []);

  return { brandLogo, logoReady };
}
