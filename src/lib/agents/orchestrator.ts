import { StateGraph, START, END, Annotation } from "@langchain/langgraph";
import type {
  TripInput,
  ResearchContext,
  TripPlanResponse,
  BudgetAnalysis,
  ReviewFeedback,
  SearchContext,
} from "../schemas/trip";
import { runResearchAgent } from "./researchAgent";
import { runPlanningAgent } from "./planningAgent";
import { runBudgetAgent } from "./budgetAgent";
import { runReviewAgent } from "./reviewAgent";

// ─── Agent Event Types (for SSE) ──────────────────────────────────

export type AgentEvent =
  | { type: "agent-start"; agent: string; message: string; timestamp: number }
  | { type: "agent-partial"; agent: string; data: unknown; timestamp: number }
  | { type: "agent-done"; agent: string; data: unknown; timestamp: number }
  | { type: "search"; query: string; results: SearchContext[]; count: number; timestamp: number }
  | { type: "error"; error: string; timestamp: number }
  | {
      type: "done";
      plan: TripPlanResponse;
      budget: BudgetAnalysis;
      review: ReviewFeedback;
      research: ResearchContext;
      sources: string[];
      timestamp: number;
    };

// ─── Graph State Annotation ───────────────────────────────────────
// LangGraph uses Annotation to define the state schema that flows
// between nodes. Each node reads from and writes to this state.

const GraphState = Annotation.Root({
  tripInput: Annotation<TripInput>,
  searchResults: Annotation<SearchContext[]>,
  research: Annotation<ResearchContext>,
  plan: Annotation<TripPlanResponse>,
  budget: Annotation<BudgetAnalysis>,
  review: Annotation<ReviewFeedback>,
});

type GraphStateType = typeof GraphState.State;

// ─── Graph Nodes ──────────────────────────────────────────────────
// Each node is a function that receives the current state and returns
// a partial state update. The orchestrator wraps these with event
// emission so the UI can track progress.

function createResearchNode(emit: (event: AgentEvent) => void) {
  return async (state: GraphStateType): Promise<Partial<GraphStateType>> => {
    emit({
      type: "agent-start",
      agent: "research",
      message: `Searching for "${state.tripInput.destination}" via DuckDuckGo & Wikipedia…`,
      timestamp: Date.now(),
    });

    const { research, searchResults } = await runResearchAgent(state.tripInput);

    emit({
      type: "search",
      query: state.tripInput.destination,
      results: searchResults as unknown as SearchContext[],
      count: (searchResults as unknown as SearchContext[]).length,
      timestamp: Date.now(),
    });

    emit({
      type: "agent-done",
      agent: "research",
      data: research,
      timestamp: Date.now(),
    });

    return { research, searchResults: searchResults as unknown as SearchContext[] };
  };
}

function createPlanningNode(emit: (event: AgentEvent) => void) {
  return async (state: GraphStateType): Promise<Partial<GraphStateType>> => {
    emit({
      type: "agent-start",
      agent: "planning",
      message: "Creating day-by-day itinerary from research…",
      timestamp: Date.now(),
    });

    const plan = await runPlanningAgent(state.tripInput, state.research);

    emit({
      type: "agent-done",
      agent: "planning",
      data: plan,
      timestamp: Date.now(),
    });

    return { plan };
  };
}

function createBudgetNode(emit: (event: AgentEvent) => void) {
  return async (state: GraphStateType): Promise<Partial<GraphStateType>> => {
    emit({
      type: "agent-start",
      agent: "budget",
      message: "Analyzing costs and budget alignment…",
      timestamp: Date.now(),
    });

    const budget = await runBudgetAgent(state.tripInput, state.plan, state.research);

    emit({
      type: "agent-done",
      agent: "budget",
      data: budget,
      timestamp: Date.now(),
    });

    return { budget };
  };
}

function createReviewNode(emit: (event: AgentEvent) => void) {
  return async (state: GraphStateType): Promise<Partial<GraphStateType>> => {
    emit({
      type: "agent-start",
      agent: "review",
      message: "Reviewing itinerary quality and feasibility…",
      timestamp: Date.now(),
    });

    const review = await runReviewAgent(state.tripInput, state.plan, state.budget);

    emit({
      type: "agent-done",
      agent: "review",
      data: review,
      timestamp: Date.now(),
    });

    return { review };
  };
}

// ─── Orchestrator ─────────────────────────────────────────────────
// Builds the LangGraph StateGraph with a linear pipeline:
//   START → research → planning → budget → review → END
//
// The graph is compiled and invoked. Events are emitted via the
// callback as each node runs.

export async function runOrchestrator(
  tripInput: TripInput,
  emit: (event: AgentEvent) => void
): Promise<void> {
  const graph = new StateGraph(GraphState)
    .addNode("researchNode", createResearchNode(emit))
    .addNode("planningNode", createPlanningNode(emit))
    .addNode("budgetNode", createBudgetNode(emit))
    .addNode("reviewNode", createReviewNode(emit))
    .addEdge(START, "researchNode")
    .addEdge("researchNode", "planningNode")
    .addEdge("planningNode", "budgetNode")
    .addEdge("budgetNode", "reviewNode")
    .addEdge("reviewNode", END)
    .compile();

  try {
    const finalState = await graph.invoke({
      tripInput,
      searchResults: [],
    } as unknown as GraphStateType);

    // Emit the final done event with all results
    emit({
      type: "done",
      plan: finalState.plan,
      budget: finalState.budget,
      review: finalState.review,
      research: finalState.research,
      sources: finalState.plan?.sources ?? [],
      timestamp: Date.now(),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("Orchestrator error:", message);
    emit({ type: "error", error: message, timestamp: Date.now() });
  }
}
