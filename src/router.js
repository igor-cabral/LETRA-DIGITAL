// Tabela de rotas: cada uma declara método, caminho, quem pode usar e o que faz.
//
//   route("PUT", "/masses/:id/content", ANY, saveContent)
//
// `access` pode ser PUBLIC (sem login), ANY (qualquer perfil logado) ou a lista de perfis permitidos.

export const PUBLIC = "public";
export const ANY = "any";

const compile = path => new RegExp(`^${path.replace(/:(\w+)/g, "(?<$1>[^/]+)")}$`);

export const route = (method, path, access, handler) => ({ method, pattern: compile(path), access, handler });

export function findRoute(routes, method, path) {
  for (const candidate of routes) {
    if (candidate.method !== method) continue;
    const match = candidate.pattern.exec(path);
    if (match) return { route: candidate, params: { ...match.groups } };
  }
  return null;
}
