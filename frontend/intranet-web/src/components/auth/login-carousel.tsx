
"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

import {
  IoArrowBack,
  IoArrowForward,
  IoPause,
  IoPlay,
} from "react-icons/io5";

import {
  LOGIN_SLIDES,
  LOGIN_SLIDE_INTERVAL_MS,
} from "@/src/config/login-slides.config";

export function LoginCarousel() {
  const [activeSlide, setActiveSlide] = useState(0);

  const [isHovered, setIsHovered] = useState(false);
  const [hasFocus, setHasFocus] = useState(false);
  const [isManuallyPaused, setIsManuallyPaused] =
    useState(false);

  const isPaused =
    isHovered || hasFocus || isManuallyPaused;

  const slide = LOGIN_SLIDES[activeSlide];

  useEffect(() => {
    if (isPaused || LOGIN_SLIDES.length < 2) {
      return;
    }

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );

    if (reducedMotion.matches) {
      return;
    }

    const timer = window.setInterval(() => {
      setActiveSlide(
        (current) =>
          (current + 1) % LOGIN_SLIDES.length,
      );
    }, LOGIN_SLIDE_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [isPaused]);

  function goToSlide(index: number) {
    setActiveSlide(
      (index + LOGIN_SLIDES.length) %
        LOGIN_SLIDES.length,
    );
  }

  return (
    <section
      aria-label="Equipes do Sicoob Cressem"
      className="relative hidden min-h-screen overflow-hidden lg:block lg:basis-1/2"
    >
      <div className="absolute inset-0 overflow-hidden rounded-bl-[92px] rounded-tl-[92px] bg-[#003b43]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-28 -top-32 h-96 w-96 rotate-45 rounded-[90px] bg-secondary/25"
        />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-40 -left-40 h-112.5 w-112.5 rotate-45 rounded-[110px] border-65 border-primary/20"
        />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-10 top-16 h-24 w-24 rounded-full bg-white/5 blur-2xl"
        />

        <div
          className="relative z-10 flex h-full flex-col items-center justify-center gap-7 px-8 py-12 xl:px-12"
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          onFocusCapture={() => setHasFocus(true)}
          onBlurCapture={(event) => {
            if (
              !event.currentTarget.contains(
                event.relatedTarget,
              )
            ) {
              setHasFocus(false);
            }
          }}
        >
          <div className="relative w-full max-w-350">
            <div className="relative aspect-1080/593 overflow-hidden rounded-2xl border-8 border-white bg-white shadow-[0_24px_70px_rgba(0,0,0,0.28)]">
              {LOGIN_SLIDES.map((item, index) => (
                <div
                  key={item.src}
                  aria-hidden={activeSlide !== index}
                  className={`absolute inset-0 transition-opacity duration-700 ease-in-out motion-reduce:transition-none ${
                    activeSlide === index
                      ? "opacity-100"
                      : "pointer-events-none opacity-0"
                  }`}
                >
                  <Image
                    src={item.src}
                    alt={item.alt}
                    fill
                    priority={index === 0}
                    sizes="(min-width: 1024px) 50vw, 100vw"
                    className="object-contain"
                  />
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() =>
                goToSlide(activeSlide - 1)
              }
              aria-label="Fotografia anterior"
              className="absolute left-3 top-1/2 -translate-y-1/2 cursor-pointer rounded-full bg-black/45 px-3 py-2 text-xl text-white transition hover:bg-black/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <IoArrowBack
                size={20}
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              onClick={() =>
                goToSlide(activeSlide + 1)
              }
              aria-label="Próxima fotografia"
              className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer rounded-full bg-black/45 px-3 py-2 text-xl text-white transition hover:bg-black/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <IoArrowForward
                size={20}
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              onClick={() =>
                setIsManuallyPaused(
                  (previous) => !previous,
                )
              }
              aria-label={
                isManuallyPaused
                  ? "Reproduzir carrossel"
                  : "Pausar carrossel"
              }
              className="absolute bottom-4 right-4 flex size-9 cursor-pointer items-center justify-center rounded-full bg-black/45 text-white transition hover:bg-black/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {isManuallyPaused ? (
                <IoPlay
                  size={18}
                  aria-hidden="true"
                />
              ) : (
                <IoPause
                  size={18}
                  aria-hidden="true"
                />
              )}
            </button>
          </div>

          <div
            className="flex items-center justify-center gap-2"
            aria-label="Selecionar fotografia"
          >
            {LOGIN_SLIDES.map((item, index) => (
              <button
                key={item.src}
                type="button"
                aria-label={`Ir para fotografia ${index + 1}`}
                aria-current={
                  activeSlide === index
                    ? "true"
                    : undefined
                }
                onClick={() => goToSlide(index)}
                className={`h-2.5 cursor-pointer rounded-full transition-all motion-reduce:transition-none ${
                  activeSlide === index
                    ? "w-8 bg-white"
                    : "w-2.5 bg-white/40 hover:bg-white/70"
                }`}
              />
            ))}
          </div>

          <div
            className="max-w-lg text-center text-white"
            aria-live={
              isManuallyPaused ? "polite" : "off"
            }
          >
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-third">
              {slide.eyebrow}
            </p>

            <h2 className="mt-3 text-2xl font-bold leading-tight xl:text-3xl">
              {slide.title}
            </h2>

            <p className="mt-2 text-sm leading-relaxed text-white/75">
              {slide.description}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
