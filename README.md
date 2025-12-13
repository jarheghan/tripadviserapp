# Trip Itinerary Generator V1

A minimal but extensible Trip Itinerary Generator using Next.js (App Router) and LangChain (TypeScript) with open-source web search.

## Features

- ✅ Open-source web search using DuckDuckGo
- ✅ Real-world travel information grounding
- ✅ Structured JSON output with Zod validation
- ✅ Human-readable markdown itinerary
- ✅ Responsive UI with form validation
- ✅ Error handling and fallback data

## Tech Stack

- **Framework**: Next.js 14+ (App Router)
- **Language**: TypeScript
- **UI**: Tailwind CSS
- **AI**: LangChain with OpenAI
- **Search**: DuckDuckGo Search (open-source)
- **Validation**: Zod

## Setup

### Prerequisites

- Node.js 18+
- npm or yarn
- OpenAI API key

### Installation

1. Clone the repository:
```bash
git clone https://github.com/your-repo/trip-itinerary-generator.git
cd trip-itinerary-generator
```

2. Install dependencies:
```bash
npm install
# or
yarn install
```

3. Set up environment variables:
```bash
cp .env.example .env.local
```
Add your OpenAI API key to `.env.local`:
```
OPENAI_API_KEY=your-openai-api-key
```

4. Run the development server:
```bash
npm run dev
# or
yarn dev
```

5. Open [http://localhost:3000/trip](http://localhost:3000/trip) in your browser.

## How It Works

### Web Search Implementation

The application uses DuckDuckGo Search from `@langchain/community/tools/duckduckgo_search` to gather real-world travel information:

1. **Search Goals**:
   - Top attractions
   - Local transportation tips
   - Common travel advice (safety, customs, weather)
   - Typical tourist activities

2. **Search Constraints**:
   - Limited to top 5-7 results
   - Text snippets only (no full page scraping)
   - Structured as `SearchContext` objects with title, snippet, and URL

### Core Flow

1. **User Input**: Submit trip details via the form
2. **Web Search**: Server performs DuckDuckGo search for destination context
3. **LLM Processing**: Generate itinerary using search results as context
4. **Output**: Return both markdown and structured JSON itinerary

### File Structure

```
src/
├── app/
│   ├── api/
│   │   └── itinerary/
│   │       └── route.ts      # API endpoint
│   └── trip/
│       └── page.tsx         # UI form
├── lib/
│   ├── schemas/
│   │   └── trip.ts          # Zod schemas
│   ├── llm/
│   │   └── model.ts          # LLM integration
│   ├── prompts/
│   │   └── itineraryPrompt.ts # Prompt generation
│   └── tools/
│       └── webSearch.ts      # DuckDuckGo search
```

## API Endpoint

### POST `/api/itinerary`

**Request Body**:
```json
{
  "destination": "Paris, France",
  "startDate": "2024-01-01",
  "endDate": "2024-01-05",
  "travelers": 2,
  "budgetLevel": "mid",
  "interests": "history, food, culture",
  "pace": "moderate"
}
```

**Response**:
```json
{
  "markdown": "# Trip to Paris, France\\n\\n## Trip Summary\\n...",
  "data": {
    "destination": "Paris, France",
    "dateRange": {
      "startDate": "2024-01-01",
      "endDate": "2024-01-05"
    },
    "summary": "5-day trip to Paris...",
    "dailyItinerary": [
      {
        "day": 1,
        "date": "2024-01-01",
        "morning": ["Visit Eiffel Tower", "Explore Champ de Mars"],
        "afternoon": ["Lunch at local bistro", "Louvre Museum visit"],
        "evening": ["Seine River cruise", "Dinner in Montmartre"]
      }
    ],
    "tips": ["Use public transportation", "Learn basic French phrases"],
    "packingList": ["Comfortable shoes", "Weather-appropriate clothing"],
    "sources": ["https://example.com/paris-guide", "..."]
  },
  "sources": ["https://example.com/paris-guide", "..."]
}
```

## Example Input/Output

### Input
```json
{
  "destination": "Tokyo, Japan",
  "startDate": "2024-03-15",
  "endDate": "2024-03-20",
  "travelers": 2,
  "budgetLevel": "mid",
  "interests": "technology, food, culture",
  "pace": "moderate"
}
```

### Output (Markdown)
```markdown
# Trip to Tokyo, Japan

## Trip Summary
5-day cultural and technological exploration of Tokyo for 2 travelers with a moderate budget and pace.

## Day-by-Day Itinerary

**Day 1: Arrival & Modern Tokyo**
- Morning: Arrive at Narita Airport, check into hotel in Shinjuku
- Afternoon: Explore Odaiba - teamLab Planets digital art museum, Rainbow Bridge
- Evening: Dinner at Gonpachi (Kill Bill restaurant), night views from Tokyo Skytree

**Day 2: Traditional & Technology**
- Morning: Visit Senso-ji Temple in Asakusa, explore Nakamise shopping street
- Afternoon: Akihabara electronics district, visit Super Potato retro gaming store
- Evening: Robot Restaurant show, dinner at themed café

## Travel Tips
- Get a Suica card for easy public transportation
- Learn basic Japanese phrases like "arigato" (thank you)
- Try convenience store (konbini) food - it's delicious and affordable

## Packing List
- Comfortable walking shoes
- Portable WiFi hotspot or SIM card
- Universal power adapter
- Cash (many places don't accept credit cards)
```

## Extending to Multi-Agent V2

This V1 implementation provides a solid foundation for future enhancements:

### Potential V2 Features

1. **Database Integration**:
   - Store user preferences and past trips
   - Cache search results for common destinations

2. **Background Jobs**:
   - Queue long-running itinerary generation
   - Send email notifications when ready

3. **Multi-Agent Orchestration**:
   - Research agent: Gathers comprehensive destination info
   - Planning agent: Creates detailed itinerary
   - Budget agent: Optimizes for cost constraints
   - Review agent: Validates and improves the plan

4. **Authentication**:
   - User accounts and saved itineraries
   - Social login integration

5. **Advanced Features**:
   - Real-time collaboration on trip planning
   - Integration with booking platforms
   - Weather-aware activity suggestions
   - Local event calendars

### Architecture Changes for V2

```mermaid
graph TD
    A[User] --> B[Next.js Frontend]
    B --> C[API Gateway]
    C --> D[Authentication Service]
    C --> E[Trip Planning Service]
    E --> F[Research Agent]
    E --> G[Planning Agent]
    E --> H[Budget Agent]
    E --> I[Database]
    E --> J[Cache]
    F --> K[DuckDuckGo Search]
    F --> L[Other Data Sources]
```

## Development Notes

### Environment Variables

Required:
- `OPENAI_API_KEY` - Your OpenAI API key

Optional:
- None (search works without additional API keys)

### Error Handling

The application includes comprehensive error handling:
- Missing API key: Friendly error message
- Invalid input: Zod validation with detailed errors
- Search failures: Fallback data with generic travel tips
- LLM failures: Retry with JSON schema correction

### Testing

To test the application:

1. Ensure you have a valid OpenAI API key
2. Run the development server: `npm run dev`
3. Visit [http://localhost:3000/trip](http://localhost:3000/trip)
4. Fill out the form and submit
5. Verify both markdown and JSON outputs are generated
6. Check that sources are properly referenced

## Contributing

Contributions are welcome! Please follow these guidelines:

1. Fork the repository
2. Create a feature branch
3. Implement your changes
4. Write tests
5. Submit a pull request

## License

MIT License
