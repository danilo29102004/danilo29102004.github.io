// Versión de muestra: imita en el navegador lo que en la tienda real hace el servidor en PHP.
(() => {
    'use strict';
    const KEY = 'laminas-muestra-1';
    let state = { products: CATALOG.map(p => ({ ...p })), cart: [], orders: [] };
    try { state = { ...state, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* Se empieza de cero. */ }
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* Sin memoria. */ } };
    const main = document.querySelector('main'), nav = document.querySelector('nav');
    const esc = (t) => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
    const euros = (c) => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(c / 100);
    const find = (id) => state.products.find(p => p.id === Number(id));
    const wall = (p) => 'wall-' + ((p.id - 1) % 8 + 1);
    const image = (p, sizes, alt = '') => `<img class="framed" src="${p.img}.webp" srcset="${p.img}-600.webp 600w, ${p.img}.webp 1200w" sizes="${sizes}" width="1200" height="1500" alt="${esc(alt)}">`;
    const thumb = (p) => `<span class="thumb ${wall(p)}">${image(p, '96px')}</span>`;
    const tile = (p, big) => `<li class="tile ${wall(p)}${big ? ' big' : ''}"><a href="#lamina-${p.id}">${image(p, big ? '(max-width: 760px) 100vw, 50vw' : '(max-width: 760px) 50vw, 25vw')}<span class="tile-text"><strong>${esc(p.name)}</strong><span>${p.stock ? euros(p.cents) : 'Agotada'}</span></span></a></li>`;
    const walls = { yeso: 'Yeso', arcilla: 'Arcilla', albero: 'Albero', cipres: 'Ciprés', noche: 'Noche' };
    let notice = null, colour = 'yeso';
    const say = (text, type = 'ok') => { notice = { text, type }; };

    const pages = {
        product(id) {
            const p = find(id);
            if (!p) return missing();
            const others = [1, 2, 3, 4].map(n => state.products[(state.products.indexOf(p) + n) % state.products.length]);
            const note = p.stock > 5 ? '' : `<p class="note">${p.stock === 0 ? 'Agotada por ahora.' : p.stock === 1 ? 'Queda 1 unidad.' : `Quedan ${p.stock} unidades.`}</p>`;
            return [p.name, 'productView', `<article class="product"><div class="stage" data-wall="${colour}">${image(p, '(max-width: 900px) 90vw, 55vw', `Lámina ${p.name} en un marco de roble`)}</div>
                <div class="info"><h1>${esc(p.name)}</h1><p class="price">${euros(p.cents)}</p><p class="description">${esc(p.text).replace(/\n/g, '<br>')}</p>
                <fieldset class="swatches"><legend>Color de tu pared</legend>${Object.entries(walls).map(([k, l]) => `<label><input type="radio" name="wall" value="${k}"${k === colour ? ' checked' : ''}><span class="swatch ${k}"></span>${l}</label>`).join('')}</fieldset>
                ${p.stock ? `<form class="buy" data-do="add" data-id="${p.id}"><label for="quantity">Cantidad</label><input type="number" id="quantity" name="quantity" value="1" min="1" max="${Math.min(20, p.stock)}" required><button>Añadir al carrito</button></form>` : ''}${note}</div></article>
                <section aria-labelledby="otras"><h2 class="section-title" id="otras">Otros trazados</h2><ul class="wall others">${others.map(o => tile(o)).join('')}</ul></section>`];
        },
        cart() {
            const lines = state.cart.map(l => ({ ...l, p: find(l.id) }));
            const total = lines.reduce((s, l) => s + l.n * l.p.cents, 0);
            return ['Tu carrito', 'showOrderView', `<div class="sheet"><h1>Tu carrito</h1>${lines.length ? `<ul class="lines">${lines.map(({ p, n }) => `<li>${thumb(p)}<div class="line-name"><strong>${esc(p.name)}</strong><span>${euros(p.cents)} cada una</span>${n > p.stock ? `<span class="field-error">Solo quedan ${p.stock}. Baja la cantidad.</span>` : ''}</div>
                <form class="qty" data-do="change" data-id="${p.id}"><input type="number" name="quantity" value="${n}" min="1" max="${Math.max(1, Math.min(20, p.stock))}" aria-label="Cantidad de ${esc(p.name)}" required><button class="link">Cambiar</button></form>
                <form data-do="remove" data-id="${p.id}"><button class="link" aria-label="Quitar ${esc(p.name)}">Quitar</button></form><span class="amount">${euros(p.cents * n)}</span></li>`).join('')}</ul>
                <div class="checkout"><p class="total">Total <strong>${euros(total)}</strong></p>${lines.every(l => l.n <= l.p.stock) ? '<form data-do="checkout"><button>Confirmar pedido</button></form>' : ''}<p><a href="#laminas">Seguir mirando</a></p></div>` : '<p>Está vacío.</p><p><a href="#laminas">Ver las láminas</a></p>'}</div>`];
        },
        done(id) {
            const o = state.orders.find(x => x.id === Number(id));
            if (!o) return missing();
            return ['Pedido confirmado', 'pedidoFinalizado', `<div class="sheet"><h1>Pedido ${o.id} confirmado</h1><p>Lo tienes guardado en <a href="#pedidos">Mis pedidos</a>.</p><table><thead><tr><th>Lámina</th><th class="num">Unidades</th><th class="num">Importe</th></tr></thead><tbody>${o.lines.map(l => `<tr><td class="with-img">${thumb(find(l.id))}${esc(find(l.id).name)}</td><td class="num">${l.n}</td><td class="num">${euros(l.n * l.cents)}</td></tr>`).join('')}</tbody><tfoot><tr><th colspan="2">Total</th><td class="num"><strong>${euros(o.total)}</strong></td></tr></tfoot></table><p><a href="#inicio">Volver a la tienda</a></p></div>`];
        },
        orders() {
            return ['Mis pedidos', 'historialPedidos', `<div class="sheet"><h1>Mis pedidos</h1>${state.orders.length ? `<ul class="orders">${[...state.orders].reverse().map(o => `<li${o.off ? ' class="cancelled"' : ''}><div><h2>Pedido ${o.id}</h2><p>${esc(o.date)}</p></div><ul>${o.lines.map(l => `<li>${thumb(find(l.id))}${l.n} × ${esc(find(l.id).name)}</li>`).join('')}</ul><p class="amount">${euros(o.total)}</p>${o.off ? '<p>Anulado</p>' : `<form data-do="cancel" data-id="${o.id}"><button class="link" aria-label="Anular el pedido ${o.id}">Anular</button></form>`}</li>`).join('')}</ul>` : '<p>Todavía no has hecho ninguno. <a href="#laminas">Ver las láminas</a></p>'}</div>`];
        },
        admin() {
            return ['Productos', 'productsAdmin', `<div class="sheet title-row"><h1>Productos</h1><form data-do="reset"><button class="link">Volver a los datos del principio</button></form></div><div class="sheet"><table class="admin"><thead><tr><th>Producto</th><th class="num">Precio</th><th class="num">Existencias</th><th><span class="sr">Acciones</span></th></tr></thead><tbody>${state.products.map(p => `<tr><td class="with-img">${thumb(p)}${esc(p.name)}</td><td class="num">${euros(p.cents)}</td><td class="num${p.stock ? '' : ' empty'}">${p.stock}</td><td class="actions"><a href="#editar-${p.id}" aria-label="Editar ${esc(p.name)}">Editar</a></td></tr>`).join('')}</tbody></table></div>`];
        },
        edit(id) {
            const p = find(id);
            if (!p) return missing();
            return ['Editar producto', 'productForm', `<div class="narrow"><h1>Editar ${esc(p.name)}</h1><form data-do="edit" data-id="${p.id}"><label for="name">Nombre</label><input id="name" name="name" value="${esc(p.name)}" maxlength="150" required><label for="text">Descripción</label><textarea id="text" name="text" rows="5" required>${esc(p.text)}</textarea><label for="price">Precio en euros</label><input id="price" name="price" value="${(p.cents / 100).toFixed(2).replace('.', ',')}" inputmode="decimal" pattern="\\d{1,5}([.,]\\d{1,2})?" title="Por ejemplo, 24,50" required><label for="stock">Existencias</label><input type="number" id="stock" name="stock" value="${p.stock}" min="0" max="100000" required><button>Guardar cambios</button></form><p><a href="#productos">Volver a productos</a></p></div>`];
        },
    };
    const missing = () => ['No encontrada', 'mensaje', '<div class="narrow"><h1>Esta página no existe</h1><p><a href="#inicio">Volver a la tienda</a></p></div>'];

    const actions = {
        add(id, data) {
            const p = find(id), line = state.cart.find(l => l.id === p.id), n = Number(data.get('quantity')) + (line?.n || 0);
            if (n > p.stock) return say(`Solo quedan ${p.stock} unidades de ${p.name}.`, 'error'), null;
            if (n > 20) return say('El máximo son 20 unidades de cada lámina por pedido.', 'error'), null;
            line ? line.n = n : state.cart.push({ id: p.id, n });
            say('Añadido al carrito.');
            return 'carrito';
        },
        change(id, data) { state.cart.find(l => l.id === Number(id)).n = Number(data.get('quantity')); say('Cantidad actualizada.'); return null; },
        remove(id) { state.cart = state.cart.filter(l => l.id !== Number(id)); say('Lámina quitada del carrito.'); return null; },
        checkout() {
            const lines = state.cart.map(l => ({ id: l.id, n: l.n, cents: find(l.id).cents }));
            lines.forEach(l => { find(l.id).stock -= l.n; });
            const order = { id: state.orders.length + 1, lines, total: lines.reduce((s, l) => s + l.n * l.cents, 0), date: new Date().toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' }) };
            state.orders.push(order);
            state.cart = [];
            return 'confirmado-' + order.id;
        },
        cancel(id) { const o = state.orders.find(x => x.id === Number(id)); o.off = true; o.lines.forEach(l => { find(l.id).stock += l.n; }); say('Pedido anulado.'); return null; },
        edit(id, data) {
            Object.assign(find(id), { name: data.get('name').trim() || find(id).name, text: data.get('text'), cents: Math.round(parseFloat(data.get('price').replace(',', '.')) * 100), stock: Number(data.get('stock')) });
            say('Cambios guardados.');
            return 'productos';
        },
        reset() { state = { products: CATALOG.map(p => ({ ...p })), cart: [], orders: [] }; say('Datos del principio recuperados.'); return null; },
    };

    const routes = [[/^lamina-(\d+)$/, 'product'], [/^carrito$/, 'cart'], [/^confirmado-(\d+)$/, 'done'], [/^pedidos$/, 'orders'], [/^productos$/, 'admin'], [/^editar-(\d+)$/, 'edit']];
    let atHome = true;

    function fillHome() {
        const list = main.querySelector('.wall');
        list.querySelectorAll('.tile').forEach(t => t.remove());
        list.insertAdjacentHTML('beforeend', state.products.map((p, i) => tile(p, i === 0 || i === 3)).join(''));
    }

    function render(first = false) {
        const hash = location.hash.slice(1);
        const route = routes.find(([r]) => r.test(hash));
        const units = state.cart.reduce((s, l) => s + l.n, 0);
        nav.innerHTML = `<a href="#productos">Panel</a><a href="#pedidos">Mis pedidos</a><a class="cart" href="#carrito">Carrito${units ? ` <span class="count">${units}</span>` : ''}</a>`;
        if (!route) {
            if (!atHome) {
                document.body.className = 'page-mainView';
                main.innerHTML = HOME;
                window.startTrace();
            }
            atHome = true;
            fillHome();
            document.title = 'Láminas, tienda renovada';
            const target = hash && document.getElementById(hash);
            if (target) target.scrollIntoView({ behavior: 'instant' }); else if (!first) scrollTo({ top: 0, behavior: 'instant' });
            return;
        }
        atHome = false;
        const [title, name, html] = pages[route[1]](hash.match(route[0])[1]);
        document.querySelector('.top').classList.remove('back');
        document.body.className = 'page-' + name;
        document.title = title;
        main.innerHTML = (notice ? `<p class="flash ${notice.type}" role="status">${esc(notice.text)}</p>` : '') + html;
        notice = null;
        scrollTo({ top: 0, behavior: 'instant' });
        if (!first) main.focus({ preventScroll: true });
    }

    function change(work) {
        const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (document.startViewTransition && !calm) document.startViewTransition(work); else work();
    }

    document.addEventListener('click', (event) => {
        const link = event.target.closest('a');
        if (link?.classList.contains('brand')) { event.preventDefault(); location.hash = 'inicio'; }
        if (link?.getAttribute('href') === location.hash && !atHome) { event.preventDefault(); render(); }
        if (link?.getAttribute('href') === '#laminas' && atHome) { event.preventDefault(); document.getElementById('laminas').scrollIntoView(); }
    });
    addEventListener('hashchange', () => change(() => render()));
    main.addEventListener('submit', (event) => {
        event.preventDefault();
        const form = event.target, next = actions[form.dataset.do](form.dataset.id, new FormData(form));
        save();
        if (next) location.hash = next; else render();
    });
    main.addEventListener('change', (event) => {
        if (event.target.name !== 'wall') return;
        colour = event.target.value;
        main.querySelector('.stage').dataset.wall = colour;
    });
    render(true);
})();
