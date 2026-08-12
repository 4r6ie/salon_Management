import { useState } from 'react';

import { Modal } from './ui';

const nav = [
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
];

export default function Layout({
    page,
    setPage,
    onLogout,
    children
}) {
    const [open, setOpen] = useState(false);
    const [logoOpen, setLogoOpen] = useState(false);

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
                            Administrator
                        </span>

                        <div className="grid h-10 w-10 place-items-center rounded-full bg-stone-200 font-semibold">
                            A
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