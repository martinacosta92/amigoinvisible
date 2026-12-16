import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
const hex = (bytes: Uint8Array) => Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
const sha256 = async (value: string) => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))));
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Método no permitido.' }, 405);
  try {
    const { token } = await req.json();
    if (typeof token !== 'string' || token.length < 30 || token.length > 100) return json({ error: 'Enlace inválido.' }, 400);
    const secretKeys = JSON.parse(
  Deno.env.get('SUPABASE_SECRET_KEYS')!
);

const admin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  secretKeys['default']
);
    const tokenHash = await sha256(token);
    const { data, error } = await admin.from('assignments').select('recipient_participant_id').eq('token_hash', tokenHash).maybeSingle();
    if (error || !data) return json({ error: 'Este enlace no está disponible.' }, 404);
    const { data: recipient, error: recipientError } = await admin.from('participants').select('name').eq('id', data.recipient_participant_id).single();
    if (recipientError || !recipient) return json({ error: 'Este enlace no está disponible.' }, 404);
    return json({ recipient_name: recipient.name });
  } catch (_error) {
    return json({ error: 'No se pudo consultar el resultado.' }, 500);
  }
});
