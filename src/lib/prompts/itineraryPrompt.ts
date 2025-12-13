import { SearchContext } from "../schemas/trip";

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
  // Format the search context for the prompt
  const destinationResearch = searchContext
    .map((result, index) => `- [${result.title}]: ${result.snippet}`)
    .join('\n');

  // Calculate trip duration
  const start = new Date(tripInput.startDate);
  const end = new Date(tripInput.endDate);
  const durationDays = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));

  return `You are a professional travel planner. Create a detailed trip itinerary based on the following information:

### Trip Details
- Destination: ${tripInput.destination}
- Travel Dates: ${tripInput.startDate} to ${tripInput.endDate} (${durationDays} days)
- Travelers: ${tripInput.travelers}
- Budget Level: ${tripInput.budgetLevel}
- Interests: ${tripInput.interests}
- Pace: ${tripInput.pace}

### Destination Research
Use the following real-world travel information when generating the itinerary:
${destinationResearch}

### Instructions
1. Create a trip summary (2-3 sentences)
2. Generate a day-by-day itinerary with morning, afternoon, and evening activities
3. Include practical tips specific to this destination
4. Provide a packing list tailored to the destination and activities
5. Reference the sources used for research

### Output Format
Return BOTH:
1. A human-readable markdown itinerary
2. A structured JSON object that matches the TripPlanResponse schema

### Markdown Itinerary
# Trip to ${tripInput.destination}

## Trip Summary
[2-3 sentence summary of the trip]

## Day-by-Day Itinerary

[For each day, include morning, afternoon, and evening activities]

## Travel Tips
- [Tip 1]
- [Tip 2]
- [Tip 3]

## Packing List
- [Item 1]
- [Item 2]
- [Item 3]

### Structured JSON
{
  "destination": "${tripInput.destination}",
  "dateRange": {
    "startDate": "${tripInput.startDate}",
    "endDate": "${tripInput.endDate}"
  },
  "summary": "[2-3 sentence summary]",
  "dailyItinerary": [
    {
      "day": 1,
      "date": "${tripInput.startDate}",
      "morning": ["[Activity 1]", "[Activity 2]"],
      "afternoon": ["[Activity 1]", "[Activity 2]"],
      "evening": ["[Activity 1]", "[Activity 2]"]
    }
  ],
  "tips": ["[Tip 1]", "[Tip 2]", "[Tip 3]"],
  "packingList": ["[Item 1]", "[Item 2]", "[Item 3]"],
  "sources": [${searchContext.map(result => `"${result.url}"`).join(', ')}]
}`;
}
