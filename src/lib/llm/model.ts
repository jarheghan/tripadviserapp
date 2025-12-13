import { ChatOpenAI } from "@langchain/openai";
import { TripPlanResponseSchema } from "../schemas/trip";

export async function generateItinerary(
  prompt: string,
  apiKey: string
): Promise<{ markdown: string; data: any }> {
  try {
    // Initialize the LLM
    const model = new ChatOpenAI({
      modelName: "gpt-3.5-turbo",
      temperature: 0.7,
      openAIApiKey: apiKey,
    });

    // First, get the full response
    const response = await model.invoke([["human", prompt]]);

    // Extract the content
    const responseContent = response.content as string;

    // Split the response into markdown and JSON parts
    const parts = responseContent.split('### Structured JSON');
    const markdown = parts[0].trim();

    // Extract JSON part
    let jsonPart = parts[1] || '';
    jsonPart = jsonPart.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();

    // Parse and validate the JSON
    try {
      const parsedData = JSON.parse(jsonPart);
      const validatedData = TripPlanResponseSchema.parse(parsedData);

      return {
        markdown,
        data: validatedData,
      };
    } catch (validationError) {
      console.warn('JSON validation failed, attempting to fix:', validationError);

      // If validation fails, try to fix it with a retry
      const fixPrompt = `Fix the following JSON to match this schema:
      ${JSON.stringify(TripPlanResponseSchema.describe(), null, 2)}

      Current invalid JSON:
      ${jsonPart}

      Return only the corrected JSON:`;

      const fixResponse = await model.invoke([["human", fixPrompt]]);
      const fixedJson = (fixResponse.content as string)
        .replace(/```json\n?/g, '')
        .replace(/```\n?/g, '')
        .trim();

      const fixedData = JSON.parse(fixedJson);
      const validatedFixedData = TripPlanResponseSchema.parse(fixedData);

      return {
        markdown,
        data: validatedFixedData,
      };
    }
  } catch (error) {
    console.error('Error generating itinerary:', error);
    if (error instanceof Error) {
      throw new Error('Failed to generate itinerary: ' + error.message);
    } else {
      throw new Error('Failed to generate itinerary: Unknown error');
    }
  }
}
