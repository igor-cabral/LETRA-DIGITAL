"use strict";
const $ = s => document.querySelector(s);
const app = $("#app"), stage = $("#stage"), liveFrame = $("#live-frame"), hud = $("#hud");
const DEFAULT_PARTS = ["Entrada","Ato Penitencial","Glória","Salmo","Aclamação","Ofertório","Santo","Cordeiro","Comunhão","Pós-Comunhão","Canto Final"];
let token = localStorage.getItem("ld_token") || "";
let me = null, masses = [], ministries = [], notices = [], selectedMass = null;
let editSections = [], liveMassId = null, liveDeck = [], liveIndex = 0, liveBlack = false;
let pollTimer = null, isProjector = false, toastTimer = null;
let rev = null, saveTimer = null, saveQueue = Promise.resolve(), unsaved = false, sendSeq = 0, sending = 0;
let editingNotice = null, noticeIcon = "alerta", noticeColor = AVISO_CORES[0], online = true, ticking = false;
let editingMassId = null, screenSeq = null, screenMass = null, screenBusy = false, pendingSpot = false, pendingScreen = false;
const OFFLINE_KEY = "ld_offline", autoOpened = new Set();
let seenRev = null, sendQueue = Promise.resolve(), lastChange = 0, lastPoll = 0, watchTick = 0;

function uid(){return crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36)+Math.random().toString(36).slice(2);}
async function api(path, opts={}) {
  let r;
  try{
    r=await fetch("/api"+path,{...opts,signal:AbortSignal.timeout(path.startsWith("/live")||path==="/screen"?4000:12000),
      headers:{"content-type":"application/json",...(token?{authorization:"Bearer "+token}:{}),...(opts.headers||{})}});
  }catch{throw Object.assign(new Error("Sem conexão."),{offline:true});}
  const data=await r.json().catch(()=>({}));
  if(!r.ok)throw Object.assign(new Error(data.error||"Não foi possível concluir."),{status:r.status,offline:r.status>=500});
  return data;
}
function toast(msg){let el=$(".toast");if(!el){el=document.createElement("div");el.className="toast";document.body.append(el);}el.textContent=msg;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.remove(),3000);}
const IC={
  edit:'<path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/>',
  trash:'<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v5M14 11v5"/>',
  play:'<path d="M7 4l13 8-13 8z"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  up:'<path d="M6 15l6-6 6 6"/>',down:'<path d="M6 9l6 6 6-6"/>',
  key:'<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>',
  back:'<path d="M15 5l-7 7 7 7"/>',
  next:'<path d="M9 5l7 7-7 7"/>',
  moon:'<path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  prev2:'<path d="M18 17l-6-5 6-5M11 17l-6-5 6-5"/>',next2:'<path d="M6 7l6 5-6 5M13 7l6 5-6 5"/>',
  stop:'<rect x="6" y="6" width="12" height="12" rx="2"/>'
};
const ic=n=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;
// LetraDigital + paróquia lado a lado (no projetor, só a LetraDigital)
function brand(){
  const ld=`<span class="brand-ld"><img class="brand-mark" src="/img/ld-mark.svg" alt=""><span class="brand-name"><b>Letra</b><i>Digital</i></span></span>`;
  if(me?.role==="projector")return `<div class="brand">${ld}</div>`;
  return `<div class="brand">${ld}<span class="brand-sep"></span><img class="brand-paroquia" src="/img/paroquia-colorida.png" alt="Paróquia Nossa Senhora de Fátima"></div>`;
}
const credit=()=>`<footer class="credit"><span>Desenvolvido por</span><img src="/img/igor-cabral.png" alt="Igor Cabral — design &amp; web"></footer>`;
function shell(title,content,extra=""){app.innerHTML=`<header>${brand()}<div class="hdr-right"><span class="who hide-mobile">${esc(title)}</span><button data-action="logout">Sair</button></div></header><main class="page-in">${content}</main>${extra}${credit()}`;}
function loginView(){app.innerHTML=`<div class="login-wrap"><div class="login-hero">${brand()}</div><form class="card login" id="login-form"><h1 style="font-size:23px;margin-bottom:7px">Acesse sua conta</h1><p class="muted" style="margin-bottom:22px">Organização e projeção das celebrações.</p><div class="field"><label>Login</label><input name="login" autocomplete="username" required placeholder="Seu usuário"></div><div class="field"><label>Senha</label><input name="password" type="password" autocomplete="current-password" required placeholder="Sua senha"></div><button class="primary" type="submit">Entrar</button><p class="muted" id="login-error"></p></form>${credit()}</div>`;}
async function refresh(){
  await fontsReady;
  const newRev=(await api("/rev")).rev;
  const [newMasses,newNotices]=await Promise.all([api("/masses"),api("/notices")]);
  rev=newRev;masses=newMasses;notices=newNotices; // só troca tudo junto, nunca pela metade
  if(["coord","pascom"].includes(me.role))ministries=await api("/ministries");
  saveOffline();
}
// cópia no navegador do projetor, para continuar sem internet
function saveOffline(){
  if(me?.role!=="projector")return;
  try{localStorage.setItem(OFFLINE_KEY,JSON.stringify({me,masses,notices,rev,spot:liveMassId?{massId:liveMassId,index:liveIndex,black:liveBlack,pending:pendingSpot}:null}));}
  catch{toast("Sem espaço para guardar os slides neste navegador.");}
}
function readOffline(){try{return JSON.parse(localStorage.getItem(OFFLINE_KEY));}catch{return null;}}
function dateTime(m){return new Date(`${m.date}T${m.time}:00`);}
function controlAvailable(m){const delta=dateTime(m).getTime()-Date.now();return delta<=5*60*1000 && delta>=-5*60*60*1000;}
function coordView(){
  const ministryRows=ministries.map(m=>`<div class="item"><div class="item-main"><div class="item-title">${esc(m.name)}</div><div class="muted">Login: <b>${esc(m.login)}</b></div></div><div class="row"><button data-action="reset-pass" data-id="${m.id}">${ic("key")}Nova senha</button><button class="danger" data-action="delete-min" data-id="${m.id}">${ic("trash")}Excluir</button></div></div>`).join("")||`<div class="empty">Nenhum ministério cadastrado.</div>`;
  const massRows=masses.map(m=>`<div class="item"><div class="item-main"><div class="item-title">${brDate(m.date)} • ${esc(m.time)} — ${esc(m.title)}</div><div class="muted">${esc(m.ministry_name||"Sem ministério atribuído")}</div></div><div class="row"><button data-action="edit-missa" data-id="${m.id}">${ic("edit")}Editar</button><button class="danger" data-action="delete-mass" data-id="${m.id}">${ic("trash")}Excluir</button></div></div>`).join("")||`<div class="empty">Nenhuma missa cadastrada.</div>`;
  const em=masses.find(m=>m.id===editingMassId)||{title:"",date:"",time:"",ministry_id:""};
  const opts=ministries.map(m=>`<option value="${m.id}" ${m.id===em.ministry_id?"selected":""}>${esc(m.name)}</option>`).join("");
  shell("Coordenação",`<div class="page-head"><div><h1>Painel da coordenação</h1><div class="muted">Gerencie ministérios, celebrações e avisos.</div></div><span class="pill">Coordenação</span></div>
  <div class="grid"><section class="card"><h2>Cadastrar ministério</h2><form id="min-form" class="stack"><div class="field"><label>Nome do ministério</label><input name="name" required placeholder="Ex.: Ministério São José"></div><button class="primary">Cadastrar e gerar acesso</button></form><div class="stack" style="margin-top:18px">${ministryRows}</div></section>
  <section class="card"><h2>${editingMassId?"Editar missa":"Criar missa"}</h2><form id="mass-form" class="stack"><div class="field"><label>Identificação</label><input name="title" required value="${esc(em.title)}" placeholder="Ex.: Missa do 3º Domingo"></div><div class="grid"><div class="field"><label>Data</label><input name="date" type="date" required value="${esc(em.date)}"></div><div class="field"><label>Horário</label><input name="time" type="time" required value="${esc(em.time)}"></div></div><div class="field"><label>Ministério responsável</label><select name="ministryId"><option value="">Sem atribuição</option>${opts}</select></div><div class="row"><button class="primary">${editingMassId?"Salvar missa":"Criar missa"}</button>${editingMassId?`<button type="button" data-action="cancel-missa">Cancelar</button>`:""}</div><div class="muted">A missa é excluída sozinha 1 dia depois do horário.</div></form><div class="stack" style="margin-top:18px">${massRows}</div></section></div>
  ${noticesPanel()}`);
  afterNotices();
}
function noticesPanel(){
  const n=notices.find(x=>x.id===editingNotice)||{title:"",subtitle:"",body:""};
  return `<section class="card"><h2>${editingNotice?"Editar aviso":"Avisos da comunidade"}</h2><div class="editor-layout">
  <form id="notice-form" class="stack">
    <div class="field"><label>Título (linha colorida)</label><input name="title" maxlength="30" value="${esc(n.title)}" placeholder="Ex.: DIA 14 · SEGUNDA"></div>
    <div class="field"><label>Subtítulo (em branco)</label><input name="subtitle" maxlength="45" required value="${esc(n.subtitle)}" placeholder="Ex.: Novena de Natal"></div>
    <div class="field"><label>Texto</label><textarea name="body" maxlength="600" required placeholder="Informações do aviso...">${esc(n.body)}</textarea></div>
    <div class="field"><label>Cor</label><div class="row">${AVISO_CORES.map(c=>`<button type="button" class="swatch ${c===noticeColor?"on":""}" style="background:${c}" data-action="notice-color" data-color="${c}" aria-label="Cor ${c}"></button>`).join("")}</div></div>
    <div class="field"><label>Ícone</label><div class="row">${Object.entries(AVISO_ICONES).map(([k,v])=>`<button type="button" class="icon-btn ${k===noticeIcon?"on":""}" data-action="notice-icon" data-icon="${k}" title="${v}"><img src="/img/icons/${k}.png" alt="${v}"></button>`).join("")}</div>
      <label class="muted">Ou envie outra imagem (PNG com fundo transparente): <input type="file" id="icon-file" accept="image/*"></label></div>
    <div class="row"><button class="primary">${editingNotice?"Salvar aviso":"Adicionar aviso"}</button>${editingNotice?`<button type="button" data-action="cancel-notice">Cancelar</button>`:""}</div>
  </form>
  <aside><b>Prévia do slide</b><div id="notice-preview" style="margin-top:8px"></div></aside></div>
  <div class="stack" style="margin-top:16px">${notices.map((x,i)=>`<div class="item"><div class="thumb">${slideBox(noticeSlides(x)[0])}</div><div class="item-main grow"><b>${esc(x.subtitle||x.title)}</b><div class="muted">${esc(x.title)}</div></div><div class="row">
    <button data-action="notice-up" data-id="${x.id}" ${i?"":"disabled"} title="Mostrar antes">${ic("up")}</button><button data-action="notice-down" data-id="${x.id}" ${i<notices.length-1?"":"disabled"} title="Mostrar depois">${ic("down")}</button>
    <button data-action="edit-notice" data-id="${x.id}">${ic("edit")}Editar</button><button class="danger" data-action="delete-notice" data-id="${x.id}">${ic("trash")}Excluir</button></div></div>`).join("")||`<div class="muted">Nenhum aviso cadastrado.</div>`}</div></section>`;
}
function previewNotice(){
  const f=$("#notice-form"),el=$("#notice-preview");if(!f||!el)return;
  el.innerHTML=slideBox(noticeSlides({title:f.elements.title.value,subtitle:f.elements.subtitle.value,body:f.elements.body.value,color:noticeColor,icon:noticeIcon})[0]);
  fitSlides(el);
}
function afterNotices(){fitSlides();previewNotice();}
function pascomView(){
  shell("PASCOM",`<div class="page-head"><div><h1>Painel da PASCOM</h1><div class="muted">Gerencie os avisos exibidos nas celebrações.</div></div><span class="pill">PASCOM</span></div>${noticesPanel()}`);
  afterNotices();
}
function ministryView(){
  const mine=masses;
  if(selectedMass){
    const m=mine.find(x=>x.id===selectedMass);if(!m){selectedMass=null;return ministryView();}
    const controls=controlAvailable(m);
    shell("Editor",`<div class="page-head"><div><button data-action="back">${ic("back")}Minhas missas</button><h1 style="margin-top:12px">${esc(m.title)}</h1><div class="muted">${brDate(m.date)} • ${esc(m.time)}</div></div><button class="blue" data-action="open-control" data-id="${m.id}" id="open-control" ${controls?"":"disabled"}>${ic("play")}Abrir controle da missa</button></div>
    ${!controls?`<div class="card"><span class="pill orange">Controle ainda indisponível</span><p class="muted">O controle será liberado cinco minutos antes do horário programado.</p></div>`:""}
    <div class="editor-layout"><section><div class="row" style="justify-content:space-between;margin-bottom:12px"><div><b>Partes da celebração</b><div class="muted">Adicione, remova e reorganize livremente.</div></div><button data-action="add-section">${ic("plus")}Adicionar parte</button></div><div id="sections">${editSections.map((s,i)=>sectionEditor(s,i)).join("")}</div><button class="primary" data-action="save-sections">Salvar agora</button> <span class="muted" id="save-status">As alterações são salvas automaticamente.</span></section><aside><div class="page-head"><b>Prévia da apresentação</b><span class="pill" id="slide-count"></span></div><div class="preview-list" id="preview-list"></div></aside></div>`);
    updatePreview();
    return;
  }
  shell("Ministério",`<div class="page-head"><div><h1>Minhas missas</h1><div class="muted">Celebrações atribuídas ao seu ministério.</div></div><span class="pill">Ministério</span></div>${mine.map(m=>`<div class="item"><div class="item-main"><div class="item-title">${brDate(m.date)} • ${esc(m.time)}</div><div>${esc(m.title)}</div><div class="muted">${esc(m.ministry_name||"")}</div></div><button class="primary" data-action="edit-mass" data-id="${m.id}">${ic("edit")}Editar slides</button></div>`).join("")||`<div class="empty">Nenhuma missa atribuída ainda.</div>`}`);
}
function sectionEditor(s,i){return `<div class="section-editor" data-section="${i}"><div class="section-top"><input aria-label="Nome da parte" data-field="name" value="${esc(s.name)}"><button title="Mover para cima" data-action="move-up" data-index="${i}" ${i===0?"disabled":""}>${ic("up")}</button><button title="Mover para baixo" data-action="move-down" data-index="${i}" ${i===editSections.length-1?"disabled":""}>${ic("down")}</button><button class="danger" title="Remover parte" data-action="remove-section" data-index="${i}">${ic("trash")}</button></div><textarea data-field="text" placeholder="Cole aqui a letra. Uma linha em branco inicia um novo bloco de texto.">${esc(s.text)}</textarea></div>`;}
const massList=(action,label)=>masses.map(m=>`<div class="item"><div class="item-main"><div class="item-title">${brDate(m.date)} • ${esc(m.time)}${m.id===screenMass?` <span class="pill green">No projetor</span>`:""}</div><div>${esc(m.title)}</div><div class="muted">${esc(m.ministry_name||"Sem ministério")}</div></div><button class="primary" data-action="${action}" data-id="${m.id}">${ic("play")}${label}</button></div>`).join("")||`<div class="empty">Nenhuma missa cadastrada.</div>`;
function projectorView(){
  shell("Projetor",`<div class="page-head"><div><h1>Projetor</h1><div class="muted">A missa abre sozinha 5 minutos antes, ou escolha abaixo.</div></div><span class="pill" id="offline-status">Guardando para uso sem internet...</span></div>${massList("project","Projetar")}<p class="muted">Passador USB: avançar/voltar. Teclas B ou ponto: escurecer (mostra a logo). Esc: sair da projeção.</p>`);
  offlineReady();
}
function offlineReady(){
  const set=(ok,text)=>{const el=$("#offline-status");if(el){el.textContent=text;el.className=`pill ${ok?"green":"orange"}`;}};
  if(!("serviceWorker" in navigator))return set(false,"Sem modo offline: abra por localhost ou HTTPS");
  navigator.serviceWorker.ready.then(()=>set(true,online?"Pronto para funcionar sem internet":"Sem internet: usando a cópia salva"));
}
function soundView(){
  shell("Som",`<div class="page-head"><div><h1>Controle do projetor</h1><div class="muted">Escolha a missa exibida e controle os slides a qualquer momento.</div></div><span class="pill">Responsável do som</span></div>${screenMass?`<div class="row" style="margin-bottom:12px"><button class="danger" data-action="screen-off">${ic("stop")}Encerrar projeção</button></div>`:`<div class="card"><span class="pill orange">O projetor está sem apresentação</span></div>`}${massList("sound-open","Mostrar e controlar")}`);
}
function makeDeck(m){return buildDeck(m,notices);}
function updatePreview(){
  const m=masses.find(x=>x.id===selectedMass),el=$("#preview-list");if(!m||!el)return;
  const deck=makeDeck({...m,sections:editSections});
  el.innerHTML=deck.map(s=>slideBox(s)).join("");
  $("#slide-count").textContent=`${deck.length} slides`;
  fitSlides(el);
}
function scheduleSave(){
  unsaved=true;clearTimeout(saveTimer);saveTimer=setTimeout(saveNow,600);
  const st=$("#save-status");if(st)st.textContent="Salvando...";
}
function saveNow(){
  clearTimeout(saveTimer);
  if(!unsaved||!selectedMass)return saveQueue;
  unsaved=false;
  const id=selectedMass,sections=JSON.parse(JSON.stringify(editSections));
  saveQueue=saveQueue.then(async()=>{
    try{
      await api(`/masses/${id}/content`,{method:"PUT",body:JSON.stringify({sections})});
      const m=masses.find(x=>x.id===id);if(m)m.sections=sections;
      const st=$("#save-status");if(st&&!unsaved)st.textContent="Salvo.";
    }catch(e){unsaved=true;toast("Não foi salvo: "+e.message);}
  });
  return saveQueue;
}
function drawStage(){
  if(!liveDeck.length)return;
  liveIndex=Math.max(0,Math.min(liveIndex,liveDeck.length-1));
  liveFrame.innerHTML=slideHTML(liveBlack?{type:"descanso"}:liveDeck[liveIndex]);
  hud.textContent=`${liveIndex+1} / ${liveDeck.length}`;
  fitSlides(stage);
}
// os envios saem em fila, para a internet não entregar um slide antigo depois do novo
function sendLive(){
  sendSeq++;sending++;lastChange=Date.now();saveOffline();
  const id=liveMassId,body=JSON.stringify({currentIndex:liveIndex,black:liveBlack});
  sendQueue=sendQueue.then(async()=>{
    try{await api(`/live/${id}`,{method:"PUT",body});pendingSpot=false;}
    catch(e){
      if(isProjector&&e.offline)pendingSpot=true; // o projetor segue sozinho e envia a posição depois
      else if(!isProjector)toast(e.message);
    }
    finally{sending--;saveOffline();}
  });
  return sendQueue;
}
// o conteúdo mudou: recarrega e mantém na tela o mesmo slide
async function reloadContent(){
  await refresh();
  const m=masses.find(x=>x.id===liveMassId);if(!m)return false;
  const old=liveDeck.slice(0,liveIndex+1).map(s=>s.key).reverse();
  liveDeck=makeDeck(m);
  const key=old.find(k=>liveDeck.some(s=>s.key===k));
  liveIndex=Math.max(0,liveDeck.findIndex(s=>s.key===key));
  return true;
}
function redraw(){if(!stage.classList.contains("hidden"))drawStage();else if($(".control-wrap"))renderControl();}
async function pollLive(){
  if(!liveMassId||ticking)return;
  // economiza o limite gratuito: celular com a tela apagada não consulta; parado há 30 min, consulta a cada 5 s
  if(!isProjector&&document.hidden)return;
  const now=Date.now();if(now-lastChange>30*60*1000&&now-lastPoll<5000)return;
  lastPoll=now;ticking=true;const seq=sendSeq,busy=sending,was=online;
  try{
    const s=await api(`/live/${liveMassId}`);online=true;
    if(!liveMassId)return;
    if(["projector","sound"].includes(me.role)&&(pendingScreen||screenSeq===null||s.screen.seq>screenSeq)){
      const before=liveMassId;await followScreen(s.screen);
      if(liveMassId!==before)return;
    }
    if(isProjector&&pendingSpot){await sendLive();return;} // o que foi feito sem internet prevalece
    if(s.rev!==rev){
      lastChange=now;
      if(await reloadContent()){redraw();if(isProjector)await sendLive();} // só o projetor grava a nova posição
      else leaveMass();
    }else if(seq===sendSeq&&!sending&&!busy&&(Number(s.current_index)!==liveIndex||!!s.black!==liveBlack)){
      lastChange=now;liveIndex=Number(s.current_index)||0;liveBlack=!!s.black;redraw();saveOffline();
    }else if(!was)redraw();
  }
  catch(e){
    if(e.status===404)leaveMass();
    else{online=false;if(was&&$(".control-wrap"))renderControl();} // mantém os slides carregados
  }
  finally{ticking=false;}
}
function startPolling(){clearInterval(pollTimer);lastChange=Date.now();lastPoll=0;pollTimer=setInterval(pollLive,1000);}
async function startPresentation(id,projector=false){
  await fontsReady;
  const m=masses.find(x=>x.id===id);if(!m)return;
  const saved=readOffline()?.spot;
  liveMassId=id;liveDeck=makeDeck(m);liveIndex=0;liveBlack=false;isProjector=projector;pendingSpot=false;
  if(saved?.massId===id){liveIndex=saved.index;liveBlack=saved.black;pendingSpot=saved.pending;}
  stage.classList.remove("hidden");drawStage();
  if(!pendingSpot){try{const s=await api(`/live/${id}`);liveIndex=Number(s.current_index)||0;liveBlack=!!s.black;drawStage();}catch{}}
  saveOffline();startPolling();
  if(projector){document.documentElement.requestFullscreen?.().catch(()=>{});}
}
function stopPresentation(){
  clearInterval(pollTimer);stage.classList.add("hidden");liveMassId=null;liveDeck=[];pendingSpot=false;saveOffline();
  if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});
}
// a missa em exibição foi excluída
function leaveMass(){
  if(isProjector){stopPresentation();projectorView();}
  else{clearInterval(pollTimer);liveMassId=null;selectedMass=null;route();toast("Essa missa não existe mais.");}
}
async function publishScreen(massId){
  screenMass=massId;
  try{const s=await api("/screen",{method:"PUT",body:JSON.stringify({massId})});screenSeq=s.seq;pendingScreen=false;}
  catch(e){if(e.offline&&me?.role==="projector")pendingScreen=true;else toast(e.message);}
}
async function openOnProjector(id){await startPresentation(id,true);await publishScreen(id);}
// o projetor obedece a escolha do som; o som acompanha o que está no projetor
async function followScreen(data){
  if(screenBusy||!["projector","sound"].includes(me?.role))return;
  screenBusy=true;
  try{
    if(pendingScreen){await publishScreen(screenMass);return;}
    const s=data||await api("/screen");
    if(s.rev!==undefined)seenRev=s.rev;
    if(screenSeq!==null&&s.seq<=screenSeq)return; // resposta antiga não desfaz a escolha mais nova
    screenSeq=s.seq;screenMass=s.massId;
    if(s.massId&&!masses.some(m=>m.id===s.massId))await refresh();
    if(me.role==="projector"){
      if(!s.massId){if(liveMassId){stopPresentation();projectorView();}}
      else if(s.massId!==liveMassId)await startPresentation(s.massId,true);
    }else if($(".control-wrap")){
      if(s.massId&&s.massId!==liveMassId)await controlView(s.massId);else renderControl();
    }else soundView();
  }catch{/* sem conexão: tenta de novo */}
  finally{screenBusy=false;}
}
// 5 minutos antes, o projetor abre a missa sozinho (uma única vez por missa)
async function autoOpen(){
  if(me?.role!=="projector")return;
  const due=masses.filter(controlAvailable).sort((a,b)=>dateTime(b)-dateTime(a))[0];
  if(!due||autoOpened.has(due.id))return;
  autoOpened.add(due.id);
  if(liveMassId!==due.id)await openOnProjector(due.id);
}
async function changeSlide(delta){if(!liveMassId)return;liveIndex=Math.max(0,Math.min(liveDeck.length-1,liveIndex+delta));liveBlack=false;redraw();await sendLive();}
async function setBlack(value){liveBlack=value;redraw();await sendLive();}
async function controlView(id){
  await fontsReady;
  const m=masses.find(x=>x.id===id);if(!m)return;
  liveMassId=id;liveDeck=makeDeck(m);liveIndex=0;liveBlack=false;isProjector=false;
  renderControl();
  try{const s=await api(`/live/${id}`);liveIndex=Number(s.current_index)||0;liveBlack=!!s.black;renderControl();}catch{}
  startPolling();
}
function liveParts(){
  const parts=[];liveDeck.forEach((s,i)=>{if(s.label&&parts[parts.length-1]?.label!==s.label)parts.push({label:s.label,index:i});});
  return parts;
}
function renderControl(){
  const parts=liveParts(),at=parts.filter(p=>p.index<=liveIndex).length-1;
  const before=parts[liveIndex>parts[at]?.index?at:at-1],after=parts[at+1];
  const s=liveDeck[liveIndex],sound=me.role==="sound";
  const side=(label,x)=>`<div><small>${label}${x?.type==="branco"?" (slide vazio)":""}</small>${x?slideBox(x):`<div class="sbox"></div>`}</div>`;
  app.innerHTML=`<header>${brand()}<button data-action="close-control">${ic("back")}Voltar</button></header><main class="control-wrap page-in"><div class="control-panel"><div class="row" style="justify-content:space-between"><b>Controle da celebração</b><span class="pill ${online?"green":"orange"}">${online?"Conectado":"Sem conexão"}</span></div>
  <div class="control-now"><small>SLIDE ATUAL ${liveIndex+1} / ${liveDeck.length}${s?.label?" • "+esc(s.label.toUpperCase()):""}${liveBlack?" • TELA ESCURECIDA":""}</small>${slideBox(liveBlack?{type:"descanso"}:s)}</div>
  ${sound?`<div class="row" style="justify-content:space-between;margin:8px 0"><span class="pill ${screenMass===liveMassId?"green":"orange"}">${screenMass===liveMassId?"No projetor":"Fora do projetor"}</span>${screenMass===liveMassId?`<button data-action="screen-off">Encerrar projeção</button>`:`<button data-action="sound-open" data-id="${liveMassId}">Mostrar no projetor</button>`}</div>`:""}
  <div class="control-sides">${side("ANTERIOR",liveDeck[liveIndex-1])}${side("PRÓXIMO",liveDeck[liveIndex+1])}</div>
  <div class="control-actions"><button data-action="control-prev">${ic("back")}Anterior</button><button class="blue" data-action="control-next">Próximo${ic("next")}</button><button data-action="jump" data-index="${before?before.index:0}">${ic("prev2")}Parte anterior</button><button data-action="jump" data-index="${after?after.index:liveDeck.length-1}">Próxima parte${ic("next2")}</button><button class="wide" data-action="black">${liveBlack?ic("sun")+"Restaurar tela":ic("moon")+"Escurecer tela (mostra a logo)"}</button></div>
  <div class="control-box"><small>IR DIRETO PARA</small><div class="row" style="margin-top:8px">${parts.map((p,n)=>`<button class="${n===at?"blue":""}" data-action="jump" data-index="${p.index}">${esc(p.label)}</button>`).join("")}</div></div>
  ${sound?`<div class="control-box"><small>TODOS OS SLIDES</small><div class="all-slides">${liveDeck.map((x,i)=>`<button class="${i===liveIndex?"on":""}" data-action="jump" data-index="${i}" aria-label="Slide ${i+1}">${slideBox(x)}</button>`).join("")}</div></div>`:""}
  </div><p class="muted" style="text-align:center;margin-top:12px">O passador USB e o celular compartilham a mesma posição dos slides.</p></main>${credit()}`;
  fitSlides(app);
}
function clearSession(){
  token="";me=null;screenSeq=null;screenMass=null;autoOpened.clear();
  localStorage.removeItem("ld_token");localStorage.removeItem(OFFLINE_KEY);
}
async function loadApp(){
  if(!token){loginView();return;}
  try{me=await api("/me");await refresh();}
  catch(e){
    if(e.status===401){clearSession();return loginView();}
    const copy=readOffline();
    if(!copy){ // sem conexão e sem cópia: mantém o login e tenta de novo
      app.innerHTML=`<div class="login-wrap"><div class="login-hero">${brand()}</div><div class="card login"><p style="margin:0;text-align:center">Sem conexão. Tentando novamente...</p></div></div>`;
      return void setTimeout(loadApp,4000);
    }
    ({me,masses,notices,rev}=copy);online=false;await fontsReady;projectorView();
    if(copy.spot){autoOpened.add(copy.spot.massId);await startPresentation(copy.spot.massId,true);}
    return;
  }
  route();
  if(me.role==="projector"){await followScreen();await autoOpen();}
}
function route(){
  if(me.role==="coord"||me.role==="pascom")coordView();
  else if(me.role==="ministry")ministryView();
  else if(me.role==="sound"){soundView();followScreen();}
  else projectorView();
}

document.addEventListener("submit",async e=>{
  e.preventDefault();const f=e.target,d=Object.fromEntries(new FormData(f));
  try{
    if(f.id==="login-form"){const r=await api("/login",{method:"POST",body:JSON.stringify(d)});token=r.token;localStorage.setItem("ld_token",token);await loadApp();return;}
    if(f.id==="min-form"){const r=await api("/ministries",{method:"POST",body:JSON.stringify(d)});await refresh();coordView();alert(`Acesso criado!\nLogin: ${r.login}\nSenha: ${r.password}\nAnote e entregue ao ministério.`);return;}
    if(f.id==="mass-form"){const id=editingMassId;await api(id?`/masses/${id}`:"/masses",{method:id?"PATCH":"POST",body:JSON.stringify(d)});editingMassId=null;await refresh();coordView();toast(id?"Missa atualizada.":"Missa cadastrada.");return;}
    if(f.id==="notice-form"){await api(editingNotice?`/notices/${editingNotice}`:"/notices",{method:editingNotice?"PUT":"POST",body:JSON.stringify({...d,color:noticeColor,icon:noticeIcon})});const msg=editingNotice?"Aviso atualizado.":"Aviso adicionado.";resetNotice();await refresh();route();toast(msg);return;}
  }catch(err){if(f.id==="login-form")$("#login-error").textContent=err.message;else toast(err.message);}
});

document.addEventListener("click",async e=>{
  const b=e.target.closest("[data-action]");if(!b)return;
  const a=b.dataset.action,id=b.dataset.id;
  try{
    if(a==="logout"){await saveNow();await api("/logout",{method:"POST"}).catch(()=>{});stopPresentation();clearSession();selectedMass=null;editingMassId=null;resetNotice();loginView();}
    if(a==="reset-pass"){const r=await api(`/ministries/${id}/reset`,{method:"POST"});alert("Nova senha: "+r.password);}
    if(a==="delete-min"&&confirm("Excluir este ministério?")){await api(`/ministries/${id}`,{method:"DELETE"});await refresh();coordView();}
    if(a==="edit-missa"){editingMassId=id;coordView();$("#mass-form").scrollIntoView({block:"center"});}
    if(a==="cancel-missa"){editingMassId=null;coordView();}
    if(a==="delete-mass"&&confirm("Excluir esta missa?")){await api(`/masses/${id}`,{method:"DELETE"});if(id===editingMassId)editingMassId=null;await refresh();coordView();}
    if(a==="delete-notice"&&confirm("Excluir este aviso?")){await api(`/notices/${id}`,{method:"DELETE"});if(id===editingNotice)resetNotice();await refresh();route();}
    if(a==="notice-up"||a==="notice-down"){await api(`/notices/${id}/move`,{method:"POST",body:JSON.stringify({dir:a==="notice-up"?-1:1})});await refresh();route();}
    if(a==="edit-notice"){const n=notices.find(x=>x.id===id);editingNotice=id;noticeIcon=n.icon;noticeColor=n.color;route();$("#notice-form").scrollIntoView({block:"center"});}
    if(a==="cancel-notice"){resetNotice();route();}
    if(a==="notice-color"){noticeColor=b.dataset.color;document.querySelectorAll(".swatch").forEach(x=>x.classList.toggle("on",x===b));previewNotice();}
    if(a==="notice-icon"){noticeIcon=b.dataset.icon;document.querySelectorAll(".icon-btn").forEach(x=>x.classList.toggle("on",x===b));previewNotice();}
    if(a==="edit-mass"){selectedMass=id;const m=masses.find(x=>x.id===id);editSections=JSON.parse(JSON.stringify(m.sections||[]));ministryView();}
    if(a==="back"){await saveNow();selectedMass=null;ministryView();}
    if(a==="add-section"){syncEditorDOM();editSections.push({id:uid(),name:"Nova parte",text:""});ministryView();scheduleSave();}
    if(a==="remove-section"){syncEditorDOM();editSections.splice(Number(b.dataset.index),1);ministryView();scheduleSave();}
    if(a==="move-up"||a==="move-down"){syncEditorDOM();const i=Number(b.dataset.index),j=i+(a==="move-up"?-1:1);[editSections[i],editSections[j]]=[editSections[j],editSections[i]];ministryView();scheduleSave();}
    if(a==="save-sections"){syncEditorDOM();unsaved=true;await saveNow();if(!unsaved)toast("Letras salvas.");}
    if(a==="open-control"){const m=masses.find(x=>x.id===id);if(!controlAvailable(m)){toast("O controle será liberado cinco minutos antes da missa.");return;}await saveNow();await refresh();await controlView(id);}
    if(a==="project"){await openOnProjector(id);}
    if(a==="sound-open"){await publishScreen(id);await controlView(id);}
    if(a==="screen-off"){await publishScreen(null);clearInterval(pollTimer);liveMassId=null;soundView();}
    if(a==="close-control"){clearInterval(pollTimer);liveMassId=null;selectedMass=null;await refresh();route();}
    if(a==="control-prev")await changeSlide(-1);
    if(a==="control-next")await changeSlide(1);
    if(a==="black")await setBlack(!liveBlack);
    if(a==="jump"){liveIndex=Number(b.dataset.index);liveBlack=false;renderControl();await sendLive();}
  }catch(err){toast(err.message);}
});
function syncEditorDOM(){
  const cards=[...document.querySelectorAll(".section-editor")];
  if(cards.length)editSections=cards.map(c=>({id:editSections[Number(c.dataset.section)]?.id||uid(),name:c.querySelector('[data-field="name"]').value,text:c.querySelector('[data-field="text"]').value}));
}
document.addEventListener("input",e=>{
  if(e.target.closest(".section-editor")){syncEditorDOM();updatePreview();scheduleSave();}
  if(e.target.closest("#notice-form")&&e.target.type!=="file")previewNotice();
});
document.addEventListener("change",async e=>{
  if(e.target.id!=="icon-file"||!e.target.files[0])return;
  try{
    const img=await createImageBitmap(e.target.files[0]),k=Math.min(1,400/Math.max(img.width,img.height));
    const c=document.createElement("canvas");c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);
    c.getContext("2d").drawImage(img,0,0,c.width,c.height);
    noticeIcon=c.toDataURL("image/png");
    document.querySelectorAll(".icon-btn").forEach(x=>x.classList.remove("on"));previewNotice();
  }catch{toast("Não foi possível ler a imagem.");}
});
function resetNotice(){editingNotice=null;noticeIcon="alerta";noticeColor=AVISO_CORES[0];}
document.addEventListener("keydown",async e=>{
  if(stage.classList.contains("hidden")||!isProjector)return;
  if(e.key==="F5"){e.preventDefault();document.documentElement.requestFullscreen?.().catch(()=>{});return;}
  if(["ArrowRight","ArrowDown","PageDown"," ","Enter"].includes(e.key)){e.preventDefault();await changeSlide(1);}
  else if(["ArrowLeft","ArrowUp","PageUp","Backspace"].includes(e.key)){e.preventDefault();await changeSlide(-1);}
  else if(["b","B","."].includes(e.key)){e.preventDefault();await setBlack(!liveBlack);}
  else if(e.key==="Escape"){stopPresentation();projectorView();await publishScreen(null);projectorView();}
  else if(e.key==="Home"){liveIndex=0;drawStage();await sendLive();}
  else if(e.key==="End"){liveIndex=liveDeck.length-1;drawStage();await sendLive();}
});
stage.addEventListener("click",()=>{if(isProjector)changeSlide(1);});
window.addEventListener("beforeunload",e=>{clearInterval(pollTimer);if(unsaved){saveNow();e.preventDefault();}});
window.addEventListener("resize",()=>fitSlides());
// a cada 5 s: abre a missa no projetor, atualiza prévias e libera o botão de controle
async function watch(){
  if(!me||!token)return;
  try{
    // projetor e som já recebem a revisão junto com a consulta do projetor
    const shared=["projector","sound"].includes(me.role);
    const latest=liveMassId?null:shared?seenRev:(watchTick++%2||document.hidden)?null:(await api("/rev")).rev;
    if(latest!==null&&latest!==rev){
      await refresh();
      if(me.role==="projector")projectorView();
      else if(me.role==="sound")soundView();
      else if(me.role==="ministry"){
        if(!selectedMass)ministryView();
        else if($("#preview-list")){ // mudou fora daqui: não sobrescreve o que está sendo digitado
          const m=masses.find(x=>x.id===selectedMass);
          if(!m){selectedMass=null;ministryView();}else updatePreview();
        }
      }
    }
    const btn=$("#open-control");if(btn){const m=masses.find(x=>x.id===selectedMass);btn.disabled=!m||!controlAvailable(m);}
  }catch{}
  await autoOpen(); // funciona também sem internet
}
setInterval(watch,5000);
setInterval(()=>{if(!liveMassId)followScreen();},3000); // durante a apresentação, vai junto com os slides
if("serviceWorker" in navigator)navigator.serviceWorker.register("/sw.js").catch(()=>{});
loadApp();
