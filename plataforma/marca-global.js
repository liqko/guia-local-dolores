/* Identidad compartida de la plataforma, sin dependencia de contenedores Jimdo. */
(function(){
  'use strict';
  const resources=document.currentScript?.dataset||{};
  const LOGO='/plataforma/assets/marca/logo-nuevo-ar.webp';
  const FONDO='/plataforma/assets/marca/fondo-ciudad.webp';
  const CSS_GENERAL="#gldMarcaGlobal{box-sizing:border-box;position:relative;width:100%;min-height:220px;display:flex;align-items:center;justify-content:center;overflow:hidden;background:#243c46 var(--gld-fondo-institucional) center 52%/cover no-repeat;color:#fff;}\n#gldMarcaGlobal::before{content:\"\";position:absolute;inset:0;background:rgba(10,26,35,.60);pointer-events:none}\n#gldMarcaGlobal .gld-brand-inner{position:relative;z-index:1;display:flex;flex-direction:column;align-items:center;text-align:center;gap:6px;width:min(100%,1100px);padding:21px 20px}\n#gldMarcaGlobal .gld-brand-logo{display:block;max-width:min(320px,75vw);max-height:144px;width:auto;height:auto;object-fit:contain}\n#gldMarcaGlobal .gld-brand-slogan{font-family:\"Courgette\",\"Brush Script MT\",cursive;font-style:italic;font-weight:700;font-size:clamp(1.15rem,2.7vw,2.15rem);line-height:1.3;color:#ff9b2d;text-shadow:0 2px 5px #18222b;margin:0}\n#gldPieGlobal{box-sizing:border-box;width:100%;max-width:100%;margin-top:24px;background:#f8fbfc;border:0;display:block;min-height:260px;padding:8px}\nbody.gld-identidad-directa{background-color:#f8fbfc}\n#gldNavegacionGlobal{width:100%;box-sizing:border-box;background:#fff;border-bottom:1px solid #d9e5e9;box-shadow:0 2px 8px #00344b13;position:sticky;top:0;z-index:2147482000}\n#gldNavegacionGlobal .gld-nav-links{max-width:1260px;margin:0 auto;display:flex;justify-content:center;gap:3px;flex-wrap:wrap;padding:6px 12px}\n#gldNavegacionGlobal a{display:inline-flex;align-items:center;text-decoration:none;padding:10px 13px;border-radius:8px;font:600 14px/1.3 'Segoe UI',Arial,sans-serif;color:#245a71}\n#gldNavegacionGlobal a:hover,#gldNavegacionGlobal a:focus-visible,#gldNavegacionGlobal a.active{background:#e9f5fa;color:#005e84}\n#gldNavegacionGlobal .gld-volver-guia{position:static;display:flex;width:max-content;max-width:calc(100% - 24px);box-sizing:border-box;justify-content:center;margin:4px auto 8px;transform:none;background:#006699;color:#fff!important;border-radius:8px;padding:8px 12px;text-align:center}\n#gldNavegacionGlobal .gld-volver-guia:hover{background:#004d73!important;color:#fff!important}\n@media(max-width:760px){#gldNavegacionGlobal .gld-volver-guia{font-size:12px;padding:8px 12px;margin:4px auto 8px}#gldNavegacionGlobal summary{max-width:100%}}\n\n#gldNavegacionGlobal summary{display:none;cursor:pointer;padding:13px 16px;font:700 15px/1.4 'Segoe UI',Arial,sans-serif;color:#005e84}\n@media(max-width:760px){#gldNavegacionGlobal summary{display:list-item;list-style:inside}#gldNavegacionGlobal .gld-nav-links{display:none;flex-direction:column;align-items:stretch;max-height:65vh;overflow:auto}#gldNavegacionGlobal details[open] .gld-nav-links{display:flex}#gldNavegacionGlobal a{min-height:40px}}\n\n@media(max-width:620px){\n  #gldMarcaGlobal{min-height:155px}\n  #gldMarcaGlobal .gld-brand-inner{padding:15px 10px}\n  #gldMarcaGlobal .gld-brand-logo{max-width:min(220px,75vw);max-height:95px}\n  #gldMarcaGlobal .gld-brand-slogan{font-size:clamp(.98rem,4.1vw,1.4rem)}\n}\n";
  const CSS_PIE=".gld-footer{\n  --gld-azul:#006699;\n  --gld-azul-osc:#004d73;\n  --gld-turquesa:#27a7a1;\n  --gld-arena:#f5e1d4;\n  --gld-arena-suave:#fff8f3;\n  --gld-gris:#52636b;\n  --gld-borde:#dce7eb;\n  --gld-blanco:#fff;\n  width:100%;\n  box-sizing:border-box;\n  padding:16px 10px 22px;\n  font-family:'Segoe UI','Roboto',Arial,sans-serif;\n  font-style:normal;\n  color:#263238;\n  background:transparent;\n}\n\n.gld-footer *{box-sizing:border-box}\n\n.gld-footer-inner{\n  width:min(100%,980px);\n  margin:0 auto;\n  display:flex;\n  flex-direction:column;\n  gap:12px;\n}\n\n.gld-footer-actions{\n  display:grid;\n  grid-template-columns:1fr;\n  gap:10px;\n}\n\n.gld-footer-action{\n  display:grid;\n  grid-template-columns:52px minmax(0,1fr) auto;\n  align-items:center;\n  gap:12px;\n  min-height:72px;\n  padding:10px 12px;\n  border-radius:14px;\n  text-decoration:none;\n  border:1px solid var(--gld-borde);\n  box-shadow:0 4px 14px rgba(0,0,0,.06);\n  transition:transform .15s ease,box-shadow .15s ease;\n}\n\n.gld-footer-action:hover{\n  transform:translateY(-1px);\n  box-shadow:0 7px 18px rgba(0,0,0,.09);\n}\n\n.gld-footer-action img{\n  width:48px;\n  height:48px;\n  object-fit:contain;\n  border-radius:11px;\n  background:#fff;\n  padding:5px;\n  border:1px solid rgba(0,102,153,.12);\n}\n\n.gld-footer-action strong{\n  display:block;\n  margin-bottom:2px;\n  font-size:16px;\n  line-height:1.2;\n}\n\n.gld-footer-action span{\n  display:block;\n  font-size:13.76px;\n  line-height:1.35;\n  color:#48606b;\n}\n\n.gld-footer-action b{\n  font-size:20px;\n  line-height:1;\n  color:inherit;\n}\n\n.gld-footer-event{\n  background:linear-gradient(135deg,#fff6ec 0%,#ffe5d4 100%);\n  color:#b84b00;\n  border-color:#ffc89f;\n}\n\n.gld-footer-panel{\n  background:linear-gradient(135deg,#eef8fb 0%,#eaf7f6 100%);\n  color:var(--gld-azul);\n  border-color:#bfdde6;\n}\n\n.gld-footer-info{\n  background:var(--gld-blanco);\n  border:1px solid var(--gld-borde);\n  border-radius:14px;\n  padding:14px;\n  box-shadow:0 3px 12px rgba(0,0,0,.045);\n}\n\n.gld-footer-brand{\n  display:flex;\n  align-items:center;\n  gap:12px;\n  margin-bottom:10px;\n}\n\n.gld-footer-brand img{\n  width:auto;\n  max-width:92px;\n  height:42px;\n  object-fit:contain;\n  flex:0 0 auto;\n}\n\n.gld-footer-private{\n  margin:0;\n  color:#42565f;\n  font-size:14.4px;\n  line-height:1.5;\n  text-align:left;\n}\n\n.gld-footer-socials{\n  display:flex;\n  align-items:center;\n  justify-content:flex-start;\n  flex-wrap:wrap;\n  gap:8px;\n  margin-top:12px;\n}\n\n.gld-footer-socials a{\n  width:40px;\n  height:40px;\n  display:inline-flex;\n  align-items:center;\n  justify-content:center;\n  border-radius:50%;\n  background:#f6fafb;\n  border:1px solid var(--gld-borde);\n  transition:background .15s ease,transform .15s ease;\n}\n\n.gld-footer-socials a:hover{\n  background:#eaf4f7;\n  transform:translateY(-1px);\n}\n\n.gld-footer-socials img{\n  width:21px;\n  height:21px;\n  display:block;\n}\n\n.gld-footer-production{\n  display:grid;\n  grid-template-columns:1fr;\n  gap:9px;\n  align-items:center;\n  padding:12px 14px;\n  background:var(--gld-arena-suave);\n  border:1px solid #ead8cb;\n  border-radius:14px;\n}\n\n.gld-footer-production-label{\n  color:var(--gld-azul-osc);\n  font-size:13.76px;\n  font-weight:800;\n  letter-spacing:.01em;\n}\n\n.gld-footer-production a{\n  display:inline-flex;\n  align-items:center;\n  width:max-content;\n  max-width:100%;\n}\n\n.gld-footer-production img{\n  width:auto;\n  height:54px;\n  max-width:180px;\n  object-fit:contain;\n  display:block;\n}\n\n.gld-footer-meta{\n  display:flex;\n  flex-direction:column;\n  gap:4px;\n  color:#687980;\n  font-size:12.48px;\n  line-height:1.35;\n}\n\n.gld-footer-meta strong{\n  color:#4e626a;\n}\n\n@media(min-width:700px){\n  .gld-footer{padding:20px 16px 26px}\n  .gld-footer-actions{\n    grid-template-columns:1.35fr .85fr;\n  }\n  .gld-footer-action{\n    min-height:78px;\n    padding:12px 14px;\n  }\n  .gld-footer-info{\n    padding:16px 18px;\n  }\n  .gld-footer-brand{\n    align-items:flex-start;\n  }\n  .gld-footer-private{\n    font-size:15.04px;\n  }\n  .gld-footer-production{\n    grid-template-columns:minmax(0,1fr) minmax(0,1.65fr) minmax(0,1fr);\n    gap:24px;\n    min-height:116px;\n  }\n  .gld-footer-production img{\n    height:62px;\n    max-width:210px;\n  }\n  .gld-footer-meta{\n    text-align:left;\n    align-items:flex-start;\n  }\n}\n\n@media(max-width:420px){\n  .gld-footer{padding-left:8px;padding-right:8px}\n  .gld-footer-action{\n    grid-template-columns:46px minmax(0,1fr);\n  }\n  .gld-footer-action img{\n    width:44px;\n    height:44px;\n  }\n  .gld-footer-action b{\n    display:none;\n  }\n  .gld-footer-brand{\n    align-items:flex-start;\n  }\n  .gld-footer-brand img{\n    height:36px;\n    max-width:78px;\n  }\n  .gld-footer-private{\n    font-size:13.76px;\n  }\n  .gld-footer-production img{\n    height:48px;\n  }\n}\n\n.gld-footer-production-brand{display:flex;flex-direction:column;align-items:center;justify-content:center;justify-self:start;min-width:0;max-width:100%;gap:6px;text-align:center}\n.gld-footer-production-brand img{max-width:100%;height:auto;max-height:62px}\n.gld-footer-meta{text-align:left;align-items:flex-start;justify-self:center;min-width:0;max-width:100%;overflow-wrap:anywhere}\n.gld-footer-production .gld-fiscal{display:inline-flex;align-items:center;align-self:center;justify-self:end;margin:0;width:max-content}\n.gld-footer-production .gld-fiscal img{display:block;width:60px;height:82px;max-width:60px;object-fit:contain}\n@media(max-width:699px){\n  .gld-footer-production{grid-template-columns:minmax(0,1fr) auto;gap:10px 12px}\n  .gld-footer-production-brand{grid-column:1;grid-row:1;align-items:flex-start;text-align:left}\n  .gld-footer-production-brand img{max-height:48px}\n  .gld-footer-meta{grid-column:1;grid-row:2;justify-self:start}\n  .gld-footer-production .gld-fiscal{grid-column:2;grid-row:1 / span 2}\n}\n";
  const PIE="<footer class=\"gld-footer\">\n\n  <div class=\"gld-footer-inner\">\n\n    <section class=\"gld-footer-info\" aria-label=\"Información institucional de Guía Local\">\n      <div class=\"gld-footer-brand\">\n        <img src=\"/plataforma/assets/marca/logo-nuevo-ar.webp\" alt=\"Guía Local\" loading=\"lazy\" decoding=\"async\">\n        <p class=\"gld-footer-private\">\n          <strong>Guía Local</strong> es un emprendimiento privado e independiente.\n          No recibe aportes, pauta publicitaria, subsidios ni financiamiento de ningún Estado.\n        </p>\n      </div>\n\n      <div class=\"gld-footer-socials\" aria-label=\"Redes y contacto\">\n        <a href=\"https://wa.me/5491150972086\" target=\"_blank\" rel=\"noopener\" title=\"WhatsApp\" aria-label=\"WhatsApp\">\n          <img src=\"/plataforma/assets/marca/pie-whatsapp.svg\" alt=\"\" loading=\"lazy\" decoding=\"async\">\n        </a>\n        <a href=\"mailto:hola@guialocal.ar\" title=\"Email\" aria-label=\"Email\">\n          <img src=\"/plataforma/assets/marca/pie-maildotru.svg\" alt=\"\" loading=\"lazy\" decoding=\"async\">\n        </a>\n        <a href=\"https://www.facebook.com/guialocal.ar\" target=\"_blank\" rel=\"noopener\" title=\"Facebook\" aria-label=\"Facebook\">\n          <img src=\"/plataforma/assets/marca/pie-facebook.svg\" alt=\"\" loading=\"lazy\" decoding=\"async\">\n        </a>\n        <a href=\"https://www.instagram.com/guialocal.ar\" target=\"_blank\" rel=\"noopener\" title=\"Instagram\" aria-label=\"Instagram\">\n          <img src=\"/plataforma/assets/marca/pie-instagram.svg\" alt=\"\" loading=\"lazy\" decoding=\"async\">\n        </a>\n        <a href=\"https://t.me/guialocal.ar\" target=\"_blank\" rel=\"noopener\" title=\"Telegram\" aria-label=\"Telegram\">\n          <img src=\"/plataforma/assets/marca/pie-telegram.svg\" alt=\"\" loading=\"lazy\" decoding=\"async\">\n        </a>\n      </div>\n    </section>\n\n    <section class=\"gld-footer-production\" aria-label=\"Idea, diseño y producción\">\n      <div class=\"gld-footer-production-brand\">\n        <div class=\"gld-footer-production-label\">Idea, diseño y producción</div>\n        <a href=\"/\" target=\"_top\" rel=\"noopener\">\n          <img src=\"/plataforma/assets/marca/pie-acp-media.png\" alt=\"ACP Media\" loading=\"lazy\" decoding=\"async\">\n        </a>\n      </div>\n\n      <div class=\"gld-footer-meta\">\n        <strong>ACP Media</strong>\n        <span>#Comunicación · #Marketing · #Publicidad</span>\n        <span>© 2026 Guía Local. Todos los derechos reservados.</span>\n      </div>\n      <a class=\"gld-fiscal\" href=\"https://qr.afip.gob.ar/?qr=QTyAs8_WRdZQ-dCG6_xlQA\" target=\"_blank\" rel=\"noopener noreferrer\" aria-label=\"Consultar información fiscal oficial\"><img src=\"https://www.afip.gob.ar/images/f960/DATAWEB.jpg\" width=\"60\" height=\"82\" alt=\"Data Fiscal\" loading=\"lazy\" decoding=\"async\"></a>\n    </section>\n\n  </div>\n</footer>";
  function estilo(contenido){
    const style=document.createElement('style');
    style.textContent=contenido;
    return style;
  }
  function montarPie(){
    if(document.getElementById('gldPieGlobal'))return;
    const host=document.createElement('div');
    host.id='gldPieGlobal';
    const shadow=host.attachShadow({mode:'open'});
    const template=document.createElement('template');
    template.innerHTML=PIE;
    shadow.append(estilo(CSS_PIE),template.content.cloneNode(true));
    document.body.appendChild(host);
  }

  function montar(){
    if(resources.gldPieSolo==='1'){montarPie();return;}
    if(document.getElementById('gldMarcaGlobal')) return;
    document.head.appendChild(estilo(CSS_GENERAL));
    document.body.classList.add('gld-identidad-directa');

    const navigation=document.createElement('nav');
    navigation.id='gldNavegacionGlobal';
    navigation.setAttribute('aria-label','Navegación general de Guía Local');
    const routes=[
      ['Inicio','/'],
      ['Nuestro ecosistema','/ecosistema'],
      ['Planes y servicios','/plataforma/planes-servicios.html'],
      ['App','/app'],
      ['Políticas, fuentes y privacidad','/politicas-y-privacidad'],
      ['Suscriptores','/mi-guia'],
      ['Anunciantes','/anunciantes'],
      ['Panel administrador','/administracion']
    ];
    // Regresar a la Guía conserva la ciudad que la persona eligió para esta
    // navegación, incluso si su ciudad predeterminada de perfil es distinta.
    function urlGuiaActual(){
      let contexto=null;
      try{contexto=JSON.parse(localStorage.getItem('gld_ciudad_contexto')||'null')}catch(_){}
      const urlParams=new URLSearchParams(window.location.search);
      const cid=String(urlParams.get('ciudad_id')||contexto?.ciudad_id||'').trim();
      if(!cid)return '/elegi-tu-ciudad?cambiar_ciudad=1';
      if(urlParams.get('ciudad_id') && cid!==String(contexto?.ciudad_id||'').trim())contexto=null;
      const url=new URL('/descubrir',window.location.origin);
      url.searchParams.set('ciudad_id',cid);
      for(const k of ['pais_id','provincia_id','pais','provincia','ciudad']){
        const v=String(urlParams.get(k)||contexto?.[k]||'').trim();
        if(v)url.searchParams.set(k,v);
      }
      return url.pathname+url.search;
    }
    const list=document.createElement('div');list.className='gld-nav-links';
    for(const [title,href] of routes){
      const a=document.createElement('a');a.href=href==='/'?urlGuiaActual():href;a.textContent=title;
      const current=location.pathname;
      const active=href==='/'?(['/', '/descubrir', '/elegi-tu-ciudad', '/plataforma/inicio.html', '/plataforma/inicio','/plataforma/carcasa.html','/plataforma/carcasa'].includes(current)):(current===href);
      if(active){a.setAttribute('aria-current','page');a.classList.add('active')}
      list.appendChild(a);
    }
    const drawer=document.createElement('details');drawer.className='gld-nav-drawer';
    const summary=document.createElement('summary');summary.textContent='Menú';
    drawer.append(summary,list);
    // Un details cerrado oculta los enlaces: mantenerlo abierto en escritorio
    // y plegable en móviles, siempre accesible desde la barra fija.
    const sincronizarMenu=()=>{
      const escritorio=window.matchMedia('(min-width: 761px)').matches;
      if(escritorio)drawer.open=true;
      else if(!drawer.dataset.mobileInitialized){drawer.open=false;drawer.dataset.mobileInitialized='1'}
      if(escritorio)delete drawer.dataset.mobileInitialized;
    };
    sincronizarMenu();
    window.addEventListener('resize',sincronizarMenu,{passive:true});
    navigation.append(drawer);
    // La Carcasa aporta sus controles de cuenta existentes; no duplicar sesión ni acciones.
    const cuenta=document.getElementById('gldCuentaSuperior');
    if(cuenta){
      list.querySelector('a[href="/mi-guia"]')?.remove();
      navigation.appendChild(cuenta);
    }
    const regreso=document.createElement('a');
    regreso.className='gld-volver-guia';
    regreso.href=urlGuiaActual();
    const origenRegreso=new URLSearchParams(location.search).get('gld_regreso');
    const destinosRegreso={eventos:'Eventos',actividades:'Actividades',promos:'Promociones'};
    const destinoRegreso=Object.hasOwn(destinosRegreso,origenRegreso)?destinosRegreso[origenRegreso]:null;
    if(destinoRegreso){
      const u=new URL(regreso.href,location.origin);
      if(u.pathname==='/descubrir')u.searchParams.set('seo_destino',origenRegreso);
      regreso.href=u.href;
    }
    regreso.textContent=destinoRegreso?'← Volver a '+destinoRegreso:'← Volver a Guía';
    if(['/cargar-evento-free','/mi-guia','/anunciantes','/administracion','/plataforma/suscriptores','/plataforma/suscriptores.html','/plataforma/login','/plataforma/login.html','/plataforma/administracion','/plataforma/administracion.html'].includes(location.pathname)){
      navigation.appendChild(regreso);
    }

    const hero=document.createElement('section');
    hero.id='gldMarcaGlobal';
    hero.style.setProperty('--gld-fondo-institucional',`url("${FONDO}")`);
    hero.setAttribute('aria-label','Guía Local');
    const inner=document.createElement('div');
    inner.className='gld-brand-inner';
    const logo=document.createElement('img');
    logo.className='gld-brand-logo';logo.src=LOGO;logo.alt='Guía Local';logo.decoding='async';
    const slogan=document.createElement('p');
    slogan.className='gld-brand-slogan';
    slogan.textContent='Todo lo que ofrece la ciudad, en un solo lugar!';
    inner.append(logo,slogan);
    hero.append(inner);

    // La carcasa conserva su cabecera de ciudad por debajo de la marca.
    const anchor=document.querySelector('#titulo-principal')||document.querySelector('main')||document.body.firstElementChild;
    if(anchor&&anchor.parentElement===document.body)document.body.insertBefore(hero,anchor);
    else document.body.prepend(hero);
    hero.insertAdjacentElement('afterend',navigation);


    montarPie();
  }

  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',montar,{once:true});
  else montar();
})();
