/**
 * Parse ?page=&limit=&search= from a request.
 * Returns { enabled, page, limit, offset, search }.
 */
export function parsePagination(query, defaults = {}) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(
        100,
        Math.max(1, Number(query.limit) || defaults.limit || 25)
    );

    const enabled =
        query.page !== undefined ||
        query.limit !== undefined ||
        query.search !== undefined;

    return {
        enabled,
        page,
        limit,
        offset: (page - 1) * limit,
        search: (query.search || '').trim()
    };
}

/**
 * Build a COUNT(*) query for a from-clause with an optional WHERE.
 * @param {string} fromClause e.g. 'FROM sales s JOIN ...'
 * @param {string|null} where e.g. 'WHERE LOWER(s.sale_number) LIKE ?'
 * @param {Array} params
 */
export function countQuery(fromClause, where, params) {
    return [
        `SELECT COUNT(*) total ${fromClause}${where ? ' ' + where : ''}`,
        params
    ];
}

/**
 * Send either a plain array (legacy clients, e.g. mobile) when pagination was
 * not requested, or { rows, total, page, limit, totalPages } when it was.
 */
export function sendRows(res, rows, total, page, limit, enabled) {
    if (!enabled) return res.json(rows);

    return res.json({
        rows,
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit)
    });
}

/** LIKE fragment ('%term%') used for server-side search. */
export function like(term) {
    return `%${term}%`;
}
