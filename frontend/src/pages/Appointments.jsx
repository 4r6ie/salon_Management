import { useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import {
    Badge,
    Field,
    Modal,
    PageHeader,
    SearchBar,
    fmtDateTime
} from '../components/ui';
import { useToast } from '../components/Toast';

const statuses = [
    'ALL',
    'PENDING',
    'CONFIRMED',
    'IN_PROGRESS',
    'COMPLETED',
    'CANCELLED',
    'NO_SHOW'
];

const slots = [];

for (let h = 9; h < 18; h++) {
    for (const m of [0, 30]) {
        if (h === 17 && m === 30) continue;
        slots.push(
            `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
        );
    }
}

const transitions = {
    PENDING: [
        ['CONFIRMED', 'Confirm'],
        ['CANCELLED', 'Cancel']
    ],
    CONFIRMED: [
        ['IN_PROGRESS', 'Start'],
        ['NO_SHOW', 'No-show'],
        ['CANCELLED', 'Cancel']
    ],
    IN_PROGRESS: [
        ['COMPLETED', 'Complete'],
        ['CANCELLED', 'Cancel']
    ],
    COMPLETED: [],
    CANCELLED: [],
    NO_SHOW: []
};

function AppointmentForm({ user, onDone }) {
    const { toast } = useToast();
    const isCustomer = user?.role === 'CUSTOMER';
    const [customers, setCustomers] = useState([]);
    const [services, setServices] = useState([]);
    const [staff, setStaff] = useState([]);
    const [data, setData] = useState({
        customerId: '',
        serviceId: '',
        staffId: '',
        date: '',
        time: '',
        customerNotes: ''
    });

    const [busy, setBusy] = useState(false);

    useEffect(() => {
        if (!isCustomer) {
            api.get('/customers').then(r =>
                setCustomers(r.data)
            ).catch(() => setCustomers([]));
        }
        api.get('/services').then(r =>
            setServices(r.data.filter(s => s.is_active))
        ).catch(() => setServices([]));
    }, [isCustomer]);

    useEffect(() => {
        if (!data.serviceId) {
            setStaff([]);
            return;
        }

        api.get(
            `/staff-services/capable?serviceId=${data.serviceId}`
        ).then(r => {
            setStaff(r.data);
            setData(d =>
                r.data.some(s => s.id === Number(d.staffId))
                    ? d
                    : { ...d, staffId: '' }
            );
        }).catch(() => setStaff([]));
    }, [data.serviceId]);

    const save = async e => {
        e.preventDefault();
        setBusy(true);

        try {
            const payload = {
                staffId: Number(data.staffId),
                serviceId: Number(data.serviceId),
                startsAt: `${data.date}T${data.time}:00`,
                customerNotes: data.customerNotes || undefined
            };

            if (!isCustomer && data.customerId) {
                payload.customerId = Number(data.customerId);
            }

            await api.post('/appointments', payload);

            toast('Appointment booked', 'success');
            onDone();
        } catch (e) {
            toast(
                e.response?.data?.message ||
                    'Unable to create appointment',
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
            {!isCustomer && (
                <Field label="Customer">
                    <select
                        required
                        value={data.customerId}
                        onChange={e =>
                            setData({
                                ...data,
                                customerId: e.target.value
                            })
                        }
                    >
                        <option value="">Select customer…</option>

                        {customers.map(c => (
                            <option key={c.id} value={c.id}>
                                {c.first_name} {c.last_name}
                            </option>
                        ))}
                    </select>
                </Field>
            )}

            <Field label="Service">
                <select
                    required
                    value={data.serviceId}
                    onChange={e =>
                        setData({
                            ...data,
                            serviceId: e.target.value
                        })
                    }
                >
                    <option value="">Select service…</option>

                    {services.map(s => (
                        <option key={s.id} value={s.id}>
                            {s.name} · {s.duration_minutes} min
                        </option>
                    ))}
                </select>
            </Field>

            <Field label="Staff">
                <select
                    required
                    value={data.staffId}
                    disabled={!data.serviceId}
                    onChange={e =>
                        setData({
                            ...data,
                            staffId: e.target.value
                        })
                    }
                >
                    <option value="">
                        {data.serviceId
                            ? 'Select staff…'
                            : 'Choose a service first'}
                    </option>

                    {staff.map(s => (
                        <option key={s.id} value={s.id}>
                            {s.first_name} {s.last_name} · {s.job_title}
                        </option>
                    ))}
                </select>
            </Field>

            <Field label="Date">
                <input
                    required
                    type="date"
                    value={data.date}
                    onChange={e =>
                        setData({ ...data, date: e.target.value })
                    }
                />
            </Field>

            <Field label="Time">
                <select
                    required
                    value={data.time}
                    onChange={e =>
                        setData({ ...data, time: e.target.value })
                    }
                >
                    <option value="">Select time…</option>

                    {slots.map(s => (
                        <option key={s} value={s}>
                            {s}
                        </option>
                    ))}
                </select>
            </Field>

            <Field label="Notes" wide>
                <textarea
                    rows={2}
                    value={data.customerNotes}
                    onChange={e =>
                        setData({
                            ...data,
                            customerNotes: e.target.value
                        })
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
                    {busy ? 'Saving…' : 'Book appointment'}
                </button>
            </div>
        </form>
    );
}

function RescheduleForm({ apt, onDone }) {
    const { toast } = useToast();
    const startDate = new Date(apt.starts_at);

    const pad = n => String(n).padStart(2, '0');

    const [date, setDate] = useState(
        isNaN(startDate.getTime())
            ? ''
            : `${startDate.getFullYear()}-${pad(
                  startDate.getMonth() + 1
              )}-${pad(startDate.getDate())}`
    );

    const [time, setTime] = useState(
        isNaN(startDate.getTime())
            ? ''
            : `${pad(startDate.getHours())}:${pad(
                  startDate.getMinutes()
              )}`
    );

    const [busy, setBusy] = useState(false);

    const save = async e => {
        e.preventDefault();
        setBusy(true);

        try {
            await api.patch(
                `/appointments/${apt.id}/reschedule`,
                { startsAt: `${date}T${time}:00` }
            );

            toast('Appointment rescheduled', 'success');
            onDone();
        } catch (e) {
            toast(
                e.response?.data?.message ||
                    'Unable to reschedule',
                'error'
            );
        } finally {
            setBusy(false);
        }
    };

    return (
        <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
            <Field label="New date">
                <input
                    required
                    type="date"
                    value={date}
                    onChange={e => setDate(e.target.value)}
                />
            </Field>

            <Field label="New time">
                <select
                    required
                    value={time}
                    onChange={e => setTime(e.target.value)}
                >
                    {slots.map(s => (
                        <option key={s} value={s}>
                            {s}
                        </option>
                    ))}
                </select>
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
                    {busy ? 'Saving…' : 'Reschedule'}
                </button>
            </div>
        </form>
    );
}

function ReviewForm({ apt, onDone }) {
    const { toast } = useToast();
    const [rating, setRating] = useState(5);
    const [hovered, setHovered] = useState(0);
    const [comment, setComment] = useState('');
    const [busy, setBusy] = useState(false);

    const save = async e => {
        e.preventDefault();
        setBusy(true);

        try {
            await api.post('/reviews', {
                appointmentId: Number(apt.id),
                rating,
                comment: comment || undefined
            });

            toast('Thank you for your feedback!', 'success');
            onDone();
        } catch (e) {
            toast(
                e.response?.data?.message ||
                    'Unable to submit review',
                'error'
            );
        } finally {
            setBusy(false);
        }
    };

    return (
        <form onSubmit={save} className="grid gap-4">
            <p className="text-sm text-zinc-500">
                How was your <strong>{apt.service_name}</strong>{' '}
                session with{' '}
                <strong>{apt.staff_name}</strong>?
            </p>

            <div className="flex justify-center gap-1">
                {[1, 2, 3, 4, 5].map(n => (
                    <button
                        key={n}
                        type="button"
                        onMouseEnter={() => setHovered(n)}
                        onMouseLeave={() => setHovered(0)}
                        onClick={() => setRating(n)}
                        className={`text-3xl transition-colors ${
                            n <= (hovered || rating)
                                ? 'text-[#c9a227]'
                                : 'text-stone-300'
                        }`}
                        aria-label={`${n} star${n > 1 ? 's' : ''}`}
                    >
                        ★
                    </button>
                ))}
            </div>

            <Field label="Comment (optional)" wide>
                <textarea
                    rows={3}
                    maxLength={1000}
                    placeholder="Tell us about your experience…"
                    value={comment}
                    onChange={e =>
                        setComment(e.target.value)
                    }
                />
            </Field>

            <div className="flex justify-end gap-3">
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
                    {busy ? 'Sending…' : 'Submit review'}
                </button>
            </div>
        </form>
    );
}

export default function Appointments({ user }) {
    const { toast } = useToast();
    const isCustomer = user?.role === 'CUSTOMER';
    const [rows, setRows] = useState([]);
    const [query, setQuery] = useState('');
    const [status, setStatus] = useState('ALL');
    const [modal, setModal] = useState(null);
    const [resched, setResched] = useState(null);
    const [reviewing, setReviewing] = useState(null);
    const [ratedIds, setRatedIds] = useState(() => new Set());
    const [policy, setPolicy] = useState(null);

    const load = () => {
        api.get('/appointments')
            .then(r => setRows(r.data))
            .catch(() => setRows([]));

        if (user?.role === 'CUSTOMER') {
            api.get('/reviews/mine')
                .then(r =>
                    setRatedIds(
                        new Set(
                            (Array.isArray(r.data)
                                ? r.data
                                : []
                            ).map(x => x.appointment_id)
                        )
                    )
                )
                .catch(() => {});

            api.get('/settings')
                .then(r => setPolicy(r.data.booking_policy || null))
                .catch(() => {});
        }
    };

    useEffect(load, []);

    const filtered = useMemo(
        () =>
            rows.filter(r => {
                const matchStatus =
                    status === 'ALL' || r.status === status;

                const matchQuery = JSON.stringify(r)
                    .toLowerCase()
                    .includes(query.toLowerCase());

                return matchStatus && matchQuery;
            }),
        [rows, status, query]
    );

    const setStatusOf = async (r, next) => {
        try {
            let cancellationReason = null;

            if (next === 'CANCELLED') {
                cancellationReason =
                    window.prompt(
                        'Reason for cancellation (optional):'
                    ) || null;
            }

            await api.patch(`/appointments/${r.id}/status`, {
                status: next,
                cancellationReason
            });

            toast(`Marked ${next}`, 'success');
            load();
        } catch (e) {
            toast(
                e.response?.data?.message ||
                    'Unable to update appointment',
                'error'
            );
        }
    };

    return (
        <>
            <PageHeader
                kicker={isCustomer ? 'My Bookings' : 'Management'}
                title={isCustomer ? 'My Appointments' : 'Appointments'}
                actionLabel="+ New appointment"
                action={() => setModal(true)}
            />

            {isCustomer && policy && (
                <p className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
                    Please note: cancellations and reschedules must be made at
                    least{' '}
                    {policy.cancelLeadMinutes % 60 === 0
                        ? `${policy.cancelLeadMinutes / 60} hour${policy.cancelLeadMinutes >= 120 ? 's' : ''}`
                        : `${policy.cancelLeadMinutes} minutes`}{' '}
                    before the scheduled time. For last-minute changes, please
                    call the salon.
                </p>
            )}

            <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
                <div className="flex flex-col gap-3 border-b p-4 md:flex-row md:items-center md:justify-between">
                    <input
                        className="max-w-xs bg-stone-50"
                        placeholder="Search appointments…"
                        value={query}
                        onChange={e => setQuery(e.target.value)}
                    />

                    <div className="flex flex-wrap gap-2">
                        {statuses.map(s => (
                            <button
                                key={s}
                                onClick={() => setStatus(s)}
                                className={`rounded-full px-3 py-1 text-xs ${
                                    status === s
                                        ? 'bg-[#181817] text-white'
                                        : 'bg-stone-100 text-zinc-600'
                                }`}
                            >
                                {s}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="overflow-auto">
                    <table>
                        <thead>
                            <tr>
                                <th>Date & time</th>
                                <th>Customer</th>
                                <th>Service</th>
                                <th>Staff</th>
                                <th>Status</th>
                                <th>Actions</th>
                            </tr>
                        </thead>

                        <tbody>
                            {filtered.map(r => {
                                const allowedTransitions = isCustomer
                                    ? (['PENDING', 'CONFIRMED', 'IN_PROGRESS'].includes(r.status) ? [['CANCELLED', 'Cancel']] : [])
                                    : (transitions[r.status] || []);

                                return (
                                <tr
                                    className="hover:bg-stone-50"
                                    key={r.id}
                                >
                                    <td className="font-medium">
                                        {fmtDateTime(r.starts_at)}
                                    </td>

                                    <td>{r.customer_name}</td>

                                    <td>{r.service_name}</td>

                                    <td>{r.staff_name}</td>

                                    <td>
                                        <Badge>{r.status}</Badge>
                                    </td>

                                    <td>
                                        <div className="flex flex-wrap gap-2 text-sm">
                                            {allowedTransitions.map(
                                                ([next, label]) => (
                                                    <button
                                                        key={next}
                                                        className="rounded-lg bg-stone-100 px-2.5 py-1 text-xs hover:bg-[#c9a227]"
                                                        onClick={() =>
                                                            setStatusOf(
                                                                r,
                                                                next
                                                            )
                                                        }
                                                    >
                                                        {label}
                                                    </button>
                                                )
                                            )}

                                            {['PENDING', 'CONFIRMED'].includes(
                                                r.status
                                            ) && (
                                                <button
                                                    className="rounded-lg bg-stone-100 px-2.5 py-1 text-xs hover:bg-[#c9a227]"
                                                    onClick={() =>
                                                        setResched(r)
                                                    }
                                                >
                                                    Reschedule
                                                </button>
                                            )}

                                            {isCustomer &&
                                                r.status ===
                                                    'COMPLETED' &&
                                                !ratedIds.has(
                                                    r.id
                                                ) && (
                                                    <button
                                                        className="rounded-lg bg-stone-100 px-2.5 py-1 text-xs hover:bg-[#c9a227]"
                                                        onClick={() =>
                                                            setReviewing(
                                                                r
                                                            )
                                                        }
                                                    >
                                                        Rate
                                                    </button>
                                                )}

                                            {isCustomer &&
                                                ratedIds.has(r.id) && (
                                                    <span className="text-xs text-emerald-700">
                                                        ★ Rated
                                                    </span>
                                                )}
                                        </div>
                                    </td>
                                </tr>
                                );
                            })}
                        </tbody>
                    </table>

                    {!filtered.length && (
                        <p className="p-8 text-center text-zinc-400">
                            No appointments to display.
                        </p>
                    )}
                </div>
            </div>

            {modal && (
                <Modal
                    title="New appointment"
                    onClose={() => setModal(false)}
                    wide
                >
                    <AppointmentForm
                        user={user}
                        onDone={() => {
                            setModal(false);
                            load();
                        }}
                    />
                </Modal>
            )}

            {resched && (
                <Modal
                    title="Reschedule appointment"
                    onClose={() => setResched(null)}
                >
                    <RescheduleForm
                        apt={resched}
                        onDone={() => {
                            setResched(null);
                            load();
                        }}
                    />
                </Modal>
            )}

            {reviewing && (
                <Modal
                    title="Rate your experience"
                    onClose={() => setReviewing(null)}
                >
                    <ReviewForm
                        apt={reviewing}
                        onDone={() => {
                            setReviewing(null);
                            load();
                        }}
                    />
                </Modal>
            )}
        </>
    );
}
