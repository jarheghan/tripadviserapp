import {
  TripPlanResponseSchema,
  type TripPlanResponse,
  type TripInput,
  type ResearchContext,
} from "../schemas/trip";
import { invokeStructured } from "../llm/model";

export async function runPlanningAgent(
  tripInput: TripInput,
  research: ResearchContext
): Promise<TripPlanResponse> {
  const start = new Date(tripInput.startDate);
  const end = new Date(tripInput.endDate);
  const durationDays = Math.max(
    1,
    Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1
  );

  const attractionsList = research.attractions
    .map((a) => `- ${a.name}: ${a.description} (${a.url})`)
    .join("\n");

  const transportList = research.transportation.map((t) => `- ${t}`).join("\n");
  const safetyList = research.safetyAndCustoms.map((s) => `- ${s}`).join("\n");
  const tipsList = research.localTips.map((t) => `- ${t}`).join("\n");

  const budgetAmountText = tripInput.budgetAmount
    ? `- Budget Amount: $${tripInput.budgetAmount} (total for all travelers)`
    : "";

  const prompt = `Create a detailed trip itinerary for the following trip:

### Trip Details
- Destination: ${tripInput.destination}
- Travel Dates: ${tripInput.startDate} to ${tripInput.endDate} (${durationDays} day(s))
- Travelers: ${tripInput.travelers}
- Budget Level: ${tripInput.budgetLevel}
${budgetAmountText}
- Interests: ${tripInput.interests}
- Pace: ${tripInput.pace}

### Destination Research (organized by research agent)
Overview: ${research.overview}

Top Attractions:
${attractionsList}

Transportation:
${transportList}

Safety & Customs:
${safetyList}

Weather: ${research.weather}

Events: ${research.events.map((e) => e).join(", ") || "None noted"}

Local Tips:
${tipsList}

### Requirements
1. Write a concise 2-3 sentence trip summary.
2. Produce one itinerary entry per day (${durationDays} day(s) total). Each day must include morning, afternoon, and evening activity lists.
3. Activities should reflect the traveler's interests, budget level, and preferred pace. ${
      tripInput.budgetAmount
        ? `Keep the total cost of activities within the $${tripInput.budgetAmount} budget. Choose activities that fit this budget constraint.`
        : ""
    }
4. Use the actual dates provided for each day.
5. Reference real attractions from the research above.
6. Provide 4-8 practical travel tips specific to this destination.
7. Provide a tailored packing list (5-10 items).
8. Include source URLs from the research in the sources field.`;

  return invokeStructured<TripPlanResponse>(TripPlanResponseSchema, [
    ["system", "You are a professional travel planning agent. You create detailed day-by-day itineraries grounded in real research data. You always return itineraries that match the required schema exactly."],
    ["human", prompt],
  ]);
}
