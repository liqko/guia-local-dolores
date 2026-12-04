import { readFileSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import { Script } from 'node:vm';

// Keep the existing Hosting workflow's pre-publication check executable.
const defaults=['plataforma/carcasa.html', 'plataforma/anunciantes.html', 'plataforma/administracion.html'];
const requested=process.argv.slice(2);
for (const file of requested.length?requested:defaults) {
  assert(/^plataforma\/[\w./-]+\.html$/.test(file)&&!file.includes('..'),'Página no autorizada en control');
  const html = readFileSync(file, 'utf8');
  const ids = [...html.matchAll(/\bid\s*=\s*"([^"]+)"/g)].map(m => m[1]);
  // Templates within scripts contain repeated dynamic IDs; inspect markup only.
  const markup = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  const markupIds = [...markup.matchAll(/\bid\s*=\s*"([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(markupIds).size, markupIds.length, `${file}: duplicate control IDs`);
  for (const [, attributes, js] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (!/\bsrc\s*=/.test(attributes) && !/type\s*=\s*["'](?:application\/ld\+json|module)/.test(attributes)) {
      new Script(js, { filename: file });
    }
  }
  if(file.endsWith('/administracion.html')){
    assert.match(html,/<link\b[^>]*rel=["'](?:shortcut )?icon["']/i,'Administración: favicon ausente');
    for(const tag of html.matchAll(/<(?:script|link)\b[^>]*>/gi)){
      const ref=tag[0].match(/(?:src|href)=["']([^"']+)["']/i)?.[1];if(!ref)continue;
      const url=new URL(ref,'https://fixture.local/'+file);if(url.origin!=='https://fixture.local')continue;
      assert(existsSync(decodeURIComponent(url.pathname.slice(1))),file+': referencia local inexistente '+ref);
    }
    for(const helper of ['farmacias-ciclo.js','gh-listados.js']){
      const links=[...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/gi)].map(m=>new URL(m[1],'https://fixture.local/'+file));
      assert(links.some(url=>url.origin==='https://fixture.local'&&(url.pathname.endsWith('/'+helper)||url.pathname.endsWith('-'+helper))),file+': helper requerido '+helper);
    }
  }
  const required = file.endsWith('/administracion.html') ? ['login','app','ghBirthdayContent','ghSesionConexionEstado'] : file.includes('carcasa')
    ? ['moduloGuia', 'modulosMenu', 'moduloCentralFrame', 'moduloEventos', 'moduloPromos', 'moduloActividades']
    : file.endsWith('/anunciantes.html')?['buscadorGlobal', 'selectClasificacion', 'accionesMulti', 'accionesResumen', 'accionesOpciones', 'contenedor', 'btnAnterior', 'btnSiguiente']:[];
  for (const id of required) assert(ids.includes(id), `${file}: missing ${id}`);
  console.log(`PASS ${file}: scripts and navigation controls`);
}
