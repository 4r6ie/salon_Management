import { z } from 'zod';

const businessHoursSchema = z.object({
    open: z
        .string()
        .regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    close: z
        .string()
        .regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    slotMinutes: z.coerce
        .number()
        .int()
        .min(15)
        .max(120),
    closedWeekdays: z.array(z.coerce.number().int().min(0).max(6))
});

const bookingPolicySchema = z.object({
    cancelLeadMinutes: z.coerce.number().int().min(0).max(10080),
    rescheduleLeadMinutes: z.coerce.number().int().min(0).max(10080)
});

const salonInfoSchema = z.object({
    name: z.string().max(150),
    address: z.string().max(500),
    phone: z.string().max(30)
});

const patchSchema = z.object({
    business_hours: businessHoursSchema.optional(),
    closed_dates: z
        .array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/))
        .optional(),
    booking_policy: bookingPolicySchema.optional(),
    salon_info: salonInfoSchema.optional()
});

export class SettingsController {
    constructor(settingsService) {
        this.settings = settingsService;
    }

    get = async (req, res) =>
        res.json(await this.settings.all());

    public = async (req, res) =>
        res.json({
            businessHours: await this.settings.businessHours(),
            closedDates: await this.settings.closedDates()
        });

    patch = async (req, res) => {
        const value = patchSchema.parse(req.body);

        for (const [key, next] of Object.entries(value)) {
            const current = await this.settings.get(key);
            const merged = Array.isArray(current)
                ? next
                : { ...current, ...next };
            await this.settings.set(key, merged);
        }

        res.json(await this.settings.all());
    };
}
