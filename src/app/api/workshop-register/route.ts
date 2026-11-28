import { NextResponse } from "next/server";
import { bad, clean, clientIp, isEmail, rateLimited, readJson, tooMany } from "@/lib/api-utils";
import { WorkshopChoiceUnavailable, WorkshopDateUnavailable, WorkshopNotFound, attachWorkshopPayment, registerForWorkshop } from "@/lib/workshop-api";
import { sendWorkshopRegistrationEmails } from "@/lib/workshop-emails";
import { PaymentsNotConfigured, createRazorpayOrder, paymentsEnabled } from "@/lib/razorpay";
import { getBusinessDetails } from "@/lib/business";

/**
 * A workshop registration. It is saved in Strapi first (that is the source of truth: it checks the workshop and the
 * date are real and works out the price).
 *
 * If the workshop has a price (priceInr / priceEur in Strapi), the customer is sent straight to payment, exactly like
 * a consultation or an order, and the emails go out once they have paid. With no price it is a free registration and
 * the emails go out straight away.
 *
 * `mode` in the answer tells the browser what to do next: free | upi | razorpay | status.
 */
export async function POST(req: Request) {
  const body = await readJson(req);
  const slug = clean(body?.slug, 120);
  const dateValue = clean(body?.dateValue, 60);
  const slotValue = clean(body?.slotValue, 60);
  const passValue = clean(body?.passValue, 60);
  const name = clean(body?.name, 80);
  const phone = clean(body?.phone, 40);
  const note = clean(body?.note, 1000);
  const language: "en" | "fr" = body?.locale === "fr" ? "fr" : "en";
  if (!body || !slug || !dateValue || !name || !phone || !isEmail(body.email)) {
    return bad("Please choose a date and fill in your name, a valid email and your mobile number.");
  }

  if (rateLimited(`workshop:${clientIp(req)}`, 6, 10 * 60_000)) return tooMany();

  const manual = process.env.PAYMENT_MODE !== "razorpay"; // UPI, confirmed by hand in Strapi
  const currency = language === "fr" ? "EUR" : "INR";

  let saved;
  try {
    saved = await registerForWorkshop({
      slug, dateValue, slotValue, passValue, name, email: body.email, phone, note, language,
      currency,
      paymentMethod: manual ? "upi_manual" : "razorpay",
    });
  } catch (err) {
    if (err instanceof WorkshopDateUnavailable) {
      return NextResponse.json({ error: "That date is no longer available. Please choose another.", code: "date_unavailable" }, { status: 409 });
    }
    if (err instanceof WorkshopChoiceUnavailable) {
      return NextResponse.json({ error: "That time or pass is no longer available. Please choose again.", code: "choice_unavailable" }, { status: 409 });
    }
    if (err instanceof WorkshopNotFound) return bad("We couldn't find that workshop.", 404);
    console.error("[workshop] could not save the registration:", err);
    return NextResponse.json({ error: "We couldn't save your registration. Please try again in a moment." }, { status: 502 });
  }

  const base = { ok: true, reference: saved.reference, token: saved.token };

  // Already paid, or already told us they paid: nothing more to do, show where it stands
  if (saved.payment === "payment_submitted" || saved.payment === "paid") {
    return NextResponse.json({ ...base, mode: "status" });
  }

  // A price applies: go to payment. The emails are sent after the payment, not now.
  if (saved.payment === "pending_payment") {
    if (saved.currency === "EUR" && process.env.FR_PAYMENTS_ENABLED !== "true") {
      return NextResponse.json({ error: "Payments in euros aren't open yet.", code: "payments_fr_off" }, { status: 403 });
    }
    if (manual) {
      if (!(await getBusinessDetails()).upiId) {
        return NextResponse.json({ error: "Payments aren't switched on yet. Please check back soon.", code: "payments_off" }, { status: 503 });
      }
      return NextResponse.json({ ...base, mode: "upi" });
    }
    try {
      if (!paymentsEnabled()) throw new PaymentsNotConfigured("not configured");
      const rz = await createRazorpayOrder({
        amountMinor: saved.amountMinor!,
        currency: saved.currency!,
        receipt: saved.reference,
        notes: { workshop: saved.reference },
      });
      await attachWorkshopPayment(saved.reference, saved.token, rz.id);
      return NextResponse.json({
        ...base,
        mode: "razorpay",
        razorpayOrderId: rz.id,
        keyId: rz.keyId,
        amountMinor: saved.amountMinor,
        currency: saved.currency,
        prefill: { name, email: body.email, contact: phone },
        description: saved.workshopTitle,
      });
    } catch (err) {
      console.error("[workshop] could not start the payment:", err);
      const off = err instanceof PaymentsNotConfigured;
      return NextResponse.json(
        { error: off ? "Payments aren't switched on yet. Please check back soon." : "We couldn't start the payment. Please try again.", code: off ? "payments_off" : undefined },
        { status: off ? 503 : 502 }
      );
    }
  }

  // Free workshop: the emails go out now (not again for a repeat)
  if (!saved.duplicate) {
    await sendWorkshopRegistrationEmails({
      reference: saved.reference,
      workshopTitle: saved.workshopTitle,
      dateLabel: saved.dateLabel,
      name,
      email: body.email,
      phone,
      note,
      language,
    });
  }
  return NextResponse.json({ ...base, mode: "free" });
}
