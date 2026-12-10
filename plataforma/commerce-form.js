// Formulario de Información del anunciante. Los consumidores proveen su contexto.
(function(root){
const MEDIA_TYPES={fm:'Radio FM',am:'Radio AM',online:'Radio online',stream:'Canal de streaming',digital:'Medio digital',grafico:'Medio gráfico',tv:'Televisión'};
function mediaFields_(data,selected,escape){
 const v=data||{},type=String(v.tipo||'');
 return '<fieldset data-gld-media-fields style="grid-column:1/-1" '+(selected?'':'hidden disabled')+'><legend>Datos del medio de comunicación</legend><label>Tipo de medio<select name="medio_tipo"><option value="">Seleccioná un tipo</option>'+Object.entries(MEDIA_TYPES).map(([k,label])=>'<option value="'+k+'" '+(k===type?'selected':'')+'>'+escape(label)+'</option>').join('')+'</select></label><label data-gld-media-frequency '+(['fm','am'].includes(type)?'':'hidden')+'>Frecuencia <span data-gld-media-unit>'+(type==='am'?'kHz':'MHz')+'</span><input name="medio_frecuencia" type="text" inputmode="decimal" maxlength="10" value="'+escape(v.frecuencia||'')+'"></label><label data-gld-media-signal '+(['fm','am','online','stream','tv'].includes(type)?'':'hidden')+'>URL de transmisión en directo<input name="medio_url" type="url" maxlength="2048" placeholder="https://..." value="'+escape(v.url_transmision||'')+'"></label><small>La transmisión se guarda para configurar su publicación; todavía no habilita la reproducción pública.</small></fieldset>';
}
function mediaPayload_(form,categories){
 const fieldset=form?.querySelector('[data-gld-media-fields]');
 if(!fieldset)return undefined;
 const tipo=String(fieldset.querySelector('[name="medio_tipo"]')?.value||'');
 if(!categories.includes('CAT015')||!tipo)return null;
 const frecuencia=['fm','am'].includes(tipo)?String(fieldset.querySelector('[name="medio_frecuencia"]')?.value||'').trim():'';
 const url_transmision=['fm','am','online','stream','tv'].includes(tipo)?String(fieldset.querySelector('[name="medio_url"]')?.value||'').trim():'';
 return {tipo,frecuencia,url_transmision};
}
const COMMERCE_DATA_FIELDS = [
  "contenido_adulto","actividad","descripcion","tags","logo","link"
];

const COMMERCE_SEDE_FIELDS = [
  "instagram","facebook","youtube","tiktok","linkedin","x","web",
  "nombre_sede","contacto_publico_elegido","direccion","lat","lng","maps","horarios_atencion","servicios_iconos",
  "telefono","telefono2","telefono3","telefono4","telefono5",
  "whatsapp","whatsapp2","whatsapp3","whatsapp4","whatsapp5",
  "mail","mail2","mail3",
  "img1","img2","img3","img4","img5","img6","img7","img8","img9","img10"
];
const COMMERCE_IMAGE_FIELDS = new Set(COMMERCE_DATA_FIELDS.filter((fieldName)=> /^(logo|img\d+)$/.test(fieldName)));
const COMMERCE_IMAGE_UPLOAD_NOTE = `
  <b>Imágenes (URL)</b><br>
  Logo: formato 1:1.<br>
  Imágenes de ficha: formato 1:1 o 9:16.<br>
  Usá enlaces públicos.
`;

function mediaRuleMessage_(kind){
  const rules={
    logo:'1:1',
    ficha:'1:1 o 9:16',
    publicidad_imagen:'9:16',
    publicidad_video:'9:16'
  };
  return rules[kind]||'';
}

function mediaRuleMarkup_(kind,htmlEscape){
  const msg=mediaRuleMessage_(kind);
  return msg ? `<div class="media-rule-note"><strong>Formato:</strong> ${htmlEscape(msg)}</div>` : '';
}


function create(context){
 const {htmlEscape,gldEditEqual_,administrative=false}=context;
function commerceSharedNetworksMarkup_(datos,sedes,commerceSharedNetworksAvailable){
 const first=(sedes||[])[0]||{},common=datos.redes_web_comunes||{};
 const labels={instagram:'Instagram',facebook:'Facebook',youtube:'YouTube',tiktok:'TikTok',linkedin:'LinkedIn',x:'X',web:'Web'};
 return '<details class="commerce-common-networks" open><summary><b>Redes y web compartidas</b></summary><label><input type="checkbox" name="redes_comunes_habilitado" '+(common.habilitado===true?'checked':'')+' '+(commerceSharedNetworksAvailable?'':'disabled')+' style="width:auto"> Usar las mismas redes y web para todas las sedes</label><p class="small-muted">'+(commerceSharedNetworksAvailable?'':'Esta opción requiere actualizar el Worker. ')+'Se guardan una sola vez. Al desactivar esta opción, cada sede vuelve a usar sus datos independientes.</p><div class="common-network-fields" '+(common.habilitado===true?'':'hidden')+'>'+Object.keys(labels).map(k=>'<label>'+labels[k]+'<input name="red_comun_'+k+'" value="'+htmlEscape(common[k]??first[k]??(k==='web'?datos.link:'')??'')+'"></label>').join('')+'</div></details>';
}
function buildCommerceFieldsMarkup(datos, clasificacion={}, sedes=[],{commerceCatalogs,sesion,commerceSharedNetworksAvailable}){
  const values = (datos && typeof datos === 'object') ? datos : {};
  let html = '<div class="data-fields-grid">';

  const segmentos = Array.isArray(commerceCatalogs.segmentos) ? commerceCatalogs.segmentos : [];
  const categorias = Array.isArray(commerceCatalogs.categorias) ? commerceCatalogs.categorias : [];
  const ciudades = Array.isArray(commerceCatalogs.ciudades) ? commerceCatalogs.ciudades : [];

  const segmentoActual = String(values.segmento_id || clasificacion.segmento_id || '').trim();
  const categoriasActuales = new Set(
    String(values.categoria_ids || values.categoria_id || clasificacion.categoria_ids || clasificacion.categoria_id || '')
      .split(/[;,|\n]+/).map(v=>v.trim()).filter(Boolean)
  );

  html += `<div class="data-field-card">
    <label><strong>SEGMENTO</strong></label>
    <select name="segmento_id">
      <option value="">Seleccioná un segmento</option>
      ${segmentos.map(s=>{
        const id=String(s.segmento_id||'').trim();
        const nombre=String(s.nombre||'').trim();
        return `<option value="${htmlEscape(id)}"${id===segmentoActual?' selected':''}>${htmlEscape(nombre)}</option>`;
      }).join('')}
    </select>
  </div>`;

  html += `<div class="data-field-card" style="grid-column:1/-1">
    <label><strong>CATEGORÍAS · ${(()=>{const max=gldLimitesCargaNivel198_(commerceCatalogs).categorias;return max===-1?'SIN LÍMITE':max===0?'CARGA NO HABILITADA':'MÁXIMO '+max;})()}</strong></label>
    <details class="multi-select-dropdown">
      <summary>Seleccionar categorías</summary>
      <div style="padding:10px 4px 2px">
        ${categorias.map(c=>{
          const id=String(c.categoria_id||'').trim();
          const nombre=String(c.nombre||'').trim();
          return `<label style="display:flex;gap:8px;align-items:flex-start;margin:6px 0">
            <input type="checkbox" name="categoria_id_item" value="${htmlEscape(id)}"${categoriasActuales.has(id)?' checked':''} style="width:auto;margin:2px 0 0">
            <span>${htmlEscape(nombre)}</span>
          </label>`;
        }).join('')}
      </div>
    </details>
  </div>`;

  html += mediaFields_(values.medio_comunicacion,categoriasActuales.has('CAT015'),htmlEscape);
  let imageNoteRendered = false;

  const nivelActual=String((sesion&&sesion.administracion&&sesion.administracion.nivel)??'').trim();
  if(nivelActual)html+='<p><strong>Nivel vigente:</strong> '+htmlEscape(nivelActual)+'</p>';
  // Topes de carga generales; el nivel 1–6 sólo regula publicación.
  const carga=gldLimitesCargaNivel198_(commerceCatalogs);
  const limiteCampo=fieldName=>Object.hasOwn(carga,fieldName)?carga[fieldName]:null;

  COMMERCE_DATA_FIELDS.forEach((fieldName)=>{
    if(fieldName==='link')return;
    if(fieldName==='contenido_adulto'){html+='<label>Contenido para mayores de 18 años<select name="contenido_adulto" data-adult-selector '+(administrative?'':'disabled')+'><option value="false" '+(values.contenido_adulto===true?'':'selected')+'>No · Para todas las edades</option><option value="true" '+(values.contenido_adulto===true?'selected':'')+'>Sí · +18</option></select></label>';return;}
    const rawValue = values[fieldName];
    const fieldValue = rawValue === undefined || rawValue === null ? '' : String(rawValue);
    const upperName = fieldName.toUpperCase();

    if(COMMERCE_IMAGE_FIELDS.has(fieldName)){
      if(!imageNoteRendered){
        html += `<div class="data-image-note info-banner" style="grid-column:1 / -1">${COMMERCE_IMAGE_UPLOAD_NOTE}</div>`;
        imageNoteRendered = true;
      }
      const mediaKind = fieldName==='logo' ? 'logo' : 'ficha';
      html += `<div class="data-field-card image-field">
        <label><strong>${htmlEscape(upperName)}</strong></label>
        ${fieldValue ? `<img src="${GLD_MEDIA.imageAttr(fieldValue)}" alt="${htmlEscape(upperName)}" style="width:120px;height:80px;object-fit:contain;border-radius:8px;border:1px solid var(--gld-theme-border,#ddd);background:var(--gld-theme-surface,#fff);display:block;margin-bottom:6px">` : ''}
        ${mediaRuleMarkup_(mediaKind,htmlEscape)}
        <input type="text" name="${htmlEscape(fieldName)}" value="${htmlEscape(fieldValue)}" placeholder="https://..." />
      </div>`;
      return;
    }

    let maxLengthAttr = '';
    const maxLengthNum = limiteCampo(fieldName);
    if(maxLengthNum!==null && maxLengthNum>=0) maxLengthAttr = ' maxlength="'+maxLengthNum+'"';
    // Carga 0 = no se admiten datos nuevos; mostrar lo ya guardado para permitir corregirlo.
    const restrictionHtml = maxLengthNum===0 ? ' <span style="color:var(--gld-theme-warn,#a6570d);font-weight:700;font-size:.9em">(Carga no habilitada: 0 caracteres)</span>' : maxLengthNum===-1 ? ' <span class="small-muted">(Sin límite de caracteres)</span>' : maxLengthNum!==null && maxLengthNum>0 ? ` <span class="small-muted">(Máximo ${maxLengthNum} caracteres)</span>` : '';
    const labelHtml = `<strong>${htmlEscape(fieldName==='actividad'?'ACTIVIDAD / ACLARACIÓN DEL NOMBRE':upperName)}</strong>${restrictionHtml}`;

    if(['descripcion','adicionales','tags','actividad','nombre'].includes(fieldName)){
      html += `<div class="data-field-card" style="grid-column:1/-1">
        <label>${labelHtml}</label>
        ${fieldName==='actividad'?'<p class="small-muted">Usá este espacio cuando el nombre del comercio no indique claramente a qué se dedica. Por ejemplo: si se llama «La Bonita», podés aclarar «Carnicería». Si se llama «Carnicería La Bonita», no hace falta repetirlo.</p>':''}
        <textarea name="${htmlEscape(fieldName)}" rows="${fieldName==='actividad'?2:4}"${maxLengthAttr}${maxLengthNum!==null?' data-gld-char-max="'+maxLengthNum+'"':''}>${htmlEscape(fieldValue)}</textarea>
      </div>`;
    }else{
      html += `<div class="data-field-card">
        <label>${labelHtml}</label>
        <input type="text" name="${htmlEscape(fieldName)}" value="${htmlEscape(fieldValue)}"${maxLengthAttr}${maxLengthNum!==null?' data-gld-char-max="'+maxLengthNum+'"':''} />
      </div>`;
    }
  });

  html += '</div>';
  html += `<input type="hidden" name="__id" value="${htmlEscape((sesion && sesion.id) || '')}"/>`;

  html += '<input type="hidden" name="link" value="'+htmlEscape(values.link||'')+'">';
  html += commerceSharedNetworksMarkup_(values,sedes,commerceSharedNetworksAvailable);
  html += `<div class="commerce-sedes-wrap">
    <h3>Sedes</h3>`;
  const sedeList = Array.isArray(sedes) ? sedes : [];

  sedeList.forEach((sede, index)=>{
    const rel = sede.relaciones || {};
    const actSel = new Set((rel.actividades||(sede.actividad_ids||[]).map(actividad_id=>({actividad_id}))).map(x=>String(x.actividad_id||'').trim()));
    const accSel = new Set((rel.acciones||(sede.accion_ids||[]).map(accion_id=>({accion_id}))).map(x=>String(x.accion_id||'').trim()));
    const nodoSel = new Set((rel.nodos||(sede.nodo_ids||[]).map(nodo_id=>({nodo_id}))).map(x=>String(x.nodo_id||'').trim()));
    const ciudadActual = String(sede.ciudad_id||'').trim();

    html += `<details class="commerce-sede-card" data-sede-index="${index}" ${index===0 ? 'open' : ''}>
      <summary class="commerce-sede-summary">
        <span class="commerce-sede-title">${htmlEscape(sede.nombre_sede || `Sede ${index+1}`)}</span>
        <span class="small-muted">${htmlEscape(sede.direccion || '')}</span>
      </summary>
      <div class="commerce-sede-body">
        <div class="sede-actions">
          <button type="button" class="btn-duplicar-sede">Duplicar sede</button>
          <button type="button" class="btn-eliminar-sede">Borrar sede</button>
        </div>
        <input type="hidden" name="sede_id" value="${htmlEscape(sede.sede_id || '')}">
        <div class="commerce-sede-grid">

`;

    const ciudadMarkup=`      <div class="sede-section">
        <div class="sede-section-title">Ubicación</div>
      </div>
      <div class="data-field-card" style="grid-column:1/-1">
        <label><strong>CIUDAD</strong></label>
        <select name="ciudad_id" required>
          <option value="">Seleccioná una ciudad</option>
          ${ciudades.map(c=>{
            const id=String(c.ciudad_id||'').trim();
            const ciudad=String(c.ciudad_visible||c.ciudad||c.nombre||'').trim();
            const provincia=String(c.provincia_visible||c.provincia||'').trim();
            const pais=String(c.pais_visible||c.pais||'').trim();
            const label=root.GLD_CIUDAD_ETIQUETA.label(c);
            return `<option value="${htmlEscape(id)}"
              data-pais-id="${htmlEscape(String(c.pais_id||''))}"
              data-provincia-id="${htmlEscape(String(c.provincia_id||''))}"
              data-codigo-postal="${htmlEscape(String(c.codigo_postal||''))}"
              ${id===ciudadActual?'selected':''}>${htmlEscape(label)}</option>`;
          }).join('')}
        </select>
      </div>`;
    let previousGroup='';
    COMMERCE_SEDE_FIELDS.filter(fieldName=>!/^img\d+$/.test(fieldName)).forEach(fieldName=>{
      const value = sede[fieldName] === undefined || sede[fieldName] === null ? '' : String(sede[fieldName]);
      if(fieldName==='contacto_publico_elegido'){
        {
          html += '<div class="data-field-card" style="grid-column:1/-1"><label><strong>Contacto alternativo si no hay dirección</strong></label>'+
            '<select name="contacto_publico_elegido">'+
            [['','Elegir automáticamente'],['telefono','Teléfono'],['whatsapp','WhatsApp'],['instagram','Instagram'],['facebook','Facebook'],['youtube','YouTube'],['tiktok','TikTok'],['linkedin','LinkedIn'],['x','X']].map(([id,label])=>'<option value="'+id+'"'+(value===id?' selected':'')+'>'+label+'</option>').join('')+
            '</select><small>La elección no borra los demás contactos guardados.</small></div>';
        }
        return;
      }
      const isImage = /^img\d+$/.test(fieldName);
      const imageNumber = isImage ? Number(fieldName.replace('img','')) : 0;
      // Las imágenes que se pueden CARGAR son independientes de las que el nivel publica.
      const imagenesMax=carga.imagenes===-1?10:Math.max(0,Math.min(10,carga.imagenes));
      if(isImage && imageNumber>imagenesMax) return;
      const group=['instagram','facebook','youtube','tiktok','linkedin','x','web'].includes(fieldName)?'Redes y web':['nombre_sede','direccion','lat','lng','maps'].includes(fieldName)?'Ubicación':/^(telefono|whatsapp|mail)\d*$/.test(fieldName)?'Teléfonos y contacto':fieldName==='horarios_atencion'?'Horarios':fieldName==='servicios_iconos'?'Prestaciones y servicios':'Otros';
      if(group!==previousGroup){html+=group==='Ubicación'?ciudadMarkup:'<div class="sede-section"><div class="sede-section-title">'+group+'</div></div>';previousGroup=group;}
      if(fieldName==='servicios_iconos'){
        const chosen=String(sede.servicios_iconos||'').split(',').map(x=>x.trim()).filter(Boolean);
        const opts=(commerceCatalogs.prestaciones||[]).filter(x=>x.activo!==false).map(x=>[String(x.prestacion_id||x.id||''),String(x.nombre||'')]).filter(([id,nombre])=>id&&nombre);
        const cfg=commerceCatalogs.niveles_anunciante.find(x=>String(x.nivel_id||x.id||'')==='CONFIG_GENERAL_ANUNCIANTES')||{};
        const grupo='comercial'; // Máximo de carga del nivel 6 para todos.
        const visible=opts;
        html+='<div class="data-field-card" style="grid-column:1/-1"><label><strong>PRESTACIONES Y SERVICIOS DE ESTA SEDE</strong></label><p class="small-muted">Marcá las prestaciones que ofrece esta sede. Las características como accesibilidad se seleccionan en Acciones, aquí mismo.</p>'+visible.map(([id,label])=>'<label style="display:inline-flex;align-items:center;gap:6px;margin:6px 14px 6px 0"><input type="checkbox" name="servicios_iconos_opcion" value="'+id+'" '+(chosen.includes(id)?'checked':'')+'>'+htmlEscape(label)+'</label>').join('')+'<input type="hidden" name="servicios_iconos" value="'+htmlEscape(chosen.filter(id=>id!=="accesibilidad").join(','))+'"><details class="multi-select-dropdown" style="margin-top:12px"><summary>Acciones de esta sede</summary><div style="padding:10px 4px 2px">'+(commerceCatalogs.acciones||[]).map(accion=>{const id=String(accion.accion_id||accion.id||'').trim(),nombre=String(accion.nombre||'').trim(),descripcion=String(accion.descripcion||'').trim();return '<label style="display:flex;gap:8px;align-items:flex-start;margin:8px 0"><input type="checkbox" name="rel_accion" value="'+htmlEscape(id)+'" '+(accSel.has(id)?'checked':'')+' style="width:auto;margin:2px 0 0"><span><strong>'+htmlEscape(nombre)+'</strong>'+(descripcion?'<br><span class="small-muted">'+htmlEscape(descripcion)+'</span>':'')+'</span></label>';}).join('')+'</div></details></div>';
        return;
      }
      if(fieldName==='horarios_atencion'){
        html += `<div class="data-field-card" style="grid-column:1/-1">
          <label><strong>HORARIOS DE ATENCIÓN</strong></label>
          <p class="small-muted">Indicalos por sede. Ejemplo: Lunes a viernes de 9 a 13 y de 16 a 20; sábados de 9 a 13. Si no tenés horario fijo, podés aclararlo.</p>
          <textarea name="horarios_atencion" maxlength="350" rows="3" data-gld-char-max="350">${htmlEscape(value)}</textarea>
          <small class="small-muted">Máximo 350 caracteres.</small>
        </div>`;
        return;
      }
      html += `<div class="data-field-card${isImage ? ' image-field' : ''}">
        <label><strong>${htmlEscape(fieldName.toUpperCase())}</strong></label>
        ${isImage && value ? `<img src="${GLD_MEDIA.imageAttr(value)}" alt="${htmlEscape(fieldName.toUpperCase())}" style="width:120px;height:80px;object-fit:cover;border-radius:8px;border:1px solid var(--gld-theme-border,#ddd);background:var(--gld-theme-surface,#fff);display:block;margin-bottom:6px">` : ''}
        ${isImage ? mediaRuleMarkup_('ficha',htmlEscape) : ''}
        <input type="text" name="${htmlEscape(fieldName)}" ${fieldName==='direccion'&&!ciudades.some(c=>String(c.ciudad_id)===ciudadActual)?'disabled':''} value="${htmlEscape(value)}">
      </div>`;
    });

    const relationBox = (title, items, idField, inputName, selectedSet) => `
      <div class="data-field-card" style="grid-column:1/-1">
        <label><strong>${htmlEscape(title)}</strong></label>
        <details class="multi-select-dropdown">
          <summary>Seleccionar ${htmlEscape(title.toLowerCase())}</summary>
          <div style="padding:10px 4px 2px">
            ${(items||[]).map(item=>{
              const id=String(item[idField]||'').trim();
              const nombre=String(item.nombre||'').trim();
              const descripcion=String(item.descripcion||'').trim();
              return `<label style="display:flex;gap:8px;align-items:flex-start;margin:8px 0">
                <input type="checkbox" name="${inputName}" value="${htmlEscape(id)}"${selectedSet.has(id)?' checked':''} style="width:auto;margin:2px 0 0">
                <span><strong>${htmlEscape(nombre)}</strong>${descripcion ? `<br><span class="small-muted">${htmlEscape(descripcion)}</span>` : ''}</span>
              </label>`;
            }).join('')}
          </div>
        </details>
      </div>`;

    html += `<div class="info-banner" style="grid-column:1/-1">
      <strong>Seleccioná las actividades clave y los nodos que correspondan a esta sede. Las acciones están disponibles dentro de Prestaciones y servicios.</strong><br>
      Seleccioná solo lo que corresponda. La información podrá ser sometida a verificación por Guía Local.
    </div>`;

    html += relationBox('ACTIVIDADES CLAVE', commerceCatalogs.actividades_clave, 'actividad_id', 'rel_actividad', actSel);
    html += relationBox('NODOS', commerceCatalogs.nodos, 'nodo_id', 'rel_nodo', nodoSel);

    // Imágenes al final de los campos editables de la sede, después de las relaciones.
    html += '<div class="sede-section"><div class="sede-section-title">Imágenes</div></div>';
    const imagenesMaxSede=carga.imagenes===-1?10:Math.max(0,Math.min(10,carga.imagenes));
    COMMERCE_SEDE_FIELDS.filter(fieldName=>/^img\d+$/.test(fieldName)).forEach(fieldName=>{
      if(Number(fieldName.slice(3))>imagenesMaxSede)return;
      const value=String(sede[fieldName]??'');
      html += `<div class="data-field-card image-field">
        <label><strong>${htmlEscape(fieldName.toUpperCase())}</strong></label>
        ${value? `<img src="${GLD_MEDIA.imageAttr(value)}" alt="${htmlEscape(fieldName.toUpperCase())}" style="width:120px;height:80px;object-fit:cover;border-radius:8px;border:1px solid var(--gld-theme-border,#ddd);background:var(--gld-theme-surface,#fff);display:block;margin-bottom:6px">`:''}
        ${mediaRuleMarkup_('ficha',htmlEscape)}
        <input type="text" name="${htmlEscape(fieldName)}" value="${htmlEscape(value)}">
      </div>`;
    });
    const estadoOriginal=String(sede.estado??'').trim();
    const inactiva=sede.activo===false||/^(inactiv|pausad|suspendid|baja|false|0)/i.test(estadoOriginal);
    const estadoTexto=inactiva?'INACTIVA':'ACTIVA';
    const estadoColor=inactiva?'#b42318':'#087443';
    html += '<div class="data-field-card" style="grid-column:1/-1"><label><strong>ESTADO (solo lectura)</strong></label><div role="status" style="display:inline-block;font-weight:800;border-radius:8px;padding:7px 12px;color:#fff;background:'+estadoColor+'">'+estadoTexto+'</div></div>';

    html += '</div></div></details>';
  });

  if(!sedeList.length){
    html += '<div class="small-muted">Este anunciante todavía no tiene sedes cargadas.</div>';
  }

  html += '<button type="button" class="btn-agregar-sede">Agregar sede</button>';
  html += '</div>';
  return html;
}

function buildCommerceSavePayload(formOverride,{commerceCatalogs,sesion,commerceSharedNetworksAvailable,commerceEditBaseline}){
  const form = formOverride || document.getElementById('form-datos-comercio');
  const payload = { action:'set_datos' };
  const id = String(form?.querySelector('[name="__id"]')?.value || (sesion && sesion.id) || '').trim();
  if(id){
    payload.id = id;
    payload.__id = id;
    payload.comercio_id = id;
  }
  COMMERCE_DATA_FIELDS.forEach((fieldName)=>{
    if(fieldName==='contenido_adulto'){if(administrative||window.GLD_ADULT_SUPPORTED)payload[fieldName]=form?.querySelector('[name="contenido_adulto"]')?.value==='true';return;}
    const input=form?.querySelector(`[name="${fieldName}"]`);
    if(input)payload[fieldName] = String(input.value || '').trim();
  });
  if(commerceSharedNetworksAvailable)payload.redes_web_comunes={habilitado:!!form?.querySelector('[name="redes_comunes_habilitado"]')?.checked,...Object.fromEntries(['instagram','facebook','youtube','tiktok','linkedin','x','web'].map(k=>[k,String(form?.querySelector('[name="red_comun_'+k+'"]')?.value||'').trim()]))};
  payload.segmento_id = String(form?.querySelector('[name="segmento_id"]')?.value || '').trim();
  const catsElegidas=Array.from(form?.querySelectorAll('[name="categoria_id_item"]:checked') || [])
    .map(el=>String(el.value||'').trim()).filter(Boolean);
  const maxCategorias=gldLimitesCargaNivel198_(commerceCatalogs).categorias;
  const categoriasAnteriores=String(commerceEditBaseline?.datos?.categoria_id||'').split(/[;,|\n]+/).map(v=>v.trim()).filter(Boolean);
  const categoriasModificadas=!commerceEditBaseline||!gldEditEqual_(catsElegidas.join(';'),categoriasAnteriores.join(';'));
  if(maxCategorias>=0&&catsElegidas.length>maxCategorias&&(formOverride||categoriasModificadas))
    throw Error('Podés seleccionar hasta '+maxCategorias+' categorías.');
  payload.categoria_id=catsElegidas.join(';');
  const media=mediaPayload_(form,catsElegidas);
  if(media!==undefined)payload.medio_comunicacion=media;
  return payload;
}

function buildCommerceSedesPayload(formOverride,{commerceCatalogs,sesion,validateCity}){
  const form = formOverride || document.getElementById('form-datos-comercio');
  const id = String(form?.querySelector('[name="__id"]')?.value || (sesion && sesion.id) || '').trim();
  const sedes = Array.from(form?.querySelectorAll('.commerce-sede-card') || []).map(card => {
    const sede = {
      sede_id:String(card.querySelector('[name="sede_id"]')?.value || '').trim()
    };
    COMMERCE_SEDE_FIELDS.forEach(fieldName => {
      if(fieldName==='servicios_iconos'){
        const prev=String(card.querySelector('[name="servicios_iconos"]')?.value||'').split(',').map(x=>x.trim()).filter(Boolean);
        const shown=[...card.querySelectorAll('[name="servicios_iconos_opcion"]')].map(x=>x.value);
        const selected=[...card.querySelectorAll('[name="servicios_iconos_opcion"]:checked')].map(x=>x.value);
        sede.servicios_iconos=[...new Set([...prev.filter(x=>x!=='accesibilidad'&&!shown.includes(x)),...selected])].join(',');
        return;
      }
      const input=card.querySelector(`[name="${fieldName}"]`);
      if(input)sede[fieldName] = String(input.value || '').trim();
    });
    const ciudadSelect = card.querySelector('[name="ciudad_id"]');
    const opt = ciudadSelect?.options?.[ciudadSelect.selectedIndex];
    sede.ciudad_id = String(ciudadSelect?.value || '').trim();
    if(validateCity&&(!sede.ciudad_id||!commerceCatalogs.ciudades.some(c=>String(c.ciudad_id)===sede.ciudad_id)))throw Error('Seleccioná una ciudad válida para cada sede.');
    sede.pais_id = String(opt?.dataset?.paisId || '').trim();
    sede.provincia_id = String(opt?.dataset?.provinciaId || '').trim();
    sede.codigo_postal = String(opt?.dataset?.codigoPostal || '').trim();
    sede.actividad_ids = Array.from(card.querySelectorAll('[name="rel_actividad"]:checked')).map(x=>String(x.value||'').trim()).filter(Boolean);
    sede.accion_ids = Array.from(card.querySelectorAll('[name="rel_accion"]:checked')).map(x=>String(x.value||'').trim()).filter(Boolean);
    sede.nodo_ids = Array.from(card.querySelectorAll('[name="rel_nodo"]:checked')).map(x=>String(x.value||'').trim()).filter(Boolean);
    return sede;
  });
  return { action:'set_sedes', id, __id:id, comercio_id:id, sedes };
}


function gldLimitesCargaNivel198_(commerceCatalogs){
  const cfg=(commerceCatalogs.niveles_anunciante||[]).find(x=>String(x.nivel_id||x.id||'')==='CONFIG_GENERAL_ANUNCIANTES');
  if(!cfg)throw Error('Faltan las reglas de carga de Información del anunciante. Actualizá el panel antes de guardar.');
  const grupo='comercial';
  const defaults={actividad:80,descripcion:500,tags:300,categorias:3,imagenes:5,redes:6,sedes:-1};
  const get=key=>{
    const raw=cfg['carga_'+grupo+'_'+key+'_max']??cfg['carga_'+key+'_max']??defaults[key];
    const n=Number(raw);
    if(!Number.isSafeInteger(n)||n< -1)throw Error('Configuración inválida de Niveles: '+key);
    return n;
  };
  const prestaciones=cfg['carga_'+grupo+'_prestaciones'];
  return {...Object.fromEntries(Object.keys(defaults).map(k=>[k,get(k)])),
    prestaciones:Array.isArray(prestaciones)?new Set(prestaciones):null};
}

const formApi={buildCommerceFieldsMarkup(datos,clasificacion,sedes){
 const {catalogs:commerceCatalogs,session:sesion,sharedNetworks:commerceSharedNetworksAvailable}=context.current();
 return buildCommerceFieldsMarkup(datos,clasificacion,sedes,{commerceCatalogs,sesion,commerceSharedNetworksAvailable});
},buildCommerceSavePayload(form){
 const {catalogs:commerceCatalogs,session:sesion,sharedNetworks:commerceSharedNetworksAvailable,baseline:commerceEditBaseline}=context.current();
 return buildCommerceSavePayload(form,{commerceCatalogs,sesion,commerceSharedNetworksAvailable,commerceEditBaseline});
},buildCommerceSedesPayload(form,validateCity=Boolean(form)){
 const {catalogs:commerceCatalogs,session:sesion}=context.current();
 return buildCommerceSedesPayload(form,{commerceCatalogs,sesion,validateCity});
},gldLimitesCargaNivel198_:()=>gldLimitesCargaNivel198_(context.current().catalogs)};
formApi.buildCommerceCreationPayload=(box)=>{
 const datos=formApi.buildCommerceSavePayload(box);
 const {sedes}=formApi.buildCommerceSedesPayload(box);
 const lim=formApi.gldLimitesCargaNivel198_();
 if(!sedes.length)throw Error('Agregá al menos una sede.');
 if(lim.sedes>=0&&sedes.length>lim.sedes)throw Error('Superaste el cupo de sedes.');
 if(!datos.segmento_id)throw Error('Seleccioná un segmento.');
 if(!datos.categoria_id)throw Error('Seleccioná al menos una categoría.');
 for(const field of ['actividad','descripcion','tags'])if(lim[field]>=0&&String(datos[field]||'').length>lim[field])throw Error('Excediste el límite de '+field+'.');
 for(const [idx,sede] of sedes.entries()){
  if(!String(sede.nombre_sede||'').trim())sede.nombre_sede='Sede '+(idx+1);
 }
 return {datos,sedes};
};
return formApi;
}
function refresh(root){
 const media=root.querySelector('[data-gld-media-fields]');
 if(media){
  const show=!!root.querySelector('[name="categoria_id_item"][value="CAT015"]:checked'),tipo=String(media.querySelector('[name="medio_tipo"]').value||'');
  media.hidden=!show;media.disabled=!show;
  media.querySelector('[data-gld-media-frequency]').hidden=!['fm','am'].includes(tipo);
  media.querySelector('[data-gld-media-unit]').textContent=tipo==='am'?'kHz':'MHz';
  media.querySelector('[data-gld-media-signal]').hidden=!['fm','am','online','stream','tv'].includes(tipo);
  media.querySelector('[name="medio_frecuencia"]').disabled=!['fm','am'].includes(tipo);
  media.querySelector('[name="medio_url"]').disabled=!['fm','am','online','stream','tv'].includes(tipo);
 }
 const enabled=!!root.querySelector('[name="redes_comunes_habilitado"]')?.checked;
 const common=root.querySelector('.common-network-fields');if(common)common.hidden=!enabled;
 for(const card of root.querySelectorAll('.commerce-sede-card')){
  const address=card.querySelector('[name="direccion"]');
  if(address)address.disabled=!card.querySelector('[name="ciudad_id"]')?.value;
  for(const input of card.querySelectorAll('input')){
   if(!['instagram','facebook','youtube','tiktok','linkedin','x','web'].includes(input.name))continue;
   input.disabled=enabled;
   input.closest('.data-field-card').hidden=enabled;
  }
 }
}
function bindCreation(root,form){
 root.addEventListener('change',()=>refresh(root));
 root.addEventListener('click',event=>{
  const button=event.target.closest('.btn-agregar-sede,.btn-duplicar-sede,.btn-eliminar-sede');
  if(!button)return;
  event.preventDefault();
  event.stopPropagation();
  const wrap=root.querySelector('.commerce-sedes-wrap');
  const cards=wrap.querySelectorAll('.commerce-sede-card');
  const card=button.closest('.commerce-sede-card');
  if(button.matches('.btn-eliminar-sede')){
   if(cards.length<=1){alert('El anuncio necesita al menos una sede.');return;}
   if(confirm('¿Quitar esta sede del formulario?'))card.remove();
   return;
  }
  const max=form.gldLimitesCargaNivel198_().sedes;
  if(max>=0&&cards.length>=max){alert('Se admiten hasta '+max+' sedes.');return;}
  const template=document.createElement('template');
  template.innerHTML=form.buildCommerceFieldsMarkup({}, {}, [{nombre_sede:'Nueva sede'}]);
  const copy=card?.cloneNode(true)||template.content.querySelector('.commerce-sede-card');
  copy.querySelector('[name="sede_id"]').value='';
  copy.querySelector('.commerce-sede-title').textContent='Nueva sede';
  if(card){
   copy.querySelector('[name="ciudad_id"]').value=card.querySelector('[name="ciudad_id"]').value;
   card.after(copy);
  }else button.before(copy);
  refresh(root);
 });
}
root.GLD_COMMERCE_FORM={create,refresh,bindCreation,MEDIA_TYPES,COMMERCE_DATA_FIELDS,COMMERCE_SEDE_FIELDS,COMMERCE_IMAGE_FIELDS};
})(globalThis);
