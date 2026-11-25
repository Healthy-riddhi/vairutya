import { NextResponse } from "next/server";
import { bad, clean, clientIp, isEmail, rateLimited, readJson, tooMany } from "@/lib/api-utils";
import { WorkshopDateUnavailable, WorkshopNotFound, registerForWorkshop } from "@/lib/workshop-api";
import { sendWorkshopRegistrationEmails } from "@/lib/workshop-emails";

/**
 * A workshop registration. It is saved in Strapi first (that is the source of truth, and it checks the workshop
 * and the date are real). Emails to you and to the customer follow, best effort.
 */
export async function POST(req: Request) {
  const body = await readJson(req);
  const slug = clean(body?.slug, 120);
  const dateValue = clean(body?.dateValue, 60);
  const name = clean(body?.name, 80);
  const phone = clean(body?.phone, 40);
  const note = clean(body?.note, 1000);
  const language: "en" | "fr" = body?.locale === "fr" ? "fr" : "en";
  if (!body || !slug || !dateValue || !name || !phone || !isEmail(body.email)) {
    return bad("Please choose a date and fill in your name, a valid email and your mobile number.");
  }

  if (rateLimited(`workshop:${clientIp(req)}`, 6, 10 * 60_000)) return tooMany();

  let saved;
  try {
    saved = await registerForWorkshop({ slug, dateValue, name, email: body.email, phone, note, language });
  } catch (err) {
    if (err instanceof WorkshopDateUnavailable) {
      return NextResponse.json({ error: "That date is no longer available. Please choose another.", code: "date_unavailable" }, { status: 409 });
    }
    if (err instanceof WorkshopNotFound) return bad("We couldn't find that workshop.", 404);
    console.error("[workshop] could not save the registration:", err);
    return NextResponse.json({ error: "We couldn't save your registration. Please try again in a moment." }, { status: 502 });
  }

  // A repeat of the same registration should not send the emails again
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
  return NextResponse.json({ ok: true, reference: saved.reference });
}
