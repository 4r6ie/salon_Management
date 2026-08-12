import { useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import {
    Badge,
    Field,
    Modal,
    PageHeader,
    SearchBar,
    fmtDateTime,
    money
} from '../components/ui';
import { useToast } from '../components/Toast';

const statuses = ['ALL', 'PENDING', 'PAID', 'FAILED', 'REFUNDED', 'VOIDED'];

const nextStatus = [
    ['PAID', 'Mark paid'],
    ['REFUNDED', 'Refund'],
    ['VOIDED', 'Void'],
    ['FAILED', 'Fail']
];

function PaymentForm({ onDone }) {
    const { toast } = useToast();
    const [sales, setSales] = useState([]);
    const [data, setData] = useState({
        saleId: '',
        paymentMethod: 'CASH',
        amount: '',
        referenceNumber: ''
    });

    const [busy, setBusy] = useState(false);

    useEffect(() => {
        api.get('/sales').then(r =>
            setSales(
                r.data.filter(s => s.status === 'COMPLETED')
            )
        );
    }, []);

    const save = async e => {
        e.preventDefault();
        setBusy(true);

        try {
            await api.post('/payments', {
                saleId: Number(data.saleId),
                paymentMethod: data.paymentMethod,
                amount: Number(data.amount),
                referenceNumber:
                    data.referenceNumber || null
            });

            toast('Payment recorded', 'success');
            onDone();
        } catch (e) {
            toast(
                e.response?.data?.message ||
                    'Unable to record payment',
                'error'
            );
        } finally {
            setBusy(false);
        }
    };

    return (
        <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
            <Field label="Sale" wide>
                <select
                    required
                    value={data.saleId}
                    onChange={e =>
                        setData({
                            ...data,
                            saleId: e.target.value
                        })
                    }
                >
                    <option value="">Select sale…</option>

                    {sales.map(s => (
                        <option key={s.id} value={s.id}>
                            {s.sale_number} · {money(s.total_amount)}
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

            <Field label="Amount">
                <input
                    required
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={data.amount}
                    onChange={e =>
                        setData({ ...data, amount: e.target.value })
                    }
                />
            </Field>

            <Field label="Reference number">
                <input
                    value={data.referenceNumber}
                    onChange={e =>
                        setData({
                            ...data,
                            referenceNumber: e.target.value
                        })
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
                    {busy ? 'Saving…' : 'Record payment'}
                </button>
            </div>
        </form>
    );
}

export default function Payments() {
    const { toast } = useToast();
    const [rows, setRows] = useState([]);
    const [query, setQuery] = useState('');
    const [status, setStatus] = useState('ALL');
    const [modal, setModal] = useState(false);

    const load = () => {
        api.get('/payments')
            .then(r => setRows(r.data))
            .catch(() => setRows([]));
    };

    useEffect(load, []);

    const filtered = useMemo(
        () =>
            rows.filter(r => {
                const matchStatus =
                    status === 'ALL' || r.status === status;

                const matchQuery = JSON.stringify(r)
                    .toLowerCase()
                    .includes(query.toLowerCase());

                return matchStatus && matchQuery;
            }),
        [rows, status, query]
    );

    const setStatusOf = async (r, next) => {
        try {
            await api.patch(`/payments/${r.id}`, {
                status: next
            });

            toast(`Payment marked ${next}`, 'success');
            load();
        } catch (e) {
            toast(
                e.response?.data?.message ||
                    'Unable to update payment',
                'error'
            );
        }
    };

    return (
        <>
            <PageHeader
                kicker="Management"
                title="Payments"
                actionLabel="+ Record payment"
                action={() => setModal(true)}
            />

            <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
                <div className="flex flex-col gap-3 border-b p-4 md:flex-row md:items-center md:justify-between">
                    <input
                        className="max-w-xs bg-stone-50"
                        placeholder="Search payments…"
                        value={query}
                        onChange={e => setQuery(e.target.value)}
                    />

                    <div className="flex flex-wrap gap-2">
                        {statuses.map(s => (
                            <button
                                key={s}
                                onClick={() => setStatus(s)}
                                className={`rounded-full px-3 py-1 text-xs ${
                                    status === s
                                        ? 'bg-[#181817] text-white'
                                        : 'bg-stone-100 text-zinc-600'
                                }`}
                            >
                                {s}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="overflow-auto">
                    <table>
                        <thead>
                            <tr>
                                <th>Date</th>
                                <th>Sale</th>
                                <th>Method</th>
                                <th>Amount</th>
                                <th>Reference</th>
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
                                    <td>
                                        {fmtDateTime(r.created_at)}
                                    </td>

                                    <td className="font-medium">
                                        {r.sale_number}
                                    </td>

                                    <td>{r.payment_method}</td>

                                    <td className="font-semibold">
                                        {money(r.amount)}
                                    </td>

                                    <td className="text-zinc-500">
                                        {r.reference_number || '—'}
                                    </td>

                                    <td>
                                        <Badge>{r.status}</Badge>
                                    </td>

                                    <td>
                                        <div className="flex flex-wrap gap-2 text-sm">
                                            {nextStatus.map(
                                                ([next, label]) => (
                                                    <button
                                                        key={next}
                                                        className="rounded-lg bg-stone-100 px-2.5 py-1 text-xs hover:bg-[#c9a227]"
                                                        onClick={() =>
                                                            setStatusOf(
                                                                r,
                                                                next
                                                            )
                                                        }
                                                    >
                                                        {label}
                                                    </button>
                                                )
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    {!filtered.length && (
                        <p className="p-8 text-center text-zinc-400">
                            No payments to display.
                        </p>
                    )}
                </div>
            </div>

            {modal && (
                <Modal
                    title="Record payment"
                    onClose={() => setModal(false)}
                >
                    <PaymentForm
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
