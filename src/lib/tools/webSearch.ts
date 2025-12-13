import { DuckDuckGoSearch } from "@langchain/community/tools/duckduckgo_search";
import { SearchContext, SearchContextSchema } from "../schemas/trip";

export async function performWebSearch(destination: string): Promise<SearchContext[]> {
  try {
    const searchTool = new DuckDuckGoSearch({
      maxResults: 7,
    });

    // Perform the search
    const searchResults = await searchTool.invoke(destination);

    // Parse and structure the results
    const structuredResults: SearchContext[] = [];

    if (typeof searchResults === 'string') {
      // If the result is a string, try to parse it as JSON
      try {
        const parsedResults = JSON.parse(searchResults);
        if (Array.isArray(parsedResults)) {
          for (const result of parsedResults) {
            try {
              const validatedResult = SearchContextSchema.parse({
                title: result.title || 'No title',
                snippet: result.snippet || result.description || 'No description',
                url: result.link || result.url || '#',
              });
              structuredResults.push(validatedResult);
            } catch (validationError) {
              console.warn('Skipping invalid search result:', validationError);
            }
          }
        }
      } catch (parseError) {
        console.warn('Could not parse search results as JSON:', parseError);
      }
    } else if (Array.isArray(searchResults)) {
      // If the result is already an array
      for (const result of searchResults) {
        try {
          const validatedResult = SearchContextSchema.parse({
            title: result.title || result.name || 'No title',
            snippet: result.snippet || result.description || result.text || 'No description',
            url: result.link || result.url || result.href || '#',
          });
          structuredResults.push(validatedResult);
        } catch (validationError) {
          console.warn('Skipping invalid search result:', validationError);
        }
      }
    }

    // Limit to top 5-7 results as specified
    return structuredResults.slice(0, 7);

  } catch (error) {
    console.error('Error performing web search:', error);
    // Return fallback data if search fails
    return [
      {
        title: 'Travel Guide',
        snippet: `Popular attractions in ${destination} include historical sites, local cuisine, and cultural experiences.`,
        url: 'https://example.com/travel-guide',
      },
      {
        title: 'Transportation Tips',
        snippet: `Local transportation in ${destination} includes public transit, taxis, and ride-sharing services.`,
        url: 'https://example.com/transportation',
      },
      {
        title: 'Travel Safety',
        snippet: `When visiting ${destination}, be aware of local customs and safety guidelines.`,
        url: 'https://example.com/safety',
      },
    ];
  }
}
