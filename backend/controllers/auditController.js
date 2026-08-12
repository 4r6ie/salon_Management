import { parsePagination } from '../utils/pagination.js';

export class AuditController {
    constructor(auditService) {
        this.audit = auditService;
    }

    list = async (req, res) => {
        const { page, limit } = parsePagination(req.query, { limit: 50 });
        res.json(
            await this.audit.list({
                page,
                limit,
                action: req.query.action || ''
            })
        );
    };
}
