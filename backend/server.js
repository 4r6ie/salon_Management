import http from 'http';
import db from './config/db.js';
import env from './config/env.js';
import { SalonApplication } from './app.js';
import createAuthRouter from './routes/auth.js';
import createResourceRouter from './routes/resources.js';
import createSettingsRouter from './routes/settings.js';
import createStaffLeavesRouter from './routes/staffLeaves.js';
import createNotificationsRouter from './routes/notifications.js';
import createAuditRouter from './routes/audit.js';
import userAdminRouter from './routes/users.js';
import appointments from './routes/appointments.js';
import sales from './routes/sales.js';
import inventory from './routes/inventory.js';
import payments from './routes/payments.js';
import reports from './routes/reports.js';
import reviews from './routes/reviews.js';
import purchases from './routes/purchases.js';
import staffServices from './routes/staffServices.js';
import createDashboardRouter from './routes/dashboard.js';
import { AuthController } from './controllers/authController.js';
import { ResourceController, ResourceService } from './controllers/resourceController.js';
import { UserService } from './services/users.js';
import { SettingsService } from './services/settings.js';
import { SettingsController } from './controllers/settingsController.js';
import { AuditService } from './services/audit.js';
import { AuditController } from './controllers/auditController.js';
import { StaffLeaveController } from './controllers/staffLeaveController.js';
import { Mailer } from './services/mailer.js';
import { SmsService } from './services/sms.js';
import { OutboxService } from './services/outbox.js';
import { NotificationService } from './services/notifications.js';
import { NotificationController } from './controllers/notificationController.js';
import { ReminderJob } from './jobs/reminders.js';
import { seed } from './services/seeder.js';
import { createSocketServer, emitToUser, emitToRole } from './socket.js';

const userService = new UserService(db);
const settingsService = new SettingsService(db);
const mailer = new Mailer(env);
const sms = new SmsService(env);
const outbox = new OutboxService(db, mailer, sms);
const authController = new AuthController({ database: db, userService, jwtSecret: env.jwtSecret, mailer, sms });
const resourceController = new ResourceController(new ResourceService(db));
const settingsController = new SettingsController(settingsService);
const auditService = new AuditService(db);
const auditController = new AuditController(auditService);
const staffLeaveController = new StaffLeaveController(db, auditService);
const notificationController = new NotificationController(
    new NotificationService(db, outbox),
    outbox
);

(async () => {
    await seed();

    const app = new SalonApplication({
        env,
        database: db,
        routers: {
            '/api/auth': createAuthRouter(authController),
            '/api/users': userAdminRouter,
            '/api/customers': createResourceRouter('customers', resourceController),
            '/api/staff': createResourceRouter('staff', resourceController),
            '/api/staff-services': staffServices,
            '/api/services': createResourceRouter('services', resourceController),
            '/api/products': createResourceRouter('products', resourceController),
            '/api/appointments': appointments,
            '/api/sales': sales,
            '/api/inventory': inventory,
            '/api/payments': payments,
            '/api/reports': reports,
            '/api/reviews': reviews,
            '/api/purchases': purchases,
            '/api/settings': createSettingsRouter(settingsController),
            '/api/staff-leaves': createStaffLeavesRouter(staffLeaveController),
            '/api/notifications': createNotificationsRouter(notificationController),
            '/api/audit': createAuditRouter(auditController),
            '/api/dashboard': createDashboardRouter()
        }
    });

    const httpServer = http.createServer(app.express);
    const io = createSocketServer(httpServer);

    io.on('connection', (socket) => {
        console.log(`User connected: ${socket.user.id} (${socket.user.role})`);
    });

    global.io = io;
    global.emitToUser = emitToUser;
    global.emitToRole = emitToRole;

    new ReminderJob({ database: db, settings: settingsService, outbox }).start();

    httpServer.listen(env.port, () => console.log(`API listening on ${env.port}`));
})().catch(error => {
    console.error('Backend failed to start:', error);
    process.exit(1);
});
