/* ==========================
   ⚡ LÓGICA DEL JUEGO (game.js)
   ==========================
   - Mantiene el "mundo" en 1200x700 
   - El canvas se escala con CSS para pantallas pequeñas/grandes
   - Los sprites se dibujan con tamaños fijos (70x70, 90x90, 70x120)
   - Soporta teclado y touch, además de pantalla completa
*/

/* =========================
   🧭 CONFIGURACIÓN DEL MUNDO
   ========================= */
const WORLD_W = 1200;
const WORLD_H = 700;

/* --- Elementos DOM --- */
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

/* --- Ajustar canvas "virtual" (se dibuja en coordenadas mundo) --- */
canvas.width = WORLD_W;
canvas.height = WORLD_H;

/* =========================
   🎮 ESTADO DEL JUEGO
   ========================= */
let puntuacion = 0;
let juegoTerminado = false;
let velocidadObstaculo = 8;
let lastTimestamp = 0;
let paused = false;

/* =========================
   📦 RECURSOS Y ASSETS
   ========================= */
const assets = {
  personaje: 'personaje.png',
  musica: 'musica.mp3',
  cielo: 'cielo.png',
  paisaje: 'paisaje.png',
  suelo: 'suelo.png',
  obst1: 'obstaculo1.png',
  obst2: 'obstaculo2.png',
};

/* --- Sprites cargados --- */
const images = {};

/* --- Audio --- */
const audio = new Audio();
audio.loop = true;
audio.src = assets.musica; // si no existe, el browser notificará por consola

/* =========================
   👤 CONFIGURACIÓN DEL JUGADOR
   ========================= */
/* Tamaños fijos para reproducir el comportamiento del .py */
const PLAYER_W = 70;
const PLAYER_H = 70;

const jugador = {
  img: null,
  w: PLAYER_W,
  h: PLAYER_H,
  x: 150,
  y: 0,
  ySuelo: 0,
  velY: 0,
  fuerzaSalto: -22,
  gravedad: 1.0,
  grounded() { return Math.abs(this.y - this.ySuelo) < 1e-6; }
};

/* =========================
   🟫 SUELO & FONDO (parallax)
   ========================= */
const suelo = {
  img: null,
  h: 120 // fallback si no hay imagen
};

let cieloX = 0, paisajeX = 0, sueloX = 0;

/* =========================
   🚧 OBSTÁCULOS (tipos y tamaño)
   ========================= */
/* Definimos obstáculos con los tamaños como en tu .py */
const OBST_TYPES = [
  { key: 'obst1', w: 90, h: 90 },
  { key: 'obst2', w: 70, h: 120 }
];

let obstaculoActual = null;

function crearNuevoObstaculo() {
  const tipo = OBST_TYPES[Math.floor(Math.random()*OBST_TYPES.length)];
  const img = images[tipo.key];
  const w = tipo.w;
  const h = tipo.h;
  const x = WORLD_W + 20;
  const y = WORLD_H - (suelo.img ? suelo.img.height : suelo.h) - h;
  obstaculoActual = { img, w, h, x, y };
}

/* =========================
   📝 MENSAJE FINAL
   ========================= */
const lineasMensaje = [
  "Feliz cumpleaños, mi princesa hermosa", "",
  "Hoy nació la persona más hermosa, increíble y especial:",
  "tú. Gracias por llenarme de amor, risas y momentos",
  "que guardo en mi corazón. Que este nuevo año de vida",
  "esté lleno de sueños cumplidos, abrazos sinceros,",
  "felicidad inmensa y todo lo bonito que mereces.", "",
  "Te amo más de lo que las palabras pueden decir.",
  "Siempre voy a estar para verte sonreír a tu lado."
];

/* =========================
   🎛 CONTROLES UI
   ========================= */
document.getElementById('playMusicBtn').addEventListener('click', () => {
  audio.play().catch(()=> console.warn('Reproducción bloqueada por el navegador'));
});
document.getElementById('muteBtn').addEventListener('click', (e) => {
  audio.muted = !audio.muted;
  e.target.textContent = audio.muted ? 'Sonido' : 'Silenciar';
});
document.getElementById('fsBtn').addEventListener('click', async () => {
  if (!document.fullscreenElement) {
    await document.documentElement.requestFullscreen().catch(()=>{});
  } else {
    await document.exitFullscreen().catch(()=>{});
  }
});

/* =========================
   🔁 CARGA DE IMÁGENES (promesas)
   ========================= */
function loadImage(name, src){
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = ()=> resolve({name, img});
    img.onerror = ()=> {
      console.warn('Advertencia: no se encontró', src);
      // placeholder canvas
      const placeholder = document.createElement('canvas');
      placeholder.width = 50; placeholder.height = 50;
      const pctx = placeholder.getContext('2d');
      pctx.fillStyle = 'magenta'; pctx.fillRect(0,0,50,50);
      pctx.fillStyle = '#fff'; pctx.fillText('?', 18,30);
      resolve({name, img: placeholder});
    };
    img.src = src;
  });
}

async function cargarAssets(){
  const todo = [
    loadImage('personaje', assets.personaje),
    loadImage('cielo', assets.cielo),
    loadImage('paisaje', assets.paisaje),
    loadImage('suelo', assets.suelo),
    loadImage('obst1', assets.obst1),
    loadImage('obst2', assets.obst2)
  ];
  const resultados = await Promise.all(todo);
  resultados.forEach(r => images[r.name] = r.img);

  jugador.img = images.personaje;
  suelo.img = images.suelo || null;
  // ajustar suelo fallback si existe imagen
  if (suelo.img && suelo.img.height) suelo.h = suelo.img.height;

  jugador.ySuelo = WORLD_H - suelo.h - jugador.h;
  jugador.y = jugador.ySuelo;

  crearNuevoObstaculo();
}

/* =========================
   🧭 CONTROLES (teclado & touch)
   ========================= */
window.addEventListener('keydown', (e)=>{
  if (e.code === 'Space'){
    e.preventDefault();
    if (!juegoTerminado){
      if (jugador.grounded()) jugador.velY = jugador.fuerzaSalto;
    } else {
      reiniciarJuego();
    }
  }
});

canvas.addEventListener('pointerdown', (e)=>{
  // salto con touch/click
  e.preventDefault();
  if (!juegoTerminado){
    if (jugador.grounded()) jugador.velY = jugador.fuerzaSalto;
  } else {
    reiniciarJuego();
  }
});

/* =========================
   🔄 REINICIAR
   ========================= */
function reiniciarJuego(){
  puntuacion = 0;
  juegoTerminado = false;
  velocidadObstaculo = 8;
  jugador.y = jugador.ySuelo;
  jugador.velY = 0;
  cieloX = paisajeX = sueloX = 0;
  crearNuevoObstaculo();
}

/* =========================
   📐 COLISIONES (AABB)
   ========================= */
function rectsIntersect(ax,ay,aw,ah, bx,by,bw,bh){
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

/* =========================
   ✏️ DIBUJAR TEXTO CON BORDE
   ========================= */
function drawTextWithStroke(text, sizePx, x, y, align='left', fill='#fff', stroke='#000'){
  ctx.font = `${sizePx}px "Segoe UI", Roboto, sans-serif`;
  ctx.textAlign = align;
  ctx.lineWidth = Math.max(2, Math.floor(sizePx/18));
  ctx.strokeStyle = stroke;
  ctx.fillStyle = fill;
  ctx.strokeText(text, x, y);
  ctx.fillText(text, x, y);
}

/* =========================
   🔄 UPDATE (física del juego)
   ========================= */
function update(dt){
  if (juegoTerminado) return;

  // Física jugador
  jugador.velY += jugador.gravedad;
  jugador.y += jugador.velY;
  if (jugador.y > jugador.ySuelo){
    jugador.y = jugador.ySuelo;
    jugador.velY = 0;
  }

  // Mover obstáculos y parallax
  obstaculoActual.x -= velocidadObstaculo;
  sueloX -= velocidadObstaculo;
  paisajeX -= Math.floor(velocidadObstaculo / 2);
  cieloX -= Math.floor(velocidadObstaculo / 4);

  // Loop fondos
  if (sueloX <= -WORLD_W) sueloX = 0;
  if (paisajeX <= -WORLD_W) paisajeX = 0;
  if (cieloX <= -WORLD_W) cieloX = 0;

  // Si obstáculo sale -> nuevo obstáculo
  if (obstaculoActual.x < -obstaculoActual.w){
    puntuacion += 1;
    velocidadObstaculo = Math.min(25, velocidadObstaculo + 0.2); // tope razonable
    crearNuevoObstaculo();
  }

  // Colisión (con padding ligero para que no sea tan cruel)
  const pad = 6; // hace la colisión un poco más justa
  if (rectsIntersect(
    jugador.x + pad, jugador.y + pad, jugador.w - pad*2, jugador.h - pad*2,
    obstaculoActual.x + pad, obstaculoActual.y + pad, obstaculoActual.w - pad*2, obstaculoActual.h - pad*2
  )){
    juegoTerminado = true;
  }
}

/* =========================
   🎨 DIBUJADO (render)
   ========================= */
function draw(){
  // Limpiar
  ctx.clearRect(0,0, WORLD_W, WORLD_H);

  // Fondo: cielo (loop)
  if (images.cielo){
    ctx.drawImage(images.cielo, cieloX, 0, WORLD_W, WORLD_H);
    ctx.drawImage(images.cielo, cieloX + WORLD_W, 0, WORLD_W, WORLD_H);
  } else {
    ctx.fillStyle = '#87ceeb';
    ctx.fillRect(0,0,WORLD_W,WORLD_H);
  }

  // Paisaje (medio)
  if (images.paisaje){
    ctx.drawImage(images.paisaje, paisajeX, 0, WORLD_W, WORLD_H);
    ctx.drawImage(images.paisaje, paisajeX + WORLD_W, 0, WORLD_W, WORLD_H);
  }

  // Suelo (foreground)
  if (suelo.img){
    const h = suelo.h;
    ctx.drawImage(suelo.img, sueloX, WORLD_H - h, WORLD_W, h);
    ctx.drawImage(suelo.img, sueloX + WORLD_W, WORLD_H - h, WORLD_W, h);
  } else {
    ctx.fillStyle = '#6b3';
    ctx.fillRect(0, WORLD_H - suelo.h, WORLD_W, suelo.h);
  }

  // Dibujar jugador (con tamaño forzado PLAYER_W x PLAYER_H)
  if (jugador.img){
    ctx.drawImage(jugador.img, jugador.x, jugador.y, jugador.w, jugador.h);
  } else {
    ctx.fillStyle = '#fff';
    ctx.fillRect(jugador.x, jugador.y, jugador.w, jugador.h);
  }

  // Dibujar obstáculo actual (tamaño forzado)
  if (obstaculoActual && obstaculoActual.img){
    ctx.drawImage(obstaculoActual.img, obstaculoActual.x, obstaculoActual.y, obstaculoActual.w, obstaculoActual.h);
  } else if (obstaculoActual){
    ctx.fillStyle = '#a00';
    ctx.fillRect(obstaculoActual.x, obstaculoActual.y, obstaculoActual.w, obstaculoActual.h);
  }

  // Puntuación (escalada tamaño)
  drawTextWithStroke(`Puntuación: ${puntuacion}`, 48, 22, 52, 'left', '#ffffff', '#000000');

  // Mensaje de fin
  if (juegoTerminado){
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0,0,WORLD_W,WORLD_H);

    // Calcular vertical centering
    const lineHeight = 44;
    const totalH = lineasMensaje.length * 45;
    const startY = (WORLD_H - totalH) / 2 + 24;
    for (let i=0;i<lineasMensaje.length;i++){
      drawTextWithStroke(lineasMensaje[i], 32, WORLD_W/2, startY + i*45, 'center', '#ffffff', '#000000');
    }
    drawTextWithStroke('Presiona ESPACIO para jugar de nuevo', 28, WORLD_W/2, startY + lineasMensaje.length*45 + 24, 'center', '#ffd1dc', '#000');
  }
}

/* =========================
   🚀 BUCLE PRINCIPAL (requestAnimationFrame)
   ========================= */
function loop(ts){
  if (!lastTimestamp) lastTimestamp = ts;
  const dt = (ts - lastTimestamp) / 1000;
  lastTimestamp = ts;
  if (!paused) update(dt);
  draw();
  requestAnimationFrame(loop);
}

/* =========================
   🔧 RESPONSIVE: ajustar escala visual (CSS) si la ventana cambia
   =========================
   Aquí dejamos el canvas con tamaño físico WORLD_WxWORLD_H y
   permitimos que CSS lo escale (en style.css está width:100%).
   Esto hace que el juego se vea igual en grande y pequeño.
*/
function handleResize(){

}
window.addEventListener('resize', handleResize);

/* =========================
   ▶️ INICIALIZAR TODO
   ========================= */
(async function init(){
  await cargarAssets();
  // Empezar loop
  requestAnimationFrame(loop);
})();
