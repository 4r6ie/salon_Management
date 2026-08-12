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
    Button,
    Card,
    styles
} from '../components/UI';

export function Services({ navigation }) {
    const [items, setItems] = useState([]);

    useEffect(() => {
        api
            .get('/services')
            .then(r => setItems(r.data));
    }, []);

    return (
        <>
            <Text style={styles.title}>
                Services
            </Text>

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
    const [staff, setStaff] = useState([]);

    useEffect(() => {
        api
            .get('/staff')
            .then(r => setStaff(r.data));
    }, []);

    return (
        <>
            <Text style={styles.title}>
                Select Staff
            </Text>

            <FlatList
                data={staff}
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
    const d = new Date();
    const date =
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    return (
        <>
            <Text style={styles.title}>
                Select Date
            </Text>

            <Text style={styles.text}>
                Booking date: {date}
            </Text>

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

    const [slots, setSlots] = useState([]);

    useEffect(() => {
        api
            .get('/appointments/availability', {
                params: {
                    staffId: staff.id,
                    serviceId: service.id,
                    date
                }
            })
            .then(r => setSlots(r.data.slots))
            .catch(() =>
                Alert.alert(
                    'No availability',
                    'Please choose another date or staff member.'
                )
            );
    }, []);

    return (
        <>
            <Text style={styles.title}>
                Select Time
            </Text>

            <FlatList
                data={slots}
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