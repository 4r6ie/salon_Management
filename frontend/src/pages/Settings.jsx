import { useEffect, useState } from 'react';
import api from '../services/api';
import { useToast } from '../components/Toast';
import { Field, PageHeader } from '../components/ui';

const WEEKDAYS = [
    ['Sunday', 0],
    ['Monday', 1],
    ['Tuesday', 2],
    ['Wednesday', 3],
    ['Thursday', 4],
    ['Friday', 5],
    ['Saturday', 6]
];

const fmtDate = s =>
    s ? String(s).slice(0, 10) : '';

export default function Settings() {
    const { toast } = useToast();

    const [hours, setHours] = useState({
        open: '09:00',
        close: '18:00',
        slotMinutes: 30,
        closedWeekdays: [0]
    });

    const [policy, setPolicy] = useState({
        cancelLeadMinutes: 120,
        rescheduleLeadMinutes: 120
    });

    const [salon, setSalon] = useState({
        name: '',
        address: '',
        phone: ''
    });

    const [closedDates, setClosedDates] = useState([]);
    const [newClosedDate, setNewClosedDate] = useState('');

    const [staff, setStaff] = useState([]);
    const [leaves, setLeaves] = useState([]);
    const [leave, setLeave] = useState({
        staffId: '',
        startDate: '',
        endDate: '',
        reason: ''
    });

    const [busy, setBusy] = useState(false);

    const loadSettings = () => {
        api.get('/settings')
            .then(r => {
                const s = r.data.business_hours || {};
                setHours({
                    open: s.open || '09:00',
                    close: s.close || '18:00',
                    slotMinutes: s.slotMinutes || 30,
                    closedWeekdays: s.closedWeekdays || [0]
                });
                const p = r.data.booking_policy || {};
                setPolicy({
                    cancelLeadMinutes:
                        p.cancelLeadMinutes ?? 120,
                    rescheduleLeadMinutes:
                        p.rescheduleLeadMinutes ?? 120
                });
                const si = r.data.salon_info || {};
                setSalon({
                    name: si.name || '',
                    address: si.address || '',
                    phone: si.phone || ''
                });
                setClosedDates(r.data.closed_dates || []);
            })
            .catch(() => toast('Unable to load settings', 'error'));
    };

    const loadLeaves = () => {
        api.get('/staff-leaves')
            .then(r => setLeaves(r.data))
            .catch(() => setLeaves([]));
    };

    useEffect(() => {
        loadSettings();
        loadLeaves();
        api.get('/staff')
            .then(r => setStaff(r.data))
            .catch(() => setStaff([]));
    }, []);

    const toggleWeekday = d => {
        setHours(h => ({
            ...h,
            closedWeekdays: h.closedWeekdays.includes(d)
                ? h.closedWeekdays.filter(x => x !== d)
                : [...h.closedWeekdays, d].sort((a, b) => a - b)
        }));
    };

    const saveHours = async e => {
        e.preventDefault();
        setBusy(true);

        try {
            await api.patch('/settings', {
                business_hours: hours
            });

            toast('Business hours saved', 'success');
        } catch (e) {
            toast(
                e.response?.data?.message ||
                    'Unable to save business hours',
                'error'
            );
        } finally {
            setBusy(false);
        }
    };

    const savePolicy = async e => {
        e.preventDefault();
        setBusy(true);

        try {
            await api.patch('/settings', {
                booking_policy: policy
            });

            toast('Booking policy saved', 'success');
        } catch (e) {
            toast(
                e.response?.data?.message ||
                    'Unable to save booking policy',
                'error'
            );
        } finally {
            setBusy(false);
        }
    };

    const saveSalon = async e => {
        e.preventDefault();
        setBusy(true);

        try {
            await api.patch('/settings', { salon_info: salon });
            toast('Salon information saved', 'success');
        } catch (e) {
            toast(
                e.response?.data?.message ||
                    'Unable to save salon information',
                'error'
            );
        } finally {
            setBusy(false);
        }
    };

    const addClosedDate = async () => {
        if (!newClosedDate) return;

        try {
            const next = [...closedDates, newClosedDate].sort();

            await api.patch('/settings', {
                closed_dates: next
            });

            setClosedDates(next);
            setNewClosedDate('');
            toast('Closed date added', 'success');
        } catch (e) {
            toast(
                e.response?.data?.message ||
                    'Unable to add closed date',
                'error'
            );
        }
    };

    const removeClosedDate = async d => {
        try {
            const next = closedDates.filter(x => x !== d);

            await api.patch('/settings', {
                closed_dates: next
            });

            setClosedDates(next);
            toast('Closed date removed', 'success');
        } catch (e) {
            toast(
                e.response?.data?.message ||
                    'Unable to remove closed date',
                'error'
            );
        }
    };

    const addLeave = async e => {
        e.preventDefault();

        if (!leave.staffId || !leave.startDate || !leave.endDate) {
            toast('Fill in staff and dates', 'error');
            return;
        }

        try {
            await api.post('/staff-leaves', {
                staffId: Number(leave.staffId),
                startDate: leave.startDate,
                endDate: leave.endDate,
                reason: leave.reason || null
            });

            toast('Leave added', 'success');
            setLeave({
                staffId: '',
                startDate: '',
                endDate: '',
                reason: ''
            });
            loadLeaves();
        } catch (e) {
            toast(
                e.response?.data?.message ||
                    'Unable to add leave',
                'error'
            );
        }
    };

    const removeLeave = async id => {
        try {
            await api.delete(`/staff-leaves/${id}`);
            toast('Leave removed', 'success');
            loadLeaves();
        } catch (e) {
            toast(
                e.response?.data?.message ||
                    'Unable to remove leave',
                'error'
            );
        }
    };

    return (
        <>
            <PageHeader
                kicker="Configuration"
                title="Settings"
            />

            <div className="grid gap-6 lg:grid-cols-2">
                <section className="rounded-2xl bg-white p-6 shadow-sm">
                    <h3 className="font-serif text-xl">
                        Business hours
                    </h3>

                    <p className="mt-1 text-sm text-zinc-500">
                        Used for appointment availability and booking
                        validation.
                    </p>

                    <form
                        onSubmit={saveHours}
                        className="mt-5 grid gap-3 sm:grid-cols-2"
                    >
                        <Field label="Opening time">
                            <input
                                required
                                type="time"
                                value={hours.open}
                                onChange={e =>
                                    setHours({
                                        ...hours,
                                        open: e.target.value
                                    })
                                }
                            />
                        </Field>

                        <Field label="Closing time">
                            <input
                                required
                                type="time"
                                value={hours.close}
                                onChange={e =>
                                    setHours({
                                        ...hours,
                                        close: e.target.value
                                    })
                                }
                            />
                        </Field>

                        <Field label="Slot length">
                            <select
                                value={hours.slotMinutes}
                                onChange={e =>
                                    setHours({
                                        ...hours,
                                        slotMinutes: Number(
                                            e.target.value
                                        )
                                    })
                                }
                            >
                                {[15, 20, 30, 45, 60, 90, 120].map(
                                    m => (
                                        <option
                                            key={m}
                                            value={m}
                                        >
                                            {m} minutes
                                        </option>
                                    )
                                )}
                            </select>
                        </Field>

                        <Field label="Closed days">
                            <div className="flex flex-wrap gap-2">
                                {WEEKDAYS.map(([label, d]) => (
                                    <button
                                        type="button"
                                        key={d}
                                        onClick={() =>
                                            toggleWeekday(d)
                                        }
                                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                                            hours.closedWeekdays.includes(
                                                d
                                            )
                                                ? 'bg-[#c9a227] text-black'
                                                : 'bg-stone-100 text-zinc-600'
                                        }`}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>
                        </Field>

                        <div className="mt-2 sm:col-span-2">
                            <button
                                disabled={busy}
                                className="bg-[#c9a227] text-black"
                            >
                                {busy ? 'Saving…' : 'Save hours'}
                            </button>
                        </div>
                    </form>
                </section>

                <section className="rounded-2xl bg-white p-6 shadow-sm">
                    <h3 className="font-serif text-xl">
                        Closed dates
                    </h3>

                    <p className="mt-1 text-sm text-zinc-500">
                        Holidays and one-off closures. Appointments
                        cannot be booked on these days.
                    </p>

                    <div className="mt-5 flex flex-wrap gap-2">
                        {closedDates.map(d => (
                            <span
                                key={d}
                                className="flex items-center gap-2 rounded-full bg-stone-100 px-3 py-1 text-sm"
                            >
                                {fmtDate(d)}

                                <button
                                    type="button"
                                    onClick={() =>
                                        removeClosedDate(d)
                                    }
                                    className="text-zinc-400 hover:text-red-600"
                                >
                                    ✕
                                </button>
                            </span>
                        ))}

                        {!closedDates.length && (
                            <p className="text-sm text-zinc-400">
                                No closed dates set.
                            </p>
                        )}
                    </div>

                    <div className="mt-5 flex items-center gap-3">
                        <input
                            type="date"
                            value={newClosedDate}
                            onChange={e =>
                                setNewClosedDate(e.target.value)
                            }
                        />

                        <button
                            type="button"
                            onClick={addClosedDate}
                            className="border px-4 py-2 text-sm font-semibold"
                        >
                            + Add
                        </button>
                    </div>
                </section>

                <section className="rounded-2xl bg-white p-6 shadow-sm">
                    <h3 className="font-serif text-xl">
                        Cancellation policy
                    </h3>

                    <p className="mt-1 text-sm text-zinc-500">
                        Customers must cancel or reschedule at least this
                        long before the appointment. Staff and managers are
                        exempt.
                    </p>

                    <form
                        onSubmit={savePolicy}
                        className="mt-5 grid gap-3 sm:grid-cols-2"
                    >
                        <Field label="Cancellation notice (minutes)">
                            <input
                                required
                                type="number"
                                min="0"
                                max="10080"
                                step="15"
                                value={
                                    policy.cancelLeadMinutes
                                }
                                onChange={e =>
                                    setPolicy({
                                        ...policy,
                                        cancelLeadMinutes:
                                            Number(
                                                e.target.value
                                            )
                                    })
                                }
                            />
                        </Field>

                        <Field label="Reschedule notice (minutes)">
                            <input
                                required
                                type="number"
                                min="0"
                                max="10080"
                                step="15"
                                value={
                                    policy.rescheduleLeadMinutes
                                }
                                onChange={e =>
                                    setPolicy({
                                        ...policy,
                                        rescheduleLeadMinutes:
                                            Number(
                                                e.target.value
                                            )
                                    })
                                }
                            />
                        </Field>

                        <p className="text-xs text-zinc-400 sm:col-span-2">
                            120 minutes = 2 hours · 1440 = 1 day · 2880 =
                            2 days
                        </p>

                        <div className="sm:col-span-2">
                            <button
                                disabled={busy}
                                className="bg-[#c9a227] text-black"
                            >
                                {busy ? 'Saving…' : 'Save policy'}
                            </button>
                        </div>
                    </form>
                </section>

                <section className="rounded-2xl bg-white p-6 shadow-sm">
                    <h3 className="font-serif text-xl">
                        Salon information
                    </h3>

                    <p className="mt-1 text-sm text-zinc-500">
                        Shown on printed receipts. Keep it accurate so
                        customers can reach you.
                    </p>

                    <form
                        onSubmit={saveSalon}
                        className="mt-5 grid gap-3 sm:grid-cols-2"
                    >
                        <Field label="Salon name" wide>
                            <input
                                required
                                value={salon.name}
                                onChange={e =>
                                    setSalon({
                                        ...salon,
                                        name: e.target.value
                                    })
                                }
                            />
                        </Field>

                        <Field label="Address" wide>
                            <input
                                value={salon.address}
                                onChange={e =>
                                    setSalon({
                                        ...salon,
                                        address:
                                            e.target.value
                                    })
                                }
                            />
                        </Field>

                        <Field label="Phone">
                            <input
                                value={salon.phone}
                                onChange={e =>
                                    setSalon({
                                        ...salon,
                                        phone: e.target.value
                                    })
                                }
                            />
                        </Field>

                        <div className="flex items-end sm:col-span-2">
                            <button
                                disabled={busy}
                                className="bg-[#c9a227] text-black"
                            >
                                {busy ? 'Saving…' : 'Save info'}
                            </button>
                        </div>
                    </form>
                </section>
            </div>

            <section className="mt-6 rounded-2xl bg-white p-6 shadow-sm">
                <h3 className="font-serif text-xl">
                    Staff leave
                </h3>

                <p className="mt-1 text-sm text-zinc-500">
                    Staff on leave are excluded from availability and
                    cannot be booked.
                </p>

                <form
                    onSubmit={addLeave}
                    className="mt-5 grid gap-3 sm:grid-cols-4"
                >
                    <Field label="Staff">
                        <select
                            required
                            value={leave.staffId}
                            onChange={e =>
                                setLeave({
                                    ...leave,
                                    staffId: e.target.value
                                })
                            }
                        >
                            <option value="">
                                Select staff…
                            </option>

                            {staff.map(s => (
                                <option key={s.id} value={s.id}>
                                    {s.first_name} {s.last_name}
                                </option>
                            ))}
                        </select>
                    </Field>

                    <Field label="From">
                        <input
                            required
                            type="date"
                            value={leave.startDate}
                            onChange={e =>
                                setLeave({
                                    ...leave,
                                    startDate: e.target.value
                                })
                            }
                        />
                    </Field>

                    <Field label="To">
                        <input
                            required
                            type="date"
                            value={leave.endDate}
                            onChange={e =>
                                setLeave({
                                    ...leave,
                                    endDate: e.target.value
                                })
                            }
                        />
                    </Field>

                    <Field label="Reason">
                        <input
                            value={leave.reason}
                            onChange={e =>
                                setLeave({
                                    ...leave,
                                    reason: e.target.value
                                })
                            }
                        />
                    </Field>

                    <div className="sm:col-span-4">
                        <button className="bg-[#c9a227] text-black">
                            + Add leave
                        </button>
                    </div>
                </form>

                <div className="mt-5 overflow-auto">
                    <table>
                        <thead>
                            <tr>
                                <th>Staff</th>
                                <th>From</th>
                                <th>To</th>
                                <th>Reason</th>
                                <th>Actions</th>
                            </tr>
                        </thead>

                        <tbody>
                            {leaves.map(l => (
                                <tr
                                    className="hover:bg-stone-50"
                                    key={l.id}
                                >
                                    <td className="font-medium">
                                        {l.staff_name}
                                    </td>

                                    <td>{fmtDate(l.start_date)}</td>

                                    <td>{fmtDate(l.end_date)}</td>

                                    <td className="text-zinc-500">
                                        {l.reason || '—'}
                                    </td>

                                    <td>
                                        <button
                                            onClick={() =>
                                                removeLeave(l.id)
                                            }
                                            className="text-sm text-red-600 hover:underline"
                                        >
                                            Remove
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    {!leaves.length && (
                        <p className="p-6 text-center text-zinc-400">
                            No leave recorded.
                        </p>
                    )}
                </div>
            </section>
        </>
    );
}
