import {
    useContext,
    useState
} from 'react';

import {
    Alert,
    Image,
    Text,
    TouchableOpacity
} from 'react-native';

import { AuthContext } from '../context/AuthContext';
import {
    Button,
    Field,
    styles
} from '../components/UI';

export function Splash() {
    return (
        <>
            <Image
                source={require('../assets/logo.png')}
                style={{
                    width: 140,
                    height: 140,
                    alignSelf: 'center',
                    borderRadius: 70,
                    marginTop: 100
                }}
            />

            <Text
                style={{
                    textAlign: 'center',
                    fontSize: 30,
                    color: '#C9A227'
                }}
            >
                NAM SALON STUDIO
            </Text>
        </>
    );
}

export function Login({ navigation }) {
    const { signIn } = useContext(AuthContext);

    const [email, setEmail] = useState(
        'admin@salon.local'
    );

    const [password, setPassword] = useState(
        'password'
    );

    const [busy, setBusy] = useState(false);

    const go = async () => {
        setBusy(true);

        try {
            await signIn({
                email,
                password
            });
        } catch (e) {
            Alert.alert(
                'Login failed',
                e.response?.data?.message ||
                    'Please try again'
            );
        } finally {
            setBusy(false);
        }
    };

    return (
        <>
            <Text style={styles.title}>
                Welcome back
            </Text>

            <Field
                placeholder="Email"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
            />

            <Field
                placeholder="Password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
            />

            <Button
                title="Login"
                disabled={busy}
                onPress={go}
            />

            <TouchableOpacity
                onPress={() =>
                    navigation.navigate('Register')
                }
            >
                <Text style={styles.text}>
                    Create an account
                </Text>
            </TouchableOpacity>

            <TouchableOpacity
                onPress={() =>
                    navigation.navigate('Forgot Password')
                }
            >
                <Text style={styles.text}>
                    Forgot password?
                </Text>
            </TouchableOpacity>
        </>
    );
}

export function Register() {
    const { signIn } = useContext(AuthContext);

    const [form, setForm] = useState({
        firstName: '',
        lastName: '',
        email: '',
        password: ''
    });

    const [busy, setBusy] = useState(false);

    const set = k => v =>
        setForm({
            ...form,
            [k]: v
        });

    const submit = () => {
        setBusy(true);

        signIn(form, 'register')
            .catch(e =>
                Alert.alert(
                    'Registration failed',
                    e.response?.data?.message ||
                        'Check your details'
                )
            )
            .finally(() => setBusy(false));
    };

    return (
        <>
            <Text style={styles.title}>
                Create account
            </Text>

            {[
                'firstName',
                'lastName',
                'email',
                'password'
            ].map(k => (
                <Field
                    key={k}
                    placeholder={k}
                    value={form[k]}
                    onChangeText={set(k)}
                    secureTextEntry={
                        k === 'password'
                    }
                    autoCapitalize="none"
                />
            ))}

            <Button
                title="Register"
                disabled={busy}
                onPress={submit}
            />
        </>
    );
}

export function ForgotPassword() {
    return (
        <>
            <Text style={styles.title}>
                Forgot Password
            </Text>

            <Text style={styles.text}>
                Password reset delivery is configured by
                the backend email service in production.
            </Text>

            <Field placeholder="Email address" />

            <Button
                title="Send reset link"
                onPress={() =>
                    Alert.alert(
                        'Request received',
                        'If the address exists, a reset link will be sent.'
                    )
                }
            />
        </>
    );
}