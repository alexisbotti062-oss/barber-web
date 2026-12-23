(function(){

	/* encabezado: se vuelve sólido al bajar */
	var top = document.getElementById("top");
	function alBajar(){ top.classList.toggle("solida", window.scrollY > 40); }
	window.addEventListener("scroll", alBajar, { passive: true }); alBajar();

	/* menú en celular */
	var btn = document.getElementById("menuBtn"), nav = document.getElementById("nav");
	btn.addEventListener("click", function(){
		var abierto = nav.classList.toggle("abierto");
		btn.setAttribute("aria-expanded", abierto ? "true" : "false");
		top.classList.add("solida");
	});
	nav.addEventListener("click", function(e){ if(e.target.tagName == "A"){ nav.classList.remove("abierto"); btn.setAttribute("aria-expanded", "false"); } });

	/* carrusel de portada: pasa solo cada 6 s, se frena con el mouse encima o
	   con el foco adentro, y no se mueve solo si el sistema pide menos movimiento */
	var slides = document.querySelectorAll(".slide"), puntos = document.querySelectorAll(".puntos button");
	if(slides.length > 1){

		var i = 0, timer = null, quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
		var hero = document.getElementById("inicio");

		function ir(n){
			slides[i].classList.remove("on"); slides[i].setAttribute("aria-hidden", "true"); puntos[i].classList.remove("on");
			i = (n + slides.length) % slides.length;
			slides[i].classList.add("on"); slides[i].setAttribute("aria-hidden", "false"); puntos[i].classList.add("on");
		}
		function arrancar(){ if(!quieto){ clearInterval(timer); timer = setInterval(function(){ ir(i + 1); }, 6000); } }
		function parar(){ clearInterval(timer); }

		document.getElementById("slPrev").addEventListener("click", function(){ ir(i - 1); arrancar(); });
		document.getElementById("slNext").addEventListener("click", function(){ ir(i + 1); arrancar(); });
		puntos.forEach(function(p){ p.addEventListener("click", function(){ ir(+p.dataset.i); arrancar(); }); });
		hero.addEventListener("mouseenter", parar); hero.addEventListener("mouseleave", arrancar);
		hero.addEventListener("focusin", parar); hero.addEventListener("focusout", arrancar);
		arrancar();
	}

	/* mapa del pie: se carga cuando el visitante se acerca (600 px antes). Propio y
	   no loading="lazy": en algunos navegadores el lazy del iframe no se disparaba
	   y el mapa quedaba en blanco. Sin IntersectionObserver, carga directo. */
	var mapa = document.querySelector(".mapa iframe[data-src]");
	if(mapa){
		var cargarMapa = function(){ if(!mapa.src) mapa.src = mapa.getAttribute("data-src"); };
		if("IntersectionObserver" in window){
			var obs = new IntersectionObserver(function(e){ if(e[0].isIntersecting){ cargarMapa(); obs.disconnect(); } }, { rootMargin: "600px 0px" });
			obs.observe(mapa);
		}else{
			cargarMapa();
		}
	}

	/* visor de la galería */
	var visor = document.getElementById("visor");
	if(visor && visor.showModal){

		var fotos = Array.prototype.map.call(document.querySelectorAll(".galeria button"), function(b){
			var img = b.querySelector("img"); return { src: img.getAttribute("src"), txt: img.getAttribute("alt") };
		});
		var actual = 0, vImg = document.getElementById("vImg"), vTxt = document.getElementById("vTxt");

		function mostrar(n){
			actual = (n + fotos.length) % fotos.length;
			vImg.src = fotos[actual].src; vImg.alt = fotos[actual].txt; vTxt.textContent = fotos[actual].txt;
		}

		document.querySelectorAll(".galeria button").forEach(function(b){
			b.addEventListener("click", function(){ mostrar(+b.dataset.i); visor.showModal(); });
		});
		document.getElementById("vCerrar").addEventListener("click", function(){ visor.close(); });
		document.getElementById("vPrev").addEventListener("click", function(){ mostrar(actual - 1); });
		document.getElementById("vNext").addEventListener("click", function(){ mostrar(actual + 1); });
		visor.addEventListener("click", function(e){ if(e.target === visor || e.target.classList.contains("visor-in")) visor.close(); });
		visor.addEventListener("keydown", function(e){
			if(e.key == "ArrowLeft") mostrar(actual - 1);
			if(e.key == "ArrowRight") mostrar(actual + 1);
		});
		if(fotos.length < 2){ document.getElementById("vPrev").style.display = "none"; document.getElementById("vNext").style.display = "none"; }
	}

})();
