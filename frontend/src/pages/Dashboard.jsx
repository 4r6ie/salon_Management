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
import { Badge, fmtDateTime, getGreeting } from '../components/ui';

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

const roleBadge = {
    ADMIN: 'bg-[#181817] text-[#e2c75e]',
    MANAGER: 'bg-[#0f3d3e] text-white',
    STAFF: 'bg-[#7c2d12] text-white',
    CUSTOMER: 'bg-[#c9a227] text-black'
};

const roleLabel = {
    ADMIN: 'Administrator',
    MANAGER: 'Manager',
    STAFF: 'Staff',
    CUSTOMER: 'Customer'
};

function RoleBadge({ role }) {
    return (
        <span
            className={`ml-3 inline-block rounded-full px-3 py-1 align-middle text-xs font-bold uppercase tracking-wider ${
                roleBadge[role] || 'bg-stone-200 text-stone-700'
            }`}
        >
            {roleLabel[role] || role}
        </span>
    );
}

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

export default function Dashboard({ user, onNewAppointment }) {
    if (user?.role === 'CUSTOMER') {
        return (
            <CustomerDashboard
                user={user}
                onNewAppointment={onNewAppointment}
            />
        );
    }

    if (user?.role === 'STAFF') {
        return (
            <StaffDashboard
                user={user}
                onNewAppointment={onNewAppointment}
            />
        );
    }

    return (
        <AdminDashboard
            user={user}
            onNewAppointment={onNewAppointment}
        />
    );
}

function CustomerDashboard({ user, onNewAppointment }) {
    const [d, setD] = useState(null);
    const greeting = getGreeting();

    const loadDashboard = () => {
        api.get('/dashboard')
            .then(r => setD(r.data))
            .catch(() =>
                setD({
                    stats: {},
                    upcomingAppointments: []
                })
            );
    };

    useEffect(() => {
        loadDashboard();
        const interval = setInterval(loadDashboard, 30000);
        return () => clearInterval(interval);
    }, []);

    if (!d) {
        return (
            <div className="animate-pulse text-zinc-500">
                Loading your customer portal…
            </div>
        );
    }

    const s = d.stats || {};
    const appointments = d.upcomingAppointments || [];

    return (
        <>
            <div className="mb-7 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                <div>
                    <p className="text-sm text-zinc-500">
                        Customer Portal
                    </p>

                    <h2 className="font-serif text-3xl">
                        {greeting}, {user.first_name}
                        <RoleBadge role={user.role} />
                    </h2>
                </div>

                <button
                    onClick={onNewAppointment}
                    className="rounded-xl bg-[#c9a227] px-4 py-3 text-sm font-semibold text-black hover:opacity-90"
                >
                    + Book appointment
                </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
                <Card
                    label="Upcoming appointments"
                    value={appointments.length}
                    caption="Active bookings"
                    accent
                />

                <Card
                    label="Completed visits"
                    value={s.completedAppointments || 0}
                    caption="Services enjoyed"
                />

                <Card
                    label="Total spent"
                    value={money(s.totalSpent || 0)}
                    caption="Lifetime spend"
                    accent
                />
            </div>

            <div className="mt-7 grid gap-6 xl:grid-cols-3">
                <section className="rounded-2xl bg-white p-5 shadow-sm xl:col-span-2">
                    <div className="mb-4 flex items-center justify-between">
                        <h3 className="font-serif text-lg">
                            Upcoming Appointments
                        </h3>

                        <button
                            onClick={onNewAppointment}
                            className="text-xs font-semibold text-[#9a7510] hover:underline"
                        >
                            View all / Book
                        </button>
                    </div>

                    <AppointmentList
                        items={appointments}
                        empty="You have no upcoming appointments. Ready to book your next salon visit?"
                    />
                </section>

                <section className="flex flex-col justify-between rounded-2xl bg-gradient-to-br from-[#181817] to-[#292524] p-6 text-white shadow-sm">
                    <div>
                        <span className="inline-block rounded-full bg-[#c9a227]/20 px-3 py-1 text-xs font-semibold text-[#e2c75e]">
                            ✦ NAM Salon Studio
                        </span>

                        <h3 className="mt-4 font-serif text-2xl text-[#e2c75e]">
                            Pamper Yourself
                        </h3>

                        <p className="mt-2 text-sm text-zinc-300 leading-relaxed">
                            Experience premium salon care crafted to bring out your best look. Choose from our professional haircuts, treatments, styling, and beauty services.
                        </p>
                    </div>

                    <div className="mt-6 pt-4 border-t border-zinc-700">
                        <button
                            onClick={onNewAppointment}
                            className="w-full rounded-xl bg-[#c9a227] py-3 text-center text-sm font-semibold text-black hover:bg-[#d6af33]"
                        >
                            Schedule an appointment now →
                        </button>
                    </div>
                </section>
            </div>
        </>
    );
}

function AppointmentList({ items, empty }) {
    if (!items.length) {
        return (
            <p className="py-8 text-center text-sm text-zinc-400">
                {empty}
            </p>
        );
    }

    return (
        <ul className="divide-y divide-stone-100">
            {items.map(a => (
                <li
                    key={a.id}
                    className="flex items-center justify-between gap-3 py-3"
                >
                    <div>
                        <p className="text-sm font-semibold">
                            {fmtDateTime(a.starts_at)}
                        </p>

                        <p className="text-xs text-zinc-500">
                            {a.customer_name} · {a.service_name}
                        </p>
                    </div>

                    <Badge>{a.status}</Badge>
                </li>
            ))}
        </ul>
    );
}

function StaffDashboard({ user, onNewAppointment }) {
    const [d, setD] = useState(null);
    const greeting = getGreeting();

    const loadDashboard = () => {
        api.get('/reports/my-dashboard')
            .then(r => setD(r.data))
            .catch(() =>
                setD({
                    stats: {},
                    commissionRate: 0,
                    schedule: [],
                    weekly: []
                })
            );
    };

    useEffect(() => {
        loadDashboard();
        const interval = setInterval(loadDashboard, 30000);
        return () => clearInterval(interval);
    }, []);

    if (!d) {
        return (
            <div className="animate-pulse text-zinc-500">
                Loading your day…
            </div>
        );
    }

    const s = d.stats;

    return (
        <>
            <div className="mb-7 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                <div>
                    <p className="text-sm text-zinc-500">
                        My overview
                    </p>

                    <h2 className="font-serif text-3xl">
                        {greeting}, {user.first_name}
                        <RoleBadge role={user.role} />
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
                    label="Today's appointments"
                    value={s.todayAppointments || 0}
                    caption="Today's schedule"
                    accent
                />

                <Card
                    label="Completed today"
                    value={s.completedAppointments || 0}
                    caption="Services delivered"
                />

                <Card
                    label="In progress"
                    value={s.inProgressAppointments || 0}
                    caption="Currently with you"
                />

                <Card
                    label="Today's sales"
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
                    label="Commission rate"
                    value={`${Number(d.commissionRate || 0)}%`}
                    caption="Per completed service"
                />
            </div>

            <div className="mt-7 grid gap-6 xl:grid-cols-2">
                <section className="rounded-2xl bg-white p-5 shadow-sm">
                    <div className="mb-4 flex items-center justify-between">
                        <h3 className="font-serif text-lg">
                            Today's schedule
                        </h3>

                        <button
                            onClick={onNewAppointment}
                            className="text-xs font-semibold text-[#9a7510] hover:underline"
                        >
                            View all
                        </button>
                    </div>

                    <AppointmentList
                        items={d.schedule}
                        empty="No appointments scheduled today."
                    />
                </section>

                <section className="rounded-2xl bg-white p-5 shadow-sm">
                    <div className="mb-4 flex items-center justify-between">
                        <h3 className="font-serif text-lg">
                            Upcoming this week
                        </h3>

                        <button
                            onClick={onNewAppointment}
                            className="text-xs font-semibold text-[#9a7510] hover:underline"
                        >
                            View all
                        </button>
                    </div>

                    <AppointmentList
                        items={d.weekly}
                        empty="Nothing booked for the next 7 days."
                    />
                </section>
            </div>
        </>
    );
}

function AdminDashboard({ user, onNewAppointment }) {
    const [d, setD] = useState(null);
    const greeting = getGreeting();

    const loadDashboard = () => {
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
    };

    useEffect(() => {
        loadDashboard();
        const interval = setInterval(loadDashboard, 30000);
        return () => clearInterval(interval);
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
                        {greeting}, {user.first_name}
                        <RoleBadge role={user.role} />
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