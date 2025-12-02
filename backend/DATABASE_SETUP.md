# Database Setup Guide

## Prerequisites

- PostgreSQL 14+ installed locally or via Docker
- Node.js 18+ installed

## Option 1: Using Docker (Recommended)

If you have Docker installed, start the PostgreSQL database:

```bash
# Start PostgreSQL container
docker compose up -d postgres

# Check if database is running
docker compose ps
```

## Option 2: Local PostgreSQL Installation

If you don't have Docker, install PostgreSQL locally:

### Ubuntu/Debian
```bash
sudo apt update
sudo apt install postgresql postgresql-contrib
sudo systemctl start postgresql
sudo systemctl enable postgresql
```

### macOS
```bash
brew install postgresql@15
brew services start postgresql@15
```

### Create Database

```bash
# Connect to PostgreSQL
sudo -u postgres psql

# Create database and user
CREATE DATABASE sgp_bombeiros;
CREATE USER postgres WITH PASSWORD 'postgres';
GRANT ALL PRIVILEGES ON DATABASE sgp_bombeiros TO postgres;
\q
```

## Database Configuration

The database connection is configured in `.env` file:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/sgp_bombeiros?schema=public"
```

## Running Migrations

Once the database is running, apply the migrations:

```bash
# Navigate to backend directory
cd backend

# Generate Prisma Client (already done)
npm run prisma:generate

# Create and apply migrations
npm run prisma:migrate

# Seed the database with test data
npm run prisma:seed
```

## Verify Setup

Check if everything is working:

```bash
# Open Prisma Studio to view the database
npm run prisma:studio
```

This will open a browser window at `http://localhost:5555` where you can view and edit your database.

## Test Users

After seeding, the following test users are available:

### Super Admin
- **RG:** 54444
- **Password:** 0000
- **Role:** SUPERADMIN
- **Ala:** 1

### Escalantes (Admins)
- **RG:** 11111, **Password:** senha123, **Role:** ADMIN, **Ala:** 1
- **RG:** 22222, **Password:** senha123, **Role:** ADMIN, **Ala:** 2

### Regular Users
- **Ala 1:** RG 10001, 10002 (senha: senha123)
- **Ala 2:** RG 20001, 20002 (senha: senha123)
- **Ala 3:** RG 30001, 30002 (senha: senha123)
- **Ala 4:** RG 40001, 40002 (senha: senha123)
- **Expediente:** RG 50001, 50002 (senha: senha123)

## Database Reset

To reset the database and re-seed:

```bash
npm run db:reset
```

⚠️ **Warning:** This will delete all data and recreate the database from scratch.

## Connection Pooling

Prisma automatically handles connection pooling. The default configuration is:

- **Pool size:** 10 connections (can be adjusted in DATABASE_URL)
- **Connection timeout:** 10 seconds
- **Pool timeout:** 10 seconds

To adjust pool size, modify the DATABASE_URL:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/sgp_bombeiros?schema=public&connection_limit=20"
```

## Troubleshooting

### Connection Refused
- Ensure PostgreSQL is running: `sudo systemctl status postgresql` (Linux) or `brew services list` (macOS)
- Check if port 5432 is available: `lsof -i :5432`

### Migration Errors
- Reset the database: `npm run db:reset`
- Check DATABASE_URL in .env file
- Ensure database user has proper permissions

### Seed Errors
- Ensure migrations are applied first: `npm run prisma:migrate`
- Check for existing data conflicts
- Review error messages for specific issues

## Production Considerations

For production deployment:

1. **Use environment variables** for sensitive data
2. **Enable SSL/TLS** for database connections
3. **Configure connection pooling** based on load
4. **Set up database backups** regularly
5. **Monitor database performance** and query times
6. **Use read replicas** for scaling read operations
7. **Implement proper encryption** for sensitive fields (CPF, etc.)

## Additional Commands

```bash
# View database schema
npx prisma db pull

# Format Prisma schema
npx prisma format

# Validate Prisma schema
npx prisma validate

# Create a new migration
npx prisma migrate dev --name migration_name

# Apply migrations in production
npx prisma migrate deploy
```
