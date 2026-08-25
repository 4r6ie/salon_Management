import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import ah from '../utils/asyncHandler.js';
import db from '../config/db.js';
import { settings } from '../services/settings.js';
import { getGreeting } from '../utils/timezone.js';
import { resolveCustomerId, customerForUser } from '../services/users.js';

export default function createDashboardRouter() {
    const r = Router();

    r.use(authenticate);

    r.get('/', ah(async (req, res) => {
        const userId = req.user.id;
        const role = req.user.role;

        const [[user]] = await db.query(
            'SELECT first_name, last_name, phone, avatar_url FROM users WHERE id=?',
            [userId]
        );

        const firstName = user?.first_name || 'there';

        let dashboardData = {
            greeting: getGreeting(firstName),
            user: {
                id: req.user.id,
                firstName: user?.first_name || '',
                lastName: user?.last_name || '',
                role: req.user.role,
                email: req.user.email,
                phone: user?.phone || null,
                avatarUrl: user?.avatar_url || null
            },
            stats: {},
            upcomingAppointments: [],
            notifications: { unreadCount: 0 }
        };

        if (role === 'CUSTOMER') {
            const [[customer]] = await db.query(
                'SELECT id FROM customers WHERE user_id=?',
                [userId]
            );

            if (customer) {
                const [appointments] = await db.query(
                    `SELECT a.*, sv.name as service_name, 
                     CONCAT(su.first_name,' ',su.last_name) as staff_name
                     FROM appointments a
                     JOIN services sv ON sv.id=a.service_id
                     JOIN staff s ON s.id=a.staff_id
                     JOIN users su ON su.id=s.user_id
                     WHERE a.customer_id=? AND a.status IN ('PENDING','CONFIRMED','IN_PROGRESS')
                     AND a.starts_at >= NOW()
                     ORDER BY a.starts_at ASC LIMIT 5`,
                    [customer.id]
                );
                dashboardData.upcomingAppointments = appointments;

                const [[{ totalAppointments }]] = await db.query(
                    'SELECT COUNT(*) as totalAppointments FROM appointments WHERE customer_id=?',
                    [customer.id]
                );

                const [[{ completedAppointments }]] = await db.query(
                    'SELECT COUNT(*) as completedAppointments FROM appointments WHERE customer_id=? AND status=\'COMPLETED\'',
                    [customer.id]
                );

                const [[{ totalSpent }]] = await db.query(
                    'SELECT COALESCE(SUM(total_amount),0) as totalSpent FROM sales WHERE customer_id=? AND status=\'COMPLETED\'',
                    [customer.id]
                );

                dashboardData.stats = {
                    totalAppointments: Number(totalAppointments),
                    completedAppointments: Number(completedAppointments),
                    totalSpent: Number(totalSpent)
                };
            }
        } else if (role === 'STAFF') {
            const [[staff]] = await db.query(
                'SELECT id FROM staff WHERE user_id=?',
                [userId]
            );

            if (staff) {
                const [appointments] = await db.query(
                    `SELECT a.*, sv.name as service_name, 
                     CONCAT(cu.first_name,' ',cu.last_name) as customer_name
                     FROM appointments a
                     JOIN services sv ON sv.id=a.service_id
                     JOIN customers c ON c.id=a.customer_id
                     JOIN users cu ON cu.id=c.user_id
                     WHERE a.staff_id=? AND a.status IN ('PENDING','CONFIRMED','IN_PROGRESS')
                     AND a.starts_at >= NOW()
                     ORDER BY a.starts_at ASC LIMIT 10`,
                    [staff.id]
                );
                dashboardData.upcomingAppointments = appointments;

                const today = new Date().toISOString().split('T')[0];

                const [[{ todayAppointments }]] = await db.query(
                    'SELECT COUNT(*) as todayAppointments FROM appointments WHERE staff_id=? AND DATE(starts_at)=? AND status NOT IN (\'CANCELLED\',\'NO_SHOW\')',
                    [staff.id, today]
                );

                const [[{ completedToday }]] = await db.query(
                    'SELECT COUNT(*) as completedToday FROM appointments WHERE staff_id=? AND DATE(starts_at)=? AND status=\'COMPLETED\'',
                    [staff.id, today]
                );

                const [[{ totalAppointments }]] = await db.query(
                    'SELECT COUNT(*) as totalAppointments FROM appointments WHERE staff_id=? AND status NOT IN (\'CANCELLED\',\'NO_SHOW\')',
                    [staff.id]
                );

                dashboardData.stats = {
                    todayAppointments: Number(todayAppointments),
                    completedToday: Number(completedToday),
                    totalAppointments: Number(totalAppointments)
                };
            }
        } else if (role === 'MANAGER' || role === 'ADMIN') {
            const today = new Date().toISOString().split('T')[0];

            const [[{ totalAppointmentsToday }]] = await db.query(
                'SELECT COUNT(*) as totalAppointmentsToday FROM appointments WHERE DATE(starts_at)=? AND status NOT IN (\'CANCELLED\',\'NO_SHOW\')',
                [today]
            );

            const [[{ pendingAppointments }]] = await db.query(
                'SELECT COUNT(*) as pendingAppointments FROM appointments WHERE status=\'PENDING\''
            );

            const [[{ totalRevenue }]] = await db.query(
                'SELECT COALESCE(SUM(total_amount),0) as totalRevenue FROM sales WHERE status=\'COMPLETED\' AND DATE(created_at)=?',
                [today]
            );

            const [[{ totalCustomers }]] = await db.query(
                'SELECT COUNT(*) as totalCustomers FROM customers'
            );

            const [[{ totalStaff }]] = await db.query(
                'SELECT COUNT(*) as totalStaff FROM staff WHERE is_bookable=TRUE'
            );

            const [recentAppointments] = await db.query(
                `SELECT a.*, sv.name as service_name, 
                 CONCAT(cu.first_name,' ',cu.last_name) as customer_name,
                 CONCAT(su.first_name,' ',su.last_name) as staff_name
                 FROM appointments a
                 JOIN services sv ON sv.id=a.service_id
                 JOIN customers c ON c.id=a.customer_id
                 JOIN users cu ON cu.id=c.user_id
                 JOIN staff s ON s.id=a.staff_id
                 JOIN users su ON su.id=s.user_id
                 WHERE a.status IN ('PENDING','CONFIRMED','IN_PROGRESS')
                 ORDER BY a.starts_at ASC LIMIT 10`
            );

            dashboardData.upcomingAppointments = recentAppointments;
            dashboardData.stats = {
                totalAppointmentsToday: Number(totalAppointmentsToday),
                pendingAppointments: Number(pendingAppointments),
                totalRevenueToday: Number(totalRevenue),
                totalCustomers: Number(totalCustomers),
                totalStaff: Number(totalStaff)
            };
        }

        const notificationService = (await import('../services/notifications.js')).notifications;
        dashboardData.notifications.unreadCount = await notificationService.unreadCount(userId);

        const businessHours = await settings.businessHours();
        dashboardData.businessHours = businessHours;

        res.json(dashboardData);
    }));

    return r;
}