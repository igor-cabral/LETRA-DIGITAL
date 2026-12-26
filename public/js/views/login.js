import { app, brand, credit, setView } from "../ui.js";

export function loginView() {
  setView("login");
  app.innerHTML = `<div class="login-wrap"><div class="login-hero">${brand()}</div>
<form class="card login" id="login-form">
  <h1 style="font-size:23px;margin-bottom:7px">Acesse sua conta</h1>
  <p class="muted" style="margin-bottom:22px">Organização e projeção das celebrações.</p>
  <div class="field"><label>Login</label><input name="login" autocomplete="username" required placeholder="Seu usuário"></div>
  <div class="field"><label>Senha</label><input name="password" type="password" autocomplete="current-password" required placeholder="Sua senha"></div>
  <button class="primary" type="submit">Entrar</button>
  <p class="muted" id="login-error"></p>
</form>${credit()}</div>`;
}

/** Sem internet e sem cópia guardada: mantém o login e tenta de novo (quem chama agenda a nova tentativa). */
export function waitingView() {
  setView("offline");
  app.innerHTML = `<div class="login-wrap"><div class="login-hero">${brand()}</div><div class="card login"><p style="margin:0;text-align:center">Sem conexão. Tentando novamente...</p></div></div>`;
}
