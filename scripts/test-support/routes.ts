import { randomUUID } from 'node:crypto';
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const require = createRequire(import.meta.url);

/** Runs the real route code with isolated Supabase and Razorpay boundaries. */
export async function loadRoute(file: string, fixtures: any) {
  const result = await build({
    entryPoints: [resolve(file)], bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external',
    plugins: [{
      name: 'isolated-services',
      setup(builder) {
        builder.onResolve({ filter: /serverSupabase$|driveUpload$|serverAuth$|^razorpay$|^resend$/ }, ({ path }) => ({ path, namespace: 'fixtures' }));
        builder.onLoad({ filter: /.*/, namespace: 'fixtures' }, ({ path }) => ({ contents:
          path === 'resend' && fixtures.send ? 'export class Resend { emails = {send:__fixtures.send} }' :
          path === 'resend' ? 'export class Resend { emails = {send:async()=>({error:null})} }' :
          path === 'razorpay' ? 'export default class Razorpay { constructor() { return __fixtures.gateway; } }' :
          path.endsWith('driveUpload') ? 'export const { uploadFileToDrive, getDriveAccessToken, makeDriveFilePublic } = __fixtures.drive;' :
          path.endsWith('serverAuth') ? 'export const requireAdmin = async () => __fixtures.admin;' :
          'export const createServerClient = () => __fixtures.db;', loader: 'js' }));
      },
    }],
  });
  const module = { exports: {} as any };
  new Function('__fixtures', 'require', 'module', 'exports', result.outputFiles[0].text)(fixtures, require, module, module.exports);
  return module.exports;
}

export function database(seed: Record<string, any[]>) {
  const tables = structuredClone(seed);
  const queries: any[] = [];
  return {
    tables, queries,
    auth: { getUser: async (token: string) => ({ data: { user: token === 'test-token' ? { id: 'buyer' } : null }, error: token !== 'test-token' ? { message: 'Invalid token' } : null }) },
    from(table: string) {
      let skipExisting=false;
      let operation = 'select', values: any, columns = '*', single = false, conflict = 'id', limit = Infinity;
      const ordering: Array<{ key: string; ascending: boolean }> = [];
      const filters: Array<(row: any) => boolean> = [];
      const query: any = {
        select(value = '*') { columns = value; return query; },
        insert(value: any) { operation = 'insert'; values = value; return query; },
        upsert(value: any, options?: { onConflict?: string; ignoreDuplicates?:boolean }) { skipExisting=!!options?.ignoreDuplicates;operation = 'upsert'; values = value; conflict = options?.onConflict || 'id'; return query; },
        update(value: any) { operation = 'update'; values = value; return query; },
        delete() { operation = 'delete'; return query; },
        is(key: string, value: null) { filters.push(row => row[key] === value); return query; },
        eq(key: string, value: any) { filters.push(row => row[key] === value); return query; },
        in(key: string, values: any[]) { filters.push(row => values.includes(row[key])); return query; },
        gte(key: string, value: any) { filters.push(row => row[key] >= value); return query; },
        lte(key: string, value: any) { filters.push(row => row[key] <= value); return query; },
        lt(key: string, value: any) { filters.push(row => row[key] != null && row[key] < value); return query; },
        order(key: string, options?: { ascending?: boolean }) { ordering.push({ key, ascending: options?.ascending !== false }); return query; },
        range(start: number, end: number) { limit = end+1; if(start!==0)throw Error('Unsupported fixture offset'); return query; },
        limit(value: number) { limit = value; return query; },
        single() { single = true; return query; },
        maybeSingle() { single = true; return query; },
        then(resolve: any, reject: any) {
          return Promise.resolve().then(() => {
            queries.push({ table, operation, columns, values: structuredClone(values) });
            if (table !== 'cookbooks' && columns.split(/,\s*/).includes('pdfurl')) {
              return { data: null, error: { code: '42703', message: `column ${table}.pdfurl does not exist` } };
            }
            tables[table] ??= [];
            let rows = tables[table].filter(row => filters.every(matches => matches(row)));
            if (operation === 'insert' || operation === 'upsert') {
              rows = (Array.isArray(values) ? values : [values]).map(value => {
                const existing = operation === 'upsert' && tables[table].find(row => conflict.split(',').every(key => row[key] === value[key]));
                if (existing) return skipExisting?existing:Object.assign(existing, value);
                const row = { id: randomUUID(), created_at: new Date().toISOString(), ...value };
                tables[table].push(row); return row;
              });
            } else if (operation === 'update') rows.forEach(row => Object.assign(row, values));
            else if (operation === 'delete') tables[table] = tables[table].filter(row => !rows.includes(row));
            for (const { key, ascending } of [...ordering].reverse()) {
              rows.sort((a, b) => String(a[key]).localeCompare(String(b[key])) * (ascending ? 1 : -1));
            }
            rows = rows.slice(0, limit);
            return { data: structuredClone(single ? rows[0] ?? null : rows), error: null };
          }).then(resolve, reject);
        },
      };
      return query;
    },
  };
}

export function paymentGateway() {
  const orders: Record<string, any> = {}, payments: Record<string, any> = {};
  const refunds: any[] = [];
  return {
    orders: {
      create: async (input: any) => {
        const id = `order_${Object.keys(orders).length + 1}`;
        return orders[id] = { ...input, id, status: 'created', amount_paid: 0, amount_due: input.amount };
      },
      fetch: async (id: string) => orders[id],
    },
    payments: {
      fetch: async (id: string) => payments[id],
      refund: async (id: string, input: any) => { refunds.push({ id, ...input }); return { id: `rfnd_${refunds.length}` }; },
    },
    ordersData: orders, paymentsData: payments, refunds,
    capture(orderId: string) {
      const order = orders[orderId];
      Object.assign(order, { status: 'paid', amount_paid: order.amount, amount_due: 0 });
      const id = `pay_${Object.keys(payments).length + 1}`;
      payments[id] = { id, order_id: orderId, amount: order.amount, currency: order.currency,
        status: 'captured', captured: true, amount_refunded: 0, created_at: Math.floor(Date.now() / 1000) };
      return id;
    },
  };
}
