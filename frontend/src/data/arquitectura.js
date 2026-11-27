// Topología real de CarneOne en producción (Railway + Supabase), tomada del código de
// services/*. La usa la sección «Microservicios» del panel del administrador.
// Si cambia un endpoint o una llamada entre servicios, actualiza este archivo.

export const CATEGORIAS = {
  https: { nombre: 'HTTPS público', color: '#F6C220' },
  ws: { nombre: 'WebSocket /ws/cocina', color: '#F0997B' },
  http: { nombre: 'Proxy del Gateway', color: '#7FA8CA' },
  interno: { nombre: 'REST interno (x-internal-key)', color: '#B48CF0' },
  sql: { nombre: 'PostgreSQL (SSL)', color: '#5DCAA5' },
  deploy: { nombre: 'Despliegue continuo', color: '#C8C6BE' },
};

export const CAPAS = {
  cliente: 'Cliente', borde: 'Borde', entrada: 'Entrada', servicio: 'Microservicio',
  datos: 'Persistencia', operacion: 'Operación',
};

// x, y: centro del nodo en el lienzo (1300 × 760). salud: clave que devuelve GET /health del Gateway.
export const NODOS = [
  { id: 'navegador', nombre: 'Navegador', sub: 'React 18 · 4 roles', capa: 'cliente', x: 95, y: 400, contenedor: false,
    puerto: '—', protocolo: 'HTTPS', tecnologia: 'React 18 (Create React App) · axios',
    rol: 'Aplicación web del mesero (celular), la caja, la cocina y el administrador. Guarda el JWT en el navegador y lo envía en cada petición.',
    seguridad: ['Envía Authorization: Bearer <JWT> en cada llamada', 'Si el servidor responde 401, cierra la sesión y vuelve al ingreso', 'Cada rol solo ve su propia pantalla'],
    tablas: [] },
  { id: 'cocina', nombre: 'Pantalla de cocina', sub: 'WebSocket', capa: 'cliente', x: 95, y: 170, contenedor: false,
    puerto: '—', protocolo: 'WSS', tecnologia: 'WebSocket del navegador',
    rol: 'Mantiene abierta la conexión /ws/cocina para recibir los pedidos y sus cambios de estado al instante, sin recargar.',
    seguridad: ['Viaja cifrada (WSS) a través del dominio de Railway', 'Solo recibe eventos; los cambios se hacen por la API con JWT'],
    tablas: [] },
  { id: 'railway', nombre: 'Railway Edge', sub: 'dominio · TLS', capa: 'borde', x: 270, y: 400, contenedor: false,
    puerto: '443', protocolo: 'HTTPS → HTTP', tecnologia: 'Proxy de Railway',
    rol: 'Recibe el tráfico de carneone-v3-production.up.railway.app, termina el TLS y lo entrega al Gateway. Es el único servicio con dominio público.',
    seguridad: ['Certificado HTTPS automático', 'Los demás servicios no tienen dominio público'],
    tablas: [] },
  { id: 'gateway', nombre: 'API Gateway', sub: 'carneone-v3 · :4000', capa: 'entrada', x: 455, y: 400, contenedor: true, salud: 'gateway',
    puerto: '4000', protocolo: 'HTTP · WS', tecnologia: 'Node.js · Express · http-proxy-middleware',
    rol: 'Único punto de entrada: sirve el frontend compilado, enruta /api/<módulo> al servicio dueño, reenvía el WebSocket de cocina y reporta /health de todo el sistema.',
    seguridad: ['/api/prediccion exige JWT de administrador (401/403)', 'No contiene lógica de negocio ni acceso a la base', 'index.html sin caché para que cada despliegue llegue de inmediato'],
    tablas: [] },

  { id: 'pedidos', nombre: 'Pedidos', sub: 'pedidos-service · :4001', capa: 'servicio', x: 715, y: 150, contenedor: true, salud: 'pedidos',
    puerto: '4001', protocolo: 'HTTP · WS', tecnologia: 'Node.js · Express · ws',
    rol: 'Mesas, pedidos, anulación de platos, entrega, cobro y turnos (histórico de ventas). Emite los eventos en tiempo real a cocina.',
    seguridad: ['JWT en todas las rutas públicas', 'Cobro solo con rol caja o admin (403)', 'Segunda entrega del mismo pedido → 409', 'Total calculado en el servidor', '/internal/turnos solo con x-internal-key'],
    tablas: ['pedidos.mesas', 'pedidos.pedidos', 'pedidos.turnos'] },
  { id: 'inventario', nombre: 'Inventario', sub: 'inventario-service · :4002', capa: 'servicio', x: 715, y: 315, contenedor: true, salud: 'inventario',
    puerto: '4002', protocolo: 'HTTP', tecnologia: 'Node.js · Express',
    rol: 'Stock por proteína, compras, movimientos, stock mínimo y alertas. Descuenta la venta cuando Pedidos se lo pide.',
    seguridad: ['Lectura: admin, cocina y caja', 'Escritura: solo admin', 'Descuento con bloqueo de fila (FOR UPDATE) y ajuste por faltante', '/internal/* solo con x-internal-key'],
    tablas: ['inventario.inventario', 'inventario.movimientos_inventario'] },
  { id: 'admin', nombre: 'Administración', sub: 'admin-service · :4003', capa: 'servicio', x: 715, y: 480, contenedor: true, salud: 'admin',
    puerto: '4003', protocolo: 'HTTP', tecnologia: 'Node.js · Express · bcryptjs · jsonwebtoken',
    rol: 'Inicio de sesión y emisión del JWT, usuarios y roles, menú del día e histórico de ventas para el resumen.',
    seguridad: ['Contraseñas con bcrypt (costo 10)', 'Claves de admin y caja en variables de entorno', 'JWT firmado con JWT_SECRET, válido 12 h', 'Usuarios, menú (edición) e histórico solo admin'],
    tablas: ['admin.usuarios', 'admin.menu'] },
  { id: 'prediccion', nombre: 'Predicción', sub: 'prediccion-service · :8000', capa: 'servicio', x: 715, y: 645, contenedor: true, salud: 'prediccion',
    puerto: '8000', protocolo: 'HTTP', tecnologia: 'Python · FastAPI · scikit-learn · pandas',
    rol: 'Predice los platos por proteína (promedio ponderado con < 30 días; Random Forest desde 30 días), compara con lo vendido y calcula la compra neta.',
    seguridad: ['Solo accesible por el Gateway con sesión de administrador', 'Entrena solo con días anteriores a la fecha (hora de Bogotá)', 'Lee ventas y stock por REST interno, nunca de otros esquemas'],
    tablas: ['prediccion.recomendaciones_historial', 'prediccion.modelos_entrenados', 'prediccion.historial_ventas_diario'] },

  { id: 'db-pedidos', nombre: 'esquema pedidos', sub: 'mesas · pedidos · turnos', capa: 'datos', x: 1065, y: 150, contenedor: false, db: true,
    puerto: '5432', protocolo: 'PostgreSQL', tecnologia: 'Supabase PostgreSQL',
    rol: 'Datos operativos de la sala: las 29 mesas, cada pedido con sus platos (JSON) y los turnos cerrados que forman el histórico de ventas.',
    seguridad: ['Solo lo usa pedidos-service (search_path = pedidos)', 'Conexión con SSL (DB_SSL)'],
    tablas: ['mesas (29, por zona)', 'pedidos (items JSONB, estado, total)', 'turnos (venta cerrada por mesa)'] },
  { id: 'db-inventario', nombre: 'esquema inventario', sub: 'stock · movimientos', capa: 'datos', x: 1065, y: 315, contenedor: false, db: true,
    puerto: '5432', protocolo: 'PostgreSQL', tecnologia: 'Supabase PostgreSQL',
    rol: 'Stock en gramos de las seis proteínas y el registro de cada entrada y salida.',
    seguridad: ['Solo lo usa inventario-service (search_path = inventario)'],
    tablas: ['inventario (stock_actual, stock_minimo)', 'movimientos_inventario (compra, venta, merma, ajuste)'] },
  { id: 'db-admin', nombre: 'esquema admin', sub: 'usuarios · menú', capa: 'datos', x: 1065, y: 480, contenedor: false, db: true,
    puerto: '5432', protocolo: 'PostgreSQL', tecnologia: 'Supabase PostgreSQL',
    rol: 'Cuentas del personal con su rol y el menú vigente (platos y proteínas disponibles).',
    seguridad: ['password_hash con bcrypt', 'Usuarios inactivos no pueden entrar'],
    tablas: ['usuarios (rol, activo, password_hash)', 'menu (disponibilidad del día)'] },
  { id: 'db-prediccion', nombre: 'esquema prediccion', sub: 'historial · modelos', capa: 'datos', x: 1065, y: 645, contenedor: false, db: true,
    puerto: '5432', protocolo: 'PostgreSQL', tecnologia: 'Supabase PostgreSQL',
    rol: 'Recomendaciones generadas, modelos entrenados y el historial diario por proteína usado en la evaluación.',
    seguridad: ['Solo lo usa prediccion-service (search_path = prediccion)'],
    tablas: ['recomendaciones_historial', 'modelos_entrenados', 'historial_ventas_diario'] },

  { id: 'github', nombre: 'GitHub', sub: 'rama main · Actions', capa: 'operacion', x: 270, y: 640, contenedor: false,
    puerto: '—', protocolo: 'git · CI', tecnologia: 'GitHub + GitHub Actions',
    rol: 'Repositorio del monorepo (services/ y frontend/). Cada push a main construye las imágenes en CI y Railway despliega cada servicio desde su carpeta.',
    seguridad: ['.env fuera del repositorio (.gitignore)', 'Secretos solo como variables ocultas de Railway'],
    tablas: [] },
];

export const ENLACES = [
  ['navegador', 'railway', 'https'], ['cocina', 'railway', 'ws'], ['railway', 'gateway', 'https'],
  ['gateway', 'pedidos', 'http'], ['gateway', 'inventario', 'http'], ['gateway', 'admin', 'http'], ['gateway', 'prediccion', 'http'],
  ['pedidos', 'admin', 'interno'], ['pedidos', 'inventario', 'interno'],
  ['admin', 'pedidos', 'interno'],
  ['prediccion', 'pedidos', 'interno'], ['prediccion', 'inventario', 'interno'],
  ['pedidos', 'db-pedidos', 'sql'], ['inventario', 'db-inventario', 'sql'], ['admin', 'db-admin', 'sql'], ['prediccion', 'db-prediccion', 'sql'],
  ['github', 'gateway', 'deploy'],
].map(([de, a, tipo]) => ({ id: `${de}>${a}`, de, a, tipo }));

// Por qué existe cada conexión y qué rutas reales la usan.
export const DETALLE_ENLACES = {
  'navegador>railway': { por: 'Es la única entrada de los usuarios; todo viaja cifrado.',
    procesos: ['Descargar la aplicación React', 'Todas las llamadas a /api/…', 'GET /health'] },
  'cocina>railway': { por: 'La cocina necesita enterarse de los pedidos sin recargar la página.',
    procesos: ['Abre wss://…/ws/cocina', 'Recibe pedido_nuevo, pedido_actualizado, pedido_entregado y mesa_pagada'] },
  'railway>gateway': { por: 'Railway termina el TLS y entrega todo al Gateway, el único servicio público.',
    procesos: ['Peticiones HTTP a /api/…', 'Upgrade del WebSocket /ws/cocina', 'Archivos del frontend compilado'] },
  'gateway>pedidos': { por: 'El Gateway enruta /api/pedidos, /api/mesas y el WebSocket al servicio de pedidos.',
    procesos: ['Mesas y pedidos de sala', 'Entregar, cobrar y anular', 'Resumen de caja y tiempos de cocina', 'Proxy del WebSocket /ws/cocina'] },
  'gateway>inventario': { por: 'El Gateway enruta /api/inventario al servicio de inventario.',
    procesos: ['Stock y alertas', 'Compras y movimientos', 'Stock mínimo'] },
  'gateway>admin': { por: 'El Gateway enruta /api/auth, /api/meseros, /api/menu y /api/historico.',
    procesos: ['Inicio de sesión (JWT)', 'Usuarios y roles', 'Menú del día', 'Histórico para el resumen del día'] },
  'gateway>prediccion': { por: 'Solo el administrador consulta la predicción; el Gateway valida el JWT y reescribe /api/prediccion/x → /x.',
    procesos: ['GET /predecir', 'GET /comparacion', 'GET /recomendacion-neta'] },
  'pedidos>admin': { por: 'Los precios y platos vigentes son del servicio de administración; Pedidos los consulta para validar cada pedido.',
    procesos: ['GET /api/menu/internal/vigente (x-internal-key) al crear un pedido'] },
  'pedidos>inventario': { por: 'Al entregar un plato hay que descontar su porción, pero el inventario es de otro servicio.',
    procesos: ['POST /internal/descontar { items: [{proteina, gramos}], pedido_id }'] },
  'admin>pedidos': { por: 'El resumen del día necesita las ventas cerradas, que son de Pedidos.',
    procesos: ['GET /internal/turnos?fecha=AAAA-MM-DD'] },
  'prediccion>pedidos': { por: 'El modelo aprende del histórico de ventas, que vive en Pedidos.',
    procesos: ['GET /internal/turnos (todo el histórico para entrenar)', 'GET /internal/turnos?fecha= (lo vendido ayer, para comparar)'] },
  'prediccion>inventario': { por: 'La compra neta descuenta lo que ya hay en la nevera.',
    procesos: ['GET /internal/stock'] },
  'pedidos>db-pedidos': { por: 'Esquema propio del servicio de pedidos.', procesos: ['mesas', 'pedidos', 'turnos'] },
  'inventario>db-inventario': { por: 'Esquema propio del servicio de inventario.', procesos: ['inventario', 'movimientos_inventario'] },
  'admin>db-admin': { por: 'Esquema propio del servicio de administración.', procesos: ['usuarios', 'menu'] },
  'prediccion>db-prediccion': { por: 'Esquema propio del servicio de predicción.', procesos: ['recomendaciones_historial', 'modelos_entrenados', 'historial_ventas_diario'] },
  'github>gateway': { por: 'Cada push a main se construye y despliega en Railway (gateway y los 4 servicios, cada uno desde su carpeta).',
    procesos: ['GitHub Actions: build por servicio', 'Railway: despliegue automático de la rama main', 'Variables ocultas: DATABASE_URL, JWT_SECRET, INTERNAL_KEY, URLs internas'] },
};

// ---------- Catálogo de endpoints ----------
// acceso: 'publica' | 'sesion' | roles (array) | 'interno'. llama: llamadas a otros servicios.
// sql: lo que toca en su esquema. ws: evento que emite a cocina. errores: respuestas especiales.
export const SERVICIOS = {
  gateway: 'API Gateway', admin: 'Administración', pedidos: 'Pedidos', inventario: 'Inventario', prediccion: 'Predicción',
};

export const ENDPOINTS = [
  // Gateway
  { svc: 'gateway', m: 'GET', ruta: '/health', acceso: 'publica', desc: 'Estado del Gateway y de los 4 servicios (consulta el /health de cada uno con 2 s de espera).',
    llama: [['gateway>pedidos', 'GET /health'], ['gateway>inventario', 'GET /health'], ['gateway>admin', 'GET /health'], ['gateway>prediccion', 'GET /health']],
    resp: '200 { gateway: "ok", servicios: { pedidos, inventario, admin, prediccion } }' },

  // Administración
  { svc: 'admin', m: 'POST', ruta: '/api/auth/login', acceso: 'publica', desc: 'Inicio de sesión. Mesero y cocina con bcrypt; admin y caja contra la clave de entorno.',
    sql: ['SELECT usuarios WHERE usuario = $1 AND activo'], resp: '200 { token (JWT 12 h), rol, nombre }', errores: ['401 Credenciales inválidas'] },
  { svc: 'admin', m: 'GET', ruta: '/api/meseros', acceso: ['admin'], desc: 'Lista el equipo con su rol.', sql: ['SELECT usuarios'] },
  { svc: 'admin', m: 'POST', ruta: '/api/meseros', acceso: ['admin'], desc: 'Crea un usuario (mesero, cocina o caja) con la contraseña cifrada.', sql: ['INSERT usuarios (bcrypt.hash costo 10)'] },
  { svc: 'admin', m: 'PUT', ruta: '/api/meseros/:id', acceso: ['admin'], desc: 'Edita nombre, usuario, rol, estado y, si viene, la contraseña.', sql: ['UPDATE usuarios'] },
  { svc: 'admin', m: 'DELETE', ruta: '/api/meseros/:id', acceso: ['admin'], desc: 'Desactiva el usuario (no lo borra: activo = false).', sql: ['UPDATE usuarios SET activo = false'] },
  { svc: 'admin', m: 'GET', ruta: '/api/menu', acceso: 'sesion', desc: 'Menú vigente: platos, proteínas y disponibilidad.', sql: ['SELECT menu'] },
  { svc: 'admin', m: 'PUT', ruta: '/api/menu', acceso: ['admin'], desc: 'Activa o agota platos y proteínas del día.', sql: ['UPDATE menu'] },
  { svc: 'admin', m: 'GET', ruta: '/api/historico?fecha=', acceso: ['admin'], desc: 'Resumen del día: ventas, mesas, platos, por hora, por proteína y por mesero.',
    llama: [['admin>pedidos', 'GET /internal/turnos?fecha= · x-internal-key'], ['pedidos>db-pedidos', 'SELECT turnos del día (hora de Bogotá)']] },
  { svc: 'admin', m: 'GET', ruta: '/api/menu/internal/vigente', acceso: 'interno', desc: 'Menú y precios vigentes para validar pedidos. Lo llama Pedidos.', sql: ['SELECT menu'] },

  // Pedidos
  { svc: 'pedidos', m: 'GET', ruta: '/api/mesas', acceso: 'sesion', desc: 'Las 29 mesas por zona con su estado.', sql: ['SELECT mesas'] },
  { svc: 'pedidos', m: 'PATCH', ruta: '/api/mesas/:id/estado', acceso: 'sesion', desc: 'Cambia el estado de una mesa.', sql: ['UPDATE mesas'] },
  { svc: 'pedidos', m: 'POST', ruta: '/api/pedidos', acceso: 'sesion', desc: 'Toma un pedido: valida cada plato contra el menú vigente y calcula el total en el servidor.',
    llama: [['pedidos>admin', 'GET /api/menu/internal/vigente · x-internal-key'], ['admin>db-admin', 'SELECT menu']],
    sql: ['BEGIN', 'INSERT pedidos (estado pendiente)', "UPDATE mesas SET estado = 'ocupada'", 'COMMIT'], ws: 'pedido_nuevo' },
  { svc: 'pedidos', m: 'GET', ruta: '/api/pedidos/activos', acceso: 'sesion', desc: 'Pedidos abiertos para cocina y sala.', sql: ['SELECT pedidos abiertos'] },
  { svc: 'pedidos', m: 'GET', ruta: '/api/pedidos/mesa/:mesa_id', acceso: 'sesion', desc: 'Cuenta abierta de una mesa.', sql: ['SELECT pedidos de la mesa'] },
  { svc: 'pedidos', m: 'PATCH', ruta: '/api/pedidos/:id/items', acceso: 'sesion', desc: 'Agrega platos a un pedido abierto y recalcula el total.', sql: ['UPDATE pedidos (items, total)'], ws: 'pedido_actualizado' },
  { svc: 'pedidos', m: 'PATCH', ruta: '/api/pedidos/:id/estado', acceso: 'sesion', desc: 'Cocina cambia el estado: pendiente → en preparación → listo (guarda la hora de listo).', sql: ['UPDATE pedidos SET estado, listo_en'], ws: 'pedido_actualizado' },
  { svc: 'pedidos', m: 'PATCH', ruta: '/api/pedidos/:id/anular-item', acceso: 'sesion', desc: 'Quita un plato con motivo; si se anulan todos, el pedido queda cancelado y la mesa libre.',
    sql: ['SELECT pedido FOR UPDATE', 'UPDATE pedidos (anulado, motivo, quién, cuándo)', 'UPDATE mesas (si queda libre)'], ws: 'pedido_actualizado' },
  { svc: 'pedidos', m: 'PATCH', ruta: '/api/pedidos/:id/entregar', acceso: 'sesion', desc: 'Entrega el pedido: descuenta la porción de cada proteína y registra el turno (venta).',
    sql: ['BEGIN', "UPDATE pedidos SET estado = 'entregado' (solo una vez)"],
    llama: [['pedidos>inventario', 'POST /internal/descontar · Carne 115 g, Pechuga 125 g…'], ['inventario>db-inventario', 'SELECT … FOR UPDATE · UPDATE stock · INSERT movimiento venta']],
    sqlDespues: ['INSERT turnos (venta cerrada)', 'COMMIT'], ws: 'pedido_entregado', errores: ['409 El pedido ya fue entregado'] },
  { svc: 'pedidos', m: 'PATCH', ruta: '/api/pedidos/:id/pagar', acceso: ['caja', 'admin'], desc: 'Cobra la mesa y la libera si no tiene otro pedido abierto.',
    sql: ['BEGIN', "UPDATE pedidos SET estado = 'pagado'", "UPDATE mesas SET estado = 'libre'", 'COMMIT'], ws: 'mesa_pagada', errores: ['403 Solo caja puede cobrar', '409 El pedido fue cancelado'] },
  { svc: 'pedidos', m: 'GET', ruta: '/api/pedidos/resumen-caja', acceso: 'sesion', desc: 'Mesas por cobrar y cobradas del día para la caja.', sql: ['SELECT pedidos del día'] },
  { svc: 'pedidos', m: 'GET', ruta: '/api/pedidos/tiempos', acceso: 'sesion', desc: 'Tiempo promedio de salida de cocina (creado → listo).', sql: ['SELECT AVG(listo_en − created_at)'] },
  { svc: 'pedidos', m: 'GET', ruta: '/internal/turnos', acceso: 'interno', desc: 'Ventas cerradas (todo el histórico, desde una fecha o de un día). Lo llaman Administración y Predicción.', sql: ['SELECT turnos'] },
  { svc: 'pedidos', m: 'WS', ruta: '/ws/cocina', acceso: 'publica', desc: 'Canal en tiempo real: emite pedido_nuevo, pedido_actualizado, pedido_entregado y mesa_pagada.' },

  // Inventario
  { svc: 'inventario', m: 'GET', ruta: '/api/inventario', acceso: ['admin', 'cocina', 'caja'], desc: 'Stock actual de las seis proteínas.', sql: ['SELECT inventario'] },
  { svc: 'inventario', m: 'GET', ruta: '/api/inventario/alertas', acceso: ['admin', 'cocina', 'caja'], desc: 'Proteínas por debajo del stock mínimo.', sql: ['SELECT … WHERE stock_actual < stock_minimo'] },
  { svc: 'inventario', m: 'GET', ruta: '/api/inventario/movimientos', acceso: ['admin', 'cocina', 'caja'], desc: 'Entradas y salidas (compras, ventas, mermas y ajustes).', sql: ['SELECT movimientos_inventario'] },
  { svc: 'inventario', m: 'POST', ruta: '/api/inventario/compra', acceso: ['admin'], desc: 'Registra una compra y suma al stock.', sql: ['UPDATE inventario (+gramos)', "INSERT movimiento 'compra'"] },
  { svc: 'inventario', m: 'POST', ruta: '/api/inventario/movimiento', acceso: ['admin'], desc: 'Registra una entrada o salida manual (por ejemplo, merma).', sql: ['UPDATE inventario', 'INSERT movimientos_inventario'] },
  { svc: 'inventario', m: 'PATCH', ruta: '/api/inventario/:nombre/stock-minimo', acceso: ['admin'], desc: 'Cambia el umbral de alerta de una proteína.', sql: ['UPDATE inventario SET stock_minimo'] },
  { svc: 'inventario', m: 'GET', ruta: '/internal/stock', acceso: 'interno', desc: 'Stock por proteína. Lo llama Predicción para la compra neta.', sql: ['SELECT nombre, stock_actual'] },
  { svc: 'inventario', m: 'POST', ruta: '/internal/descontar', acceso: 'interno', desc: 'Descuenta la venta de un pedido entregado; si el stock no alcanza, registra un ajuste por faltante. Lo llama Pedidos.',
    sql: ['SELECT … FOR UPDATE', "INSERT movimiento 'ajuste por faltante' (si falta)", 'UPDATE stock', "INSERT movimiento 'venta'"] },

  // Predicción (a través del Gateway: /api/prediccion/x → /x)
  { svc: 'prediccion', m: 'GET', ruta: '/api/prediccion/predecir?fecha=', acceso: ['admin'], desc: 'Platos esperados por proteína para la fecha: promedio ponderado (< 30 días) o Random Forest (≥ 30 días).',
    llama: [['prediccion>pedidos', 'GET /internal/turnos · histórico completo'], ['pedidos>db-pedidos', 'SELECT turnos']],
    proceso: ['Agrupa por día en hora de Bogotá y excluye platos anulados', 'Entrena solo con días anteriores a la fecha'] },
  { svc: 'prediccion', m: 'GET', ruta: '/api/prediccion/comparacion?fecha=', acceso: ['admin'], desc: 'Lo que se predijo frente a lo que se vendió ese día.',
    llama: [['prediccion>pedidos', 'GET /internal/turnos · histórico'], ['prediccion>pedidos', 'GET /internal/turnos?fecha= · lo vendido']] },
  { svc: 'prediccion', m: 'GET', ruta: '/api/prediccion/recomendacion-neta?fecha=', acceso: ['admin'], desc: 'Lista de compra: kilos predichos menos el stock actual, por proteína.',
    llama: [['prediccion>pedidos', 'GET /internal/turnos · histórico'], ['prediccion>inventario', 'GET /internal/stock'], ['inventario>db-inventario', 'SELECT stock_actual']],
    sql: ['INSERT recomendaciones_historial (fecha, modelo, recomendación)'] },
];

// Pasos que recorre una petición a un endpoint: [enlace, texto].
const SVC_DB = { pedidos: 'db-pedidos', inventario: 'db-inventario', admin: 'db-admin', prediccion: 'db-prediccion' };
export function pasosDe(ep) {
  const p = [];
  if (ep.acceso === 'interno') {
    const origen = ENLACES.find((l) => l.tipo === 'interno' && l.a === ep.svc);
    p.push([origen ? origen.id : `${ep.svc}>${SVC_DB[ep.svc]}`, `${ep.m} ${ep.ruta} · cabecera x-internal-key`]);
    p.push([`${ep.svc}>${SVC_DB[ep.svc]}`, (ep.sql || ['consulta su esquema']).join(' · ')]);
    return p;
  }
  if (ep.m === 'WS') {
    p.push(['cocina>railway', 'GET /ws/cocina · Upgrade: websocket']);
    p.push(['railway>gateway', 'TLS terminado en Railway']);
    p.push(['gateway>pedidos', 'server.on("upgrade") reenvía la conexión']);
    p.push(['cocina>railway', '101 Switching Protocols · conexión abierta']);
    return p;
  }
  p.push(['navegador>railway', `${ep.m} ${ep.ruta}${ep.acceso === 'publica' ? '' : ' · Authorization: Bearer <JWT>'}`]);
  p.push(['railway>gateway', 'TLS terminado en Railway · llega al Gateway']);
  if (ep.svc === 'gateway') { (ep.llama || []).forEach((x) => p.push(x)); p.push(['navegador>railway', ep.resp]); return p; }
  const g = `gateway>${ep.svc}`;
  if (ep.svc === 'prediccion') p.push([g, 'soloAdmin: verifica el JWT y el rol admin · reescribe la ruta']);
  else p.push([g, `proxy → ${SERVICIOS[ep.svc]}`]);
  if (ep.acceso === 'sesion') p.push([g, 'middleware auth: jwt.verify(token, JWT_SECRET)']);
  else if (Array.isArray(ep.acceso) && ep.svc !== 'prediccion') p.push([g, `auth + rol(${ep.acceso.join(', ')})`]);
  (ep.proceso || []).forEach((t) => p.push([g, t]));
  const db = SVC_DB[ep.svc];
  if (ep.sqlDespues) {
    ep.sql.forEach((t) => p.push([`${ep.svc}>${db}`, t]));
    ep.llama.forEach((x) => p.push(x));
    ep.sqlDespues.forEach((t) => p.push([`${ep.svc}>${db}`, t]));
  } else {
    (ep.llama || []).forEach((x) => p.push(x));
    (ep.sql || []).forEach((t) => p.push([`${ep.svc}>${db}`, t]));
  }
  if (ep.ws) p.push(['cocina>railway', `WebSocket → cocina: { tipo: "${ep.ws}" }`]);
  p.push(['navegador>railway', ep.resp || `200 OK${ep.errores ? ` · posibles: ${ep.errores.join(', ')}` : ''}`]);
  return p;
}

// Recorridos completos de la operación, paso a paso.
export const FLUJOS = {
  sesion: {
    nombre: 'Inicio de sesión',
    pasos: [
      ['navegador>railway', 'POST /api/auth/login { usuario, password }'],
      ['railway>gateway', 'HTTPS terminado · llega al Gateway'],
      ['gateway>admin', 'proxy /api/auth → admin-service:4003'],
      ['admin>db-admin', 'SELECT usuarios WHERE usuario = $1 AND activo = true'],
      ['admin>db-admin', 'bcrypt.compare(password, password_hash)'],
      ['gateway>admin', 'jwt.sign({ id, rol, nombre }, JWT_SECRET, 12 h)'],
      ['navegador>railway', '200 { token, rol } · abre la pantalla del rol'],
    ],
  },
  pedido: {
    nombre: 'Mesero toma un pedido',
    pasos: [
      ['navegador>railway', 'POST /api/pedidos { mesa_id: 25, items } · Bearer JWT'],
      ['railway>gateway', 'llega al Gateway'],
      ['gateway>pedidos', 'proxy /api/pedidos → pedidos-service · auth: JWT válido'],
      ['pedidos>admin', 'GET /api/menu/internal/vigente · x-internal-key'],
      ['admin>db-admin', 'SELECT menu · precios y disponibilidad'],
      ['pedidos>db-pedidos', 'BEGIN · INSERT pedidos (total calculado en el servidor)'],
      ['pedidos>db-pedidos', "UPDATE mesas SET estado = 'ocupada' · COMMIT"],
      ['cocina>railway', 'WebSocket → { tipo: "pedido_nuevo" } · aparece en "Nuevos"'],
      ['navegador>railway', 'pedido creado · la mesa 25 queda ocupada en el mapa'],
    ],
  },
  cocina: {
    nombre: 'Cocina prepara',
    pasos: [
      ['navegador>railway', 'PATCH /api/pedidos/:id/estado { estado: "en_preparacion" }'],
      ['gateway>pedidos', 'proxy → pedidos-service · auth'],
      ['pedidos>db-pedidos', "UPDATE pedidos SET estado = 'en_preparacion'"],
      ['cocina>railway', 'WebSocket → pedido_actualizado · pasa a "Preparando"'],
      ['navegador>railway', 'PATCH …/estado { estado: "listo" }'],
      ['pedidos>db-pedidos', 'UPDATE pedidos SET estado = listo, listo_en = NOW()'],
      ['cocina>railway', 'WebSocket → pedido_actualizado · el mesero ve "listo"'],
    ],
  },
  entrega: {
    nombre: 'Entrega y descuento',
    pasos: [
      ['navegador>railway', 'PATCH /api/pedidos/:id/entregar'],
      ['gateway>pedidos', 'proxy → pedidos-service · auth'],
      ['pedidos>db-pedidos', "BEGIN · UPDATE pedidos SET estado = 'entregado' WHERE no entregado"],
      ['pedidos>inventario', 'POST /internal/descontar { Carne: 115 g } · x-internal-key'],
      ['inventario>db-inventario', 'SELECT stock FOR UPDATE · UPDATE stock − 115 g'],
      ['inventario>db-inventario', "INSERT movimientos_inventario 'venta'"],
      ['pedidos>db-pedidos', 'INSERT turnos (venta cerrada) · COMMIT'],
      ['cocina>railway', 'WebSocket → pedido_entregado'],
      ['navegador>railway', '200 · una segunda entrega respondería 409'],
    ],
  },
  cobro: {
    nombre: 'Caja cobra la mesa',
    pasos: [
      ['navegador>railway', 'PATCH /api/pedidos/:id/pagar · Bearer JWT (rol caja)'],
      ['gateway>pedidos', 'proxy → pedidos-service · auth'],
      ['gateway>pedidos', 'rol caja o admin ✓ (un mesero recibiría 403)'],
      ['pedidos>db-pedidos', "BEGIN · UPDATE pedidos SET estado = 'pagado'"],
      ['pedidos>db-pedidos', "sin otros pedidos abiertos → UPDATE mesas SET estado = 'libre' · COMMIT"],
      ['cocina>railway', 'WebSocket → mesa_pagada'],
      ['navegador>railway', '200 · "Mesa 25 cobrada"'],
    ],
  },
  resumen: {
    nombre: 'Resumen del día',
    pasos: [
      ['navegador>railway', 'GET /api/historico?fecha=2026-11-26 · Bearer JWT'],
      ['gateway>admin', 'proxy → admin-service · auth + rol(admin)'],
      ['admin>pedidos', 'GET /internal/turnos?fecha=2026-11-26 · x-internal-key'],
      ['pedidos>db-pedidos', 'SELECT turnos del día (hora de Bogotá)'],
      ['gateway>admin', 'agrega ventas, mesas, platos por hora, proteínas y meseros'],
      ['navegador>railway', '200 · $3.270.000 · 85 mesas'],
    ],
  },
  prediccion: {
    nombre: 'Lista de compra',
    pasos: [
      ['navegador>railway', 'GET /api/prediccion/recomendacion-neta?fecha=2026-11-27'],
      ['gateway>prediccion', 'soloAdmin: JWT válido y rol admin · /api/prediccion/x → /x'],
      ['prediccion>pedidos', 'GET /internal/turnos · histórico completo'],
      ['pedidos>db-pedidos', 'SELECT turnos cerrados'],
      ['prediccion>db-prediccion', 'días previos a la fecha · ≥ 30 días → Random Forest'],
      ['prediccion>inventario', 'GET /internal/stock'],
      ['inventario>db-inventario', 'SELECT stock_actual por proteína'],
      ['prediccion>db-prediccion', 'compra neta = kg predichos − stock · INSERT recomendaciones_historial'],
      ['navegador>railway', '200 · bandejas esperadas y kilos a comprar por proteína'],
    ],
  },
  despliegue: {
    nombre: 'Despliegue',
    pasos: [
      ['github>gateway', 'git push origin main'],
      ['github>gateway', 'GitHub Actions: build de cada servicio con su carpeta como contexto'],
      ['github>gateway', 'Railway: despliega gateway, pedidos, inventario, admin y predicción'],
      ['gateway>pedidos', 'cada servicio aplica su CREATE TABLE IF NOT EXISTS al arrancar'],
      ['navegador>railway', 'GET /health → gateway ok · 4 servicios ok'],
    ],
  },
};
