import { Router } from 'express';
import db from '../config/db.js';
import { authenticate, authorize } from '../middleware/auth.js';
import ah from '../utils/asyncHandler.js';

const r = Router();

r.use(authenticate, authorize('ADMIN', 'STAFF'));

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

export default r;