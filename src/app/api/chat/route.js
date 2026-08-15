import { Ollama } from 'ollama';
import { Langfuse } from 'langfuse';

export async function POST(req) {
  try {
    const { messages } = await req.json();

    if (!messages || !Array.isArray(messages)) {
      return new Response(JSON.stringify({ error: 'Messages array is required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // 1. Initialize Langfuse
    const langfuse = new Langfuse({
      secretKey: process.env.LANGFUSE_SECRET_KEY,
      publicKey: process.env.LANGFUSE_PUBLIC_KEY,
      baseUrl: process.env.LANGFUSE_BASE_URL || 'http://localhost:3000',
    });

    const trace = langfuse.trace({
      name: 'ollama-chat-session',
      tags: ['ollama', 'qwen2.5-coder'],
    });

    const generation = trace.generation({
      name: 'chat-completion',
      model: 'qwen2.5-coder:latest',
      input: messages,
      modelParameters: {
        temperature: 0.7,
      },
    });

    // 2. Initialize Ollama client
    const ollamaHost = process.env.OLLAMA_HOST || 'http://127.0.0.1:11434';
    const ollama = new Ollama({ host: ollamaHost });

    const encoder = new TextEncoder();

    // 3. Create a ReadableStream for streaming response
    const stream = new ReadableStream({
      async start(controller) {
        let fullResponseText = '';
        try {
          const chatResponse = await ollama.chat({
            model: 'qwen2.5-coder:latest',
            messages: messages,
            stream: true,
          });

          for await (const chunk of chatResponse) {
            const chunkText = chunk.message.content;
            fullResponseText += chunkText;
            controller.enqueue(encoder.encode(chunkText));
          }

          // Complete Langfuse tracing successfully
          generation.update({
            output: fullResponseText,
          });
          generation.end();
          trace.update({ status: 'Success' });
        } catch (err) {
          console.error('Ollama Stream Error:', err);
          // Log error to Langfuse
          generation.update({
            output: fullResponseText || null,
            level: 'ERROR',
            statusMessage: err.message || 'Error occurred during streaming from Ollama',
          });
          generation.end();
          trace.update({ status: 'Error' });
          controller.error(err);
        } finally {
          controller.close();
          // Flush traces synchronously before terminating the response
          await langfuse.flush();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });
  } catch (globalError) {
    console.error('Global Chat API Error:', globalError);
    return new Response(JSON.stringify({ error: globalError.message || 'Internal Server Error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
