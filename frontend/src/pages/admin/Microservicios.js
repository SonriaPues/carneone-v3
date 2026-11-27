import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CAPAS, CATEGORIAS, DETALLE_ENLACES, ENDPOINTS, ENLACES, FLUJOS, NODOS, SERVICIOS, pasosDe } from '../../data/arquitectura';

// Topología de microservicios de CarneOne (solo administrador).
// Estado real: consulta GET /health del Gateway cada 15 s. Los recorridos son simulados
// a partir de las rutas reales del código (data/arquitectura.js).
const API = process.env.REACT_APP_API_URL || '';
const ANCHO = 1300, ALTO = 760, NW = 170, NH = 52;
const hora = () => new Date().toLocaleTimeString('es-CO', { hour12: false });
const COLOR_ESTADO = { ok: '#3DD68C', caido: '#F26D6D', desconocido: '#6B7A8C' };
const TEXTO_ESTADO = { ok: 'en línea', caido: 'sin respuesta', desconocido: 'sin sonda' };
const COLOR_METODO = { GET: '#5DCAA5', POST: '#F6C220', PUT: '#7FA8CA', PATCH: '#B48CF0', DELETE: '#F26D6D', WS: '#F0997B' };
const textoAcceso = (a) => (a === 'publica' ? 'pública' : a === 'sesion' ? 'con sesión (JWT)' : a === 'interno' ? 'interna (x-internal-key)' : `JWT · rol ${a.join(', ')}`);

export default function Microservicios() {
  const [pos, setPos] = useState(() => Object.fromEntries(NODOS.map((n) => [n.id, { x: n.x, y: n.y }])));
  const [vista, setVista] = useState({ x: 0, y: 0, k: 1 });
  const [foco, setFoco] = useState(null);
  const [conexion, setConexion] = useState(null);
  const [ocultas, setOcultas] = useState(new Set());
  const [salud, setSalud] = useState({});
  const [activo, setActivo] = useState(null);
  const [corriendo, setCorriendo] = useState(false);
  const [log, setLog] = useState([]);
  const [pestana, setPestana] = useState('nodo');
  const [filtroSvc, setFiltroSvc] = useState('todos');
  const [abierto, setAbierto] = useState(null);
  const [velocidad, setVelocidad] = useState(1000);
  const svg = useRef(null);
  const arrastre = useRef(null);
  const consola = useRef(null);
  const cancelar = useRef(false);

  const escribir = useCallback((texto, tipo = 'info') => setLog((l) => [...l.slice(-199), { t: hora(), texto, tipo }]), []);

  // ---------- Estado real ----------
  const revisar = useCallback(async () => {
    try {
      const r = await fetch(`${API}/health`, { cache: 'no-store' });
      const d = await r.json();
      const s = { gateway: 'ok' };
      Object.entries(d.servicios || {}).forEach(([k, v]) => { s[k] = v === 'ok' ? 'ok' : 'caido'; });
      setSalud(s);
      const caidos = Object.entries(d.servicios || {}).filter(([, v]) => v !== 'ok').map(([k]) => k);
      escribir(caidos.length ? `GET /health · sin responder: ${caidos.join(', ')}` : 'GET /health · gateway y 4 servicios responden "ok"', caidos.length ? 'error' : 'ok');
    } catch {
      setSalud({ gateway: 'caido' });
      escribir('GET /health · el gateway no responde', 'error');
    }
  }, [escribir]);

  useEffect(() => {
    escribir('Railway · proyecto Carneone_Microservicios · entorno production · 5 servicios + Supabase PostgreSQL');
    revisar();
    const id = setInterval(revisar, 15000);
    return () => clearInterval(id);
  }, [revisar, escribir]);

  useEffect(() => { if (consola.current) consola.current.scrollTop = consola.current.scrollHeight; }, [log]);
  useEffect(() => {
    const tecla = (e) => { if (e.key === 'Escape') { setFoco(null); setConexion(null); } };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, []);

  const estadoDe = (n) => {
    if (n.salud) return salud[n.salud] || 'desconocido';
    if (n.id === 'railway') return salud.gateway || 'desconocido';
    if (n.db) { const svc = n.id.replace('db-', ''); return salud[svc] === 'ok' ? 'ok' : 'desconocido'; }
    return 'desconocido';
  };

  // ---------- Simulación ----------
  const recorrer = async (titulo, pasos) => {
    if (corriendo) return;
    cancelar.current = false; setCorriendo(true); setConexion(null); setFoco(null);
    escribir(`── ${titulo} ──`, 'titulo');
    for (const [enlace, texto] of pasos) {
      if (cancelar.current) break;
      const [de, a] = enlace.split('>');
      setActivo(enlace);
      escribir(`${nombre(de)} → ${nombre(a)}   ${texto}`);
      await new Promise((r) => setTimeout(r, velocidad));
    }
    escribir(cancelar.current ? 'simulación detenida' : `✓ ${titulo}: recorrido completo (${pasos.length} pasos)`, cancelar.current ? 'error' : 'ok');
    setActivo(null); setCorriendo(false);
  };
  const simularFlujo = (k) => recorrer(`Flujo: ${FLUJOS[k].nombre}`, FLUJOS[k].pasos);
  const simularEndpoint = (ep) => recorrer(`${ep.m} ${ep.ruta}`, pasosDe(ep));

  // ---------- Lienzo ----------
  const aLienzo = (e) => {
    const r = svg.current.getBoundingClientRect();
    const escala = ANCHO / r.width;
    return { x: ((e.clientX - r.left) * escala - vista.x) / vista.k, y: ((e.clientY - r.top) * escala - vista.y) / vista.k };
  };
  const bajar = (e, id) => {
    e.stopPropagation();
    const p = aLienzo(e);
    arrastre.current = id ? { id, dx: p.x - pos[id].x, dy: p.y - pos[id].y, movido: false } : { fondo: true, x: e.clientX, y: e.clientY, vx: vista.x, vy: vista.y, movido: false };
    if (e.currentTarget.setPointerCapture) e.currentTarget.setPointerCapture(e.pointerId);
  };
  const mover = (e) => {
    const a = arrastre.current;
    if (!a) return;
    a.movido = true;
    if (a.fondo) {
      const escala = ANCHO / svg.current.getBoundingClientRect().width;
      setVista((v) => ({ ...v, x: a.vx + (e.clientX - a.x) * escala, y: a.vy + (e.clientY - a.y) * escala }));
    } else {
      const p = aLienzo(e);
      setPos((ps) => ({ ...ps, [a.id]: { x: p.x - a.dx, y: p.y - a.dy } }));
    }
  };
  const soltar = () => {
    const a = arrastre.current;
    if (a && !a.movido) {
      if (a.fondo) setFoco(null);
      else { setFoco((f) => (f === a.id ? null : a.id)); setPestana('nodo'); if (SERVICIOS[a.id]) setFiltroSvc(a.id); }
      setConexion(null);
    }
    arrastre.current = null;
  };
  const rueda = (e) => {
    const p = aLienzo(e);
    setVista((v) => {
      const k = Math.min(2.5, Math.max(0.4, v.k * (e.deltaY < 0 ? 1.1 : 0.9)));
      return { k, x: v.x + p.x * (v.k - k), y: v.y + p.y * (v.k - k) };
    });
  };
  useEffect(() => {
    const el = svg.current;
    const evitar = (e) => e.preventDefault();
    el.addEventListener('wheel', evitar, { passive: false });
    return () => el.removeEventListener('wheel', evitar);
  }, []);

  const visibles = ENLACES.filter((l) => !ocultas.has(l.tipo));
  const vecinos = useMemo(() => {
    if (!foco) return null;
    const s = new Set([foco]);
    ENLACES.forEach((l) => { if (l.de === foco) s.add(l.a); if (l.a === foco) s.add(l.de); });
    return s;
  }, [foco]);
  const nodoFoco = NODOS.find((n) => n.id === foco);
  const marcado = activo || conexion;
  const enMarcado = marcado ? marcado.split('>') : [];
  const nombre = (id) => (NODOS.find((n) => n.id === id) || {}).nombre || id;
  const enLinea = ['gateway', 'pedidos', 'inventario', 'admin', 'prediccion'].filter((k) => salud[k] === 'ok').length;
  const eps = ENDPOINTS.filter((e) => filtroSvc === 'todos' || e.svc === filtroSvc);
  const conteo = (svc) => ENDPOINTS.filter((e) => e.svc === svc).length;

  return (
    <div className="topo">
      <header className="topo-cab">
        <div>
          <p className="antetitulo claro">Arquitectura</p>
          <h1 className="topo-titulo">CarneOne · Topología de microservicios</h1>
          <p className="topo-mono topo-gris">Railway · Gateway + 4 servicios · Supabase PostgreSQL (4 esquemas) · {ENDPOINTS.length} endpoints · {ENLACES.length} conexiones</p>
        </div>
        <div className="topo-insignias topo-mono">
          <span className="topo-insignia">ESTADO REAL · {enLinea}/5 en línea</span>
          <span className="topo-insignia dorada">RECORRIDOS SIMULADOS</span>
        </div>
      </header>

      <div className="topo-filtros">
        <span className="topo-gris">Tráfico / protocolo:</span>
        {Object.entries(CATEGORIAS).map(([k, c]) => (
          <button key={k} type="button" className={`topo-chip${ocultas.has(k) ? ' apagado' : ''}`}
            onClick={() => setOcultas((o) => { const n = new Set(o); if (n.has(k)) n.delete(k); else n.add(k); return n; })}>
            <span className="topo-raya" style={{ background: c.color }} />{c.nombre}
          </button>
        ))}
        <span className="topo-leyenda">
          {Object.keys(COLOR_ESTADO).map((k) => (
            <span key={k}><span className="topo-punto" style={{ background: COLOR_ESTADO[k] }} />{TEXTO_ESTADO[k]}</span>
          ))}
        </span>
      </div>

      <div className="topo-cuerpo">
        <div className="topo-lienzo">
          <svg ref={svg} viewBox={`0 0 ${ANCHO} ${ALTO}`} className="topo-svg"
            onPointerDown={(e) => bajar(e, null)} onPointerMove={mover} onPointerUp={soltar} onWheel={rueda}>
            <defs>
              <marker id="topo-flecha" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M1 1L9 5L1 9" fill="none" stroke="context-stroke" strokeWidth="1.6" />
              </marker>
            </defs>
            <g transform={`translate(${vista.x} ${vista.y}) scale(${vista.k})`}>
              <rect x="975" y="100" width="180" height="600" rx="16" fill="#0E2420" stroke="#2C5A50" strokeDasharray="5 4" />
              <text x="1065" y="725" textAnchor="middle" fill="#5DCAA5" fontSize="12" fontFamily="ui-monospace, monospace">Supabase · PostgreSQL</text>
              <rect x="610" y="90" width="210" height="620" rx="16" fill="none" stroke="#24405E" strokeDasharray="5 4" />
              <text x="715" y="735" textAnchor="middle" fill="#7FA8CA" fontSize="12" fontFamily="ui-monospace, monospace">Railway · red privada *.railway.internal</text>
              {visibles.map((l) => {
                const a = pos[l.de], b = pos[l.a];
                const encendido = marcado === l.id;
                const apagado = (vecinos && !(l.de === foco || l.a === foco)) || (marcado && !encendido);
                const vertical = Math.abs(a.x - b.x) < 40;
                const mx = (a.x + b.x) / 2;
                const dir = b.y > a.y ? 1 : -1;            // bajando curva a la derecha, subiendo a la izquierda
                const cx = a.x + dir * (45 + Math.abs(b.y - a.y) * 0.22);
                const d = vertical
                  ? `M${a.x + dir * 30} ${a.y + dir * NH / 2} C${cx} ${a.y + dir * 40} ${cx} ${b.y - dir * 40} ${b.x + dir * 30} ${b.y - dir * NH / 2}`
                  : `M${a.x} ${a.y} C${mx} ${a.y} ${mx} ${b.y} ${b.x} ${b.y}`;
                return (
                  <g key={l.id}>
                    <path d={d} fill="none" stroke="transparent" strokeWidth="12" style={{ cursor: 'pointer' }}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => { setConexion(l.id); setFoco(l.de); setPestana('nodo'); }} />
                    <path d={d} fill="none" pointerEvents="none" stroke={CATEGORIAS[l.tipo].color}
                      strokeWidth={encendido ? 3.4 : 1.3} markerEnd="url(#topo-flecha)"
                      strokeDasharray={l.tipo === 'ws' || l.tipo === 'deploy' ? '5 4' : undefined}
                      opacity={encendido ? 1 : apagado ? 0.08 : 0.6} className={encendido ? 'topo-flujo' : undefined} />
                  </g>
                );
              })}
              {NODOS.map((n) => {
                const p = pos[n.id];
                const est = estadoDe(n);
                const apagado = (vecinos && !vecinos.has(n.id)) || (marcado && !enMarcado.includes(n.id));
                const resaltado = foco === n.id || enMarcado.includes(n.id);
                return (
                  <g key={n.id} transform={`translate(${p.x - NW / 2} ${p.y - NH / 2})`} opacity={apagado ? 0.25 : 1}
                    onPointerDown={(e) => bajar(e, n.id)} style={{ cursor: 'pointer' }}>
                    <rect width={NW} height={NH} rx="9" fill={n.db ? '#103029' : n.id === 'gateway' ? '#2A2410' : '#13243A'}
                      stroke={resaltado ? '#F6C220' : n.contenedor ? '#3A5878' : '#55606C'} strokeWidth={resaltado ? 2.2 : 1}
                      strokeDasharray={n.contenedor || n.db ? undefined : '4 3'} />
                    <circle cx={NW - 13} cy={13} r="4.5" fill={COLOR_ESTADO[est]} />
                    <text x="12" y="22" fill="#FFFFFF" fontSize="13.5" fontWeight="700">{n.nombre}</text>
                    <text x="12" y="40" fill="#8FA3B8" fontSize="10.5" fontFamily="ui-monospace, monospace">{n.sub}</text>
                  </g>
                );
              })}
            </g>
          </svg>
          <div className="topo-ayuda topo-mono">Arrastra para mover · rueda para zoom · clic en un nodo o en una línea · Esc para limpiar · {Math.round(vista.k * 100)}%</div>
          <button type="button" className="topo-btn topo-restablecer"
            onClick={() => { setVista({ x: 0, y: 0, k: 1 }); setPos(Object.fromEntries(NODOS.map((n) => [n.id, { x: n.x, y: n.y }]))); }}>Restablecer vista</button>
        </div>

        <aside className="topo-lado">
          <div className="topo-pestanas">
            {[['nodo', 'Detalle'], ['endpoints', `Endpoints (${ENDPOINTS.length})`], ['flujos', 'Flujos']].map(([k, t]) => (
              <button key={k} type="button" className={pestana === k ? 'activa' : ''} onClick={() => setPestana(k)}>{t}</button>
            ))}
          </div>

          {pestana === 'nodo' && (nodoFoco ? (
            <div className="topo-pila">
              <div>
                <p className="topo-mono topo-gris topo-mayus">{CAPAS[nodoFoco.capa]} · {nodoFoco.db ? 'esquema' : nodoFoco.contenedor ? 'servicio en Railway' : 'externo'}</p>
                <h2 className="topo-h2">{nodoFoco.nombre}</h2>
              </div>
              <dl className="topo-datos topo-mono">
                {[['Puerto', nodoFoco.puerto], ['Protocolo', nodoFoco.protocolo], ['Estado', TEXTO_ESTADO[estadoDe(nodoFoco)]]].map(([k, v]) => (
                  <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
                ))}
              </dl>
              <Bloque titulo="Tecnología"><p>{nodoFoco.tecnologia}</p></Bloque>
              <Bloque titulo="Rol en la arquitectura"><p>{nodoFoco.rol}</p></Bloque>
              <Bloque titulo="Seguridad"><ul>{nodoFoco.seguridad.map((s) => <li key={s}>{s}</li>)}</ul></Bloque>
              {nodoFoco.tablas.length > 0 && <Bloque titulo="Tablas"><ul className="topo-mono">{nodoFoco.tablas.map((s) => <li key={s}>{s}</li>)}</ul></Bloque>}
              {SERVICIOS[nodoFoco.id] && (
                <button type="button" className="topo-btn" onClick={() => { setFiltroSvc(nodoFoco.id); setPestana('endpoints'); }}>
                  Ver sus {conteo(nodoFoco.id)} endpoints →
                </button>
              )}
              <Bloque titulo="Conexiones · clic para ver por qué existen">
                <ul className="topo-conexiones">
                  {ENLACES.filter((l) => l.de === foco || l.a === foco).map((l) => {
                    const abierta = conexion === l.id;
                    const det = DETALLE_ENLACES[l.id];
                    return (
                      <li key={l.id}>
                        <button type="button" className={abierta ? 'abierta' : ''} onClick={() => setConexion(abierta ? null : l.id)}>
                          <span className="topo-raya" style={{ background: CATEGORIAS[l.tipo].color }} />
                          <span style={{ flex: 1 }}>{l.de === foco ? `→ ${nombre(l.a)}` : `← ${nombre(l.de)}`}</span>
                          <span className="topo-gris">{abierta ? '−' : '+'}</span>
                        </button>
                        {abierta && det && (
                          <div className="topo-por">
                            <p className="topo-mono topo-gris">{nombre(l.de)} → {nombre(l.a)} · {CATEGORIAS[l.tipo].nombre}</p>
                            <p><span className="topo-gris">Por qué: </span>{det.por}</p>
                            <ul>{det.procesos.map((x) => <li key={x}>{x}</li>)}</ul>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </Bloque>
            </div>
          ) : (
            <div className="topo-pila topo-gris">
              <h2 className="topo-h2">Detalle del nodo</h2>
              <p>Haz clic en un nodo para ver su tecnología, rol, seguridad, tablas y conexiones.</p>
              <p>Haz clic en una línea para ver por qué existe la conexión y qué rutas la usan.</p>
              <p>En <b>Endpoints</b> están todas las rutas del sistema; cada una se puede simular paso a paso sobre el diagrama.</p>
            </div>
          ))}

          {pestana === 'endpoints' && (
            <div className="topo-pila">
              <div className="topo-svcs">
                {[['todos', `Todos · ${ENDPOINTS.length}`], ...Object.entries(SERVICIOS).map(([k, v]) => [k, `${v} · ${conteo(k)}`])].map(([k, t]) => (
                  <button key={k} type="button" className={`topo-chip${filtroSvc === k ? ' activo' : ''}`} onClick={() => { setFiltroSvc(k); setAbierto(null); }}>{t}</button>
                ))}
              </div>
              <ul className="topo-eps">
                {eps.map((ep) => {
                  const id = `${ep.m} ${ep.ruta}`;
                  const ab = abierto === id;
                  return (
                    <li key={id} className={ab ? 'abierto' : ''}>
                      <button type="button" className="topo-ep" onClick={() => setAbierto(ab ? null : id)}>
                        <span className="topo-metodo" style={{ color: COLOR_METODO[ep.m], borderColor: COLOR_METODO[ep.m] }}>{ep.m}</span>
                        <span className="topo-mono topo-ruta">{ep.ruta}</span>
                      </button>
                      {ab && (
                        <div className="topo-ep-det">
                          <p>{ep.desc}</p>
                          <p className="topo-mono"><span className="topo-gris">Servicio: </span>{SERVICIOS[ep.svc]} · <span className="topo-gris">Acceso: </span>{textoAcceso(ep.acceso)}</p>
                          {ep.llama && <Bloque titulo="Llama a otros servicios"><ul className="topo-mono">{ep.llama.map(([e, t]) => <li key={e + t}>{nombre(e.split('>')[0])} → {nombre(e.split('>')[1])}: {t}</li>)}</ul></Bloque>}
                          {(ep.sql || ep.sqlDespues) && <Bloque titulo="Base de datos"><ul className="topo-mono">{[...(ep.sql || []), ...(ep.sqlDespues || [])].map((t) => <li key={t}>{t}</li>)}</ul></Bloque>}
                          {ep.ws && <p className="topo-mono"><span className="topo-gris">WebSocket a cocina: </span>{ep.ws}</p>}
                          {ep.resp && <p className="topo-mono"><span className="topo-gris">Respuesta: </span>{ep.resp}</p>}
                          {ep.errores && <p className="topo-mono"><span className="topo-gris">Errores controlados: </span>{ep.errores.join(' · ')}</p>}
                          <button type="button" className="topo-btn dorado" disabled={corriendo} onClick={() => simularEndpoint(ep)}>
                            Simular recorrido ({pasosDe(ep).length} pasos)
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {pestana === 'flujos' && (
            <div className="topo-pila">
              <p className="topo-gris">Recorridos completos de la operación, con las rutas y consultas reales de cada paso.</p>
              <div className="topo-flujos">
                {Object.entries(FLUJOS).map(([k, f]) => (
                  <button key={k} type="button" className="topo-btn dorado" disabled={corriendo} onClick={() => simularFlujo(k)}>
                    {f.nombre}<span className="topo-gris topo-mono"> · {f.pasos.length} pasos</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="topo-control">
            <label className="topo-mono topo-gris">Velocidad
              <select value={velocidad} onChange={(e) => setVelocidad(Number(e.target.value))}>
                <option value={1600}>lenta</option><option value={1000}>normal</option><option value={500}>rápida</option>
              </select>
            </label>
            {corriendo && <button type="button" className="topo-btn" onClick={() => { cancelar.current = true; }}>Detener</button>}
          </div>
        </aside>
      </div>

      <section className="topo-consola">
        <div className="topo-consola-cab topo-mono">
          <span>CONSOLA · recorrido de las peticiones</span>
          <span>
            <button type="button" onClick={revisar}>revisar estado ahora</button>
            <button type="button" onClick={() => setLog([])}>limpiar</button>
          </span>
        </div>
        <div ref={consola} className="topo-consola-cuerpo topo-mono">
          {log.map((l, i) => (
            <div key={i} className={`topo-log ${l.tipo}`}><span className="topo-hora">{l.t}</span>  {l.texto}</div>
          ))}
        </div>
      </section>
    </div>
  );
}

function Bloque({ titulo, children }) {
  return (
    <div className="topo-bloque">
      <h3 className="topo-mono topo-gris topo-mayus">{titulo}</h3>
      <div>{children}</div>
    </div>
  );
}
