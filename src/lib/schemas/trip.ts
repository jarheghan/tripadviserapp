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
  interests: z.string().min(1),
  pace: z.enum(['relaxed', 'moderate', 'busy']),
});

export type TripInput = z.infer<typeof TripInputSchema>;
