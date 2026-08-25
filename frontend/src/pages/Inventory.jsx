import { useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import {
    Badge,
    Field,
    Modal,
    PageHeader,
    SearchBar,
    fmtDateTime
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

export default function Inventory() {
    const [rows, setRows] = useState([]);
    const [query, setQuery] = useState('');
    const [modal, setModal] = useState(false);

    const load = () => {
        api.get('/inventory')
            .then(r => {
                const data = r.data;
                setRows(Array.isArray(data) ? data : data.rows || []);
            })
            .catch(() => setRows([]));
    };

    useEffect(load, []);

    const filtered = rows.filter(r =>
        JSON.stringify(r)
            .toLowerCase()
            .includes(query.toLowerCase())
    );

    return (
        <>
            <PageHeader
                kicker="Management"
                title="Inventory"
                actionLabel="+ Adjust stock"
                action={() => setModal(true)}
            />

            <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
                <SearchBar
                    query={query}
                    setQuery={setQuery}
                    count={filtered.length}
                    placeholder="Search inventory…"
                />

                <div className="overflow-auto">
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

                    {!filtered.length && (
                        <p className="p-8 text-center text-zinc-400">
                            No inventory activity to display.
                        </p>
                    )}
                </div>
            </div>

            {modal && (
                <Modal
                    title="Adjust stock"
                    onClose={() => setModal(false)}
                >
                    <AdjustForm
                        onDone={() => {
                            setModal(false);
                            load();
                        }}
                    />
                </Modal>
            )}
        </>
    );
}
