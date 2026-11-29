export const config = {
  runtime: 'edge',
};

/**
 * Vercel Edge Serverless Proxy (`/api/openrouter`)
 * Allows Manni to scan receipts and run the AI Financial Coach out-of-the-box for all users
 * using the app owner's `OPENROUTER_API_KEY` environment variable set in Vercel, without
 * exposing the secret key to the browser or git repository.
 */
export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: { message: 'Method not allowed' } }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const serverKey = (
    process.env.OPENROUTER_API_KEY ||
    process.env.VITE_OPENROUTER_API_KEY ||
    ''
  ).trim();

  if (!serverKey) {
    return new Response(
      JSON.stringify({
        error: {
          message:
            'No built-in OPENROUTER_API_KEY configured on the server yet. Add OPENROUTER_API_KEY in Vercel Project Settings -> Environment Variables, or enter a personal API key in Manni Settings.',
        },
      }),
      {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }

  try {
    const payload = await req.text();
    const origin = new URL(req.url).origin;

    const upstream = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${serverKey}`,
        'HTTP-Referer': origin,
        'X-Title': 'Manni Expense Tracker',
      },
      body: payload,
    });

    const responseText = await upstream.text();
    return new Response(responseText, {
      status: upstream.status,
      headers: {
        'Content-Type': 'application/json',
      },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: {
          message: err instanceof Error ? err.message : 'OpenRouter proxy failed',
        },
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
}
