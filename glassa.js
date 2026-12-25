(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const corpo = document.body, scelta = $('#scelta'), menu = $('#menu'), tela = $('#colata');
  const calmo = matchMedia('(prefers-reduced-motion: reduce)');
  const COLORI = { torte: '#8f9a35', mignon: '#c02454', matrimoni: '#f4f1f0', panettoni: '#3d1c12' };
  let attuale = null, coda = null, inCorso = false;

  /* Mostra i dolci scelti e cambia colore a tutta la pagina */
  function mostra(nome, nuovo) {
    attuale = nome;
    corpo.dataset.glassa = nome;
    $('meta[name=theme-color]').content = COLORI[nome];
    $$('.dolci').forEach(d => {
      d.classList.toggle('attivo', d.id === nome);
      d.classList.toggle('nuovo', d.id === nome && !!nuovo);
    });
    $$('.scelta .gusti a').forEach(a => a.dataset.vai === nome ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
    const fila = $('#' + nome + ' .fila');
    if (fila) {
      const li = fila.children[1];
      fila.scrollLeft = li.offsetLeft - fila.offsetLeft + li.offsetWidth / 2 - fila.clientWidth / 2;
    }
  }

  /* La colata: glassa densa e lucida disegnata dalla scheda grafica */
  const V = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const F = `precision highp float;
  uniform vec2 R;uniform float T,S;uniform vec3 C;uniform vec4 G[9];
  float unisci(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
  float campo(vec2 q){
    float base=mix(-150.*S,R.y+190.*S,T*T*(1.6-.6*T));
    float d=q.y-base-sin(q.x/(170.*S)+1.)*26.*S*(1.-T);
    for(int i=0;i<9;i++){
      vec4 g=G[i];
      float punta=base+g.z*smoothstep(0.,.55,T);
      vec2 a=vec2(g.x,base-60.*S),b=vec2(g.x,max(punta,base-59.*S)),pa=q-a,ba=b-a;
      float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);
      d=unisci(d,length(pa-ba*h)-g.y*(.82+.28*h*h),64.*S);
    }
    return d;
  }
  float alto(vec2 q){
    float r=46.*S,d=campo(q),e=clamp(-d/r,0.,1.);
    float onda=sin(q.x/(95.*S)+q.y/(260.*S)+T*3.)*sin(q.y/(150.*S)-T*7.)*9.*S*(1.-smoothstep(.6,1.,T))*smoothstep(-170.*S,-90.*S,q.y-mix(-150.*S,R.y+190.*S,T*T*(1.6-.6*T)));
    return r*sqrt(max(0.,1.-(1.-e)*(1.-e)))+onda*e;
  }
  void main(){
    vec2 q=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y);
    float base=mix(-150.*S,R.y+190.*S,T*T*(1.6-.6*T));
    if(q.y>base+300.*S){gl_FragColor=vec4(0.);return;}
    if(q.y<base-170.*S){gl_FragColor=vec4(C,1.);return;}
    float d=campo(q),ombra=d>0.?.3*(1.-smoothstep(-6.*S,26.*S,campo(q-vec2(0.,12.*S)))):0.;
    float a=1.-smoothstep(-.8,.8,d);
    vec3 c=vec3(0.);
    if(a>0.){
      float u=1.5*S,h=alto(q);
      vec2 n=vec2(alto(q+vec2(u,0.))-h,alto(q+vec2(0.,u))-h)/u;
      vec3 N=normalize(vec3(-n,1.));
      float luce=dot(N.xy,normalize(vec2(-.5,-1.)));
      c=C*(1.+.22*luce);
      /* riflesso a finestra sul bordo gonfio, come sulla torta vera */
      float lobo=dot(N.xy,normalize(vec2(-.45,1.)));
      float f=smoothstep(.34,.42,lobo)*(1.-smoothstep(.56,.66,lobo));
      float lato=smoothstep(.45,.55,-N.x)*(1.-smoothstep(.68,.78,-N.x))*.35;
      float spezza=smoothstep(-.25,.5,sin(q.x/(58.*S)+sin(q.x/(133.*S))*2.));
      /* strisce di luce mentre scorre */
      float v=smoothstep(.055,.085,dot(N.xy,vec2(.5,-.85)))*(1.-smoothstep(.13,.2,length(N.xy)))*(1.-smoothstep(.6,.95,T))*.16;
      c=mix(c,vec3(1.,1.,.97),clamp(f*spezza*.85+lato*spezza+v,0.,.88));
    }
    float t=a+(1.-a)*ombra;
    gl_FragColor=vec4(clamp(c,0.,1.)*a,t);
  }`;
  let gl, U, gocce;
  function prepara() {
    if (gl !== undefined) return gl;
    gl = tela.getContext('webgl', { premultipliedAlpha: true, antialias: false }) || null;
    if (!gl) return null;
    const P = gl.createProgram();
    [[gl.VERTEX_SHADER, V], [gl.FRAGMENT_SHADER, F]].forEach(([t, s]) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(P, o); });
    gl.linkProgram(P);
    if (!gl.getProgramParameter(P, gl.LINK_STATUS)) { console.warn('Colata non disponibile'); return gl = null; }
    gl.useProgram(P);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const l = gl.getAttribLocation(P, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
    U = Object.fromEntries(['R', 'T', 'S', 'C', 'G'].map(n => [n, gl.getUniformLocation(P, n)]));
    tela.addEventListener('webglcontextlost', () => { gl = null; });
    return gl;
  }
  function disegna(t) { gl.uniform1f(U.T, t); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  function cola(colore, coperto) {
    if (calmo.matches || !prepara()) { coperto(); return; }
    inCorso = true;
    const s = Math.min(devicePixelRatio || 1, 1.25), w = innerWidth, h = innerHeight;
    tela.width = Math.round(w * s); tela.height = Math.round(h * s);
    gl.viewport(0, 0, tela.width, tela.height);
    const S = s * Math.min(1.25, Math.max(.72, w / 1100));
    gocce = [];
    for (let i = 0; i < 9; i++) {
      const largo = w < 700 ? 1.7 : 1; /* sul telefono meno gocce, piu tonde */
      const x = (.5 + ((i + .5 + (Math.random() - .5) * .5) / 9 - .5) * largo) * tela.width;
      gocce.push(x, (w < 700 ? 30 : 40 + Math.random() * 22) * S, (45 + Math.random() * 130) * S, 0);
    }
    gl.uniform2f(U.R, tela.width, tela.height); gl.uniform1f(U.S, S);
    gl.uniform3f(U.C, ...[1, 3, 5].map(i => parseInt(colore.substr(i, 2), 16) / 255));
    gl.uniform4fv(U.G, new Float32Array(gocce));
    disegna(0); tela.style.display = 'block';
    const inizio = performance.now(), durata = 600;
    (function passo(ora) {
      const t = Math.min(1, Math.max(0, (ora - inizio) / durata));
      disegna(t);
      if (t < 1) return requestAnimationFrame(passo);
      coperto();
      requestAnimationFrame(() => requestAnimationFrame(() => {
        tela.style.display = 'none'; inCorso = false;
        if (coda) { const c = coda; coda = null; vai(c); }
      }));
    })(inizio);
  }

  function vai(nome) {
    if (inCorso) { coda = nome; return; }
    const arrivo = () => {
      if (menu.open) menu.close();
      corpo.classList.add('scelto');
      mostra(nome, true);
      scrollTo(0, scelta.getBoundingClientRect().top + scrollY);
      $('#' + nome + ' h2').focus({ preventScroll: true });
      history.replaceState(null, '', '#' + nome);
    };
    /* con il menu aperto la tela deve stare nello strato piu alto */
    (menu.open ? menu : corpo).append(tela);
    cola(COLORI[nome], arrivo);
  }

  document.addEventListener('click', e => {
    const a = e.target.closest('[data-vai]');
    if (a && !e.metaKey && !e.ctrlKey) { e.preventDefault(); vai(a.dataset.vai); }
  });
  $('.apri').addEventListener('click', () => { menu.showModal(); corpo.style.overflow = 'hidden'; });
  $('.chiudi').addEventListener('click', () => menu.close());
  menu.addEventListener('close', () => { corpo.style.overflow = ''; });
  $('[data-chiudi]').addEventListener('click', () => menu.close());

  /* Trascinare le foto con il mouse */
  $$('.fila').forEach(f => {
    let x = null, da = 0;
    f.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button === 0) { x = e.clientX; da = f.scrollLeft; f.style.scrollSnapType = 'none'; f.setPointerCapture(e.pointerId); } });
    f.addEventListener('pointermove', e => { if (x !== null) f.scrollLeft = da - (e.clientX - x); });
    const fine = () => { if (x !== null) { x = null; f.style.scrollSnapType = ''; } };
    f.addEventListener('pointerup', fine); f.addEventListener('pointercancel', fine);
    f.addEventListener('dragstart', e => e.preventDefault());
    f.addEventListener('keydown', e => { const v = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (v) { e.preventDefault(); f.scrollBy({ left: v * f.clientWidth * .5, behavior: calmo.matches ? 'auto' : 'smooth' }); } });
  });

  /* La luce che scivola sulla glassa della torta */
  const luce = $('.lucido i'), ap = $('.apertura');
  if (!calmo.matches) {
    const L = () => ap.clientWidth, A = () => ap.clientHeight;
    luce.animate([
      { transform: `translate(${-L() * .1}px,${A() * .75}px) rotate(-14deg)`, opacity: 0 },
      { opacity: 1, offset: .35 },
      { transform: `translate(${L() * 1.05}px,${A() * .3}px) rotate(-14deg)`, opacity: 0 }
    ], { duration: 2200, delay: 500, easing: 'ease-in-out' });
    ap.addEventListener('pointermove', e => {
      const r = ap.getBoundingClientRect();
      luce.style.opacity = .85;
      luce.style.transform = `translate(${e.clientX - r.left}px,${e.clientY - r.top}px) rotate(-14deg)`;
    }, { passive: true });
    ap.addEventListener('pointerleave', () => { luce.style.opacity = 0; });
  }

  new IntersectionObserver(([e]) => corpo.classList.toggle('sulla-torta', e.isIntersecting), { rootMargin: '-35% 0px 0px' }).observe(ap);

  const h = location.hash.slice(1);
  corpo.classList.toggle('scelto', !!COLORI[h]);
  mostra(COLORI[h] ? h : 'torte');
  addEventListener('load', async () => {
    if (COLORI[h]) scrollTo(0, scelta.getBoundingClientRect().top + scrollY);
    /* le altre foto si caricano dopo, una alla volta, cosi sono pronte sotto la glassa */
    for (const img of $$('.dolci img[loading=lazy]')) {
      img.loading = 'eager';
      if (!img.complete) await new Promise(ok => { img.onload = img.onerror = ok; });
    }
  });
  addEventListener('hashchange', () => { const n = location.hash.slice(1); if (COLORI[n] && n !== attuale) vai(n); });
})();
