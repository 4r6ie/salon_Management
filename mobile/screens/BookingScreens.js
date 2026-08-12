import {
    useEffect,
    useState
} from 'react';

import {
    Alert,
    FlatList,
    Text,
    TouchableOpacity
} from 'react-native';

import api from '../services/api';

import {
    DatePicker,
    toISO
} from '../components/DatePicker';

import {
    Button,
    Card,
    styles
} from '../components/UI';

export function Services({ navigation }) {
    const [items, setItems] = useState(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        api
            .get('/services')
            .then(r => setItems(r.data))
            .catch(() => {
                setItems([]);
                setFailed(true);
            });
    }, []);

    return (
        <>
            <Text style={styles.title}>
                Services
            </Text>

            {failed && (
                <Text style={styles.text}>
                    Could not load services. Check your connection
                    and try again.
                </Text>
            )}

            {items === null ? (
                <Text style={styles.text}>Loading…</Text>
            ) : items.length === 0 ? (
                <Text style={styles.text}>
                    No services available yet.
                </Text>
            ) : (
                <FlatList
                    data={items}
                    renderItem={({ item }) => (
                        <TouchableOpacity
                            onPress={() =>
                                navigation.navigate(
                                    'Service Details',
                                    { service: item }
                                )
                            }
                        >
                            <Card>
                                <Text style={styles.text}>
                                    {item.name}
                                </Text>

                                <Text style={styles.text}>
                                    ₱{item.price} · {item.duration_minutes} min
                                </Text>
                            </Card>
                        </TouchableOpacity>
                    )}
                />
            )}
        </>
    );
}

export function ServiceDetails({
    route,
    navigation
}) {
    const { service } = route.params;

    return (
        <>
            <Text style={styles.title}>
                {service.name}
            </Text>

            <Text style={styles.text}>
                {service.description}
            </Text>

            <Text style={styles.text}>
                ₱{service.price} · {service.duration_minutes} minutes
            </Text>

            <Button
                title="Select staff"
                onPress={() =>
                    navigation.navigate(
                        'Select Staff',
                        { service }
                    )
                }
            />
        </>
    );
}

export function SelectStaff({
    route,
    navigation
}) {
    const [staff, setStaff] = useState(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        api
            .get('/staff-services/capable', {
                params: {
                    serviceId: route.params.service.id
                }
            })
            .then(r => setStaff(r.data))
            .catch(() => {
                setStaff([]);
                setFailed(true);
            });
    }, []);

    return (
        <>
            <Text style={styles.title}>
                Select Staff
            </Text>

            {failed && (
                <Text style={styles.text}>
                    Unable to load staff. Pull back and try again.
                </Text>
            )}

            {staff !== null && staff.length === 0 && !failed && (
                <Text style={styles.text}>
                    No staff currently perform this service.
                </Text>
            )}

            {staff === null && (
                <Text style={styles.text}>Loading…</Text>
            )}

            <FlatList
                data={staff || []}
                renderItem={({ item }) => (
                    <TouchableOpacity
                        onPress={() =>
                            navigation.navigate(
                                'Select Date',
                                {
                                    service:
                                        route.params.service,
                                    staff: item
                                }
                            )
                        }
                    >
                        <Card>
                            <Text style={styles.text}>
                                {item.first_name} {item.last_name}
                            </Text>

                            <Text style={styles.text}>
                                {item.job_title}
                            </Text>
                        </Card>
                    </TouchableOpacity>
                )}
            />
        </>
    );
}

export function SelectDate({
    route,
    navigation
}) {
    const first = new Date();

    if (first.getDay() === 0) {
        first.setDate(first.getDate() + 1);
    }

    const [date, setDate] = useState(toISO(first));

    return (
        <>
            <Text style={styles.title}>
                Select Date
            </Text>

            <Text style={styles.text}>
                Pick a day (Sundays and past days are unavailable)
            </Text>

            <DatePicker
                value={date}
                onChange={setDate}
            />

            <Button
                title="View available times"
                onPress={() =>
                    navigation.navigate(
                        'Select Time',
                        {
                            ...route.params,
                            date
                        }
                    )
                }
            />
        </>
    );
}

export function SelectTime({
    route,
    navigation
}) {
    const {
        staff,
        service,
        date
    } = route.params;

    const [slots, setSlots] = useState(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        setSlots(null);
        setFailed(false);

        api
            .get('/appointments/availability', {
                params: {
                    staffId: staff.id,
                    serviceId: service.id,
                    date
                }
            })
            .then(r => setSlots(r.data.slots))
            .catch(() => {
                setSlots([]);
                setFailed(true);
            });
    }, []);

    return (
        <>
            <Text style={styles.title}>
                Select Time
            </Text>

            {failed && (
                <Text style={styles.text}>
                    Could not load available times for this day.
                </Text>
            )}

            {slots === null && (
                <Text style={styles.text}>Loading…</Text>
            )}

            {slots !== null && slots.length === 0 && !failed && (
                <Text style={styles.text}>
                    No open slots for this day. Choose another date
                    or staff member.
                </Text>
            )}

            <FlatList
                data={slots || []}
                numColumns={3}
                renderItem={({ item }) => (
                    <TouchableOpacity
                        style={{ flex: 1 }}
                        onPress={() =>
                            navigation.navigate(
                                'Booking Confirmation',
                                {
                                    ...route.params,
                                    time: item
                                }
                            )
                        }
                    >
                        <Card>
                            <Text style={styles.text}>
                                {item}
                            </Text>
                        </Card>
                    </TouchableOpacity>
                )}
            />
        </>
    );
}

export function Reschedule({
    route,
    navigation
}) {
    const { appointment } = route.params;

    const first = new Date();

    if (first.getDay() === 0) {
        first.setDate(first.getDate() + 1);
    }

    const [date, setDate] = useState(toISO(first));
    const [slots, setSlots] = useState([]);
    const [time, setTime] = useState(null);
    const [failed, setFailed] = useState(false);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setTime(null);
        setFailed(false);
        setLoading(true);

        api
            .get('/appointments/availability', {
                params: {
                    staffId: appointment.staff_id,
                    serviceId: appointment.service_id,
                    date
                }
            })
            .then(r => setSlots(r.data.slots))
            .catch(() => setFailed(true))
            .finally(() => setLoading(false));
    }, [date]);

    const save = async () => {
        try {
            await api.patch(
                `/appointments/${appointment.id}/reschedule`,
                { startsAt: `${date}T${time}:00` }
            );

            Alert.alert(
                'Rescheduled',
                'Your appointment was moved.'
            );

            navigation.goBack();
        } catch (e) {
            Alert.alert(
                'Unable to reschedule',
                e.response?.data?.message ||
                    'Try another time'
            );
        }
    };

    return (
        <>
            <Text style={styles.title}>
                Reschedule Appointment
            </Text>

            <Text style={styles.text}>
                {appointment.service_name} with{' '}
                {appointment.staff_name}
            </Text>

            <Text style={styles.text}>
                Pick a new day (Sundays and past days are unavailable)
            </Text>

            <DatePicker
                value={date}
                onChange={setDate}
            />

            {failed && (
                <Text style={styles.text}>
                    No availability for this day.
                </Text>
            )}

            {loading && (
                <Text style={styles.text}>Loading…</Text>
            )}

            {!loading && !failed && slots.length === 0 && (
                <Text style={styles.text}>
                    No open slots for this day.
                </Text>
            )}

            <FlatList
                data={slots}
                numColumns={3}
                renderItem={({ item }) => (
                    <TouchableOpacity
                        style={{ flex: 1 }}
                        onPress={() => setTime(item)}
                    >
                        <Card
                            style={{
                                backgroundColor:
                                    time === item
                                        ? '#C9A227'
                                        : undefined
                            }}
                        >
                            <Text
                                style={[
                                    styles.text,
                                    time === item && {
                                        color: '#101010',
                                        fontWeight: '700'
                                    }
                                ]}
                            >
                                {item}
                            </Text>
                        </Card>
                    </TouchableOpacity>
                )}
            />

            <Button
                title="Confirm new time"
                disabled={!time}
                onPress={save}
            />
        </>
    );
}

export function Confirm({
    route,
    navigation
}) {
    const p = route.params;

    const book = async () => {
        try {
            await api.post('/appointments', {
                staffId: p.staff.id,
                serviceId: p.service.id,
                startsAt: `${p.date}T${p.time}:00`
            });

            Alert.alert(
                'Booked',
                'Your appointment was created.'
            );

            navigation.popToTop();
        } catch (e) {
            Alert.alert(
                'Unable to book',
                e.response?.data?.message ||
                    'Try another time'
            );
        }
    };

    return (
        <>
            <Text style={styles.title}>
                Confirm Booking
            </Text>

            <Text style={styles.text}>
                {p.service.name} with {p.staff.first_name}
            </Text>

            <Text style={styles.text}>
                {p.date} at {p.time}
            </Text>

            <Button
                title="Confirm appointment"
                onPress={book}
            />
        </>
    );
}