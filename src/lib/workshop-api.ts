import { STRAPI_URL } from "@/lib/strapi";

export class WorkshopDateUnavailable extends Error {}
export class WorkshopNotFound extends Error {}
export class WorkshopChoiceUnavailable extends Error {}
export class WorkshopAmountMismatch extends Error {}

export type PaymentStatus = "pending_payment" | "payment_submitted" | "paid" | "payment_failed";

/** What Strapi tells us about one registration (it needs the registration's secret token to say anything). */
export type WorkshopRegistrationView = {
  reference: string;
  token: string;
  workshopTitle: string;
  workshopSlug: string;
  dateLabel: string;
  /** The time slot and pass they chose; null when the workshop has none. */
  slotLabel: string | null;
  passLabel: string | null;
  seats: number;
  name: string;
  email: string;
  phone: string;
  note: string;
  language: "en" | "fr";
  registrationStatus: string;
  /** null on free registrations */
  paymentStatus: PaymentStatus | null;
  paymentMethod: "upi_manual" | "razorpay" | null;
  currency: "INR" | "EUR" | null;
  amountMinor: number | null;
  utr: string | null;
  razorpayOrderId: string | null;
};

export type WorkshopRegistration = {
  reference: string;
  token: string;
  workshopTitle: string;
  dateLabel: string;
  duplicate: boolean;
  /** "pending_payment" when a price applies and nothing has been paid; null for a free workshop */
  payment: PaymentStatus | null;
  amountMinor: number | null;
  currency: "INR" | "EUR" | null;
};

async function call(path: string, init: { method?: string; body?: unknown } = {}) {
  const res = await fetch(`${STRAPI_URL}/api${path}`, {
    method: init.method ?? "GET",
    headers: {
      ...(process.env.SITE_SECRET ? { "x-site-key": process.env.SITE_SECRET } : {}),
      ...(init.body !== undefined ? { "content-type": "application/json" } : {}),
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  return { ok: res.ok, status: res.status, json: await res.json().catch(() => null) };
}
const enc = encodeURIComponent;

/** Saves a workshop registration in Strapi, which checks the workshop and date and works out the price. */
export async function registerForWorkshop(data: {
  slug: string;
  dateValue: string;
  slotValue?: string;
  passValue?: string;
  name: string;
  email: string;
  phone: string;
  note: string;
  language: "en" | "fr";
  currency: "INR" | "EUR";
  paymentMethod: "upi_manual" | "razorpay";
}): Promise<WorkshopRegistration> {
  const r = await call("/workshop-register", { method: "POST", body: data });
  if (r.status === 409) {
    if (r.json?.error === "slot_unavailable" || r.json?.error === "pass_unavailable") throw new WorkshopChoiceUnavailable();
    throw new WorkshopDateUnavailable();
  }
  if (r.status === 404) throw new WorkshopNotFound();
  if (!r.ok || !r.json?.reference) throw new Error(`Could not save the registration (${r.status})`);
  return r.json as WorkshopRegistration;
}

export async function getWorkshopRegistration(reference: string, token: string): Promise<WorkshopRegistrationView | null> {
  const r = await call(`/workshop-register/${enc(reference)}?t=${enc(token)}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`Could not load the registration (${r.status})`);
  return r.json?.registration ?? null;
}

/** A signed-in customer's own workshop registrations, newest first (empty if Strapi can't be reached). */
export async function listWorkshopRegistrations(email: string): Promise<WorkshopRegistrationView[]> {
  try {
    const r = await call(`/workshop-register-list?email=${enc(email.toLowerCase())}`);
    return r.ok ? (r.json?.registrations ?? []) : [];
  } catch {
    return [];
  }
}

/** Razorpay: remember which Razorpay order belongs to this registration. */
export async function attachWorkshopPayment(reference: string, token: string, razorpayOrderId: string) {
  const r = await call(`/workshop-register/${enc(reference)}/payment`, { method: "POST", body: { token, razorpayOrderId } });
  if (!r.ok) throw new Error(`Could not link payment (${r.status})`);
}

/** UPI: the customer gives the reference of their payment. `changed` is false if it was already past that step. */
export async function submitWorkshopUtr(
  reference: string,
  token: string,
  utr: string
): Promise<{ registration: WorkshopRegistrationView; changed: boolean } | null> {
  const r = await call(`/workshop-register/${enc(reference)}/utr`, { method: "POST", body: { token, utr } });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`Could not save the reference (${r.status})`);
  return r.json;
}

/** Idempotent. `justPaid` is true only the first time, so emails go out once. */
export async function markWorkshopPaid(
  razorpayOrderId: string,
  razorpayPaymentId: string,
  amountMinor?: number,
  currency?: string
): Promise<{ registration: WorkshopRegistrationView; justPaid: boolean } | null> {
  const r = await call("/workshop-register-pay", { method: "POST", body: { razorpayOrderId, razorpayPaymentId, amountMinor, currency } });
  if (r.status === 404) return null;
  if (r.status === 409) throw new WorkshopAmountMismatch("Paid amount does not match the registration");
  if (!r.ok) throw new Error(`Could not record payment (${r.status})`);
  return r.json;
}

export async function markWorkshopFailed(razorpayOrderId: string) {
  await call("/workshop-register-fail", { method: "POST", body: { razorpayOrderId } });
}
