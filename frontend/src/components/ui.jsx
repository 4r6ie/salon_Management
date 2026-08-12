export const money = n =>
    `₱${Number(n || 0).toLocaleString('en-PH', {
        minimumFractionDigits: 2
    })}`;

export const fmtDateTime = s => {
    if (!s) return '—';

    const d = new Date(s);

    if (isNaN(d.getTime())) {
        return String(s).replace('T', ' ').slice(0, 16);
    }

    return d.toLocaleString('en-PH', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit'
    });
};

export const fmtDate = s =>
    s ? String(s).slice(0, 10) : '—';

export const show = v =>
    v === null || v === undefined
        ? '—'
        : typeof v === 'boolean'
          ? v
                ? 'Yes'
                : 'No'
          : String(v).replace('T', ' ').slice(0, 42);

export function Field({ label, children, wide }) {
    return (
        <label className={wide ? 'sm:col-span-2' : ''}>
            <span className="mb-1 block text-xs font-medium text-zinc-500">
                {label}
            </span>

            {children}
        </label>
    );
}

export function Modal({ title, onClose, children, wide }) {
    return (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4">
            <div
                className={`max-h-[90vh] w-full ${
                    wide ? 'max-w-2xl' : 'max-w-lg'
                } overflow-auto rounded-2xl bg-white p-6 shadow-xl`}
            >
                <div className="mb-5 flex items-center justify-between">
                    <h3 className="font-serif text-2xl">
                        {title}
                    </h3>

                    <button type="button" onClick={onClose}>
                        ✕
                    </button>
                </div>

                {children}
            </div>
        </div>
    );
}

const tones = {
    PENDING: 'bg-amber-100 text-amber-800',
    CONFIRMED: 'bg-sky-100 text-sky-800',
    IN_PROGRESS: 'bg-indigo-100 text-indigo-800',
    COMPLETED: 'bg-emerald-100 text-emerald-800',
    CANCELLED: 'bg-red-100 text-red-700',
    NO_SHOW: 'bg-zinc-200 text-zinc-700',
    DRAFT: 'bg-zinc-100 text-zinc-600',
    VOIDED: 'bg-red-100 text-red-700',
    REFUNDED: 'bg-amber-100 text-amber-800',
    PAID: 'bg-emerald-100 text-emerald-800',
    FAILED: 'bg-red-100 text-red-700',
    PENDING_PAY: 'bg-amber-100 text-amber-800'
};

export function Badge({ children }) {
    return (
        <span
            className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                tones[children] || 'bg-stone-100 text-stone-600'
            }`}
        >
            {children}
        </span>
    );
}

export function PageHeader({
    kicker,
    title,
    action,
    actionLabel
}) {
    return (
        <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
                <p className="text-sm text-zinc-500">{kicker}</p>

                <h2 className="font-serif text-3xl">{title}</h2>
            </div>

            {action && (
                <button
                    onClick={action}
                    className="rounded-xl bg-[#c9a227] px-4 py-3 text-sm font-semibold"
                >
                    {actionLabel}
                </button>
            )}
        </div>
    );
}

export function SearchBar({
    query,
    setQuery,
    count,
    placeholder
}) {
    return (
        <div className="flex items-center justify-between border-b p-4">
            <input
                className="max-w-xs bg-stone-50"
                placeholder={placeholder || 'Search…'}
                value={query}
                onChange={e => setQuery(e.target.value)}
            />

            <span className="text-sm text-zinc-400">
                {count} records
            </span>
        </div>
    );
}
