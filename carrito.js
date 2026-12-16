let carrito = JSON.parse(localStorage.getItem('triquetaCarrito')) || {};

function agregarAlCarrito(banda, imagen, tipo, precio, carpetaOrigen) {
    const idProducto = `${banda} - ${tipo}`;
    if(carrito[idProducto]) {
        carrito[idProducto].cantidad++;
    } else {
        carrito[idProducto] = { banda: banda, imagen: imagen, tipo: tipo, precio: precio, carpeta: carpetaOrigen, cantidad: 1 };
    }
    guardarCarrito();
    actualizarCarritoUI();
    const btn = document.getElementById('openCartBtn');
    if(btn) { btn.style.transform = 'scale(1.2)'; setTimeout(() => btn.style.transform = '', 200); }
    mostrarAvisoAnadido(banda, carrito[idProducto].cantidad);
}

// Aviso breve de "añadido al carrito" (con acceso directo al pedido)
let avisoTimer;
function mostrarAvisoAnadido(nombre, cantidad) {
    const sidebar = document.getElementById('cartSidebar');
    if (sidebar && sidebar.classList.contains('open')) return; // el carrito ya está a la vista
    let aviso = document.getElementById('avisoAnadido');
    if (!aviso) {
        document.body.insertAdjacentHTML('beforeend', `
            <style>
                .aviso-anadido {
                    position: fixed; left: 50%; bottom: 95px; z-index: 2400;
                    transform: translate(-50%, 20px); opacity: 0; pointer-events: none;
                    display: flex; align-items: center; gap: 12px;
                    width: max-content; max-width: calc(100vw - 32px); box-sizing: border-box; padding: 10px 12px 10px 16px;
                    background: #0e0a0a; color: #fff; border: 2px solid #882222; border-radius: 12px;
                    box-shadow: 0 6px 22px rgba(0,0,0,.8), 0 0 14px rgba(136,34,34,.45);
                    font-family: 'Oswald', sans-serif; letter-spacing: .5px;
                    transition: opacity .25s ease, transform .25s ease;
                }
                .aviso-anadido.visible { opacity: 1; transform: translate(-50%, 0); pointer-events: auto; }
                .aviso-anadido .aviso-check { color: #25D366; font-size: 1.2rem; }
                .aviso-anadido .aviso-texto { font-size: .95rem; line-height: 1.25; overflow: hidden; text-overflow: ellipsis; }
                .aviso-anadido .aviso-texto small { display: block; color: #bbb; font-size: .75rem; letter-spacing: 0; }
                .aviso-anadido .aviso-ver {
                    flex: 0 0 auto; background: #882222; color: #fff; border: 0; border-radius: 8px;
                    padding: 8px 14px; min-height: 40px; font-family: inherit; font-size: .9rem; letter-spacing: 1px; cursor: pointer;
                }
                @media (prefers-reduced-motion: reduce) { .aviso-anadido { transition: none; } }
            </style>
            <div class="aviso-anadido" id="avisoAnadido" role="status" aria-live="polite">
                <i class="fas fa-check-circle aviso-check"></i>
                <span class="aviso-texto"></span>
                <button class="aviso-ver" type="button">VER PEDIDO</button>
            </div>`);
        aviso = document.getElementById('avisoAnadido');
        aviso.querySelector('.aviso-ver').addEventListener('click', () => {
            aviso.classList.remove('visible');
            document.getElementById('cartSidebar')?.classList.add('open');
        });
    }
    const nom = String(nombre).replace(/</g, '&lt;');
    const sug = sugerenciaDeAhorro();
    aviso.querySelector('.aviso-texto').innerHTML = `Añadido: ${nom}<small>${cantidad > 1 ? cantidad + ' en tu pedido' : 'Ya está en tu pedido'}</small>` +
        (sug ? `<small style="color: #ffb74d;">💡 ${sug.corto}</small>` : '');
    aviso.classList.add('visible');
    clearTimeout(avisoTimer);
    avisoTimer = setTimeout(() => aviso.classList.remove('visible'), 2800);
}

function modificarCantidad(idProducto, delta) {
    if(carrito[idProducto]) {
        carrito[idProducto].cantidad += delta;
        if(carrito[idProducto].cantidad <= 0) delete carrito[idProducto];
        guardarCarrito(); actualizarCarritoUI();
    }
}

function guardarCarrito() { localStorage.setItem('triquetaCarrito', JSON.stringify(carrito)); }

// === MOTOR CENTRAL DE PRECIOS Y DESCUENTOS ===
function aplicarDescuentosEspeciales() {
    let totales = { Aretes: 0, Pin: 0, Llavero: 0, Camiseta: 0, 'Pick (Púa)': 0 };
    
    for (let key in carrito) {
        let tipo = carrito[key].tipo;
        if (totales[tipo] !== undefined) {
            totales[tipo] += carrito[key].cantidad;
        } else if (tipo === 'Camiseta Frontal' || tipo === 'Camiseta Doble') {
            totales.Camiseta += carrito[key].cantidad;
        }
    }
    
    for (let key in carrito) {
        let item = carrito[key];
        
        if (item.tipo === 'Aretes') {
            item.precio = (totales.Aretes >= 12) ? 3000 : 5000;
        } 
        else if (item.tipo === 'Pin') {
            if (item.cantidad >= 12) item.precio = 25000 / 12;   // Docena x1 modelo: $25.000
            else if (totales.Pin >= 12) item.precio = 7000;      // Docena surtida: $84.000
            else if (totales.Pin >= 6) item.precio = 8000;       // Media docena surtida: $48.000
            else item.precio = 10000;
        } 
        else if (item.tipo === 'Llavero') {
            if (item.cantidad >= 12) item.precio = 48000 / 12;      // Docena x1 modelo: $48.000
            else if (totales.Llavero >= 12) item.precio = 9000;       // Docena surtida: $108.000
            else if (totales.Llavero >= 6) item.precio = 10000;       // Media docena surtida: $60.000
            else item.precio = 15000;
        }
        else if (item.tipo === 'Camiseta Frontal') {
            item.precio = (totales.Camiseta >= 4) ? 26000 : 35000;
        }
        else if (item.tipo === 'Camiseta Doble') {
            item.precio = (totales.Camiseta >= 4) ? 30000 : 40000;
        }
        else if (item.tipo === 'Pick (Púa)') {
            item.precio = (totales['Pick (Púa)'] >= 12) ? (25000 / 12) : 5000;
        }
    }
    guardarCarrito();
}

// === AVISO DE AHORRO: cuánto falta para el siguiente precio por cantidad ===
// Debe coincidir con los escalones de aplicarDescuentosEspeciales().
const ESCALONES_PRECIO = {
    'Pin':        { base: 10000, unidad: ['pin', 'pines'],         escalones: [{ n: 6, precio: 8000, nombre: 'media docena' }, { n: 12, precio: 7000, nombre: 'la docena' }] },
    'Llavero':    { base: 15000, unidad: ['llavero', 'llaveros'],  escalones: [{ n: 6, precio: 10000, nombre: 'media docena' }, { n: 12, precio: 9000, nombre: 'la docena' }] },
    'Aretes':     { base: 5000,  unidad: ['par de aretes', 'pares de aretes'], escalones: [{ n: 12, precio: 3000, nombre: 'la docena' }] },
    'Pick (Púa)': { base: 5000,  unidad: ['pick', 'picks'],        escalones: [{ n: 12, precio: 25000 / 12, nombre: 'la docena' }] },
};
const MAX_FALTANTES_AVISO = 4; // solo avisamos cuando faltan pocas unidades

function sugerenciaDeAhorro() {
    const totales = {};
    for (const id in carrito) {
        const t = carrito[id].tipo;
        if (ESCALONES_PRECIO[t]) totales[t] = (totales[t] || 0) + carrito[id].cantidad;
    }
    let mejor = null;
    for (const tipo in totales) {
        const cfg = ESCALONES_PRECIO[tipo], cant = totales[tipo];
        const siguiente = cfg.escalones.find(e => e.n > cant);
        if (!siguiente) continue;
        const falta = siguiente.n - cant;
        if (falta > MAX_FALTANTES_AVISO) continue;
        const alcanzado = cfg.escalones.filter(e => e.n <= cant).pop();
        const precioAhora = alcanzado ? alcanzado.precio : cfg.base;
        const ahorro = Math.round(cant * precioAhora - (cant + falta) * siguiente.precio); // >0: pagas menos con más unidades
        const fmt = v => '$' + Math.round(v).toLocaleString('es-CO');
        const unidad = cfg.unidad[falta === 1 ? 0 : 1];
        const sug = {
            tipo, falta,
            corto: `Añade ${falta} más y llévate ${siguiente.nombre}: ${fmt(siguiente.precio)} c/u`,
            largo: `Te ${falta === 1 ? 'falta' : 'faltan'} ${falta} ${unidad} para el precio de ${siguiente.nombre}: cada uno baja de ${fmt(precioAhora)} a ${fmt(siguiente.precio)}.` +
                   (ahorro > 0 ? ` ¡Pagarías ${fmt(ahorro)} menos que ahora!` : ''),
        };
        if (!mejor || falta < mejor.falta) mejor = sug;
    }
    return mejor;
}

function calcularTotal() {
    let costoTotal = 0;
    for (let id in carrito) { costoTotal += (carrito[id].precio * carrito[id].cantidad); }
    return Math.round(costoTotal); 
}

function actualizarCarritoUI() {
    aplicarDescuentosEspeciales();
    const container = document.getElementById('cartItemsContainer');
    const totalElement = document.getElementById('cartTotal');
    const badge = document.getElementById('cartCount');
    if(!container || !totalElement || !badge) return;

    container.innerHTML = '';
    let totalItems = 0;
    let totalesCat = { Aretes: 0, Pin: 0, Llavero: 0, Camiseta: 0, 'Pick (Púa)': 0 };

    for (let id in carrito) {
        let item = carrito[id];
        totalItems += item.cantidad;
        
        if (totalesCat[item.tipo] !== undefined) {
            totalesCat[item.tipo] += item.cantidad;
        } else if (item.tipo === 'Camiseta Frontal' || item.tipo === 'Camiseta Doble') {
            totalesCat.Camiseta += item.cantidad;
        }
        
        let descuentoModeloHtml = '';
        if ((item.tipo === 'Pin' || item.tipo === 'Llavero' || item.tipo === 'Pick (Púa)') && item.cantidad >= 12) {
            descuentoModeloHtml = `<span style="color: #25D366; font-size: 0.75rem; font-weight: bold; display: block; margin-top: 3px;">✅ ¡Promo x1 Modelo!</span>`;
        }

        let imgPath = (item.imagen.startsWith('http') || item.imagen.includes('/')) ? item.imagen : `${item.carpeta}/${item.imagen}`;
        let precioUI = Math.round(item.precio).toLocaleString('es-CO');
        
        container.innerHTML += `
            <div class="cart-item">
                <img src="${imgPath}" alt="${item.banda}" onerror="this.src='logo.png'">
                <div class="cart-item-info">
                    <div class="cart-item-title">${item.banda}</div>
                    <span style="color: var(--accent-red); font-size: 0.8rem; font-weight: bold; text-transform: uppercase;">${item.tipo}</span>
                    <span style="color: #888; font-size: 0.8rem; margin-left: 5px;">$${precioUI}</span>
                    ${descuentoModeloHtml}
                </div>
                <div class="cart-controls">
                    <button class="cart-btn" onclick="modificarCantidad('${id.replace(/'/g, "\\'")}', -1)">-</button>
                    <span>${item.cantidad}</span>
                    <button class="cart-btn" onclick="modificarCantidad('${id.replace(/'/g, "\\'")}', 1)">+</button>
                </div>
            </div>
        `;
    }

    badge.innerText = totalItems;
    let totalCosto = calcularTotal();
    
    let promoSurtidaMsg = document.getElementById('cartPromoMsg');
    if (!promoSurtidaMsg) {
        promoSurtidaMsg = document.createElement('div');
        promoSurtidaMsg.id = 'cartPromoMsg';
        promoSurtidaMsg.style = "color: #25D366; font-size: 0.95rem; text-align: center; margin-bottom: 15px; font-weight: bold; font-family: 'Oswald', sans-serif;";
        const footerCarrito = document.getElementById('cartTotal').parentElement.parentElement;
        footerCarrito.insertBefore(promoSurtidaMsg, footerCarrito.firstChild);
    }

    let mensajesPromo = [];
    if (totalesCat.Pin >= 12) mensajesPromo.push("✨ ¡Precio mayorista en Pines aplicado!");
    else if (totalesCat.Pin >= 6) mensajesPromo.push("✨ ¡Precio de media docena en Pines aplicado!");
    if (totalesCat.Llavero >= 12) mensajesPromo.push("🔑 ¡Precio mayorista en Llaveros aplicado!");
    else if (totalesCat.Llavero >= 6) mensajesPromo.push("🔑 ¡Precio de media docena en Llaveros aplicado!");
    if (totalesCat.Aretes >= 12) mensajesPromo.push("💎 ¡Precio mayorista en Aretes aplicado!");
    if (totalesCat.Camiseta >= 4) mensajesPromo.push("👕 ¡Precio mayorista en Camisetas aplicado!");
    if (totalesCat['Pick (Púa)'] >= 12) mensajesPromo.push("🎸 ¡Precio mayorista en Picks aplicado!");

    if (mensajesPromo.length > 0) {
        promoSurtidaMsg.innerHTML = mensajesPromo.join('<br>');
        promoSurtidaMsg.style.display = "block";
    } else {
        promoSurtidaMsg.style.display = "none";
    }
    
    // Aviso de ahorro: cuánto falta para el siguiente precio por cantidad
    let ahorroMsg = document.getElementById('cartAhorroMsg');
    if (!ahorroMsg) {
        ahorroMsg = document.createElement('button');
        ahorroMsg.id = 'cartAhorroMsg';
        ahorroMsg.type = 'button';
        ahorroMsg.style = "display: none; width: 100%; background: rgba(255,183,77,.1); color: #ffb74d; border: 1px dashed #ffb74d; border-radius: 8px; padding: 10px 12px; margin-bottom: 15px; font-size: .9rem; line-height: 1.35; text-align: center; font-family: 'Oswald', sans-serif; letter-spacing: .3px; cursor: pointer;";
        ahorroMsg.addEventListener('click', () => document.getElementById('cartSidebar')?.classList.remove('open'));
        promoSurtidaMsg.parentElement.insertBefore(ahorroMsg, promoSurtidaMsg.nextSibling);
    }
    const sugerencia = sugerenciaDeAhorro();
    if (sugerencia) {
        ahorroMsg.innerHTML = `💡 ${sugerencia.largo}<br><span style="text-decoration: underline;">Seguir comprando</span>`;
        ahorroMsg.style.display = 'block';
    } else {
        ahorroMsg.style.display = 'none';
    }

    document.getElementById('cartTotalItems').innerText = `(${totalItems} arts.)`;
    if (typeof actualizarEnvioUI === 'function') actualizarEnvioUI();
    totalElement.innerText = "$" + totalCosto.toLocaleString('es-CO') + " COP";
}

function finalizarCompra() {
    if (Object.keys(carrito).length === 0) { alert("Tu pedido está vacío."); return; }
    let mensaje = "¡Hola Triqueta Lunar! Quiero confirmar mi pedido:\n\n";
    for (let id in carrito) {
        let item = carrito[id];
        mensaje += `- ${item.cantidad}x [${item.tipo}] ${item.banda}\n`;
    }
    let totalCosto = calcularTotal();
    const envio = envioSeleccionado();
    const metodoPago = ENVIOS && ENVIOS.pago ? ENVIOS.pago.metodo : null;
    if (envio) {
        mensaje += `\nCiudad de envío: ${envio.nombre}\nEnvío estimado (${ENVIOS.transportadora}): $${envio.precio.toLocaleString('es-CO')} COP\n`;
        mensaje += `*TOTAL CON ENVÍO ESTIMADO: $${(totalCosto + envio.precio).toLocaleString('es-CO')} COP*\n\nPor favor confírmenme el envío y el total para pagar${metodoPago ? ' por ' + metodoPago : ''}. ¡Gracias!`;
    } else {
        mensaje += `\n*TOTAL: $${totalCosto.toLocaleString('es-CO')} COP* (Sin envío)\n\nPor favor indíquenme el valor del envío${metodoPago ? '. Pagaré por ' + metodoPago : ' y los datos para pagar'}. ¡Gracias!`;
    }
    window.open(`https://wa.me/573125935222?text=${encodeURIComponent(mensaje)}`, '_blank');
}

// === SISTEMA DE INYECCIÓN DE HEADER Y FOOTER ===
document.addEventListener("DOMContentLoaded", () => {
    const headerPlaceholder = document.getElementById('global-header');
    if (headerPlaceholder) {
        fetch('header.html').then(res => res.text()).then(data => {
            headerPlaceholder.outerHTML = data;
            let rutaActual = window.location.pathname;
            let idBoton = 'nav-inicio';
            if (rutaActual.includes('pines')) idBoton = 'nav-pines';
            else if (rutaActual.includes('picks')) idBoton = 'nav-picks';
            else if (rutaActual.includes('stickers')) idBoton = 'nav-stickers';
            else if (rutaActual.includes('llaveros')) idBoton = 'nav-llaveros';
            else if (rutaActual.includes('posavasos')) idBoton = 'nav-posavasos';
            else if (rutaActual.includes('aretes')) idBoton = 'nav-aretes';
            else if (rutaActual.includes('camisetas')) idBoton = 'nav-camisetas';
            else if (rutaActual.includes('decoraciones')) idBoton = 'nav-decoraciones';
            else if (rutaActual.includes('index')) idBoton = 'nav-inicio';
            let botonActivo = document.getElementById(idBoton);
            if (botonActivo) botonActivo.classList.add('active');
            menuQueSeEsconde();
        }).catch(err => console.error('Error cargando header:', err));
    }

    const footerPlaceholder = document.getElementById('global-footer');
    if (footerPlaceholder) {
        fetch('footer.html').then(res => res.text()).then(data => {
            footerPlaceholder.outerHTML = data;
            document.body.addEventListener('click', function(e) {
                if (e.target.closest('#openCartBtn')) {
                    const sidebar = document.getElementById('cartSidebar');
                    if (sidebar) sidebar.classList.add('open');
                }
                if (e.target.closest('#closeCartBtn')) {
                    const sidebar = document.getElementById('cartSidebar');
                    if (sidebar) sidebar.classList.remove('open');
                }
            });
            actualizarCarritoUI();
        }).catch(err => console.error('Error cargando footer:', err));
    } else { actualizarCarritoUI(); }
});

// === SISTEMA UNIVERSAL DE ZOOM Y VIDEOS (LIGHTBOX) ===
document.addEventListener("DOMContentLoaded", () => {
    const lightboxHTML = `
        <style>
            .lightbox-unv { position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; background: rgba(0,0,0,0.9); backdrop-filter: blur(8px); z-index: 9999; display: none; align-items: center; justify-content: center; padding: 20px; }
            .lightbox-unv.open { display: flex; }
            .lightbox-unv-content { max-width: 90vw; max-height: 85vh; object-fit: contain; border-radius: 8px; box-shadow: 0 0 30px rgba(0,0,0,0.9); border: 1px solid #333; display: none; }
            .lightbox-unv-content.active { display: block; }
            .lightbox-unv-close { position: absolute; top: 20px; right: 25px; color: white; font-size: 2.2rem; cursor: pointer; background: none; border: none; transition: color 0.2s; z-index: 10000; }
            .lightbox-unv-close:hover { color: #882222; }
            .foto-real, .pin-card img, .carousel img { cursor: zoom-in !important; }
            .category-card img { cursor: pointer !important; }
        </style>
        
        <div class="lightbox-unv" id="lb-unv-modal">
            <button class="lightbox-unv-close" id="lb-unv-close">&times;</button>
            <img class="lightbox-unv-content" id="lb-unv-img" alt="Ampliación">
            <!-- Nueva etiqueta exclusiva para reproducir videos -->
            <video class="lightbox-unv-content" id="lb-unv-video" controls autoplay loop playsinline></video>
        </div>
    `;
    document.body.insertAdjacentHTML('beforeend', lightboxHTML);

    document.body.addEventListener('click', function(e) {
        // Las tarjetas de categorías del index son enlaces: sin zoom, van directo a su página
        if (e.target.closest('.category-card')) return;

        if (e.target.matches('.foto-real') || e.target.matches('.pin-card img') || e.target.matches('.carousel img')) {
            const imgModal = document.getElementById('lb-unv-img');
            const videoModal = document.getElementById('lb-unv-video');

            if (e.target.tagName.toLowerCase() === 'video') {
                imgModal.classList.remove('active'); 
                videoModal.classList.add('active');  
                videoModal.src = e.target.src;       
                videoModal.play();
            } 
            else {
                videoModal.classList.remove('active'); 
                videoModal.pause(); 
                imgModal.classList.add('active');      
                imgModal.src = e.target.src;           
            }
            
            document.getElementById('lb-unv-modal').classList.add('open');
        }
        else if (e.target.id === 'lb-unv-modal' || e.target.id === 'lb-unv-close') {
            document.getElementById('lb-unv-modal').classList.remove('open');
            const videoModal = document.getElementById('lb-unv-video');
            videoModal.pause();
            videoModal.src = ''; 
        }
    });

    // --- SISTEMA UNIVERSAL PARA BARAJAR FOTOS REALES ---
    const galerias = document.querySelectorAll('.galeria-reales');
    galerias.forEach(galeria => {
        let elementos = Array.from(galeria.children);
        elementos.sort(() => Math.random() - 0.5);
        elementos.forEach(el => galeria.appendChild(el));
    });
});

// === ENVÍOS, TIEMPOS Y PAGO: todo sale de envios.json ===
// Para cambiar tarifas, tiempos o la llave de pago basta con editar envios.json.
let ENVIOS = null;
const fmtCOP = v => '$' + Math.round(v).toLocaleString('es-CO');

function opcionesDeEnvio() {
    if (!ENVIOS) return [];
    const lista = (ENVIOS.ciudades || []).filter(c => typeof c.precio === 'number');
    if (ENVIOS.ciudadPorDefecto && typeof ENVIOS.ciudadPorDefecto.precio === 'number') lista.push(ENVIOS.ciudadPorDefecto);
    return lista;
}

function envioSeleccionado() {
    const nombre = localStorage.getItem('triquetaCiudad');
    return opcionesDeEnvio().find(c => c.nombre === nombre) || null;
}

function actualizarEnvioUI() {
    if (!ENVIOS) return;
    const envio = envioSeleccionado();
    const nota = document.getElementById('cartNotaEnvio');
    const detalle = document.getElementById('cartEnvioDetalle');
    if (nota) {
        nota.style.display = envio ? 'none' : '';
        nota.textContent = `Sin envío (${ENVIOS.transportadora}, ${ENVIOS.tiempo}): te confirmamos el valor por WhatsApp`;
    }
    if (detalle) {
        if (envio && Object.keys(carrito).length) {
            detalle.innerHTML = `Envío a ${envio.nombre} (${ENVIOS.transportadora}, ${ENVIOS.tiempo}): <strong>${fmtCOP(envio.precio)}</strong><br>` +
                `Total con envío estimado: <strong style="color:#fff;">${fmtCOP(calcularTotal() + envio.precio)} COP</strong>`;
            detalle.style.display = 'block';
        } else {
            detalle.style.display = 'none';
        }
    }
}

function prepararEnvios() {
    if (!ENVIOS) return;
    const pie = document.getElementById('footerEnvios');
    if (pie) {
        pie.textContent = `Envíos con ${ENVIOS.transportadora} · ${ENVIOS.tiempo} · Pago por ${ENVIOS.pago.metodo}`;
        pie.style.display = 'block';
    }
    const notaFinal = document.querySelector('.cart-nota-final');
    if (notaFinal && ENVIOS.pago) {
        notaFinal.textContent = `Se abre WhatsApp con tu pedido ya escrito y ahí confirmamos el envío. El pago es por ${ENVIOS.pago.metodo} (llave ${ENVIOS.pago.llave}) cuando confirmemos. Todavía no pagas nada.`;
    }
    const opciones = opcionesDeEnvio();
    const totalLinea = document.getElementById('cartTotal')?.parentElement;
    if (opciones.length && totalLinea && !document.getElementById('cartCiudad')) {
        const caja = document.createElement('div');
        caja.style = 'margin-bottom: 14px;';
        caja.innerHTML = `
            <label for="cartCiudad" style="display:block; font-family:'Oswald',sans-serif; font-size:.85rem; letter-spacing:.5px; color:#bbb; margin-bottom:6px;">CIUDAD DE ENVÍO (opcional)</label>
            <select id="cartCiudad" style="width:100%; min-height:44px; background:#161010; color:#fff; border:1px solid #882222; border-radius:6px; padding:8px 10px; font-size:1rem;">
                <option value="">Calcular mi envío…</option>
                ${opciones.map(c => `<option value="${c.nombre}">${c.nombre}</option>`).join('')}
            </select>
            <p id="cartEnvioDetalle" style="display:none; font-size:.85rem; color:#ffb74d; margin-top:8px; line-height:1.4;"></p>`;
        totalLinea.parentElement.insertBefore(caja, totalLinea);
        const sel = caja.querySelector('select');
        sel.value = localStorage.getItem('triquetaCiudad') || '';
        sel.addEventListener('change', () => {
            if (sel.value) localStorage.setItem('triquetaCiudad', sel.value); else localStorage.removeItem('triquetaCiudad');
            actualizarEnvioUI();
        });
    }
    actualizarEnvioUI();
}

document.addEventListener('DOMContentLoaded', () => {
    fetch('envios.json', { cache: 'no-cache' })
        .then(r => r.ok ? r.json() : Promise.reject())
        .then(datos => {
            ENVIOS = datos;
            // El carrito vive en footer.html, que se inyecta de forma asíncrona: esperamos a que exista
            const intentar = (n) => document.getElementById('cartTotal') || n <= 0 ? prepararEnvios() : setTimeout(() => intentar(n - 1), 200);
            intentar(25);
        })
        .catch(() => { /* sin envios.json el carrito funciona igual, con el texto genérico */ });
});

// === WIDGET FLOTANTE DE REDES SOCIALES ===
document.addEventListener("DOMContentLoaded", () => {
    const socialWidgetHTML = `
        <style>
            .floating-social-widget {
                position: fixed;
                bottom: 25px;
                left: 25px;
                /* Degradado vino tinto a negro */
                background: linear-gradient(135deg, rgba(136, 34, 34, 0.95) 0%, rgba(10, 10, 10, 0.95) 100%);
                backdrop-filter: blur(10px);
                border: 1px solid rgba(255, 68, 68, 0.4);
                border-radius: 50px;
                padding: 10px 20px;
                display: flex;
                align-items: center;
                gap: 15px;
                z-index: 2000;
                /* Sombra con un ligero resplandor rojo */
                box-shadow: 0 5px 20px rgba(0,0,0,0.8), 0 0 15px rgba(136, 34, 34, 0.4);
                animation: slideUpFade 1s ease-out forwards;
                opacity: 0;
                transform: translateY(20px);
            }
            @keyframes slideUpFade {
                to { opacity: 1; transform: translateY(0); }
            }
            .fsw-text {
                font-family: 'Oswald', sans-serif;
                color: #fff;
                font-size: 0.95rem;
                letter-spacing: 1px;
                text-transform: uppercase;
                margin-right: 5px;
                border-right: 1px solid rgba(255, 255, 255, 0.3);
                padding-right: 15px;
            }
            .fsw-icon {
                color: #fff; /* Blanco para que resalte en el fondo rojo */
                font-size: 1.4rem;
                text-decoration: none;
                transition: all 0.3s ease;
                filter: drop-shadow(0 2px 4px rgba(0,0,0,0.5));
            }
            .fsw-icon:hover {
                color: #25D366; /* Verde WhatsApp al pasar el mouse */
                transform: translateY(-3px) scale(1.1);
            }
            .fsw-close {
                min-width: 36px; min-height: 36px; justify-content: center;
                background: none;
                border: none;
                color: rgba(255, 255, 255, 0.6);
                font-size: 1.5rem;
                cursor: pointer;
                margin-left: 5px;
                transition: color 0.2s;
                display: flex;
                align-items: center;
                line-height: 0;
            }
            .fsw-close:hover { color: #fff; }
            .fsw-mini { display: none; }
            /* Versión encogida: un botón pequeño que no tapa el contenido */
            .floating-social-widget { transition: padding .3s ease, gap .3s ease; }
            .floating-social-widget.fsw-min { padding: 0; gap: 0; width: 46px; height: 46px; justify-content: center; border-radius: 50%; }
            .floating-social-widget.fsw-min .fsw-text,
            .floating-social-widget.fsw-min .fsw-icon,
            .floating-social-widget.fsw-min .fsw-close { display: none; }
            .floating-social-widget.fsw-min .fsw-mini { display: flex; }
            .fsw-mini {
                width: 46px; height: 46px; align-items: center; justify-content: center;
                background: none; border: none; color: #fff; font-size: 1.15rem; cursor: pointer;
            }
            
            /* Ajuste para celulares: Alineado a la izquierda, compacto y sin chocar con el carrito */
            @media (max-width: 768px) {
                .floating-social-widget {
                    bottom: 20px;
                    left: 20px;
                    width: auto;
                    padding: 8px 15px;
                    gap: 12px;
                }
                .fsw-text { font-size: 0.85rem; padding-right: 10px; margin-right: 0; }
                .fsw-icon { font-size: 1.2rem; }
            }
        </style>
        
        <div class="floating-social-widget" id="socialWidget">
            <span class="fsw-text">¡Síguenos!</span>
            <a href="https://www.instagram.com/triquetalunar/" target="_blank" class="fsw-icon"><i class="fab fa-instagram"></i></a>
            <a href="https://www.tiktok.com/@triquetalunar" target="_blank" class="fsw-icon"><i class="fab fa-tiktok"></i></a>
            <a href="https://www.facebook.com/TriquetaLunar" target="_blank" class="fsw-icon"><i class="fab fa-facebook-f"></i></a>
            <button class="fsw-close" id="fswClose" aria-label="Minimizar">&times;</button>
            <button class="fsw-mini" id="fswMini" aria-label="Ver redes sociales"><i class="fas fa-share-alt"></i></button>
        </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', socialWidgetHTML);

    // Se encoge solo a los pocos segundos (y al pulsar la ×) para no tapar el catálogo;
    // al tocar el botón vuelve a abrirse.
    const widget = document.getElementById('socialWidget');
    let encogerTimer;
    const encoger = () => { widget.classList.add('fsw-min'); sessionStorage.setItem('fswMin', '1'); };
    const expandir = () => {
        widget.classList.remove('fsw-min');
        clearTimeout(encogerTimer);
        encogerTimer = setTimeout(encoger, 6000);
    };
    document.getElementById('fswClose').addEventListener('click', encoger);
    document.getElementById('fswMini').addEventListener('click', expandir);
    widget.addEventListener('mouseenter', () => clearTimeout(encogerTimer));
    widget.addEventListener('mouseleave', () => { if (!widget.classList.contains('fsw-min')) encogerTimer = setTimeout(encoger, 3000); });
    if (sessionStorage.getItem('fswMin') === '1') widget.classList.add('fsw-min');
    else encogerTimer = setTimeout(encoger, 6000);
});

// En celular el menú (3 filas) ocupa mucho espacio: se esconde al bajar y reaparece al subir.
// El aspecto del menú no cambia.
function menuQueSeEsconde() {
    const nav = document.querySelector('.main-nav');
    if (!nav || document.getElementById('menuEscondeCSS')) return;
    document.head.insertAdjacentHTML('beforeend', `<style id="menuEscondeCSS">
        @media (max-width: 768px) {
            .main-nav { transition: transform .3s ease; will-change: transform; }
            .main-nav.nav-oculto { transform: translateY(-100%); }
        }
        @media (prefers-reduced-motion: reduce) { .main-nav { transition: none; } }
    </style>`);
    const movil = window.matchMedia('(max-width: 768px)');
    let ultimoY = window.scrollY, ticking = false;
    window.addEventListener('scroll', () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
            const y = window.scrollY, delta = y - ultimoY;
            if (!movil.matches || y < 120) nav.classList.remove('nav-oculto');
            else if (delta > 8) nav.classList.add('nav-oculto');
            else if (delta < -8) nav.classList.remove('nav-oculto');
            if (Math.abs(delta) > 8) ultimoY = y;
            ticking = false;
        });
    }, { passive: true });
}
