import type { SearchContext } from "../schemas/trip";

export function createItineraryPrompt(
  tripInput: {
    destination: string;
    startDate: string;
    endDate: string;
    travelers: number;
    budgetLevel: string;
    interests: string;
    pace: string;
  },
  searchContext: SearchContext[]
): string {
  const destinationResearch = searchContext
    .map((result) => `- [${result.title}]: ${result.snippet} (${result.url})`)
    .join("\n");

  const start = new Date(tripInput.startDate);
  const end = new Date(tripInput.endDate);
  const durationDays = Math.max(
    1,
    Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1
  );

  return `Create a detailed trip itinerary for the following trip:

### Trip Details
- Destination: ${tripInput.destination}
- Travel Dates: ${tripInput.startDate} to ${tripInput.endDate} (${durationDays} day(s))
- Travelers: ${tripInput.travelers}
- Budget Level: ${tripInput.budgetLevel}
- Interests: ${tripInput.interests}
- Pace: ${tripInput.pace}

### Destination Research
Use this real-world travel information to ground the itinerary in accurate, current details:
${destinationResearch}

### Requirements
1. Write a concise 2-3 sentence trip summary.
2. Produce one itinerary entry per day (${durationDays} day(s) total). Each day must include morning, afternoon, and evening activity lists.
3. Activities should reflect the traveler's interests, budget level, and preferred pace.
4. Use the actual dates provided for each day.
5. Provide 4-8 practical travel tips specific to this destination (safety, transport, customs, weather).
6. Provide a tailored packing list (5-10 items).
7. Include the source URLs from the research above in the sources field.`;
}
