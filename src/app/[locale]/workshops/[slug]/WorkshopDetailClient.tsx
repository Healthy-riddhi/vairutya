"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import { Link, useRouter } from "@/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Clock, Tag, UtensilsCrossed, ListChecks, Circle, CheckCircle2 } from "lucide-react";
import type { WorkshopFull } from "@/types/content";
import { formatMinor } from "@/lib/money";
import { PhotoGallery } from "@/components/ui/PhotoGallery";
import { loadRazorpay, type PaymentResponse } from "@/lib/razorpay-client";

/** Turns **bold** in a line of text into bold type. Nothing else is interpreted. */
function renderBold(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.length > 4 && part.startsWith("**") && part.endsWith("**") ? (
      <strong key={i} className="font-semibold">
        {part.slice(2, -2)}
      </strong>
    ) : (
      part
    )
  );
}

export function WorkshopDetailClient({ workshop }: { workshop: WorkshopFull }) {
  const t = useTranslations("Workshops");
  const locale = useLocale();
  const router = useRouter();
  const [selectedDate, setSelectedDate] = useState("");
  const [pickedSlot, setPickedSlot] = useState("");
  const [pickedPass, setPickedPass] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ reference: string; email: string } | null>(null);

  const slots = workshop.slots ?? [];
  const passes = workshop.passes; // undefined: no passes; empty: none priced in this currency
  // With only one time or one pass on offer there is nothing to choose, so it is picked for them
  const selectedSlot = slots.length === 1 ? slots[0].value : pickedSlot;
  const selectedPass = passes?.length === 1 ? passes[0].value : pickedPass;
  const pass = passes?.find((p) => p.value === selectedPass);
  const amountMinor = passes ? (pass?.priceMinor ?? 0) : (workshop.priceMinor ?? 0);

  const canSubmit = Boolean(
    selectedDate && (!slots.length || selectedSlot) && (!passes || selectedPass) && name.trim() && email.trim() && phone.trim()
  );

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!canSubmit || sending) return;
    setSending(true);
    setError("");
    try {
      const res = await fetch("/api/workshop-register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slug: workshop.slug, dateValue: selectedDate, slotValue: selectedSlot, passValue: selectedPass, name, email, phone, note, locale }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        if (data?.code === "date_unavailable") router.refresh(); // reload the dates on offer
        if (data?.code === "choice_unavailable") {
          router.refresh(); // reload the times and passes on offer
          throw new Error(t("errChoice"));
        }
        if (data?.code === "payments_fr_off") throw new Error(t("frSoon"));
        if (data?.code === "payments_off") throw new Error(t("payOff"));
        throw new Error(data?.error ?? t("errGeneric"));
      }
      const q = `ref=${encodeURIComponent(data.reference)}&t=${encodeURIComponent(data.token)}`;

      // A free workshop: done, right here
      if (data.mode === "free") {
        setSending(false);
        setDone({ reference: data.reference, email });
        return;
      }
      // UPI: the payment page opens straight away, like a consultation or an order
      if (data.mode === "upi") {
        router.push(`/workshop-registration/pay?${q}`);
        return;
      }
      // Already paid, or already told us they paid: show where it stands
      if (data.mode !== "razorpay") {
        router.push(`/workshop-registration/confirmed?${q}`);
        return;
      }

      // Razorpay: its payment window opens straight away
      const Razorpay = await loadRazorpay(t("errLoad"));
      const rzp = new Razorpay({
        key: data.keyId,
        amount: data.amountMinor,
        currency: data.currency,
        order_id: data.razorpayOrderId,
        name: "Vairutya",
        description: data.description ?? workshop.title,
        prefill: data.prefill,
        theme: { color: "#003b43" },
        modal: { ondismiss: () => setSending(false) },
        handler: async (r: PaymentResponse) => {
          try {
            const v = await fetch("/api/workshop-register/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(r),
            });
            if (!v.ok) throw new Error("verify failed");
            router.push(`/workshop-registration/confirmed?${q}`);
          } catch {
            setError(t("errConfirm", { ref: data.reference }));
            setSending(false);
          }
        },
      });
      rzp.on("payment.failed", (r) => setError(r.error?.description ?? t("errFailed")));
      rzp.open();
      return; // the window is open; keep the button busy until it closes
    } catch (err) {
      setError(err instanceof Error ? err.message : t("errGeneric"));
      setSending(false);
    }
  }

  if (done) {
    const chosen = workshop.dates.find((d) => d.value === selectedDate);
    const chosenSlot = slots.find((s) => s.value === selectedSlot);
    return (
      <div className="flex flex-col items-center justify-center px-6 py-24 text-center">
        <CheckCircle2 size={56} strokeWidth={1.75} className="mb-4 text-teal" />
        <h2 className="mb-2.5 font-serif text-3xl font-medium text-ink">
          {t("booked")}
        </h2>
        <p className="mb-2 text-[15px] text-ink-muted">{workshop.title}</p>
        <p className="mb-5 font-display text-[15px] font-bold text-teal">
          {chosen?.label}
          {chosenSlot ? ` · ${chosenSlot.label}` : ""}
        </p>
        {pass && (
          <p className="-mt-3 mb-5 text-sm text-ink-muted">
            {pass.label} · {pass.seats > 1 ? t("seatMany", { count: pass.seats }) : t("seatOne")}
          </p>
        )}
        <p className="mb-1 max-w-[440px] text-[15px] leading-relaxed text-ink-muted">{t("bookedText", { email: done.email })}</p>
        <p className="text-xs text-ink-muted">{t("reference", { ref: done.reference })}</p>
        <Link href="/" className="btn-primary mt-8 !rounded-full">
          {t("back")}
        </Link>
      </div>
    );
  }

  return (
    <div>
      {/* Hero */}
      {/*
        Every workshop banner is the same 2:1 frame (the Skin banner is 2400 x 1200), whatever shape the picture
        uploaded in Strapi has: a different shape is trimmed to fit (more from the bottom than the top) rather than changing the banner's size.
        Very wide screens cap the height and trim a little from the bottom. On phones the title sits
        below the picture instead of covering it.
      */}
      <div className="relative bg-black">
        <div
          className="relative w-full overflow-hidden sm:max-h-[720px]"
          style={{ aspectRatio: 2 }}
        >
          <Image
            src={workshop.heroImage}
            alt={workshop.title}
            fill
            sizes="100vw"
            className="object-cover object-[50%_25%]"
          />
          <div className="absolute inset-0 hidden bg-gradient-to-t from-black/85 via-black/15 to-transparent sm:block" />
        </div>
        <div className="max-w-[700px] px-6 py-6 text-white sm:absolute sm:bottom-0 sm:left-0 sm:px-10 sm:py-8">
          <span className="mb-3 block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#b6f6c8]">
            {workshop.category}
          </span>
          <h1 className="mb-3 font-serif text-2xl font-medium leading-tight sm:text-4xl">
            {workshop.title}
          </h1>
          <div className="flex flex-wrap gap-5">
            <span className="flex items-center gap-1.5 text-[13px] text-white/85">
              <Clock size={16} strokeWidth={2} /> {workshop.durationLabel}
            </span>
            <span className="flex items-center gap-1.5 text-[13px] text-white/85">
              <Tag size={16} strokeWidth={2} /> {workshop.priceLabel}
            </span>
          </div>
        </div>
      </div>

      <div className="mx-auto flex max-w-[860px] flex-col gap-10 px-6 py-12 pb-20">
        {/* About */}
        <div>
          <h2 className="mb-4.5 font-serif text-[28px] font-medium text-teal">
            {t("about")}
          </h2>
          {workshop.about.map((p, i) => (
            <p key={i} className="mb-4 text-[15px] leading-[1.85] text-ink">
              {p}
            </p>
          ))}
          {workshop.gallery && (
            <div className="mt-6">
              <PhotoGallery photos={workshop.gallery} />
            </div>
          )}
        </div>

        {/* Menu (or a custom list such as "The Experience Flow") */}
        {workshop.menu && (
          <div className="rounded-2xl border border-line/15 bg-white p-7">
            <h2 className="mb-5 flex items-center gap-2.5 font-serif text-2xl font-medium text-teal">
              {workshop.menuTitle ? <ListChecks size={22} strokeWidth={1.75} /> : <UtensilsCrossed size={22} strokeWidth={1.75} />}{" "}
              {workshop.menuTitle || t("menu")}
            </h2>
            <div className="flex flex-col gap-3">
              {workshop.menu.map((item, i) => (
                <div key={i} className="flex items-start gap-3">
                  {workshop.menuNumbered ? (
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal text-[11px] font-bold text-white">
                      {i + 1}
                    </span>
                  ) : (
                    <Circle size={8} strokeWidth={0} fill="currentColor" className="mt-2 shrink-0 text-teal" />
                  )}
                  <p className="text-sm leading-relaxed text-ink">{renderBold(item)}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Notes */}
        {workshop.notes && (
          <div className="rounded-r-xl border-l-4 border-teal bg-teal/[0.03] px-6 py-5">
            <h3 className="mb-2.5 text-sm font-bold uppercase tracking-[0.06em] text-teal">
              {t("notes")}
            </h3>
            {workshop.notes.map((n, i) => (
              <p key={i} className="mb-2 text-sm leading-relaxed text-ink last:mb-0">
                {n}
              </p>
            ))}
          </div>
        )}

        {/* Registration */}
        <div className="rounded-2xl border border-line/15 bg-white p-8">
          <h2 className="mb-6 font-serif text-2xl font-medium text-teal">
            {t("selectTitle")}
          </h2>
          {workshop.dates.length === 0 ? (
            <p className="mb-6 text-[15px] leading-relaxed text-ink-muted">{t("noDates")}</p>
          ) : passes && passes.length === 0 ? (
            <p className="mb-6 text-[15px] leading-relaxed text-ink-muted">{t("noPasses")}</p>
          ) : (
            <form onSubmit={submit}>
              <div role="radiogroup" aria-label={t("selectTitle")} className="mb-7 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {workshop.dates.map((d) => (
                  <button
                    key={d.value}
                    type="button"
                    role="radio"
                    aria-checked={selectedDate === d.value}
                    onClick={() => setSelectedDate(d.value)}
                    className={`rounded-[10px] border-2 px-4.5 py-3.5 text-left text-sm transition-all ${
                      selectedDate === d.value
                        ? "border-teal bg-teal/10 font-bold text-teal"
                        : "border-line text-ink hover:border-teal/40"
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>

              {slots.length > 1 && (
                <>
                  <h3 className="mb-3 text-[13px] font-semibold text-ink">{t("slotTitle")}</h3>
                  <div role="radiogroup" aria-label={t("slotTitle")} className="mb-7 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {slots.map((s) => (
                      <button
                        key={s.value}
                        type="button"
                        role="radio"
                        aria-checked={selectedSlot === s.value}
                        onClick={() => setPickedSlot(s.value)}
                        className={`rounded-[10px] border-2 px-4.5 py-3.5 text-left text-sm transition-all ${
                          selectedSlot === s.value
                            ? "border-teal bg-teal/10 font-bold text-teal"
                            : "border-line text-ink hover:border-teal/40"
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </>
              )}

              {passes && passes.length > 1 && (
                <>
                  <h3 className="mb-3 text-[13px] font-semibold text-ink">{t("passTitle")}</h3>
                  <div role="radiogroup" aria-label={t("passTitle")} className="mb-7 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {passes.map((p) => (
                      <button
                        key={p.value}
                        type="button"
                        role="radio"
                        aria-checked={selectedPass === p.value}
                        onClick={() => setPickedPass(p.value)}
                        className={`rounded-[10px] border-2 px-4.5 py-3.5 text-left transition-all ${
                          selectedPass === p.value ? "border-teal bg-teal/10 text-teal" : "border-line text-ink hover:border-teal/40"
                        }`}
                      >
                        <span className={`block text-sm ${selectedPass === p.value ? "font-bold" : "font-semibold"}`}>{p.label}</span>
                        <span className="block text-xs text-ink-muted">{p.seats > 1 ? t("seatMany", { count: p.seats }) : t("seatOne")}</span>
                        <span className="mt-1 block font-display text-lg font-extrabold">{formatMinor(p.priceMinor, workshop.currency ?? "INR")}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}

              <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-[13px] font-semibold text-ink">{t("nameLabel")} *</span>
                  <input className="field" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} required />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-[13px] font-semibold text-ink">{t("phoneLabel")} *</span>
                  <input className="field" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" maxLength={40} required />
                </label>
                <label className="block sm:col-span-2">
                  <span className="mb-1.5 block text-[13px] font-semibold text-ink">{t("emailLabel")} *</span>
                  <input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={254} required />
                </label>
                <label className="block sm:col-span-2">
                  <span className="mb-1.5 block text-[13px] font-semibold text-ink">{t("noteLabel")}</span>
                  <textarea className="field min-h-[84px]" value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} />
                </label>
              </div>

              {error && (
                <p role="alert" className="mb-4 text-center text-[13px] text-clay">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={!canSubmit || sending}
                className={`mb-4 w-full rounded-full py-4 text-sm font-bold uppercase tracking-[0.08em] text-white transition-colors ${
                  canSubmit && !sending ? "cursor-pointer bg-teal" : "cursor-not-allowed bg-line"
                }`}
              >
                {sending
                  ? amountMinor ? t("opening") : t("sending")
                  : amountMinor && workshop.currency
                    ? t("continuePay", { amount: formatMinor(amountMinor, workshop.currency) })
                    : passes ? t("register") : workshop.priceLabel ? t("book", { price: workshop.priceLabel }) : t("register")}
              </button>
              {amountMinor ? <p className="mb-4 text-center text-xs text-ink-muted">{t("payNote")}</p> : null}
            </form>
          )}

          <p className="text-center text-[13px] text-ink-muted">
            {t.rich("private", {
              link: (c) => (
                <Link href="/contact" className="font-semibold text-teal no-underline">
                  {c}
                </Link>
              ),
            })}
          </p>
        </div>
      </div>
    </div>
  );
}
