# Database: Step 1

The schema is in `migrations/001_initial_schema.sql`; development data is in `seeds/001_demo_data.sql`. It uses MySQL 8 with InnoDB and `utf8mb4`.

## Laragon / local MySQL

Start MySQL in Laragon, then run these commands from the project root in PowerShell:

```powershell
mysql -u root -e "CREATE DATABASE IF NOT EXISTS salon_management CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
mysql -u root salon_management -e "source backend/database/migrations/001_initial_schema.sql"
mysql -u root salon_management -e "source backend/database/seeds/001_demo_data.sql"
```

If your MySQL root account has a password, add `-p` and enter it when prompted. Seed data is for development only. Demo accounts all use `password`: `admin@salon.local` (ADMIN), `staff@salon.local` (STAFF), `manager@salon.local` (MANAGER), `customer@salon.local` (CUSTOMER).

To inspect the data:

```powershell
mysql -u root -p salon_management
```

Then run `SHOW TABLES;` or `SELECT * FROM users;`.

## Schema notes

- `users` owns authentication and roles. `customers` and `staff` extend it one-to-one.
- `staff_services` defines which services each staff member can perform. An appointment records one permitted service, its booked staff member, and immutable start/end timestamps. The future booking service must check overlaps using the indexed `staff_id`, `starts_at`, `ends_at`, and active statuses; a database index alone cannot enforce time-range exclusion in MySQL.
- `sales` owns a transaction, and `sale_items` holds its service or product lines. `payments` supports one or more payments per sale.
- `inventory_transactions` is an append-only inventory history. Later API code will update `products.stock_quantity` and insert a matching history row in one database transaction.

## Backups and restore

```powershell
mysqldump -u root -p salon_management > salon_management_backup.sql
mysql -u root -p salon_management < salon_management_backup.sql
```

Use phpMyAdmin, MySQL Workbench, or Laragon's Database tool with host `localhost`, port `3306`, user `root`, and your local password settings. Docker-specific setup and the Docker MySQL connection instructions will be added in Step 2.
