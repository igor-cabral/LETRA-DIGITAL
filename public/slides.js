"use strict";
// Montagem e desenho dos slides conforme o "Padrão Geral NSF - 2026" e o "Aviso Missa".
const CONFIG = {
  avisoDeImagem: true       // slide fixo sobre registro de imagens, logo após a capa
};
const AVISO_CORES = ["#60CAF3","#F2AA84","#E59EDD","#A6CAEC","#E0B34A","#B4E5A2","#D86DCB","#FFFF00","#4E95D9"];
const AVISO_ICONES = {presepio:"Presépio",formatura:"Formatura",confissao:"Confissão",menino:"Menino Jesus",casa:"Casa",vigilia:"Vigília",alerta:"Atenção",calendario:"Calendário",cookie:"Cookies",ajuda:"Ajuda",aliancas:"Alianças",bandeirinhas:"Bandeirinhas",batismo:"Batismo",biblia:"Bíblia",cesta:"Cesta",chama:"Chama",coracao:"Coração",crianca:"Criança",cruz:"Cruz",custodia:"Custódia",calice:"Cálice",documento:"Documento",estrela:"Estrela",hostia:"Hóstia",igreja:"Igreja",local:"Local",maria:"Maria",megafone:"Megafone",microfone:"Microfone",maos:"Mãos",musica:"Música",peixe:"Peixe",pessoas:"Pessoas",pomba:"Pomba",presente:"Presente",pao:"Pão",ramo:"Ramos",refeicao:"Refeição",relogio:"Relógio",sino:"Sino",terco:"Terço",vela:"Vela",onibus:"Ônibus"};
const NOVENA = `NOVENA A NOSSA SENHORA DE FÁTIMA

Dirigente: A Vós Mãe e Rainha que em Fátima apareceu a vossos filhos, recorremos com fé, amor e devoção nesta novena! Pedi Mãe a seu Filho Jesus por nossas intenções e especialmente pelas nossas famílias! Dai-nos saúde e paz! Fazei que em todos os corações se fortaleça a confiança no amor de Deus e a fidelidade à Igreja!

Todos: Ave Maria cheia de graça...

Dirigente: Diante de todos os nossos desafios e necessidades queremos lhe colocar ó Virgem de Fátima.

Todos: Maria passa na frente e vai abrindo estradas e abrindo portas e portões, abrindo casas e corações. A Mãe indo na frente, os filhos estão protegidos e seguem seus passos. Ela leva todos os filhos sob sua proteção. Maria passa na frente e resolve aquilo que somos incapazes de resolver. Mãe, cuida de tudo que não está ao nosso alcance. Tu tens poderes para isso. Vai Mãe, vai acalmando, serenando e amansando os corações. Vai acabando com o ódio, rancores, mágoas e maldições. Vai terminando com as dificuldades, tristezas e tentações. Vai tirando teus filhos das perdições. Maria passa na frente e cuida de todos os detalhes, cuida, ajuda e protege a todos os teus filhos. Maria Tu és a Mãe também porteira. Vai abrindo o coração das pessoas e as portas nos caminhos. Maria eu te peço passa na frente e vai conduzindo, levando, ajudando e curando os filhos que precisam de Ti. Ninguém pode dizer que foi decepcionado por Ti, depois de ter chamado ou invocado. Só tu, com o poder de teu filho, pode resolver as coisas difíceis e impossíveis. Amém.

Dirigente: São tantas as nossas necessidades Mãe, e sabemos que em seu coração há espaço para cada um dos teus pobres filhos e por isso a vós recorremos e colocamos nossas intenções: (Um Momento de silêncio)

Oração à Nossa Senhora de Fátima

Todos: Santíssima Virgem, que nos montes de Fátima vos dignastes revelar aos três pastorinhos os tesouros de graças que podemos alcançar, rezando o santo rosário, ajudai-nos a apreciar sempre mais esta santa oração, a fim de que, meditando os mistérios da nossa redenção, alcancemos as graças que insistentemente vos pedimos nesta novena!

Vinde em nosso socorro ó Mãe e salvai todas as almas!

Ó meu bom Jesus, perdoai-nos, livrai-nos do fogo do inferno, levai as almas todas para o céu e socorrei principalmente as que mais precisarem da vossa misericórdia.

Nossa Senhora do Rosário de Fátima, rogai por nós.`;
const AVISO_IMAGEM = `<p>Durante as missas e demais eventos, <b>poderão ser realizados registros de imagens, vídeos e áudios</b> para fins institucionais, pastorais e de evangelização, com divulgação nos canais oficiais desta paróquia e da Arquidiocese de Joinville.</p><p>Ao permanecer neste ambiente, <b>o fiel autoriza gratuitamente a captação, utilização e divulgação desses registros</b> para os fins antes descritos, nos termos da legislação vigente, especialmente da LGPD (Lei nº 13.709/2018) e das normas relativas aos direitos de imagem.</p>`;

function esc(v=""){return String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function brDate(d){return d ? d.split("-").reverse().join("/") : "";}

// A quebra de linhas usa sempre as fontes que acompanham o sistema, para o
// projetor e o celular chegarem à mesma divisão de slides em qualquer aparelho.
const fontsReady = Promise.all([
  '400 20px "LD Inter"','700 20px "LD Inter"','italic 700 20px "LD Inter"',
  '400 20px "LD Carlito"','700 20px "LD Carlito"','700 20px "LD Gelasio"'
].map(f=>document.fonts.load(f)).concat(
  ["logo-branca","pascom",...["presepio","formatura","confissao","menino","casa","vigilia","alerta","calendario","cookie"].map(n=>"icons/"+n)]
  .map(n=>{const img=new Image();img.src=`/img/${n}.png`;return img.decode();}))).catch(()=>{});
const measure=document.createElement("canvas").getContext("2d");
function wrap(line,font,width){
  measure.font=font;
  const out=[];let cur="";
  for(const word of line.trim().split(/\s+/)){
    const next=cur?cur+" "+word:word;
    if(cur&&measure.measureText(next).width>width){out.push(cur);cur=word;}else cur=next;
  }
  if(cur)out.push(cur);
  return out.map(t=>({t}));
}
function chunk(list,max){
  const pages=[];for(let i=0;i<list.length;i+=max)pages.push(list.slice(i,i+max));
  const n=pages.length;
  if(n>1&&pages[n-1].length===1&&pages[n-2].length>2)pages[n-1].unshift(pages[n-2].pop());
  return pages;
}
function lyricPages(text){ // até 4 linhas por slide
  return String(text||"").replace(/\r/g,"").split(/\n\s*\n/).filter(x=>x.trim())
    .flatMap(p=>chunk(p.split("\n").filter(x=>x.trim()).flatMap(l=>wrap(l,'76px "LD Inter"',1144)),4));
}
function novenaSlides(){
  const slides=[];let speaker="";
  const add=lines=>slides.push({type:"novena",label:"Novena",speaker,lines});
  for(const par of NOVENA.split("\n").filter(x=>x.trim()).slice(1)){ // a 1ª linha é o título
    const who=par.match(/^(Dirigente|Todos):/);
    if(who)speaker=who[1];else if(/^Oração/.test(par))speaker="";
    let cur="";
    for(const sentence of par.match(/[^.!?]+[.!?]*\s*/g)||[]){ // frases inteiras por slide
      if(cur&&wrap(cur+sentence,'54px "LD Inter"',1140).length>6){add(wrap(cur,'54px "LD Inter"',1140));cur=sentence;}
      else cur+=sentence;
    }
    chunk(wrap(cur,'54px "LD Inter"',1140),6).forEach(add);
  }
  return slides;
}
function noticeSlides(n){
  const lines=String(n.body||"").replace(/\r/g,"").split("\n").flatMap(l=>l.trim()?wrap(l,'52px "LD Carlito"',830).map(x=>x.t):[""]);
  const pages=lines.length>9?chunk(lines,7).map(p=>p.join(" ")):[String(n.body||"")];
  return pages.map(body=>({type:"aviso",label:"Avisos",kicker:n.title,title:n.subtitle,body,color:n.color,icon:n.icon}));
}

function buildDeck(mass,notices){
  const deck=[];
  const add=(slide,key)=>deck.push({...slide,key});
  const blank=key=>{if(deck.length&&deck[deck.length-1].type!=="branco")add({type:"branco",label:""},key);};
  add({type:"capa",label:"Abertura"},"capa");
  if(CONFIG.avisoDeImagem){add({type:"imagem",label:"Aviso de imagem"},"imagem");blank("b-imagem");}
  const sections=mass.sections||[];
  let extrasDone=false;
  const extras=()=>{ // avisos e, às quartas, a novena: sempre antes do canto final
    if(extrasDone)return;extrasDone=true;
    if(notices.length){
      add({type:"capa",label:"Avisos"},"avisos");
      notices.forEach(n=>noticeSlides(n).forEach((s,i)=>add(s,`aviso-${n.id}-${i}`)));
      blank("b-avisos");
    }
    if(new Date(`${mass.date}T12:00:00`).getDay()===3){
      novenaSlides().forEach((s,i)=>add(s,`novena-${i}`));
      blank("b-novena");
    }
  };
  sections.forEach((section,i)=>{
    if(/canto final/i.test(section.name))extras();
    const pages=lyricPages(section.text);
    const title=`${i+1} – ${/^entrada$/i.test(section.name.trim())?"Canto de Entrada":section.name}`;
    pages.forEach((lines,p)=>add({type:"canto",label:section.name,title,lines},`${section.id}-${p}`));
    if(pages.length)blank(`b-${section.id}`);
  });
  extras();
  blank("fim");
  return deck;
}

function slideHTML(s){
  if(!s)return "";
  const logo="/img/logo-branca.png";
  const big=`<img class="s-capa" src="${logo}" alt="Paróquia Nossa Senhora de Fátima">`;
  if(s.type==="descanso")return `<div class="slide tipo-descanso">${big}</div>`; // tela escurecida
  const lines=list=>list.map(l=>`<div>${esc(l.t).replace(/^(Dirigente:|Todos:)/,"<b>$1</b>")}</div>`).join("");
  let body="";
  if(s.type==="capa")body=big;
  if(s.type==="canto")body=`<div class="t-titulo">${esc(s.title)}</div><div class="t-regua"></div><div class="t-letra">${lines(s.lines)}</div>`;
  if(s.type==="novena")body=`<div class="t-titulo">Novena${s.speaker?" · "+esc(s.speaker):" a Nossa Senhora"}</div><div class="t-regua"></div><div class="t-novena">${lines(s.lines)}</div>`;
  if(s.type==="imagem")body=`<div class="i-titulo">AVISO</div><div class="i-moldura"></div><div class="i-texto">${AVISO_IMAGEM}</div>`;
  if(s.type==="aviso"){
    const color=AVISO_CORES.includes(s.color)?s.color:AVISO_CORES[4];
    const icon=String(s.icon||"").startsWith("data:image/")?s.icon:`/img/icons/${AVISO_ICONES[s.icon]?s.icon:"alerta"}.png`;
    body=`<div class="a-circulo" style="background:${color}"></div><img class="a-icone" src="${esc(icon)}" alt="">
      <div class="a-coluna">${s.kicker?`<div class="a-chamada" style="color:${color}">${esc(s.kicker)}</div>`:""}${s.title?`<div class="a-titulo">${esc(s.title)}</div>`:""}<div class="a-texto">${esc(s.body)}</div></div>`;
  }
  return `<div class="slide tipo-${s.type}"><img class="s-pascom" src="/img/pascom.png" alt="PASCOM"><img class="s-canto" src="${logo}" alt="">${body}</div>`;
}
const slideBox=(s,cls="")=>`<div class="sbox ${cls}">${slideHTML(s)}</div>`;

// escala cada slide para o espaço disponível e encolhe textos que não caibam
function fitSlides(root=document){
  root.querySelectorAll(".sbox>.slide").forEach(slide=>{
    slide.style.transform=`scale(${slide.parentElement.clientWidth/1280})`;
    const col=slide.querySelector(".a-coluna");
    if(col){let k=1;col.style.setProperty("--k",k);while(k>.45&&[...col.children].reduce((h,c)=>h+c.offsetHeight,0)>500){k-=.05;col.style.setProperty("--k",k);}}
    for(const [sel,maxW,maxH] of [[".t-titulo",1200],[".t-letra",1149,440],[".t-novena",1149,440],[".i-texto",1128,560]]){
      const el=slide.querySelector(sel);if(!el)continue;
      let size=parseFloat(getComputedStyle(el).fontSize);
      const height=()=>[...el.children].reduce((h,c)=>h+c.offsetHeight+parseFloat(getComputedStyle(c).marginBottom),0);
      const over=()=>maxH?height()>maxH||[...el.querySelectorAll("div,p")].some(d=>d.scrollWidth>maxW+1):el.scrollWidth>maxW;
      while(size>24&&over()){size-=2;el.style.fontSize=size+"px";}
    }
  });
}
