import { ChatOpenAI } from "@langchain/openai";
import type { z } from "zod";
function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Creates a ChatOpenAI model configured for OpenRouter.
 * Shared by all agents.
 */
export function createModel() {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error(
      "OPENROUTER_API_KEY is not configured. Set it in .env.local (get one at https://openrouter.ai/keys)."
    );
  }

  return new ChatOpenAI({
    model: process.env.LLM_MODEL ?? "openai/gpt-4o-mini",
    temperature: 0.7,
    apiKey,
    configuration: {
      baseURL: process.env.OPENROUTER_BASE_URL ?? "https://openrouter.ai/api/v1",
      defaultHeaders: {
        "HTTP-Referer": process.env.APP_URL ?? "http://localhost:3000",
        "X-Title": "AI Trip Planner",
      },
    },
  });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyZodSchema = z.ZodType<any, any, any>;

/**
 * Streams a structured output response from the LLM.
 * Yields cumulative partial objects as the model generates them.
 * Includes retry with exponential backoff on 429 rate-limit errors.
 */
export async function* streamStructured<T>(
  schema: AnyZodSchema,
  messages: [string, string][]
): AsyncGenerator<T> {
  const model = createModel();

  const structuredModel = model.withStructuredOutput(schema, {
    name: "output",
  });

  const maxRetries = 4;
  let lastError: unknown;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const stream = await structuredModel.stream(messages);
      for await (const chunk of stream) {
        yield chunk as T;
      }
      return;
    } catch (error) {
      lastError = error;
      const status = (error as { code?: number }).code;
      const isRateLimit = status === 429;

      if (!isRateLimit || attempt === maxRetries - 1) break;

      const delay = 2000 * Math.pow(2, attempt);
      console.warn(`LLM rate-limited (429), retrying in ${delay}ms (attempt ${attempt + 1}/${maxRetries})`);
      await sleep(delay);
    }
  }

  const message = (lastError as Error)?.message ?? "Unknown error";
  throw new Error(
    `Failed after ${maxRetries} attempts. The model provider may be rate-limiting you — try again later or switch LLM_MODEL in .env.local. Last error: ${message}`
  );
}

/**
 * Non-streaming structured output call with retry.
 * Returns the full result at once.
 */
export async function invokeStructured<T>(
  schema: AnyZodSchema,
  messages: [string, string][]
): Promise<T> {
  let finalData: T | null = null;

  for await (const partial of streamStructured<T>(schema, messages)) {
    finalData = partial;
  }

  if (!finalData) {
    throw new Error("No data returned from model.");
  }

  return finalData;
}
