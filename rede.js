/* Rede do salão: celular e TV conversam por um servidor público de mensagens (MQTT sobre WebSocket),
   sem conexão direta entre os aparelhos. Imita o pedaço do PeerJS que os jogos usam. */
(function(){
  const SERVIDORES = window.SERVIDORES || ['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt'];
  const base = id => 'salaojv/v1/' + id;
  const sorteio = () => Math.random().toString(36).slice(2,10);

  let falha = '';   // fica na tela durante as novas tentativas

  function status(txt){
    let e = document.getElementById('rede-status');
    if(!e){
      e = document.createElement('div'); e.id = 'rede-status';
      e.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:99;padding:8px;background:rgba(0,0,0,.75);color:#fff;font:14px sans-serif;text-align:center';
      document.body.appendChild(e);
    }
    e.textContent = txt; e.style.display = txt ? 'block' : 'none';
  }

  class Emissor{
    constructor(){ this.ev = {}; }
    on(n,f){ (this.ev[n] = this.ev[n] || []).push(f); }
    emit(n,a){ (this.ev[n] || []).forEach(f => f(a)); }
  }

  function ligar(url, extra){
    return mqtt.connect(url, Object.assign({clientId:'sj-'+sorteio()+sorteio(), keepalive:20, reconnectPeriod:2000, connectTimeout:8000, resubscribe:false}, extra));
  }

  /* lado do celular */
  class Conexao extends Emissor{
    constructor(dono, alvo){
      super();
      this.dono = dono; this.open = false; this.eu = sorteio()+sorteio(); this.visto = Date.now();
      const meu = base(alvo) + '/c/' + this.eu;
      this.destino = base(alvo) + '/h';
      this.sala = alvo.split('-').pop();
      status(falha || 'Conectando à internet…');
      this.redes = SERVIDORES.map(url => {
        const m = ligar(url);
        m.on('connect', () => m.subscribe(meu, () => {
          if(!this.open){ status(falha || 'Procurando a TV…'); this.publicar(m,'oi'); }
        }));
        m.on('message', (t,b) => this.chegou(m, JSON.parse(b.toString())));
        m.on('error', () => {});
        return m;
      });
      this.inicio = Date.now();
      this.relogio = setInterval(() => {
        const agora = Date.now();
        if(!this.open){
          if(agora - this.inicio > 15000){
            const n = this.redes.filter(m => m.connected).length, net = n > 0;
            const info = ' (sala ' + this.sala + ', celular em ' + n + ' de ' + this.redes.length + ' servidores)';
            status(falha = (net ? 'A TV não respondeu. Confira se o código na TV é o mesmo.' : 'Sem acesso ao servidor. Confira a internet.') + info);
            this.dono.emit('error', {type: net ? 'peer-unavailable' : 'network'});
          }else this.redes.forEach(m => m.connected && this.publicar(m,'oi'));
        }else if(agora - this.visto > 20000){ this.cair(); }
        else if(++this.n % 3 === 0) this.publicar(this.rede,'ping');
      }, 1500);
      this.n = 0;
    }
    publicar(m,k,d){ m.publish(this.destino, JSON.stringify({de:this.eu, k:k, d:d})); }
    chegou(m, msg){
      if(this.rede && m !== this.rede) return;
      this.visto = Date.now();
      if(msg.k === 'ok' && !this.open){
        this.rede = m; this.open = true; status(falha = '');
        this.redes.forEach(x => x !== m && x.end(true));
        this.emit('open');
      }else if(msg.k === 'd' && this.open) this.emit('data', msg.d);
      else if(msg.k === 'quem' && this.open) this.cair();
    }
    send(d){ if(this.open) this.publicar(this.rede,'d',d); }
    cair(){ this.open = false; this.fechar(); this.emit('close'); }
    fechar(){ clearInterval(this.relogio); this.redes.forEach(m => m.end(true)); }
  }

  /* lado da TV */
  class Peer extends Emissor{
    constructor(id){
      super();
      this.id = id; this.destroyed = false; this.filhos = []; this.redes = [];
      if(!id){ setTimeout(() => !this.destroyed && this.emit('open'), 0); return; }
      const meu = base(id) + '/h', clientes = {};
      let aberto = false;
      this.redes = SERVIDORES.map(url => {
        const m = ligar(url);
        m.on('connect', () => m.subscribe(meu, () => { if(!aberto){ aberto = true; this.emit('open'); } }));
        m.on('message', (t,b) => {
          let msg; try{ msg = JSON.parse(b.toString()); }catch(e){ return; }
          const para = base(id) + '/c/' + msg.de;
          const pub = (k,d) => m.publish(para, JSON.stringify({k:k, d:d}));
          let c = clientes[msg.de];
          if(msg.k === 'oi'){
            if(!c){
              c = clientes[msg.de] = new Emissor();
              c.open = true;
              c.send = d => c.open && c.pub('d', d);
              c.pub = pub;
              this.emit('connection', c);
            }
            // o celular usa o primeiro servidor que responder: só fixa o caminho quando ele falar
            if(!c.fixo) c.pub = pub;
            c.visto = Date.now(); pub('ok');
          }else if(!c){ pub('quem'); }
          else{
            c.visto = Date.now(); c.pub = pub; c.fixo = true;
            if(msg.k === 'ping') pub('pong');
            else if(msg.k === 'd') c.emit('data', msg.d);
          }
        });
        m.on('error', () => {});
        return m;
      });
      const selo = document.createElement('div');
      selo.id = 'rede-tv';
      selo.style.cssText = 'position:fixed;right:6px;bottom:4px;z-index:98;padding:3px 8px;border-radius:8px;background:rgba(0,0,0,.6);color:#fff;font:12px sans-serif;pointer-events:none';
      document.body.appendChild(selo);
      this.selo = selo;
      const mostrar = () => {
        const n = this.redes.filter(m => m.connected).length;
        selo.textContent = (n ? '🟢' : '🔴') + ' sala ' + id.split('-').pop() + ' · ' + n + ' de ' + this.redes.length + ' servidores';
      };
      mostrar();
      this.vigia = setInterval(mostrar, 2000);
      this.voltou = () => { if(!document.hidden) this.redes.forEach(m => m.connected || m.reconnect()); };
      document.addEventListener('visibilitychange', this.voltou);
      this.prazo = setTimeout(() => { if(!aberto) this.emit('error', {type:'network'}); }, 15000);
      this.limpeza = setInterval(() => {
        for(const k in clientes) if(Date.now() - clientes[k].visto > 90000){ clientes[k].open = false; delete clientes[k]; }
      }, 10000);
    }
    connect(alvo){ const c = new Conexao(this, alvo); this.filhos.push(c); return c; }
    reconnect(){}
    destroy(){
      this.destroyed = true; clearTimeout(this.prazo); clearInterval(this.limpeza); clearInterval(this.vigia);
      if(this.selo) this.selo.remove();
      if(this.voltou) document.removeEventListener('visibilitychange', this.voltou);
      this.filhos.forEach(c => c.fechar()); this.redes.forEach(m => m.end(true));
    }
  }
  window.Peer = Peer;
})();
