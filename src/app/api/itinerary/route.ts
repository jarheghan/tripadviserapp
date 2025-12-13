import { NextResponse } from 'next/server';
import { TripInputSchema } from '@/lib/schemas/trip';
import { performWebSearch } from '@/lib/tools/webSearch';
import { createItineraryPrompt } from '@/lib/prompts/itineraryPrompt';
import { generateItinerary } from '@/lib/llm/model';

export async function POST(request: Request) {
  try {
    // Check if OPENAI_API_KEY is set
    const openaiApiKey = process.env.OPENAI_API_KEY;
    if (!openaiApiKey) {
      return NextResponse.json(
        { error: 'OpenAI API key is not configured. Please set OPENAI_API_KEY environment variable.' },
        { status: 500 }
      );
    }

    // Parse the request body
    const body = await request.json();

    // Validate the input
    const validation = TripInputSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: 'Invalid input', details: validation.error.issues },
        { status: 400 }
      );
    }

    const tripInput = validation.data;

    // Perform web search
    const searchResults = await performWebSearch(tripInput.destination);

    // Create the prompt
    const prompt = createItineraryPrompt(tripInput, searchResults);

    // Generate the itinerary
    const result = await generateItinerary(prompt, openaiApiKey);

    // Return the response
    return NextResponse.json({
      markdown: result.markdown,
      data: result.data,
      sources: searchResults.map(result => result.url)
    });

  } catch (error) {
    console.error('Error generating itinerary:', error);

    if (error instanceof Error) {
      return NextResponse.json(
        { error: 'Failed to generate itinerary', details: error.message },
        { status: 500 }
      );
    } else {
      return NextResponse.json(
        { error: 'Failed to generate itinerary', details: 'Unknown error occurred' },
        { status: 500 }
      );
    }
  }
}
