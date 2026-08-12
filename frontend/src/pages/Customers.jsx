import { useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import {
    Badge,
    Field,
    Modal,
    PageHeader,
    SearchBar
} from '../components/ui';
import { useToast } from '../components/Toast';

function CustomerForm({ user, onDone }) {
    const { toast } = useToast();
    const [data, setData] = useState(
        user
            ? {
                  firstName: user.first_name,
                  lastName: user.last_name,
                  email: user.email,
                  phone: user.phone || '',
                  dateOfBirth: user.profile?.date_of_birth || '',
                  gender: user.profile?.gender || 'PREFER_NOT_TO_SAY',
                  address: user.profile?.address || '',
                  notes: user.profile?.notes || ''
              }
            : {
                  firstName: '',
                  lastName: '',
                  email: '',
                  password: '',
                  phone: '',
                  dateOfBirth: '',
                  gender: 'PREFER_NOT_TO_SAY',
                  address: '',
                  notes: ''
              }
    );

    const [busy, setBusy] = useState(false);

    const save = async e => {
        e.preventDefault();
        setBusy(true);

        try {
            const payload = {
                firstName: data.firstName,
                lastName: data.lastName,
                email: data.email,
                phone: data.phone || null
            };

            if (!user) {
                payload.password = data.password;
                payload.role = 'CUSTOMER';
                payload.dateOfBirth =
                    data.dateOfBirth || undefined;
                payload.gender = data.gender;
                payload.address = data.address || undefined;

                await api.post('/users', payload);
            } else {
                await api.patch(`/users/${user.id}`, payload);

                await api.patch(`/customers/${user.profile?.id}`, {
                    date_of_birth:
                        data.dateOfBirth || null,
                    gender: data.gender || null,
                    address: data.address || null,
                    notes: data.notes || null
                });
            }

            toast('Customer saved', 'success');
            onDone();
        } catch (e) {
            toast(
                e.response?.data?.message ||
                    'Unable to save customer',
                'error'
            );
        } finally {
            setBusy(false);
        }
    };

    return (
        <form
            onSubmit={save}
            className="grid gap-3 sm:grid-cols-2"
        >
            <Field label="First name">
                <input
                    required
                    value={data.firstName}
                    onChange={e =>
                        setData({
                            ...data,
                            firstName: e.target.value
                        })
                    }
                />
            </Field>

            <Field label="Last name">
                <input
                    required
                    value={data.lastName}
                    onChange={e =>
                        setData({
                            ...data,
                            lastName: e.target.value
                        })
                    }
                />
            </Field>

            <Field label="Email">
                <input
                    required
                    type="email"
                    value={data.email}
                    onChange={e =>
                        setData({ ...data, email: e.target.value })
                    }
                />
            </Field>

            <Field label="Phone">
                <input
                    value={data.phone}
                    onChange={e =>
                        setData({ ...data, phone: e.target.value })
                    }
                />
            </Field>

            {!user && (
                <Field label="Password">
                    <input
                        required
                        type="password"
                        minLength={8}
                        value={data.password}
                        onChange={e =>
                            setData({
                                ...data,
                                password: e.target.value
                            })
                        }
                    />
                </Field>
            )}

            <Field label="Date of birth">
                <input
                    type="date"
                    value={data.dateOfBirth}
                    onChange={e =>
                        setData({
                            ...data,
                            dateOfBirth: e.target.value
                        })
                    }
                />
            </Field>

            <Field label="Gender">
                <select
                    value={data.gender}
                    onChange={e =>
                        setData({ ...data, gender: e.target.value })
                    }
                >
                    <option value="PREFER_NOT_TO_SAY">
                        Prefer not to say
                    </option>

                    <option value="FEMALE">Female</option>

                    <option value="MALE">Male</option>

                    <option value="NON_BINARY">Non-binary</option>
                </select>
            </Field>

            <Field label="Address" wide>
                <input
                    value={data.address}
                    onChange={e =>
                        setData({ ...data, address: e.target.value })
                    }
                />
            </Field>

            <Field label="Notes" wide>
                <textarea
                    rows={2}
                    value={data.notes}
                    onChange={e =>
                        setData({ ...data, notes: e.target.value })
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
                    {busy ? 'Saving…' : 'Save customer'}
                </button>
            </div>
        </form>
    );
}

export default function Customers() {
    const { toast } = useToast();
    const [users, setUsers] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [query, setQuery] = useState('');
    const [modal, setModal] = useState(null);

    const load = () => {
        api.get('/users')
            .then(r =>
                setUsers(
                    r.data.filter(
                        u => u.role === 'CUSTOMER'
                    )
                )
            )
            .catch(() => setUsers([]));

        api.get('/customers').catch(() =>
            setCustomers([])
        );
    };

    useEffect(load, []);

    const profileById = useMemo(
        () =>
            Object.fromEntries(
                customers.map(c => [c.user_id, c])
            ),
        [customers]
    );

    const rows = useMemo(
        () =>
            users.map(u => ({
                ...u,
                profile: profileById[u.id]
            })),
        [users, profileById]
    );

    const filtered = rows.filter(r =>
        JSON.stringify(r)
            .toLowerCase()
            .includes(query.toLowerCase())
    );

    const toggleActive = async r => {
        try {
            await api.patch(`/users/${r.id}`, {
                isActive: !r.is_active
            });
            toast(
                r.is_active
                    ? 'Customer deactivated'
                    : 'Customer activated',
                'success'
            );
            load();
        } catch (e) {
            toast(
                e.response?.data?.message ||
                    'Unable to update customer',
                'error'
            );
        }
    };

    return (
        <>
            <PageHeader
                kicker="Management"
                title="Customers"
                actionLabel="+ Add customer"
                action={() => setModal('new')}
            />

            <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
                <SearchBar
                    query={query}
                    setQuery={setQuery}
                    count={filtered.length}
                    placeholder="Search customers…"
                />

                <div className="overflow-auto">
                    <table>
                        <thead>
                            <tr>
                                <th>Name</th>
                                <th>Email</th>
                                <th>Phone</th>
                                <th>Gender</th>
                                <th>DOB</th>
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
                                    <td className="font-medium">
                                        {r.first_name} {r.last_name}
                                    </td>

                                    <td>{r.email}</td>

                                    <td>{r.phone || '—'}</td>

                                    <td>
                                        {r.profile?.gender || '—'}
                                    </td>

                                    <td>
                                        {r.profile?.date_of_birth || '—'}
                                    </td>

                                    <td>
                                        <Badge>
                                            {r.is_active
                                                ? 'ACTIVE'
                                                : 'INACTIVE'}
                                        </Badge>
                                    </td>

                                    <td>
                                        <div className="flex gap-3 text-sm">
                                            <button
                                                className="text-[#9a7510] hover:underline"
                                                onClick={() =>
                                                    setModal(r)
                                                }
                                            >
                                                Edit
                                            </button>

                                            <button
                                                className="text-zinc-500 hover:underline"
                                                onClick={() =>
                                                    toggleActive(r)
                                                }
                                            >
                                                {r.is_active
                                                    ? 'Deactivate'
                                                    : 'Activate'}
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    {!filtered.length && (
                        <p className="p-8 text-center text-zinc-400">
                            No customers to display.
                        </p>
                    )}
                </div>
            </div>

            {modal && (
                <Modal
                    title={
                        modal === 'new'
                            ? 'New customer'
                            : `Edit ${modal.first_name}`
                    }
                    onClose={() => setModal(null)}
                    wide
                >
                    <CustomerForm
                        user={modal === 'new' ? null : modal}
                        onDone={() => {
                            setModal(null);
                            load();
                        }}
                    />
                </Modal>
            )}
        </>
    );
}
