# Quick Start Guide - Database Setup

## Prerequisites Check

Before starting, ensure you have:
- [ ] Node.js 18+ installed
- [ ] PostgreSQL 14+ installed (or Docker)
- [ ] Git repository cloned

## 5-Minute Setup

### Step 1: Install Dependencies (Already Done ✅)
```bash
cd backend
npm install
```

### Step 2: Start PostgreSQL

**Option A: Using Docker (Recommended)**
```bash
# From project root
docker compose up -d postgres

# Verify it's running
docker compose ps
```

**Option B: Local PostgreSQL**
```bash
# Ubuntu/Debian
sudo systemctl start postgresql

# macOS
brew services start postgresql@15
```

### Step 3: Run Migrations
```bash
cd backend
npm run prisma:migrate
```

When prompted for migration name, enter: `initial_schema`

### Step 4: Seed Database
```bash
npm run prisma:seed
```

### Step 5: Verify Setup
```bash
npm run prisma:studio
```

This opens a browser at `http://localhost:5555` where you can view your database.

## Test Credentials

After seeding, you can login with:

### Super Admin
- **RG:** 54444
- **Password:** 0000

### Escalante (Admin)
- **RG:** 11111
- **Password:** senha123

### Regular User
- **RG:** 10001
- **Password:** senha123

## Verify Backend Connection

```bash
# Start the backend server
npm run dev

# In another terminal, test the health check
curl http://localhost:3000/health
curl http://localhost:3000/health/db
```

Expected responses:
```json
{"status":"ok","message":"SGP Bombeiros API is running"}
{"status":"ok","message":"Database connection is healthy"}
```

## Common Issues

### "Connection refused"
- PostgreSQL is not running
- Solution: Start PostgreSQL (see Step 2)

### "Database does not exist"
- Database not created
- Solution: Run migrations (Step 3)

### "Port 5432 already in use"
- Another PostgreSQL instance is running
- Solution: Stop other instance or change port in .env

### "Permission denied"
- Database user lacks permissions
- Solution: See DATABASE_SETUP.md for user setup

## Next Steps

Once setup is complete:
1. ✅ Database is running
2. ✅ Schema is created
3. ✅ Test data is loaded
4. ✅ Backend can connect

You're ready to implement the repository layer (Task 3)!

## Useful Commands

```bash
# View database in browser
npm run prisma:studio

# Reset database (⚠️ destroys all data)
npm run db:reset

# Generate Prisma Client after schema changes
npm run prisma:generate

# Create new migration
npm run prisma:migrate

# Check migration status
npx prisma migrate status
```

## Need Help?

- 📖 Full setup guide: `DATABASE_SETUP.md`
- 📖 Prisma guide: `PRISMA_SETUP.md`
- 📖 Schema reference: `prisma/SCHEMA_REFERENCE.md`
- 📖 Task summary: `TASK_2_SUMMARY.md`
