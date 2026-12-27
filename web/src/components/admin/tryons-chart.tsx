"use client";

import { DailyChart } from "@/components/charts/daily-bar-chart";
import type { AdminStats } from "@/lib/api/admin";
import { number } from "./format";

/** Try-ons started per day across all accounts; each day's finished and failed in the tooltip. */
export function TryOnsChart({ days }: { days: AdminStats["daily_tryons"] }) {
  return (
    <DailyChart
      title="Try-ons per day"
      days={days}
      value={(d) => d.tryons}
      detail={(d) => [
        `${number.format(d.tryons)} started`,
        `${number.format(d.done)} done`,
        `${number.format(d.failed)} failed`,
      ]}
    />
  );
}
