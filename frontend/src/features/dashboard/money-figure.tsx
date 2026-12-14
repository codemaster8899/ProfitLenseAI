import { useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

import { formatMoney } from "@/lib/format";
import { decimalToNumber } from "@/lib/numbers";

export function MoneyFigure({
  amount,
  currency,
  language,
}: {
  amount: string | null;
  currency: string;
  language: string;
}) {
  const reduced = useReducedMotion();
  const target = decimalToNumber(amount);
  const [shown, setShown] = useState(target ?? 0);
  const shownRef = useRef(shown);

  useEffect(() => {
    if (target === null || reduced) return;
    const start = shownRef.current;
    const began = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - began) / 450);
      setShown(start + (target - start) * (1 - (1 - progress) ** 3));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, reduced]);

  useEffect(() => {
    shownRef.current = shown;
  }, [shown]);

  if (amount === null || target === null) return <span>—</span>;
  const value = reduced ? target : shown;
  return <span className="money">{formatMoney(value.toFixed(2), currency, language)}</span>;
}
