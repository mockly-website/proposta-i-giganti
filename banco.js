(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const corpo = document.body, scelta = $('#scelta'), menu = $('#menu'), tela = $('#colata');
  const calmo = matchMedia('(prefers-reduced-motion: reduce)');
  const DOLCI = ['torte', 'mignon', 'matrimoni', 'panettoni'];
  let attuale = null;

  /* Mostra i dolci scelti: arrivano dal lato in cui stanno nella fila dei nomi */
  function mostra(nome, nuovo) {
    scelta.style.setProperty('--verso', DOLCI.indexOf(nome) < DOLCI.indexOf(attuale) ? -1 : 1);
    attuale = nome;
    $$('.dolci').forEach(d => {
      d.classList.toggle('attivo', d.id === nome);
      d.classList.remove('nuovo');
    });
    $$('.scelta .gusti a').forEach(a => a.dataset.vai === nome ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
    if (nuovo) { const d = $('#' + nome); void d.offsetWidth; d.classList.add('nuovo'); }
    const fila = $('#' + nome + ' .fila');
    if (fila) {
      const li = fila.children[1];
      fila.scrollLeft = li.offsetLeft - fila.offsetLeft + li.offsetWidth / 2 - fila.clientWidth / 2;
    }
  }

  /* La glassa: un nastro denso e lucido che scende. Sopra il nastro c'e' gia' la pagina nuova, sotto ancora la vecchia */
  const V = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const F = `precision highp float;
  uniform vec2 R;uniform float T,S,B,A;uniform vec3 C;uniform vec4 G[11];
  /* distanza da una goccia: stretta in alto, tonda in punta */
  float goccia(vec2 q,vec2 a,vec2 b,float r1,float r2){
    vec2 pa=q-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);
    float r=mix(r1,r2,smoothstep(0.,1.,h));vec2 v=pa-ba*h;
    return (dot(v,v)-r*r)/(2.*r); /* quadratica: nessuna piega al centro */
  }
  /* tutte le parti si fondono insieme, senza giunte */
  float campo(vec2 q){
    float k=15.*S,x=q.x/S,s;
    float fronte=B+(sin(x/173.+G[0].w*6.)*15.+sin(x/71.+G[1].w*6.)*6.)*S;
    s=exp(-(q.y-fronte)/k);
    for(int i=0;i<11;i++){
      vec4 g=G[i];
      float l=g.z*smoothstep(g.w*.35,g.w*.35+.6,T);
      s+=exp(-goccia(q,vec2(g.x,B-34.*S),vec2(g.x,B-20.*S+l),g.y*.72,g.y)/k);
    }
    float d=-k*log(s);
    /* il bordo di sopra si ritira e si assottiglia */
    float cima=B-A*S+(sin(x/121.+G[2].w*6.)*13.+sin(x/53.+G[3].w*6.)*5.*T)*S;
    d=k*log(exp(d/k)+exp((cima-q.y)/k));
    /* qualche goccia resta indietro e scivola dopo */
    s=exp(-d/(9.*S));
    for(int i=0;i<3;i++){
      vec4 g=G[i*2+1];
      float r=(7.+7.*g.w)*S*smoothstep(.12,.3,T),y=B-A*S+20.*S-(60.+150.*g.w)*S*smoothstep(.12,.8,T);
      if(r>0.)s+=exp(-goccia(q,vec2(g.x+18.*S,y-r*1.7),vec2(g.x+18.*S,y),r*.5,r)/(9.*S));
    }
    return -9.*S*log(max(s,1e-30));
  }
  float alto(vec2 q){
    float r=30.*S,p=max(-campo(q),0.),e=1.-exp(-2.*p/r);
    float onda=(sin(q.x/(83.*S)+q.y/(120.*S)+T*4.)+sin(q.x/(37.*S)-q.y/(70.*S)))*1.3*S;
    return r*sqrt(e+1e-5)+onda*e;
  }
  void main(){
    vec2 q=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y);
    if(q.y>B+230.*S||q.y<B-(A+260.)*S){gl_FragColor=vec4(0.);return;}
    float d=campo(q),a=1.-smoothstep(-.7,.7,d);
    float ombra=a<1.?.26*(1.-smoothstep(-10.*S,20.*S,campo(q-vec2(4.,11.)*S))):0.;
    vec3 c=vec3(0.);
    if(a>0.){
      float u=1.2*S,h=alto(q);
      vec3 N=normalize(vec3(h-alto(q+vec2(u,0.)),h-alto(q+vec2(0.,u)),u*1.15));
      vec3 L=normalize(vec3(-.42,-.62,.66)),H=normalize(L+vec3(0.,0.,1.));
      float luce=dot(N,L),bordo=1.-N.z;
      /* colore: piu chiaro dove e' sottile, piu profondo dove gira via dalla luce */
      c=C*(.74+.4*luce)+C*C*.16*bordo;
      /* riflesso di una finestra, morbido ai lati, e un punto di luce */
      vec3 P=2.*N.z*N-vec3(0.,0.,1.);
      float fin=smoothstep(.30,.44,-P.y)*(1.-smoothstep(.80,.93,-P.y))*smoothstep(-.62,-.38,P.x)*(1.-smoothstep(.02,.34,P.x));
      float punto=pow(max(dot(N,H),0.),90.);
      float lato=smoothstep(.40,.56,-P.x)*(1.-smoothstep(.74,.90,-P.x))*(1.-smoothstep(.15,.6,abs(P.y+.05)));
      c=mix(c,vec3(1.,.99,.96),clamp(fin*.62+punto*.55+lato*.6,0.,.9));
    }
    gl_FragColor=vec4(clamp(c,0.,1.)*a,a+(1.-a)*ombra);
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
    U = Object.fromEntries(['R', 'T', 'S', 'B', 'A', 'C', 'G'].map(n => [n, gl.getUniformLocation(P, n)]));
    tela.addEventListener('webglcontextlost', () => { gl = null; });
    return gl;
  }
  const GLASSE = { torte: '#5a2a18', mignon: '#f3a11c', matrimoni: '#f4b4bf', panettoni: '#d9a268' };
  const DURATA = 580;
  let passaggio = null;
  function cola(colore, cambia) {
    if (calmo.matches || !document.startViewTransition || !prepara()) return false;
    if (passaggio) passaggio.skipTransition();
    const s = Math.min(devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight, stretto = w < 700;
    tela.width = Math.round(w * s); tela.height = Math.round(h * s);
    gl.viewport(0, 0, tela.width, tela.height);
    const S = s * Math.min(1.25, Math.max(.72, w / 1100)), gocce = [];
    /* gocce lunghe e corte alternate, ognuna col suo ritardo (l'ultimo numero) */
    const n = stretto ? 6 : 11;
    for (let i = 0; i < 11; i++) {
      const x = (i % n + .5 + (Math.random() - .5) * .55) / n * tela.width, lunga = i % 2 ? 1 : .35;
      gocce.push(i < n ? x : -999 * S, (17 + Math.random() * 13) * S, (34 + Math.random() * 60 + lunga * 55) * S, Math.random());
    }
    gl.uniform2f(U.R, tela.width, tela.height); gl.uniform1f(U.S, S);
    gl.uniform3f(U.C, ...[1, 3, 5].map(i => parseInt(colore.substr(i, 2), 16) / 255));
    gl.uniform4fv(U.G, new Float32Array(gocce));
    const da = -190 * S, a = tela.height + 290 * S, stile = document.documentElement.style;
    const disegna = t => {
      /* parte decisa, prende velocita' e intanto si assottiglia */
      const base = da + (a - da) * t * (.72 + .28 * t), spesso = 118 - 42 * t;
      gl.uniform1f(U.T, t); gl.uniform1f(U.B, base); gl.uniform1f(U.A, spesso); gl.drawArrays(gl.TRIANGLES, 0, 3);
      stile.setProperty('--filo', Math.max(0, Math.min(h, (base - spesso * .5 * S) / s)) + 'px');
    };
    disegna(0); tela.style.display = 'block';
    const v = passaggio = document.startViewTransition(cambia);
    v.ready.then(() => {
      const inizio = performance.now();
      (function passo() {
        if (passaggio !== v) return;
        const t = Math.min(1, (performance.now() - inizio) / DURATA);
        disegna(t);
        t < 1 ? requestAnimationFrame(passo) : v.skipTransition();
      })();
    }).catch(() => {});
    v.finished.finally(() => { if (passaggio === v) { passaggio = null; tela.style.display = 'none'; } });
    return true;
  }

  function vai(nome) {
    const cambia = conGlassa => {
      if (menu.open) menu.close();
      corpo.classList.add('scelto');
      mostra(nome, !conGlassa);
      scrollTo(0, scelta.getBoundingClientRect().top + scrollY);
      corpo.classList.add('oltre');
      $('#' + nome + ' h2').focus({ preventScroll: true });
      history.replaceState(null, '', '#' + nome);
    };
    if (!cola(GLASSE[nome], () => cambia(true))) cambia(false);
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

  /* Il banco: una sola foto grande, percorsa in diagonale lungo la vetrina */
  const banco = $('.banco'), foto = $('.banco .foto');
  const FW = 4032, FH = 3024, PASSO = 2650;
  let t = calmo.matches ? .16 : 0, meta = t, presa = null, spinta = 0, scala, W, H, giro = 0;
  function posa() {
    const x = Math.min(Math.max((700 + PASSO * t) * scala - W / 2, 0), FW * scala - W);
    const y = Math.min(Math.max((2050 - 1300 * t) * scala - H / 2, 0), FH * scala - H);
    foto.style.transform = `translate3d(${-x}px,${-y}px,0) scale(${scala * FW / 3200})`;
  }
  function misura() { W = banco.clientWidth; H = banco.clientHeight; scala = Math.max(W / 2100, H / 1500); posa(); }
  function passo() { t += (meta - t) * .1; posa(); giro = Math.abs(meta - t) > .0003 ? requestAnimationFrame(passo) : 0; }
  function verso(m) { meta = Math.min(1, Math.max(0, m)); if (calmo.matches) { t = meta; posa(); } else if (!giro) giro = requestAnimationFrame(passo); }
  banco.addEventListener('pointerdown', e => { if (e.button) return; presa = { x: e.clientX, meta, ultimo: e.clientX }; spinta = 0; banco.setPointerCapture(e.pointerId); });
  banco.addEventListener('pointermove', e => { if (!presa) return; spinta = e.clientX - presa.ultimo; presa.ultimo = e.clientX; verso(presa.meta - (e.clientX - presa.x) / (PASSO * scala) * 1.15); });
  ['pointerup', 'pointercancel'].forEach(n => banco.addEventListener(n, () => { if (presa) { presa = null; verso(meta - spinta * 8 / (PASSO * scala)); } }));
  banco.addEventListener('keydown', e => { const v = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (v) { e.preventDefault(); verso(meta + v * .12); } });
  new ResizeObserver(misura).observe(banco);
  misura();
  foto.decode().catch(() => {}).then(() => { if (!presa && !calmo.matches) verso(.16); });

  /* Il logo piccolo in alto compare quando quello grande e' passato */
  new IntersectionObserver(([e]) => corpo.classList.toggle('oltre', !e.isIntersecting), { rootMargin: '-90px 0px 0px' }).observe($('.apertura'));

  const h = location.hash.slice(1);
  corpo.classList.toggle('scelto', DOLCI.includes(h));
  mostra(DOLCI.includes(h) ? h : 'torte');
  addEventListener('load', async () => {
    if (DOLCI.includes(h)) scrollTo(0, scelta.getBoundingClientRect().top + scrollY);
    /* la glassa si prepara prima, cosi il primo tocco non aspetta */
    if (!calmo.matches && document.startViewTransition && prepara()) { gl.uniform2f(U.R, 1, 1); gl.uniform1f(U.S, 1); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish(); }
    /* le altre foto si caricano dopo, una alla volta, cosi sono pronte al tocco */
    for (const img of $$('.dolci img[loading=lazy]')) {
      img.loading = 'eager';
      if (!img.complete) await new Promise(ok => { img.onload = img.onerror = ok; });
    }
  });
  addEventListener('hashchange', () => { const n = location.hash.slice(1); if (DOLCI.includes(n) && n !== attuale) vai(n); });
})();
