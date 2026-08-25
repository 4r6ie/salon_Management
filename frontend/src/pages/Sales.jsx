import { useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import { printReceipt } from '../services/receipt';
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

let k = 0;

const emptyItem = () => ({
    key: ++k,
    itemType: 'SERVICE',
    id: '',
    quantity: 1,
    discountAmount: 0
});

function SaleForm({ onDone }) {
    const { toast } = useToast();
    const [customers, setCustomers] = useState([]);
    const [staff, setStaff] = useState([]);
    const [services, setServices] = useState([]);
    const [products, setProducts] = useState([]);
    const [data, setData] = useState({
        customerId: '',
        staffId: '',
        paymentMethod: 'CASH',
        discountAmount: 0,
        items: [emptyItem()]
    });

    const [busy, setBusy] = useState(false);
    const [printAfter, setPrintAfter] = useState(true);

    useEffect(() => {
        api.get('/customers').then(r => setCustomers(r.data));
        api.get('/staff').then(r => setStaff(r.data));
        api.get('/services').then(r =>
            setServices(r.data.filter(s => s.is_active))
        );
        api.get('/products').then(r =>
            setProducts(r.data.filter(p => p.is_active))
        );
    }, []);

    const setItem = (key, patch) =>
        setData(d => ({
            ...d,
            items: d.items.map(it =>
                it.key === key ? { ...it, ...patch } : it
            )
        }));

    const itemRow = (it, list) => {
        const row = list.find(x => x.id === Number(it.id));
        const price = row
            ? it.itemType === 'PRODUCT'
                ? row.selling_price
                : row.price
            : 0;

        const lineTotal = price * it.quantity - it.discountAmount;

        return { row, price, lineTotal };
    };

    const subtotal = data.items.reduce((sum, it) => {
        const list =
            it.itemType === 'PRODUCT' ? products : services;
        const price = itemRow(it, list).price;

        return sum + price * it.quantity;
    }, 0);

    const total = Math.max(subtotal - data.discountAmount, 0);

    const save = async e => {
        e.preventDefault();
        setBusy(true);

        try {
            const items = data.items.map(it => ({
                itemType: it.itemType,
                id: Number(it.id),
                quantity: Number(it.quantity),
                discountAmount: Number(it.discountAmount) || 0
            }));

            const r = await api.post('/sales', {
                customerId: data.customerId
                    ? Number(data.customerId)
                    : null,
                staffId: data.staffId
                    ? Number(data.staffId)
                    : null,
                paymentMethod: data.paymentMethod,
                discountAmount: Number(data.discountAmount) || 0,
                items
            });

            toast('Sale completed', 'success');

            if (printAfter && r.data?.id) {
                try {
                    await printReceipt(r.data.id);
                } catch {
                    toast(
                        'Sale saved, but the receipt could not be opened for printing',
                        'error'
                    );
                }
            }

            onDone();
        } catch (e) {
            toast(
                e.response?.data?.message || 'Unable to create sale',
                'error'
            );
        } finally {
            setBusy(false);
        }
    };

    return (
        <form onSubmit={save} className="grid gap-3">
            <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Customer">
                    <select
                        value={data.customerId}
                        onChange={e =>
                            setData({
                                ...data,
                                customerId: e.target.value
                            })
                        }
                    >
                        <option value="">Walk-in</option>

                        {customers.map(c => (
                            <option key={c.id} value={c.id}>
                                {c.first_name} {c.last_name}
                            </option>
                        ))}
                    </select>
                </Field>

                <Field label="Staff">
                    <select
                        value={data.staffId}
                        onChange={e =>
                            setData({
                                ...data,
                                staffId: e.target.value
                            })
                        }
                    >
                        <option value="">—</option>

                        {staff.map(s => (
                            <option key={s.id} value={s.id}>
                                {s.first_name} {s.last_name}
                            </option>
                        ))}
                    </select>
                </Field>

                <Field label="Payment method">
                    <select
                        value={data.paymentMethod}
                        onChange={e =>
                            setData({
                                ...data,
                                paymentMethod: e.target.value
                            })
                        }
                    >
                        <option value="CASH">Cash</option>

                        <option value="GCASH">GCash</option>

                        <option value="CARD">Card</option>

                        <option value="OTHER">Other</option>
                    </select>
                </Field>
            </div>

            <div className="space-y-2">
                <p className="text-xs font-medium text-zinc-500">
                    Items
                </p>

                {data.items.map(it => {
                    const list =
                        it.itemType === 'PRODUCT'
                            ? products
                            : services;

                    const { row, price, lineTotal } = itemRow(
                        it,
                        list
                    );

                    return (
                        <div
                            key={it.key}
                            className="grid gap-2 rounded-xl border p-3 sm:grid-cols-[auto_1fr_90px_110px_auto]"
                        >
                            <select
                                className="w-auto"
                                value={it.itemType}
                                onChange={e =>
                                    setItem(it.key, {
                                        itemType: e.target.value,
                                        id: ''
                                    })
                                }
                            >
                                <option value="SERVICE">
                                    Service
                                </option>

                                <option value="PRODUCT">
                                    Product
                                </option>
                            </select>

                            <select
                                required
                                value={it.id}
                                onChange={e =>
                                    setItem(it.key, {
                                        id: e.target.value
                                    })
                                }
                            >
                                <option value="">
                                    Select {it.itemType.toLowerCase()}…
                                </option>

                                {list.map(x => (
                                    <option
                                        key={x.id}
                                        value={x.id}
                                    >
                                        {x.name}
                                    </option>
                                ))}
                            </select>

                            <input
                                type="number"
                                min="1"
                                value={it.quantity}
                                onChange={e =>
                                    setItem(it.key, {
                                        quantity: e.target.value
                                    })
                                }
                            />

                            <input
                                type="number"
                                min="0"
                                placeholder="Discount"
                                value={it.discountAmount}
                                onChange={e =>
                                    setItem(it.key, {
                                        discountAmount: e.target.value
                                    })
                                }
                            />

                            <div className="flex items-center justify-between gap-2">
                                <span className="text-sm font-semibold">
                                    {money(
                                        isFinite(lineTotal)
                                            ? lineTotal
                                            : 0
                                    )}
                                </span>

                                <button
                                    type="button"
                                    className="text-zinc-400 hover:text-red-600"
                                    onClick={() =>
                                        setData(d => ({
                                            ...d,
                                            items: d.items.filter(
                                                x =>
                                                    x.key !== it.key
                                            )
                                        }))
                                    }
                                >
                                    ✕
                                </button>
                            </div>

                            <p className="text-xs text-zinc-400 sm:col-span-5">
                                {row
                                    ? `${row.name} @ ${money(price)} × ${
                                          it.quantity
                                      }${it.discountAmount ? ` − ${money(it.discountAmount)}` : ''}`
                                    : ' '}
                            </p>
                        </div>
                    );
                })}

                <button
                    type="button"
                    className="border border-dashed text-sm text-zinc-500"
                    onClick={() =>
                        setData(d => ({
                            ...d,
                            items: [...d.items, emptyItem()]
                        }))
                    }
                >
                    + Add item
                </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Order discount">
                    <input
                        type="number"
                        min="0"
                        value={data.discountAmount}
                        onChange={e =>
                            setData({
                                ...data,
                                discountAmount: e.target.value
                            })
                        }
                    />
                </Field>

                <div className="flex items-end justify-between rounded-xl bg-stone-50 p-3 sm:col-span-2">
                    <span className="text-sm text-zinc-500">
                        Subtotal {money(subtotal)} · Total
                    </span>

                    <span className="font-serif text-xl font-semibold">
                        {money(total)}
                    </span>
                </div>
            </div>

            <label className="flex items-center gap-2 text-sm text-zinc-600">
                <input
                    type="checkbox"
                    checked={printAfter}
                    onChange={e =>
                        setPrintAfter(e.target.checked)
                    }
                />
                Print receipt after completing the sale
            </label>

            <div className="flex justify-end gap-3">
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
                    {busy ? 'Saving…' : 'Complete sale'}
                </button>
            </div>
        </form>
    );
}

function SaleView({ sale, onClose }) {
    const { toast } = useToast();
    const [d, setD] = useState(null);
    const [printing, setPrinting] = useState(false);

    useEffect(() => {
        api.get(`/sales/${sale.id}`).then(r => setD(r.data));
    }, [sale.id]);

    const print = async () => {
        setPrinting(true);

        try {
            await printReceipt(sale.id);
        } catch {
            toast('Unable to open the receipt for printing', 'error');
        } finally {
            setPrinting(false);
        }
    };

    if (!d) {
        return (
            <Modal title="Sale details" onClose={onClose}>
                <p className="animate-pulse text-zinc-500">
                    Loading…
                </p>
            </Modal>
        );
    }

    return (
        <Modal title={`Sale ${d.sale_number}`} onClose={onClose} wide>
            <div className="mb-4 flex justify-end">
                <button
                    onClick={print}
                    disabled={printing || d.status !== 'COMPLETED'}
                    className="rounded-xl bg-[#c9a227] px-4 py-2 text-sm font-semibold text-black disabled:opacity-50"
                >
                    {printing ? 'Preparing…' : 'Print receipt'}
                </button>
            </div>

            <div className="mb-4 grid gap-2 text-sm sm:grid-cols-2">
                <p>
                    <span className="text-zinc-400">Customer </span>
                    {d.customer_name || 'Walk-in'}
                </p>

                <p>
                    <span className="text-zinc-400">Staff </span>
                    {d.staff_name || '—'}
                </p>

                <p>
                    <span className="text-zinc-400">Created </span>
                    {fmtDateTime(d.created_at)}
                </p>

                <p>
                    <span className="text-zinc-400">Status </span>
                    <Badge>{d.status}</Badge>
                </p>
            </div>

            <table className="mb-4">
                <thead>
                    <tr>
                        <th>Item</th>
                        <th>Qty</th>
                        <th>Unit price</th>
                        <th>Discount</th>
                        <th>Line total</th>
                    </tr>
                </thead>

                <tbody>
                    {d.items.map(it => (
                        <tr key={it.id}>
                            <td>{it.description}</td>

                            <td>{it.quantity}</td>

                            <td>{money(it.unit_price)}</td>

                            <td>
                                {it.discount_amount
                                    ? money(it.discount_amount)
                                    : '—'}
                            </td>

                            <td>{money(it.line_total)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>

            <div className="mb-4 flex justify-end gap-6 text-sm">
                <span>
                    Subtotal{' '}
                    <strong>{money(d.subtotal)}</strong>
                </span>

                <span>
                    Discount{' '}
                    <strong>{money(d.discount_amount)}</strong>
                </span>

                <span>
                    Total{' '}
                    <strong className="text-lg">
                        {money(d.total_amount)}
                    </strong>
                </span>
            </div>

            <h4 className="mb-2 text-xs font-semibold text-zinc-400">
                PAYMENTS
            </h4>

            <table>
                <thead>
                    <tr>
                        <th>Method</th>
                        <th>Amount</th>
                        <th>Status</th>
                        <th>Paid at</th>
                    </tr>
                </thead>

                <tbody>
                    {d.payments.map(p => (
                        <tr key={p.id}>
                            <td>{p.payment_method}</td>

                            <td>{money(p.amount)}</td>

                            <td>
                                <Badge>{p.status}</Badge>
                            </td>

                            <td>
                                {p.paid_at
                                    ? fmtDateTime(p.paid_at)
                                    : '—'}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </Modal>
    );
}

export default function Sales() {
    const { toast } = useToast();
    const [rows, setRows] = useState([]);
    const [query, setQuery] = useState('');
    const [modal, setModal] = useState(null);
    const [view, setView] = useState(null);

    const load = () => {
        api.get('/sales').then(r => setRows(r.data));
    };

    useEffect(load, []);

    const filtered = rows.filter(r =>
        JSON.stringify(r)
            .toLowerCase()
            .includes(query.toLowerCase())
    );

    const action = async (sale, kind) => {
        if (
            kind === 'void' &&
            !window.confirm(
                `Void sale ${sale.sale_number}? Product stock will be restored and payments voided.`
            )
        ) {
            return;
        }

        if (
            kind === 'refund' &&
            !window.confirm(
                `Refund sale ${sale.sale_number}?`
            )
        ) {
            return;
        }

        try {
            await api.post(`/sales/${sale.id}/${kind}`);
            toast(
                kind === 'void'
                    ? 'Sale voided and stock reversed'
                    : 'Sale refunded',
                'success'
            );
            load();
        } catch (e) {
            toast(
                e.response?.data?.message || 'Unable to update sale',
                'error'
            );
        }
    };

    return (
        <>
            <PageHeader
                kicker="Management"
                title="Sales"
                actionLabel="+ New sale"
                action={() => setModal(true)}
            />

            <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
                <div className="flex flex-col gap-3 border-b p-4 md:flex-row md:items-center md:justify-between">
                    <input
                        className="max-w-xs bg-stone-50"
                        placeholder="Search sales…"
                        value={query}
                        onChange={e => setQuery(e.target.value)}
                    />

                    <div className="flex items-center gap-4">
                        <span className="text-sm text-zinc-400">
                            {filtered.length} records
                        </span>

                        <button
                            onClick={() =>
                                exportCsv(
                                    `sales-${new Date().toISOString().slice(0, 10)}.csv`,
                                    [
                                        { key: 'sale_number', label: 'Sale number' },
                                        { key: 'created_at', label: 'Date' },
                                        { key: 'customer_name', label: 'Customer' },
                                        { key: 'created_by', label: 'Cashier' },
                                        { key: 'subtotal', label: 'Subtotal' },
                                        { key: 'discount_amount', label: 'Discount' },
                                        { key: 'total_amount', label: 'Total' },
                                        { key: 'status', label: 'Status' }
                                    ],
                                    filtered
                                )
                            }
                            className="border px-4 py-2 text-sm font-semibold text-zinc-600 hover:bg-stone-50"
                        >
                            Export CSV
                        </button>
                    </div>
                </div>

                <div className="overflow-auto">
                    <table>
                        <thead>
                            <tr>
                                <th>Sale number</th>
                                <th>Date</th>
                                <th>Customer</th>
                                <th>Total</th>
                                <th>Status</th>
                                <th>Actions</th>
                            </tr>
                        </thead>

                        <tbody>
                            {filtered.map(r => (
                                <tr
                                    className="hover:bg-stone-50"
                                    key={r.id}
                                >
                                    <td className="font-medium">
                                        {r.sale_number}
                                    </td>

                                    <td>
                                        {fmtDateTime(r.created_at)}
                                    </td>

                                    <td>{r.customer_name || 'Walk-in'}</td>

                                    <td className="font-semibold">
                                        {money(r.total_amount)}
                                    </td>

                                    <td>
                                        <Badge>{r.status}</Badge>
                                    </td>

                                    <td>
                                        <div className="flex gap-3 text-sm">
                                            <button
                                                className="text-[#9a7510] hover:underline"
                                                onClick={() =>
                                                    setView(r)
                                                }
                                            >
                                                View
                                            </button>

                                            {r.status === 'COMPLETED' && (
                                                <>
                                                    <button
                                                        className="text-red-600 hover:underline"
                                                        onClick={() =>
                                                            action(
                                                                r,
                                                                'void'
                                                            )
                                                        }
                                                    >
                                                        Void
                                                    </button>

                                                    <button
                                                        className="text-amber-600 hover:underline"
                                                        onClick={() =>
                                                            action(
                                                                r,
                                                                'refund'
                                                            )
                                                        }
                                                    >
                                                        Refund
                                                    </button>
                                                </>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    {!filtered.length && (
                        <p className="p-8 text-center text-zinc-400">
                            No sales to display.
                        </p>
                    )}
                </div>
            </div>

            {modal && (
                <Modal
                    title="New sale"
                    onClose={() => setModal(false)}
                    wide
                >
                    <SaleForm
                        onDone={() => {
                            setModal(false);
                            load();
                        }}
                    />
                </Modal>
            )}

            {view && (
                <SaleView
                    sale={view}
                    onClose={() => setView(null)}
                />
            )}
        </>
    );
}
