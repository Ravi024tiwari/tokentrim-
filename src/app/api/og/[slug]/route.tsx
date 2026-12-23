import { ImageResponse } from "next/og";
import { getPublicReportBySlug } from "@/lib/reports/repository";

function fmtUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: amount >= 100 ? 0 : 2,
  }).format(amount);
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;

  let stored = null;
  try {
    stored = await getPublicReportBySlug(slug);
  } catch {
    stored = null;
  }

  const results = stored?.results;
  const annualSavings = results
    ? fmtUsd(results.totalAnnualSavingsWithMeterlineUsd)
    : "$0";
  const monthlySavings = results
    ? fmtUsd(results.totalMonthlySavingsWithMeterlineUsd)
    : "$0";
  const currentMonthly = results ? fmtUsd(results.currentMonthlyCostUsd) : "$0";
  const optimizedMonthly = results
    ? fmtUsd(results.optimizedMonthlyCostWithMeterlineUsd)
    : "$0";
  const cutPct = results
    ? `${results.totalSavingsPctWithMeterline.toFixed(0)}%`
    : "0%";
  const workloadCount = results ? results.workloads.length : 0;

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#f8f7f4",
          padding: "54px 64px",
          color: "#141716",
          fontFamily: "sans-serif",
          border: "12px solid #0b6b4f",
        }}
      >
        {/* Top Row */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "10px",
                backgroundColor: "#0b6b4f",
                color: "#ffffff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 800,
                fontSize: "20px",
              }}
            >
              TT
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "26px", fontWeight: 800 }}>
                TokenTrim
              </span>
              <span style={{ fontSize: "15px", color: "#525754" }}>
                Deterministic LLM Cost Audit · by Meterline
              </span>
            </div>
          </div>

          <div
            style={{
              backgroundColor: "#e6f2ed",
              color: "#09533d",
              border: "2px solid #99d5bf",
              borderRadius: "999px",
              padding: "10px 20px",
              fontSize: "18px",
              fontWeight: 700,
            }}
          >
            {workloadCount} Workload{workloadCount === 1 ? "" : "s"} Analyzed
          </div>
        </div>

        {/* Center Hero Savings Figure */}
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          <span
            style={{
              fontSize: "20px",
              fontWeight: 700,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: "#0b6b4f",
            }}
          >
            {results?.alreadyEfficientOrLowSavings
              ? "Stack Cost Health Check"
              : "Estimated Annual LLM API Savings"}
          </span>
          <div
            style={{
              display: "flex",
              alignItems: "baseline",
              gap: "24px",
            }}
          >
            <span
              style={{
                fontSize: "88px",
                fontWeight: 800,
                letterSpacing: "-0.03em",
                color: "#0b6b4f",
              }}
            >
              {annualSavings}/yr
            </span>
            <span
              style={{
                fontSize: "34px",
                fontWeight: 700,
                color: "#141716",
              }}
            >
              ({cutPct} reduction)
            </span>
          </div>
          <span style={{ fontSize: "24px", color: "#525754" }}>
            Saves {monthlySavings}/mo across model tiers, prompt caching, batching, and committed capacity.
          </span>
        </div>

        {/* Bottom Comparison Cards */}
        <div style={{ display: "flex", gap: "24px" }}>
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              backgroundColor: "#ffffff",
              border: "2px solid #e3dfd7",
              borderRadius: "14px",
              padding: "22px 26px",
            }}
          >
            <span style={{ fontSize: "16px", color: "#525754" }}>
              Current Monthly Spend
            </span>
            <span style={{ fontSize: "36px", fontWeight: 800, marginTop: "4px" }}>
              {currentMonthly}/mo
            </span>
          </div>

          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              backgroundColor: "#0b6b4f",
              color: "#ffffff",
              borderRadius: "14px",
              padding: "22px 26px",
            }}
          >
            <span style={{ fontSize: "16px", color: "#d1fae5" }}>
              Optimized Monthly Spend (w/ Meterline)
            </span>
            <span style={{ fontSize: "36px", fontWeight: 800, marginTop: "4px" }}>
              {optimizedMonthly}/mo
            </span>
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
    },
  );
}
