// Message bus between the host screen and players.
// Uses Supabase Realtime broadcast. Add ?local=1 to the URL to test in one browser with several tabs.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

export const isLocal = new URLSearchParams(location.search).has('local');
export const configured = isLocal || (SUPABASE_URL && SUPABASE_ANON_KEY);

let client = null;

export function openRoom(code, onMessage, onStatus = () => {}) {
  const name = 'ttk-room-' + code.toUpperCase();
  if (isLocal) {
    const bc = new BroadcastChannel(name);
    bc.onmessage = e => onMessage(e.data);
    setTimeout(() => onStatus('live'), 0);
    return { send: m => bc.postMessage(m), close: () => bc.close() };
  }
  if (!client) client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { realtime: { params: { eventsPerSecond: 40 } } });
  const ch = client.channel(name, { config: { broadcast: { self: false, ack: false } } });
  ch.on('broadcast', { event: 'm' }, ({ payload }) => onMessage(payload));
  ch.subscribe(status => {
    if (status === 'SUBSCRIBED') onStatus('live');
    else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') onStatus('error');
    else if (status === 'CLOSED') onStatus('closed');
  });
  return {
    send: m => ch.send({ type: 'broadcast', event: 'm', payload: m }).catch(() => {}),
    close: () => client.removeChannel(ch),
  };
}

export const uid = () => Math.random().toString(36).slice(2, 10);
// Local test mode keeps each tab separate so one browser can act as several players.
const box = () => isLocal ? sessionStorage : localStorage;
export const store = {
  get(k, d = null) { try { const v = box().getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { box().setItem(k, JSON.stringify(v)); } catch {} },
  del(k) { try { box().removeItem(k); } catch {} },
};
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
