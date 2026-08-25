import { useEffect, useState } from 'react';
import Layout from './components/Layout';
import { ToastProvider } from './components/Toast';
import api from './services/api';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Appointments from './pages/Appointments';
import Customers from './pages/Customers';
import Staff from './pages/Staff';
import Inventory from './pages/Inventory';
import Sales from './pages/Sales';
import Payments from './pages/Payments';
import Resource from './pages/Resource';
import Settings from './pages/Settings';
import Reports from './pages/Reports';

const pagesForRole = {
    ADMIN: [
        'Dashboard',
        'Reports',
        'Settings',
        'Appointments',
        'Customers',
        'Staff',
        'Inventory',
        'Sales',
        'Payments',
        'Services',
        'Products'
    ],
    MANAGER: [
        'Dashboard',
        'Reports',
        'Appointments',
        'Customers',
        'Inventory',
        'Sales',
        'Payments',
        'Services',
        'Products'
    ],
    STAFF: [
        'Dashboard',
        'Appointments',
        'Inventory',
        'Sales',
        'Payments'
    ],
    CUSTOMER: [
        'Dashboard',
        'Appointments',
        'Services'
    ]
};

function loadUser() {
    try {
        return JSON.parse(localStorage.getItem('user')) || null;
    } catch {
        return null;
    }
}

export default function App() {
    const [auth, setAuth] = useState(
        () => localStorage.getItem('token')
    );
    const [user, setUser] = useState(loadUser);
    const [restoring, setRestoring] = useState(
        () => Boolean(localStorage.getItem('token')) && !loadUser()
    );

    const [page, setPage] = useState('Dashboard');
    const [authPage, setAuthPage] = useState('login');
    const [loginEmail, setLoginEmail] = useState('admin@salon.local');
    const [registrationMessage, setRegistrationMessage] = useState('');

    // If a token exists but we have no stored user (e.g. from an older
    // session), fetch the profile so the right role/dashboard is restored.
    useEffect(() => {
        if (!auth || user) {
            setRestoring(false);
            return;
        }

        api.get('/auth/me')
            .then(r => {
                localStorage.setItem(
                    'user',
                    JSON.stringify(r.data)
                );
                setUser(r.data);
            })
            .catch(() => {
                localStorage.removeItem('token');
                localStorage.removeItem('user');
                setAuth(null);
            })
            .finally(() => setRestoring(false));
    }, [auth, user]);

    useEffect(() => {
        const onExpired = () => {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            setAuth(null);
            setUser(null);
            setPage('Dashboard');
        };

        window.addEventListener('auth:expired', onExpired);
        return () =>
            window.removeEventListener('auth:expired', onExpired);
    }, []);

    // Keep the current page valid for the signed-in role.
    useEffect(() => {
        if (user && !pagesForRole[user.role].includes(page)) {
            setPage('Dashboard');
        }
    }, [user, page]);

    if (restoring) {
        return (
            <div className="grid min-h-screen place-items-center bg-gradient-to-br from-[#c9a227] via-[#8a6d14] to-[#181817]">
                <p className="font-serif text-xl text-white">
                    Restoring session…
                </p>
            </div>
        );
    }

    if (!auth || !user) {
        if (authPage === 'register') return <Register onBackToLogin={(email, message) => { setLoginEmail(email || 'admin@salon.local'); setRegistrationMessage(message || ''); setAuthPage('login'); }} />;
        return (
            <Login initialEmail={loginEmail} successMessage={registrationMessage} onRegister={() => { setRegistrationMessage(''); setAuthPage('register'); }} onLogin={d => {
                    localStorage.setItem('token', d.token);
                    localStorage.setItem('user', JSON.stringify(d.user));
                    setAuth(d.token);
                    setUser(d.user);
                    setPage('Dashboard');
                }}
            />
        );
    }

    return (
        <ToastProvider>
        <Layout
            page={page}
            setPage={setPage}
            user={user}
            onLogout={() => {
                localStorage.removeItem('token');
                localStorage.removeItem('user');
                setAuth(null);
                setUser(null);
            }}
        >
            {page === 'Dashboard' ? (
                <Dashboard
                    user={user}
                    onNewAppointment={() =>
                        setPage('Appointments')
                    }
                />
            ) : page === 'Reports' ? (
                <Reports />
            ) : page === 'Settings' ? (
                <Settings />
            ) : page === 'Appointments' ? (
                <Appointments user={user} />
            ) : page === 'Customers' ? (
                <Customers />
            ) : page === 'Staff' ? (
                <Staff />
            ) : page === 'Inventory' ? (
                <Inventory />
            ) : page === 'Sales' ? (
                <Sales />
            ) : page === 'Payments' ? (
                <Payments />
            ) : (
                <Resource user={user} page={page} />
            )}
        </Layout>
        </ToastProvider>
    );
}
