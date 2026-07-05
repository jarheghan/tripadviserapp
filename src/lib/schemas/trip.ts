import { z } from 'zod';

// Search Context Schema
export const SearchContextSchema = z.object({
  title: z.string(),
  snippet: z.string(),
  url: z.string().url(),
});

export type SearchContext = z.infer<typeof SearchContextSchema>;

// Trip Plan Response Schema
export const TripPlanResponseSchema = z.object({
  destination: z.string(),
  dateRange: z.object({
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }),
  summary: z.string(),
  dailyItinerary: z.array(
    z.object({
      day: z.number(),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      morning: z.array(z.string()),
      afternoon: z.array(z.string()),
      evening: z.array(z.string()),
    })
  ),
  tips: z.array(z.string()),
  packingList: z.array(z.string()),
  sources: z.array(z.string().url()),
});

export type TripPlanResponse = z.infer<typeof TripPlanResponseSchema>;

// Trip Input Schema
export const TripInputSchema = z.object({
  destination: z.string().min(1),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  travelers: z.number().min(1),
  budgetLevel: z.enum(['low', 'mid', 'high']),
  budgetAmount: z.number().min(0).optional(),
  interests: z.string().min(1),
  pace: z.enum(['relaxed', 'moderate', 'busy']),
});

export type TripInput = z.infer<typeof TripInputSchema>;

// ─── Multi-Agent Schemas ───────────────────────────────────────────

// Research Context — output of the Research Agent
export const ResearchContextSchema = z.object({
  destination: z.string(),
  overview: z.string(),
  attractions: z.array(
    z.object({
      name: z.string(),
      description: z.string(),
      url: z.string().url(),
    })
  ),
  transportation: z.array(z.string()),
  safetyAndCustoms: z.array(z.string()),
  weather: z.string(),
  events: z.array(z.string()),
  localTips: z.array(z.string()),
});

export type ResearchContext = z.infer<typeof ResearchContextSchema>;

// Budget Analysis — output of the Budget Agent
export const BudgetAnalysisSchema = z.object({
  budgetLevel: z.string(),
  currency: z.string().default('USD'),
  estimatedTotalCost: z.object({
    accommodation: z.number(),
    food: z.number(),
    transportation: z.number(),
    activities: z.number(),
    miscellaneous: z.number(),
    total: z.number(),
  }),
  perDayCost: z.array(
    z.object({
      day: z.number(),
      estimatedCost: z.number(),
      breakdown: z.array(
        z.object({
          item: z.string(),
          cost: z.number(),
        })
      ),
    })
  ),
  budgetTips: z.array(z.string()),
  costWarnings: z.array(z.string()),
  alternatives: z.array(
    z.object({
      original: z.string(),
      alternative: z.string(),
      savings: z.number(),
    })
  ),
});

export type BudgetAnalysis = z.infer<typeof BudgetAnalysisSchema>;

// Review Feedback — output of the Review Agent
export const ReviewFeedbackSchema = z.object({
  overallScore: z.number().min(1).max(10),
  scores: z.object({
    pacing: z.number().min(1).max(10),
    interestCoverage: z.number().min(1).max(10),
    feasibility: z.number().min(1).max(10),
    budgetAlignment: z.number().min(1).max(10),
  }),
  strengths: z.array(z.string()),
  issues: z.array(
    z.object({
      severity: z.enum(['low', 'medium', 'high']),
      description: z.string(),
      suggestion: z.string(),
    })
  ),
  improvements: z.array(z.string()),
});

export type ReviewFeedback = z.infer<typeof ReviewFeedbackSchema>;

// ─── Agent State (LangGraph state) ────────────────────────────────

export const AgentStateSchema = z.object({
  tripInput: TripInputSchema,
  searchResults: z.array(SearchContextSchema).optional(),
  research: ResearchContextSchema.optional(),
  plan: TripPlanResponseSchema.optional(),
  budget: BudgetAnalysisSchema.optional(),
  review: ReviewFeedbackSchema.optional(),
});

export type AgentState = z.infer<typeof AgentStateSchema>;
