'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  TripInput,
  TripPlanResponse,
  SearchContext,
  BudgetAnalysis,
  ReviewFeedback,
  ResearchContext,
} from '@/lib/schemas/trip';

type ItineraryResult = {
  markdown: string;
  plan: TripPlanResponse;
  budget: BudgetAnalysis;
  review: ReviewFeedback;
  research: ResearchContext;
  sources: string[];
};

type ActivityEntry = {
  step: string;
  status: 'running' | 'streaming' | 'done' | 'error';
  message: string;
  timestamp: number;
};

const BUDGET_LABELS: Record<TripInput['budgetLevel'], string> = {
  low: 'Budget',
  mid: 'Mid-range',
  high: 'Luxury',
};

const PACE_LABELS: Record<TripInput['pace'], string> = {
  relaxed: 'Relaxed',
  moderate: 'Moderate',
  busy: 'Packed',
};

const TIME_BLOCKS = [
  { key: 'morning', label: 'Morning', icon: '☀️' },
  { key: 'afternoon', label: 'Afternoon', icon: '🌤️' },
  { key: 'evening', label: 'Evening', icon: '🌙' },
] as const;

const AGENT_ICONS: Record<string, string> = {
  research: '🔍',
  planning: '📅',
  budget: '💰',
  review: '✅',
};

const SEVERITY_COLORS: Record<string, string> = {
  low: 'bg-yellow-100 text-yellow-700',
  medium: 'bg-orange-100 text-orange-700',
  high: 'bg-red-100 text-red-700',
};

type PartialDay = {
  day?: number;
  date?: string;
  morning?: string[];
  afternoon?: string[];
  evening?: string[];
};
// eslint-disable-next-line @typescript-eslint/no-unused-vars
type _Unused = PartialDay; // kept for future streaming partial support

export default function TripPlannerPage() {
  const [formData, setFormData] = useState<TripInput>({
    destination: 'Paris, France',
    startDate: '2026-04-10',
    endDate: '2026-04-14',
    travelers: 2,
    budgetLevel: 'mid',
    budgetAmount: 2000,
    interests: 'history, food, culture',
    pace: 'moderate',
  });

  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [plan, setPlan] = useState<TripPlanResponse | null>(null);
  const [budget, setBudget] = useState<BudgetAnalysis | null>(null);
  const [review, setReview] = useState<ReviewFeedback | null>(null);
  const [research, setResearch] = useState<ResearchContext | null>(null);
  const [markdown, setMarkdown] = useState<string | null>(null);
  const [sources, setSources] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<'card' | 'markdown' | 'json'>('card');

  // Agent activity panel state
  const [activities, setActivities] = useState<ActivityEntry[]>([]);
  const [searchResults, setSearchResults] = useState<SearchContext[] | null>(null);
  const [searchQuery, setSearchQuery] = useState<string | null>(null);
  const [showActivity, setShowActivity] = useState(true);
  const [activityTab, setActivityTab] = useState<'log' | 'search' | 'research'>('log');

  // Current agent being worked on (for progress indicator)
  const [currentAgent, setCurrentAgent] = useState<string | null>(null);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]:
        name === 'travelers'
          ? Math.max(1, parseInt(value) || 1)
          : name === 'budgetAmount'
          ? value === '' ? undefined : Math.max(0, parseFloat(value) || 0)
          : value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    setPlan(null);
    setBudget(null);
    setReview(null);
    setResearch(null);
    setMarkdown(null);
    setSources([]);
    setStatus('Starting…');
    setActivities([]);
    setSearchResults(null);
    setSearchQuery(null);
    setCurrentAgent(null);

    try {
      const response = await fetch('/api/itinerary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (!response.ok || !response.body) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to generate itinerary');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        let currentEvent = '';
        for (const line of lines) {
          if (line.startsWith('event: ')) {
            currentEvent = line.slice(7).trim();
          } else if (line.startsWith('data: ') && currentEvent) {
            try {
              const parsed = JSON.parse(line.slice(6));

              if (currentEvent === 'activity') {
                const a = parsed as ActivityEntry & { timestamp?: number };
                setActivities((prev) => [...prev, a]);
                if (a.message) setStatus(a.message);
                if (a.status === 'running') setCurrentAgent(a.step);
                if (a.status === 'done') setCurrentAgent(null);
              } else if (currentEvent === 'search') {
                setSearchResults(parsed.results as SearchContext[]);
                setSearchQuery(parsed.query as string);
              } else if (currentEvent === 'agent-research') {
                setResearch(parsed as ResearchContext);
              } else if (currentEvent === 'agent-planning') {
                setPlan(parsed as TripPlanResponse);
              } else if (currentEvent === 'agent-budget') {
                setBudget(parsed as BudgetAnalysis);
              } else if (currentEvent === 'agent-review') {
                setReview(parsed as ReviewFeedback);
              } else if (currentEvent === 'done') {
                const d = parsed as ItineraryResult;
                setPlan(d.plan);
                setBudget(d.budget);
                setReview(d.review);
                setResearch(d.research);
                setMarkdown(d.markdown);
                setSources(d.sources);
                setStatus(null);
                setCurrentAgent(null);
                setView('card');
              } else if (currentEvent === 'error') {
                throw new Error(parsed.error || 'Failed to generate itinerary');
              }
            } catch (parseErr) {
              if (parseErr instanceof Error && parseErr.message && !parseErr.message.includes('JSON')) {
                throw parseErr;
              }
            }
            currentEvent = '';
          }
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate itinerary');
    } finally {
      setIsLoading(false);
      setStatus(null);
    }
  }

  const showResult = plan !== null;
  const hasActivity = activities.length > 0 || searchResults !== null || research !== null;

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-100">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {/* Header */}
        <header className="mb-8 flex items-center justify-between">
          <Link href="/" className="text-sm text-slate-500 hover:text-slate-900 transition-colors">
            ← Home
          </Link>
          <span className="text-xs font-medium text-slate-400 tracking-wide uppercase">
            AI Trip Planner · Multi-Agent
          </span>
        </header>

        <div className="text-center mb-10">
          <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            Plan your next adventure
          </h1>
          <p className="mt-3 text-lg text-slate-500 max-w-xl mx-auto">
            Four AI agents research, plan, budget, and review your trip — live.
          </p>
        </div>

        {/* Agent Pipeline Indicator */}
        {isLoading && (
          <div className="flex items-center justify-center gap-2 mb-6 text-sm">
            {['research', 'planning', 'budget', 'review'].map((agent) => (
              <div key={agent} className="flex items-center gap-2">
                <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                  currentAgent === agent
                    ? 'bg-indigo-100 text-indigo-700 ring-2 ring-indigo-300'
                    : activities.some(a => a.step === agent && a.status === 'done')
                    ? 'bg-green-50 text-green-600'
                    : 'bg-slate-100 text-slate-400'
                }`}>
                  <span>{AGENT_ICONS[agent]}</span>
                  <span className="capitalize">{agent}</span>
                  {currentAgent === agent && <span className="animate-pulse">●</span>}
                </div>
                {agent !== 'review' && <span className="text-slate-300">→</span>}
              </div>
            ))}
          </div>
        )}

        {/* Form */}
        <div className="bg-white rounded-2xl shadow-sm ring-1 ring-slate-200 p-6 sm:p-8 mb-8">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <Field label="Destination">
                <input type="text" name="destination" value={formData.destination} onChange={handleChange} placeholder="Paris, France" className={inputClass} required />
              </Field>
              <Field label="Number of Travelers">
                <input type="number" name="travelers" min={1} value={formData.travelers} onChange={handleChange} className={inputClass} required />
              </Field>
              <Field label="Start Date">
                <input type="date" name="startDate" value={formData.startDate} onChange={handleChange} className={inputClass} required />
              </Field>
              <Field label="End Date">
                <input type="date" name="endDate" value={formData.endDate} onChange={handleChange} className={inputClass} required />
              </Field>
              <Field label="Budget Level">
                <select name="budgetLevel" value={formData.budgetLevel} onChange={handleChange} className={inputClass}>
                  <option value="low">Budget</option>
                  <option value="mid">Mid-range</option>
                  <option value="high">Luxury</option>
                </select>
              </Field>
              <Field label="Travel Pace">
                <select name="pace" value={formData.pace} onChange={handleChange} className={inputClass}>
                  <option value="relaxed">Relaxed</option>
                  <option value="moderate">Moderate</option>
                  <option value="busy">Packed</option>
                </select>
              </Field>
            </div>
            <Field label="Budget Amount (USD, optional) — total for all travelers">
              <input
                type="number"
                name="budgetAmount"
                min={0}
                step={50}
                value={formData.budgetAmount ?? ''}
                onChange={handleChange}
                className={inputClass}
                placeholder="e.g. 2000"
              />
            </Field>
            <Field label="Interests (comma-separated)">
              <textarea name="interests" value={formData.interests} onChange={handleChange} rows={2} className={inputClass} placeholder="history, food, nature, adventure" />
            </Field>
            <button type="submit" disabled={isLoading} className="w-full flex justify-center items-center gap-2 py-3.5 px-4 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 shadow-sm transition-all disabled:opacity-60 disabled:cursor-not-allowed">
              {isLoading ? (<><Spinner />{status ?? 'Running agents…'}</>) : 'Generate Itinerary'}
            </button>
          </form>
        </div>

        {/* Agent Activity Panel */}
        {hasActivity && (
          <div className="bg-white rounded-2xl shadow-sm ring-1 ring-slate-200 mb-8 overflow-hidden">
            <button onClick={() => setShowActivity(!showActivity)} className="w-full px-6 py-4 flex items-center justify-between hover:bg-slate-50 transition-colors">
              <div className="flex items-center gap-2">
                <span className="text-base">🔍</span>
                <span className="text-sm font-semibold text-slate-900">Agent Activity</span>
                {isLoading && <span className="inline-flex items-center gap-1.5 ml-2 text-xs text-indigo-600"><span className="h-1.5 w-1.5 rounded-full bg-indigo-500 animate-pulse" />live</span>}
              </div>
              <span className="text-slate-400 text-sm">{showActivity ? '▲' : '▼'}</span>
            </button>

            {showActivity && (
              <div className="border-t border-slate-100">
                <div className="flex border-b border-slate-100 bg-slate-50">
                  <ActivityTab label="Activity Log" count={activities.length} active={activityTab === 'log'} onClick={() => setActivityTab('log')} />
                  <ActivityTab label="Search Results" count={searchResults?.length ?? 0} active={activityTab === 'search'} onClick={() => setActivityTab('search')} />
                  <ActivityTab label="Research" badge={research ? '✓' : undefined} active={activityTab === 'research'} onClick={() => setActivityTab('research')} />
                </div>

                <div className="p-5 max-h-96 overflow-y-auto">
                  {/* Activity Log */}
                  {activityTab === 'log' && (
                    <div className="space-y-2">
                      {activities.length === 0 && <p className="text-sm text-slate-400 italic">No activity yet.</p>}
                      {activities.map((entry, i) => (
                        <div key={i} className="flex items-start gap-3 text-sm">
                          <span className="mt-0.5">{AGENT_ICONS[entry.step] ?? '⚡'} {statusIcon(entry.status)}</span>
                          <div className="flex-1 min-w-0">
                            <span className="text-slate-700">{entry.message}</span>
                            <span className="ml-2 text-xs text-slate-400">{new Date(entry.timestamp).toLocaleTimeString()}</span>
                          </div>
                          <span className={`text-xs font-medium px-2 py-0.5 rounded capitalize ${statusBadge(entry.status)}`}>{entry.step}</span>
                        </div>
                      ))}
                      {isLoading && <div className="flex items-center gap-3 text-sm text-slate-400"><span className="animate-pulse">●</span><span>Working…</span></div>}
                    </div>
                  )}

                  {/* Search Results */}
                  {activityTab === 'search' && (
                    <div className="space-y-3">
                      {searchQuery && <p className="text-xs text-slate-400">Query: <span className="font-mono text-slate-600">{searchQuery}</span></p>}
                      {!searchResults && <p className="text-sm text-slate-400 italic">No search results yet.</p>}
                      {searchResults?.map((result, i) => (
                        <div key={i} className="border border-slate-200 rounded-lg p-3">
                          <div className="flex items-start justify-between gap-2 mb-1">
                            <p className="text-sm font-medium text-slate-900">{result.title}</p>
                            <span className="text-xs text-slate-400 shrink-0">#{i + 1}</span>
                          </div>
                          <p className="text-xs text-slate-600 leading-relaxed mb-1.5">{result.snippet}</p>
                          <a href={result.url} target="_blank" rel="noopener noreferrer" className="text-xs text-indigo-600 hover:underline break-words">{result.url}</a>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Research Context */}
                  {activityTab === 'research' && (
                    <div>
                      {!research ? <p className="text-sm text-slate-400 italic">Research agent hasn&apos;t completed yet.</p> : (
                        <div className="space-y-4">
                          <div>
                            <p className="text-xs font-semibold uppercase text-slate-500 mb-1">Overview</p>
                            <p className="text-sm text-slate-700">{research.overview}</p>
                          </div>
                          <div>
                            <p className="text-xs font-semibold uppercase text-slate-500 mb-1">Weather</p>
                            <p className="text-sm text-slate-700">{research.weather}</p>
                          </div>
                          {research.attractions.length > 0 && (
                            <div>
                              <p className="text-xs font-semibold uppercase text-slate-500 mb-1">Attractions</p>
                              <ul className="space-y-1">
                                {research.attractions.map((a, i) => (
                                  <li key={i} className="text-sm text-slate-700"><span className="font-medium">{a.name}</span> — {a.description}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                          {research.transportation.length > 0 && (
                            <div>
                              <p className="text-xs font-semibold uppercase text-slate-500 mb-1">Transportation</p>
                              <ul className="space-y-0.5">{research.transportation.map((t, i) => <li key={i} className="text-sm text-slate-600">• {t}</li>)}</ul>
                            </div>
                          )}
                          {research.safetyAndCustoms.length > 0 && (
                            <div>
                              <p className="text-xs font-semibold uppercase text-slate-500 mb-1">Safety & Customs</p>
                              <ul className="space-y-0.5">{research.safetyAndCustoms.map((s, i) => <li key={i} className="text-sm text-slate-600">• {s}</li>)}</ul>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-8 flex items-start gap-3">
            <span className="text-red-500 text-lg leading-none mt-0.5">⚠️</span>
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}

        {/* Itinerary Result */}
        {showResult && plan && (
          <div className="space-y-6">
            {/* Trip header */}
            <div className="bg-gradient-to-br from-indigo-600 to-violet-600 rounded-2xl p-7 text-white shadow-md">
              <h2 className="text-2xl font-bold">{plan.destination}</h2>
              <p className="mt-1 text-indigo-100 text-sm">{plan.dateRange.startDate} → {plan.dateRange.endDate}</p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs">
                <Pill>{plan.dailyItinerary.length} day(s)</Pill>
                <Pill>{formData.travelers} traveler(s)</Pill>
                <Pill>{BUDGET_LABELS[formData.budgetLevel]}</Pill>
                {formData.budgetAmount !== undefined && (
                  <Pill>${formData.budgetAmount.toLocaleString()} budget</Pill>
                )}
                <Pill>{PACE_LABELS[formData.pace]} pace</Pill>
              </div>
              <p className="mt-4 text-indigo-50 leading-relaxed">{plan.summary}</p>
            </div>

            {/* Review Score Badge (if review is done) */}
            {review && (
              <div className="bg-white rounded-2xl ring-1 ring-slate-200 p-5 flex items-center gap-4">
                <div className="flex-shrink-0">
                  <div className={`flex h-14 w-14 items-center justify-center rounded-full text-xl font-bold ${scoreColor(review.overallScore)}`}>
                    {review.overallScore.toFixed(1)}
                  </div>
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-slate-900">Review Agent Score</p>
                  <p className="text-xs text-slate-500">
                    Pacing {review.scores.pacing} · Interest {review.scores.interestCoverage} · Feasibility {review.scores.feasibility} · Budget {review.scores.budgetAlignment}
                  </p>
                </div>
              </div>
            )}

            {/* View toggle */}
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">Itinerary</h3>
              {markdown && (
                <div className="inline-flex rounded-lg bg-slate-100 p-1 text-sm">
                  {(['card', 'markdown', 'json'] as const).map((v) => (
                    <button key={v} onClick={() => setView(v)} className={`px-3 py-1.5 rounded-md font-medium capitalize transition-colors ${view === v ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>{v}</button>
                  ))}
                </div>
              )}
            </div>

            {/* Card view */}
            {(!markdown || view === 'card') && (
              <div className="space-y-5">
                {plan.dailyItinerary.map((day) => (
                  <div key={day.day} className="bg-white rounded-2xl ring-1 ring-slate-200 shadow-sm overflow-hidden">
                    <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-100 text-indigo-700 font-semibold text-sm">{day.day}</span>
                      <div><p className="font-semibold text-slate-900">Day {day.day}</p><p className="text-xs text-slate-400">{day.date}</p></div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-100">
                      {TIME_BLOCKS.map((block) => (
                        <div key={block.key} className="p-5">
                          <div className="flex items-center gap-2 mb-3"><span>{block.icon}</span><span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{block.label}</span></div>
                          <ul className="space-y-2">
                            {day[block.key].map((activity, i) => (
                              <li key={i} className="text-sm text-slate-700 flex gap-2"><span className="text-slate-300">•</span><span>{activity}</span></li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <InfoCard title="Travel Tips" icon="💡" items={plan.tips} />
                  <InfoCard title="Packing List" icon="🎒" items={plan.packingList} />
                </div>
              </div>
            )}

            {/* Markdown view */}
            {markdown && view === 'markdown' && (
              <pre className="bg-white ring-1 ring-slate-200 rounded-2xl p-6 text-sm text-slate-700 whitespace-pre-wrap leading-relaxed overflow-x-auto">{markdown}</pre>
            )}

            {/* JSON view */}
            {markdown && view === 'json' && (
              <pre className="bg-slate-900 rounded-2xl p-6 text-sm text-slate-100 overflow-x-auto leading-relaxed">{JSON.stringify(plan, null, 2)}</pre>
            )}

            {/* Budget Analysis Panel */}
            {budget && (
              <div className="bg-white rounded-2xl ring-1 ring-slate-200 p-6">
                <h3 className="flex items-center gap-2 text-lg font-semibold text-slate-900 mb-4">
                  <span>💰</span> Budget Analysis
                  <span className="text-xs font-normal text-slate-400 capitalize">{budget.budgetLevel}</span>
                </h3>

                {/* Total cost */}
                <div className="bg-gradient-to-r from-emerald-50 to-teal-50 rounded-xl p-4 mb-5">
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm text-slate-600">Estimated Total Cost</span>
                    <span className="text-2xl font-bold text-slate-900">{budget.currency} ${budget.estimatedTotalCost.total.toLocaleString()}</span>
                  </div>
                  {formData.budgetAmount !== undefined && (
                    <div className="mt-2 flex items-baseline justify-between text-sm">
                      <span className="text-slate-500">Your Budget</span>
                      <span className={`font-medium ${budget.estimatedTotalCost.total <= formData.budgetAmount ? 'text-green-600' : 'text-red-600'}`}>
                        ${formData.budgetAmount.toLocaleString()}
                        {budget.estimatedTotalCost.total <= formData.budgetAmount
                          ? ` · $${(formData.budgetAmount - budget.estimatedTotalCost.total).toLocaleString()} under`
                          : ` · $${(budget.estimatedTotalCost.total - formData.budgetAmount).toLocaleString()} over`}
                      </span>
                    </div>
                  )}
                  <div className="mt-3 grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                    <CostChip label="Stay" amount={budget.estimatedTotalCost.accommodation} />
                    <CostChip label="Food" amount={budget.estimatedTotalCost.food} />
                    <CostChip label="Transport" amount={budget.estimatedTotalCost.transportation} />
                    <CostChip label="Activities" amount={budget.estimatedTotalCost.activities} />
                    <CostChip label="Misc" amount={budget.estimatedTotalCost.miscellaneous} />
                  </div>
                </div>

                {/* Per-day costs */}
                {budget.perDayCost.length > 0 && (
                  <div className="mb-5">
                    <p className="text-xs font-semibold uppercase text-slate-500 mb-2">Per-Day Breakdown</p>
                    <div className="space-y-2">
                      {budget.perDayCost.map((d) => (
                        <div key={d.day} className="flex items-center justify-between text-sm">
                          <span className="text-slate-600">Day {d.day}</span>
                          <div className="flex items-center gap-3">
                            <span className="text-xs text-slate-400">{d.breakdown.map(b => b.item).join(", ")}</span>
                            <span className="font-medium text-slate-900">${d.estimatedCost}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Cost warnings */}
                {budget.costWarnings.length > 0 && (
                  <div className="mb-4">
                    <p className="text-xs font-semibold uppercase text-slate-500 mb-2">⚠️ Cost Warnings</p>
                    <ul className="space-y-1">{budget.costWarnings.map((w, i) => <li key={i} className="text-sm text-orange-600 flex gap-2"><span>•</span><span>{w}</span></li>)}</ul>
                  </div>
                )}

                {/* Cheaper alternatives */}
                {budget.alternatives.length > 0 && (
                  <div className="mb-4">
                    <p className="text-xs font-semibold uppercase text-slate-500 mb-2">💡 Cheaper Alternatives</p>
                    <div className="space-y-2">
                      {budget.alternatives.map((alt, i) => (
                        <div key={i} className="flex items-start gap-2 text-sm bg-slate-50 rounded-lg p-2.5">
                          <div className="flex-1">
                            <span className="text-slate-400 line-through">{alt.original}</span>
                            <span className="text-slate-400 mx-1">→</span>
                            <span className="text-slate-700">{alt.alternative}</span>
                          </div>
                          <span className="text-green-600 font-medium text-xs">Save ${alt.savings}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Budget tips */}
                {budget.budgetTips.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold uppercase text-slate-500 mb-2">Budget Tips</p>
                    <ul className="space-y-1">{budget.budgetTips.map((tip, i) => <li key={i} className="text-sm text-slate-600 flex gap-2"><span className="text-slate-300">•</span><span>{tip}</span></li>)}</ul>
                  </div>
                )}
              </div>
            )}

            {/* Review Panel */}
            {review && (
              <div className="bg-white rounded-2xl ring-1 ring-slate-200 p-6">
                <h3 className="flex items-center gap-2 text-lg font-semibold text-slate-900 mb-4">
                  <span>✅</span> Review & Quality Assessment
                </h3>

                {/* Score cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
                  <ScoreCard label="Pacing" score={review.scores.pacing} />
                  <ScoreCard label="Interest Coverage" score={review.scores.interestCoverage} />
                  <ScoreCard label="Feasibility" score={review.scores.feasibility} />
                  <ScoreCard label="Budget Alignment" score={review.scores.budgetAlignment} />
                </div>

                {/* Strengths */}
                {review.strengths.length > 0 && (
                  <div className="mb-4">
                    <p className="text-xs font-semibold uppercase text-green-600 mb-2">✓ Strengths</p>
                    <ul className="space-y-1">{review.strengths.map((s, i) => <li key={i} className="text-sm text-slate-700 flex gap-2"><span className="text-green-500">✓</span><span>{s}</span></li>)}</ul>
                  </div>
                )}

                {/* Issues */}
                {review.issues.length > 0 && (
                  <div className="mb-4">
                    <p className="text-xs font-semibold uppercase text-slate-500 mb-2">Issues Found</p>
                    <div className="space-y-2">
                      {review.issues.map((issue, i) => (
                        <div key={i} className="flex items-start gap-2 text-sm bg-slate-50 rounded-lg p-3">
                          <span className={`text-xs font-medium px-2 py-0.5 rounded ${SEVERITY_COLORS[issue.severity]} capitalize shrink-0`}>{issue.severity}</span>
                          <div className="flex-1">
                            <p className="text-slate-700">{issue.description}</p>
                            <p className="text-xs text-slate-400 mt-0.5">💡 {issue.suggestion}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Improvements */}
                {review.improvements.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold uppercase text-slate-500 mb-2">Recommended Improvements</p>
                    <ul className="space-y-1">{review.improvements.map((imp, i) => <li key={i} className="text-sm text-slate-600 flex gap-2"><span className="text-slate-300">•</span><span>{imp}</span></li>)}</ul>
                  </div>
                )}
              </div>
            )}

            {/* Sources */}
            {sources.length > 0 && (
              <div className="bg-white rounded-2xl ring-1 ring-slate-200 p-6">
                <h3 className="text-sm font-semibold text-slate-900 mb-3">Research Sources</h3>
                <ul className="space-y-1.5">
                  {sources.map((source, index) => (
                    <li key={index}><a href={source} target="_blank" rel="noopener noreferrer" className="text-sm text-indigo-600 hover:text-indigo-800 hover:underline break-words">{source}</a></li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// --- Helpers ---

const inputClass = 'w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-900 text-sm shadow-sm transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 placeholder:text-slate-400';

function statusIcon(status: string): string {
  switch (status) { case 'done': return '✅'; case 'error': return '❌'; case 'streaming': return '⚡'; default: return '🔄'; }
}
function statusBadge(status: string): string {
  switch (status) { case 'done': return 'bg-green-100 text-green-700'; case 'error': return 'bg-red-100 text-red-700'; case 'streaming': return 'bg-amber-100 text-amber-700'; default: return 'bg-blue-100 text-blue-700'; }
}
function scoreColor(score: number): string {
  if (score >= 8) return 'bg-green-100 text-green-700'; if (score >= 6) return 'bg-yellow-100 text-yellow-700'; if (score >= 4) return 'bg-orange-100 text-orange-700'; return 'bg-red-100 text-red-700';
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (<div><label className="block text-sm font-medium text-slate-700 mb-1.5">{label}</label>{children}</div>);
}
function Pill({ children }: { children: React.ReactNode }) {
  return (<span className="inline-flex items-center rounded-full bg-white/20 px-2.5 py-1 font-medium">{children}</span>);
}
function ActivityTab({ label, count, badge, active, onClick }: { label: string; count?: number; badge?: string; active: boolean; onClick: () => void }) {
  return (<button onClick={onClick} className={`px-4 py-2.5 text-sm font-medium transition-colors border-b-2 ${active ? 'border-indigo-500 text-slate-900' : 'border-transparent text-slate-500 hover:text-slate-700'}`}>{label}{count !== undefined && count > 0 && <span className="ml-1.5 inline-flex items-center justify-center rounded-full bg-slate-200 px-1.5 py-0.5 text-xs text-slate-600">{count}</span>}{badge && <span className="ml-1.5 text-green-600 text-xs">{badge}</span>}</button>);
}
function InfoCard({ title, icon, items }: { title: string; icon: string; items: string[] }) {
  return (<div className="bg-white rounded-2xl ring-1 ring-slate-200 p-6"><h4 className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-3"><span>{icon}</span> {title}</h4><ul className="space-y-2">{items.map((item, i) => <li key={i} className="text-sm text-slate-600 flex gap-2"><span className="text-slate-300">•</span><span>{item}</span></li>)}</ul></div>);
}
function CostChip({ label, amount }: { label: string; amount: number }) {
  return (<div className="text-center"><p className="text-slate-400">{label}</p><p className="font-medium text-slate-700">${amount}</p></div>);
}
function ScoreCard({ label, score }: { label: string; score: number }) {
  return (<div className="text-center bg-slate-50 rounded-lg p-3"><p className={`text-2xl font-bold ${scoreColor(score)}`}>{score.toFixed(1)}</p><p className="text-xs text-slate-500 mt-1">{label}</p></div>);
}
function Spinner() {
  return (<svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>);
}
