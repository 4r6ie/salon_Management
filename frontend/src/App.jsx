import { useEffect, useState } from 'react';
import Layout from './components/Layout';
import { ToastProvider } from './components/Toast';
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

export default function App() {
    const [auth, setAuth] = useState(
        () => localStorage.getItem('token')
    );

    const [page, setPage] = useState('Dashboard');
    const [authPage, setAuthPage] = useState('login');
    const [loginEmail, setLoginEmail] = useState('admin@salon.local');
    const [registrationMessage, setRegistrationMessage] = useState('');

    useEffect(() => {
        const onExpired = () => {
            setAuth(null);
            setPage('Dashboard');
        };

        window.addEventListener('auth:expired', onExpired);
        return () =>
            window.removeEventListener('auth:expired', onExpired);
    }, []);

    if (!auth) {
        if (authPage === 'register') return <Register onBackToLogin={(email, message) => { setLoginEmail(email || 'admin@salon.local'); setRegistrationMessage(message || ''); setAuthPage('login'); }} />;
        return (
            <Login initialEmail={loginEmail} successMessage={registrationMessage} onRegister={() => { setRegistrationMessage(''); setAuthPage('register'); }} onLogin={d => {
                    localStorage.setItem('token', d.token);
                    setAuth(d.token);
                }}
            />
        );
    }

    return (
        <ToastProvider>
        <Layout
            page={page}
            setPage={setPage}
            onLogout={() => {
                localStorage.removeItem('token');
                setAuth(null);
            }}
        >
            {page === 'Dashboard' ? (
                <Dashboard
                    onNewAppointment={() =>
                        setPage('Appointments')
                    }
                />
            ) : page === 'Reports' ? (
                <Reports />
            ) : page === 'Settings' ? (
                <Settings />
            ) : page === 'Appointments' ? (
                <Appointments />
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
                <Resource page={page} />
            )}
        </Layout>
        </ToastProvider>
    );
}
