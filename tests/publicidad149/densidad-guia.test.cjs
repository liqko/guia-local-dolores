const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');

const html = readFileSync(join(__dirname, '../../plataforma/anunciantes.html'), 'utf8');
const start = html.indexOf('function renderNormales(');
const end = html.indexOf('function renderDestacadas(', start);
assert(start >= 0 && end > start);

function fixture({ enabled = true, constrained = false, frequency = 2 } = {}) {
  const container = { innerHTML: '' };
  const requests = [];
  const context = { constrained };
  const render = Function('contenedor', 'publicidadDistribucion194', 'publicidadContexto', 'buildBannerSequence', `
    const banners=[],cercaCheck={checked:false};
    const initBannerObservers=()=>{}, attachCtaHandlers=()=>{}, attachReplayHandlers=()=>{};
    const renderCard=()=>'<ficha>', renderBanner=()=>'<anuncio>';
    const window={GLD_PUBLICIDAD:{exceptionalHtml:(_rows,_ordinary,context)=>context.constrained?'<secundario>':''}};
    ${html.slice(start,end)}
    return renderNormales;
  `)(container, { habilitado: enabled, cada_tarjetas: frequency }, context, slots => {
    requests.push(slots);
    return Array(slots).fill({});
  });
  return { requests, show(count, featured = 0) { render(Array(count).fill({}), featured); return container.innerHTML; } };
}

test('P4-0033: la última pareja cuenta y una ficha impar no crea un espacio', () => {
  const h = fixture();
  for (const count of [1, 2, 3, 9, 10]) {
    const html = h.show(count);
    assert.equal(h.requests.at(-1), Math.floor(count / 2));
    assert.equal((html.match(/<anuncio>/g) || []).length, Math.floor(count / 2));
    if (count % 2 === 0) assert(html.endsWith('<ficha><ficha><anuncio>'));
  }
});

test('P4-0033: se preservan la densidad configurada, el espacio secundario y el apagado', () => {
  const h = fixture({ frequency: 3, constrained: true });
  assert.equal(h.show(1), '<ficha><secundario>');
  assert.equal(h.show(3), '<ficha><ficha><ficha><anuncio><secundario>');
  assert.deepEqual(h.requests, [0, 1]);
  const closed = fixture({ enabled: false, constrained: true });
  assert.equal(closed.show(2), '<ficha><ficha>');
  assert.deepEqual(closed.requests, []);
});
