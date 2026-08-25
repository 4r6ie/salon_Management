import { useEffect, useState } from 'react';
import api from '../services/api';
import { exportCsv } from '../services/exportCsv';
import { PageHeader, money } from '../components/ui';

const today = () => new Date().toISOString().slice(0, 10);

const ago30 = () =>
    new Date(Date.now() - 30 * 86400000)
        .toISOString()
        .slice(0, 10);

export default function Reports() {
    const [from, setFrom] = useState(ago30());
    const [to, setTo] = useState(today());

    const [rows, setRows] = useState([]);
    const [totals, setTotals] = useState({
        service_revenue: 0,
        commission_amount: 0
    });

    const [loading, setLoading] = useState(false);
    const [err, setErr] = useState('');

    const load = () => {
        setLoading(true);
        setErr('');

        api.get('/reports/commission', {
            params: { from, to }
        })
            .then(r => {
                setRows(r.data.rows || []);
                setTotals(r.data.totals || {});
            })
            .catch(e =>
                setErr(
                    e.response?.data?.message ||
                        'Unable to load the commission report'
                )
            )
            .finally(() => setLoading(false));
    };

    useEffect(load, []);

    return (
        <>
            <PageHeader
                kicker="Management"
                title="Reports"
            />

            <section className="mb-6 rounded-2xl bg-white p-6 shadow-sm">
                <h3 className="font-serif text-xl">
                    Commission report
                </h3>

                <p className="mt-1 text-sm text-zinc-500">
                    Service revenue and staff commissions between two
                    dates (commission = service revenue × commission
                    rate).
                </p>

                <div className="mt-4 flex flex-wrap items-end gap-3">
                    <label className="text-sm">
                        <span className="mb-1 block text-xs font-medium text-zinc-500">
                            From
                        </span>

                        <input
                            type="date"
                            value={from}
                            onChange={e => setFrom(e.target.value)}
                        />
                    </label>

                    <label className="text-sm">
                        <span className="mb-1 block text-xs font-medium text-zinc-500">
                            To
                        </span>

                        <input
                            type="date"
                            value={to}
                            onChange={e => setTo(e.target.value)}
                        />
                    </label>

                    <button
                        onClick={load}
                        className="bg-[#c9a227] text-black"
                    >
                        {loading ? 'Loading…' : 'Run report'}
                    </button>

                    <button
                        onClick={() =>
                            exportCsv(
                                `commission-report-${from}-to-${to}.csv`,
                                [
                                    { key: 'staff_name', label: 'Staff' },
                                    { key: 'commission_rate', label: 'Rate (%)' },
                                    { key: 'sales_count', label: 'Sales' },
                                    { key: 'service_revenue', label: 'Service revenue' },
                                    { key: 'total_revenue', label: 'Total revenue' },
                                    { key: 'commission_amount', label: 'Commission' }
                                ],
                                rows
                            )
                        }
                        disabled={!rows.length}
                        className="border px-4 py-2 text-sm font-semibold text-zinc-600 hover:bg-stone-50 disabled:opacity-50"
                    >
                        Export CSV
                    </button>
                </div>
            </section>

            <section className="mb-6 grid gap-4 sm:grid-cols-3">
                <div className="rounded-2xl bg-white p-5 shadow-sm">
                    <p className="text-xs uppercase tracking-wide text-zinc-400">
                        Service revenue
                    </p>

                    <p className="mt-1 font-serif text-2xl">
                        {money(totals.service_revenue)}
                    </p>
                </div>

                <div className="rounded-2xl bg-white p-5 shadow-sm">
                    <p className="text-xs uppercase tracking-wide text-zinc-400">
                        Total commission
                    </p>

                    <p className="mt-1 font-serif text-2xl">
                        {money(totals.commission_amount)}
                    </p>
                </div>

                <div className="rounded-2xl bg-white p-5 shadow-sm">
                    <p className="text-xs uppercase tracking-wide text-zinc-400">
                        Staff on report
                    </p>

                    <p className="mt-1 font-serif text-2xl">
                        {rows.length}
                    </p>
                </div>
            </section>

            <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
                <div className="overflow-auto">
                    <table>
                        <thead>
                            <tr>
                                <th>Staff</th>
                                <th>Rate</th>
                                <th>Sales</th>
                                <th>Service revenue</th>
                                <th>Total revenue</th>
                                <th>Commission</th>
                            </tr>
                        </thead>

                        <tbody>
                            {rows.map(r => (
                                <tr
                                    className="hover:bg-stone-50"
                                    key={r.staff_id}
                                >
                                    <td className="font-medium">
                                        {r.staff_name}
                                    </td>

                                    <td>{r.commission_rate}%</td>

                                    <td>{r.sales_count}</td>

                                    <td>
                                        {money(r.service_revenue)}
                                    </td>

                                    <td>{money(r.total_revenue)}</td>

                                    <td className="font-semibold text-emerald-700">
                                        {money(r.commission_amount)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    {err ? (
                        <p className="p-6 text-center text-red-600">
                            {err}
                        </p>
                    ) : !rows.length ? (
                        <p className="p-8 text-center text-zinc-400">
                            No sales in this period.
                        </p>
                    ) : null}
                </div>
            </div>
        </>
    );
}
