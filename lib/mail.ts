// Sending email through Mailgun (mg.timelinethat.com, the same domain the old app used). Server-side only.

const DOMAIN = process.env.MAILGUN_DOMAIN || "mg.timelinethat.com";
const FROM = process.env.MAILGUN_FROM || "Timeline That <hello@mg.timelinethat.com>";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** A simple branded email: heading, paragraphs, one button. Text is escaped. */
export function emailHtml(opts: { heading: string; paragraphs: string[]; button?: { label: string; url: string }; footer?: string }) {
  const ps = opts.paragraphs.map((p) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.55;color:#3a3530">${esc(p)}</p>`).join("");
  const btn = opts.button
    ? `<p style="margin:22px 0"><a href="${esc(opts.button.url)}" style="display:inline-block;background:#F27B35;color:#1A0F06;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:99px;font-size:15px">${esc(opts.button.label)}</a></p>`
    : "";
  return `<!DOCTYPE html><html><body style="margin:0;background:#FAF6EF;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif">
<div style="max-width:520px;margin:0 auto;padding:32px 24px">
<p style="font-family:Georgia,serif;font-size:20px;margin:0 0 24px;color:#0D1828">timeline<span style="color:#F27B35">that</span></p>
<h1 style="font-family:Georgia,serif;font-weight:400;font-size:26px;margin:0 0 16px;color:#211C17">${esc(opts.heading)}</h1>
${ps}${btn}
<p style="margin:28px 0 0;font-size:13px;color:#8a8178">${esc(opts.footer ?? "You're getting this because of your account on timelinethat.com.")}</p>
</div></body></html>`;
}

/** Send one email. Returns false (and logs) instead of throwing, so a mail problem never breaks the action that triggered it. */
export async function sendMail(msg: { to: string; subject: string; text: string; html: string }): Promise<boolean> {
  const key = process.env.MAILGUN_API_KEY;
  if (!key) {
    console.warn("MAILGUN_API_KEY not set; email not sent:", msg.subject);
    return false;
  }
  const form = new URLSearchParams({ from: FROM, to: msg.to, subject: msg.subject, text: msg.text, html: msg.html });
  // MAILGUN_TEST_MODE=1: Mailgun accepts and logs the message but does not deliver it (for local testing).
  if (process.env.MAILGUN_TEST_MODE === "1") form.set("o:testmode", "yes");
  try {
    const res = await fetch(`https://api.mailgun.net/v3/${DOMAIN}/messages`, {
      method: "POST",
      headers: { Authorization: "Basic " + Buffer.from("api:" + key).toString("base64") },
      body: form,
    });
    if (!res.ok) {
      console.error("mailgun send failed", res.status, await res.text());
      return false;
    }
    return true;
  } catch (err) {
    console.error("mailgun send failed", err);
    return false;
  }
}
