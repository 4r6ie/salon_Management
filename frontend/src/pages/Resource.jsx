import { useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import { useToast } from '../components/Toast';

const map = {
    Customers: 'customers',
    Staff: 'staff',
    Services: 'services',
    Products: 'products',
    Appointments: 'appointments',
    Inventory: 'inventory',
    Sales: 'sales',
    Payments: 'payments'
};

const forms = {
    Services: [
        ['name', 'Service name'],
        ['category', 'Category'],
        ['duration_minutes', 'Duration (minutes)', 'number'],
        ['price', 'Price', 'number'],
        ['description', 'Description']
    ],
    Products: [
        ['sku', 'SKU'],
        ['name', 'Product name'],
        ['category', 'Category'],
        ['cost_price', 'Cost price', 'number'],
        ['selling_price', 'Selling price', 'number'],
        ['stock_quantity', 'Opening stock', 'number'],
        ['reorder_level', 'Reorder level', 'number'],
        ['description', 'Description']
    ]
};

const title = x =>
    x.replaceAll('_', ' ').replace(/\b\w/g, c => c.toUpperCase());

const show = v =>
    v === null || v === undefined
        ? '—'
        : typeof v === 'boolean'
            ? v
                ? 'Yes'
                : 'No'
            : String(v).replace('T', ' ').slice(0, 42);

function Modal({ page, row, onClose, onSaved }) {
    const { toast } = useToast();
    const [data, setData] = useState(
        row ||
            Object.fromEntries(
                (forms[page] || []).map(([k]) => [k, ''])
            )
    );

    const [busy, setBusy] = useState(false);

    const save = async e => {
        e.preventDefault();
        setBusy(true);

        try {
            const payload = { ...data };

            for (const k of [
                'price',
                'cost_price',
                'selling_price',
                'duration_minutes',
                'stock_quantity',
                'reorder_level'
            ]) {
                if (
                    payload[k] !== undefined &&
                    payload[k] !== ''
                ) {
                    payload[k] = Number(payload[k]);
                }
            }

            if (row) {
                await api.patch(
                    `/${map[page]}/${row.id}`,
                    payload
                );
            } else {
                await api.post(
                    `/${map[page]}`,
                    payload
                );
            }

            toast('Record saved', 'success');
            onSaved();
        } catch (e) {
            toast(
                e.response?.data?.message ||
                    'Unable to save this record',
                'error'
            );
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4">
            <form
                onSubmit={save}
                className="max-h-[90vh] w-full max-w-lg overflow-auto rounded-2xl bg-white p-6 shadow-xl"
            >
                <div className="mb-5 flex items-center justify-between">
                    <h3 className="font-serif text-2xl">
                        {row ? 'Edit' : 'New'} {page.slice(0, -1)}
                    </h3>

                    <button
                        type="button"
                        onClick={onClose}
                    >
                        ✕
                    </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                    {forms[page].map(([key, label, type]) => (
                        <label
                            key={key}
                            className={
                                key === 'description'
                                    ? 'sm:col-span-2'
                                    : ''
                            }
                        >
                            <span className="mb-1 block text-xs font-medium text-zinc-500">
                                {label}
                            </span>

                            <input
                                required={[
                                    'name',
                                    'sku',
                                    'category'
                                ].includes(key)}
                                type={type || 'text'}
                                value={data[key] ?? ''}
                                onChange={e =>
                                    setData({
                                        ...data,
                                        [key]: e.target.value
                                    })
                                }
                            />
                        </label>
                    ))}
                </div>

                <div className="mt-6 flex justify-end gap-3">
                    <button
                        type="button"
                        className="border"
                        onClick={onClose}
                    >
                        Cancel
                    </button>

                    <button
                        disabled={busy}
                        className="bg-[#c9a227] text-black"
                    >
                        {busy ? 'Saving…' : 'Save record'}
                    </button>
                </div>
            </form>
        </div>
    );
}

export default function Resource({ page, user }) {
    const [rows, setRows] = useState([]);
    const [err, setErr] = useState('');
    const [query, setQuery] = useState('');
    const [modal, setModal] = useState(null);
    const [deleting, setDeleting] = useState(null);
    const [busy, setBusy] = useState(false);

    const isCustomer = user?.role === 'CUSTOMER';
    const path = map[page];

    const load = () =>
        path &&
        api
            .get('/' + path)
            .then(r => {
                setRows(r.data);
                setErr('');
            })
            .catch(e =>
                setErr(
                    e.response?.data?.message ||
                        'Unable to load records'
                )
            );

    useEffect(load, [path]);

    const { toast } = useToast();

    const remove = async () => {
        setBusy(true);

        try {
            await api.delete(`/${path}/${deleting.id}`);
            toast(`${page.slice(0, -1)} deleted`, 'success');
            setDeleting(null);
            load();
        } catch (e) {
            toast(
                e.response?.data?.message ||
                    'Unable to delete this record — it may be in use',
                'error'
            );
        } finally {
            setBusy(false);
        }
    };

    const cols = useMemo(
        () =>
            rows[0]
                ? Object.keys(rows[0])
                      .filter(
                          x =>
                              ![
                                  'password_hash',
                                  'id',
                                  'user_id',
                                  'avatar_url',
                                  'created_at',
                                  'updated_at'
                              ].includes(x)
                      )
                      .slice(0, 8)
                : [],
        [rows]
    );

    const filtered = rows.filter(r =>
        JSON.stringify(r)
            .toLowerCase()
            .includes(query.toLowerCase())
    );

    const canEdit = !isCustomer && Boolean(forms[page]);

    if (!path) {
        return (
            <>
                <p className="text-sm text-zinc-500">
                    Configuration
                </p>

                <h2 className="font-serif text-3xl">
                    {page}
                </h2>

                <section className="mt-6 rounded-2xl bg-white p-8 shadow-sm">
                    <p className="text-zinc-600">
                        Manage salon preferences, operating hours,
                        and account settings from this section.
                    </p>
                </section>
            </>
        );
    }

    return (
        <>
            <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                <div>
                    <p className="text-sm text-zinc-500">
                        {isCustomer ? 'Catalog' : 'Management'}
                    </p>

                    <h2 className="font-serif text-3xl">
                        {page}
                    </h2>
                </div>

                {canEdit && (
                    <button
                        onClick={() => setModal({})}
                        className="rounded-xl bg-[#c9a227] px-4 py-3 text-sm font-semibold"
                    >
                        + Add {page.slice(0, -1)}
                    </button>
                )}
            </div>

            <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
                <div className="flex items-center justify-between border-b p-4">
                    <input
                        className="max-w-xs bg-stone-50"
                        placeholder={`Search ${page.toLowerCase()}…`}
                        value={query}
                        onChange={e =>
                            setQuery(e.target.value)
                        }
                    />

                    <span className="text-sm text-zinc-400">
                        {filtered.length} records
                    </span>
                </div>

                {err ? (
                    <p className="p-6 text-red-600">
                        {err}
                    </p>
                ) : (
                    <div className="overflow-auto">
                        <table>
                            <thead>
                                <tr>
                                    {cols.map(x => (
                                        <th key={x}>
                                            {title(x)}
                                        </th>
                                    ))}

                                    {canEdit && (
                                        <th>Actions</th>
                                    )}
                                </tr>
                            </thead>

                            <tbody>
                                {filtered.map((r, i) => (
                                    <tr
                                        className="hover:bg-stone-50"
                                        key={r.id || i}
                                    >
                                        {cols.map(c => (
                                            <td key={c}>
                                                {show(r[c])}
                                            </td>
                                        ))}

                                        {canEdit && (
                                            <td>
                                                <div className="flex gap-3">
                                                    <button
                                                        onClick={() =>
                                                            setModal(r)
                                                        }
                                                        className="text-sm text-[#9a7510] hover:underline"
                                                    >
                                                        Edit
                                                    </button>

                                                    <button
                                                        onClick={() =>
                                                            setDeleting(r)
                                                        }
                                                        className="text-sm text-red-600 hover:underline"
                                                    >
                                                        Delete
                                                    </button>
                                                </div>
                                            </td>
                                        )}
                                    </tr>
                                ))}
                            </tbody>
                        </table>

                        {!filtered.length && (
                            <p className="p-8 text-center text-zinc-400">
                                No records to display.
                            </p>
                        )}
                    </div>
                )}
            </div>

            {modal && (
                <Modal
                    page={page}
                    row={modal.id ? modal : null}
                    onClose={() => setModal(null)}
                    onSaved={() => {
                        setModal(null);
                        load();
                    }}
                />
            )}

            {deleting && (
                <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4">
                    <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
                        <h3 className="font-serif text-2xl">
                            Delete {page.slice(0, -1)}?
                        </h3>

                        <p className="mt-2 text-sm text-zinc-500">
                            “{deleting.name || deleting.sku || deleting.id}”
                            will be permanently removed. Appointments or
                            past sales that reference it cannot be deleted.
                        </p>

                        <div className="mt-6 flex justify-end gap-3">
                            <button
                                type="button"
                                className="border px-4 py-2"
                                onClick={() => setDeleting(null)}
                                disabled={busy}
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                disabled={busy}
                                onClick={remove}
                                className="bg-red-600 px-4 py-2 text-white disabled:opacity-60"
                            >
                                {busy ? 'Deleting…' : 'Delete'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}