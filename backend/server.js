import db from './config/db.js';
import env from './config/env.js';
import { SalonApplication } from './app.js';
import createAuthRouter from './routes/auth.js';
import createResourceRouter from './routes/resources.js';
import userAdminRouter from './routes/users.js';
import appointments from './routes/appointments.js';
import sales from './routes/sales.js';
import inventory from './routes/inventory.js';
import payments from './routes/payments.js';
import reports from './routes/reports.js';
import staffServices from './routes/staffServices.js';
import { AuthController } from './controllers/authController.js';
import { ResourceController, ResourceService } from './controllers/resourceController.js';
import { UserService } from './services/users.js';

const userService = new UserService(db);
const authController = new AuthController({ database: db, userService, jwtSecret: env.jwtSecret });
const resourceController = new ResourceController(new ResourceService(db));

new SalonApplication({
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
    '/api/reports': reports
  }
}).listen();
