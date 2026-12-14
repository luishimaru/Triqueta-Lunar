// =====================================================================
// Enlaces compartibles del catálogo (pines, llaveros, picks)
//
// Permite abrir el catálogo con un filtro ya aplicado desde la URL:
//   pines.html?buscar=iron maiden   -> búsqueda por banda
//   pines.html?genero=Black Metal   -> filtro por género
//   pines.html?letra=M              -> filtro por letra
//
// Además mantiene la barra de direcciones sincronizada con el filtro
// activo y añade un botón "Compartir esta búsqueda" para copiar o
// enviar el enlace (WhatsApp, Instagram, etc.). Si la búsqueda es una
// banda, se comparte su página de ver/ para que WhatsApp muestre un
// collage con sus diseños como miniatura.
//
// Requiere que la página defina: #searchInput, #genreFilter,
// .letter-btn y .tools-panel. Debe cargarse DESPUÉS del script del
// catálogo, y este debe llamar a aplicarFiltroDesdeURL() cuando ya
// haya cargado los datos.
// =====================================================================
(function () {
    const searchInput = document.getElementById('searchInput');
    const genreFilter = document.getElementById('genreFilter');
    const panel = document.querySelector('.tools-panel');
    if (!searchInput || !genreFilter || !panel) return;

    const letterBtns = () => document.querySelectorAll('.letter-btn');

    // Nombre del catálogo según la página (pines, llaveros, picks...)
    const pagina = (location.pathname.match(/\/([\w-]+?)(?:\.html)?$/) || [])[1] || '';
    const nombresCatalogo = { pines: 'pines', llaveros: 'llaveros', picks: 'picks' };
    const nombreCatalogo = nombresCatalogo[pagina] || 'diseños';

    // ---------- Botón de compartir ----------
    const estilo = document.createElement('style');
    estilo.textContent = `
        .share-filter-btn { display: none; align-items: center; gap: 8px; margin: 0 auto 1.2rem; padding: 8px 16px; background: #1a1a1a; border: 1px solid var(--accent-red, #882222); color: #fff; border-radius: 5px; cursor: pointer; font-family: 'Oswald', sans-serif; font-size: 0.95rem; letter-spacing: 1px; text-transform: uppercase; transition: all 0.2s; }
        .share-filter-btn:hover { background: var(--accent-red, #882222); }
        .share-filter-btn.visible { display: inline-flex; }
        .share-filter-btn.copiado { background: #1f6f3a; border-color: #2ea05a; }
    `;
    document.head.appendChild(estilo);

    const btnCompartir = document.createElement('button');
    btnCompartir.type = 'button';
    btnCompartir.className = 'share-filter-btn';
    btnCompartir.innerHTML = '<i class="fas fa-share-alt"></i> <span>Compartir esta búsqueda</span>';
    const alfabeto = document.getElementById('alphabetContainer');
    panel.insertBefore(btnCompartir, alfabeto || null);

    // ---------- Estado del filtro actual ----------
    function filtroActual() {
        const termino = searchInput.value.trim();
        if (termino) return { clave: 'buscar', valor: termino, texto: termino };
        if (genreFilter.value && genreFilter.value !== 'TODOS') {
            return { clave: 'genero', valor: genreFilter.value, texto: genreFilter.value };
        }
        const activo = document.querySelector('.letter-btn.active');
        const letra = activo ? activo.innerText.trim().toUpperCase() : '';
        if (letra && letra !== 'NUEVOS') return { clave: 'letra', valor: letra, texto: `la letra ${letra}` };
        return null;
    }

    // Ruta original de la página (la barra de direcciones puede cambiar a ver/...)
    const urlPagina = location.origin + location.pathname;
    // Al cambiar la barra a ver/<catálogo>/<banda>.html, las rutas relativas
    // (imágenes, pines.json, carrito...) se seguirían resolviendo desde aquí.
    if (!document.querySelector('base')) {
        const base = document.createElement('base');
        base.href = urlPagina.replace(/[^/]*$/, '');
        document.head.prepend(base);
    }
    // Filtro con el que se abrió la página (se guarda antes de tocar la barra)
    const paramsIniciales = new URLSearchParams(location.search);
    // No se toca la barra de direcciones hasta que el catálogo haya cargado
    let catalogoListo = false;

    function construirURL(filtro) {
        const url = new URL(urlPagina);
        if (filtro) url.searchParams.set(filtro.clave, filtro.valor);
        // Espacios como %20 en vez de "+" (se ve mejor en WhatsApp)
        return url.toString().replace(/\+/g, '%20');
    }

    // Si la búsqueda es una banda, la barra de direcciones muestra el enlace
    // de ver/ (con collage para WhatsApp), así se puede copiar directamente.
    function sincronizarURL() {
        if (!catalogoListo) return;
        const filtro = filtroActual();
        const nueva = (filtro && enlaceDeBanda()) || construirURL(filtro);
        if (nueva !== location.href) history.replaceState(null, '', nueva);
        btnCompartir.classList.toggle('visible', !!filtro);
    }

    // Se ejecuta después de los listeners propios del catálogo
    const sincronizarLuego = () => setTimeout(sincronizarURL, 0);
    searchInput.addEventListener('input', sincronizarLuego);
    genreFilter.addEventListener('change', sincronizarLuego);
    letterBtns().forEach(btn => btn.addEventListener('click', sincronizarLuego));

    // ---------- Compartir / copiar ----------
    function mostrarAviso(texto) {
        const span = btnCompartir.querySelector('span');
        span.textContent = texto;
        btnCompartir.classList.add('copiado');
        clearTimeout(btnCompartir._timer);
        btnCompartir._timer = setTimeout(() => {
            span.textContent = 'Compartir esta búsqueda';
            btnCompartir.classList.remove('copiado');
        }, 2000);
    }

    async function copiar(texto) {
        try {
            await navigator.clipboard.writeText(texto);
            return true;
        } catch (e) {
            // Respaldo para navegadores sin API de portapapeles
            const tmp = document.createElement('textarea');
            tmp.value = texto;
            tmp.style.position = 'fixed';
            tmp.style.opacity = '0';
            document.body.appendChild(tmp);
            tmp.select();
            let ok = false;
            try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
            document.body.removeChild(tmp);
            return ok;
        }
    }

    // ---------- Enlaces con miniatura (collage) por banda ----------
    // ver/indice.json lo genera herramientas/generar_vistas_previas.py.
    // Se carga desde el inicio para que al tocar "Compartir" ya esté listo
    // (el celular solo abre el menú de compartir justo tras el toque).
    let indiceBandas = null;
    if (nombresCatalogo[pagina]) {
        fetch('ver/indice.json')
            .then(r => (r.ok ? r.json() : null))
            .then(d => { indiceBandas = d; sincronizarURL(); })
            .catch(() => {});
    }

    function enlaceDeBanda() {
        if (!indiceBandas || !nombresCatalogo[pagina]) return null;
        const termino = searchInput.value.trim();
        if (!termino || typeof normalizarTexto !== 'function') return null;
        const bandas = indiceBandas.bandas || [];
        let banda = bandas.find(b => b.k === normalizarTexto(termino));
        // Si la búsqueda no es un nombre exacto ("maiden") pero muestra los
        // mismos diseños que una banda, se usa el enlace de esa banda.
        if (!banda && typeof listaFiltroActual !== 'undefined' && listaFiltroActual.length) {
            const actuales = listaFiltroActual.map(p => p.imagen).sort().join('|');
            banda = bandas.find(b => b.i.join('|') === actuales);
        }
        return banda ? new URL(`ver/${pagina}/${banda.s}.html`, urlPagina).toString() : null;
    }

    btnCompartir.addEventListener('click', async () => {
        const filtro = filtroActual();
        if (!filtro) return;
        const url = enlaceDeBanda() || construirURL(filtro);
        const mensaje = `🤘 Mira los ${nombreCatalogo} de ${filtro.texto} que tenemos en Triqueta Lunar:`;

        // En celular abre el menú nativo (WhatsApp, Instagram...)
        const esMovil = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
        if (esMovil && navigator.share) {
            try {
                await navigator.share({ title: 'Triqueta Lunar', text: mensaje, url });
                return;
            } catch (e) {
                if (e && e.name === 'AbortError') return; // el usuario canceló
            }
        }

        if (await copiar(url)) mostrarAviso('¡Enlace copiado!');
        else window.prompt('Copia este enlace:', url);
    });

    // ---------- Bajar directo a las imágenes al abrir un enlace ----------
    function irAResultados() {
        const grid = document.getElementById('catalogGrid');
        if (!grid) return;
        const bajar = () => {
            // El menú superior se carga aparte; si está fijo, se descuenta su altura
            const menu = document.querySelector('.main-nav, nav');
            const pos = menu ? getComputedStyle(menu).position : '';
            const alturaMenu = (pos === 'fixed' || pos === 'sticky') ? menu.offsetHeight : 0;
            window.scrollTo({ top: grid.getBoundingClientRect().top + window.scrollY - alturaMenu - 15, behavior: 'auto' });
        };
        bajar();
        // Las fotos y fuentes de arriba pueden mover la página al terminar de
        // cargar: se reajusta mientras la persona no haya hecho scroll ella misma.
        let tocado = false;
        const marcar = () => { tocado = true; };
        ['wheel', 'touchstart', 'keydown'].forEach(ev => window.addEventListener(ev, marcar, { once: true, passive: true }));
        const reajustar = () => { if (!tocado) bajar(); };
        if (document.readyState !== 'complete') window.addEventListener('load', reajustar, { once: true });
        [300, 800, 1500].forEach(ms => setTimeout(reajustar, ms));
    }

    // ---------- Aplicar filtro recibido en la URL ----------
    // Devuelve true si la URL traía un filtro válido y se aplicó.
    window.aplicarFiltroDesdeURL = function () {
        catalogoListo = true;
        const params = paramsIniciales;
        const buscar = (params.get('buscar') || params.get('q') || '').trim();
        const genero = (params.get('genero') || '').trim().toLowerCase();
        const letra = (params.get('letra') || '').trim().toUpperCase();
        let aplicado = false;

        if (buscar) {
            searchInput.value = buscar;
            searchInput.dispatchEvent(new Event('input'));
            aplicado = true;
        } else if (genero) {
            const opcion = [...genreFilter.options].find(o => o.value.toLowerCase() === genero);
            if (opcion) {
                genreFilter.value = opcion.value;
                genreFilter.dispatchEvent(new Event('change'));
                aplicado = true;
            }
        } else if (letra) {
            const btn = [...letterBtns()].find(b => b.innerText.trim().toUpperCase() === letra);
            if (btn) { btn.click(); aplicado = true; }
        }

        if (aplicado) {
            sincronizarURL();
            irAResultados();
        }
        return aplicado;
    };
})();
