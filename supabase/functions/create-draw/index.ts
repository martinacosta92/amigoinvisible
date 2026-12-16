import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
const hex = (bytes: Uint8Array) => Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
const randomToken = () => {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
};
const sha256 = async (value: string) => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))));

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Método no permitido.' }, 405);
  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return json({ error: 'Tenés que iniciar sesión.' }, 401);
    const url = Deno.env.get('SUPABASE_URL')!;
    const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
    const secretKeys = JSON.parse(
  Deno.env.get('SUPABASE_SECRET_KEYS')!
);

const serviceKey = secretKeys['default'];
    const authClient = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
    const { data: userData, error: userError } = await authClient.auth.getUser();
    if (userError || !userData.user) return json({ error: 'Sesión inválida. Volvé a ingresar.' }, 401);

    const body = await req.json();
    const name = String(body.name || 'Amigo Invisible').trim().slice(0, 70);
    const participants = Array.isArray(body.participants) ? body.participants : [];
    if (participants.length < 2 || participants.length > 100) return json({ error: 'El sorteo debe tener entre 2 y 100 participantes.' }, 400);
    const cleaned = participants.map((p: any) => ({ name: String(p.name || '').trim().slice(0, 80), phone: String(p.phone || '').replace(/\D/g, '').slice(0, 20) }));
    if (cleaned.some((p: any) => !p.name || p.phone.length < 8)) return json({ error: 'Revisá los nombres y números de celular.' }, 400);
    if (new Set(cleaned.map((p: any) => p.phone)).size !== cleaned.length) return json({ error: 'Hay números de celular repetidos.' }, 400);

    const admin = createClient(url, serviceKey);
    const { data: draw, error: drawError } = await admin.from('draws').insert({ owner_id: userData.user.id, name }).select('id').single();
    if (drawError) throw drawError;
    const rows = cleaned.map((p: any) => ({ draw_id: draw.id, name: p.name, phone: p.phone }));
    const { data: inserted, error: peopleError } = await admin.from('participants').insert(rows).select('id,name,phone');
    if (peopleError) throw peopleError;

    // Sattolo: genera un ciclo aleatorio sin autoasignaciones.
    const order = inserted.map((_: any, i: number) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = crypto.getRandomValues(new Uint32Array(1))[0] % i;
      [order[i], order[j]] = [order[j], order[i]];
    }
    const tokens = inserted.map(() => randomToken());
    const assignmentRows = await Promise.all(inserted.map(async (person: any, i: number) => ({
      draw_id: draw.id,
      participant_id: person.id,
      recipient_participant_id: inserted[order[i]].id,
      token_hash: await sha256(tokens[i]),
    }))); 
    const { error: assignmentError } = await admin.from('assignments').insert(assignmentRows);
    if (assignmentError) throw assignmentError;

    // Devolvemos solo los datos necesarios para preparar los mensajes. Nunca devolvemos destinatarios.
    return json({ draw_id: draw.id, participants: inserted.map((p: any, i: number) => ({ name: p.name, phone: p.phone, token: tokens[i] })) });
  } catch (error) {
    console.error('create-draw error', error);
    return json({ error: 'No se pudo completar el sorteo. Revisá la configuración e intentá nuevamente.' }, 500);
  }
});
