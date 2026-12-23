/*
	Simulador de la API de reservas (solo para la demo).

	En el sistema real la página de reserva habla con un servidor (PHP + MySQL)
	que calcula los horarios libres y guarda los turnos. Acá todo pasa en el
	navegador con las mismas reglas:
	  - horario semanal del local, con corte del mediodía y días cerrados
	  - duración de cada servicio y turnos cada 30 minutos
	  - no se puede reservar con menos de 1 hora de anticipación
	  - algunos horarios aparecen ocupados (fijos para cada día, para mostrar los tachados)
	Los turnos de prueba se guardan en este navegador (localStorage) para poder
	verlos y cancelarlos desde "Mis turnos". No se envía nada a ningún lado.
*/
(function(){

	var D = window.DEMO;
	var CLAVE = "demoTurnosTheBarber";

	function aMin(h){ if(!h) return null; var p = h.split(":"); return (+p[0]) * 60 + (+p[1]); }
	function aHora(m){ return ("0" + Math.floor(m / 60)).slice(-2) + ":" + ("0" + (m % 60)).slice(-2); }
	function iso(d){ return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
	function fechaDe(s){ var p = s.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
	function soloDigitos(s){ return String(s || "").replace(/\D/g, ""); }
	function normal(s){ return String(s || "").toLowerCase().trim().replace(/\s+/g, " ").normalize("NFD").replace(/[̀-ͯ]/g, ""); }

	function turnos(){ try{ return JSON.parse(localStorage.getItem(CLAVE) || "[]"); }catch(e){ return []; } }
	function guardar(t){ try{ localStorage.setItem(CLAVE, JSON.stringify(t)); }catch(e){} }

	function servicio(id){ return D.servicios.filter(function(s){ return s.id == id; })[0]; }
	function barbero(id){ return D.barberos.filter(function(b){ return b.id == id; })[0]; }

	/* horario del día (1 = lunes ... 7 = domingo) o null si está cerrado */
	function horarioDel(fecha){
		var n = fechaDe(fecha).getDay() || 7;
		var h = D.horario[n] || D.horario[String(n)];
		if(!h || +h.libre === 1 || !h.desde) return null;
		return { desde: aMin(h.desde), hasta: aMin(h.hasta), ad: aMin(h.almuerzo_desde), ah: aMin(h.almuerzo_hasta) };
	}

	/* ocupados "de mentira" pero siempre iguales para el mismo día, barbero y hora */
	function ocupadoFijo(fecha, idBarbero, min){
		var s = fecha + "|" + idBarbero + "|" + min, h = 0;
		for(var i = 0; i < s.length; i++){ h = (h * 31 + s.charCodeAt(i)) >>> 0; }
		return (h % 100) < 28;
	}

	function pisaTurnoGuardado(fecha, idBarbero, ini, fin){
		return turnos().some(function(t){
			if(t.fecha != fecha || t.idBarbero != idBarbero || t.estado == "cancelled") return false;
			var a = aMin(t.hora), b = a + t.duracion;
			return ini < b && fin > a;
		});
	}

	function libres(idServicio, idBarbero, fecha, conOcupados){

		var s = servicio(idServicio), h = horarioDel(fecha);
		if(!s || !h) return [];

		var hoy = iso(new Date());
		if(fecha < hoy) return [];

		var ahora = new Date(), minimo = (fecha == hoy) ? ahora.getHours() * 60 + ahora.getMinutes() + D.anticipacionHoras * 60 : -1;
		var bs = (+idBarbero > 0) ? [barbero(idBarbero)] : D.barberos;
		var mapa = {};

		bs.forEach(function(b){
			for(var t = h.desde; t + s.duracion <= h.hasta; t += D.paso){
				if(t < minimo) continue;
				var fin = t + s.duracion;
				if(h.ad !== null && h.ah !== null && t < h.ah && fin > h.ad) continue;   /* corte del mediodía */
				var k = aHora(t);
				if(!mapa[k]) mapa[k] = [];
				if(!ocupadoFijo(fecha, b.id, t) && !pisaTurnoGuardado(fecha, b.id, t, fin)) mapa[k].push(b.id);
			}
		});

		return Object.keys(mapa).sort().filter(function(k){ return conOcupados || mapa[k].length; }).map(function(k){
			var fila = { hora: k, barberos: mapa[k] };
			if(conOcupados) fila.ocupado = !mapa[k].length;
			return fila;
		});
	}

	function ficha(t){
		return { codigo: t.codigo, estado: t.estado, fecha: t.fecha, hora: t.hora, servicio: t.servicio, barbero: t.barbero, nombre: t.nombre, precio: t.precio };
	}

	function porCodigo(c){ return turnos().filter(function(t){ return t.codigo == c; })[0]; }

	function demora(v){ return new Promise(function(ok){ setTimeout(function(){ ok(v); }, 250); }); }
	function error(m){ return new Promise(function(ok, no){ setTimeout(function(){ no(new Error(m)); }, 250); }); }

	var acciones = {

		"servicios-web": function(){ return D.servicios; },

		"barberos-web": function(){ return D.barberos; },

		"dias": function(p){
			var out = [], hoy = new Date();
			for(var i = 0; i <= D.diasMaximo; i++){
				var d = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + i), f = iso(d);
				out.push({ fecha: f, libres: libres(p.servicio, p.barbero, f, false).length });
			}
			return out;
		},

		"horarios": function(p){ return libres(p.servicio, p.barbero, p.fecha, !!p.todos); },

		"reservar": function(p){
			if(!p.nombre || !String(p.nombre).trim()) throw new Error("Falta el nombre.");
			if(soloDigitos(p.telefono).length < 8) throw new Error("Cargá un teléfono válido (con código de área).");
			var disp = libres(p.servicio, p.barbero, p.fecha, false).filter(function(x){ return x.hora == p.hora; })[0];
			if(!disp) throw new Error("Ese horario ya no está disponible. Elegí otro.");
			var s = servicio(p.servicio), b = barbero(disp.barberos[0]);
			var t = { codigo: Math.random().toString(16).slice(2, 12) + Date.now().toString(16).slice(-10), estado: "confirmed",
				fecha: p.fecha, hora: p.hora, idServicio: s.id, servicio: s.nombre, duracion: s.duracion, precio: s.precio,
				idBarbero: b.id, barbero: b.nombre, nombre: String(p.nombre).trim(), telefono: soloDigitos(p.telefono) };
			var todos = turnos(); todos.push(t); guardar(todos);
			return ficha(t);
		},

		"consultar": function(p){ var t = porCodigo(p.codigo); if(!t) throw new Error("No encontramos ese turno."); return ficha(t); },

		"cancelar": function(p){
			var todos = turnos(), t = todos.filter(function(x){ return x.codigo == p.codigo; })[0];
			if(!t) throw new Error("No encontramos ese turno.");
			var cuando = fechaDe(t.fecha); var hh = t.hora.split(":"); cuando.setHours(+hh[0], +hh[1]);
			if(cuando - new Date() < D.cancelarHoras * 3600000) throw new Error("Faltan menos de " + D.cancelarHoras + " hora(s) para el turno: para cancelar comunicate con la barbería.");
			t.estado = "cancelled"; guardar(todos);
			return ficha(t);
		},

		"mis-turnos": function(p){
			var tel = soloDigitos(p.telefono), nom = normal(p.nombre), hoy = iso(new Date());
			if(tel.length < 8) throw new Error("Cargá tu celular con código de área.");
			if(nom.length < 2) throw new Error("Cargá tu nombre como lo pusiste al reservar.");
			return turnos().filter(function(t){
				var n = normal(t.nombre);
				return t.telefono == tel && t.fecha >= hoy && t.estado != "cancelled" && (n.indexOf(nom) > -1 || nom.indexOf(n) > -1);
			}).map(ficha);
		}
	};

	function llamar(accion, p){
		if(!acciones[accion]) return error("Acción no disponible en la demo.");
		try{ return demora(acciones[accion](p)); }catch(e){ return error(e.message); }
	}

	window.DemoAPI = { get: llamar, post: llamar };
})();
