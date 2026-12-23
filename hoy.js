/*
	En el sistema real el servidor marca el día de hoy en los horarios y calcula
	"Abierto ahora / Cerrado". En la demo estática lo hace el navegador con la
	hora de quien la mira, así no queda fijo el día en que se exportó.
*/
(function(){

	var H = window.DEMO.horario;
	var DIAS = ["", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

	function aMin(h){ if(!h) return null; var p = h.split(":"); return (+p[0]) * 60 + (+p[1]); }
	function dia(n){ var d = H[n] || H[String(n)]; return (d && +d.libre !== 1 && d.desde) ? d : null; }

	var ahora = new Date();
	var hoy = ahora.getDay() || 7;
	var min = ahora.getHours() * 60 + ahora.getMinutes();

	/* tabla de horarios: marcar la fila de hoy */
	document.querySelectorAll(".horario tr").forEach(function(tr){
		var th = tr.querySelector("th");
		tr.classList.toggle("hoy", !!th && th.textContent.trim() == DIAS[hoy]);
	});

	/* horario resumido del pie: marcar el grupo que incluye hoy */
	document.querySelectorAll(".resumen > div").forEach(function(g){
		var dt = g.querySelector("dt"), txt = dt ? dt.textContent.trim() : "", incluye = false;
		var partes = txt.split(/ a | y /).map(function(s){ return s.trim().toLowerCase(); });
		var ini = DIAS.map(function(d){ return d.toLowerCase(); }).indexOf(partes[0]);
		var fin = partes[1] ? DIAS.map(function(d){ return d.toLowerCase(); }).indexOf(partes[1]) : ini;
		if(ini > 0) incluye = hoy >= ini && hoy <= fin;
		g.classList.toggle("hoy", incluye);
	});

	/* "Abierto ahora" / "Cerrado, abre ..." */
	var texto = null, abierto = false, d = dia(hoy);

	if(d){
		var a = aMin(d.desde), b = aMin(d.hasta), ad = aMin(d.almuerzo_desde), ah = aMin(d.almuerzo_hasta);
		var enCorte = ad !== null && ah !== null && min >= ad && min < ah;
		if(min >= a && min < b && !enCorte){ abierto = true; texto = "Abierto ahora, hasta las " + ((ad !== null && min < ad) ? d.almuerzo_desde : d.hasta); }
		else if(min < a) texto = "Cerrado, abre hoy a las " + d.desde;
		else if(enCorte) texto = "Cerrado al mediodía, vuelve a las " + d.almuerzo_hasta;
	}

	if(!texto){
		for(var k = 1; k <= 7; k++){
			var n = ((hoy - 1 + k) % 7) + 1, p = dia(n);
			if(p){ texto = "Cerrado, abre " + (k == 1 ? "mañana" : "el " + DIAS[n].toLowerCase()) + " a las " + p.desde; break; }
		}
	}

	document.querySelectorAll(".estado").forEach(function(el){
		if(!texto){ el.style.display = "none"; return; }
		el.classList.toggle("abierto", abierto);
		el.classList.toggle("cerrado", !abierto);
		el.innerHTML = '<span class="punto" aria-hidden="true"></span>';
		el.appendChild(document.createTextNode(texto));
	});
})();
