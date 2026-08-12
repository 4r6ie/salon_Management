import {
    createContext,
    useCallback,
    useContext,
    useState
} from 'react';

const ToastContext = createContext(null);

const tones = {
    success:
        'border-emerald-300 bg-emerald-50 text-emerald-800',
    error:
        'border-red-300 bg-red-50 text-red-800',
    info: 'border-zinc-300 bg-white text-zinc-800'
};

const icons = {
    success: '✓',
    error: '✕',
    info: 'i'
};

export function ToastProvider({ children }) {
    const [toasts, setToasts] = useState([]);

    const toast = useCallback((message, type = 'info') => {
        const id = `${Date.now()}-${Math.random()}`;

        setToasts(t => [...t, { id, message, type }]);

        setTimeout(
            () =>
                setToasts(t =>
                    t.filter(x => x.id !== id)
                ),
            4000
        );
    }, []);

    return (
        <ToastContext.Provider value={{ toast }}>
            {children}

            <div className="pointer-events-none fixed right-5 top-5 z-[100] flex w-80 flex-col gap-2">
                {toasts.map(t => (
                    <div
                        key={t.id}
                        className={`pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-lg ${tones[t.type] || tones.info}`}
                    >
                        <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-black/10 text-xs font-bold">
                            {icons[t.type] || icons.info}
                        </span>

                        <span>{t.message}</span>
                    </div>
                ))}
            </div>
        </ToastContext.Provider>
    );
}

export const useToast = () => useContext(ToastContext);
