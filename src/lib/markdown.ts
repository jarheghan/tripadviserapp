import type { TripPlanResponse } from "./schemas/trip";

/**
 * Deterministically converts a validated TripPlanResponse into a
 * human-readable markdown itinerary. Because this is derived from the
 * same structured data the API returns, the two representations can
 * never drift apart.
 */
export function generateMarkdown(data: TripPlanResponse): string {
  const lines: string[] = [];

  lines.push(`# Trip to ${data.destination}`);
  lines.push("");
  lines.push(`**${data.dateRange.startDate} → ${data.dateRange.endDate}** · ${data.dailyItinerary.length} day(s)`);
  lines.push("");
  lines.push("## Trip Summary");
  lines.push(data.summary);
  lines.push("");
  lines.push("## Day-by-Day Itinerary");
  lines.push("");

  for (const day of data.dailyItinerary) {
    lines.push(`### Day ${day.day} — ${day.date}`);
    lines.push("");
    lines.push("**Morning**");
    for (const a of day.morning) lines.push(`- ${a}`);
    lines.push("");
    lines.push("**Afternoon**");
    for (const a of day.afternoon) lines.push(`- ${a}`);
    lines.push("");
    lines.push("**Evening**");
    for (const a of day.evening) lines.push(`- ${a}`);
    lines.push("");
  }

  if (data.tips.length > 0) {
    lines.push("## Travel Tips");
    for (const tip of data.tips) lines.push(`- ${tip}`);
    lines.push("");
  }

  if (data.packingList.length > 0) {
    lines.push("## Packing List");
    for (const item of data.packingList) lines.push(`- ${item}`);
    lines.push("");
  }

  if (data.sources.length > 0) {
    lines.push("## Sources");
    for (const src of data.sources) lines.push(`- ${src}`);
    lines.push("");
  }

  return lines.join("\n").trim();
}
