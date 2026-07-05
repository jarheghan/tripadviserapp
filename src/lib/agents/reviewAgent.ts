import {
  ReviewFeedbackSchema,
  type ReviewFeedback,
  type TripInput,
  type TripPlanResponse,
  type BudgetAnalysis,
} from "../schemas/trip";
import { invokeStructured } from "../llm/model";

export async function runReviewAgent(
  tripInput: TripInput,
  plan: TripPlanResponse,
  budget: BudgetAnalysis
): Promise<ReviewFeedback> {
  const itineraryText = plan.dailyItinerary
    .map(
      (d) =>
        `Day ${d.day}: Morning(${d.morning.length} activities), Afternoon(${d.afternoon.length}), Evening(${d.evening.length})`
    )
    .join("\n");

  const interestsList = tripInput.interests
    .split(",")
    .map((i) => i.trim())
    .filter(Boolean);

  const budgetAmountText = tripInput.budgetAmount
    ? `- Traveler's Budget: $${tripInput.budgetAmount}`
    : "";

  const prompt = `You are a travel itinerary review agent. Review the following itinerary for quality, feasibility, and alignment with the traveler's preferences.

### Traveler Preferences
- Destination: ${tripInput.destination}
- Travelers: ${tripInput.travelers}
- Budget Level: ${tripInput.budgetLevel}
${budgetAmountText}
- Interests: ${interestsList.join(", ")}
- Pace: ${tripInput.pace}
- Dates: ${tripInput.startDate} to ${tripInput.endDate}

### Itinerary Summary
- ${plan.dailyItinerary.length} day(s)
- Summary: ${plan.summary}
- Daily activity counts:
${itineraryText}

### Budget Analysis
- Estimated total: $${budget.estimatedTotalCost.total} ${budget.currency}
- Budget level: ${budget.budgetLevel}
${tripInput.budgetAmount ? `- Traveler's target budget: $${tripInput.budgetAmount}` : ""}
- Cost warnings: ${budget.costWarnings.length}
- Cheaper alternatives suggested: ${budget.alternatives.length}

### Review Criteria
Score each dimension from 1-10:

1. **Pacing** (${tripInput.pace} expected): Is the number of activities per day appropriate for the requested pace? "relaxed" = 1-2 activities per time block, "moderate" = 2-3, "busy" = 3-4.
2. **Interest Coverage**: Do the activities reflect the traveler's stated interests (${interestsList.join(", ")})? Are key interests represented across the days?
3. **Feasibility**: Are the activities realistic? Can they actually be done in the time allocated? Are locations geographically sensible (not jumping across the city every hour)?
4. **Budget Alignment**: Does the itinerary match the budget level (${tripInput.budgetLevel})?${
        tripInput.budgetAmount
          ? ` Does the estimated total ($${budget.estimatedTotalCost.total}) fit within the traveler's budget of $${tripInput.budgetAmount}? Flag over-budget issues.`
          : ""
      } Are there activities that seem too expensive for the budget?

Also provide:
- 2-4 strengths of the itinerary
- Any issues found (with severity: low/medium/high) and suggestions to fix them
- 2-4 actionable improvements

### Itinerary Activities (for reference)
${plan.dailyItinerary
  .map(
    (d) =>
      `Day ${d.day}: Morning: ${d.morning.join("; ")}. Afternoon: ${d.afternoon.join("; ")}. Evening: ${d.evening.join("; ")}.`
  )
  .join("\n")}`;

  return invokeStructured<ReviewFeedback>(ReviewFeedbackSchema, [
    ["system", "You are a travel itinerary quality review agent. You critically evaluate itineraries for pacing, interest coverage, feasibility, and budget alignment. You are thorough but constructive. You always return data that matches the required schema exactly."],
    ["human", prompt],
  ]);
}
