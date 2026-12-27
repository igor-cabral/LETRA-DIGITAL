// Mesma interface de src/store/index.js, sobre o SQLite do Node. Só para testes e uso local.
/** Bancos locais criados antes da v0.7.0 ganham as colunas novas (as tabelas novas o schema.sql já cria). */
export function migrate(db) {
  const columns = db.prepare("PRAGMA table_info(masses)").all().map(column => column.name);
  if (!columns.includes("template_id")) db.exec("ALTER TABLE masses ADD COLUMN template_id TEXT");
  if (!columns.includes("format_json")) db.exec("ALTER TABLE masses ADD COLUMN format_json TEXT NOT NULL DEFAULT '{}'");
}

export function sqliteStore(db) {
  const where = (w = {}) => {
    const cols = Object.keys(w);
    return { sql: cols.length ? " WHERE " + cols.map(c => `${c} IS ?`).join(" AND ") : "", args: cols.map(c => w[c]) };
  };
  const run = (sql, ...args) => db.prepare(sql).run(...args);
  const one = (sql, ...args) => db.prepare(sql).get(...args) ?? null;
  const insertSQL = (table, row) => `INSERT INTO ${table}(${Object.keys(row)}) VALUES(${Object.keys(row).map(() => "?")})`;
  const rev = () => Number(one("SELECT value FROM meta WHERE key='rev'")?.value || 0);
  const touch = () => run("INSERT INTO meta(key,value) VALUES('rev',1) ON CONFLICT(key) DO UPDATE SET value=value+1");
  const screen = () => { const r = one("SELECT mass_id, seq FROM screen WHERE id=1"); return r ? { massId: r.mass_id, seq: Number(r.seq) } : null; };
  return {
    async list(table, { where: w, order, columns = "*" } = {}) {
      const f = where(w);
      return db.prepare(`SELECT ${columns} FROM ${table}${f.sql}${order ? ` ORDER BY ${order}` : ""}`).all(...f.args);
    },
    async get(table, w, columns = "*") { const f = where(w); return one(`SELECT ${columns} FROM ${table}${f.sql} LIMIT 1`, ...f.args); },
    async insert(table, row) { run(insertSQL(table, row), ...Object.values(row)); },
    async upsert(table, row, key) {
      const set = Object.keys(row).filter(c => c !== key).map(c => `${c}=excluded.${c}`);
      run(`${insertSQL(table, row)} ON CONFLICT(${key}) DO UPDATE SET ${set}`, ...Object.values(row));
    },
    async update(table, w, patch) {
      const f = where(w);
      run(`UPDATE ${table} SET ${Object.keys(patch).map(c => `${c}=?`)}${f.sql}`, ...Object.values(patch), ...f.args);
    },
    async remove(table, w) { const f = where(w); run(`DELETE FROM ${table}${f.sql}`, ...f.args); },
    async poll(tokenHash, massId) {
      return {
        user: one("SELECT role, ministry_id FROM sessions WHERE token_hash=? AND expires_at>?", tokenHash, Math.floor(Date.now() / 1000)),
        rev: rev(), screen: screen(),
        mass: massId ? one("SELECT id,date,time,ministry_id FROM masses WHERE id=?", massId) : null,
        live: massId ? one("SELECT current_index,black,updated_at FROM live_states WHERE mass_id=?", massId) : null
      };
    },
    async touch() { touch(); },
    async setScreen(massId) {
      run("INSERT INTO screen(id,mass_id,seq) VALUES(1,?,1) ON CONFLICT(id) DO UPDATE SET mass_id=excluded.mass_id, seq=seq+1", massId);
      return screen();
    },
    async cleanup(limit) {
      const gone = Number(run("DELETE FROM masses WHERE date || 'T' || time <= ?", limit).changes);
      run("DELETE FROM sessions WHERE expires_at<=?", Math.floor(Date.now() / 1000));
      if (gone) touch();
      return gone;
    },
    async loginAttempt(ipKey, loginKey) {
      const now = Math.floor(Date.now() / 1000);
      run("DELETE FROM login_attempts WHERE at < ?", now - 900);
      const count = k => Number(one("SELECT COUNT(*) AS n FROM login_attempts WHERE key=?", k).n);
      if (count(ipKey) >= 10 || count(loginKey) >= 50) return false;
      for (const k of [ipKey, loginKey]) run("INSERT INTO login_attempts(key,at) VALUES(?,?)", k, now);
      return true;
    }
  };
}
