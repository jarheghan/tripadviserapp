import { TripInputSchema } from '@/lib/schemas/trip';
import { runOrchestrator, type AgentEvent } from '@/lib/agents/orchestrator';
import { generateMarkdown } from '@/lib/markdown';

function sse(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export async function POST(request: Request) {
  if (!process.env.OPENROUTER_API_KEY) {
    return new Response(
      JSON.stringify({ error: 'OpenRouter API key is not configured. Set OPENROUTER_API_KEY in .env.local.' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return new Response(
      JSON.stringify({ error: 'Invalid JSON body.' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const validation = TripInputSchema.safeParse(body);
  if (!validation.success) {
    return new Response(
      JSON.stringify({ error: 'Invalid input', details: validation.error.issues }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const tripInput = validation.data;
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      try {
        await runOrchestrator(tripInput, (event: AgentEvent) => {
          switch (event.type) {
            case 'agent-start':
              controller.enqueue(
                encoder.encode(sse('activity', {
                  step: event.agent,
                  status: 'running',
                  message: event.message,
                  timestamp: event.timestamp,
                }))
              );
              break;

            case 'agent-done':
              controller.enqueue(
                encoder.encode(sse('activity', {
                  step: event.agent,
                  status: 'done',
                  message: `${event.agent} agent completed`,
                  timestamp: event.timestamp,
                }))
              );
              // Emit the agent's data so the client can display it
              controller.enqueue(
                encoder.encode(sse(`agent-${event.agent}`, event.data))
              );
              break;

            case 'search':
              controller.enqueue(
                encoder.encode(sse('search', {
                  query: event.query,
                  results: event.results,
                  count: event.count,
                }))
              );
              break;

            case 'done': {
              const markdown = generateMarkdown(event.plan);
              controller.enqueue(
                encoder.encode(sse('done', {
                  markdown,
                  plan: event.plan,
                  budget: event.budget,
                  review: event.review,
                  research: event.research,
                  sources: event.sources,
                }))
              );
              break;
            }

            case 'error':
              controller.enqueue(
                encoder.encode(sse('error', { error: event.error }))
              );
              break;
          }
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        console.error('Error in orchestrator:', message);
        controller.enqueue(encoder.encode(sse('error', { error: message })));
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
