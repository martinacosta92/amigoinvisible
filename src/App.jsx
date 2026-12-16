import React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { supabase, isConfigured } from './supabase';
import { Gift, Plus, Trash2, Users, LogOut, Send, ShieldCheck, Copy, Sparkles, ArrowLeft, ExternalLink } from 'lucide-react';

const emptyPerson = () => ({ name: '', phone: '' });
const cleanPhone = (value) => value.replace(/[^\d]/g, '');

function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authMode, setAuthMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authMessage, setAuthMessage] = useState('');
  const [draws, setDraws] = useState([]);
  const [activeDraw, setActiveDraw] = useState(null);
  const [people, setPeople] = useState([emptyPerson(), emptyPerson(), emptyPerson()]);
  const [drawName, setDrawName] = useState('Amigo Invisible');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [createdLinks, setCreatedLinks] = useState([]);
  const [deleteId, setDeleteId] = useState(null);
  const isReveal = window.location.pathname.startsWith('/r/');
  const revealToken = isReveal ? window.location.pathname.split('/r/')[1] : '';

  useEffect(() => {
    if (!isConfigured) { setLoading(false); return; }
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setLoading(false); });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => { if (session && !isReveal) loadDraws(); }, [session, isReveal]);

  async function loadDraws() {
    const { data, error } = await supabase.from('draws').select('id,name,created_at').order('created_at', { ascending: false });
    if (error) setNotice(error.message); else setDraws(data || []);
  }

  async function authenticate(event) {
    event.preventDefault(); setBusy(true); setAuthMessage('');
    const result = authMode === 'signup'
      ? await supabase.auth.signUp({ email, password })
      : await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (result.error) setAuthMessage(result.error.message);
    else if (authMode === 'signup' && !result.data.session) setAuthMessage('Cuenta creada. Revisá tu correo para confirmar el registro y luego iniciá sesión.');
  }

  function updatePerson(index, key, value) {
    setPeople(current => current.map((person, i) => i === index ? { ...person, [key]: value } : person));
  }

  function addPerson() { setPeople(current => [...current, emptyPerson()]); }
  function removePerson(index) { setPeople(current => current.filter((_, i) => i !== index)); }

  async function createDraw(event) {
    event.preventDefault(); setNotice(''); setCreatedLinks([]);
    const cleaned = people.map(p => ({ name: p.name.trim(), phone: cleanPhone(p.phone) })).filter(p => p.name && p.phone);
    if (cleaned.length < 2) return setNotice('Agregá al menos 2 participantes con nombre y celular.');
    if (cleaned.length !== people.length) return setNotice('Completá el nombre y celular de todas las filas o eliminá las filas vacías.');
    if (cleaned.some(p => p.phone.length < 8)) return setNotice('Revisá los celulares: incluí código de país y área, sin necesidad de usar + o espacios.');
    if (new Set(cleaned.map(p => p.phone)).size !== cleaned.length) return setNotice('Hay números de celular repetidos. Cada participante debe tener un número distinto.');
    setBusy(true);
    const { data, error } = await supabase.functions.invoke('create-draw', { body: { name: drawName.trim() || 'Amigo Invisible', participants: cleaned } });
    setBusy(false);
    if (error || data?.error) return setNotice(data?.error || error.message || 'No se pudo realizar el sorteo.');
    const links = (data.participants || []).map(p => ({ ...p, url: `${window.location.origin}/r/${p.token}` }));
    setCreatedLinks(links);
    setNotice('¡Sorteo realizado! Prepará los mensajes de WhatsApp para cada participante.');
    setPeople([emptyPerson(), emptyPerson(), emptyPerson()]);
    setDrawName('Amigo Invisible');
    await loadDraws();
  }

  async function deleteDraw(id) {
    setBusy(true);
    const { error } = await supabase.from('draws').delete().eq('id', id);
    setBusy(false); setDeleteId(null);
    if (error) setNotice(error.message); else { setNotice('Sorteo eliminado. Sus enlaces privados ya no funcionan.'); setCreatedLinks([]); await loadDraws(); }
  }

  function whatsappUrl(person) {
    const message = `¡Hola ${person.name}! 🎁 Ya se realizó el sorteo del Amigo Invisible. Entrá a este enlace privado para descubrir a quién te toca regalarle: ${person.url} ¡No compartas el enlace! 🤫`;
    return `https://wa.me/${person.phone}?text=${encodeURIComponent(message)}`;
  }

  if (isReveal) return <RevealResult token={revealToken} />;
  if (!isConfigured) return <SetupNotice />;
  if (loading) return <div className="center-screen">Cargando…</div>;

  return <div className="app-shell">
    <header className="topbar"><a className="brand" href="/"><span className="brand-icon"><Gift size={21}/></span><span>Amigo <b>Invisible</b></span></a>{session && <button className="quiet-button" onClick={() => supabase.auth.signOut()}><LogOut size={16}/> Salir</button>}</header>
    {!session ? <main className="auth-wrap"><div className="hero-mark"><Gift size={32}/></div><p className="eyebrow">TU SORTEO, EN SECRETO</p><h1>Organizá un amigo invisible<br/><em>sin revelar los secretos.</em></h1><p className="muted intro">Creá sorteos, cargá los participantes y compartí sus resultados de forma privada.</p>
      <form className="panel auth-panel" onSubmit={authenticate}><h2>{authMode === 'login' ? 'Ingresar' : 'Crear cuenta'}</h2><label>Correo electrónico<input type="email" value={email} onChange={e => setEmail(e.target.value)} required placeholder="tu@email.com"/></label><label>Contraseña<input type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={6} placeholder="Mínimo 6 caracteres"/></label>{authMessage && <p className="notice">{authMessage}</p>}<button className="primary-button full" disabled={busy}>{busy ? 'Procesando…' : authMode === 'login' ? 'Ingresar' : 'Crear cuenta'}</button><button type="button" className="text-button" onClick={() => {setAuthMode(authMode === 'login' ? 'signup' : 'login');setAuthMessage('');}}>{authMode === 'login' ? '¿Primera vez? Crear una cuenta' : 'Ya tengo cuenta. Ingresar'}</button></form>
      <div className="privacy-line"><ShieldCheck size={16}/> Las asignaciones no se muestran en tu panel.</div></main> : <main className="main-content">
      <section className="welcome-row"><div><p className="eyebrow">PANEL DE ORGANIZACIÓN</p><h1>¡A preparar los regalos! <span>🎄</span></h1><p className="muted">Creá un sorteo y dejá que cada persona descubra su asignación.</p></div><div className="welcome-icon"><Sparkles size={28}/></div></section>
      <div className="content-grid"><section className="panel create-panel"><div className="section-heading"><div className="section-icon"><Plus size={19}/></div><div><h2>Crear un sorteo</h2><p className="muted small">Cargá los participantes y sus celulares.</p></div></div>
        <form onSubmit={createDraw}><label>Nombre del sorteo<input value={drawName} onChange={e => setDrawName(e.target.value)} placeholder="Ej. Navidad 2026" maxLength={70}/></label><div className="people-heading"><span>Participantes</span><span className="muted small">{people.length} filas</span></div>
          <div className="people-list">{people.map((person,index)=><div className="person-row" key={index}><div className="person-number">{index+1}</div><input aria-label={`Nombre ${index+1}`} placeholder="Nombre" value={person.name} onChange={e => updatePerson(index,'name',e.target.value)}/><input aria-label={`Celular ${index+1}`} placeholder="59899123456" value={person.phone} onChange={e => updatePerson(index,'phone',e.target.value)}/><button type="button" className="icon-button danger" onClick={() => removePerson(index)} aria-label="Eliminar participante"><Trash2 size={16}/></button></div>)}</div>
          <button type="button" className="add-button" onClick={addPerson}><Plus size={16}/> Agregar participante</button><div className="hint"><span>ⓘ</span> Ingresá el celular con código de país. Para Uruguay, por ejemplo: 59899123456.</div>{notice && <p className="notice">{notice}</p>}<button className="primary-button full draw-button" disabled={busy}><Gift size={18}/>{busy ? 'Realizando sorteo…' : 'Realizar sorteo y preparar WhatsApp'}</button>
        </form>
      </section>
      <aside className="side-column"><section className="panel privacy-card"><div className="privacy-badge"><ShieldCheck size={20}/></div><h3>Los secretos están protegidos</h3><p className="muted small">El panel nunca muestra quién le regala a quién. Cada persona recibe un enlace privado, que puede abrir varias veces.</p><div className="privacy-foot">Privacidad por diseño</div></section><section className="panel history-panel"><div className="section-heading"><div className="section-icon"><Users size={18}/></div><div><h2>Tus sorteos</h2><p className="muted small">Sorteos guardados</p></div><span className="count-pill">{draws.length}</span></div>{draws.length === 0 ? <div className="empty-state">Todavía no tenés sorteos guardados.</div> : <div className="draw-list">{draws.map(draw=><div className="draw-item" key={draw.id}><div><b>{draw.name}</b><span className="muted tiny">{new Date(draw.created_at).toLocaleDateString('es-UY')}</span></div><button className="icon-button danger" title="Eliminar sorteo" onClick={() => setDeleteId(draw.id)}><Trash2 size={16}/></button></div>)}</div>}</section></aside></div>
      {createdLinks.length > 0 && <section className="panel send-panel"><div className="section-heading"><div className="section-icon green"><Send size={18}/></div><div><h2>Preparar mensajes</h2><p className="muted small">Abrí cada chat y enviá el enlace privado. No se muestra la asignación.</p></div></div><div className="send-list">{createdLinks.map((p,i)=><div className="send-row" key={p.phone}><div className="send-person"><div className="avatar">{p.name.slice(0,1).toUpperCase()}</div><div><b>{p.name}</b><span className="muted tiny">{p.phone}</span></div></div><a className="whatsapp-button" href={whatsappUrl(p)} target="_blank" rel="noreferrer"><Send size={15}/> Abrir WhatsApp</a><button className="icon-button" title="Copiar enlace privado" onClick={() => navigator.clipboard.writeText(p.url)}><Copy size={16}/></button></div>)}</div><p className="hint">Importante: el enlace es secreto. No lo compartas con otra persona ni lo publiques.</p></section>}
    </main>}
    {deleteId && <div className="modal-backdrop"><div className="panel modal"><h2>¿Eliminar este sorteo?</h2><p className="muted">Se borrarán los participantes y las asignaciones. Los enlaces privados dejarán de funcionar. Esta acción no se puede deshacer.</p><div className="modal-actions"><button className="secondary-button" onClick={() => setDeleteId(null)}>Cancelar</button><button className="delete-button" disabled={busy} onClick={() => deleteDraw(deleteId)}>Eliminar definitivamente</button></div></div></div>}
    <footer>Hecho para compartir regalos y guardar secretos. <span>🎁</span></footer>
  </div>;
}

function RevealResult({ token }) {
  const [state,setState] = useState({loading:true,name:'',error:''});
  useEffect(() => { let alive = true; (async () => { if (!isConfigured) { if(alive)setState({loading:false,error:'El sitio todavía no está configurado.'}); return; } const {data,error} = await supabase.functions.invoke('reveal-result',{body:{token}}); if(alive) setState({loading:false,name:data?.recipient_name || '',error:data?.error || error?.message || ''}); })(); return () => {alive=false;}; }, [token]);
  return <div className="reveal-page"><div className="reveal-card"><div className="hero-mark"><Gift size={32}/></div><p className="eyebrow">TU AMIGO INVISIBLE</p>{state.loading ? <><h1>Buscando tu regalo…</h1><p className="muted">Un segundo, estamos abriendo tu resultado.</p></> : state.error || !state.name ? <><h1>Este enlace no está disponible</h1><p className="muted">Puede que sea incorrecto o que el organizador haya eliminado el sorteo.</p></> : <><h1>¡Ya tenés tu amigo invisible!</h1><p className="muted">La persona a la que tenés que hacerle un regalo es:</p><div className="recipient-name">{state.name}</div><p className="muted">¡Guardá el secreto y prepará una sorpresa! 🤫</p></>}<a className="text-button back-link" href="/">Amigo Invisible</a></div></div>;
}

function SetupNotice() { return <div className="setup-screen"><div className="hero-mark"><Gift size={32}/></div><h1>Amigo Invisible</h1><p>Falta configurar la conexión con Supabase. Seguí los pasos del archivo README para completar la instalación.</p></div>; }

export default App;
