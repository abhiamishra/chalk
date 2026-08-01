import Link from "next/link";

export default function CardPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 px-4 pb-28 pt-6">
      <header className="flex items-baseline justify-between">
        <h1 className="font-display text-xl font-semibold tracking-tight">
          Push day
        </h1>
        <Link href="/plan" className="text-label text-accent-strong">
          Plan
        </Link>
      </header>

      <section className="rounded-2xl bg-surface-raised p-5">
        <p className="text-label uppercase text-muted">Working set — Bench press</p>
        <div className="mt-1 flex items-baseline gap-3">
          <span className="font-display text-hero font-semibold text-chalk">185</span>
          <span className="text-label text-muted">lb</span>
          <span className="font-display text-scoreboard font-semibold text-chalk">×5</span>
        </div>
        <div className="mt-4 flex gap-2">
          <span className="rounded-full bg-plate-blue/20 px-2 py-0.5 text-label text-plate-blue">
            2×45
          </span>
          <span className="rounded-full bg-plate-yellow/20 px-2 py-0.5 text-label text-plate-yellow">
            1×10
          </span>
        </div>
      </section>

      <section className="rounded-2xl bg-surface p-3">
        <div className="flex items-center justify-between rounded-lg px-2 py-3 text-logged">
          <span className="font-display tabular-nums">Set 1 · 185 × 5 · RPE 7</span>
          <span aria-hidden>✓</span>
        </div>
        <div className="flex items-center justify-between rounded-lg px-2 py-3 text-muted">
          <span className="font-display tabular-nums">Set 2 · — × — · RPE —</span>
        </div>
      </section>

      <nav className="fixed inset-x-0 bottom-0 mx-auto flex max-w-md items-center justify-between gap-3 border-t border-white/5 bg-surface/95 p-4 backdrop-blur">
        <button className="flex-1 rounded-xl bg-surface-raised py-3 text-chalk">
          Add set
        </button>
        <button className="flex-1 rounded-xl bg-accent py-3 font-medium text-chalk">
          Finish session
        </button>
      </nav>
    </main>
  );
}
