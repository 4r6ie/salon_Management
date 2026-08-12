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
import api from '../services/api';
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

export function ForgotPassword({ navigation }) {
    const [email, setEmail] = useState('');
    const [busy, setBusy] = useState(false);

    const send = async () => {
        setBusy(true);

        try {
            const { data } = await api.post(
                '/auth/forgot-password',
                { email }
            );

            if (data.code) {
                Alert.alert(
                    'Reset code sent',
                    `Your code is ${data.code}. It expires in ${data.expiresInMinutes} minutes.`,
                    [
                        {
                            text: 'Cancel',
                            style: 'cancel'
                        },
                        {
                            text: 'Continue',
                            onPress: () =>
                                navigation.navigate(
                                    'Reset Password',
                                    { email }
                                )
                        }
                    ]
                );
            } else {
                Alert.alert(
                    'Request received',
                    data.message ||
                        'If the address exists, a reset code will be sent.'
                );
            }
        } catch (e) {
            Alert.alert(
                'Unable to send',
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
                Forgot Password
            </Text>

            <Text style={styles.text}>
                Enter the email you registered with and
                we will send you a reset code.
            </Text>

            <Field
                placeholder="Email address"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
            />

            <Button
                title="Send reset code"
                disabled={busy}
                onPress={send}
            />
        </>
    );
}

export function ResetPassword({ navigation, route }) {
    const initialEmail = route.params?.email || '';

    const [email, setEmail] = useState(initialEmail);
    const [code, setCode] = useState('');
    const [password, setPassword] = useState('');
    const [confirm, setConfirm] = useState('');
    const [busy, setBusy] = useState(false);

    const save = async () => {
        if (password !== confirm) {
            return Alert.alert(
                'Passwords do not match',
                'Please re-enter your new password.'
            );
        }

        setBusy(true);

        try {
            const { data } = await api.post(
                '/auth/reset-password',
                {
                    email,
                    code,
                    newPassword: password
                }
            );

            Alert.alert(
                'Password reset',
                data.message || 'You can now sign in.',
                [
                    {
                        text: 'Sign in',
                        onPress: () =>
                            navigation.popToTop()
                    }
                ]
            );
        } catch (e) {
            Alert.alert(
                'Reset failed',
                e.response?.data?.message ||
                    'Check the code and try again'
            );
        } finally {
            setBusy(false);
        }
    };

    return (
        <>
            <Text style={styles.title}>
                Reset Password
            </Text>

            <Field
                placeholder="Email address"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
            />

            <Field
                placeholder="6-digit code"
                value={code}
                onChangeText={setCode}
                keyboardType="number-pad"
                maxLength={6}
            />

            <Field
                placeholder="New password (min 8 characters)"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
            />

            <Field
                placeholder="Confirm new password"
                value={confirm}
                onChangeText={setConfirm}
                secureTextEntry
            />

            <Button
                title="Reset password"
                disabled={busy}
                onPress={save}
            />
        </>
    );
}