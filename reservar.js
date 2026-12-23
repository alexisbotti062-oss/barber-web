(function(){

	/* demo: los pedidos van a DemoAPI (js/demo-api.js), no a un servidor */
	var WHATSAPP = "5491171022849";
	var NEGOCIO = "The Barber";
	var DIRECCION = "Av. Valent\u00edn Vergara 3200";
	var $app = document.getElementById("app");
	var sel = { servicio: null, barbero: null, fecha: null, hora: null };
	var datos = { servicios: [], barberos: [] };

	var ICO_ATRAS = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M19 12H5M12 5l-7 7 7 7"/></svg>';

	function esc(s){
		return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){
			return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
		});
	}

	function pesos(n){ return "$" + (parseFloat(n) || 0).toLocaleString("es-AR", { maximumFractionDigits: 0 }); }

	function fechaLarga(iso){
		var p = iso.split("-");
		return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" });
	}

	function get(accion, params){ return DemoAPI.get(accion, params || {}); }

	function post(accion, campos){ return DemoAPI.post(accion, campos || {}); }

	function leer(r){
		return r.json().catch(function(){ return { ok: false, mensaje: "Respuesta inválida del servidor." }; }).then(function(j){
			if(!j.ok) throw new Error(j.mensaje || "No se pudo completar.");
			return j.datos;
		});
	}

	/* indicador de pasos de arriba */
	function pasos(n){
		document.querySelectorAll("#pasos li").forEach(function(li){
			var p = +li.dataset.p;
			li.classList.toggle("hecho", p < n);
			li.classList.toggle("actual", p == n);
			if(p == n) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
		});
	}

	/* resumen del costado: se completa a medida que se elige */
	function resumen(){

		function poner(id, txt, cap){
			var el = document.getElementById(id);
			if(!el) return;
			el.textContent = txt || "Sin elegir";
			el.classList.toggle("vacio-r", !txt);
			el.style.textTransform = (cap && txt) ? "capitalize" : "";
		}

		poner("rServicio", sel.servicio ? sel.servicio.nombre + " (" + sel.servicio.duracion + " min)" : "");
		poner("rBarbero", sel.barbero ? sel.barbero.nombre : "");
		poner("rDia", sel.fecha ? fechaLarga(sel.fecha) : "", true);
		poner("rHora", sel.hora ? sel.hora + " hs" : "");

		var p = document.getElementById("rPrecio");
		if(p) p.textContent = pesos(sel.servicio ? sel.servicio.precio : 0);
	}

	function pintar(html){
		$app.innerHTML = html;
		resumen();
		var f = $app.querySelector("h2");
		if(f){ f.setAttribute("tabindex", "-1"); f.focus({ preventScroll: true }); }
	}

	function subirArriba(){
		var pasosEl = document.getElementById("pasos");
		if(pasosEl && pasosEl.getBoundingClientRect().top < 0) pasosEl.scrollIntoView({ behavior: "smooth", block: "start" });
	}

	function aviso(msg){ return '<div class="aviso" role="alert">' + esc(msg) + "</div>"; }
	function inicial(n){ return (String(n || "?").trim()[0] || "?").toUpperCase(); }

	/*=============================================
	Tus turnos (23/12/2026)

	Para cancelar no hace falta guardar el link:
	  1. Cada turno reservado queda anotado en ESTE
	     celular (localStorage "misTurnos"). Al volver a
	     esta página aparecen arriba con "Cancelar".
	  2. "¿Ya tenés turno?": desde otro celular, se
	     buscan con celular + nombre (api mis-turnos).
	El link ?c= sigue existiendo como opción extra.
	=============================================*/

	function codigosGuardados(){
		try{ var c = JSON.parse(localStorage.getItem("misTurnos") || "[]"); return Array.isArray(c) ? c : []; }catch(e){ return []; }
	}

	function guardarCodigos(c){
		try{ localStorage.setItem("misTurnos", JSON.stringify(c.slice(-10))); }catch(e){}
	}

	function tarjetaTurno(t){
		var p = t.fecha.split("-"), dt = new Date(+p[0], +p[1] - 1, +p[2]);
		var cancelado = t.estado == "cancelled";
		return '<div class="mi-turno' + (cancelado ? " cancelado" : "") + '">'
			+ '<div class="fecha" aria-hidden="true"><small>' + dt.toLocaleDateString("es-AR", { weekday: "short" }).replace(".", "") + "</small><b>" + dt.getDate() + "</b><small>"
			+ dt.toLocaleDateString("es-AR", { month: "short" }).replace(".", "") + "</small></div>"
			+ '<div class="det"><b>' + esc(t.servicio) + " · " + esc(t.hora) + ' hs</b><span style="text-transform:capitalize">' + esc(fechaLarga(t.fecha)) + "</span><span> con " + esc(t.barbero) + "</span>"
			+ (t.estado == "pending" ? ' <span class="estado-t pending">Por confirmar</span>' : "") + "</div>"
			+ (cancelado ? '<span class="estado-t cancelled">Cancelado</span>' : '<button class="btn linea" data-cancelar="' + esc(t.codigo) + '">Cancelar</button>')
			+ "</div>";
	}

	function cancelarDesdeLista($cont, recargar){
		$cont.querySelectorAll("[data-cancelar]").forEach(function(b){
			b.onclick = function(){
				if(!confirm("¿Seguro que querés cancelar el turno? El horario queda libre para otra persona.")) return;
				b.disabled = true; b.textContent = "Cancelando…";
				/* el turno queda a la vista, marcado Cancelado (no desaparece sin explicación) */
				post("cancelar", { codigo: b.dataset.cancelar }).then(function(){
					var fila = b.closest(".mi-turno");
					fila.classList.add("cancelado");
					b.outerHTML = '<span class="estado-t cancelled">Cancelado</span>';
					guardarCodigos(codigosGuardados().filter(function(c){ return c != b.dataset.cancelar; }));
				})
					.catch(function(e){ b.disabled = false; b.textContent = "Cancelar"; $cont.insertAdjacentHTML("beforeend", aviso(e.message)); });
			};
		});
	}

	/* bloque "Tus próximos turnos" arriba del paso 1 (los anotados en este celular) */
	function mostrarGuardados(){

		var $c = document.getElementById("guardados");
		var cods = codigosGuardados();
		if(!$c || !cods.length) return;

		Promise.all(cods.map(function(c){ return get("consultar", { codigo: c }).catch(function(){ return null; }); })).then(function(lista){

			var hoy = new Date(); hoy.setHours(0, 0, 0, 0);
			var vigentes = lista.filter(function(t){
				if(!t || (t.estado != "pending" && t.estado != "confirmed")) return false;
				var p = t.fecha.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]) >= hoy;
			});

			/* se olvidan los que ya pasaron o se cancelaron */
			guardarCodigos(vigentes.map(function(t){ return t.codigo; }));

			if(!vigentes.length){ $c.innerHTML = ""; return; }

			$c.innerHTML = '<div class="mis-turnos"><h3>Tus próximos turnos</h3>' + vigentes.map(tarjetaTurno).join("") + "</div>";
			cancelarDesdeLista($c, mostrarGuardados);
		});
	}

	/* "¿Ya tenés turno?": buscar por celular + nombre */
	function buscarTurnos(){

		pasos(0);

		var guardado = {};
		try{ guardado = JSON.parse(localStorage.getItem("reservarDatos") || "{}"); }catch(e){}

		pintar("<h2>Ver o cancelar un turno</h2><p class=\"sub\">Poné el celular y el nombre con los que reservaste.</p>"
			+ '<form id="fBuscar" novalidate><div class="campos">'
			+ '<div class="campo"><label for="bTel">Celular</label><input id="bTel" type="tel" inputmode="tel" autocomplete="tel" placeholder="11 5555 1234" value="' + esc(guardado.telefono || "") + '"></div>'
			+ '<div class="campo"><label for="bNom">Nombre</label><input id="bNom" autocomplete="name" value="' + esc(guardado.nombre || "") + '"></div>'
			+ '</div><div id="bErr"></div>'
			+ '<div class="acciones"><button type="button" class="volver" id="atras">' + ICO_ATRAS + 'Reservar un turno</button><button type="submit" class="btn" id="bBtn">Buscar mis turnos</button></div></form>'
			+ '<div id="bRes" style="margin-top:2rem"></div>');

		document.getElementById("atras").onclick = pasoServicio;

		var buscar = function(){

			var tel = document.getElementById("bTel").value.trim(), nom = document.getElementById("bNom").value.trim();
			var $r = document.getElementById("bRes"), $e = document.getElementById("bErr"), $b = document.getElementById("bBtn");

			$e.innerHTML = "";
			if(tel.replace(/\D/g, "").length < 8){ $e.innerHTML = aviso("Cargá tu celular con código de área."); return; }
			if(nom.length < 2){ $e.innerHTML = aviso("Cargá tu nombre como lo pusiste al reservar."); return; }

			$b.disabled = true;
			$r.innerHTML = '<div class="cargando">Buscando…</div>';

			post("mis-turnos", { telefono: tel, nombre: nom }).then(function(lista){

				if(!lista.length){
					$r.innerHTML = '<div class="vacio">No encontramos turnos próximos con esos datos. Revisá que el celular y el nombre sean los mismos que usaste al reservar'
						+ (WHATSAPP ? ', o <a href="https://wa.me/' + WHATSAPP + '" target="_blank" rel="noopener">escribinos por WhatsApp</a>' : "") + ".</div>";
					return;
				}

				$r.innerHTML = '<div class="mis-turnos"><h3>Tus próximos turnos</h3>' + lista.map(tarjetaTurno).join("") + "</div>";
				cancelarDesdeLista($r, buscar);

			}).catch(function(e){ $r.innerHTML = aviso(e.message); }).finally(function(){ $b.disabled = false; });
		};

		document.getElementById("fBuscar").onsubmit = function(ev){ ev.preventDefault(); buscar(); };
	}

	/*========== 1. Servicio ==========*/

	/* la franja "¿Ya tenés turno?" va arriba de todo y bien visible (antes era un
	   texto chico debajo del título y no se encontraba, sobre todo en el celular) */
	var CAB_SERVICIO = '<div id="guardados"></div>'
		+ '<button type="button" class="ya-tengo" id="yaTengo">'
		+ '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="1"/><path d="M3 10h18M8 3v4M16 3v4M9 15l2 2 4-4"/></svg>'
		+ '<span class="t"><b>¿Ya tenés turno?</b><span class="s">Velo o cancelalo con tu celular y tu nombre.</span></span>'
		+ '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg></button>'
		+ '<h2>Elegí el servicio</h2><p class="sub">Precios finales. La duración es el tiempo en el sillón.</p>';

	function pasoServicio(){

		pasos(1);
		/* la lista de servicios se completa adentro de #servicios-lista, sin redibujar
		   todo: así no se pierde el bloque "Tus próximos turnos" que carga en paralelo */
		pintar(CAB_SERVICIO + '<div id="servicios-lista"><div class="cargando">Cargando servicios…</div></div>');
		document.getElementById("yaTengo").onclick = buscarTurnos;
		mostrarGuardados();

		get("servicios-web").then(function(lista){

			datos.servicios = lista;

			var $l = document.getElementById("servicios-lista");
			if(!$l) return;

			if(!lista.length){
				$l.innerHTML = '<div class="vacio">No hay servicios disponibles para reservar online. Comunicate con la barbería.</div>';
				return;
			}

			$l.innerHTML = '<div class="opciones">'
				+ lista.map(function(s){
					return '<button class="op' + (sel.servicio && sel.servicio.id == s.id ? " sel" : "") + '" data-id="' + s.id + '">'
						+ '<span class="nom">' + esc(s.nombre) + '</span><span class="precio">' + pesos(s.precio) + "</span>"
						+ '<span class="dur">' + s.duracion + " minutos</span>"
						+ (s.descripcion ? '<span class="desc">' + esc(s.descripcion) + "</span>" : "") + "</button>";
				}).join("") + "</div>";

			$l.querySelectorAll(".op").forEach(function(b){
				b.onclick = function(){
					var nuevo = datos.servicios.filter(function(s){ return s.id == b.dataset.id; })[0];
					if(!sel.servicio || sel.servicio.id != nuevo.id){ sel.barbero = null; sel.fecha = null; sel.hora = null; }
					sel.servicio = nuevo;
					subirArriba();
					pasoBarbero();
				};
			});

		}).catch(function(e){
			var $l = document.getElementById("servicios-lista");
			if($l) $l.innerHTML = aviso(e.message);
		});
	}

	/*========== 2. Barbero ==========*/

	function pasoBarbero(){

		pasos(2);
		pintar("<h2>¿Con quién?</h2><p class=\"sub\">Barberos que hacen " + esc(sel.servicio.nombre) + '.</p><div class="cargando">Cargando…</div>');

		get("barberos-web", { servicio: sel.servicio.id }).then(function(lista){

			datos.barberos = lista;

			/* con un solo barbero no hay nada que elegir */
			if(lista.length == 1){ sel.barbero = lista[0]; pasoDia(); return; }

			var ops = '<button class="op barbero cualquiera' + (sel.barbero && sel.barbero.id === 0 ? " sel" : "") + '" data-id="0"><span class="avatar" aria-hidden="true">'
				+ '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg></span>'
				+ '<span class="nom">El primero libre</span><span class="dur">Más horarios para elegir</span></button>'
				+ lista.map(function(b){
					return '<button class="op barbero' + (sel.barbero && sel.barbero.id == b.id ? " sel" : "") + '" data-id="' + b.id + '"><span class="avatar" aria-hidden="true">' + esc(inicial(b.nombre)) + "</span>"
						+ '<span class="nom">' + esc(b.nombre) + '</span><span class="dur">Barbero</span></button>';
				}).join("");

			pintar("<h2>¿Con quién?</h2><p class=\"sub\">Barberos que hacen " + esc(sel.servicio.nombre) + '.</p><div class="opciones">' + ops + "</div>"
				+ '<div class="acciones"><button class="volver" id="atras">' + ICO_ATRAS + "Cambiar servicio</button><span></span></div>");

			$app.querySelectorAll(".op").forEach(function(b){
				b.onclick = function(){
					var nuevo = b.dataset.id == "0" ? { id: 0, nombre: "El primero libre" } : datos.barberos.filter(function(x){ return x.id == b.dataset.id; })[0];
					if(!sel.barbero || sel.barbero.id != nuevo.id){ sel.fecha = null; sel.hora = null; }
					sel.barbero = nuevo;
					subirArriba();
					pasoDia();
				};
			});

			document.getElementById("atras").onclick = pasoServicio;

		}).catch(function(e){ pintar("<h2>No pudimos cargar los barberos</h2>" + aviso(e.message)); });
	}

	/*========== 3. Día y horario ==========*/

	function pasoDia(){

		pasos(3);

		var titulo = "<h2>Día y hora</h2><p class=\"sub\">" + esc(sel.servicio.nombre) + " con " + esc(sel.barbero.nombre) + ".</p>";

		pintar(titulo + '<div class="cargando">Buscando días libres…</div>');

		get("dias", { servicio: sel.servicio.id, barbero: sel.barbero.id }).then(function(dias){

			var hayAlguno = dias.some(function(d){ return d.libres > 0; });

			var chips = dias.map(function(d){
				var p = d.fecha.split("-");
				var dt = new Date(+p[0], +p[1] - 1, +p[2]);
				return '<button class="chip' + (d.fecha == sel.fecha ? " sel" : "") + '" data-f="' + d.fecha + '"' + (d.libres ? "" : " disabled") + ' aria-label="' + esc(fechaLarga(d.fecha)) + (d.libres ? "" : ", sin turnos") + '">'
					+ "<small>" + dt.toLocaleDateString("es-AR", { weekday: "short" }).replace(".", "") + "</small><b>" + dt.getDate() + "</b><small>"
					+ dt.toLocaleDateString("es-AR", { month: "short" }).replace(".", "") + "</small></button>";
			}).join("");

			pintar(titulo + (hayAlguno
					? '<div class="dias-cab"><h3>Elegí el día</h3><div class="dias-nav"><button type="button" id="dIzq" aria-label="Días anteriores"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 18l-6-6 6-6"/></svg></button>'
						+ '<button type="button" id="dDer" aria-label="Más días"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg></button></div></div>'
						+ '<div class="dias" id="dias">' + chips + '</div><div id="horas"></div>'
					: '<div class="vacio">No quedan turnos libres en los próximos días. Probá con otro barbero o escribinos.</div>')
				+ '<div class="acciones"><button class="volver" id="atras">' + ICO_ATRAS + 'Volver</button><button class="btn" id="seguir" disabled>Continuar</button></div>');

			document.getElementById("atras").onclick = (datos.barberos.length == 1) ? pasoServicio : pasoBarbero;
			document.getElementById("seguir").onclick = function(){ subirArriba(); pasoDatos(); };

			var $dias = document.getElementById("dias");
			if($dias){
				document.getElementById("dIzq").onclick = function(){ $dias.scrollBy({ left: -300, behavior: "smooth" }); };
				document.getElementById("dDer").onclick = function(){ $dias.scrollBy({ left: 300, behavior: "smooth" }); };
			}

			$app.querySelectorAll(".chip").forEach(function(c){
				c.onclick = function(){
					$app.querySelectorAll(".chip").forEach(function(x){ x.classList.remove("sel"); });
					c.classList.add("sel");
					if(sel.fecha != c.dataset.f) sel.hora = null;
					sel.fecha = c.dataset.f;
					resumen();
					cargarHoras();
				};
			});

			/* arranca en el día elegido antes, o en el primero con lugar */
			var primero = sel.fecha ? $app.querySelector('.chip[data-f="' + sel.fecha + '"]') : $app.querySelector(".chip:not([disabled])");
			if(!primero || primero.disabled) primero = $app.querySelector(".chip:not([disabled])");
			/* se mueve SOLO la fila de días (scrollLeft). scrollIntoView movía también
			   la página entera en el celular y se cortaba todo a la izquierda */
			if(primero){
				primero.click();
				if($dias) $dias.scrollLeft = Math.max(0, primero.offsetLeft - $dias.offsetLeft - 8);
			}

		}).catch(function(e){ pintar(titulo + aviso(e.message)); });
	}

	function cargarHoras(){

		var $h = document.getElementById("horas");
		var $s = document.getElementById("seguir");
		$s.disabled = true;
		$h.innerHTML = '<div class="cargando">Buscando horarios…</div>';

		/* todos: 1 trae también los horarios tomados, que se muestran tachados */
		get("horarios", { servicio: sel.servicio.id, barbero: sel.barbero.id, fecha: sel.fecha, todos: 1 }).then(function(lista){

			var libres = lista.filter(function(x){ return !x.ocupado; }).length;

			if(!libres){
				$h.innerHTML = '<div class="vacio">Ese día ya no quedan horarios' + (lista.length ? ": están todos reservados." : ".") + " Probá con otro día.</div>";
				return;
			}

			if(sel.hora && !lista.some(function(x){ return x.hora == sel.hora && !x.ocupado; })) sel.hora = null;

			$h.innerHTML = '<div class="horas-cab">Horarios del <span style="text-transform:capitalize">' + esc(fechaLarga(sel.fecha)) + '</span></div><div class="horas">'
				+ lista.map(function(x){
					if(x.ocupado) return '<button class="hora ocupada" disabled aria-label="' + x.hora + ', ya reservado" title="Ya reservado">' + x.hora + "</button>";
					return '<button class="hora' + (x.hora == sel.hora ? " sel" : "") + '" data-h="' + x.hora + '" aria-pressed="' + (x.hora == sel.hora) + '">' + x.hora + "</button>";
				}).join("") + "</div>"
				+ '<div class="leyenda"><span><i></i>Libre</span><span><i class="se"></i>Elegido</span><span><i class="oc"></i>Ya reservado</span></div>';

			$h.querySelectorAll(".hora:not(.ocupada)").forEach(function(b){
				b.onclick = function(){
					$h.querySelectorAll(".hora").forEach(function(x){ x.classList.remove("sel"); x.setAttribute("aria-pressed", "false"); });
					b.classList.add("sel"); b.setAttribute("aria-pressed", "true");
					sel.hora = b.dataset.h;
					resumen();
					$s.disabled = false;
					$s.scrollIntoView({ behavior: "smooth", block: "nearest" });
				};
			});

			$s.disabled = !sel.hora;

		}).catch(function(e){ $h.innerHTML = aviso(e.message); });
	}

	/*========== 4. Datos ==========*/

	function pasoDatos(){

		pasos(4);

		var guardado = {};
		try{ guardado = JSON.parse(localStorage.getItem("reservarDatos") || "{}"); }catch(e){}

		pintar("<h2>Tus datos</h2><p class=\"sub\">Para confirmarte el turno y avisarte si hay algún cambio.</p>"
			+ '<form id="form" novalidate><div class="campos">'
			+ '<div class="campo"><label for="fNombre">Nombre y apellido</label><input id="fNombre" autocomplete="name" required maxlength="150" value="' + esc(guardado.nombre || "") + '"></div>'
			+ '<div class="campo"><label for="fTel">Celular</label><input id="fTel" type="tel" inputmode="tel" autocomplete="tel" required placeholder="11 5555 1234" value="' + esc(guardado.telefono || "") + '">'
			+ '<span class="ayuda">Con código de área, sin 0 ni 15.</span></div>'
			+ '<div class="campo ancho"><label for="fEmail">Email <span class="opc">(opcional)</span></label><input id="fEmail" type="email" autocomplete="email" value="' + esc(guardado.email || "") + '"></div>'
			+ '<div class="campo ancho"><label for="fNotas">¿Algo que debamos saber? <span class="opc">(opcional)</span></label><textarea id="fNotas" rows="3" maxlength="500" placeholder="Ej: quiero dejarme la barba más larga"></textarea></div>'
			+ "</div>"
			+ '<div class="trampa" aria-hidden="true"><label for="fSitio">No completar</label><input id="fSitio" tabindex="-1" autocomplete="off"></div>'
			+ '<div id="err"></div>'
			+ '<div class="acciones"><button type="button" class="volver" id="atras">' + ICO_ATRAS + 'Cambiar horario</button><button type="submit" class="btn" id="confirmar">Confirmar turno</button></div>'
			+ "</form>");

		document.getElementById("atras").onclick = pasoDia;

		document.getElementById("form").onsubmit = function(ev){

			ev.preventDefault();

			var nombre = document.getElementById("fNombre").value.trim();
			var tel = document.getElementById("fTel").value.trim();
			var email = document.getElementById("fEmail").value.trim();
			var $err = document.getElementById("err");

			if(!nombre){ $err.innerHTML = aviso("Contanos tu nombre."); document.getElementById("fNombre").focus(); return; }
			if(tel.replace(/\D/g, "").length < 8){ $err.innerHTML = aviso("Cargá tu celular con código de área."); document.getElementById("fTel").focus(); return; }

			var $b = document.getElementById("confirmar");
			$b.disabled = true; $b.textContent = "Reservando…";

			try{ localStorage.setItem("reservarDatos", JSON.stringify({ nombre: nombre, telefono: tel, email: email })); }catch(e){}

			post("reservar", {
				servicio: sel.servicio.id, barbero: sel.barbero.id, fecha: sel.fecha, hora: sel.hora,
				nombre: nombre, telefono: tel, email: email, notas: document.getElementById("fNotas").value.trim(),
				sitio_web: document.getElementById("fSitio").value
			}).then(listo).catch(function(e){

				$b.disabled = false; $b.textContent = "Confirmar turno";
				$err.innerHTML = aviso(e.message);

				/* si se lo ganaron, volver a elegir horario */
				if(/disponible/i.test(e.message)){
					$err.innerHTML += '<div class="acciones"><span></span><button type="button" class="btn" id="otroHorario">Elegir otro horario</button></div>';
					document.getElementById("otroHorario").onclick = function(){ sel.hora = null; pasoDia(); };
				}
			});
		};
	}

	/*========== Confirmación ==========*/

	function linkCancelar(codigo){ return location.origin + location.pathname + "?c=" + codigo; }

	/* archivo .ics para agendar el turno en el calendario del celular */
	function linkCalendario(t, duracion){

		var p = t.fecha.split("-"), h = t.hora.split(":");
		var ini = new Date(+p[0], +p[1] - 1, +p[2], +h[0], +h[1]);
		var fin = new Date(ini.getTime() + (duracion || 30) * 60000);
		var f = function(d){ return d.getFullYear() + ("0" + (d.getMonth() + 1)).slice(-2) + ("0" + d.getDate()).slice(-2) + "T" + ("0" + d.getHours()).slice(-2) + ("0" + d.getMinutes()).slice(-2) + "00"; };
		var limpio = function(s){ return String(s || "").replace(/[\\,;]/g, " ").replace(/\n/g, " "); };

		var ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//" + limpio(NEGOCIO) + "//Turnos//ES", "BEGIN:VEVENT",
			"UID:" + t.codigo + "@turnos", "DTSTAMP:" + f(new Date()), "DTSTART:" + f(ini), "DTEND:" + f(fin),
			"SUMMARY:" + limpio(t.servicio + " en " + NEGOCIO), "DESCRIPTION:" + limpio("Con " + t.barbero + ". Para cancelar: " + linkCancelar(t.codigo)),
			(DIRECCION ? "LOCATION:" + limpio(DIRECCION) : ""), "END:VEVENT", "END:VCALENDAR"].filter(Boolean).join("\r\n");

		return "data:text/calendar;charset=utf-8," + encodeURIComponent(ics);
	}

	function ficha(t, conEstado){
		var estados = { pending: "Por confirmar", confirmed: "Confirmado", completed: "Realizado", noshow: "No asististe", cancelled: "Cancelado" };
		return '<div class="ficha">'
			+ (conEstado ? '<div><span>Estado</span><span><span class="estado-t ' + esc(t.estado) + '">' + esc(estados[t.estado] || t.estado) + "</span></span></div>" : "")
			+ "<div><span>Servicio</span><span>" + esc(t.servicio) + "</span></div>"
			+ "<div><span>Barbero</span><span>" + esc(t.barbero) + "</span></div>"
			+ '<div><span>Día</span><span style="text-transform:capitalize">' + esc(fechaLarga(t.fecha)) + "</span></div>"
			+ "<div><span>Hora</span><span>" + esc(t.hora) + " hs</span></div>"
			+ (t.precio ? "<div><span>Total</span><span>" + pesos(t.precio) + "</span></div>" : "")
			+ "</div>";
	}

	function listo(t){

		var pendiente = t.estado == "pending";
		var duracion = sel.servicio ? sel.servicio.duracion : 30;
		var msg = "Hola! Reservé un turno en " + NEGOCIO + ": " + t.servicio + " con " + t.barbero + ", el " + fechaLarga(t.fecha) + " a las " + t.hora + " hs.";

		document.querySelectorAll("#pasos li").forEach(function(li){ li.classList.add("hecho"); li.classList.remove("actual"); });
		subirArriba();

		/* queda anotado en este celular: al volver a la página aparece arriba para cancelarlo */
		var cods = codigosGuardados().filter(function(c){ return c != t.codigo; });
		cods.push(t.codigo);
		guardarCodigos(cods);

		pintar('<div class="listo-cab"><div class="tilde" aria-hidden="true"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>'
			+ "<div><h2>" + (pendiente ? "Reserva recibida" : "Turno confirmado") + "</h2>"
			+ '<p class="muted" style="margin-top:.4rem">' + (pendiente ? "La barbería te va a confirmar el turno por mensaje." : "Te esperamos. Llegá unos minutos antes.") + "</p></div></div>"
			+ ficha(t, false)
			+ '<div class="acciones">'
			+ '<a class="btn linea" href="' + linkCalendario(t, duracion) + '" download="turno.ics">Agregar a mi calendario</a>'
			+ (WHATSAPP ? '<a class="btn wa" href="https://wa.me/' + WHATSAPP + "?text=" + encodeURIComponent(msg) + '" target="_blank" rel="noopener">Avisar por WhatsApp</a>' : "")
			+ "</div>"
			+ '<div class="codigo"><p><b style="color:var(--hueso)">¿Necesitás cancelar?</b> No hace falta guardar nada: entrá de nuevo a Reservar turno desde este celular y vas a ver tu turno arriba, con el botón Cancelar. '
			+ "Desde otro celular, tocá «¿Ya tenés turno?» y buscalo con tu celular y tu nombre.</p>"
			+ '<details><summary class="muted" style="cursor:pointer;font-size:.9rem">También podés guardar el link directo a tu turno</summary>'
			+ '<div class="fila" style="margin-top:.6rem"><input id="lnk" readonly value="' + esc(linkCancelar(t.codigo)) + '" aria-label="Link de tu turno"><button class="btn linea" id="copiar" type="button">Copiar</button></div></details></div>'
			+ '<div class="acciones"><button class="volver" id="otro">Reservar otro turno</button><a class="volver" href="index.html">Volver al sitio</a></div>');

		document.getElementById("copiar").onclick = function(){
			var i = document.getElementById("lnk"), b = this;
			i.select();
			(navigator.clipboard ? navigator.clipboard.writeText(i.value) : Promise.reject()).catch(function(){ document.execCommand("copy"); })
				.finally(function(){ b.textContent = "Copiado"; setTimeout(function(){ b.textContent = "Copiar"; }, 1800); });
		};

		document.getElementById("otro").onclick = function(){ sel = { servicio: null, barbero: null, fecha: null, hora: null }; pasoServicio(); };
	}

	/*========== Ver / cancelar con ?c= ==========*/

	function verTurno(codigo){

		pintar('<h2>Tu turno</h2><div class="cargando">Buscando…</div>');

		get("consultar", { codigo: codigo }).then(function(t){

			var activo = t.estado == "pending" || t.estado == "confirmed";

			pintar("<h2>" + esc(t.nombre) + "</h2><p class=\"sub\">Estos son los datos de tu reserva.</p>" + ficha(t, true)
				+ '<div id="err"></div><div class="acciones"><a class="volver" href="' + location.pathname + '">' + ICO_ATRAS + "Reservar otro turno</a>"
				+ (activo ? '<button class="btn linea" id="cancelar">Cancelar turno</button>' : "") + "</div>");

			var $c = document.getElementById("cancelar");

			if($c) $c.onclick = function(){

				if(!confirm("¿Seguro que querés cancelar el turno? El horario queda libre para otra persona.")) return;

				$c.disabled = true;

				post("cancelar", { codigo: codigo }).then(function(){
					pintar('<div class="listo-cab"><div class="tilde cancel" aria-hidden="true"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></div>'
						+ '<div><h2>Turno cancelado</h2><p class="muted" style="margin-top:.4rem">Liberamos el horario. Gracias por avisar.</p></div></div>'
						+ '<div class="acciones"><a class="btn" href="' + location.pathname + '">Reservar otro turno</a><a class="volver" href="index.html">Volver al sitio</a></div>');
				}).catch(function(e){
					$c.disabled = false;
					document.getElementById("err").innerHTML = aviso(e.message)
						+ (WHATSAPP ? '<div class="acciones"><span></span><a class="btn wa" href="https://wa.me/' + WHATSAPP + '" target="_blank" rel="noopener">Escribir a la barbería</a></div>' : "");
				});
			};

		}).catch(function(e){ pintar("<h2>No encontramos el turno</h2>" + aviso(e.message) + '<div class="acciones"><a class="btn" href="' + location.pathname + '">Reservar un turno</a></div>'); });
	}

	/* botón "Mis turnos" del encabezado: lleva al buscador desde cualquier paso */
	var $mt = document.getElementById("misTurnosTop");
	if($mt) $mt.onclick = function(){ buscarTurnos(); window.scrollTo({ top: 0, behavior: "smooth" }); };

	var codigo = new URLSearchParams(location.search).get("c");

	if(codigo) verTurno(codigo);
	else pasoServicio();

})();
