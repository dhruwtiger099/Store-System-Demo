import { createInitialDemoData, type DemoTables } from './demoData';

const STORAGE_KEY = 'store_app_demo_db_v1';

let memoryDb: DemoTables | null = null;

function clone<T>(value: T): T {
    return JSON.parse(JSON.stringify(value));
}

function loadDb(): DemoTables {
    if (memoryDb) return memoryDb;
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw) as DemoTables;
            if (parsed && typeof parsed === 'object') {
                memoryDb = parsed;
                return memoryDb;
            }
        }
    } catch {
        // Ignore storage read errors and seed fresh demo data
    }
    memoryDb = createInitialDemoData();
    saveDb(memoryDb);
    return memoryDb;
}

function saveDb(db: DemoTables): void {
    memoryDb = db;
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
        // Ignore quota errors in restricted contexts
    }
}

export function resetDemoDatabase(): void {
    memoryDb = createInitialDemoData();
    saveDb(memoryDb);
}

function getTable(table: string): Record<string, any>[] {
    const db = loadDb();
    if (!Array.isArray(db[table])) {
        db[table] = [];
    }
    return db[table];
}

function nextId(rows: Record<string, any>[]): number {
    let max = 0;
    for (const row of rows) {
        const idNum = Number(row.id);
        if (Number.isFinite(idNum) && idNum > max) max = idNum;
    }
    return max + 1;
}

function compareValues(a: any, b: any): number {
    if (a === b) return 0;
    if (a === null || a === undefined) return -1;
    if (b === null || b === undefined) return 1;
    const na = Number(a);
    const nb = Number(b);
    if (a !== '' && b !== '' && Number.isFinite(na) && Number.isFinite(nb) && String(na) === String(a).trim() && String(nb) === String(b).trim()) {
        return na - nb;
    }
    return String(a).localeCompare(String(b));
}

function matchesLike(value: any, pattern: string, caseInsensitive: boolean): boolean {
    if (value === null || value === undefined) return false;
    const escaped = String(pattern)
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        .replace(/%/g, '.*')
        .replace(/_/g, '.');
    const regex = new RegExp(`^${escaped}$`, caseInsensitive ? 'i' : '');
    return regex.test(String(value));
}

function projectColumns(row: Record<string, any>, columns?: string): Record<string, any> {
    if (!columns || columns.trim() === '*') return clone(row);
    const cols = columns.split(',').map((c) => c.trim()).filter(Boolean);
    if (cols.length === 0) return clone(row);
    const out: Record<string, any> = {};
    for (const col of cols) {
        const key = col.includes(':') ? col.split(':')[0].trim() : col;
        if (key === '*') return clone(row);
        out[key] = row[key];
    }
    return out;
}

type FilterFn = (row: Record<string, any>) => boolean;
type QueryOp = 'select' | 'insert' | 'update' | 'upsert' | 'delete';
export type MockError = { code?: string; message: string };
export type QueryResult<T = any[]> = { data: T | null; error: MockError | null; count: number | null };

class MockQueryBuilder<T = any[]> implements PromiseLike<QueryResult<T>> {
    private table: string;
    private op: QueryOp = 'select';
    private selectColumns = '*';
    private wantReturn = false;
    private countMode: string | undefined;
    private headOnly = false;
    private payload: any = null;
    private upsertConflictKey: string | undefined;
    private filters: FilterFn[] = [];
    private orders: { column: string; ascending: boolean; nullsFirst?: boolean }[] = [];
    private limitCount: number | null = null;
    private rangeBounds: [number, number] | null = null;
    private expectSingle = false;
    private expectMaybeSingle = false;

    constructor(table: string) {
        this.table = table;
    }

    select(columns = '*', options?: { count?: string; head?: boolean }) {
        if (this.op === 'select') {
            this.selectColumns = columns;
            this.countMode = options?.count;
            this.headOnly = Boolean(options?.head);
        } else {
            this.wantReturn = true;
            this.selectColumns = columns;
        }
        return this;
    }

    insert(values: Record<string, any> | Record<string, any>[]) {
        this.op = 'insert';
        this.payload = Array.isArray(values) ? values : [values];
        return this;
    }

    update(values: Record<string, any>) {
        this.op = 'update';
        this.payload = values;
        return this;
    }

    upsert(values: Record<string, any> | Record<string, any>[], options?: { onConflict?: string }) {
        this.op = 'upsert';
        this.payload = Array.isArray(values) ? values : [values];
        this.upsertConflictKey = options?.onConflict;
        return this;
    }

    delete() {
        this.op = 'delete';
        return this;
    }

    eq(column: string, value: any) {
        this.filters.push((row) => row[column] === value || (value !== null && value !== undefined && String(row[column]) === String(value)));
        return this;
    }

    neq(column: string, value: any) {
        this.filters.push((row) => row[column] !== value);
        return this;
    }

    gt(column: string, value: any) {
        this.filters.push((row) => compareValues(row[column], value) > 0);
        return this;
    }

    gte(column: string, value: any) {
        this.filters.push((row) => compareValues(row[column], value) >= 0);
        return this;
    }

    lt(column: string, value: any) {
        this.filters.push((row) => compareValues(row[column], value) < 0);
        return this;
    }

    lte(column: string, value: any) {
        this.filters.push((row) => compareValues(row[column], value) <= 0);
        return this;
    }

    like(column: string, pattern: string) {
        this.filters.push((row) => matchesLike(row[column], pattern, false));
        return this;
    }

    ilike(column: string, pattern: string) {
        this.filters.push((row) => matchesLike(row[column], pattern, true));
        return this;
    }

    is(column: string, value: any) {
        if (value === null) {
            this.filters.push((row) => row[column] === null || row[column] === undefined);
        } else {
            this.filters.push((row) => row[column] === value);
        }
        return this;
    }

    in(column: string, values: any[]) {
        const set = new Set((values || []).map((v) => String(v)));
        this.filters.push((row) => row[column] !== undefined && set.has(String(row[column])));
        return this;
    }

    not(column: string, operator: string, value: any) {
        const op = operator.toLowerCase();
        this.filters.push((row) => {
            const v = row[column];
            if (op === 'is') {
                return value === null ? v !== null && v !== undefined : v !== value;
            }
            if (op === 'eq') return v !== value;
            if (op === 'like') return !matchesLike(v, String(value), false);
            if (op === 'ilike') return !matchesLike(v, String(value), true);
            if (op === 'in') {
                const list = String(value).replace(/^\(|\)$/g, '').split(',').map((s) => s.trim());
                return !list.includes(String(v));
            }
            return true;
        });
        return this;
    }

    or(_expression: string) {
        // Basic support for simple Supabase OR filters (col.op.val,col.op.val)
        const parts = _expression.split(',').map((p) => p.trim()).filter(Boolean);
        this.filters.push((row) =>
            parts.some((part) => {
                const [col, op, ...rest] = part.split('.');
                const val = rest.join('.');
                if (!col || !op) return true;
                if (op === 'eq') return String(row[col]) === val;
                if (op === 'neq') return String(row[col]) !== val;
                if (op === 'is') return val === 'null' ? row[col] == null : String(row[col]) === val;
                if (op === 'ilike') return matchesLike(row[col], val, true);
                if (op === 'like') return matchesLike(row[col], val, false);
                return false;
            })
        );
        return this;
    }

    order(column: string, options?: { ascending?: boolean; nullsFirst?: boolean }) {
        this.orders.push({
            column,
            ascending: options?.ascending !== false,
            nullsFirst: options?.nullsFirst,
        });
        return this;
    }

    limit(count: number) {
        this.limitCount = count;
        return this;
    }

    range(from: number, to: number) {
        this.rangeBounds = [from, to];
        return this;
    }

    single(): MockQueryBuilder<any> {
        this.expectSingle = true;
        return this as unknown as MockQueryBuilder<any>;
    }

    maybeSingle(): MockQueryBuilder<any> {
        this.expectMaybeSingle = true;
        return this as unknown as MockQueryBuilder<any>;
    }

    private applyFilters(rows: Record<string, any>[]): Record<string, any>[] {
        if (this.filters.length === 0) return [...rows];
        return rows.filter((row) => this.filters.every((fn) => fn(row)));
    }

    private applyModifiers(rows: Record<string, any>[]): Record<string, any>[] {
        const out = [...rows];
        if (this.orders.length > 0) {
            out.sort((a, b) => {
                for (const ord of this.orders) {
                    const cmp = compareValues(a[ord.column], b[ord.column]);
                    if (cmp !== 0) return ord.ascending ? cmp : -cmp;
                }
                return 0;
            });
        }
        if (this.rangeBounds) {
            const [from, to] = this.rangeBounds;
            return out.slice(from, to + 1);
        }
        if (this.limitCount !== null) {
            return out.slice(0, this.limitCount);
        }
        return out;
    }

    private finalizeRows(rows: Record<string, any>[], totalCount: number | null): QueryResult<T> {
        const projected = rows.map((r) => projectColumns(r, this.selectColumns));
        if (this.expectSingle) {
            if (projected.length === 0) {
                return {
                    data: null,
                    error: { code: 'PGRST116', message: 'No rows found' },
                    count: totalCount,
                };
            }
            return { data: projected[0] as unknown as T, error: null, count: totalCount };
        }
        if (this.expectMaybeSingle) {
            return { data: (projected[0] ?? null) as unknown as T | null, error: null, count: totalCount };
        }
        return { data: projected as unknown as T, error: null, count: totalCount };
    }

    private execute(): QueryResult<T> {
        const db = loadDb();
        const tableRows = getTable(this.table);

        if (this.op === 'select') {
            const filtered = this.applyFilters(tableRows);
            const totalCount = this.countMode ? filtered.length : null;
            if (this.headOnly) {
                return { data: null, error: null, count: totalCount };
            }
            const modified = this.applyModifiers(filtered);
            return this.finalizeRows(modified, totalCount);
        }

        if (this.op === 'insert') {
            const items = (this.payload as Record<string, any>[]) || [];
            const inserted: Record<string, any>[] = [];
            for (const item of items) {
                const row = clone(item);
                if (row.id === undefined || row.id === null) {
                    row.id = nextId(tableRows);
                }
                tableRows.push(row);
                inserted.push(row);
            }
            saveDb(db);
            if (!this.wantReturn && !this.expectSingle && !this.expectMaybeSingle) {
                return { data: null, error: null, count: inserted.length };
            }
            return this.finalizeRows(inserted, inserted.length);
        }

        if (this.op === 'update') {
            const updates = (this.payload as Record<string, any>) || {};
            const matched = this.applyFilters(tableRows);
            for (const row of matched) {
                Object.assign(row, clone(updates));
            }
            saveDb(db);
            if (!this.wantReturn && !this.expectSingle && !this.expectMaybeSingle) {
                return { data: null, error: null, count: matched.length };
            }
            return this.finalizeRows(matched, matched.length);
        }

        if (this.op === 'upsert') {
            const items = (this.payload as Record<string, any>[]) || [];
            const conflictKey = this.upsertConflictKey || (this.table === 'tat_config' ? 'stage_key' : 'id');
            const upserted: Record<string, any>[] = [];
            for (const item of items) {
                const rowData = clone(item);
                const existing = rowData[conflictKey] !== undefined
                    ? tableRows.find((r) => r[conflictKey] === rowData[conflictKey])
                    : undefined;
                if (existing) {
                    Object.assign(existing, rowData);
                    upserted.push(existing);
                } else {
                    if (rowData.id === undefined || rowData.id === null) {
                        rowData.id = nextId(tableRows);
                    }
                    tableRows.push(rowData);
                    upserted.push(rowData);
                }
            }
            saveDb(db);
            if (!this.wantReturn && !this.expectSingle && !this.expectMaybeSingle) {
                return { data: null, error: null, count: upserted.length };
            }
            return this.finalizeRows(upserted, upserted.length);
        }

        if (this.op === 'delete') {
            const toDelete = new Set(this.applyFilters(tableRows));
            const deleted = [...toDelete];
            db[this.table] = tableRows.filter((row) => !toDelete.has(row));
            saveDb(db);
            if (!this.wantReturn && !this.expectSingle && !this.expectMaybeSingle) {
                return { data: null, error: null, count: deleted.length };
            }
            return this.finalizeRows(deleted, deleted.length);
        }

        return { data: [] as unknown as T, error: null, count: 0 };
    }

    then<TResult1 = QueryResult<T>, TResult2 = never>(
        onfulfilled?: ((value: QueryResult<T>) => TResult1 | PromiseLike<TResult1>) | null,
        onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null
    ): PromiseLike<TResult1 | TResult2> {
        return Promise.resolve()
            .then(() => this.execute())
            .then(onfulfilled, onrejected);
    }
}

const uploadedFileUrls = new Map<string, string>();

const mockStorage = {
    from(bucket: string) {
        return {
            async upload(
                path: string,
                file: File | Blob,
                _options?: Record<string, any>
            ): Promise<{ data: { path: string } | null; error: MockError | null }> {
                const key = `${bucket}/${path}`;
                let url = '';
                try {
                    url = URL.createObjectURL(file);
                } catch {
                    url = `demo://storage/${key}`;
                }
                uploadedFileUrls.set(key, url);
                return { data: { path }, error: null };
            },
            getPublicUrl(path: string) {
                const key = `${bucket}/${path}`;
                return {
                    data: {
                        publicUrl: uploadedFileUrls.get(key) || `demo://storage/${key}`,
                    },
                };
            },
            async remove(paths: string[]) {
                paths.forEach((p) => uploadedFileUrls.delete(`${bucket}/${p}`));
                return { data: paths, error: null };
            },
        };
    },
};

export function createMockSupabaseClient() {
    return {
        from(table: string) {
            return new MockQueryBuilder(table);
        },
        storage: mockStorage,
        channel(_name: string) {
            const channel = {
                on() {
                    return channel;
                },
                subscribe() {
                    return channel;
                },
                unsubscribe() {
                    return Promise.resolve('ok');
                },
            };
            return channel;
        },
        removeChannel() {
            return Promise.resolve('ok');
        },
    };
}
