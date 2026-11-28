import { notifyAddress, sendEmail, siteUrl, type Mail } from "@/lib/brevo";
import { button, esc, layout, p, rows } from "@/lib/email-templates";
import { formatMinor } from "@/lib/money";

const MUTED = "#6b6b63";

type Reg = {
  reference: string;
  token?: string;
  workshopTitle: string;
  dateLabel: string;
  passLabel?: string | null;
  seats?: number | null;
  name: string;
  email: string;
  phone: string;
  note: string;
  language: "en" | "fr";
  amountMinor?: number | null;
  currency?: "INR" | "EUR" | null;
};

const money = (r: Reg) => (r.amountMinor && r.currency ? formatMinor(r.amountMinor, r.currency) : "");
/** "Duo pass (2 seats)", or empty when the workshop has no passes. */
const passText = (r: Reg) => {
  if (!r.passLabel) return "";
  const n = r.seats && r.seats > 0 ? r.seats : 1;
  return r.language === "fr" ? `${r.passLabel} (${n} ${n > 1 ? "places" : "place"})` : `${r.passLabel} (${n} ${n > 1 ? "seats" : "seat"})`;
};
const hiLine = (r: Reg) => {
  const first = r.name.trim().split(/\s+/)[0] || "";
  return r.language === "fr" ? (first ? `Bonjour ${first},` : "Bonjour,") : `Hi ${first || "there"},`;
};
const bye = (r: Reg) => (r.language === "fr" ? "Avec bienveillance,<br>Vairutya" : "With care,<br>Vairutya");
const byeText = (r: Reg) => (r.language === "fr" ? "Avec bienveillance,\nVairutya" : "With care,\nVairutya");
const statusUrl = (r: Reg) =>
  `${siteUrl()}${r.language === "fr" ? "/fr" : ""}/workshop-registration/confirmed?ref=${encodeURIComponent(r.reference)}&t=${encodeURIComponent(r.token ?? "")}`;
const details = (r: Reg): [string, string][] => [
  ["Workshop", r.workshopTitle],
  ["Date & time", r.dateLabel],
  ...(r.passLabel ? ([["Pass", passText(r)]] as [string, string][]) : []),
  ["Name", r.name],
  ["Email", r.email],
  ["Mobile", r.phone],
  ...(r.note ? ([["Note", r.note]] as [string, string][]) : []),
  ["Reference", r.reference],
];

/** To you, free workshops: someone registered. */
function toTeam(r: Reg): Mail {
  return {
    to: { email: notifyAddress() },
    replyTo: { email: r.email, name: r.name },
    subject: `New workshop registration: ${r.workshopTitle}, ${r.dateLabel}`,
    html: layout(
      "New workshop registration",
      rows(details(r)) +
        p(`<span style="font-size:14px;color:${MUTED};">It is saved in Strapi under <strong>Workshop Registration</strong>. Set <strong>registrationStatus</strong> to <strong>confirmed</strong> when you have confirmed their seat. Reply to this email to answer ${esc(r.name)} directly.</span>`),
      `${r.name} registered for ${r.workshopTitle} on ${r.dateLabel}.`
    ),
    text: `New workshop registration ${r.reference}\n${r.workshopTitle}, ${r.dateLabel}\n${r.name} <${r.email}> ${r.phone}${r.note ? `\nNote: ${r.note}` : ""}\n\nSaved in Strapi under Workshop Registration. Set registrationStatus to confirmed when you have confirmed their seat.`,
  };
}

/** To the customer, free workshops: we got it. */
function toCustomer(r: Reg): Mail {
  const fr = r.language === "fr";
  const line = fr
    ? `Merci de votre inscription à <strong>${esc(r.workshopTitle)}</strong> le <strong>${esc(r.dateLabel)}</strong>. Nous confirmons votre place par e-mail très prochainement.`
    : `Thank you for registering for <strong>${esc(r.workshopTitle)}</strong> on <strong>${esc(r.dateLabel)}</strong>. We’ll confirm your seat by email very shortly.`;
  const ref = fr ? `Votre référence : ${r.reference}` : `Your reference: ${r.reference}`;
  return {
    to: { email: r.email, name: r.name },
    subject: fr ? `Nous avons bien reçu votre inscription (${r.reference})` : `We’ve received your registration (${r.reference})`,
    html: layout(
      fr ? "Merci, nous avons bien reçu votre inscription" : "Thank you, we’ve received your registration",
      p(esc(hiLine(r))) + p(line) + p(`<span style="font-size:14px;color:${MUTED};">${esc(ref)}</span>`) + button(siteUrl(), fr ? "Découvrir Vairutya" : "Visit Vairutya") + p(bye(r))
    ),
    text: `${hiLine(r)}\n\n${fr ? "Inscription" : "Registration"}: ${r.workshopTitle}, ${r.dateLabel}\n${ref}\n\n${byeText(r)}`,
  };
}

/** To you, UPI: a payment is waiting to be checked. */
function toVerify(r: Reg, utr: string): Mail {
  return {
    to: { email: notifyAddress() },
    replyTo: { email: r.email, name: r.name },
    subject: `Payment to verify: workshop ${r.reference}, ${money(r)}`,
    html: layout(
      `Payment to verify: ${r.reference}`,
      rows([["Expected amount", money(r)], ["UPI reference", utr], ...details(r)]) +
        p(`<span style="font-size:14px;color:${MUTED};">Check your bank or UPI app for a payment of exactly <strong>${esc(money(r))}</strong> with this reference. If it is there, open the registration in Strapi (Workshop Registration) and set <strong>Payment status</strong> to <strong>paid</strong>; ${esc(r.name)} is emailed automatically.</span>`),
      `${r.name} says they paid ${money(r)} for ${r.workshopTitle}. Please verify.`
    ),
    text: `Payment to verify: workshop ${r.reference}\nExpected: ${money(r)}\nUPI reference: ${utr}\n${r.workshopTitle}, ${r.dateLabel}\n${r.name} <${r.email}> ${r.phone}\n\nCheck your bank or UPI app, then set Payment status to "paid" in Strapi (Workshop Registration).`,
  };
}

/** To the customer, UPI: we got their reference and are checking it. */
function verifying(r: Reg, utr: string): Mail {
  const fr = r.language === "fr";
  const line = fr
    ? `Nous avons bien reçu votre référence de paiement <strong>${esc(utr)}</strong> pour <strong>${esc(r.workshopTitle)}</strong> le <strong>${esc(r.dateLabel)}</strong> (${esc(money(r))}). Nous la vérifions et vous écrirons dès que le paiement sera confirmé.`
    : `We’ve received your payment reference <strong>${esc(utr)}</strong> for <strong>${esc(r.workshopTitle)}</strong> on <strong>${esc(r.dateLabel)}</strong> (${esc(money(r))}). We’re checking it and will email you as soon as the payment is confirmed.`;
  const cta = fr ? "Voir mon inscription" : "View my registration";
  return {
    to: { email: r.email, name: r.name },
    subject: fr ? `Nous vérifions votre paiement (${r.reference})` : `We’re verifying your payment (${r.reference})`,
    html: layout(fr ? "Merci, nous vérifions votre paiement" : "Thank you, we’re verifying your payment", p(esc(hiLine(r))) + p(line) + (passText(r) ? p(esc(passText(r))) : "") + button(statusUrl(r), cta) + p(bye(r))),
    text: `${hiLine(r)}\n\n${r.reference} / ${utr}\n\n${cta}: ${statusUrl(r)}\n\n${byeText(r)}`,
  };
}

/** To the customer, Razorpay only (for UPI, Strapi sends this when you mark the payment paid). */
function paidCustomer(r: Reg): Mail {
  const fr = r.language === "fr";
  const line = fr
    ? `Nous avons bien reçu votre paiement de ${money(r)} pour l’atelier « ${r.workshopTitle} » du :`
    : `We’ve received your payment of ${money(r)} for “${r.workshopTitle}” on:`;
  const next = fr
    ? "Votre place est enregistrée. Nous vous écrirons si nous avons besoin de quoi que ce soit avant la séance."
    : "Your seat is registered. We’ll email you if we need anything before the session.";
  const cta = fr ? "Voir mon inscription" : "View my registration";
  return {
    to: { email: r.email, name: r.name },
    subject: fr ? `Paiement reçu pour votre atelier (${r.reference})` : `Payment received for your workshop (${r.reference})`,
    html: layout(
      fr ? "Merci, nous avons bien reçu votre paiement" : "Thank you, we’ve received your payment",
      p(esc(hiLine(r))) + p(esc(line)) + p(`<strong style="color:#003b43;">${esc(r.dateLabel)}</strong>`) + (passText(r) ? p(esc(passText(r))) : "") + p(esc(next)) + button(statusUrl(r), cta) + p(bye(r))
    ),
    text: `${hiLine(r)}\n\n${line}\n${r.dateLabel}${passText(r) ? `\n${passText(r)}` : ""}\n\n${next}\n\n${cta}: ${statusUrl(r)}\n\n${byeText(r)}`,
  };
}

/** To you, Razorpay only: a paid registration. */
function paidOwner(r: Reg): Mail {
  return {
    to: { email: notifyAddress() },
    replyTo: { email: r.email, name: r.name },
    subject: `New paid workshop registration: ${r.workshopTitle}, ${r.dateLabel} (${money(r)})`,
    html: layout(
      "New paid workshop registration",
      rows([["Paid", money(r)], ...details(r)]) +
        p(`<span style="font-size:14px;color:${MUTED};">It is saved in Strapi under <strong>Workshop Registration</strong>. Set <strong>registrationStatus</strong> to <strong>confirmed</strong> when you have confirmed their seat.</span>`),
      `${r.name} paid ${money(r)} for ${r.workshopTitle}.`
    ),
    text: `New paid workshop registration ${r.reference}\nPaid: ${money(r)}\n${r.workshopTitle}, ${r.dateLabel}\n${r.name} <${r.email}> ${r.phone}\n\nSaved in Strapi under Workshop Registration.`,
  };
}

/** Best effort: the registration is already saved in Strapi, so a failed email never loses it. */
async function sendAll(label: string, mails: Mail[]) {
  for (const m of mails) {
    try {
      await sendEmail(m);
    } catch (err) {
      console.error(`[workshop] ${label} email failed (it is saved in Strapi):`, err);
    }
  }
}

export const sendWorkshopRegistrationEmails = (r: Reg) => sendAll(`registration ${r.reference}`, [toTeam(r), toCustomer(r)]);
export const sendWorkshopPaymentSubmitted = (r: Reg, utr: string) => sendAll(`payment reference for ${r.reference}`, [toVerify(r, utr), verifying(r, utr)]);
export const sendWorkshopPaidEmails = (r: Reg) => sendAll(`paid ${r.reference}`, [paidCustomer(r), paidOwner(r)]);
