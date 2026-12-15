// Supabase Edge Function: POST /functions/v1/api  { fn, args, ua }
import { createClient } from 'npm:@supabase/supabase-js@2.120.1';
import { createApi } from './core.js';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });
const projectRef = (Deno.env.get('SUPABASE_URL') || '').replace(/^https:\/\//, '').split('.')[0];
const api = createApi(sb, { appUrl: Deno.env.get('APP_URL') || '', dbUrl: 'https://supabase.com/dashboard/project/' + projectRef + '/editor' });

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const body = await req.json();
    const auth = req.headers.get('Authorization') || '';
    const jwt = body.jwt || (auth.startsWith('Bearer ') ? auth.slice(7) : '');
    const out = await api.handle({ fn: body.fn, args: body.args || [], ua: body.ua || req.headers.get('user-agent') || '', jwt });
    return new Response(JSON.stringify({ ok: true, data: out.data, visit: out.visit }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return new Response(JSON.stringify({ ok: false, error: msg }), { status: 200, headers: { ...CORS, 'Content-Type': 'application/json' } });
  }
});
