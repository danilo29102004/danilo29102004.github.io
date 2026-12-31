// Agenda inventada que se calcula en el navegador con la fecha de hoy: la muestra nunca se queda en un día antiguo.
// Sigue las mismas reglas que la aplicación (horario, festivos, margen de 2 horas, 30 días vista). Al recargar, lo que cambie el visitante se olvida.
window.Agenda = (() => {
    const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
    const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    const FESTIVOS = { '01-01': 'Año Nuevo', '01-06': 'Reyes', '02-28': 'Día de Andalucía', '05-01': 'Día del Trabajo', '08-15': 'Asunción', '10-12': 'Fiesta Nacional', '11-01': 'Todos los Santos', '12-06': 'Constitución', '12-08': 'Inmaculada', '12-25': 'Navidad' };
    const MECANICOS = [[1, 'Rocío'], [2, 'Andrés'], [3, 'Leo']];
    const SERVICIOS = [null, ['Reparar un pinchazo', 30, 12], ['Centrar una rueda', 60, 18], ['Ajustar los frenos', 30, 15], ['Purgar frenos hidráulicos', 60, 28], ['Ajustar el cambio', 30, 15], ['Cambiar cadena y piñones', 60, 24], ['Ajustar la dirección', 30, 14], ['Diagnóstico', 30, 0], ['Revisión completa', 120, 55]];
    const CLIENTES = [["Lucía Ferrer","Orbea de paseo verde"],["Hugo Marín","BTT Megamo negra"],["Nerea Campos","Plegable Brompton"],["Iván Robles","Gravel gris"],["Carmen Ortega","Eléctrica urbana"],["Pablo Senra","Carretera BH azul"],["Alba Quirós","BTT infantil roja"],["Samuel Prieto","Fixie blanca"],["Marta Luque","Eléctrica de carga"],["Óscar Benítez","Carretera Orbea negra"],["Julia Arias","Paseo holandesa"],["Rubén Salas","BTT doble suspensión"],["Elena Vidal","Gravel verde oliva"],["Diego Pardo","Urbana con cesta"],["Inés Calvo","Carretera burdeos"],["Mateo Rivas","BTT verde lima"],["Clara Núñez","Plegable naranja"],["Adrián Soto","Gravel azul noche"],["Sofía Lara","Eléctrica blanca"],["Bruno Gil","Carretera amarilla"],["Vera Montes","Paseo celeste"],["Tomás Rey","Tándem rojo"],["Olga Pineda","Urbana con sillita"],["Gael Romero","BTT de iniciación"]];
    const ESTADOS = { confirmada: 'Confirmada', en_taller: 'En el taller', lista: 'Lista para recoger', entregada: 'Entregada', no_vino: 'No vino', cancelada: 'Cancelada' };
    const ACCIONES = { en_taller: 'Recibir la bici', lista: 'Marcar como lista', entregada: 'Entregar la bici', no_vino: 'No ha venido', cancelada: 'Cancelar la cita' };
    const SIGUIENTES = { confirmada: ['en_taller', 'no_vino', 'cancelada'], en_taller: ['lista'], lista: ['entregada'] };

    // Las fechas van como texto, '2027-01-08' o '2027-01-08T09:30': se comparan y se ordenan solas.
    const dos = (n) => String(n).padStart(2, '0');
    const aDia = (f) => f.getFullYear() + '-' + dos(f.getMonth() + 1) + '-' + dos(f.getDate());
    const aTexto = (f) => aDia(f) + 'T' + dos(f.getHours()) + ':' + dos(f.getMinutes());
    const fecha = (dia) => new Date(dia.slice(0, 10) + 'T12:00');
    const mas = (dia, n) => { const f = fecha(dia); f.setDate(f.getDate() + n); return aDia(f); };
    const lunesDe = (dia) => mas(dia, -((fecha(dia).getDay() + 6) % 7));
    const enHoras = (h) => aTexto(new Date(Date.now() + h * 3600e3));
    const hoy = () => aDia(new Date());
    const ahora = () => aTexto(new Date());
    const sumarMin = (hora, m) => { const t = +hora.slice(0, 2) * 60 + +hora.slice(3) + m; return dos(Math.floor(t / 60)) + ':' + dos(t % 60); };
    const largo = (dia) => { const f = fecha(dia); return DIAS[f.getDay()] + ' ' + f.getDate() + ' de ' + MESES[f.getMonth()]; };
    const hora = (iso) => iso.slice(-5).replace(/^0/, '');
    const euros = (n) => (n ? n + ' €' : 'Gratis');
    const mayuscula = (t) => t[0].toUpperCase() + t.slice(1);
    const limpio = (t) => String(t).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    // Azar fijo: el mismo día y la misma hora dan siempre el mismo número, de 0 a 1.
    const azar = (texto) => { let h = 2166136261; for (const c of texto) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

    const festivo = (dia) => FESTIVOS[dia.slice(5)];
    const tramos = (dia) => { const d = fecha(dia).getDay(); return festivo(dia) || d === 0 ? [] : d === 6 ? [['10:00', '13:30']] : [['09:30', '13:30'], ['17:00', '20:00']]; };
    const inicios = (dia, min = 30) => { const r = []; for (const [abre, cierra] of tramos(dia)) for (let h = abre; sumarMin(h, min) <= cierra; h = sumarMin(h, 30)) r.push(h); return r; };
    const bloques = (h, min) => { const r = []; for (let m = 0; m < min; m += 30) r.push(sumarMin(h, m)); return r; };

    const porDia = {};
    const fin = (c) => c.dia + 'T' + sumarMin(c.hora, c.min);
    const activa = (c) => c.estado !== 'cancelada' && c.estado !== 'no_vino';
    const libre = (citas, mecanico, bs, salvo) => !citas.some((c) => c !== salvo && c.mecanico === mecanico && activa(c) && bloques(c.hora, c.min).some((b) => bs.includes(b)));
    const nueva = (dia, h, servicio, mecanico, datos) => ({ id: dia.replaceAll('-', '') + h.replace(':', '') + mecanico, dia, hora: h, servicio, nombreServicio: SERVICIOS[servicio][0], min: SERVICIOS[servicio][1], precio: SERVICIOS[servicio][2], mecanico, estado: 'confirmada', ...datos });
    const situar = (c) => { // El estado que tendría a esta hora.
        if (c.tocada || c.dia + 'T' + c.hora > ahora()) return;
        const final = new Date(fin(c));
        const horas = (Date.now() - final) / 3600e3;
        c.estado = horas < 0 ? 'en_taller' : horas < 3 || (horas < 72 && azar('recoger' + c.id) < .06) ? 'lista' : 'entregada';
    };
    const citasDe = (dia) => {
        if (!porDia[dia]) {
            const lejos = Math.max(0, Math.round((fecha(dia) - fecha(hoy())) / 864e5));
            const llenar = lejos > 30 ? 0 : Math.max(lejos > 12 ? 6 : 14, 70 - 8 * lejos) / 100; // Hoy casi lleno, y cada vez más libre.
            const citas = porDia[dia] = [];
            for (const h of inicios(dia)) for (const [m] of MECANICOS) {
                const clave = dia + h + m;
                const s = 1 + Math.floor(azar('servicio' + clave) * 9);
                if (azar('hay' + clave) >= llenar || !inicios(dia, SERVICIOS[s][1]).includes(h) || !libre(citas, m, bloques(h, SERVICIOS[s][1]))) continue;
                const n = (Math.floor(fecha(dia) / 864e5) * 7 + citas.length) % CLIENTES.length;
                citas.push(nueva(dia, h, s, m, { nombre: CLIENTES[n][0], bici: CLIENTES[n][1], telefono: '600000' + String(n).padStart(3, '0'), correo: '', notas: '' }));
            }
        }
        porDia[dia].forEach(situar);
        return porDia[dia].filter(activa).sort((a, b) => (a.hora + a.mecanico).localeCompare(b.hora + b.mecanico));
    };
    const rango = (desde, hasta) => { const r = []; for (let n = desde; n <= hasta; n++) r.push(...citasDe(mas(hoy(), n))); return r; };
    const buscarId = (id) => { const dia = id.slice(0, 4) + '-' + id.slice(4, 6) + '-' + id.slice(6, 8); citasDe(dia); return Object.values(porDia).flat().find((c) => c.id === id); };
    const huecos = (servicio, dia) => {
        if (dia > mas(hoy(), 30)) return [];
        const min = SERVICIOS[servicio][1], desde = enHoras(2), citas = citasDe(dia);
        return inicios(dia, min).filter((h) => dia + 'T' + h >= desde && MECANICOS.some(([m]) => libre(citas, m, bloques(h, min))));
    };
    const primerHueco = (servicio) => { for (let n = 0; n <= 30; n++) { const d = mas(hoy(), n), h = huecos(servicio, d); if (h.length) return d + 'T' + h[0]; } return null; };
    const proximoDiaAbierto = () => { let d = hoy(); while (!inicios(d).length) d = mas(d, 1); return d; };
    /** Coloca una cita nueva o mueve una que ya está. Devuelve el motivo si no se puede. */
    const colocar = (datos, servicio, iso, mecanico, cita) => {
        const dia = iso.slice(0, 10), h = iso.slice(11, 16), min = SERVICIOS[servicio]?.[1];
        if (!min) return 'Elige un servicio.';
        if (!inicios(dia, min).includes(h)) return 'A esa hora el taller está cerrado o no da tiempo a terminar.';
        const citas = citasDe(dia), bs = bloques(h, min);
        const libres = MECANICOS.map(([m]) => m).filter((m) => (!mecanico || m === mecanico) && libre(citas, m, bs, cita));
        if (!libres.length) return mecanico ? MECANICOS[mecanico - 1][1] + ' ya tiene una bici a esa hora.' : 'Esa hora ya está cogida.';
        const carga = (m) => citas.filter((c) => c.mecanico === m).length;
        libres.sort((a, b) => carga(a) - carga(b));
        const c = nueva(dia, h, servicio, libres[0], { ...datos, tocada: true });
        if (cita) { porDia[cita.dia] = porDia[cita.dia].filter((x) => x !== cita); c.id = cita.id; } else c.id += '9';
        porDia[dia].push(c);
        return c;
    };

    // --- Páginas. Mismo HTML que las plantillas de la aplicación. ---
    const calendario = (servicio, q) => {
        const pagina = Math.max(0, Math.min(2, +q.get('pagina') || 0));
        const primero = mas(lunesDe(hoy()), 14 * pagina);
        const dias = Array.from({ length: 14 }, (_, i) => mas(primero, i)).map((d) => [d, huecos(servicio, d)]);
        const elegido = (dias.find(([d]) => d === q.get('dia')) || dias.find(([, h]) => h.length) || [])[0];
        const horas = elegido ? dias.find(([d]) => d === elegido)[1] : [];
        const url = (x) => '/cita/' + servicio + '?' + x;
        const lista = (nombre, hs) => (hs.length ? '<h3>' + nombre + '</h3><ul>' + hs.map((h) => '<li><a rel="nofollow" href="/cita/' + servicio + '/' + elegido + 'T' + h + '">' + hora(h) + '</a></li>').join('') + '</ul>' : '');
        return '<h1>Elige la hora</h1><p class="periodo">Del ' + largo(primero) + ' al ' + largo(dias[13][0]) + '</p><div class="calendario">'
            + ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'].map((d) => '<span class="semana" aria-hidden="true">' + d + '</span>').join('')
            + dias.map(([d, h]) => { const n = h.length, t = n === 1 ? 'libre' : 'libres', num = '<b>' + fecha(d).getDate() + '</b>';
                return n ? '<a href="' + url('dia=' + d + (pagina ? '&pagina=' + pagina : '')) + '#horas"' + (d === elegido ? ' aria-current="date"' : '') + ' aria-label="' + largo(d) + ', ' + n + (n === 1 ? ' hora libre' : ' horas libres') + '">' + num + '<small' + (n < 4 ? ' class="pocas"' : '') + '>' + n + ' ' + t + '</small></a>'
                    : '<span class="lleno" aria-label="' + largo(d) + ', sin horas">' + num + '<small>' + (d === hoy() ? 'hoy' : '') + '</small></span>'; }).join('')
            + '</div><p class="paginas">' + (pagina ? '<a href="' + url('pagina=' + (pagina - 1)) + '">Semanas anteriores</a> ' : '') + (pagina < 2 ? '<a href="' + url('pagina=' + (pagina + 1)) + '">Semanas siguientes</a>' : '')
            + '</p><section id="horas" class="horas">' + (elegido ? '<h2>' + mayuscula(largo(elegido)) + '</h2>' + lista('Por la mañana', horas.filter((h) => h < '14:00')) + lista('Por la tarde', horas.filter((h) => h >= '14:00')) : '<h2>No quedan horas en estas semanas</h2><p>Mira las siguientes o llámanos.</p>') + '</section>';
    };
    const botones = (c) => (SIGUIENTES[c.estado] ? '<form method="post" action="/panel/citas/' + c.id + '/estado" class="pasar">' + SIGUIENTES[c.estado].map((e, i) => '<button class="boton' + (i ? ' suave' : '') + '" name="estado" value="' + e + '">' + ACCIONES[e] + '</button>').join(' ') + '</form>' : '');
    const panel = (dia) => {
        const citas = citasDe(dia), lunes = lunesDe(dia), url = (d) => '/panel?dia=' + d;
        const uso = (d) => Math.min(100, Math.round(100 * citasDe(d).reduce((s, c) => s + c.min / 30, 0) / (inicios(d).length * 3)));
        const horas = [...new Set([...inicios(dia), ...citas.flatMap((c) => bloques(c.hora, c.min))])].sort();
        const filas = []; horas.forEach((h, i) => { if (i && sumarMin(horas[i - 1], 30) !== h) filas.push(null); filas.push(h); });
        const total = citas.reduce((s, c) => s + c.precio, 0);
        let html = '<section class="dia"><header><h1>' + mayuscula(largo(dia)) + '</h1><p>' + citas.length + (citas.length === 1 ? ' cita, ' : ' citas, ') + total + ' € de mano de obra</p><nav aria-label="Cambiar de día"><a href="' + url(mas(dia, -1)) + '" aria-label="Día anterior">‹</a> <a href="/panel"' + (dia === hoy() ? ' aria-current="date"' : '') + '>Hoy</a> <a href="' + url(mas(dia, 1)) + '" aria-label="Día siguiente">›</a></nav></header><ol class="semana">';
        for (let i = 0; i < 7; i++) { const d = mas(lunes, i), abre = inicios(d).length; if (!abre && i === 6 && d !== dia) continue; const u = abre ? uso(d) : 0;
            html += '<li><a href="' + url(d) + '"' + (d === dia ? ' aria-current="date"' : '') + '><span>' + DIAS[fecha(d).getDay()].slice(0, 3) + ' <b>' + fecha(d).getDate() + '</b></span>' + (abre ? '<span class="barra-uso" style="--uso: ' + u + '%"></span><small>' + u + ' % lleno</small>' : '<small>Cerrado</small>') + '</a></li>'; }
        html += '</ol>';
        if (festivo(dia)) html += '<p class="aviso">Cerrado: ' + festivo(dia) + '.</p>';
        if (filas.length) {
            html += '<div class="rejilla-caja"><div class="rejilla" style="--columnas: 3; grid-template-rows: auto' + filas.map((h) => (h ? ' var(--fila)' : ' 26px')).join('') + '">' + MECANICOS.map(([m, n]) => '<h2 style="grid-area: 1 / ' + (m + 1) + '">' + n + '</h2>').join('');
            filas.forEach((h, i) => { const f = i + 2, punto = h?.endsWith('00');
                html += h ? '<span class="hora" style="grid-area: ' + f + ' / 1">' + (punto || !i || filas[i - 1] === null ? h : '') + '</span>' + MECANICOS.map(([m, n]) => '<a class="libre' + (punto ? ' en-punto' : '') + '" style="grid-area: ' + f + ' / ' + (m + 1) + '" href="/panel/citas/nueva?inicio=' + dia + 'T' + h + '&mecanico=' + m + '" aria-label="Apuntar cita a las ' + h + ' con ' + n + '"></a>').join('') : '<span class="pausa" style="grid-area: ' + f + ' / 1 / auto / -1">Cerrado al mediodía</span>'; });
            html += citas.map((c) => '<a class="cita estado-' + c.estado + (c.min > 30 ? ' larga' : '') + '" style="grid-area: ' + (filas.indexOf(c.hora) + 2) + ' / ' + (c.mecanico + 1) + ' / span ' + c.min / 30 + '" href="/panel/citas/' + c.id + '"><strong>' + limpio(c.nombre) + '</strong><em>' + ESTADOS[c.estado] + '</em><span>' + c.nombreServicio + '</span>' + (c.min > 30 ? '<span>' + limpio(c.bici) + '</span>' : '') + '</a>').join('') + '</div></div>';
        } else if (!festivo(dia)) html += '<p class="aviso">El taller no abre este día.</p>';
        const dentro = rango(-6, 30).filter((c) => c.estado === 'en_taller' || c.estado === 'lista');
        return html + '</section><aside class="taller"><h2>En el taller ahora</h2>' + (dentro.map((c) => '<article class="estado-' + c.estado + '"><h3><a href="/panel/citas/' + c.id + '">' + limpio(c.bici) + '</a></h3><p>' + limpio(c.nombre) + ', ' + c.nombreServicio.toLowerCase() + '</p><p class="situacion">' + ESTADOS[c.estado] + (c.dia !== hoy() ? ', del ' + largo(c.dia) : '') + '</p>' + botones(c) + '</article>').join('') || '<p>No hay ninguna bici dentro. Cuando recibas una, saldrá aquí hasta que la entregues.</p>') + '</aside>';
    };
    const resultados = (texto) => {
        const plano = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
        const q = plano(texto.trim()), tel = q.replace(/[ .-]/g, '');
        const cs = q ? rango(-14, 30).filter((c) => plano(c.nombre + ' ' + c.bici).includes(q) || (/^\d+$/.test(tel) && c.telefono.includes(tel))).reverse().slice(0, 50) : [];
        return '<h1>' + (q ? 'Citas de «' + limpio(texto) + '»' : 'Buscar citas') + '</h1>' + (cs.length ? '<div class="tabla"><table><thead><tr><th>Día</th><th>Cliente</th><th>Bici</th><th>Servicio</th><th>Estado</th></tr></thead><tbody>' + cs.map((c) => '<tr><td>' + c.dia.split('-').reverse().join('/') + ', ' + hora(c.hora) + '</td><td><a href="/panel/citas/' + c.id + '">' + limpio(c.nombre) + '</a><br><small>' + limpio(c.telefono.replace(/^(\d{3})(\d{3})(\d{3})$/, '$1 $2 $3')) + '</small></td><td>' + limpio(c.bici) + '</td><td>' + c.nombreServicio + '</td><td>' + ESTADOS[c.estado] + '</td></tr>').join('') + '</tbody></table></div>' : '<p>' + (q ? 'No hay ninguna. Prueba con el teléfono o con parte del nombre.' : 'Escribe un nombre, un teléfono o una bici en el buscador de arriba.') + '</p>');
    };
    const festivosProximos = () => { const r = []; for (let n = 0; r.length < 3; n++) { const d = mas(hoy(), n); if (festivo(d)) r.push([festivo(d), d.split('-').reverse().join('/')]); } return r; };
    return { SERVICIOS, ESTADOS, largo, hora, euros, hoy, primerHueco, proximoDiaAbierto, colocar, buscarId, calendario, panel, botones, resultados, festivosProximos };
})();
