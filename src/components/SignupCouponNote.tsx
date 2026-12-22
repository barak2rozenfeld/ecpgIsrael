"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { PublicCoupon } from "@/lib/coupons";

export default function SignupCouponNote() {
  const params = useSearchParams();
  const [coupon, setCoupon] = useState<PublicCoupon | null>(null);

  useEffect(() => {
    const fromUrl = params.get("coupon") ?? "";
    let fromStore = "";
    try {
      fromStore = sessionStorage.getItem("coupon") ?? "";
    } catch {
      /* ignore */
    }
    const next = fromUrl || fromStore;
    if (!next) return;
    fetch("/api/coupons/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: next }),
    })
      .then((res) => res.json())
      .then((data: { coupon?: PublicCoupon }) => {
        if (data.coupon) setCoupon(data.coupon);
      })
      .catch(() => {
        /* ignore */
      });
  }, [params]);

  if (!coupon) return null;

  return (
    <p
      role="status"
      className="mx-auto mb-4 max-w-md rounded-xl bg-emerald-50 px-4 py-3 text-center text-sm font-semibold text-emerald-800"
    >
      קוד {coupon.code} נקלט. {coupon.summary} ההטבה תופעל בקופה כשהתשלום יחובר.
    </p>
  );
}
