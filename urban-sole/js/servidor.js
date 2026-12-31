// Hace de servidor en esta muestra: catálogo, carrito y pedidos viven en la memoria de la página y se pierden al recargar.
{
    const { zapatillas, orden, categorias } = window.Datos;
    let lineas = [];
    let pedidos = [];
    let siguiente = 1;
    const n2 = (x) => (Math.round(x * 100) / 100).toFixed(2);
    const de = (id) => zapatillas.find((z) => z.id === Number(id));
    const carrito = () => {
        const subtotal = lineas.reduce((t, l) => t + l.zapatilla.precio * l.cantidad, 0);
        const gestion = subtotal * 0.04;
        const envio = !lineas.length || subtotal > 100 ? 0 : 15;
        return { detalles: lineas.map((l) => ({ ...l, disponible: l.zapatilla.stock >= l.cantidad })), cantidad_items: lineas.reduce((t, l) => t + l.cantidad, 0), subtotal: n2(subtotal), gestion: n2(gestion), envio: n2(envio), total: n2(subtotal + gestion + envio) };
    };
    const buscar = (q) => {
        const varios = (c) => [...q.getAll(c), ...q.getAll(c + '[]')].filter(Boolean);
        const palabras = (q.get('q') || '').toLowerCase().split(/\s+/).filter(Boolean);
        const cats = varios('categoria_id').map((i) => categorias[i]);
        let lista = zapatillas.filter((z) => palabras.every((p) => `${z.marca} ${z.modelo}`.toLowerCase().includes(p))
            && (!varios('marca').length || varios('marca').includes(z.marca))
            && (!varios('talla').length || varios('talla').some((t) => Number(t) === Number(z.talla)))
            && (!cats.length || cats.includes(z.categoria))
            && z.precio >= Number(q.get('precio_min') || 0) && z.precio <= Number(q.get('precio_max') || Infinity));
        const o = q.get('orden') || 'recientes';
        if (o.startsWith('precio')) lista.sort((a, b) => (a.precio - b.precio) * (o === 'precio_asc' ? 1 : -1));
        else { const puesto = orden[o] || orden.recientes; lista = lista.filter((z) => puesto.includes(z.id)).sort((a, b) => puesto.indexOf(a.id) - puesto.indexOf(b.id)); }
        const cuantas = Number(q.get('limit') || 12);
        const pagina = Number(q.get('pagina') || 1);
        return { zapatillas: lista.slice((pagina - 1) * cuantas, pagina * cuantas), paginacion: { pagina_actual: pagina, total_paginas: Math.ceil(lista.length / cuantas), total_items: lista.length } };
    };
    const mal = (estado, error, campos) => [{ error, campos }, estado];
    const atender = (ruta, q, metodo, d) => {
        let m;
        if (ruta === '/api/zapatillas') return [buscar(q)];
        if (ruta === '/api/carrito') return [carrito()];
        if (ruta === '/api/carrito/agregar') {
            const z = de(d.zapatilla_id);
            const l = lineas.find((x) => x.zapatilla === z);
            if ((l?.cantidad || 0) + 1 > z.stock) return mal(409, `Solo quedan ${z.stock} unidades.`);
            if (l) l.cantidad++; else lineas.push({ id: siguiente++, cantidad: 1, zapatilla: z });
            return [carrito(), 201];
        }
        if ((m = ruta.match(/^\/api\/carrito\/(actualizar|eliminar)\/(\d+)$/))) {
            const l = lineas.find((x) => x.id === Number(m[2]));
            if (m[1] === 'eliminar') lineas = lineas.filter((x) => x !== l);
            else if (d.cantidad > l.zapatilla.stock) return mal(409, `Solo quedan ${l.zapatilla.stock} unidades.`);
            else l.cantidad = d.cantidad;
            return [carrito()];
        }
        if (ruta === '/api/pedidos/checkout') {
            const campos = {};
            for (const c of ['nombre', 'direccion', 'codigoPostal', 'ciudad', 'provincia', 'telefono']) if (!String(d[c] || '').trim()) campos[c] = 'Falta';
            if (Object.keys(campos).length) return mal(422, 'Revisa los campos marcados.', campos);
            if (!/^\d{5}$/.test(d.codigoPostal)) return mal(422, 'El código postal tiene 5 cifras.', { codigoPostal: 'Mal' });
            pedidos.unshift({ n: pedidos.length + 1, ...carrito(), d, pago: document.querySelector('#metodoPago').selectedOptions[0].textContent });
            lineas = [];
            return [{ url: '/pedidos/' + pedidos[0].n }];
        }
        return mal(400, 'En la muestra no se guardan cambios.');
    };
    const deVerdad = window.fetch.bind(window);
    window.fetch = async (url, op = {}) => {
        if (!String(url).startsWith('/')) return deVerdad(url, op);
        const u = new URL(url, 'http://muestra');
        const [datos, estado = 200] = atender(u.pathname, u.searchParams, op.method || 'GET', typeof op.body === 'string' ? JSON.parse(op.body) : {});
        return new Response(JSON.stringify(datos), { status: estado, headers: { 'Content-Type': 'application/json' } });
    };
    const hoy = () => new Date().toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });

    window.rutaActual = '/';
    window.Muestra = {
        viva: false,
        buscar(ruta, paginas) {
            window.rutaActual = ruta;
            const [r] = ruta.split('?');
            return paginas[r] || (/^\/pedidos\/\d+$/.test(r) ? paginas['/pedido-nuevo'] : null);
        },
        alPoner(ruta, raiz) {
            const { esc, precio, talla, contador } = window.Tienda;
            contador(carrito().cantidad_items);
            // Fotos que aún se están generando: se quitan en vez de enseñar un hueco roto.
            raiz.querySelectorAll('.galeria > img').forEach((i) => { const quitar = () => i.remove(); if (i.complete && !i.naturalWidth) quitar(); else i.addEventListener('error', quitar); });
            const [r, q] = ruta.split('?');
            if (r === '/zapatillas' && q) {
                const p = new URLSearchParams(q);
                for (const [k, v] of p) raiz.querySelectorAll(`.filtros input[name="${k}"]`).forEach((i) => { if (i.type === 'checkbox') i.checked = i.checked || i.value === v; else i.value = v; });
            }
            if (r === '/pedidos') {
                raiz.querySelector('h1 ~ *')?.remove();
                raiz.querySelector('h1').insertAdjacentHTML('afterend', pedidos.length
                    ? `<div class="tabla"><table><thead><tr><th>Pedido</th><th>Fecha</th><th>Pago</th><th class="num">Total</th></tr></thead><tbody>${pedidos.map((p) => `<tr><td><a href="/pedidos/${p.n}">Nº ${p.n}</a></td><td>${hoy()}</td><td>${esc(p.pago)}</td><td class="num">${precio(p.total)}</td></tr>`).join('')}</tbody></table></div>`
                    : '<p>Todavía no has hecho ningún pedido. <a href="/zapatillas">Ver catálogo</a></p>');
            }
            const p = /^\/pedidos\/\d+$/.test(r) && pedidos.find((x) => x.n === Number(r.split('/')[2]));
            if (p) {
                raiz.querySelector('h1').textContent = `Pedido nº ${p.n}`;
                raiz.querySelector('h1 + p').textContent = `${hoy()}, ${p.pago}`;
                raiz.querySelector('tbody').innerHTML = p.detalles.map(({ cantidad, zapatilla: z }) => `<tr><td><a href="/zapatillas/${z.id}">${esc(z.marca)} ${esc(z.modelo)}</a></td><td>${talla(z.talla)} US</td><td>${cantidad}</td><td class="num">${precio(z.precio)}</td></tr>`).join('');
                const pie = raiz.querySelectorAll('tfoot tr > :last-child');
                [precio(p.gestion), Number(p.envio) ? precio(p.envio) : 'Gratis', precio(p.total)].forEach((t, i) => { pie[i].textContent = t; });
                raiz.querySelector('h2 + p').textContent = `${p.d.nombre}, ${p.d.direccion}, ${p.d.codigoPostal} ${p.d.ciudad} (${p.d.provincia}). Tel. ${p.d.telefono}`;
            }
        },
        enviar(f, actual) {
            if (/\/auth\/(login|registro)$/.test(actual) || /logout/.test(f.action)) return window.irA('/');
            return false;
        },
    };
}
