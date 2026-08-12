/** Data access for user-related records. Keeps SQL out of controllers. */
export class UserService {
    constructor(database) {
        this.db = database;
    }

    async findProfile(userId) {
        const [[user]] = await this.db.query(
            'SELECT id, first_name, last_name, email, role, phone, avatar_url, is_active, created_at FROM users WHERE id = ?',
            [userId]
        );

        return user;
    }

    async findCustomerByUserId(userId) {
        const [[customer]] = await this.db.query(
            'SELECT id FROM customers WHERE user_id = ?',
            [userId]
        );

        return customer;
    }

    async findStaffByUserId(userId) {
        const [[staff]] = await this.db.query(
            'SELECT id FROM staff WHERE user_id = ?',
            [userId]
        );

        return staff;
    }
}

// Temporary function adapters keep existing modules compatible while they move to injected services.
// New code should depend on UserService directly.
import db from '../config/db.js';

const defaultUserService = new UserService(db);

export const profile = userId =>
    defaultUserService.findProfile(userId);

export const customerForUser = userId =>
    defaultUserService.findCustomerByUserId(userId);

export const staffForUser = userId =>
    defaultUserService.findStaffByUserId(userId);

/**
 * Resolve a customer profile id from either a customers.id or a users.id.
 * Accepting both keeps the API usable by clients that only know the user id.
 */
export async function resolveCustomerId(input) {
    const [[byId]] = await defaultUserService.db.query(
        'SELECT id FROM customers WHERE id=?',
        [input]
    );

    if (byId) return byId.id;

    const [[byUser]] = await defaultUserService.db.query(
        'SELECT id FROM customers WHERE user_id=?',
        [input]
    );

    return byUser ? byUser.id : null;
}