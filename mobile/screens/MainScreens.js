import {
    useCallback,
    useContext,
    useEffect,
    useState
} from 'react';

import {
    Alert,
    FlatList,
    Image,
    Text,
    TouchableOpacity
} from 'react-native';

import { useFocusEffect } from '@react-navigation/native';

import api from '../services/api';

import { AuthContext } from '../context/AuthContext';
import { useDashboard } from '../context/DashboardContext';

import {
    Button,
    Card,
    Field,
    styles
} from '../components/UI';

const STATUS_COLORS = {
    PENDING: '#C9A227',
    CONFIRMED: '#4a9de0',
    IN_PROGRESS: '#4caf50',
    COMPLETED: '#888',
    CANCELLED: '#e05252',
    NO_SHOW: '#e05252'
};

const canCancel = s =>
    ['PENDING', 'CONFIRMED', 'IN_PROGRESS'].includes(s);

const canReschedule = s =>
    ['PENDING', 'CONFIRMED'].includes(s);

const prettyDate = value =>
    new Date(value).toLocaleString();

export function Home({ navigation }) {
    const { dashboardData, loading, error, refreshDashboard } = useDashboard();

    return (
        <>
            <Image
                source={require('../assets/logo.png')}
                style={{
                    width: 120,
                    height: 120,
                    alignSelf: 'center',
                    borderRadius: 60,
                    marginBottom: 16
                }}
            />

            <Text
                style={[
                    styles.title,
                    { textAlign: 'center' }
                ]}
            >
                NAM SALON STUDIO
            </Text>

            {loading ? (
                <Text style={styles.text}>Loading…</Text>
            ) : error ? (
                <Text style={[styles.text, { color: '#e05252' }]}>{error}</Text>
            ) : (
                <>
                    <Text style={styles.text}>
                        {dashboardData?.greeting || 'Beauty, on your schedule.'}
                    </Text>

                    {dashboardData?.stats && (
                        <Card style={{ marginVertical: 12 }}>
                            <Text style={[styles.text, { fontWeight: '700' }]}>
                                Your Stats
                            </Text>
                            {dashboardData.stats.totalAppointments !== undefined && (
                                <Text style={styles.text}>
                                    Total Appointments: {dashboardData.stats.totalAppointments}
                                </Text>
                            )}
                            {dashboardData.stats.completedAppointments !== undefined && (
                                <Text style={styles.text}>
                                    Completed: {dashboardData.stats.completedAppointments}
                                </Text>
                            )}
                            {dashboardData.stats.totalSpent !== undefined && (
                                <Text style={styles.text}>
                                    Total Spent: ₱{dashboardData.stats.totalSpent.toFixed(2)}
                                </Text>
                            )}
                        </Card>
                    )}

                    {dashboardData?.upcomingAppointments && dashboardData.upcomingAppointments.length > 0 && (
                        <>
                            <Text style={[styles.text, { fontWeight: '700', marginTop: 16 }]}>
                                Upcoming Appointments
                            </Text>
                            <FlatList
                                data={dashboardData.upcomingAppointments.slice(0, 3)}
                                renderItem={({ item }) => (
                                    <TouchableOpacity
                                        onPress={() =>
                                            navigation.navigate(
                                                'Appointment Details',
                                                { id: item.id }
                                            )
                                        }
                                    >
                                        <Card>
                                            <Text style={styles.text}>
                                                {item.service_name} ·{' '}
                                                <Text
                                                    style={{
                                                        color:
                                                            STATUS_COLORS[
                                                                item.status
                                                            ] || '#ddd'
                                                    }}
                                                >
                                                    {item.status}
                                                </Text>
                                            </Text>

                                            <Text style={styles.text}>
                                                {item.staff_name} ·{' '}
                                                {prettyDate(item.starts_at)}
                                            </Text>
                                        </Card>
                                    </TouchableOpacity>
                                )}
                            />
                        </>
                    )}

                    {dashboardData?.upcomingAppointments && dashboardData.upcomingAppointments.length === 0 && (
                        <Text style={styles.text}>
                            No upcoming appointments.
                        </Text>
                    )}
                </>
            )}

            <Button
                title="Book an appointment"
                onPress={() =>
                    navigation.navigate('Services')
                }
            />
        </>
    );
}

export function Appointments({ navigation }) {
    const { dashboardData, loading: dashboardLoading, refreshDashboard } = useDashboard();
    const [items, setItems] = useState(null);
    const [failed, setFailed] = useState(false);

    useFocusEffect(
        useCallback(() => {
            if (dashboardData?.upcomingAppointments !== undefined) {
                setItems(dashboardData.upcomingAppointments);
                setFailed(false);
                return;
            }

            let active = true;

            setFailed(false);

            api
                .get('/appointments')
                .then(r => {
                    if (active) setItems(r.data.rows || r.data || []);
                })
                .catch(() => {
                    if (active) {
                        setItems([]);
                        setFailed(true);
                    }
                });

            return () => {
                active = false;
            };
        }, [dashboardData])
    );

    const cancel = item => {
        Alert.alert(
            'Cancel appointment',
            `Cancel ${item.service_name} on ${prettyDate(item.starts_at)}?`,
            [
                { text: 'Keep', style: 'cancel' },
                {
                    text: 'Cancel it',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            await api.patch(
                                `/appointments/${item.id}/status`,
                                { status: 'CANCELLED' }
                            );

                            setItems(
                                items.map(a =>
                                    a.id === item.id
                                        ? { ...a, status: 'CANCELLED' }
                                        : a
                                )
                            );
                            refreshDashboard();
                        } catch (e) {
                            Alert.alert(
                                'Unable to cancel',
                                e.response?.data?.message ||
                                    'Please try again'
                            );
                        }
                    }
                }
            ]
        );
    };

    return (
        <>
            <Text style={styles.title}>
                My Appointments
            </Text>

            {failed && (
                <Text style={styles.text}>
                    Could not load your appointments. Pull back and
                    try again.
                </Text>
            )}

            {items === null && (
                <Text style={styles.text}>Loading…</Text>
            )}

            {items !== null && items.length === 0 && !failed && (
                <Text style={styles.text}>
                    You have no appointments yet.
                </Text>
            )}

            <FlatList
                data={items || []}
                renderItem={({ item }) => (
                    <TouchableOpacity
                        onPress={() =>
                            navigation.navigate(
                                'Appointment Details',
                                { id: item.id }
                            )
                        }
                    >
                        <Card>
                            <Text style={styles.text}>
                                {item.service_name} ·{' '}
                                <Text
                                    style={{
                                        color:
                                            STATUS_COLORS[
                                                item.status
                                            ] || '#ddd'
                                    }}
                                >
                                    {item.status}
                                </Text>
                            </Text>

                            <Text style={styles.text}>
                                {item.staff_name} ·{' '}
                                {prettyDate(item.starts_at)}
                            </Text>

                            {canCancel(item.status) && (
                                <Button
                                    title="Cancel"
                                    onPress={() =>
                                        cancel(item)
                                    }
                                />
                            )}
                        </Card>
                    </TouchableOpacity>
                )}
            />
        </>
    );
}

export function AppointmentDetails({
    route,
    navigation
}) {
    const { id } = route.params;

    const [item, setItem] = useState(null);
    const [failed, setFailed] = useState(false);

    useFocusEffect(
        useCallback(() => {
            let active = true;

            api
                .get(`/appointments/${id}`)
                .then(r => {
                    if (active) setItem(r.data);
                })
                .catch(() => {
                    if (active) setFailed(true);
                });

            return () => {
                active = false;
            };
        }, [id])
    );

    const cancel = () => {
        Alert.alert(
            'Cancel appointment',
            `Cancel ${item.service_name} on ${prettyDate(item.starts_at)}?`,
            [
                { text: 'Keep', style: 'cancel' },
                {
                    text: 'Cancel it',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            await api.patch(
                                `/appointments/${id}/status`,
                                { status: 'CANCELLED' }
                            );

                            setItem({
                                ...item,
                                status: 'CANCELLED'
                            });
                        } catch (e) {
                            Alert.alert(
                                'Unable to cancel',
                                e.response?.data?.message ||
                                    'Please try again'
                            );
                        }
                    }
                }
            ]
        );
    };

    if (failed) {
        return (
            <>
                <Text style={styles.title}>
                    Appointment Details
                </Text>

                <Text style={styles.text}>
                    This appointment could not be found.
                </Text>
            </>
        );
    }

    if (!item) {
        return (
            <Text style={styles.title}>
                Loading…
            </Text>
        );
    }

    return (
        <>
            <Text style={styles.title}>
                Appointment Details
            </Text>

            <Card>
                <Text style={styles.text}>
                    {item.service_name} ·{' '}
                    <Text
                        style={{
                            color:
                                STATUS_COLORS[item.status] ||
                                '#ddd'
                        }}
                    >
                        {item.status}
                    </Text>
                </Text>

                <Text style={styles.text}>
                    {item.staff_name}
                </Text>

                <Text style={styles.text}>
                    {prettyDate(item.starts_at)}
                </Text>

                <Text style={styles.text}>
                    ₱{item.quoted_price}
                </Text>

                {item.customer_notes ? (
                    <Text style={styles.text}>
                        Note: {item.customer_notes}
                    </Text>
                ) : null}

                <Text style={styles.text}>
                    Ref: {item.appointment_number}
                </Text>
            </Card>

            {canReschedule(item.status) && (
                <Button
                    title="Reschedule"
                    onPress={() =>
                        navigation.navigate(
                            'Reschedule',
                            { appointment: item }
                        )
                    }
                />
            )}

            {canCancel(item.status) && (
                <Button
                    title="Cancel appointment"
                    onPress={cancel}
                />
            )}
        </>
    );
}

export function Profile({ navigation }) {
    const {
        user,
        signOut
    } = useContext(AuthContext);

    return (
        <>
            <Text style={styles.title}>
                Profile
            </Text>

            <Text style={styles.text}>
                {user?.first_name} {user?.last_name}
            </Text>

            <Text style={styles.text}>
                {user?.email}
            </Text>

            <Text style={styles.text}>
                {user?.phone || 'No phone number'}
            </Text>

            <Button
                title="Edit profile"
                onPress={() =>
                    navigation.navigate('Edit Profile')
                }
            />

            <Button
                title="Change password"
                onPress={() =>
                    navigation.navigate('Change Password')
                }
            />

            <Button
                title="Logout"
                onPress={signOut}
            />
        </>
    );
}

export function EditProfile({ navigation }) {
    const {
        user,
        setUser
    } = useContext(AuthContext);

    const [form, setForm] = useState({
        firstName: user?.first_name || '',
        lastName: user?.last_name || '',
        phone: user?.phone || ''
    });

    const set = k => v =>
        setForm({
            ...form,
            [k]: v
        });

    const save = async () => {
        try {
            const { data } = await api.patch(
                '/auth/me',
                {
                    firstName: form.firstName,
                    lastName: form.lastName,
                    phone: form.phone || null
                }
            );

            setUser(data);

            Alert.alert(
                'Saved',
                'Your profile was updated.'
            );

            navigation.goBack();
        } catch (e) {
            Alert.alert(
                'Unable to save',
                e.response?.data?.message ||
                    'Check your details'
            );
        }
    };

    return (
        <>
            <Text style={styles.title}>
                Edit Profile
            </Text>

            <Field
                placeholder="First name"
                value={form.firstName}
                onChangeText={set('firstName')}
            />

            <Field
                placeholder="Last name"
                value={form.lastName}
                onChangeText={set('lastName')}
            />

            <Field
                placeholder="Phone"
                value={form.phone}
                onChangeText={set('phone')}
                keyboardType="phone-pad"
            />

            <Button
                title="Save changes"
                onPress={save}
            />
        </>
    );
}

export function ChangePassword({ navigation }) {
    const [form, setForm] = useState({
        currentPassword: '',
        newPassword: '',
        confirm: ''
    });

    const set = k => v =>
        setForm({
            ...form,
            [k]: v
        });

    const save = async () => {
        if (form.newPassword !== form.confirm) {
            Alert.alert(
                'Passwords do not match',
                'Please re-enter your new password.'
            );

            return;
        }

        try {
            await api.post('/auth/change-password', {
                currentPassword: form.currentPassword,
                newPassword: form.newPassword
            });

            Alert.alert(
                'Password updated',
                'Use your new password next time you log in.'
            );

            navigation.goBack();
        } catch (e) {
            Alert.alert(
                'Unable to change password',
                e.response?.data?.message ||
                    'Check your current password'
            );
        }
    };

    return (
        <>
            <Text style={styles.title}>
                Change Password
            </Text>

            <Field
                placeholder="Current password"
                value={form.currentPassword}
                onChangeText={set('currentPassword')}
                secureTextEntry
            />

            <Field
                placeholder="New password (min 8 characters)"
                value={form.newPassword}
                onChangeText={set('newPassword')}
                secureTextEntry
            />

            <Field
                placeholder="Confirm new password"
                value={form.confirm}
                onChangeText={set('confirm')}
                secureTextEntry
            />

            <Button
                title="Update password"
                onPress={save}
            />
        </>
    );
}

export function Notifications() {
    const { dashboardData, markNotificationsRead } = useDashboard();
    const [items, setItems] = useState(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        if (dashboardData?.notifications) {
            setItems(dashboardData.notifications.rows || dashboardData.notifications || []);
            setFailed(false);
        } else {
            api
                .get('/notifications?limit=50')
                .then(r => {
                    setItems(r.data.rows || r.data || []);
                    setFailed(false);
                })
                .catch(() => {
                    setItems([]);
                    setFailed(true);
                });
        }
    }, [dashboardData]);

    const markAll = async () => {
        try {
            await api.patch('/notifications/read-all');
            markNotificationsRead();
        } catch (e) {
            Alert.alert(
                'Unable to update',
                e.response?.data?.message ||
                    'Please try again'
            );
        }
    };

    const markOne = async n => {
        if (n.read_at) return;

        try {
            await api.patch(`/notifications/${n.id}/read`);
            markNotificationsRead();
        } catch {
            // Non-fatal; leave the notification unread.
        }
    };

    return (
        <>
            <Text style={styles.title}>
                Notifications
            </Text>

            {items && items.length > 0 && (
                <Button
                    title="Mark all as read"
                    onPress={markAll}
                />
            )}

            {failed && (
                <Text style={styles.text}>
                    Could not load notifications.
                </Text>
            )}

            {items === null ? (
                <Text style={styles.text}>Loading…</Text>
            ) : items.length === 0 ? (
                <Text style={styles.text}>
                    No notifications yet.
                </Text>
            ) : (
                <FlatList
                    data={items}
                    renderItem={({ item }) => (
                        <TouchableOpacity
                            onPress={() => markOne(item)}
                        >
                            <Card>
                                <Text
                                    style={[
                                        styles.text,
                                        {
                                            fontWeight:
                                                item.read_at
                                                    ? '400'
                                                    : '700',
                                            color: item.read_at
                                                ? '#999'
                                                : '#111'
                                        }
                                    ]}
                                >
                                    {item.title}
                                </Text>

                                {item.body ? (
                                    <Text
                                        style={styles.text}
                                    >
                                        {item.body}
                                    </Text>
                                ) : null}

                                <Text style={styles.text}>
                                    {prettyDate(item.created_at)}
                                </Text>
                            </Card>
                        </TouchableOpacity>
                    )}
                />
            )}
        </>
    );
}

export function AppointmentHistory({ navigation }) {
    const [items, setItems] = useState(null);
    const [failed, setFailed] = useState(false);

    useFocusEffect(
        useCallback(() => {
            let active = true;

            setFailed(false);

            api
                .get('/appointments')
                .then(r => {
                    if (!active) return;

                    setItems(
                        (r.data || []).filter(a =>
                            [
                                'COMPLETED',
                                'CANCELLED',
                                'NO_SHOW'
                            ].includes(a.status)
                        )
                    );
                })
                .catch(() => {
                    if (active) {
                        setItems([]);
                        setFailed(true);
                    }
                });

            return () => {
                active = false;
            };
        }, [])
    );

    return (
        <>
            <Text style={styles.title}>
                Appointment History
            </Text>

            {failed && (
                <Text style={styles.text}>
                    Could not load your history.
                </Text>
            )}

            {items === null && (
                <Text style={styles.text}>Loading…</Text>
            )}

            {items !== null &&
                items.length === 0 &&
                !failed && (
                    <Text style={styles.text}>
                        No past appointments yet.
                    </Text>
                )}

            <FlatList
                data={items || []}
                renderItem={({ item }) => (
                    <TouchableOpacity
                        onPress={() =>
                            navigation.navigate(
                                'Appointment Details',
                                { id: item.id }
                            )
                        }
                    >
                        <Card>
                            <Text style={styles.text}>
                                {item.service_name} ·{' '}
                                <Text
                                    style={{
                                        color:
                                            STATUS_COLORS[
                                                item.status
                                            ] || '#ddd'
                                    }}
                                >
                                    {item.status}
                                </Text>
                            </Text>

                            <Text style={styles.text}>
                                {item.staff_name} ·{' '}
                                {prettyDate(item.starts_at)}
                            </Text>
                        </Card>
                    </TouchableOpacity>
                )}
            />
        </>
    );
}

const WEEKDAYS = [
    'Sunday',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday'
];

export function SettingsScreen() {
    const [info, setInfo] = useState(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let active = true;

        api
            .get('/settings/public')
            .then(r => {
                if (active) setInfo(r.data);
            })
            .catch(() => {
                if (active) setFailed(true);
            });

        return () => {
            active = false;
        };
    }, []);

    return (
        <>
            <Text style={styles.title}>Settings</Text>

            {failed && (
                <Text style={styles.text}>
                    Could not load salon information.
                </Text>
            )}

            {!info && !failed && (
                <Text style={styles.text}>Loading…</Text>
            )}

            {info && (
                <>
                    <Text style={[styles.text, { fontWeight: '700' }]}>
                        Business hours
                    </Text>

                    <Card>
                        <Text style={styles.text}>
                            {info.businessHours?.open} –{' '}
                            {info.businessHours?.close}
                        </Text>

                        <Text style={styles.text}>
                            {info.businessHours?.slotMinutes} minute
                            slots
                        </Text>
                    </Card>

                    <Text style={[styles.text, { fontWeight: '700' }]}>
                        Closed days
                    </Text>

                    <Card>
                        <Text style={styles.text}>
                            {(info.businessHours?.closedWeekdays || [])
                                .map(d => WEEKDAYS[d] || `Day ${d}`)
                                .join(', ') || 'None'}
                        </Text>

                        {(info.closedDates || []).length > 0 && (
                            <Text style={styles.text}>
                                Special closures:{' '}
                                {(info.closedDates || []).join(', ')}
                            </Text>
                        )}

                        {(info.closedDates || []).length === 0 && (
                            <Text style={styles.text}>
                                No special closures.
                            </Text>
                        )}
                    </Card>

                    <Text style={[styles.text, { fontWeight: '700' }]}>
                        About
                    </Text>

                    <Card>
                        <Text style={styles.text}>
                            NAM Salon Studio
                        </Text>

                        <Text style={styles.text}>
                            Version 1.0.0
                        </Text>
                    </Card>
                </>
            )}
        </>
    );
}

export const Simple = ({ route }) => (
    <>
        <Text style={styles.title}>
            {route.name}
        </Text>

        <Text style={styles.text}>
            This screen is ready for its{' '}
            {route.name.toLowerCase()} workflow.
        </Text>
    </>
);
