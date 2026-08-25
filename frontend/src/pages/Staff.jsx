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

const empty = {
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    phone: '',
    employeeCode: '',
    jobTitle: '',
    role: 'STAFF',
    isBookable: true
};

function StaffForm({ user, onDone }) {
    const { toast } = useToast();
    const [data, setData] = useState(
        user
            ? {
                  firstName: user.first_name,
                  lastName: user.last_name,
                  email: user.email,
                  phone: user.phone || '',
                  employeeCode: user.profile?.employee_code || '',
                  jobTitle: user.profile?.job_title || '',
                  role: user.role === 'MANAGER' ? 'MANAGER' : 'STAFF',
                  isBookable: user.profile?.is_bookable !== false
              }
            : empty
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
                payload.role = data.role;
                payload.employeeCode = data.employeeCode || undefined;
                payload.jobTitle = data.jobTitle || undefined;
                payload.isBookable = data.isBookable;

                await api.post('/users', payload);
            } else {
                await api.patch(`/users/${user.id}`, {
                    ...payload,
                    role: data.role
                });
                await api.patch(`/staff/${user.profile?.id}`, {
                    employee_code: data.employeeCode || null,
                    job_title: data.jobTitle || null,
                    is_bookable: data.isBookable
                });
            }

            toast('Staff saved', 'success');
            onDone();
        } catch (e) {
            toast(
                e.response?.data?.message || 'Unable to save staff',
                'error'
            );
        } finally {
            setBusy(false);
        }
    };

    return (
        <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
            <Field label="First name">
                <input
                    required
                    value={data.firstName}
                    onChange={e =>
                        setData({ ...data, firstName: e.target.value })
                    }
                />
            </Field>

            <Field label="Last name">
                <input
                    required
                    value={data.lastName}
                    onChange={e =>
                        setData({ ...data, lastName: e.target.value })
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

            <Field label="Employee code">
                <input
                    value={data.employeeCode}
                    placeholder="Auto if blank"
                    onChange={e =>
                        setData({ ...data, employeeCode: e.target.value })
                    }
                />
            </Field>

            <Field label="Job title">
                <input
                    value={data.jobTitle}
                    onChange={e =>
                        setData({ ...data, jobTitle: e.target.value })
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
                            setData({ ...data, password: e.target.value })
                        }
                    />
                </Field>
            )}

            <Field label="Role">
                <select
                    value={data.role}
                    onChange={e =>
                        setData({ ...data, role: e.target.value })
                    }
                >
                    <option value="STAFF">Staff</option>
                    <option value="MANAGER">Manager</option>
                </select>
            </Field>

            <Field label="Accept bookings">
                <select
                    value={data.isBookable}
                    onChange={e =>
                        setData({
                            ...data,
                            isBookable: e.target.value === 'true'
                        })
                    }
                >
                    <option value="true">Yes</option>
                    <option value="false">No</option>
                </select>
            </Field>

            <div className="mt-2 flex justify-end gap-3 sm:col-span-2">
                <button type="button" className="border" onClick={onDone}>
                    Cancel
                </button>

                <button
                    disabled={busy}
                    className="bg-[#c9a227] text-black"
                >
                    {busy ? 'Saving…' : 'Save staff'}
                </button>
            </div>
        </form>
    );
}

function ServicesForm({ staffId, onDone }) {
    const { toast } = useToast();
    const [all, setAll] = useState([]);
    const [mine, setMine] = useState([]);
    const [busy, setBusy] = useState(false);

    const load = () => {
        api.get('/services').then(r => setAll(r.data));
        api.get(`/staff-services/${staffId}/services`).then(r =>
            setMine(r.data.map(s => s.id))
        );
    };

    useEffect(load, [staffId]);

    const toggle = id =>
        setMine(prev =>
            prev.includes(id)
                ? prev.filter(x => x !== id)
                : [...prev, id]
        );

    const save = async () => {
        setBusy(true);

        try {
            const current = mine;
            await api.post(`/staff-services/${staffId}/services`, {
                serviceIds: current
            });

            // remove any previously assigned services that were unchecked
            const before = await api
                .get(`/staff-services/${staffId}/services`)
                .then(r => r.data.map(s => s.id));

            for (const id of before) {
                if (!current.includes(id)) {
                    await api.delete(
                        `/staff-services/${staffId}/services/${id}`
                    );
                }
            }

            toast('Services updated', 'success');
            onDone();
        } catch (e) {
            toast(
                e.response?.data?.message ||
                    'Unable to update services',
                'error'
            );
        } finally {
            setBusy(false);
        }
    };

    return (
        <div>
            <div className="max-h-72 space-y-1 overflow-auto">
                {all.map(s => (
                    <label
                        key={s.id}
                        className="flex items-center justify-between rounded-xl border px-4 py-3"
                    >
                        <span>
                            <span className="block font-medium">
                                {s.name}
                            </span>

                            <span className="text-xs text-zinc-400">
                                {s.category} · {s.duration_minutes} min · ₱
                                {s.price}
                            </span>
                        </span>

                        <input
                            type="checkbox"
                            className="w-5"
                            checked={mine.includes(s.id)}
                            onChange={() => toggle(s.id)}
                        />
                    </label>
                ))}
            </div>

            <div className="mt-5 flex justify-end gap-3">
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
                    onClick={save}
                >
                    {busy ? 'Saving…' : 'Save services'}
                </button>
            </div>
        </div>
    );
}

export default function Staff() {
    const { toast } = useToast();
    const [users, setUsers] = useState([]);
    const [staff, setStaff] = useState([]);
    const [ratings, setRatings] = useState({});
    const [query, setQuery] = useState('');
    const [modal, setModal] = useState(null);
    const [svc, setSvc] = useState(null);
    const [reviewing, setReviewing] = useState(null);

    const load = () => {
        api.get('/users')
            .then(r =>
                setUsers(
                    r.data.filter(
                        u => u.role === 'STAFF' || u.role === 'MANAGER'
                    )
                )
            )
            .catch(() => setUsers([]));

        api.get('/staff').catch(() => setStaff([]));

        api.get('/reviews/summary')
            .then(r =>
                setRatings(
                    Object.fromEntries(
                        r.data.map(x => [x.staff_id, x])
                    )
                )
            )
            .catch(() => {});
    };

    useEffect(load, []);

    const profileById = useMemo(
        () =>
            Object.fromEntries(
                staff.map(s => [s.user_id, s])
            ),
        [staff]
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
                    ? 'Staff deactivated'
                    : 'Staff activated',
                'success'
            );
            load();
        } catch (e) {
            toast(
                e.response?.data?.message ||
                    'Unable to update staff',
                'error'
            );
        }
    };

    return (
        <>
            <PageHeader
                kicker="Management"
                title="Staff"
                actionLabel="+ Add staff"
                action={() => setModal('new')}
            />

            <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
                <SearchBar
                    query={query}
                    setQuery={setQuery}
                    count={filtered.length}
                    placeholder="Search staff…"
                />

                <div className="overflow-auto">
                    <table>
                        <thead>
                            <tr>
                                <th>Name</th>
                                <th>Email</th>
                                <th>Job title</th>
                                <th>Rating</th>
                                <th>Code</th>
                                <th>Bookable</th>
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

                                    <td>
                                        {r.profile?.job_title || '—'}
                                    </td>

                                    <td>
                                        {ratings[r.profile?.id]?.review_count ? (
                                            <span className="whitespace-nowrap">
                                                <span className="text-[#c9a227]">
                                                    ★
                                                </span>{' '}
                                                {Number(
                                                    ratings[
                                                        r.profile.id
                                                    ].avg_rating
                                                ).toFixed(1)}{' '}
                                                <span className="text-xs text-zinc-400">
                                                    (
                                                    {
                                                        ratings[r.profile.id]
                                                            .review_count
                                                    }
                                                    )
                                                </span>
                                            </span>
                                        ) : (
                                            <span className="text-zinc-300">
                                                —
                                            </span>
                                        )}
                                    </td>

                                    <td>{r.profile?.employee_code || '—'}</td>

                                    <td>
                                        {r.profile?.is_bookable
                                            ? 'Yes'
                                            : 'No'}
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
                                                    setSvc(r)
                                                }
                                            >
                                                Services
                                            </button>

                                            <button
                                                className="text-[#9a7510] hover:underline"
                                                onClick={() =>
                                                    setReviewing(r)
                                                }
                                            >
                                                Reviews
                                            </button>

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
                            No staff to display.
                        </p>
                    )}
                </div>
            </div>

            {modal && (
                <Modal
                    title={
                        modal === 'new'
                            ? 'New staff'
                            : `Edit ${modal.first_name}`
                    }
                    onClose={() => setModal(null)}
                >
                    <StaffForm
                        user={
                            modal === 'new' ? null : modal
                        }
                        onDone={() => {
                            setModal(null);
                            load();
                        }}
                    />
                </Modal>
            )}

            {svc && (
                <Modal
                    title={`Services · ${svc.first_name} ${svc.last_name}`}
                    onClose={() => setSvc(null)}
                    wide
                >
                    <ServicesForm
                        staffId={svc.profile?.id}
                        onDone={() => setSvc(null)}
                    />
                </Modal>
            )}

            {reviewing && (
                <StaffReviews
                    staff={reviewing}
                    onClose={() => setReviewing(null)}
                />
            )}
        </>
    );
}

function StaffReviews({ staff, onClose }) {
    const [d, setD] = useState(null);

    useEffect(() => {
        api.get(`/reviews/staff/${staff.profile?.id}`).then(r =>
            setD(r.data)
        );
    }, [staff]);

    return (
        <Modal
            title={`Reviews · ${staff.first_name} ${staff.last_name}`}
            onClose={onClose}
            wide
        >
            {!d ? (
                <p className="animate-pulse text-zinc-500">Loading…</p>
            ) : (
                <>
                    <p className="mb-4 text-sm text-zinc-500">
                        Average rating{' '}
                        <strong className="text-[#c9a227]">
                            ★ {Number(d.avg_rating).toFixed(1)}
                        </strong>{' '}
                        from {d.review_count} review
                        {d.review_count === 1 ? '' : 's'}
                    </p>

                    <div className="space-y-3">
                        {(d.reviews || []).map(r => (
                            <div
                                key={r.id}
                                className="rounded-xl border p-3"
                            >
                                <div className="flex items-center justify-between">
                                    <span className="text-sm font-medium">
                                        {r.customer_name}
                                    </span>

                                    <span className="text-sm text-[#c9a227]">
                                        {'★'.repeat(r.rating)}
                                        <span className="text-stone-300">
                                            {'★'.repeat(5 - r.rating)}
                                        </span>
                                    </span>
                                </div>

                                <p className="mt-1 text-xs text-zinc-400">
                                    {r.service_name}
                                </p>

                                {r.comment && (
                                    <p className="mt-2 text-sm text-zinc-600">
                                        “{r.comment}”
                                    </p>
                                )}
                            </div>
                        ))}

                        {!(d.reviews || []).length && (
                            <p className="py-6 text-center text-zinc-400">
                                No reviews yet.
                            </p>
                        )}
                    </div>
                </>
            )}
        </Modal>
    );
}
