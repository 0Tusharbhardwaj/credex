import { Resend } from "resend";
import { getServerConfig } from "@/lib/env";
import { formatExactCurrency } from "@/lib/utils";

export interface SendReportEmailResult {
  status: "sent" | "failed" | "not_configured";
  error?: string;
}

export async function sendReportEmail(params: {
  to: string;
  reportUrl: string;
  baselineMonthly: number;
  optimizedMonthly: number;
  monthlySavings: number;
  leadType: "consultation_interest" | "report_email" | "price_drop_alert";
}): Promise<SendReportEmailResult> {
  const cfg = getServerConfig();
  if (!cfg.hasEmail) {
    return {
      status: "not_configured",
      error: "Transactional email service (Resend) is not configured yet.",
    };
  }

  const resend = new Resend(cfg.resendApiKey);
  const annualSavings = params.monthlySavings * 12;

  const subject =
    params.leadType === "price_drop_alert"
      ? "Your TokenTrim LLM audit report (stack saved)"
      : params.monthlySavings >= 50
        ? `Your TokenTrim audit: save ${formatExactCurrency(params.monthlySavings)}/mo on LLM APIs`
        : "Your TokenTrim LLM cost audit report";

  const introText =
    params.leadType === "consultation_interest"
      ? "Thanks for requesting a consultation with Meterline. We've saved your interest along with your report link below."
      : params.leadType === "price_drop_alert"
        ? "We've logged your price-drop notification request. Note: automated price monitoring is planned, not yet live."
        : "Here is your shareable TokenTrim cost audit report and optimization breakdown.";

  const html = `
<!DOCTYPE html>
<html>
  <body style="margin:0;padding:24px;background:#F7F8F3;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#19251C;">
    <table role="presentation" width="100%" style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #DCE2D5;border-radius:12px;overflow:hidden;">
      <tr>
        <td style="padding:24px 28px;border-bottom:1px solid #E7ECE1;">
          <div style="font-size:16px;font-weight:700;letter-spacing:-0.02em;color:#19251C;">TokenTrim</div>
          <div style="font-size:12px;color:#547663;margin-top:2px;">Less spend. Same ambition.</div>
        </td>
      </tr>
      <tr>
        <td style="padding:28px;">
          <h1 style="margin:0 0 12px;font-size:22px;line-height:1.25;color:#19251C;">Your LLM Cost Audit</h1>
          <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#3F4D42;">${introText}</p>
          <table role="presentation" width="100%" style="background:#F7F8F3;border:1px solid #E2E7DC;border-radius:8px;padding:16px;margin-bottom:24px;">
            <tr>
              <td style="padding:4px 8px;">
                <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.06em;color:#547663;">Current spend</div>
                <div style="font-size:18px;font-weight:600;color:#19251C;">${formatExactCurrency(params.baselineMonthly)}/mo</div>
              </td>
              <td style="padding:4px 8px;">
                <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.06em;color:#547663;">Optimized</div>
                <div style="font-size:18px;font-weight:600;color:#19251C;">${formatExactCurrency(params.optimizedMonthly)}/mo</div>
              </td>
              <td style="padding:4px 8px;">
                <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.06em;color:#547663;">Est. annual savings</div>
                <div style="font-size:18px;font-weight:700;color:#2E5E24;">${formatExactCurrency(annualSavings)}</div>
              </td>
            </tr>
          </table>
          <a href="${params.reportUrl}" style="display:inline-block;background:#19251C;color:#C9F875;text-decoration:none;font-size:14px;font-weight:600;padding:12px 22px;border-radius:8px;">Open shareable report →</a>
          <p style="margin:20px 0 0;font-size:12px;color:#5F6D62;line-height:1.5;">
            Direct link: <a href="${params.reportUrl}" style="color:#547663;">${params.reportUrl}</a><br/>
            Public links strip email addresses and company names. All estimates are based on verified list pricing and task-tier benchmarks.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`.trim();

  try {
    const { error } = await resend.emails.send({
      from: cfg.emailFrom,
      to: [params.to],
      subject,
      html,
      text: `${introText}\n\nCurrent: ${formatExactCurrency(params.baselineMonthly)}/mo\nOptimized: ${formatExactCurrency(params.optimizedMonthly)}/mo\nAnnual savings: ${formatExactCurrency(annualSavings)}\n\nView your report: ${params.reportUrl}`,
    });

    if (error) {
      return {
        status: "failed",
        error: error.message || "Email provider rejected the message.",
      };
    }

    return { status: "sent" };
  } catch (err) {
    return {
      status: "failed",
      error: err instanceof Error ? err.message : "Failed to send email.",
    };
  }
}
