"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

export type GalleryPhoto = { src: string; alt: string; width: number; height: number };

/**
 * A neat set of photos for a page: one wide photo, a pair, or one wide photo with the rest underneath.
 * Tapping a photo opens it large, with arrows (and the arrow keys) to move through them and Esc to close.
 */
export function PhotoGallery({ photos }: { photos: GalleryPhoto[] }) {
  const t = useTranslations("Workshops");
  const [open, setOpen] = useState<number | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const closeBtn = useRef<HTMLButtonElement | null>(null);
  const n = photos.length;

  const close = useCallback(() => {
    setOpen(null);
    opener.current?.focus();
  }, []);
  const step = useCallback((d: number) => setOpen((i) => (i === null ? i : (i + d + n) % n)), [n]);

  useEffect(() => {
    if (open === null) return;
    closeBtn.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowLeft") step(-1);
      else if (e.key === "ArrowRight") step(1);
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, close, step]);

  if (n === 0) return null;

  const grid = n === 1 ? "grid-cols-1" : "grid-cols-2";
  // The first photo (and a last one that would otherwise sit alone) runs the full width.
  const wide = (i: number) => n === 1 || (n >= 3 && (i === 0 || (i === n - 1 && (n - 1) % 2 === 1)));

  return (
    <>
      <div className={`grid gap-3 ${grid}`}>
        {photos.map((p, i) => (
          <button
            key={p.src}
            type="button"
            aria-label={t("photoOpen", { n: i + 1, total: n })}
            onClick={(e) => {
              opener.current = e.currentTarget;
              setOpen(i);
            }}
            className={`group relative cursor-zoom-in overflow-hidden rounded-2xl bg-stone ${wide(i) ? (n > 1 ? "col-span-2 " : "") + "aspect-[16/9]" : "aspect-[4/3]"}`}
          >
            <Image
              src={p.src}
              alt={p.alt}
              fill
              sizes="(min-width: 860px) 812px, 100vw"
              className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
            />
          </button>
        ))}
      </div>

      {open !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={photos[open].alt}
          className="q-in-fwd fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4 sm:p-10"
          onClick={close}
        >
          <button
            ref={closeBtn}
            type="button"
            onClick={close}
            aria-label={t("photoClose")}
            className="absolute right-4 top-4 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/25"
          >
            <X size={22} />
          </button>

          {n > 1 && (
            <>
              <button
                type="button"
                aria-label={t("photoPrev")}
                onClick={(e) => {
                  e.stopPropagation();
                  step(-1);
                }}
                className="absolute left-3 top-1/2 flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/25 sm:left-6"
              >
                <ChevronLeft size={24} />
              </button>
              <button
                type="button"
                aria-label={t("photoNext")}
                onClick={(e) => {
                  e.stopPropagation();
                  step(1);
                }}
                className="absolute right-3 top-1/2 flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/25 sm:right-6"
              >
                <ChevronRight size={24} />
              </button>
            </>
          )}

          {/* Re-keyed so each photo fades in as you move through them */}
          <Image
            key={photos[open].src}
            src={photos[open].src}
            alt={photos[open].alt}
            width={photos[open].width}
            height={photos[open].height}
            sizes="100vw"
            onClick={(e) => e.stopPropagation()}
            className="q-opt-in h-auto max-h-full w-auto max-w-full rounded-lg object-contain"
          />
          {n > 1 && (
            <p className="absolute bottom-4 left-1/2 -translate-x-1/2 text-[12px] tracking-[0.08em] text-white/70">
              {open + 1} / {n}
            </p>
          )}
        </div>
      )}
    </>
  );
}
