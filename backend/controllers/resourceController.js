const resources = {
    customers: {
        table: 'customers c JOIN users u ON u.id=c.user_id',
        select: 'c.id,c.user_id,u.first_name,u.last_name,u.email,u.phone,c.date_of_birth,c.gender,c.address,c.notes,c.created_at',
        id: 'c.id',
        search: ['u.first_name', 'u.last_name', 'u.email', 'u.phone'],
        fields: [
            'date_of_birth',
            'gender',
            'address',
            'notes'
        ]
    },

    staff: {
        table: 'staff s JOIN users u ON u.id=s.user_id',
        select: 's.id,s.user_id,u.first_name,u.last_name,u.email,u.phone,s.employee_code,s.job_title,s.bio,s.hire_date,s.commission_rate,s.is_bookable',
        id: 's.id',
        search: ['u.first_name', 'u.last_name', 'u.email', 's.employee_code', 's.job_title'],
        fields: [
            'employee_code',
            'job_title',
            'bio',
            'hire_date',
            'commission_rate',
            'is_bookable'
        ]
    },

    services: {
        table: 'services',
        select: '*',
        id: 'id',
        search: ['name', 'description', 'category'],
        fields: [
            'name',
            'description',
            'category',
            'duration_minutes',
            'price',
            'is_active'
        ]
    },

    products: {
        table: 'products',
        select: '*',
        id: 'id',
        search: ['name', 'sku', 'description', 'category'],
        fields: [
            'sku',
            'name',
            'description',
            'category',
            'cost_price',
            'selling_price',
            'stock_quantity',
            'reorder_level',
            'is_active'
        ]
    }
};

import { parsePagination } from '../utils/pagination.js';

/**
 * Generic CRUD service.
 * Resource metadata is private so table names never come from requests.
 */
export class ResourceService {
    constructor(database) {
        this.db = database;
    }

    config(name) {
        const config = resources[name];

        if (!config) {
            throw new Error(
                `Unknown resource: ${name}`
            );
        }

        return config;
    }

    async list(name, { enabled = false, page = 1, limit = 25, offset = 0, search = '' } = {}) {
        const config = this.config(name);

        let where = '';
        let params = [];

        if (search && config.search?.length) {
            where = `WHERE ${config.search
                .map(col => `${col} LIKE ?`)
                .join(' OR ')}`;
            params = config.search.map(() => `%${search}%`);
        }

        const base = `FROM ${config.table}`;

        const [[{ total }]] = await this.db.query(
            `SELECT COUNT(*) total ${base} ${where}`,
            params
        );

        const [rows] = await this.db.query(
            `SELECT ${config.select} ${base} ${where} ORDER BY 1 DESC${enabled ? ' LIMIT ? OFFSET ?' : ''}`,
            enabled ? [...params, limit, offset] : params
        );

        return { rows, total, page, limit, enabled };
    }

    async find(name, id) {
        const config = this.config(name);

        const [[row]] = await this.db.query(
            `SELECT ${config.select} FROM ${config.table} WHERE ${config.id}=?`,
            [id]
        );

        return row;
    }

    fields(name, body) {
        return this
            .config(name)
            .fields
            .filter(
                field =>
                    body[field] !== undefined
            );
    }

    async create(name, body) {
        const fields = this.fields(
            name,
            body
        );

        if (!fields.length) {
            return null;
        }

        const [result] =
            await this.db.query(
                `INSERT INTO ${name} (${fields
                    .map(
                        field =>
                            `\`${field}\``
                    )
                    .join(',')}) VALUES (${fields
                    .map(() => '?')
                    .join(',')})`,
                fields.map(
                    field => body[field]
                )
            );

        return result.insertId;
    }

    async update(name, id, body) {
        const fields = this.fields(
            name,
            body
        );

        if (!fields.length) {
            return null;
        }

        const [result] =
            await this.db.query(
                `UPDATE ${name} SET ${fields
                    .map(
                        field =>
                            `\`${field}\`=?`
                    )
                    .join(',')} WHERE id=?`,
                [
                    ...fields.map(
                        field => body[field]
                    ),
                    id
                ]
            );

        return result.affectedRows;
    }

    async remove(name, id) {
        const [result] =
            await this.db.query(
                `DELETE FROM ${name} WHERE id=?`,
                [id]
            );

        return result.affectedRows;
    }
}

export class ResourceController {
    constructor(resourceService) {
        this.resources = resourceService;
    }

    list = name => async (req, res) => {
        const p = parsePagination(req.query, { limit: 25 });

        const result = await this.resources.list(name, p);

        if (!result.enabled) {
            return res.json(result.rows);
        }

        res.json({
            rows: result.rows,
            total: result.total,
            page: result.page,
            limit: result.limit,
            totalPages: Math.ceil(result.total / result.limit)
        });
    };

    get = name => async (req, res) => {
        const row =
            await this.resources.find(
                name,
                req.params.id
            );

        if (!row) {
            return res
                .status(404)
                .json({
                    message: 'Not found'
                });
        }

        res.json(row);
    };

    create = name => async (req, res) => {
        if (
            ['customers', 'staff'].includes(
                name
            )
        ) {
            return res
                .status(400)
                .json({
                    message: `Create ${name} through user management`
                });
        }

        const id =
            await this.resources.create(
                name,
                req.body
            );

        if (!id) {
            return res
                .status(422)
                .json({
                    message:
                        'No fields supplied'
                });
        }

        res.status(201).json({ id });
    };

    update = name => async (req, res) => {
        const updated =
            await this.resources.update(
                name,
                req.params.id,
                req.body
            );

        if (updated === null) {
            return res
                .status(422)
                .json({
                    message:
                        'No fields supplied'
                });
        }

        if (!updated) {
            return res
                .status(404)
                .json({
                    message: 'Not found'
                });
        }

        res.json({
            message: 'Updated'
        });
    };

    remove = name => async (req, res) => {
        if (
            !(
                await this.resources.remove(
                    name,
                    req.params.id
                )
            )
        ) {
            return res
                .status(404)
                .json({
                    message: 'Not found'
                });
        }

        res.status(204).end();
    };
}