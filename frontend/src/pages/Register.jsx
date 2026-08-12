import { useState } from 'react';
import api from '../services/api';

const initialForm = { firstName: '', lastName: '', phone: '', email: '', password: '', confirmPassword: '' };

export default function Register({ onBackToLogin }) {
    const [form, setForm] = useState(initialForm);
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const update = event => setForm(current => ({ ...current, [event.target.name]: event.target.value }));
    const submit = async event => {
        event.preventDefault();
        setError('');
        if (form.password !== form.confirmPassword) return setError('Passwords do not match.');
        setSubmitting(true);
        try {
            await api.post('/auth/register', {
                firstName: form.firstName,
                lastName: form.lastName,
                phone: form.phone || undefined,
                email: form.email,
                password: form.password
            });
            onBackToLogin(form.email, 'Registration complete. Your customer account has been created.');
        } catch (requestError) {
            setError(requestError.response?.data?.message || 'Registration could not be completed.');
        } finally { setSubmitting(false); }
    };

    return (
        <main className="grid min-h-screen place-items-center bg-[#181817] p-5">
            <form onSubmit={submit} className="w-full max-w-md rounded-3xl bg-white p-8 shadow-2xl">
                <div className="mb-7 text-center">
                    <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-full bg-[#c9a227] font-serif text-2xl">L</div>
                    <h1 className="font-serif text-3xl tracking-wide">Create an account</h1>
                    <p className="mt-1 text-sm text-zinc-500">Register as a Luxe Salon customer.</p>
                </div>
                <div className="mb-4 grid grid-cols-2 gap-3">
                    <label className="block text-sm text-zinc-600">First name<input name="firstName" value={form.firstName} onChange={update} required className="mt-1" /></label>
                    <label className="block text-sm text-zinc-600">Last name<input name="lastName" value={form.lastName} onChange={update} required className="mt-1" /></label>
                </div>
                <label className="mb-4 block text-sm text-zinc-600">Email<input name="email" value={form.email} onChange={update} type="email" required className="mt-1" /></label>
                <label className="mb-4 block text-sm text-zinc-600">Phone <span className="text-zinc-400">(optional)</span><input name="phone" value={form.phone} onChange={update} type="tel" className="mt-1" /></label>
                <label className="mb-4 block text-sm text-zinc-600">Password<input name="password" value={form.password} onChange={update} type="password" minLength="8" required className="mt-1" /></label>
                <label className="mb-5 block text-sm text-zinc-600">Confirm password<input name="confirmPassword" value={form.confirmPassword} onChange={update} type="password" minLength="8" required className="mt-1" /></label>
                <button disabled={submitting} className="w-full bg-[#c9a227] py-3 disabled:opacity-60">{submitting ? 'Creating account…' : 'Create account'}</button>
                {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
                <p className="mt-6 text-center text-sm text-zinc-500">Already have an account? <button type="button" onClick={() => onBackToLogin()} className="bg-transparent p-0 text-[#9c7b08] underline">Sign in</button></p>
            </form>
        </main>
    );
}
