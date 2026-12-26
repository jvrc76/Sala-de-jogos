/* Mesa de sinuca em 3D (three.js) para a TV. criarMesa3D(caixa, F) devolve {quadro, bater, leve} */
function criarMesa3D(caixa,F){
  const R=F.R,T=THREE;
  const tela=new T.WebGLRenderer({antialias:true});
  caixa.appendChild(tela.domElement);
  tela.outputEncoding=T.sRGBEncoding;
  tela.toneMapping=T.ACESFilmicToneMapping;
  tela.toneMappingExposure=.95;
  tela.shadowMap.type=T.PCFSoftShadowMap;
  const cena=new T.Scene();
  cena.background=new T.Color(0x07080b);
  cena.fog=new T.Fog(0x07080b,1800,3200);
  const cam=new T.PerspectiveCamera(32,1,10,6000);

  /* ---------- texturas desenhadas no próprio aparelho ---------- */
  function tex(l,a,pintar,rx,ry){
    const cv=document.createElement('canvas');cv.width=l;cv.height=a;
    pintar(cv.getContext('2d'),l,a);
    const t=new T.CanvasTexture(cv);
    t.encoding=T.sRGBEncoding;t.anisotropy=8;
    if(rx){t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rx,ry);}
    return t;
  }
  const ruido=(x,l,a,n,alfa)=>{
    for(let i=0;i<n;i++){
      x.fillStyle=Math.random()<.5?'rgba(0,0,0,'+alfa+')':'rgba(255,255,255,'+alfa+')';
      x.fillRect(Math.random()*l,Math.random()*a,2,2);
    }
  };
  const madeira=(base,veio)=>(x,l,a)=>{
    x.fillStyle=base;x.fillRect(0,0,l,a);
    for(let i=0;i<160;i++){
      let y=Math.random()*a;
      x.strokeStyle=veio;x.globalAlpha=.08+Math.random()*.25;x.lineWidth=.5+Math.random()*2.5;
      x.beginPath();x.moveTo(0,y);
      for(let px=0;px<=l;px+=32){y+=(Math.random()-.5)*5;x.lineTo(px,y);}
      x.stroke();
    }
    x.globalAlpha=1;
  };
  const pano=tex(1024,512,(x,l,a)=>{
    const g=x.createRadialGradient(l/2,a/2,50,l/2,a/2,600);
    g.addColorStop(0,'#14935c');g.addColorStop(1,'#0a5c3a');
    x.fillStyle=g;x.fillRect(0,0,l,a);
    ruido(x,l,a,26000,.05);
    x.strokeStyle='rgba(255,255,255,.28)';x.lineWidth=2;
    x.beginPath();x.moveTo(l*.25,0);x.lineTo(l*.25,a);x.stroke();
    x.fillStyle='rgba(255,255,255,.09)';x.font='bold 74px sans-serif';
    x.textAlign='center';x.textBaseline='middle';x.fillText('SALÃO DE JOGOS',l*.55,a/2);
  });

  /* ---------- materiais ---------- */
  const lin=c=>new T.Color(c).convertSRGBToLinear();
  const std=(o,aspereza,metal)=>new T.MeshStandardMaterial(Object.assign({roughness:aspereza,metalness:metal||0},o));
  const mPano=std({map:pano},.95);
  const mTabela=std({color:lin(0x0e7447)},.9);
  const mMadeira=std({map:tex(512,256,madeira('#5b2712','#160603'),1/420,1/210)},.28,.05);
  const mEscura=std({map:tex(512,256,madeira('#34150a','#0c0302'),1/300,1/150)},.35);
  const mMetal=std({color:lin(0xd8b46a)},.25,1);
  const mCouro=std({color:lin(0x14100e)},.7);
  const mPreto=new T.MeshBasicMaterial({color:0});

  function peca(geo,mat,x,y,z,sombra){
    const m=new T.Mesh(geo,mat);m.position.set(x,y,z);
    m.receiveShadow=true;m.castShadow=!!sombra;cena.add(m);return m;
  }
  function retArred(f,w,h,r){
    f.moveTo(-w/2+r,-h/2);f.lineTo(w/2-r,-h/2);f.quadraticCurveTo(w/2,-h/2,w/2,-h/2+r);
    f.lineTo(w/2,h/2-r);f.quadraticCurveTo(w/2,h/2,w/2-r,h/2);f.lineTo(-w/2+r,h/2);
    f.quadraticCurveTo(-w/2,h/2,-w/2,h/2-r);f.lineTo(-w/2,-h/2+r);f.quadraticCurveTo(-w/2,-h/2,-w/2+r,-h/2);
    return f;
  }
  /* forma desenhada vista de cima e "levantada" até a altura pedida */
  function extrudar(forma,alt,mat,y,chanfro){
    const geo=new T.ExtrudeGeometry(forma,{depth:alt,bevelEnabled:!!chanfro,bevelThickness:chanfro,bevelSize:chanfro,bevelSegments:3,curveSegments:12});
    geo.rotateX(-Math.PI/2);
    return peca(geo,mat,0,y,0,true);
  }

  /* pano, moldura de madeira arredondada e saia */
  const chaoMesa=peca(new T.PlaneGeometry(1056,556),mPano,0,0,0);
  chaoMesa.rotation.x=-Math.PI/2;
  const moldura=retArred(new T.Shape(),1170,670,60);
  moldura.holes.push(retArred(new T.Path(),1058,558,34));
  extrudar(moldura,34,mMadeira,-12,7);
  extrudar(retArred(new T.Shape(),1130,630,50),48,mEscura,-66,6);

  /* tabelas com as pontas cortadas nas caçapas */
  function tabela(pontos){
    const f=new T.Shape();
    pontos.forEach((p,i)=>i?f.lineTo(p[0],-p[1]):f.moveTo(p[0],-p[1]));
    extrudar(f,19,mTabela,0,3);
  }
  [-1,1].forEach(l=>{
    tabela([[-466,l*253],[-30,l*253],[-21,l*276],[-490,l*276]]);
    tabela([[30,l*253],[466,l*253],[490,l*276],[21,l*276]]);
    tabela([[l*503,-216],[l*503,216],[l*526,240],[l*526,-240]]);
  });

  /* caçapas com couro e cantoneira dourada */
  F.CACAPAS.forEach(c=>{
    const x=c[0]-500,z=c[1]-250,meio=x===0;
    const furo=peca(new T.CircleGeometry(29,32),mPreto,x,.6,z+(meio?Math.sign(z)*5:0));
    furo.rotation.x=-Math.PI/2;
    const ang=Math.atan2(z,meio?0:x*.5),arco=meio?Math.PI:Math.PI*1.4;
    [[31,6,mCouro,8],[40,5,mMetal,30]].forEach(a=>{
      const t=peca(new T.TorusGeometry(a[0],a[1],10,32,arco),a[2],x,a[3],furo.position.z,true);
      t.rotation.set(-Math.PI/2,0,-ang-arco/2);
    });
  });
  /* marcações (diamantes) na borda */
  const diamante=(x,z)=>{const m=peca(new T.CylinderGeometry(5,5,2,4),mMetal,x,29,z);m.scale.set(1,1,.7);};
  [-375,-250,-125,125,250,375].forEach(x=>{diamante(x,-308);diamante(x,308);});
  [-125,0,125].forEach(z=>{diamante(-558,z);diamante(558,z);});

  /* pés torneados */
  const perfil=[[0,0],[30,0],[34,12],[20,30],[26,60],[40,140],[30,170],[46,185],[46,215],[0,215]].map(p=>new T.Vector2(p[0],p[1]));
  const pe=new T.LatheGeometry(perfil,20);
  [[-495,-245],[495,-245],[-495,245],[495,245]].forEach(p=>peca(pe,mMadeira,p[0],-280,p[1],true));

  /* ---------- ambiente: salão à noite ---------- */
  const piso=peca(new T.PlaneGeometry(3600,2600),std({map:tex(512,512,(x,l,a)=>{
    for(let i=0;i<8;i++){x.save();x.translate(0,i*64);madeira(i%2?'#2a180f':'#24140c','#000')(x,l,64);x.restore();x.fillStyle='#0007';x.fillRect(0,i*64,l,2);}
  },5,4)},.55),0,-282,0);
  piso.rotation.x=-Math.PI/2;
  const tapete=peca(new T.PlaneGeometry(1500,950),std({color:lin(0x3b1418)},1),0,-280,0);
  tapete.rotation.x=-Math.PI/2;
  peca(new T.PlaneGeometry(3600,900),std({map:tex(1024,256,(x,l,a)=>{
    x.fillStyle='#141a22';x.fillRect(0,0,l,a);
    for(let i=0;i<l;i+=64){x.fillStyle='#0d1117';x.fillRect(i,0,6,a);x.fillStyle='#202a36';x.fillRect(i+6,0,2,a);}
    for(let px=128;px<l;px+=256){
      const g=x.createRadialGradient(px,70,4,px,70,120);
      g.addColorStop(0,'rgba(255,190,110,.75)');g.addColorStop(1,'rgba(255,190,110,0)');
      x.fillStyle=g;x.fillRect(px-128,0,256,a);
    }
  })},1),0,160,-1100);
  /* luminária baixa sobre a mesa, fora do enquadramento */
  cena.add(new T.HemisphereLight(0xcfd8ff,0x1a100a,.45));
  const luz=new T.DirectionalLight(0xfff0d8,.85);
  luz.position.set(120,800,230);luz.castShadow=true;
  luz.shadow.mapSize.set(1024,1024);luz.shadow.radius=4;luz.shadow.bias=-.0008;
  Object.assign(luz.shadow.camera,{left:-650,right:650,top:450,bottom:-450,near:200,far:1500});
  cena.add(luz);
  [-280,280].forEach(x=>{const p=new T.PointLight(0xffd9a0,.25,900);p.position.set(x,260,0);cena.add(p);});

  /* reflexo do ambiente (dá o brilho nas bolas e no metal) */
  const reflexo=tex(512,256,(x,l,a)=>{
    const g=x.createLinearGradient(0,0,0,a);
    g.addColorStop(0,'#59606e');g.addColorStop(.55,'#2a2320');g.addColorStop(1,'#0d0b0a');
    x.fillStyle=g;x.fillRect(0,0,l,a);
    x.fillStyle='#fff';[60,200,340,450].forEach(px=>x.fillRect(px,30,55,22));
    x.fillStyle='#ffb46a';x.fillRect(0,105,l,8);
  });
  reflexo.mapping=T.EquirectangularReflectionMapping;
  cena.environment=new T.PMREMGenerator(tela).fromEquirectangular(reflexo).texture;

  /* ---------- bolas e taco ---------- */
  function textura(n){
    return tex(512,256,x=>{
      x.fillStyle=n>8||n===0?'#f4efe2':F.cor(n);x.fillRect(0,0,512,256);
      if(n>8){x.fillStyle=F.cor(n);x.fillRect(0,64,512,128);}
      if(n)[128,384].forEach(px=>{
        x.fillStyle='#f4efe2';x.beginPath();x.arc(px,128,42,0,7);x.fill();
        x.fillStyle='#111';x.font='bold 50px sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(n,px,132);
      });
      else{x.fillStyle='#c22';x.beginPath();x.arc(128,128,9,0,7);x.fill();}
    });
  }
  const geo=new T.SphereGeometry(R,32,24);
  const esferas=[];
  for(let n=0;n<16;n++){
    const m=new T.Mesh(geo,std({map:textura(n),envMapIntensity:1.3},.12));
    m.castShadow=true;m.rotation.x=-1;cena.add(m);esferas[n]=m;
  }
  const taco=new T.Group();
  [[3.2,3.4,8,0x2b6ca8,206],[3.4,3.8,14,0xf2ead8,195],[3.8,6,230,0xd9ac6b,73],[6,7,60,0x3a1608,-72],[7,8.5,110,0x141010,-157],[8.5,8.5,6,0xd8b46a,-215]].forEach(p=>{
    const m=new T.Mesh(new T.CylinderGeometry(p[0],p[1],p[2],16),std({color:lin(p[3])},.35));
    m.position.y=p[4];m.castShadow=true;taco.add(m);
  });
  cena.add(taco);


  /* ---------- guia de mira: até a primeira bola ou tabela ---------- */
  const branco=new T.LineBasicMaterial({color:0xffffff,transparent:true,opacity:.75});
  const linha=()=>{const l=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3()]),branco);cena.add(l);return l;};
  const guia=linha(),desvio=linha();
  const fantasma=new T.Mesh(new T.RingGeometry(R-2,R,32),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.8,side:T.DoubleSide}));
  fantasma.rotation.x=-Math.PI/2;cena.add(fantasma);
  const ligar=(l,x1,z1,x2,z2)=>{
    const p=l.geometry.attributes.position;
    p.setXYZ(0,x1-500,R,z1-250);p.setXYZ(1,x2-500,R,z2-250);p.needsUpdate=true;l.geometry.computeBoundingSphere();
  };
  function apontar(g,a){
    const w=g.bolas[0],c=Math.cos(a),s=Math.sin(a);
    let d=2000,alvo=null;
    if(c>0)d=Math.min(d,(1000-R-w.x)/c);if(c<0)d=Math.min(d,(R-w.x)/c);
    if(s>0)d=Math.min(d,(500-R-w.y)/s);if(s<0)d=Math.min(d,(R-w.y)/s);
    for(const b of g.bolas){
      if(!b.n||b.fora)continue;
      const dx=b.x-w.x,dy=b.y-w.y,ao=dx*c+dy*s,lado=Math.abs(dx*s-dy*c);
      if(ao<=0||lado>=2*R)continue;
      const k=ao-Math.sqrt(4*R*R-lado*lado);
      if(k<d){d=k;alvo=b;}
    }
    d=Math.max(0,d);
    const x=w.x+c*d,z=w.y+s*d;
    ligar(guia,w.x,w.y,x,z);
    fantasma.position.set(x-500,1.5,z-250);
    desvio.visible=!!alvo;
    if(alvo){
      const ux=(alvo.x-x)/(2*R),uz=(alvo.y-z)/(2*R);
      ligar(desvio,alvo.x,alvo.y,alvo.x+ux*90,alvo.y+uz*90);
    }
  }

  /* ---------- um quadro: rola as bolas conforme o quanto andaram ---------- */
  const eixo=new T.Vector3(),cima=new T.Vector3(0,1,0);
  const antes=[];          // última posição de cada bola
  let chave='',golpe=0,forcaGolpe=0;
  function quadro(g,mira,dt){
    let mexeu=false;
    for(const b of g.bolas){
      const m=esferas[b.n],p=antes[b.n]||(antes[b.n]={x:b.x,y:b.y,caindo:0,fora:b.fora});
      const dx=b.x-p.x,dz=b.y-p.y,d=Math.hypot(dx,dz);
      if(d>0&&d<80){m.rotateOnWorldAxis(eixo.set(dz/d,0,-dx/d),d/R);mexeu=true;}
      else if(d>0)mexeu=true;
      if(b.fora&&!p.fora)p.caindo=280;     // acabou de cair na caçapa
      p.x=b.x;p.y=b.y;p.fora=b.fora;
      if(p.caindo>0){
        p.caindo-=dt;mexeu=true;
        m.visible=p.caindo>0;m.position.y=R-(280-p.caindo)*.16;
      }else{m.visible=!b.fora;m.position.set(b.x-500,R,b.y-250);}
    }
    const podeMirar=!!mira&&!g.andando&&g.venceu===null;
    if(golpe>0){golpe-=dt;mexeu=true;}
    taco.visible=podeMirar;
    guia.visible=fantasma.visible=podeMirar&&golpe<=0;
    if(podeMirar){
      const w=g.bolas[0],dx=Math.cos(mira.a),dz=Math.sin(mira.a);
      // o taco recua conforme a força e avança na hora da tacada
      const recuo=golpe>0?forcaGolpe*1.3*(golpe/180):mira.f*1.3;
      const d=232+recuo;
      taco.position.set(w.x-500-dx*d,R+22,w.y-250-dz*d);
      taco.quaternion.setFromUnitVectors(cima,eixo.set(dx,-.09,dz).normalize());
      apontar(g,mira.a);
    }else desvio.visible=false;
    const nova=podeMirar?mira.a.toFixed(4)+' '+mira.f:'-';
    if(nova!==chave){chave=nova;mexeu=true;}
    return mexeu;
  }
  function desenhar(){tela.render(cena,cam);}

  let alta=true;
  function ajustar(){
    const l=caixa.clientWidth||innerWidth,a=caixa.clientHeight||innerHeight;
    tela.setPixelRatio(alta?Math.min(devicePixelRatio,1.5):.75);
    tela.setSize(l,a);
    tela.shadowMap.enabled=alta;
    cena.traverse(o=>{if(o.material)o.material.needsUpdate=true;});
    cam.aspect=l/a;
    // câmera fixa do lado de quem olha: direita na mira do celular é direita na TV
    const longe=Math.max(1,1.72/cam.aspect);
    cam.position.set(0,1165*longe,700*longe);cam.lookAt(0,-20,-28);
    cam.updateProjectionMatrix();
    desenhar();
  }
  addEventListener('resize',ajustar);
  ajustar();
  return {quadro,desenhar,bater(f){golpe=180;forcaGolpe=f;},leve(){alta=false;ajustar();}};
}
