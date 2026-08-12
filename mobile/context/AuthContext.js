import {
    createContext,
    useEffect,
    useState
} from 'react';

import AsyncStorage from '@react-native-async-storage/async-storage';

import api, { setToken } from '../services/api';

export const AuthContext = createContext();

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        (async () => {
            const t = await AsyncStorage.getItem('token');

            if (t) {
                setToken(t);

                try {
                    setUser(
                        (await api.get('/auth/me')).data
                    );
                } catch {
                    await AsyncStorage.removeItem('token');
                }
            }

            setLoading(false);
        })();
    }, []);

    const signIn = async (payload, path = 'login') => {
        const { data } = await api.post(
            `/auth/${path}`,
            payload
        );

        setToken(data.token);

        await AsyncStorage.setItem(
            'token',
            data.token
        );

        setUser(data.user);
    };

    const signOut = async () => {
        setToken(null);

        await AsyncStorage.removeItem('token');

        setUser(null);
    };

    return (
        <AuthContext.Provider
            value={{
                user,
                loading,
                signIn,
                signOut,
                setUser
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}