import { useEffect, useState } from 'react';

import api from '../services/api';
import { Modal, fmtDateTime, getGreeting } from './ui';

const navByRole = {
    ADMIN: [
        ['Dashboard', '⌘'],
        ['Appointments', '◷'],
        ['Customers', '♙'],
        ['Staff', '♧'],
        ['Services', '✦'],
        ['Products', '▣'],
        ['Inventory', '⇄'],
        ['Sales', '◈'],
        ['Payments', '¤'],
        ['Reports', '▥'],
        ['Settings', '⚙']
    ],
    MANAGER: [
        ['Dashboard', '⌘'],
        ['Appointments', '◷'],
        ['Customers', '♙'],
        ['Services', '✦'],
        ['Products', '▣'],
        ['Inventory', '⇄'],
        ['Sales', '◈'],
        ['Payments', '¤'],
        ['Reports', '▥']
    ],
    STAFF: [
        ['Dashboard', '⌘'],
        ['Appointments', '◷'],
        ['Customers', '♙'],
        ['Inventory', '⇄'],
        ['Sales', '◈'],
        ['Payments', '¤']
    ],
    CUSTOMER: [
        ['Dashboard', '⌘'],
        ['Appointments', '◷'],
        ['Services', '✦']
    ]
};

const roleLabel = {
    ADMIN: 'Administrator',
    MANAGER: 'Manager',
    STAFF: 'Staff',
    CUSTOMER: 'Customer'
};

export default function Layout({
    page,
    setPage,
    user,
    onLogout,
    children
}) {
    const role = user?.role || 'STAFF';
    const nav = navByRole[role] || navByRole.STAFF;
    const userName = user
        ? `${user.first_name} ${user.last_name}`
        : 'User';
    const initial = user?.first_name?.[0] || 'U';

    const [open, setOpen] = useState(false);
    const [logoOpen, setLogoOpen] = useState(false);

    const [unread, setUnread] = useState(0);
    const [items, setItems] = useState([]);
    const [notifOpen, setNotifOpen] = useState(false);

    const loadUnread = () => {
        api.get('/notifications/unread-count')
            .then(r => setUnread(r.data.count ?? r.data))
            .catch(() => setUnread(0));
    };

    const loadItems = () => {
        api.get('/notifications?limit=30')
            .then(r => {
                setItems(r.data.rows || r.data || []);
                loadUnread();
            })
            .catch(() => setItems([]));
    };

    useEffect(() => {
        loadUnread();
        const t = setInterval(loadUnread, 60000);
        return () => clearInterval(t);
    }, []);

    const openNotifs = () => {
        setNotifOpen(!notifOpen);
        if (!notifOpen) loadItems();
    };

    const markAll = async () => {
        await api.patch('/notifications/read-all');
        setUnread(0);
        loadItems();
    };

    const markOne = async n => {
        if (!n.read_at) {
            await api.patch(`/notifications/${n.id}/read`);
            loadItems();
        }
    };

    return (
        <div className="min-h-screen bg-[#f7f5f0] text-zinc-900">
            <aside
                className={`fixed inset-y-0 left-0 z-30 w-64 bg-[#181817] px-5 py-6 text-white transition-transform md:translate-x-0 ${
                    open ? 'translate-x-0' : '-translate-x-full'
                }`}
            >
                <button
                    type="button"
                    onClick={() => setLogoOpen(true)}
                    className="mb-10 flex w-full items-center gap-3 text-left"
                >
                    <img
                        src="/nam-logo.png"
                        alt="NAM Salon Studio"
                        className="h-10 w-10 rounded-full object-cover"
                    />

                    <div>
                        <p className="font-serif text-xl tracking-wide text-[#e2c75e]">
                            NAM
                        </p>

                        <p className="text-[10px] tracking-[.28em] text-zinc-400">
                            SALON STUDIO
                        </p>
                    </div>
                </button>

                {logoOpen && (
                    <Modal
                        title="NAM Salon Studio"
                        onClose={() => setLogoOpen(false)}
                    >
                        <img
                            src="/nam-logo.png"
                            alt="NAM Salon Studio"
                            className="mx-auto max-h-[60vh] w-auto rounded-2xl object-contain"
                        />
                    </Modal>
                )}

                <nav className="space-y-1">
                    {nav.map(([label, icon]) => (
                        <button
                            key={label}
                            onClick={() => {
                                setPage(label);
                                setOpen(false);
                            }}
                            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition ${
                                page === label
                                    ? 'bg-[#c9a227] text-black'
                                    : 'text-zinc-300 hover:bg-zinc-800 hover:text-white'
                            }`}
                        >
                            <span className="w-5 text-center text-base">
                                {icon}
                            </span>

                            {label}
                        </button>
                    ))}
                </nav>

                <button
                    onClick={onLogout}
                    className="absolute bottom-7 flex items-center gap-3 text-sm text-zinc-400 hover:text-[#e2c75e]"
                >
                    ↪ Logout
                </button>
            </aside>

            <div className="md:pl-64">
                <header className="flex h-20 items-center justify-between border-b border-stone-200 bg-white px-5 md:px-9">
                    <button
                        onClick={() => setOpen(!open)}
                        className="rounded-lg border px-3 py-2 md:hidden"
                    >
                        ☰
                    </button>

                    <div className="hidden md:block">
                        <p className="text-xs text-zinc-400">
                            SALON MANAGEMENT
                        </p>

                        <h1 className="font-serif text-xl">
                            {page}
                        </h1>
                    </div>

                    <div className="flex items-center gap-3">
                        <span className="hidden text-sm text-zinc-500 sm:block">
                            {userName} · {roleLabel[role]}
                        </span>

                        <div className="relative">
                            <button
                                type="button"
                                onClick={openNotifs}
                                className="grid h-10 w-10 place-items-center rounded-full bg-stone-100 text-lg hover:bg-stone-200"
                            >
                                🔔

                                {unread > 0 && (
                                    <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                                        {unread}
                                    </span>
                                )}
                            </button>

                            {notifOpen && (
                                <div className="absolute right-0 top-12 z-50 w-80 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xl">
                                    <div className="flex items-center justify-between border-b px-4 py-3">
                                        <p className="font-serif text-lg">
                                            Notifications
                                        </p>

                                        <button
                                            type="button"
                                            onClick={markAll}
                                            className="text-xs font-semibold text-[#9a7510] hover:underline"
                                        >
                                            Mark all read
                                        </button>
                                    </div>

                                    <div className="max-h-96 overflow-auto">
                                        {items.map(n => (
                                            <button
                                                type="button"
                                                key={n.id}
                                                onClick={() =>
                                                    markOne(n)
                                                }
                                                className={`block w-full border-b px-4 py-3 text-left last:border-0 hover:bg-stone-50 ${
                                                    n.read_at
                                                        ? 'opacity-60'
                                                        : 'bg-amber-50'
                                                }`}
                                            >
                                                <p className="text-sm font-semibold">
                                                    {n.title}
                                                </p>

                                                {n.body && (
                                                    <p className="mt-0.5 text-xs text-zinc-500">
                                                        {n.body}
                                                    </p>
                                                )}

                                                <p className="mt-1 text-[10px] uppercase tracking-wide text-zinc-400">
                                                    {fmtDateTime(
                                                        n.created_at
                                                    )}
                                                </p>
                                            </button>
                                        ))}

                                        {!items.length && (
                                            <p className="p-6 text-center text-sm text-zinc-400">
                                                No notifications.
                                            </p>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="grid h-10 w-10 place-items-center rounded-full bg-stone-200 font-semibold">
                            {initial}
                        </div>
                    </div>
                </header>

                <main className="p-5 md:p-9">
                    {children}
                </main>
            </div>
        </div>
    );
}