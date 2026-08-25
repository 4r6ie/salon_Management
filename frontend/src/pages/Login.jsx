import { useState } from 'react';
import api from '../services/api';
import { Modal } from '../components/ui';

export default function Login({
    onLogin,
    onRegister,
    successMessage = '',
    initialEmail = 'admin@salon.local',
}) {
    const [email, setEmail] = useState(initialEmail);
    const [password, setPassword] = useState('password');
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [logoOpen, setLogoOpen] = useState(false);

    const submit = async event => {
        event.preventDefault();
        setError('');
        setSubmitting(true);

        try {
            const { data } = await api.post('/auth/login', {
                email,
                password,
            });

            onLogin(data);
        } catch (requestError) {
            setError(
                requestError.response?.data?.message ||
                requestError.message
            );
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <main className="grid min-h-screen place-items-center bg-gradient-to-br from-[#c9a227] via-[#8a6d14] to-[#181817] p-5">
            <form
                onSubmit={submit}
                className="w-full max-w-md rounded-3xl bg-white p-8 shadow-2xl"
            >
                <div className="mb-8 text-center">
                    <button
                        type="button"
                        onClick={() => setLogoOpen(true)}
                        className="mx-auto mb-3 block"
                    >
                        <img
                            src="/nam-logo.png"
                            alt="NAM Salon Studio"
                            className="h-20 w-20 rounded-full object-cover"
                        />
                    </button>

                    <p className="font-serif text-3xl tracking-wide">
                        NAM
                    </p>

                    <p className="text-[10px] tracking-[.3em] text-zinc-400">
                        SALON STUDIO
                    </p>
                </div>

                <label className="mb-4 block text-sm text-zinc-600">
                    Email
                    <input
                        value={email}
                        onChange={event => setEmail(event.target.value)}
                        type="email"
                        required
                        className="mt-1"
                    />
                </label>

                <label className="mb-5 block text-sm text-zinc-600">
                    Password
                    <input
                        value={password}
                        onChange={event => setPassword(event.target.value)}
                        type="password"
                        required
                        className="mt-1"
                    />
                </label>

                <button
                    disabled={submitting}
                    className="w-full bg-[#c9a227] py-3 disabled:opacity-60"
                >
                    {submitting ? 'Signing in…' : 'Sign in to dashboard'}
                </button>

                {error && (
                    <p
                        role="alert"
                        className="mt-3 text-sm text-red-600"
                    >
                        {error}
                    </p>
                )}

                {successMessage && (
                    <p
                        role="status"
                        className="mt-3 text-sm text-emerald-700"
                    >
                        {successMessage}
                    </p>
                )}

                <p className="mt-6 text-center text-sm text-zinc-500">
                    New customer?{' '}
                    <button
                        type="button"
                        onClick={onRegister}
                        className="bg-transparent p-0 text-[#9c7b08] underline"
                    >
                        Create an account
                    </button>
                </p>
            </form>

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
        </main>
    );
}