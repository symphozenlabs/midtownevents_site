import { mkdir, readFile, writeFile } from 'node:fs/promises';
import pg from 'pg';
import { firstEvent } from './event.js';

const MAX_TRIES = 5;
const WINDOW_MINUTES = 15;

function postgresStore(connectionString) {
  const pool = new pg.Pool({ connectionString, max: 2, connectionTimeoutMillis: 8000 });
  pool.on('error', (error) => console.error('Database connection lost', error));
  let ready;
  const query = async (text, values) => {
    ready ??= pool
      .query(
        `create table if not exists site_event (id int primary key check (id = 1), data jsonb not null, updated_at timestamptz not null default now());
         create table if not exists login_tries (ip text primary key, tries int not null, started_at timestamptz not null);
         create table if not exists admin_login (id int primary key check (id = 1), data jsonb not null);`
      )
      .catch((error) => {
        ready = undefined;
        throw error;
      });
    await ready;
    return (await pool.query(text, values)).rows;
  };

  return {
    async getEvent() {
      const [row] = await query('select data from site_event where id = 1');
      return row?.data ?? firstEvent;
    },
    async saveEvent(event) {
      await query(
        `insert into site_event (id, data) values (1, $1)
         on conflict (id) do update set data = excluded.data, updated_at = now()`,
        [JSON.stringify(event)]
      );
    },
    async getLogin() {
      const [row] = await query('select data from admin_login where id = 1');
      return row?.data ?? null;
    },
    /** Saves the login unless this setup code was already used. Returns whether it was saved. */
    async createLogin(login) {
      const rows = await query(
        `insert into admin_login as a (id, data) values (1, $1)
         on conflict (id) do update set data = excluded.data where a.data->>'usedCode' <> excluded.data->>'usedCode'
         returning id`,
        [JSON.stringify(login)]
      );
      return rows.length === 1;
    },
    /** Counts this try and says whether it may go ahead. One statement, so parallel tries can't slip past. */
    async allowTry(ip) {
      const [row] = await query(
        `insert into login_tries as t (ip, tries, started_at) values ($1, 1, now())
         on conflict (ip) do update set
           tries = case when t.started_at < now() - make_interval(mins => $2) then 1 else t.tries + 1 end,
           started_at = case when t.started_at < now() - make_interval(mins => $2) then now() else t.started_at end
         returning tries`,
        [ip, WINDOW_MINUTES]
      );
      return row.tries <= MAX_TRIES;
    },
    async clearTries(ip) {
      await query('delete from login_tries where ip = $1', [ip]);
    }
  };
}

// For your own computer only: keeps the event and login in .data/.
function fileStore() {
  const dir = new URL('../.data/', import.meta.url);
  const tries = new Map();
  const read = async (name, fallback) => {
    try {
      return JSON.parse(await readFile(new URL(name, dir), 'utf8'));
    } catch (error) {
      if (error.code === 'ENOENT') return fallback;
      throw error;
    }
  };
  const write = async (name, data) => {
    await mkdir(dir, { recursive: true });
    await writeFile(new URL(name, dir), JSON.stringify(data, null, 2), { mode: 0o600 });
  };
  return {
    getEvent: () => read('event.json', firstEvent),
    saveEvent: (event) => write('event.json', event),
    getLogin: () => read('login.json', null),
    async createLogin(login) {
      const current = await read('login.json', null);
      if (current?.usedCode === login.usedCode) return false;
      await write('login.json', login);
      return true;
    },
    async allowTry(ip) {
      const now = Date.now();
      let entry = tries.get(ip);
      if (!entry || now - entry.start > WINDOW_MINUTES * 60e3) tries.set(ip, (entry = { count: 0, start: now }));
      return ++entry.count <= MAX_TRIES;
    },
    async clearTries(ip) {
      tries.delete(ip);
    }
  };
}

let store;
export function getStore() {
  if (!store) {
    if (process.env.DATABASE_URL) store = postgresStore(process.env.DATABASE_URL);
    else if (process.env.VERCEL) throw new Error('DATABASE_URL is missing. Connect the Neon database in Vercel.');
    else store = fileStore();
  }
  return store;
}
