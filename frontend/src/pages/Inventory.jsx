import { useEffect, useState } from 'react';
import api from '../services/api';
import { exportCsv } from '../services/exportCsv';
import {
    Badge,
    Field,
    Modal,
    PageHeader,
    fmtDateTime,
    money
} from '../components/ui';
import { useToast } from '../components/Toast';

function AdjustForm({ onDone }) {
    const { toast } = useToast();
    const [products, setProducts] = useState([]);
    const [data, setData] = useState({
        productId: '',
        type: 'ADJUSTMENT',
        quantityChange: '',
        notes: ''
    });

    const [busy, setBusy] = useState(false);

    useEffect(() => {
        api.get('/products').then(r =>
            setProducts(r.data.filter(p => p.is_active))
        );
    }, []);

    const save = async e => {
        e.preventDefault();
        setBusy(true);

        try {
            const qty = Number(data.quantityChange);

            await api.post('/inventory/adjust', {
                productId: Number(data.productId),
                quantityChange:
                    data.type === 'STOCK_OUT'
                        ? -Math.abs(qty)
                        : Math.abs(qty),
                type: data.type,
                notes: data.notes || undefined
            });

            toast('Stock adjusted', 'success');
            onDone();
        } catch (e) {
            toast(
                e.response?.data?.message ||
                    'Unable to adjust stock',
                'error'
            );
        } finally {
            setBusy(false);
        }
    };

    return (
        <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
            <Field label="Product" wide>
                <select
                    required
                    value={data.productId}
                    onChange={e =>
                        setData({
                            ...data,
                            productId: e.target.value
                        })
                    }
                >
                    <option value="">Select product…</option>

                    {products.map(p => (
                        <option key={p.id} value={p.id}>
                            {p.name} · on hand {p.stock_quantity}
                        </option>
                    ))}
                </select>
            </Field>

            <Field label="Type">
                <select
                    value={data.type}
                    onChange={e =>
                        setData({ ...data, type: e.target.value })
                    }
                >
                    <option value="STOCK_IN">Stock in</option>

                    <option value="STOCK_OUT">Stock out</option>

                    <option value="ADJUSTMENT">Adjustment</option>
                </select>
            </Field>

            <Field label="Quantity">
                <input
                    required
                    type="number"
                    min="1"
                    value={data.quantityChange}
                    onChange={e =>
                        setData({
                            ...data,
                            quantityChange: e.target.value
                        })
                    }
                />
            </Field>

            <Field label="Notes" wide>
                <input
                    value={data.notes}
                    onChange={e =>
                        setData({ ...data, notes: e.target.value })
                    }
                />
            </Field>

            <div className="mt-2 flex justify-end gap-3 sm:col-span-2">
                <button
                    type="button"
                    className="border"
                    onClick={onDone}
                >
                    Cancel
                </button>

                <button
                    disabled={busy}
                    className="bg-[#c9a227] text-black"
                >
                    {busy ? 'Saving…' : 'Adjust stock'}
                </button>
            </div>
        </form>
    );
}

let k = 0;

const emptyLine = () => ({
    key: ++k,
    productId: '',
    quantity: 1,
    unitCost: ''
});

function SupplierFields({ onSaved }) {
    const { toast } = useToast();
    const [s, setS] = useState({
        name: '',
        contactPerson: '',
        phone: '',
        email: ''
    });
    const [busy, setBusy] = useState(false);

    const save = async () => {
        if (!s.name.trim()) {
            toast('Supplier name is required', 'error');
            return;
        }

        setBusy(true);

        try {
            await api.post('/purchases/suppliers', s);
            toast('Supplier added', 'success');
            onSaved(s.name);
        } catch (e) {
            toast(
                e.response?.data?.message ||
                    'Unable to add supplier',
                'error'
            );
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="grid gap-2 rounded-xl border border-dashed p-3 sm:grid-cols-2">
            <input
                placeholder="Supplier name *"
                value={s.name}
                onChange={e => setS({ ...s, name: e.target.value })}
            />

            <input
                placeholder="Contact person"
                value={s.contactPerson}
                onChange={e =>
                    setS({ ...s, contactPerson: e.target.value })
                }
            />

            <input
                placeholder="Phone"
                value={s.phone}
                onChange={e => setS({ ...s, phone: e.target.value })}
            />

            <input
                placeholder="Email"
                value={s.email}
                onChange={e => setS({ ...s, email: e.target.value })}
            />

            <button
                type="button"
                onClick={save}
                disabled={busy}
                className="border px-3 py-2 text-sm font-semibold sm:col-span-2"
            >
                {busy ? 'Saving…' : 'Save supplier'}
            </button>
        </div>
    );
}

function PurchaseForm({ onDone }) {
    const { toast } = useToast();
    const [suppliers, setSuppliers] = useState([]);
    const [products, setProducts] = useState([]);
    const [showNewSupplier, setShowNewSupplier] =
        useState(false);
    const [notes, setNotes] = useState('');
    const [lines, setLines] = useState([emptyLine()]);
    const [supplierId, setSupplierId] = useState('');
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        api.get('/purchases/suppliers').then(r =>
            setSuppliers(r.data.filter(s => s.is_active))
        );
        api.get('/products').then(r =>
            setProducts(r.data.filter(p => p.is_active))
        );
    }, []);

    const setLine = (key, patch) =>
        setLines(ls =>
            ls.map(l => (l.key === key ? { ...l, ...patch } : l))
        );

    const total = lines.reduce((sum, l) => {
        const n = Number(l.unitCost || 0) * Number(l.quantity || 0);
        return sum + (isFinite(n) ? n : 0);
    }, 0);

    const save = async e => {
        e.preventDefault();

        if (!supplierId) {
            toast('Select a supplier', 'error');
            return;
        }

        setBusy(true);

        try {
            await api.post('/purchases', {
                supplierId: Number(supplierId),
                notes: notes || undefined,
                items: lines.map(l => ({
                    productId: Number(l.productId),
                    quantity: Number(l.quantity),
                    unitCost: Number(l.unitCost) || 0
                }))
            });

            toast(
                'Purchase recorded as draft — receive it to add the stock',
                'success'
            );
            onDone(true);
        } catch (e) {
            toast(
                e.response?.data?.message ||
                    'Unable to record purchase',
                'error'
            );
        } finally {
            setBusy(false);
        }
    };

    return (
        <form onSubmit={save} className="grid gap-3">
            <Field label="Supplier" wide>
                <select
                    required
                    value={supplierId}
                    onChange={e =>
                        setSupplierId(e.target.value)
                    }
                >
                    <option value="">Select supplier…</option>

                    {suppliers.map(s => (
                        <option key={s.id} value={s.id}>
                            {s.name}
                        </option>
                    ))}
                </select>
            </Field>

            <button
                type="button"
                className="text-sm text-[#9a7510] hover:underline"
                onClick={() =>
                    setShowNewSupplier(x => !x)
                }
            >
                {showNewSupplier
                    ? '− Hide supplier form'
                    : '+ New supplier'}
            </button>

            {showNewSupplier && (
                <SupplierFields
                    onSaved={() => {
                        setShowNewSupplier(false);
                        api.get('/purchases/suppliers').then(r =>
                            setSuppliers(
                                r.data.filter(s => s.is_active)
                            )
                        );
                    }}
                />
            )}

            <p className="text-xs font-medium text-zinc-500">
                Items
            </p>

            {lines.map(l => (
                <div
                    key={l.key}
                    className="grid gap-2 rounded-xl border p-3 sm:grid-cols-[1fr_90px_110px_auto]"
                >
                    <select
                        required
                        value={l.productId}
                        onChange={e =>
                            setLine(l.key, {
                                productId: e.target.value
                            })
                        }
                    >
                        <option value="">
                            Select product…
                        </option>

                        {products.map(p => (
                            <option key={p.id} value={p.id}>
                                {p.name}
                            </option>
                        ))}
                    </select>

                    <input
                        required
                        type="number"
                        min="1"
                        placeholder="Qty"
                        value={l.quantity}
                        onChange={e =>
                            setLine(l.key, {
                                quantity: e.target.value
                            })
                        }
                    />

                    <input
                        required
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="Unit cost"
                        value={l.unitCost}
                        onChange={e =>
                            setLine(l.key, {
                                unitCost: e.target.value
                            })
                        }
                    />

                    <button
                        type="button"
                        className="text-zinc-400 hover:text-red-600"
                        onClick={() =>
                            setLines(ls =>
                                ls.length > 1
                                    ? ls.filter(
                                          x => x.key !== l.key
                                      )
                                    : ls
                            )
                        }
                    >
                        ✕
                    </button>
                </div>
            ))}

            <button
                type="button"
                className="border border-dashed text-sm text-zinc-500"
                onClick={() =>
                    setLines(ls => [...ls, emptyLine()])
                }
            >
                + Add item
            </button>

            <Field label="Notes">
                <input
                    value={notes}
                    onChange={e => setNotes(e.target.value)}
                    placeholder="Invoice #, delivery notes…"
                />
            </Field>

            <div className="flex items-center justify-between rounded-xl bg-stone-50 p-3">
                <span className="text-sm text-zinc-500">
                    Total cost
                </span>

                <span className="font-serif text-lg font-semibold">
                    {money(total)}
                </span>
            </div>

            <div className="flex justify-end gap-3">
                <button
                    type="button"
                    className="border"
                    onClick={() => onDone(false)}
                >
                    Cancel
                </button>

                <button
                    disabled={busy}
                    className="bg-[#c9a227] text-black"
                >
                    {busy ? 'Saving…' : 'Record purchase'}
                </button>
            </div>
        </form>
    );
}

function PurchaseView({ po, onClose }) {
    const [d, setD] = useState(null);

    useEffect(() => {
        api.get(`/purchases/${po.id}`).then(r => setD(r.data));
    }, [po.id]);

    return (
        <Modal title={`Purchase ${d ? d.po_number : ''}`} onClose={onClose}>
            {!d ? (
                <p className="animate-pulse text-zinc-500">Loading…</p>
            ) : (
                <>
                    <div className="mb-4 grid gap-2 text-sm sm:grid-cols-2">
                        <p>
                            <span className="text-zinc-400">Supplier </span>
                            {d.supplier_name}
                        </p>

                        <p>
                            <span className="text-zinc-400">Status </span>
                            <Badge>{d.status}</Badge>
                        </p>

                        <p>
                            <span className="text-zinc-400">Created </span>
                            {fmtDateTime(d.created_at)}
                        </p>

                        <p>
                            <span className="text-zinc-400">Received </span>
                            {d.received_at
                                ? fmtDateTime(d.received_at)
                                : '—'}
                        </p>
                    </div>

                    <table className="mb-4">
                        <thead>
                            <tr>
                                <th>Product</th>
                                <th>Qty</th>
                                <th>Unit cost</th>
                                <th>Line total</th>
                            </tr>
                        </thead>

                        <tbody>
                            {d.items.map(it => (
                                <tr key={it.id}>
                                    <td>{it.product_name}</td>

                                    <td>{it.quantity}</td>

                                    <td>{money(it.unit_cost)}</td>

                                    <td>{money(it.line_total)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    <p className="text-right text-sm">
                        Total{' '}
                        <strong className="text-base">
                            {money(d.total_cost)}
                        </strong>
                    </p>
                </>
            )}
        </Modal>
    );
}

const poTones = {
    DRAFT: 'bg-stone-100 text-stone-600',
    RECEIVED: 'bg-emerald-100 text-emerald-800',
    CANCELLED: 'bg-red-100 text-red-700'
};

export default function Inventory() {
    const { toast } = useToast();
    const [tab, setTab] = useState('activity');
    const [rows, setRows] = useState([]);
    const [pos, setPos] = useState([]);
    const [query, setQuery] = useState('');
    const [modal, setModal] = useState(null);
    const [viewPo, setViewPo] = useState(null);

    const loadActivity = () => {
        api.get('/inventory')
            .then(r => {
                const data = r.data;
                setRows(Array.isArray(data) ? data : data.rows || []);
            })
            .catch(() => setRows([]));
    };

    const loadPurchases = () => {
        api.get('/purchases')
            .then(r => {
                const data = r.data;
                setPos(Array.isArray(data) ? data : data.rows || []);
            })
            .catch(() => setPos([]));
    };

    useEffect(loadActivity, []);
    useEffect(loadPurchases, []);

    const filtered = rows.filter(r =>
        JSON.stringify(r)
            .toLowerCase()
            .includes(query.toLowerCase())
    );

    const filteredPos = pos.filter(r =>
        JSON.stringify(r)
            .toLowerCase()
            .includes(query.toLowerCase())
    );

    const act = async (po, kind) => {
        try {
            await api.post(`/purchases/${po.id}/${kind}`);
            toast(
                kind === 'receive'
                    ? 'Purchase received — stock added'
                    : 'Purchase cancelled',
                'success'
            );
            loadPurchases();
        } catch (e) {
            toast(
                e.response?.data?.message ||
                    'Unable to update purchase',
                'error'
            );
        }
    };

    return (
        <>
            <PageHeader
                kicker="Management"
                title="Inventory"
                actionLabel={
                    tab === 'activity'
                        ? '+ Adjust stock'
                        : '+ New purchase'
                }
                action={() => setModal(tab === 'activity' ? 'adjust' : 'purchase')}
            />

            <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
                <div className="flex flex-col gap-3 border-b p-4 md:flex-row md:items-center md:justify-between">
                    <div className="flex gap-2">
                        {[
                            ['activity', 'Stock activity'],
                            ['purchases', 'Purchase orders']
                        ].map(([id, label]) => (
                            <button
                                key={id}
                                onClick={() => setTab(id)}
                                className={`rounded-full px-4 py-1.5 text-sm font-medium ${
                                    tab === id
                                        ? 'bg-[#181817] text-white'
                                        : 'bg-stone-100 text-zinc-600'
                                }`}
                            >
                                {label}
                            </button>
                        ))}
                    </div>

                    <div className="flex items-center gap-4">
                        <input
                            className="max-w-xs bg-stone-50"
                            placeholder="Search…"
                            value={query}
                            onChange={e =>
                                setQuery(e.target.value)
                            }
                        />

                        <span className="hidden text-sm text-zinc-400 sm:inline">
                            {(tab === 'activity'
                                ? filtered
                                : filteredPos
                            ).length}{' '}
                            records
                        </span>

                        <button
                            onClick={() =>
                                tab === 'activity'
                                    ? exportCsv(
                                          `stock-activity-${new Date().toISOString().slice(0, 10)}.csv`,
                                          [
                                              { key: 'created_at', label: 'Date' },
                                              { key: 'product_name', label: 'Product' },
                                              { key: 'type', label: 'Type' },
                                              { key: 'quantity_change', label: 'Change' },
                                              { key: 'notes', label: 'Notes' }
                                          ],
                                          filtered
                                      )
                                    : exportCsv(
                                          `purchases-${new Date().toISOString().slice(0, 10)}.csv`,
                                          [
                                              { key: 'po_number', label: 'PO number' },
                                              { key: 'supplier_name', label: 'Supplier' },
                                              { key: 'status', label: 'Status' },
                                              { key: 'total_cost', label: 'Total cost' },
                                              { key: 'received_at', label: 'Received at' },
                                              { key: 'notes', label: 'Notes' }
                                          ],
                                          filteredPos
                                      )
                            }
                            className="border px-4 py-2 text-sm font-semibold text-zinc-600 hover:bg-stone-50"
                        >
                            Export CSV
                        </button>
                    </div>
                </div>

                <div className="overflow-auto">
                    {tab === 'activity' ? (
                        <table>
                            <thead>
                                <tr>
                                    <th>Date</th>
                                    <th>Product</th>
                                    <th>Type</th>
                                    <th>Change</th>
                                    <th>Notes</th>
                                </tr>
                            </thead>

                            <tbody>
                                {filtered.map(r => (
                                    <tr
                                        className="hover:bg-stone-50"
                                        key={r.id}
                                    >
                                        <td>
                                            {fmtDateTime(r.created_at)}
                                        </td>

                                        <td className="font-medium">
                                            {r.product_name}
                                        </td>

                                        <td>
                                            <Badge>{r.type}</Badge>
                                        </td>

                                        <td
                                            className={
                                                r.quantity_change > 0
                                                    ? 'font-semibold text-emerald-700'
                                                    : 'font-semibold text-red-600'
                                            }
                                        >
                                            {r.quantity_change > 0
                                                ? '+'
                                                : ''}
                                            {r.quantity_change}
                                        </td>

                                        <td className="text-zinc-500">
                                            {r.notes || '—'}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    ) : (
                        <table>
                            <thead>
                                <tr>
                                    <th>PO number</th>
                                    <th>Supplier</th>
                                    <th>Created</th>
                                    <th>Total cost</th>
                                    <th>Status</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>

                            <tbody>
                                {filteredPos.map(po => (
                                    <tr
                                        className="hover:bg-stone-50"
                                        key={po.id}
                                    >
                                        <td className="font-medium">
                                            {po.po_number}
                                        </td>

                                        <td>{po.supplier_name}</td>

                                        <td>
                                            {fmtDateTime(po.created_at)}
                                        </td>

                                        <td className="font-semibold">
                                            {money(po.total_cost)}
                                        </td>

                                        <td>
                                            <span
                                                className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${poTones[po.status] || 'bg-stone-100 text-stone-600'}`}
                                            >
                                                {po.status}
                                            </span>
                                        </td>

                                        <td>
                                            <div className="flex gap-3 text-sm">
                                                <button
                                                    className="text-[#9a7510] hover:underline"
                                                    onClick={() =>
                                                        setViewPo(po)
                                                    }
                                                >
                                                    View
                                                </button>

                                                {po.status ===
                                                    'DRAFT' && (
                                                    <>
                                                        <button
                                                            className="text-emerald-700 hover:underline"
                                                            onClick={() =>
                                                                act(
                                                                    po,
                                                                    'receive'
                                                                )
                                                            }
                                                        >
                                                            Receive
                                                        </button>

                                                        <button
                                                            className="text-red-600 hover:underline"
                                                            onClick={() =>
                                                                act(
                                                                    po,
                                                                    'cancel'
                                                                )
                                                            }
                                                        >
                                                            Cancel
                                                        </button>
                                                    </>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}

                    {!(tab === 'activity' ? filtered : filteredPos)
                        .length && (
                        <p className="p-8 text-center text-zinc-400">
                            {tab === 'activity'
                                ? 'No inventory activity to display.'
                                : 'No purchase orders yet.'}
                        </p>
                    )}
                </div>
            </div>

            {modal === 'adjust' && (
                <Modal
                    title="Adjust stock"
                    onClose={() => setModal(null)}
                >
                    <AdjustForm
                        onDone={() => {
                            setModal(null);
                            loadActivity();
                        }}
                    />
                </Modal>
            )}

            {modal === 'purchase' && (
                <Modal
                    title="Record purchase from supplier"
                    onClose={() => setModal(null)}
                    wide
                >
                    <PurchaseForm
                        onDone={() => {
                            setModal(null);
                            loadPurchases();
                        }}
                    />
                </Modal>
            )}

            {viewPo && (
                <PurchaseView
                    po={viewPo}
                    onClose={() => setViewPo(null)}
                />
            )}
        </>
    );
}
