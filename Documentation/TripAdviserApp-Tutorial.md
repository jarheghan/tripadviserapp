# Trip Adviser Application - Step by Step Tutorial

## Table of Contents
1. [Introduction](#introduction)
2. [Project Setup](#project-setup)
3. [Multi-Agent Architecture (LangGraph)](#multi-agent-architecture-langgraph)
4. [Agent Specifications](#agent-specifications)
5. [LangGraph Orchestration](#langgraph-orchestration)
6. [Backend API (SSE Streaming)](#backend-api-sse-streaming)
7. [Frontend Development](#frontend-development)
8. [LLM Integration (OpenRouter + Structured Output)](#llm-integration-openrouter--structured-output)
9. [Web Search Functionality (DDG + Wikipedia)](#web-search-functionality-ddg--wikipedia)
10. [Agent Activity Panel](#agent-activity-panel)
11. [Budget Analysis Panel](#budget-analysis-panel)
12. [Review & Quality Panel](#review--quality-panel)
13. [Markdown Generation](#markdown-generation)
14. [Data Schemas](#data-schemas)
15. [Environment Configuration](#environment-configuration)
16. [Running the Application](#running-the-application)
17. [Key Features](#key-features)
18. [Troubleshooting](#troubleshooting)
19. [Future Enhancements](#future-enhancements)

## Introduction

The Trip Adviser Application is a Next.js web app that generates personalized trip itineraries using a **multi-agent pipeline** orchestrated by **LangGraph**. Four specialized AI agents work in sequence:

1. **Research Agent** — searches DuckDuckGo + Wikipedia and organizes findings
2. **Planning Agent** — creates the day-by-day itinerary from research
3. **Budget Agent** — analyzes costs and provides financial advice
4. **Review Agent** — evaluates the itinerary for quality and feasibility

Each agent's activity is streamed to the UI in real time via Server-Sent Events, giving the user full transparency into the AI's work.

## Project Setup

### 1. Initialize Next.js Project
```bash
npx create-next-app@latest trip-adviser-app
cd trip-adviser-app
```

### 2. Install Required Dependencies
```bash
npm install @langchain/core @langchain/openai @langchain/langgraph axios zod --legacy-peer-deps
```

### 3. Project Structure
```
trip-adviser-app/
├── src/
│   ├── app/
│   │   ├── api/itinerary/route.ts   # SSE streaming API endpoint
│   │   ├── page.tsx                  # Landing page
│   │   ├── trip/page.tsx            # Trip planner UI + agent panels
│   │   ├── globals.css
│   │   └── layout.tsx
│   ├── lib/
│   │   ├── agents/
│   │   │   ├── orchestrator.ts      # LangGraph StateGraph pipeline
│   │   │   ├── researchAgent.ts     # Agent 1: search + organize
│   │   │   ├── planningAgent.ts     # Agent 2: itinerary creation
│   │   │   ├── budgetAgent.ts       # Agent 3: cost analysis
│   │   │   └── reviewAgent.ts       # Agent 4: quality review
│   │   ├── llm/
│   │   │   └── model.ts             # Shared LLM helper (OpenRouter)
│   │   ├── schemas/
│   │   │   └── trip.ts              # All Zod schemas
│   │   ├── tools/
│   │   │   └── webSearch.ts         # DDG + Wikipedia search
│   │   └── markdown.ts              # Deterministic markdown generator
├── Documentation/
├── .env
└── package.json
```

## Multi-Agent Architecture (LangGraph)

The app uses **LangGraph's `StateGraph`** to orchestrate 4 agents in a linear pipeline. LangGraph manages the state that flows between agents and handles the graph execution.

```
User submits form
       │
       ▼
┌──────────────────────────────────────────────────┐
│  LangGraph StateGraph                            │
│                                                  │
│  START → research → planning → budget → review → END
│                                                  │
│  State flows between nodes:                      │
│  • tripInput (constant)                         │
│  • searchResults (set by research)               │
│  • research (set by research)                   │
│  • plan (set by planning)                        │
│  • budget (set by budget)                       │
│  • review (set by review)                        │
└──────────────────────────────────────────────────┘
       │
       ▼ (SSE stream with per-agent events)
```

### Data Flow

```
1. Research Agent
   ├─ Calls performWebSearch() (DDG + Wikipedia APIs)
   ├─ Sends raw results to LLM with ResearchContextSchema
   └─ Output: ResearchContext (organized attractions, transport, weather, etc.)

2. Planning Agent
   ├─ Receives TripInput + ResearchContext
   ├─ Sends enhanced prompt to LLM with TripPlanResponseSchema
   └─ Output: TripPlanResponse (day-by-day itinerary)

3. Budget Agent
   ├─ Receives TripInput + TripPlanResponse + ResearchContext
   ├─ Sends itinerary to LLM with BudgetAnalysisSchema
   └─ Output: BudgetAnalysis (cost breakdown, tips, warnings, alternatives)

4. Review Agent
   ├─ Receives TripInput + TripPlanResponse + BudgetAnalysis
   ├─ Sends everything to LLM with ReviewFeedbackSchema
   └─ Output: ReviewFeedback (scores, strengths, issues, improvements)
```

## Agent Specifications

### 1. Research Agent (`src/lib/agents/researchAgent.ts`)

**Role**: Gather and organize real-world information about the destination.

**Process**:
1. Calls `performWebSearch(destination)` — queries DuckDuckGo Instant Answer API + Wikipedia API in parallel
2. Sends raw search results to the LLM with a prompt to categorize them
3. LLM returns structured `ResearchContext` with:
   - Overview (2-3 sentences)
   - Attractions (name, description, URL)
   - Transportation tips
   - Safety and customs advice
   - Expected weather
   - Local events
   - Additional local tips

**Key**: Uses real URLs from search results — never fabricates URLs.

### 2. Planning Agent (`src/lib/agents/planningAgent.ts`)

**Role**: Create a detailed day-by-day itinerary using the research as grounding.

**Input**: `TripInput` + `ResearchContext`

**Output**: `TripPlanResponse` (day-by-day with morning/afternoon/evening activities, tips, packing list)

**Enhancement over V1**: The prompt now receives *organized* research (categorized attractions, transport tips, weather) instead of raw search snippets, producing better-grounded itineraries.

### 3. Budget Agent (`src/lib/agents/budgetAgent.ts`)

**Role**: Analyze the itinerary against the user's budget level and provide financial advice.

**Input**: `TripInput` + `TripPlanResponse` + `ResearchContext`

**Output**: `BudgetAnalysis` with:
- Estimated total cost broken down by category (accommodation, food, transport, activities, misc)
- Per-day cost breakdown with itemized costs
- Budget tips specific to the destination
- Cost warnings for activities that seem too expensive
- Cheaper alternatives with estimated savings

### 4. Review Agent (`src/lib/agents/reviewAgent.ts`)

**Role**: Validate the itinerary for quality, feasibility, and coverage.

**Input**: `TripInput` + `TripPlanResponse` + `BudgetAnalysis`

**Output**: `ReviewFeedback` with:
- Overall score (1-10)
- Category scores: pacing, interest coverage, feasibility, budget alignment
- Strengths of the itinerary
- Issues found (with severity: low/medium/high) and suggestions
- Actionable improvements

## LangGraph Orchestration

### Orchestrator (`src/lib/agents/orchestrator.ts`)

The orchestrator builds a LangGraph `StateGraph` with 4 nodes connected in a linear pipeline:

```typescript
import { StateGraph, START, END, Annotation } from "@langchain/langgraph";

// Define the state schema that flows between agents
const GraphState = Annotation.Root({
  tripInput: Annotation<TripInput>,
  searchResults: Annotation<SearchContext[]>,
  research: Annotation<ResearchContext>,
  plan: Annotation<TripPlanResponse>,
  budget: Annotation<BudgetAnalysis>,
  review: Annotation<ReviewFeedback>,
});

// Build the graph
const graph = new StateGraph(GraphState)
  .addNode("research", createResearchNode(emit))
  .addNode("planning", createPlanningNode(emit))
  .addNode("budget", createBudgetNode(emit))
  .addNode("review", createReviewNode(emit))
  .addEdge(START, "research")
  .addEdge("research", "planning")
  .addEdge("planning", "budget")
  .addEdge("budget", "review")
  .addEdge("review", END)
  .compile();

// Execute
const finalState = await graph.invoke({ tripInput, searchResults: [] });
```

### Event Emission

Each node is wrapped with an `emit` callback that sends `AgentEvent` objects to the SSE stream:

```typescript
type AgentEvent =
  | { type: "agent-start"; agent: string; message: string; timestamp: number }
  | { type: "agent-done"; agent: string; data: unknown; timestamp: number }
  | { type: "search"; query: string; results: SearchContext[]; count: number; timestamp: number }
  | { type: "error"; error: string; timestamp: number }
  | { type: "done"; plan; budget; review; research; sources; timestamp: number };
```

## Backend API (SSE Streaming)

### Itinerary API Route (`src/app/api/itinerary/route.ts`)

The API endpoint returns a `text/event-stream` response. It calls the LangGraph orchestrator and forwards each agent event as an SSE event:

```typescript
export async function POST(request: Request) {
  // ... validate input ...

  const stream = new ReadableStream({
    async start(controller) {
      await runOrchestrator(tripInput, (event: AgentEvent) => {
        switch (event.type) {
          case 'agent-start':
            controller.enqueue(sse('activity', { step: event.agent, status: 'running', ... }));
            break;
          case 'agent-done':
            controller.enqueue(sse('activity', { step: event.agent, status: 'done', ... }));
            controller.enqueue(sse(`agent-${event.agent}`, event.data));
            break;
          case 'search':
            controller.enqueue(sse('search', { query, results, count }));
            break;
          case 'done':
            const markdown = generateMarkdown(event.plan);
            controller.enqueue(sse('done', { markdown, plan, budget, review, research, sources }));
            break;
        }
      });
      controller.close();
    },
  });

  return new Response(stream, { headers: { 'Content-Type': 'text/event-stream', ... } });
}
```

### SSE Event Types

| Event | Data | Description |
|-------|------|-------------|
| `activity` | `{ step, status, message, timestamp }` | Agent lifecycle event (running/done) |
| `search` | `{ query, results, count }` | Raw search results from research agent |
| `agent-research` | `ResearchContext` | Research agent completed |
| `agent-planning` | `TripPlanResponse` | Planning agent completed |
| `agent-budget` | `BudgetAnalysis` | Budget agent completed |
| `agent-review` | `ReviewFeedback` | Review agent completed |
| `done` | `{ markdown, plan, budget, review, research, sources }` | All agents complete |
| `error` | `{ error }` | Error occurred |

## Frontend Development

### Trip Page (`src/app/trip/page.tsx`)

The main page includes:

1. **Form**: Same trip input form (destination, dates, travelers, budget, pace, interests)
2. **Agent Pipeline Indicator**: Visual progress bar showing which agent is currently running:
   ```
   🔍 research → 📅 planning → 💰 budget → ✅ review
   ```
3. **Agent Activity Panel** (collapsible, 3 tabs):
   - **Activity Log**: Timestamped log of every agent step
   - **Search Results**: Raw DDG/Wikipedia results with titles, snippets, URLs
   - **Research**: Organized research context (overview, attractions, weather, transport, safety)
4. **Itinerary Display**: Day-by-day cards with morning/afternoon/evening columns
5. **Budget Analysis Panel**: Total cost, per-day breakdown, cost warnings, cheaper alternatives, budget tips
6. **Review Panel**: Overall score, category scores, strengths, issues with severity badges, improvements
7. **View Toggle**: Card / Markdown / JSON views (appears when all agents complete)

### SSE Stream Consumption

```typescript
const reader = response.body.getReader();
const decoder = new TextDecoder();
let buffer = '';

while (true) {
  const { done, value } = await reader.read();
  if (done) break;

  buffer += decoder.decode(value, { stream: true });
  const lines = buffer.split('\n');
  buffer = lines.pop() ?? '';

  // Parse SSE events and update UI progressively:
  // - 'activity' → update agent pipeline indicator + activity log
  // - 'search' → populate search results tab
  // - 'agent-research' → populate research tab
  // - 'agent-planning' → show itinerary
  // - 'agent-budget' → show budget panel
  // - 'agent-review' → show review panel
  // - 'done' → finalize with markdown
}
```

## LLM Integration (OpenRouter + Structured Output)

### Shared LLM Helper (`src/lib/llm/model.ts`)

All agents share the same LLM configuration via `createModel()` and structured output via `streamStructured()` / `invokeStructured()`:

```typescript
export function createModel() {
  return new ChatOpenAI({
    model: process.env.LLM_MODEL ?? "openai/gpt-4o-mini",
    temperature: 0.7,
    apiKey: process.env.OPENROUTER_API_KEY,
    configuration: {
      baseURL: "https://openrouter.ai/api/v1",
      defaultHeaders: { "HTTP-Referer": ..., "X-Title": "AI Trip Planner" },
    },
  });
}

export async function invokeStructured<T>(schema, messages): Promise<T> {
  const model = createModel();
  const structuredModel = model.withStructuredOutput(schema, { name: "output" });
  // ... retry with backoff on 429 ...
  return await structuredModel.invoke(messages);
}
```

**Key**: Each agent calls `invokeStructured()` with its own Zod schema, so the LLM is forced to return JSON matching that agent's expected output shape.

## Web Search Functionality (DDG + Wikipedia)

### Web Search Tool (`src/lib/tools/webSearch.ts`)

Two free JSON APIs run in parallel:

1. **DuckDuckGo Instant Answer API** (`api.duckduckgo.com`) — destination summary + related topics
2. **Wikipedia API** (`en.wikipedia.org`) — searches for tourism/attractions articles, fetches summaries

Results are merged and deduplicated by URL. No scraping, no CAPTCHAs, no extra API keys.

## Agent Activity Panel

The activity panel has 3 tabs:

### Activity Log Tab
Timestamped log with agent icons and status:
- 🔍 Research Agent: Searching for "Paris, France" via DuckDuckGo & Wikipedia…
- ✅ Research Agent completed
- 📅 Planning Agent: Creating day-by-day itinerary from research…
- ✅ Planning Agent completed
- 💰 Budget Agent: Analyzing costs and budget alignment…
- ✅ Budget Agent completed
- ✅ Review Agent: Reviewing itinerary quality and feasibility…
- ✅ Review Agent completed

### Search Results Tab
Raw search results with title, snippet, and clickable URL.

### Research Tab
Organized research context: overview, weather, attractions, transportation, safety & customs.

## Budget Analysis Panel

Displays the Budget Agent's output:

- **Total estimated cost** with category breakdown (accommodation, food, transport, activities, misc)
- **Per-day cost** breakdown with itemized costs
- **Cost warnings** for expensive activities
- **Cheaper alternatives** with estimated savings (original → alternative, save $X)
- **Budget tips** specific to the destination

## Review & Quality Panel

Displays the Review Agent's output:

- **Overall score** (1-10) with color-coded badge
- **Category scores**: Pacing, Interest Coverage, Feasibility, Budget Alignment
- **Strengths** of the itinerary
- **Issues** with severity badges (low/medium/high) and suggestions
- **Recommended improvements**

## Markdown Generation

### Markdown Generator (`src/lib/markdown.ts`)

Markdown is deterministically derived from the validated `TripPlanResponse` data, ensuring the markdown and JSON never drift apart.

## Data Schemas

All schemas are defined in `src/lib/schemas/trip.ts`:

| Schema | Type | Used By |
|--------|------|---------|
| `SearchContextSchema` | `SearchContext` | Web search, Research Agent |
| `TripInputSchema` | `TripInput` | Form validation, all agents |
| `TripPlanResponseSchema` | `TripPlanResponse` | Planning Agent |
| `ResearchContextSchema` | `ResearchContext` | Research Agent |
| `BudgetAnalysisSchema` | `BudgetAnalysis` | Budget Agent |
| `ReviewFeedbackSchema` | `ReviewFeedback` | Review Agent |
| `AgentStateSchema` | `AgentState` | LangGraph state definition |

## Environment Configuration

### `.env` File

```env
# OpenRouter API Key - Required for LLM functionality
OPENROUTER_API_KEY=''

# Model to use (provider/model form). Examples:
#   openai/gpt-4o-mini
#   z-ai/glm-5.2
#   anthropic/claude-3.5-sonnet
LLM_MODEL='openai/gpt-4o-mini'

# Your app URL (sent as HTTP-Referer header to OpenRouter)
APP_URL='http://localhost:3000'
```

## Running the Application

### Setup
```bash
npm install --legacy-peer-deps
# Set OPENROUTER_API_KEY in .env
npm run dev
```

Visit `http://localhost:3000/trip`

### Testing the API
```bash
curl -N -X POST http://localhost:3000/api/itinerary \
  -H "Content-Type: application/json" \
  -d '{
    "destination": "Paris, France",
    "startDate": "2026-04-10",
    "endDate": "2026-04-14",
    "travelers": 2,
    "budgetLevel": "mid",
    "interests": "history, food, culture",
    "pace": "moderate"
  }'
```

## Key Features

1. **Multi-Agent Pipeline (LangGraph)**: 4 specialized agents (research, planning, budget, review) orchestrated via LangGraph StateGraph
2. **Full Transparency**: Agent activity panel shows every step — search results, research context, agent progress
3. **Budget Analysis**: Detailed cost breakdown, per-day costs, cost warnings, cheaper alternatives
4. **Quality Review**: Scores for pacing, interest coverage, feasibility, budget alignment — plus issues and improvements
5. **Streaming**: All agent activity streams live via SSE
6. **OpenRouter**: Use any LLM provider through a single API key
7. **Structured Output**: LangChain `.withStructuredOutput()` guarantees valid JSON
8. **Free Web Search**: DuckDuckGo + Wikipedia APIs — no extra keys
9. **Retry with Backoff**: Automatic retry on rate-limit (429) errors
10. **Modern UI**: Agent pipeline indicator, budget panel, review panel, day cards

## Troubleshooting

1. **"OpenRouter API key is not configured"**: Add `OPENROUTER_API_KEY` to `.env`
2. **429 Rate Limit**: The app retries automatically. If it persists, switch `LLM_MODEL` to a different provider
3. **"No search results"**: DDG/Wikipedia APIs may be temporarily unavailable — the LLM still generates from its own knowledge
4. **Build errors with @langchain**: Use `--legacy-peer-deps` flag when installing packages
5. **Module not found errors**: Ensure `@langchain/core` is up to date (`npm install @langchain/core@latest --legacy-peer-deps`)

## Future Enhancements

1. **Parallel Agents**: Run budget and review agents in parallel (both only need plan + research)
2. **Conditional Routing**: Skip budget/review if user opts out (checkbox in form)
3. **Human-in-the-Loop**: LangGraph interrupt to let user approve the plan before budget/review
4. **Map Integration**: Visualize trip locations
5. **Export Options**: Download itineraries as PDF
6. **Additional Agents**: Weather agent, events agent, booking agent
7. **Caching**: Cache search results and agent outputs for common destinations
8. **LangGraph Checkpointing**: Persist graph state for resumable sessions
