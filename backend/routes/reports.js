import { Router } from 'express';
import db from '../config/db.js';
import { authenticate, authorize } from '../middleware/auth.js';
import ah from '../utils/asyncHandler.js';

const r = Router();

r.use(authenticate, authorize('ADMIN', 'STAFF', 'MANAGER'));

r.get(
    '/dashboard',
    ah(async (req, res) => {
        const [[stats]] = await db.query(
            `SELECT
                (SELECT COUNT(*) FROM customers) totalCustomers,
                (SELECT COUNT(*) FROM appointments WHERE DATE(starts_at)=CURDATE()) todayAppointments,
                (SELECT COUNT(*) FROM appointments WHERE status='COMPLETED' AND DATE(starts_at)=CURDATE()) completedAppointments,
                (SELECT COALESCE(SUM(total_amount),0) FROM sales WHERE status='COMPLETED' AND DATE(completed_at)=CURDATE()) todaySales,
                (SELECT COALESCE(SUM(total_amount),0) FROM sales WHERE status='COMPLETED' AND DATE_FORMAT(completed_at,'%Y-%m')=DATE_FORMAT(CURDATE(),'%Y-%m')) monthlySales,
                (SELECT COUNT(*) FROM products WHERE stock_quantity<=reorder_level AND is_active=TRUE) lowStockProducts`
        );

        const [dailySales] = await db.query(
            `SELECT DATE(completed_at) label,SUM(total_amount) value FROM sales WHERE status='COMPLETED' AND completed_at>=CURDATE()-INTERVAL 6 DAY GROUP BY DATE(completed_at) ORDER BY label`
        );

        const [popularServices] = await db.query(
            `SELECT description label,SUM(quantity) value FROM sale_items WHERE item_type='SERVICE' GROUP BY service_id,description ORDER BY value DESC LIMIT 5`
        );

        const [appointmentStatus] = await db.query(
            'SELECT status label,COUNT(*) value FROM appointments GROUP BY status'
        );

        const [staffPerformance] = await db.query(
            `SELECT CONCAT(u.first_name,' ',u.last_name) label,COUNT(a.id) value FROM staff s JOIN users u ON u.id=s.user_id LEFT JOIN appointments a ON a.staff_id=s.id AND a.status='COMPLETED' GROUP BY s.id,u.first_name,u.last_name ORDER BY value DESC`
        );

        res.json({
            stats,
            dailySales,
            popularServices,
            appointmentStatus,
            staffPerformance
        });
    })
);

// Personalized dashboard for a signed-in STAFF / MANAGER user.
r.get(
    '/my-dashboard',
    ah(async (req, res) => {
        const [[staff]] = await db.query(
            'SELECT id, commission_rate FROM staff WHERE user_id=?',
            [req.user.id]
        );

        if (!staff) {
            return res.json({
                staffId: null,
                commissionRate: 0,
                stats: {},
                schedule: [],
                weekly: []
            });
        }

        const [[stats]] = await db.query(
            `SELECT
                (SELECT COUNT(*) FROM appointments WHERE staff_id=? AND DATE(starts_at)=CURDATE()) todayAppointments,
                (SELECT COUNT(*) FROM appointments WHERE staff_id=? AND status='COMPLETED' AND DATE(starts_at)=CURDATE()) completedAppointments,
                (SELECT COUNT(*) FROM appointments WHERE staff_id=? AND status='IN_PROGRESS' AND DATE(starts_at)=CURDATE()) inProgressAppointments,
                (SELECT COUNT(*) FROM appointments WHERE staff_id=? AND status='PENDING' AND DATE(starts_at)=CURDATE()) pendingAppointments,
                (SELECT COALESCE(SUM(total_amount),0) FROM sales WHERE status='COMPLETED' AND staff_id=? AND DATE(completed_at)=CURDATE()) todaySales,
                (SELECT COALESCE(SUM(total_amount),0) FROM sales WHERE status='COMPLETED' AND staff_id=? AND DATE_FORMAT(completed_at,'%Y-%m')=DATE_FORMAT(CURDATE(),'%Y-%m')) monthlySales`,
            [staff.id, staff.id, staff.id, staff.id, staff.id, staff.id]
        );

        const [schedule] = await db.query(
            `SELECT a.id, a.appointment_number, a.starts_at, a.status,
                    s.name AS service_name,
                    CONCAT(u.first_name,' ',u.last_name) AS customer_name
             FROM appointments a
             JOIN customers c ON c.id=a.customer_id
             JOIN users u ON u.id=c.user_id
             JOIN services s ON s.id=a.service_id
             WHERE a.staff_id=? AND DATE(a.starts_at)=CURDATE()
             ORDER BY a.starts_at`,
            [staff.id]
        );

        const [weekly] = await db.query(
            `SELECT a.id, a.appointment_number, a.starts_at, a.status,
                    s.name AS service_name,
                    CONCAT(u.first_name,' ',u.last_name) AS customer_name
             FROM appointments a
             JOIN customers c ON c.id=a.customer_id
             JOIN users u ON u.id=c.user_id
             JOIN services s ON s.id=a.service_id
             WHERE a.staff_id=? AND a.starts_at>=CURDATE() AND a.starts_at<CURDATE()+INTERVAL 7 DAY
             ORDER BY a.starts_at
             LIMIT 10`,
            [staff.id]
        );

        res.json({
            staffId: staff.id,
            commissionRate: staff.commission_rate,
            stats,
            schedule,
            weekly
        });
    })
);

// Commission report: service revenue per staff × commission_rate.
r.get(
    '/commission',
    ah(async (req, res) => {
        const to = req.query.to || new Date().toISOString().slice(0, 10);
        const from = req.query.from || new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);

        const [rows] = await db.query(
            `SELECT
                st.id staff_id,
                CONCAT(u.first_name,' ',u.last_name) staff_name,
                st.commission_rate,
                COUNT(DISTINCT s.id) sales_count,
                COALESCE(SUM(CASE WHEN si.item_type='SERVICE' THEN si.line_total ELSE 0 END),0) service_revenue,
                COALESCE(SUM(si.line_total),0) total_revenue,
                ROUND(COALESCE(SUM(CASE WHEN si.item_type='SERVICE' THEN si.line_total ELSE 0 END),0) * st.commission_rate / 100, 2) commission_amount
             FROM sales s
             JOIN staff st ON st.id=s.staff_id
             JOIN users u ON u.id=st.user_id
             JOIN sale_items si ON si.sale_id=s.id
             WHERE s.status='COMPLETED' AND s.staff_id IS NOT NULL
               AND s.completed_at >= ? AND s.completed_at < ? + INTERVAL 1 DAY
             GROUP BY st.id, st.commission_rate, u.first_name, u.last_name
             ORDER BY commission_amount DESC`,
            [from, to]
        );

        const [[totals]] = await db.query(
            `SELECT
                COALESCE(SUM(service_revenue),0) service_revenue,
                COALESCE(SUM(commission_amount),0) commission_amount
             FROM (
                SELECT
                    st.id,
                    COALESCE(SUM(CASE WHEN si.item_type='SERVICE' THEN si.line_total ELSE 0 END),0) service_revenue,
                    COALESCE(SUM(CASE WHEN si.item_type='SERVICE' THEN si.line_total ELSE 0 END),0) * st.commission_rate / 100 commission_amount
                FROM sales s
                JOIN staff st ON st.id=s.staff_id
                JOIN sale_items si ON si.sale_id=s.id
                WHERE s.status='COMPLETED' AND s.staff_id IS NOT NULL
                  AND s.completed_at >= ? AND s.completed_at < ? + INTERVAL 1 DAY
                GROUP BY st.id, st.commission_rate
             ) t`,
            [from, to]
        );

        res.json({ from, to, rows, totals });
    })
);

export default r;