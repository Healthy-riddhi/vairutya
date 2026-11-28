import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Link, redirect } from "@/i18n/navigation";
import { CheckCircle2, Clock, Info } from "lucide-react";
import { getWorkshopRegistration } from "@/lib/workshop-api";

export const dynamic = "force-dynamic";
export const metadata = { title: "Vairutya", robots: { index: false, follow: false } };

function Shell({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto flex max-w-[560px] flex-col items-center px-6 py-20 pb-28 text-center">
      <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-teal/10">{icon}</div>
      <h1 className="mb-3 font-serif text-3xl font-medium text-ink">{title}</h1>
      {children}
    </div>
  );
}

/** Where a workshop registration stands. Opened with the registration's own secret link. */
export default async function WorkshopRegistrationStatusPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string | string[]; t?: string | string[] }>;
}) {
  const sp = await searchParams;
  const ref = typeof sp.ref === "string" ? sp.ref : "";
  const token = typeof sp.t === "string" ? sp.t : "";
  const t = await getTranslations("WorkshopStatus");
  const w = await getTranslations("Workshops");
  const locale = await getLocale();
  const r = ref && token ? await getWorkshopRegistration(ref, token) : null;
  if (!r) notFound();

  const details = (
    <>
      <p className="mb-1 text-base font-semibold text-ink">{r.workshopTitle}</p>
      <p className={`${r.passLabel ? "mb-1" : "mb-5"} font-display text-[15px] font-bold text-teal`}>{r.dateLabel}</p>
      {r.passLabel && <p className="mb-5 text-sm text-ink-muted">{r.passLabel} · {r.seats > 1 ? w("seatMany", { count: r.seats }) : w("seatOne")}</p>}
    </>
  );
  const refLine = <p className="mb-8 text-xs text-ink-muted">{t("reference", { ref: r.reference })}</p>;

  // UPI customers who haven't paid yet go back to the payment page
  if (r.paymentStatus === "pending_payment" && r.paymentMethod === "upi_manual") {
    redirect({ href: `/workshop-registration/pay?ref=${encodeURIComponent(r.reference)}&t=${encodeURIComponent(token)}`, locale });
  }

  if (r.paymentStatus === "pending_payment" || r.paymentStatus === "payment_failed") {
    return (
      <Shell icon={<Info size={40} strokeWidth={1.75} className="text-teal" />} title={t("unpaidTitle")}>
        {details}
        <p className="mb-8 max-w-[440px] text-base leading-relaxed text-ink-muted">{t("unpaidText")}</p>
        <Link href={`/workshops/${r.workshopSlug}`} className="btn-primary !rounded-full">{t("tryAgain")}</Link>
      </Shell>
    );
  }

  if (r.paymentStatus === "payment_submitted") {
    return (
      <Shell icon={<Clock size={40} strokeWidth={1.75} className="text-teal" />} title={t("verifyingTitle")}>
        {details}
        <p className="mb-3 max-w-[440px] text-base leading-relaxed text-ink-muted">{t("verifyingText")}</p>
        {refLine}
        <Link href="/" className="btn-primary !rounded-full">{t("home")}</Link>
      </Shell>
    );
  }

  const paid = r.paymentStatus === "paid";
  return (
    <Shell icon={<CheckCircle2 size={40} strokeWidth={1.75} className="text-teal" />} title={paid ? t("paidTitle") : t("freeTitle")}>
      {details}
      <p className="mb-3 max-w-[440px] text-base leading-relaxed text-ink-muted">{paid ? t("paidText") : t("freeText")}</p>
      {refLine}
      <Link href="/" className="btn-primary !rounded-full">{t("home")}</Link>
    </Shell>
  );
}
