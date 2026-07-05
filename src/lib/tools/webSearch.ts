import axios from "axios";
import { SearchContext, SearchContextSchema } from "../schemas/trip";

type SearchResult = { title: string; snippet: string; url: string };

/**
 * Queries the DuckDuckGo Instant Answer API — a free JSON endpoint that
 * returns a summary of the topic. No scraping, no CAPTCHAs.
 */
async function searchDuckDuckGoApi(query: string): Promise<SearchResult[]> {
  try {
    const response = await axios.get("https://api.duckduckgo.com/", {
      params: { q: query, format: "json", no_html: 1, no_redirect: 1 },
      headers: { "User-Agent": "TripPlanner/1.0" },
      timeout: 10000,
    });

    const data = response.data;
    const results: SearchResult[] = [];

    if (data.AbstractText && data.AbstractURL) {
      results.push({
        title: data.Heading || query,
        snippet: data.AbstractText,
        url: data.AbstractURL,
      });
    }

    // Related topics can provide useful context too.
    if (Array.isArray(data.RelatedTopics)) {
      for (const topic of data.RelatedTopics) {
        if (results.length >= 5) break;
        if (topic.Text && topic.FirstURL) {
          results.push({
            title: topic.Text.split(" - ")[0] || "Related",
            snippet: topic.Text,
            url: topic.FirstURL,
          });
        }
      }
    }

    return results;
  } catch {
    return [];
  }
}

/**
 * Queries Wikipedia's search + summary APIs for richer travel context.
 */
async function searchWikipedia(query: string): Promise<SearchResult[]> {
  try {
    // Step 1: search for relevant article titles.
    const searchResponse = await axios.get(
      "https://en.wikipedia.org/w/api.php",
      {
        params: {
          action: "query",
          list: "search",
          srsearch: `${query} tourism attractions travel`,
          format: "json",
          srlimit: 5,
        },
        headers: { "User-Agent": "TripPlanner/1.0" },
        timeout: 10000,
      }
    );

    const searchItems = searchResponse.data?.query?.search;
    if (!Array.isArray(searchItems) || searchItems.length === 0) return [];

    // Step 2: fetch summaries for the top articles in parallel.
    const titles = searchItems.map((item: { title: string }) => item.title);

    const summaries = await Promise.all(
      titles.map(async (title: string) => {
        try {
          const resp = await axios.get(
            `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`,
            { headers: { "User-Agent": "TripPlanner/1.0" }, timeout: 10000 }
          );
          const d = resp.data;
          if (!d.extract || !d.content_urls?.desktop?.page) return null;
          return {
            title: d.title || title,
            snippet: d.extract,
            url: d.content_urls.desktop.page,
          } as SearchResult | null;
        } catch {
          return null;
        }
      })
    );

    return summaries.filter((r): r is SearchResult => r !== null);
  } catch {
    return [];
  }
}

export async function performWebSearch(
  destination: string
): Promise<SearchContext[]> {
  const query = `${destination}`;

  // Run both free APIs in parallel — DDG gives instant answers,
  // Wikipedia gives richer travel/attraction context.
  const [ddgResults, wikiResults] = await Promise.all([
    searchDuckDuckGoApi(query),
    searchWikipedia(query),
  ]);

  // Merge and deduplicate by URL.
  const seen = new Set<string>();
  const merged: SearchContext[] = [];

  for (const result of [...ddgResults, ...wikiResults]) {
    if (seen.has(result.url)) continue;
    seen.add(result.url);

    try {
      merged.push(SearchContextSchema.parse(result));
    } catch {
      // skip invalid
    }
  }

  if (merged.length === 0) {
    console.warn("No search results from DDG or Wikipedia");
  }

  return merged.slice(0, 10);
}
