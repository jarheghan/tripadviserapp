import {
  BudgetAnalysisSchema,
  type BudgetAnalysis,
  type TripInput,
  type TripPlanResponse,
  type ResearchContext,
} from "../schemas/trip";
import { invokeStructured } from "../llm/model";

export async function runBudgetAgent(
  tripInput: TripInput,
  plan: TripPlanResponse,
  research: ResearchContext
): Promise<BudgetAnalysis> {
  const itineraryText = plan.dailyItinerary
    .map(
      (d) =>
        `Day ${d.day} (${d.date}):\n  Morning: ${d.morning.join(", ")}\n  Afternoon: ${d.afternoon.join(", ")}\n  Evening: ${d.evening.join(", ")}`
    )
    .join("\n\n");

  const budgetLabels: Record<string, string> = {
    low: "budget-conscious (backpacker/frugal)",
    mid: "mid-range (comfortable but reasonable)",
    high: "luxury (premium experiences)",
  };

  const budgetAmountText = tripInput.budgetAmount
    ? `- Traveler's Budget: $${tripInput.budgetAmount} (total for all travelers)\n  This is the user's actual budget. Compare your estimated total against it and highlight if the trip is over or under budget.`
    : "";

  const prompt = `You are a travel budget agent. Analyze the following itinerary and provide a detailed budget breakdown and financial advice.

### Trip Info
- Destination: ${tripInput.destination}
- Travelers: ${tripInput.travelers}
- Budget Level: ${budgetLabels[tripInput.budgetLevel]}
${budgetAmountText}
- Dates: ${tripInput.startDate} to ${tripInput.endDate}
- Pace: ${tripInput.pace}

### Destination Context
- Weather: ${research.weather}
- Transportation tips: ${research.transportation.join("; ")}

### Itinerary to Analyze
${itineraryText}

### Tips from planner
${plan.tips.join("; ")}

### Requirements
1. Estimate costs for the FULL trip (all ${tripInput.travelers} traveler(s)), broken down by category: accommodation, food, transportation, activities, miscellaneous.
2. Provide a per-day cost breakdown with itemized costs for each day.
3. Give 3-5 budget tips specific to this destination and budget level.
4. Flag any activities that seem too expensive for the stated budget level (costWarnings).${
      tripInput.budgetAmount
        ? `\n5. Compare the estimated total against the user's budget of $${tripInput.budgetAmount}. If over budget, highlight what to cut. If under, note the surplus.`
        : ""
    }
${tripInput.budgetAmount ? "6" : "5"}. Suggest 2-4 cheaper alternatives for costly activities with estimated savings.
${tripInput.budgetAmount ? "7" : "6"}. Use USD as the currency.
${tripInput.budgetAmount ? "8" : "7"}. Be realistic — base estimates on the destination's typical price levels.`;

  return invokeStructured<BudgetAnalysis>(BudgetAnalysisSchema, [
    ["system", "You are a travel budget analysis agent. You provide realistic, detailed cost breakdowns and financial advice for trips. You always return data that matches the required schema exactly."],
    ["human", prompt],
  ]);
}
