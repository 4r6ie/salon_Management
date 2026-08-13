import {
    createContext,
    useContext,
    useEffect,
    useState,
    useCallback
} from 'react';

import api from '../services/api';
import { socketService } from '../services/socket';
import { AuthContext } from './AuthContext';

export const DashboardContext = createContext();

export function DashboardProvider({ children }) {
    const { user } = useContext(AuthContext);
    const [dashboardData, setDashboardData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const loadDashboard = useCallback(async () => {
        if (!user) return;

        try {
            setLoading(true);
            const { data } = await api.get('/dashboard');
            setDashboardData(data);
            setError(null);
        } catch (e) {
            setError(e.response?.data?.message || 'Failed to load dashboard');
        } finally {
            setLoading(false);
        }
    }, [user]);

    useEffect(() => {
        loadDashboard();
    }, [loadDashboard]);

    useEffect(() => {
        if (!user) return;

        const unsubscribeAppointmentCreated = socketService.on('appointment:created', (appointment) => {
            setDashboardData(prev => {
                if (!prev) return prev;
                return {
                    ...prev,
                    upcomingAppointments: [appointment, ...(prev.upcomingAppointments || [])].slice(0, 10),
                    stats: {
                        ...prev.stats,
                        totalAppointments: (prev.stats.totalAppointments || 0) + 1,
                        todayAppointments: (prev.stats.todayAppointments || 0) + 1
                    }
                };
            });
        });

        const unsubscribeAppointmentUpdated = socketService.on('appointment:updated', (appointment) => {
            setDashboardData(prev => {
                if (!prev) return prev;
                const appointments = (prev.upcomingAppointments || []).map(a =>
                    a.id === appointment.id ? appointment : a
                );
                return { ...prev, upcomingAppointments: appointments };
            });
        });

        const unsubscribeNotification = socketService.on('notification:new', (notification) => {
            setDashboardData(prev => {
                if (!prev) return prev;
                return {
                    ...prev,
                    notifications: {
                        ...prev.notifications,
                        unreadCount: (prev.notifications?.unreadCount || 0) + 1
                    }
                };
            });
        });

        return () => {
            unsubscribeAppointmentCreated();
            unsubscribeAppointmentUpdated();
            unsubscribeNotification();
        };
    }, [user]);

    const refreshDashboard = useCallback(() => {
        loadDashboard();
    }, [loadDashboard]);

    const markNotificationsRead = useCallback(() => {
        setDashboardData(prev => {
            if (!prev) return prev;
            return {
                ...prev,
                notifications: {
                    ...prev.notifications,
                    unreadCount: 0
                }
            };
        });
    }, []);

    return (
        <DashboardContext.Provider
            value={{
                dashboardData,
                loading,
                error,
                refreshDashboard,
                markNotificationsRead
            }}
        >
            {children}
        </DashboardContext.Provider>
    );
}

export function useDashboard() {
    const context = useContext(DashboardContext);
    if (!context) {
        throw new Error('useDashboard must be used within a DashboardProvider');
    }
    return context;
}