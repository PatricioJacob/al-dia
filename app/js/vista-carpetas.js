// =====================================================================
// Vista "Carpetas": temas para más tarde, con pendientes, ideas y textos
// =====================================================================

import { el, toast } from './ui.js';
import { almacen } from './datos.js';
import { carpetasActivas, contenidoDe, crearDesdeTexto, enPapelera } from './acciones.js';
import { filaTarea } from './vista-pendientes.js';
import { editarCarpeta, editarIdea, editarTexto, abrirPapelera } from './formularios.js';
import { fechaCorta } from './fechas.js';

const TIPOS = [
  { t: 'tarea', texto: 'Pendiente', pista: 'Ej: "averiguar precios el viernes"' },
  { t: 'idea', texto: 'Idea', pista: 'Lo que se te ocurra, sin fecha ni apuro' },
  { t: 'texto', texto: 'Texto', pista: 'Título del texto (después escribís el resto)' },
];

const estado = {
  abierta: (() => { try { return localStorage.getItem('aldia.carpeta') || null; } catch { return null; } })(),
  tipo: 'idea',
};

function abrir(id) {
  estado.abierta = id;
  try { if (id) localStorage.setItem('aldia.carpeta', id); else localStorage.removeItem('aldia.carpeta'); } catch { /* nada */ }
  almacen.emitir(); // repinta
  document.getElementById('contenido')?.scrollTo?.({ top: 0 });
}

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
// replaceChildren escribiría "false" en pantalla: salteamos lo que no va
const pintarEn = (cont, ...hijos) => cont.replaceChildren(...hijos.filter(Boolean));

export function renderCarpetas(cont) {
  const c = estado.abierta && almacen.obtener(estado.abierta);
  if (c && c.tipo === 'carpeta' && !c.borrada_en) renderCarpeta(cont, c);
  else { estado.abierta = null; renderListado(cont); }
}

// ---------------------------------------------------------------------
// Listado de carpetas
// ---------------------------------------------------------------------
function renderListado(cont) {
  const carpetas = carpetasActivas();
  const nueva = el('button.boton-primario.nueva-carpeta', { type: 'button', onclick: () => editarCarpeta(null, (c) => c && abrir(c.id)) }, '+ Nueva carpeta');

  const nPapelera = enPapelera().length;
  const papelera = nPapelera > 0 && el('button.enlace-papelera', { type: 'button', onclick: abrirPapelera }, `Completadas y borradas · ${nPapelera}`);

  if (!carpetas.length) {
    pintarEn(cont, el('div.vacio', {},
      el('div.vacio-icono.carpeta', { 'aria-hidden': 'true' }, '📁'),
      el('p.vacio-titulo', {}, 'Tus temas, ordenados'),
      el('p.vacio-texto', {}, 'Creá una carpeta por tema (Facultad, Viaje, Proyecto…) y anotá adentro pendientes, ideas y textos para retomar más tarde.'),
      nueva), papelera);
    return;
  }

  pintarEn(cont,
    el('div.carpetas-grilla', {}, carpetas.map((c) => {
      const { tareas, ideas, textos } = contenidoDe(c.id);
      const partes = [];
      if (tareas.length) partes.push(plural(tareas.length, 'pendiente', 'pendientes'));
      if (ideas.length) partes.push(plural(ideas.length, 'idea', 'ideas'));
      if (textos.length) partes.push(plural(textos.length, 'texto', 'textos'));
      return el('button.carpeta-tarjeta', { type: 'button', onclick: () => abrir(c.id) },
        el('span.carpeta-icono', { 'aria-hidden': 'true' }, '📁'),
        el('span.carpeta-nombre', {}, c.titulo),
        el('span.carpeta-resumen', {}, partes.length ? partes.join(' · ') : 'Vacía'));
    })),
    nueva,
    papelera,
  );
}

// ---------------------------------------------------------------------
// Adentro de una carpeta
// ---------------------------------------------------------------------
function renderCarpeta(cont, c) {
  const { tareas, ideas, textos } = contenidoDe(c.id);

  pintarEn(cont,
    el('div.carpeta-cabecera', {},
      el('button.boton-texto.volver', { type: 'button', onclick: () => abrir(null) }, '← Carpetas'),
      el('h2.carpeta-titulo', {}, `📁 ${c.titulo}`),
      el('button.boton-suave.chico', { type: 'button', onclick: () => editarCarpeta(c.id, (r) => { if (!r) abrir(null); }) }, 'Editar')),
    capturaCarpeta(c.id),
    tareas.length > 0 && el('section.seccion', {},
      el('header.seccion-cabecera', {}, el('h2', {}, 'Pendientes'), el('span.contador', {}, tareas.length)),
      el('ul.lista', {}, tareas.map((t) => filaTarea(t, new Date(), { mostrarCarpeta: false })))),
    ideas.length > 0 && el('section.seccion', {},
      el('header.seccion-cabecera', {}, el('h2', {}, 'Ideas'), el('span.contador', {}, ideas.length)),
      el('ul.lista', {}, ideas.map(filaIdea))),
    textos.length > 0 && el('section.seccion', {},
      el('header.seccion-cabecera', {}, el('h2', {}, 'Textos'), el('span.contador', {}, textos.length)),
      el('ul.lista', {}, textos.map(filaTexto))),
    !tareas.length && !ideas.length && !textos.length
      && el('p.texto-suave.carpeta-vacia', {}, 'Vacía por ahora. Elegí Pendiente, Idea o Texto y anotá lo primero.'),
  );
}

function capturaCarpeta(carpetaId) {
  const input = el('input.captura-input', {
    type: 'text', 'aria-label': 'Anotar en esta carpeta', autocomplete: 'off', enterkeyhint: 'done', maxlength: '300',
  });
  const seg = el('div.segmentado.chico', { role: 'tablist' });
  const pintarTipo = () => {
    seg.querySelectorAll('button').forEach((b) => b.classList.toggle('activo', b.dataset.t === estado.tipo));
    input.placeholder = TIPOS.find((x) => x.t === estado.tipo).pista;
  };
  for (const x of TIPOS) {
    seg.append(el('button', { type: 'button', dataset: { t: x.t }, onclick: () => { estado.tipo = x.t; pintarTipo(); input.focus(); } }, x.texto));
  }
  pintarTipo();

  const form = el('form.captura.en-carpeta', {
    onsubmit: async (e) => {
      e.preventDefault();
      const txt = input.value.trim();
      if (estado.tipo === 'texto') { input.value = ''; editarTexto(null, { carpetaId, tituloInicial: txt }); return; }
      if (!txt) { input.focus(); return; }
      const nuevo = await crearDesdeTexto(txt, estado.tipo, carpetaId);
      if (estado.tipo === 'tarea' && (nuevo.fecha || nuevo.aviso)) {
        toast(`Anotado · ${fechaCorta(nuevo.aviso ?? nuevo.fecha).toLowerCase()} · también en Pendientes`, { duracion: 3500 });
      }
      // El repintado reemplaza el formulario: devolvemos el foco al nuevo
      requestAnimationFrame(() => document.querySelector('.captura.en-carpeta .captura-input')?.focus());
    },
  },
  el('div.captura-fila', {}, el('span.captura-mas', { 'aria-hidden': 'true' }, '+'), input,
    el('button.boton-primario.captura-boton', { type: 'submit', 'aria-label': 'Guardar' }, '↵')),
  el('div.captura-extra', {}, seg));
  return form;
}

function filaIdea(it) {
  return el('li.nota-fila', {},
    el('button.nota-cuerpo', { type: 'button', onclick: () => editarIdea(it.id) },
      el('span.nota-icono', { 'aria-hidden': 'true' }, '💡'),
      el('span.nota-textos', {},
        el('span.nota-titulo', {}, it.titulo),
        it.nota && el('span.nota-extracto', {}, it.nota))));
}

function filaTexto(it) {
  return el('li.nota-fila', {},
    el('button.nota-cuerpo', { type: 'button', onclick: () => editarTexto(it.id) },
      el('span.nota-icono', { 'aria-hidden': 'true' }, '📝'),
      el('span.nota-textos', {},
        el('span.nota-titulo', {}, it.titulo),
        el('span.nota-extracto', {}, it.nota ? it.nota : 'Sin contenido todavía'),
        el('span.nota-fecha', {}, `Editado ${fechaCorta(it.actualizado_en ?? it.creado_en).toLowerCase()}`))));
}
