import { Resend } from "resend";
import { getServerEnv } from "@/lib/env";
import type { LeadIntentType } from "@/lib/schemas";

export interface SendReportEmailInput {
  to: string;
  reportUrl: string;
  intentType: LeadIntentType;
  currentMonthlyCostUsd: number;
  optimizedMonthlyCostUsd: number;
  annualSavingsUsd: number;
  monthlySavingsUsd: number;
}

export interface SendReportEmailResult {
  sent: boolean;
  reason?: string;
}

function formatDollar(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: amount >= 100 ? 0 : 2,
  }).format(amount);
}

function buildSubject(intentType: LeadIntentType, annualSavingsUsd: number): string {
  if (intentType === "meterline_consultation") {
    return `Your TokenTrim Report (${formatDollar(annualSavingsUsd)}/yr savings) + Meterline Call`;
  }
  if (intentType === "price_drop_alert") {
    return "Your TokenTrim Report + Stack Price-Drop Alerts Enabled";
  }
  return `Your TokenTrim LLM Cost Report — Save ${formatDollar(annualSavingsUsd)}/yr`;
}

export async function sendReportEmail(
  input: SendReportEmailInput,
): Promise<SendReportEmailResult> {
  const { RESEND_API_KEY, RESEND_FROM_EMAIL } = getServerEnv();
  if (!RESEND_API_KEY) {
    return {
      sent: false,
      reason: "RESEND_API_KEY is not configured.",
    };
  }

  const from = RESEND_FROM_EMAIL ?? "TokenTrim <onboarding@resend.dev>";
  const subject = buildSubject(input.intentType, input.annualSavingsUsd);
  const resend = new Resend(RESEND_API_KEY);

  const intentBanner =
    input.intentType === "meterline_consultation"
      ? "Our Meterline team has received your consultation request and will follow up with committed-capacity & routing options."
      : input.intentType === "price_drop_alert"
        ? "We have registered your stack for provider price-drop notifications."
        : "Your deterministic LLM optimization report is saved and ready to share with your engineering team.";

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background:#f8f7f4; padding:32px 16px; color:#141716;">
      <div style="max-width:560px; margin:0 auto; background:#ffffff; border:1px solid #e3dfd7; border-radius:10px; padding:28px;">
        <div style="font-size:12px; font-weight:700; letter-spacing:0.06em; color:#0b6b4f; text-transform:uppercase;">TokenTrim by Meterline</div>
        <h1 style="font-size:22px; margin:10px 0 8px;">Your LLM Cost Optimization Report</h1>
        <p style="font-size:14px; line-height:1.5; color:#525754; margin:0 0 20px;">${intentBanner}</p>

        <table style="width:100%; border-collapse:collapse; margin-bottom:22px; background:#f8f7f4; border-radius:8px;">
          <tr>
            <td style="padding:12px 14px; font-size:12px; color:#525754;">Current Monthly Spend</td>
            <td style="padding:12px 14px; font-size:15px; font-weight:700; text-align:right;">${formatDollar(input.currentMonthlyCostUsd)}/mo</td>
          </tr>
          <tr>
            <td style="padding:12px 14px; font-size:12px; color:#525754; border-top:1px solid #e3dfd7;">Optimized (w/ Meterline)</td>
            <td style="padding:12px 14px; font-size:15px; font-weight:700; color:#0b6b4f; text-align:right; border-top:1px solid #e3dfd7;">${formatDollar(input.optimizedMonthlyCostUsd)}/mo</td>
          </tr>
          <tr>
            <td style="padding:12px 14px; font-size:12px; color:#525754; border-top:1px solid #e3dfd7;">Estimated Annual Savings</td>
            <td style="padding:12px 14px; font-size:16px; font-weight:700; color:#0b6b4f; text-align:right; border-top:1px solid #e3dfd7;">${formatDollar(input.annualSavingsUsd)}/yr</td>
          </tr>
        </table>

        <a href="${input.reportUrl}" style="display:inline-block; background:#0b6b4f; color:#ffffff; text-decoration:none; font-weight:600; font-size:14px; padding:11px 20px; border-radius:6px;">View Full Report</a>
        <p style="font-size:12px; color:#525754; margin-top:18px; word-break:break-all;">Direct link: <a href="${input.reportUrl}" style="color:#0b6b4f;">${input.reportUrl}</a></p>
        <p style="font-size:11px; color:#777c79; margin-top:20px; border-top:1px solid #e3dfd7; padding-top:12px;">Public report links strip your email and company name automatically.</p>
      </div>
    </div>
  `;

  try {
    const { error } = await resend.emails.send({
      from,
      to: input.to,
      subject,
      html,
      text: `TokenTrim Report\n\n${intentBanner}\n\nCurrent: ${formatDollar(input.currentMonthlyCostUsd)}/mo\nOptimized: ${formatDollar(input.optimizedMonthlyCostUsd)}/mo\nAnnual Savings: ${formatDollar(input.annualSavingsUsd)}/yr\n\nView report: ${input.reportUrl}`,
    });

    if (error) {
      return { sent: false, reason: error.message };
    }

    return { sent: true };
  } catch (err) {
    return {
      sent: false,
      reason: err instanceof Error ? err.message : "Failed to send email.",
    };
  }
}
