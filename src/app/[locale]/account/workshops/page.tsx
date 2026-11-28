import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/session";
import { listWorkshopRegistrations, type WorkshopRegistrationView } from "@/lib/workshop-api";
import { formatMinor } from "@/lib/money";

export const metadata = { title: "Vairutya" };
export const dynamic = "force-dynamic";

/** One label for where a registration stands, from the point of view of the customer. */
function statusKey(r: WorkshopRegistrationView) {
  if (r.registrationStatus === "cancelled") return "cancelled";
  if (r.registrationStatus === "waitlist") return "waitlist";
  if (r.paymentStatus === "payment_failed") return "payment_failed";
  if (r.paymentStatus === "pending_payment") return "pending_payment";
  if (r.paymentStatus === "payment_submitted") return "payment_submitted";
  if (r.registrationStatus === "confirmed") return "confirmed";
  return r.paymentStatus === "paid" ? "paid" : "registered";
}

export default async function MyWorkshopsPage() {
  const t = await getTranslations("MyWorkshops");
  const user = await requireUser("/account/workshops");
  const registrations = await listWorkshopRegistrations(user.email);

  return (
    <div className="mx-auto max-w-[720px] px-6 py-10 pb-24">
      <Link href="/account" className="mb-5 inline-block text-sm text-ink-muted underline">{t("back")}</Link>
      <h1 className="mb-8 font-serif text-3xl font-medium text-ink">{t("title")}</h1>
      {registrations.length === 0 ? (
        <div className="rounded-2xl border border-line/20 bg-white p-8 text-center">
          <p className="mb-4 text-sm text-ink-muted">{t("empty")}</p>
          <Link href="/workshops" className="btn-primary !rounded-full">{t("browse")}</Link>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {registrations.map((r) => {
            const status = statusKey(r);
            const needsAction = status === "pending_payment" || status === "payment_failed";
            return (
              <Link
                key={r.reference}
                href={`/workshop-registration/confirmed?ref=${encodeURIComponent(r.reference)}&t=${encodeURIComponent(r.token)}`}
                className="flex items-start justify-between gap-4 rounded-2xl border border-line/20 bg-white p-5 transition-colors hover:border-teal/40"
              >
                <div className="min-w-0">
                  <p className="mb-0.5 text-[15px] font-semibold text-ink">{r.workshopTitle}</p>
                  <p className="font-display text-[14px] font-bold text-teal">{r.dateLabel}</p>
                  {r.passLabel && (
                    <p className="text-xs text-ink-muted">
                      {r.passLabel} · {r.seats > 1 ? t("seatMany", { count: r.seats }) : t("seatOne")}
                    </p>
                  )}
                  <p className="mt-1 text-xs text-ink-muted">{t("reference", { ref: r.reference })}</p>
                </div>
                <div className="shrink-0 text-right">
                  {r.amountMinor && r.currency ? (
                    <p className="text-sm font-semibold text-ink">{formatMinor(r.amountMinor, r.currency)}</p>
                  ) : null}
                  <p className={`text-xs ${needsAction ? "font-semibold text-clay" : "text-ink-muted"}`}>{t(`status.${status}`)}</p>
                  {needsAction && <p className="mt-1 text-xs font-semibold text-teal underline">{t("completePayment")}</p>}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
