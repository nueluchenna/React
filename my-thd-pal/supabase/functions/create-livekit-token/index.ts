import { createClient } from 'npm:@supabase/supabase-js@2';
import { AccessToken, TrackSource } from 'npm:livekit-server-sdk@2';

const THD_DOMAIN = '@stud.th-deg.de';

function isThdEmail(email: string | undefined | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  if (!normalized.endsWith(THD_DOMAIN)) return false;
  const localPart = normalized.slice(0, -THD_DOMAIN.length);
  return localPart.length > 0 && !/\s/.test(normalized) && !localPart.includes('@');
}

function corsHeaders(originHeader: string | null): Record<string, string> {
  const allowedOrigin = Deno.env.get('ALLOWED_ORIGIN') || originHeader || '*';
  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  headers: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req: Request) => {
  const headers = corsHeaders(req.headers.get('origin'));

  if (req.method === 'OPTIONS') {
    return new Response('ok', { status: 200, headers });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405, headers);
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
    const livekitApiKey = Deno.env.get('LIVEKIT_API_KEY');
    const livekitApiSecret = Deno.env.get('LIVEKIT_API_SECRET');
    const livekitUrl = Deno.env.get('LIVEKIT_URL');

    if (!supabaseUrl || !supabaseAnonKey) {
      return jsonResponse({ error: 'Supabase environment not configured' }, 500, headers);
    }

    if (!livekitApiKey || !livekitApiSecret || !livekitUrl) {
      return jsonResponse({ error: 'LiveKit server credentials not configured' }, 500, headers);
    }

    const authHeader = req.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return jsonResponse({ error: 'Missing or invalid Authorization header' }, 401, headers);
    }

    const jwt = authHeader.slice('Bearer '.length).trim();

    // Create a user-scoped Supabase client so RLS applies with the caller's JWT
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: {
        headers: { Authorization: `Bearer ${jwt}` },
      },
    });

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(jwt);

    if (authError || !user) {
      return jsonResponse({ error: 'Unauthorized: invalid or expired session' }, 401, headers);
    }

    if (!isThdEmail(user.email)) {
      return jsonResponse(
        { error: 'Forbidden: only @stud.th-deg.de accounts may join study rooms' },
        403,
        headers,
      );
    }

    let payload: { roomSlug?: string };
    try {
      payload = await req.json();
    } catch {
      return jsonResponse({ error: 'Invalid JSON request body' }, 400, headers);
    }

    const roomSlug = payload.roomSlug?.trim();
    if (!roomSlug) {
      return jsonResponse({ error: 'roomSlug is required' }, 400, headers);
    }

    // Confirm the requested room exists
    const { data: room, error: roomError } = await supabase
      .from('rooms')
      .select('id, slug, name, mode')
      .eq('slug', roomSlug)
      .maybeSingle();

    if (roomError || !room) {
      return jsonResponse({ error: 'Study room not found' }, 404, headers);
    }

    // Fetch display name & degree program for participant metadata
    const { data: profile } = await supabase
      .from('profiles')
      .select('display_name, degree_program')
      .eq('id', user.id)
      .maybeSingle();

    const fallbackName = (user.email ?? 'THD Student').split('@')[0];
    const displayName = profile?.display_name?.trim() || fallbackName;

    // Enforce Silent Library mic lock at the SFU token grant level
    const canPublishSources: TrackSource[] =
      room.mode === 'silent'
        ? [TrackSource.CAMERA, TrackSource.SCREEN_SHARE]
        : [TrackSource.CAMERA, TrackSource.MICROPHONE, TrackSource.SCREEN_SHARE];

    const accessToken = new AccessToken(livekitApiKey, livekitApiSecret, {
      identity: user.id,
      name: displayName,
      ttl: '2h',
      metadata: JSON.stringify({
        degreeProgram: profile?.degree_program ?? null,
        roomMode: room.mode,
      }),
    });

    accessToken.addGrant({
      room: room.slug,
      roomJoin: true,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
      canPublishSources,
    });

    const token = await accessToken.toJwt();

    return jsonResponse(
      {
        token,
        url: livekitUrl,
        room: {
          id: room.id,
          slug: room.slug,
          name: room.name,
          mode: room.mode,
        },
      },
      200,
      headers,
    );
  } catch (err) {
    console.error('create-livekit-token error:', err);
    return jsonResponse({ error: 'Internal server error' }, 500, headers);
  }
});
