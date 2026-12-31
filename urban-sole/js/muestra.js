// Muestra navegable: las páginas son copias de las que genera la aplicación de verdad. Aquí no hay servidor ni base de datos.
{
    const caja = document.getElementById('caja');
    const casa = document.createElement('div');       // la portada se queda viva: así no se vuelve a descargar su película
    casa.style.display = 'contents';
    const extra = window.Muestra || {};
    let paginas = {};
    let actual = '';
    const historia = [];

    const decir = (texto) => {
        let n = document.getElementById('muestra-aviso');
        if (!n) { n = document.body.appendChild(document.createElement('div')); n.id = 'muestra-aviso'; n.setAttribute('role', 'status'); n.style.cssText = 'position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:99;background:#111;color:#fff;padding:12px 18px;font-size:15px;max-width:calc(100vw - 32px);width:max-content'; }
        n.textContent = texto; n.hidden = false; clearTimeout(n.t); n.t = setTimeout(() => { n.hidden = true; }, 4500);
    };
    const ejecutar = (raiz) => raiz.querySelectorAll('script').forEach((viejo) => {
        const nuevo = document.createElement('script');
        for (const a of viejo.attributes) nuevo.setAttribute(a.name, a.value);
        nuevo.textContent = viejo.textContent;
        viejo.replaceWith(nuevo);
    });
    const poner = (ruta, ancla, volver = false, repintar = false) => {
        const p = extra.buscar?.(ruta, paginas) ?? paginas[ruta];
        if (!p) { decir('Esta parte no está en la muestra, pero sí en la web completa.'); return false; }
        if (volver === false && actual) historia.push([actual, scrollY]);
        const esCasa = extra.viva !== false && ruta === '/';
        if (ruta !== actual || repintar) {
            document.title = p.titulo;
            document.body.className = p.clase;
            document.querySelectorAll('link[data-hoja]').forEach((l) => { l.disabled = !p.css.includes(l.dataset.hoja); });
            casa.style.display = esCasa ? 'contents' : 'none';
            caja.hidden = esCasa;
            caja.style.display = esCasa ? 'none' : 'contents';
            if (esCasa && !casa.firstChild) { casa.innerHTML = p.html; caja.before(casa); ejecutar(casa); }
            if (esCasa) caja.replaceChildren();
            else { caja.innerHTML = p.html; ejecutar(caja); }
            extra.alPoner?.(ruta, esCasa ? casa : caja, p);
            actual = ruta; document.getElementById('muestra-aviso')?.setAttribute('hidden', '');
        }
        document.documentElement.style.scrollBehavior = 'auto';
        const destino = ancla && document.getElementById(ancla);
        if (typeof volver === 'number') scrollTo(0, volver); else if (destino) destino.scrollIntoView(); else scrollTo(0, 0);
        document.documentElement.style.scrollBehavior = '';
        dispatchEvent(new Event('scroll'));
        try { history.pushState(null, '', '#' + (ruta === '/' ? 'portada' : ruta.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, ''))); } catch { /* el marco puede no dejar */ }
        return true;
    };
    const separar = (h) => { const [r, a] = h.split('#'); return [r.replace(/^(.+)\/$/, '$1'), a]; };
    document.addEventListener('click', (e) => {
        const a = e.target.closest('a[href]');
        if (!a || e.defaultPrevented) return;
        const h = a.getAttribute('href');
        if (/^(https?:|mailto:|tel:)/.test(h)) { if (!h.startsWith('http')) { e.preventDefault(); decir('Contacto de ejemplo: ' + h.split(':')[1]); } return; }
        e.preventDefault();
        if (h.startsWith('#')) { const d = document.getElementById(h.slice(1)); d?.scrollIntoView(); return; }
        const [r, ancla] = separar(h);
        poner(r || actual, ancla);
    });
    document.addEventListener('submit', (e) => {
        if (e.defaultPrevented) return;
        e.preventDefault();
        if (extra.enviar?.(e.target, actual, e.submitter)) return;
        if ((e.target.method || 'get') === 'get') { const q = new URLSearchParams([...new FormData(e.target)].filter(([, v]) => v !== '')); const s = String(q); if (poner(separar(e.target.getAttribute('action') || actual.split('?')[0])[0] + (s ? '?' + s : ''))) return; }
        else decir('En la muestra no se guardan cambios.');
    });
    addEventListener('popstate', () => { const v = historia.pop(); if (v) poner(v[0], null, v[1]); });
    window.irA = poner;
    window.decirMuestra = decir;
    fetch('paginas.json').then((r) => r.json()).then((lista) => { paginas = Object.fromEntries(lista.map((p) => [p.ruta, p])); extra.datos?.(paginas); poner('/'); });
}
