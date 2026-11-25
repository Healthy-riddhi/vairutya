import { notifyAddress, sendEmail, type Mail } from "@/lib/brevo";
import { button, esc, layout, p, rows } from "@/lib/email-templates";
import { siteUrl } from "@/lib/brevo";

const MUTED = "#6b6b63";

type Reg = {
  reference: string;
  workshopTitle: string;
  dateLabel: string;
  name: string;
  email: string;
  phone: string;
  note: string;
  language: "en" | "fr";
};

/** To you: someone registered. */
function toTeam(r: Reg): Mail {
  return {
    to: { email: notifyAddress() },
    replyTo: { email: r.email, name: r.name },
    subject: `New workshop registration: ${r.workshopTitle}, ${r.dateLabel}`,
    html: layout(
      "New workshop registration",
      rows([
        ["Workshop", r.workshopTitle],
        ["Date", r.dateLabel],
        ["Name", r.name],
        ["Email", r.email],
        ["Mobile", r.phone],
        ...(r.note ? ([["Note", r.note]] as [string, string][]) : []),
        ["Reference", r.reference],
      ]) +
        p(`<span style="font-size:14px;color:${MUTED};">It is saved in Strapi under <strong>Workshop Registration</strong>. Set <strong>registrationStatus</strong> to <strong>confirmed</strong> when you have confirmed their seat. Reply to this email to answer ${esc(r.name)} directly.</span>`),
      `${r.name} registered for ${r.workshopTitle} on ${r.dateLabel}.`
    ),
    text: `New workshop registration ${r.reference}\n${r.workshopTitle}, ${r.dateLabel}\n${r.name} <${r.email}> ${r.phone}${r.note ? `\nNote: ${r.note}` : ""}\n\nSaved in Strapi under Workshop Registration. Set registrationStatus to confirmed when you have confirmed their seat.`,
  };
}

/** To the customer: we got it. */
function toCustomer(r: Reg): Mail {
  const fr = r.language === "fr";
  const first = r.name.trim().split(/\s+/)[0] || "";
  const hi = fr ? (first ? `Bonjour ${first},` : "Bonjour,") : `Hi ${first || "there"},`;
  const line = fr
    ? `Merci de votre inscription à <strong>${esc(r.workshopTitle)}</strong> le <strong>${esc(r.dateLabel)}</strong>. Nous confirmons votre place par e-mail très prochainement.`
    : `Thank you for registering for <strong>${esc(r.workshopTitle)}</strong> on <strong>${esc(r.dateLabel)}</strong>. We’ll confirm your seat by email very shortly.`;
  const ref = fr ? `Votre référence : ${r.reference}` : `Your reference: ${r.reference}`;
  const bye = fr ? "Avec bienveillance,<br>Vairutya" : "With care,<br>Vairutya";
  const cta = fr ? "Découvrir Vairutya" : "Visit Vairutya";
  return {
    to: { email: r.email, name: r.name },
    subject: fr ? `Nous avons bien reçu votre inscription (${r.reference})` : `We’ve received your registration (${r.reference})`,
    html: layout(
      fr ? "Merci, nous avons bien reçu votre inscription" : "Thank you, we’ve received your registration",
      p(esc(hi)) + p(line) + p(`<span style="font-size:14px;color:${MUTED};">${esc(ref)}</span>`) + button(siteUrl(), cta) + p(bye)
    ),
    text: `${hi}\n\n${fr ? "Inscription" : "Registration"}: ${r.workshopTitle}, ${r.dateLabel}\n${ref}\n\n${fr ? "Avec bienveillance,\nVairutya" : "With care,\nVairutya"}`,
  };
}

/** Best effort: the registration is already saved in Strapi, so a failed email never loses it. */
export async function sendWorkshopRegistrationEmails(r: Reg) {
  for (const m of [toTeam(r), toCustomer(r)]) {
    try {
      await sendEmail(m);
    } catch (err) {
      console.error(`[workshop] registration ${r.reference} email failed (it is saved in Strapi):`, err);
    }
  }
}
