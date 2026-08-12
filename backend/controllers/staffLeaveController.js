import { z } from 'zod';

const createSchema = z.object({
    staffId: z.coerce.number().int().positive(),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    reason: z.string().max(500).nullable().optional()
});

export class StaffLeaveController {
    constructor(database, audit) {
        this.db = database;
        this.audit = audit;
    }

    list = async (req, res) => {
        const [rows] = await this.db.query(
            `SELECT l.*, CONCAT(u.first_name,' ',u.last_name) staff_name
             FROM staff_leaves l
             JOIN staff s ON s.id=l.staff_id
             JOIN users u ON u.id=s.user_id
             ORDER BY l.start_date DESC, l.id DESC`
        );

        res.json(rows);
    };

    create = async (req, res) => {
        const v = createSchema.parse(req.body);

        const [[staff]] = await this.db.query(
            'SELECT id FROM staff WHERE id=?',
            [v.staffId]
        );

        if (!staff) {
            return res
                .status(404)
                .json({ message: 'Staff not found' });
        }

        const [r] = await this.db.query(
            'INSERT INTO staff_leaves (staff_id,start_date,end_date,reason,created_by_user_id) VALUES (?,?,?,?,?)',
            [
                v.staffId,
                v.startDate,
                v.endDate,
                v.reason || null,
                req.user.id
            ]
        );

        await this.audit.log(
            req.user.id,
            'LEAVE_CREATE',
            'staff_leaves',
            r.insertId,
            `Leave for staff #${v.staffId} ${v.startDate}→${v.endDate}`
        );

        res.status(201).json({ id: r.insertId });
    };

    remove = async (req, res) => {
        const [r] = await this.db.query(
            'DELETE FROM staff_leaves WHERE id=?',
            [req.params.id]
        );

        if (!r.affectedRows) {
            return res
                .status(404)
                .json({ message: 'Leave not found' });
        }

        await this.audit.log(
            req.user.id,
            'LEAVE_DELETE',
            'staff_leaves',
            req.params.id
        );

        res.status(204).end();
    };
}
