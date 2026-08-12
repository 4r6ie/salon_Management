import {
    useContext,
    useEffect,
    useState
} from 'react';

import {
    FlatList,
    Text,
    TouchableOpacity
} from 'react-native';

import api from '../services/api';

import { AuthContext } from '../context/AuthContext';

import {
    Button,
    Card,
    styles
} from '../components/UI';

export function Home({ navigation }) {
    return (
        <>
            <Text style={styles.title}>
                LUXE SALON
            </Text>

            <Text style={styles.text}>
                Beauty, on your schedule.
            </Text>

            <Button
                title="Book an appointment"
                onPress={() =>
                    navigation.navigate('Services')
                }
            />
        </>
    );
}

export function Appointments() {
    const [items, setItems] = useState([]);

    useEffect(() => {
        api
            .get('/appointments')
            .then(r => setItems(r.data));
    }, []);

    return (
        <>
            <Text style={styles.title}>
                My Appointments
            </Text>

            <FlatList
                data={items}
                renderItem={({ item }) => (
                    <Card>
                        <Text style={styles.text}>
                            {item.service_name}
                        </Text>

                        <Text style={styles.text}>
                            {new Date(
                                item.starts_at
                            ).toLocaleString()} · {item.status}
                        </Text>
                    </Card>
                )}
            />
        </>
    );
}

export function Profile() {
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

            <Button
                title="Logout"
                onPress={signOut}
            />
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