import Link from 'next/link';

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-50 via-white to-violet-50">
      <main className="max-w-5xl mx-auto px-6 flex flex-col items-center justify-center min-h-screen py-20 text-center">
        <span className="inline-flex items-center rounded-full bg-indigo-100 px-3 py-1 text-xs font-medium text-indigo-700 mb-6">
          Powered by AI + live web research
        </span>
        <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-6xl max-w-3xl">
          Your personal AI travel planner
        </h1>
        <p className="mt-5 text-lg text-slate-500 max-w-xl">
          Tell us where, when, and what you love. We&apos;ll research your destination in
          real time and craft a detailed day-by-day itinerary — complete with tips and a
          packing list.
        </p>
        <div className="mt-8 flex flex-col sm:flex-row gap-3">
          <Link
            href="/trip"
            className="inline-flex items-center justify-center rounded-xl px-6 py-3.5 text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 shadow-sm transition-all"
          >
            Plan a trip →
          </Link>
          <a
            href="https://github.com"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center rounded-xl px-6 py-3.5 text-sm font-semibold text-slate-700 bg-white ring-1 ring-slate-200 hover:bg-slate-50 transition-colors"
          >
            Learn more
          </a>
        </div>

        <div className="mt-16 grid grid-cols-1 sm:grid-cols-3 gap-6 w-full max-w-3xl">
          <Feature title="Researched" desc="Live DuckDuckGo searches ground every itinerary in real, current info." />
          <Feature title="Structured" desc="Validated JSON output you can build on — plus a polished card view." />
          <Feature title="Personalized" desc="Tailored to your budget, pace, interests, and travel dates." />
        </div>
      </main>
    </div>
  );
}

function Feature({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="rounded-2xl bg-white/70 ring-1 ring-slate-200 p-5 text-left">
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 text-sm text-slate-500 leading-relaxed">{desc}</p>
    </div>
  );
}
