import { performWebSearch } from "../tools/webSearch";
import { ResearchContextSchema, type ResearchContext, type TripInput } from "../schemas/trip";
import { invokeStructured } from "../llm/model";

export async function runResearchAgent(
  tripInput: TripInput
): Promise<{ research: ResearchContext; searchResults: ReturnType<typeof Object>[] }> {
  // Step 1: Gather raw search results from free APIs
  const searchResults = await performWebSearch(tripInput.destination);

  // Step 2: Ask the LLM to organize the raw results into structured research
  const researchText = searchResults
    .map((r, i) => `[${i + 1}] ${r.title}\n${r.snippet}\nURL: ${r.url}`)
    .join("\n\n");

  const prompt = `You are a travel research agent. Organize the following raw search results about "${tripInput.destination}" into a structured research context.

Trip dates: ${tripInput.startDate} to ${tripInput.endDate}
Traveler interests: ${tripInput.interests}

Raw search results:
${researchText}

Categorize the information into:
- A general overview of the destination (2-3 sentences)
- Top attractions with name, description, and source URL
- Local transportation tips
- Safety and customs advice
- Expected weather during the trip dates
- Local events or seasonal highlights
- Additional local tips

Use real information from the search results. For attraction URLs, use the actual source URLs provided. Do not fabricate URLs.`;

  const research = await invokeStructured<ResearchContext>(ResearchContextSchema, [
    ["system", "You are a travel research agent. You organize raw search results into structured, categorized travel context. Always use real URLs from the provided data — never fabricate URLs."],
    ["human", prompt],
  ]);

  return { research, searchResults: searchResults as unknown as ReturnType<typeof Object>[] };
}
