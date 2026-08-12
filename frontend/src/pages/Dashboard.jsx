import { useEffect, useState } from 'react';
import {
    BarChart,
    Bar,
    ResponsiveContainer,
    XAxis,
    YAxis,
    Tooltip,
    PieChart,
    Pie,
    Cell,
    LineChart,
    Line,
    CartesianGrid
} from 'recharts';
import api from '../services/api';

const money = n =>
    `₱${Number(n || 0).toLocaleString('en-PH', {
        minimumFractionDigits: 2
    })}`;

const colors = [
    '#c9a227',
    '#292524',
    '#7c6f64',
    '#ded2b3',
    '#a16207'
];

function Card({ label, value, caption, accent }) {
    return (
        <div className="rounded-2xl border border-stone-100 bg-white p-5 shadow-sm">
            <div
                className={`mb-4 grid h-10 w-10 place-items-center rounded-xl ${
                    accent
                        ? 'bg-[#c9a227] text-black'
                        : 'bg-stone-100 text-stone-600'
                }`}
            >
                ✦
            </div>

            <p className="text-sm text-zinc-500">
                {label}
            </p>

            <p className="mt-1 font-serif text-2xl font-semibold">
                {value}
            </p>

            <p className="mt-2 text-xs text-emerald-600">
                {caption}
            </p>
        </div>
    );
}

function Chart({ title, children }) {
    return (
        <section className="rounded-2xl bg-white p-5 shadow-sm">
            <div className="mb-5 flex items-center justify-between">
                <h3 className="font-serif text-lg">
                    {title}
                </h3>

                <span className="text-xs text-zinc-400">
                    Last 7 days
                </span>
            </div>

            <div className="h-64">
                {children}
            </div>
        </section>
    );
}

export default function Dashboard({ onNewAppointment }) {
    const [d, setD] = useState(null);

    useEffect(() => {
        api
            .get('/reports/dashboard')
            .then(r => setD(r.data))
            .catch(() =>
                setD({
                    stats: {},
                    dailySales: [],
                    popularServices: [],
                    appointmentStatus: [],
                    staffPerformance: []
                })
            );
    }, []);

    if (!d) {
        return (
            <div className="animate-pulse text-zinc-500">
                Loading your salon overview…
            </div>
        );
    }

    const s = d.stats;

    return (
        <>
            <div className="mb-7 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                <div>
                    <p className="text-sm text-zinc-500">
                        Overview
                    </p>

                    <h2 className="font-serif text-3xl">
                        Good morning, Admin
                    </h2>
                </div>

                <button
                    onClick={onNewAppointment}
                    className="rounded-xl bg-[#181817] px-4 py-3 text-sm font-medium text-white"
                >
                    + New appointment
                </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <Card
                    label="Total customers"
                    value={s.totalCustomers || 0}
                    caption="All registered clients"
                />

                <Card
                    label="Today’s appointments"
                    value={s.todayAppointments || 0}
                    caption="Today’s schedule"
                    accent
                />

                <Card
                    label="Completed today"
                    value={s.completedAppointments || 0}
                    caption="Services delivered"
                />

                <Card
                    label="Today’s sales"
                    value={money(s.todaySales)}
                    caption="Completed transactions"
                    accent
                />

                <Card
                    label="Monthly sales"
                    value={money(s.monthlySales)}
                    caption="Current calendar month"
                />

                <Card
                    label="Low stock products"
                    value={s.lowStockProducts || 0}
                    caption="Items need attention"
                />
            </div>

            <div className="mt-7 grid gap-6 xl:grid-cols-2">
                <Chart title="Daily sales">
                    <ResponsiveContainer>
                        <LineChart data={d.dailySales}>
                            <CartesianGrid
                                vertical={false}
                                stroke="#eee"
                            />

                            <XAxis
                                dataKey="label"
                                tick={{ fontSize: 11 }}
                            />

                            <YAxis
                                tick={{ fontSize: 11 }}
                            />

                            <Tooltip
                                formatter={v => money(v)}
                            />

                            <Line
                                type="monotone"
                                dataKey="value"
                                stroke="#c9a227"
                                strokeWidth={3}
                                dot={{ r: 4 }}
                            />
                        </LineChart>
                    </ResponsiveContainer>
                </Chart>

                <Chart title="Popular services">
                    <ResponsiveContainer>
                        <BarChart
                            data={d.popularServices}
                            layout="vertical"
                        >
                            <XAxis
                                type="number"
                                hide
                            />

                            <YAxis
                                type="category"
                                dataKey="label"
                                width={105}
                                tick={{ fontSize: 11 }}
                            />

                            <Tooltip />

                            <Bar
                                dataKey="value"
                                fill="#c9a227"
                                radius={[0, 5, 5, 0]}
                            />
                        </BarChart>
                    </ResponsiveContainer>
                </Chart>

                <Chart title="Appointment status">
                    <ResponsiveContainer>
                        <PieChart>
                            <Pie
                                data={d.appointmentStatus}
                                dataKey="value"
                                nameKey="label"
                                innerRadius={58}
                                outerRadius={90}
                                paddingAngle={3}
                            >
                                {d.appointmentStatus.map((_, i) => (
                                    <Cell
                                        key={i}
                                        fill={
                                            colors[
                                                i % colors.length
                                            ]
                                        }
                                    />
                                ))}
                            </Pie>

                            <Tooltip />
                        </PieChart>
                    </ResponsiveContainer>
                </Chart>

                <Chart title="Staff performance">
                    <ResponsiveContainer>
                        <BarChart data={d.staffPerformance}>
                            <XAxis
                                dataKey="label"
                                tick={{ fontSize: 11 }}
                            />

                            <YAxis />

                            <Tooltip />

                            <Bar
                                dataKey="value"
                                fill="#292524"
                                radius={[5, 5, 0, 0]}
                            />
                        </BarChart>
                    </ResponsiveContainer>
                </Chart>
            </div>
        </>
    );
}