# Running Tests for SGP Bombeiros Backend

## Prerequisites

You need a running PostgreSQL database. Choose one of the options below:

### Option 1: Using Docker (Recommended)

```bash
# Start PostgreSQL container
docker-compose up -d postgres

# Wait for database to be ready (check health)
docker-compose ps

# Run migrations
cd backend
npm run prisma:migrate
```

### Option 2: Local PostgreSQL Installation

```bash
# Install PostgreSQL (Ubuntu/Debian)
sudo apt update
sudo apt install postgresql postgresql-contrib

# Start PostgreSQL service
sudo systemctl start postgresql

# Create database and user
sudo -u postgres psql
CREATE DATABASE sgp_bombeiros;
CREATE USER postgres WITH PASSWORD 'postgres';
GRANT ALL PRIVILEGES ON DATABASE sgp_bombeiros TO postgres;
\q

# Run migrations
cd backend
npm run prisma:migrate
```

## Running Tests

### Run All Tests
```bash
cd backend
npm test
```

### Run Specific Test File
```bash
# UserService tests
npm test -- userService.test.ts

# AuthService tests
npm test -- authService.test.ts

# Repository tests
npm test -- UserRepository.test.ts
```

### Run Tests in Watch Mode
```bash
npm run test:watch
```

### Run Tests with Coverage
```bash
npm run test:coverage
```

## Expected Test Results

### UserService Tests (Task 5)

**Property Tests:**
- ✅ Property 7: Super admin RG grants full privileges (10 runs)
- ✅ Property 8: Escalante RG grants admin role (10 runs)
- ✅ Property 11: Role promotion grants privileges immediately (10 runs)

**Unit Tests:**
- ✅ Should validate RG format
- ✅ Should validate CPF format
- ✅ Should validate matricula format
- ✅ Should validate required fields
- ✅ Should cache user lookups
- ✅ Should return users from specific ala

**Total:** ~40+ test cases (including property test iterations)

### AuthService Tests (Task 4)

**Property Tests:**
- ✅ Property 1: Valid credentials grant access (10 runs)
- ✅ Property 2: Invalid credentials deny access (10 runs)
- ✅ Property 5: Password hashing prevents plaintext storage (10 runs)
- ✅ Property 6: Password change invalidates sessions (10 runs)

**Unit Tests:**
- ✅ Account lockout after 3 failed attempts
- ✅ Password validation (length, letters, numbers)
- ✅ Password recovery with verification

**Total:** ~50+ test cases

## Troubleshooting

### Database Connection Issues

**Error:** `Can't reach database server at localhost:5432`

**Solution:**
```bash
# Check if PostgreSQL is running
docker-compose ps
# or
sudo systemctl status postgresql

# Check if port 5432 is in use
sudo lsof -i :5432

# Restart database
docker-compose restart postgres
# or
sudo systemctl restart postgresql
```

### Migration Issues

**Error:** `Migration failed` or `Schema out of sync`

**Solution:**
```bash
# Reset database (WARNING: deletes all data)
cd backend
npm run db:reset

# Or manually run migrations
npm run prisma:migrate
```

### Test Timeout Issues

**Error:** Tests hang or timeout

**Solution:**
```bash
# Increase timeout in vitest.config.ts
# Or run with explicit timeout
npm test -- --testTimeout=30000
```

### Cache Issues in Tests

**Error:** Tests fail due to cached data

**Solution:**
The tests automatically clean up after each run. If issues persist:
```bash
# Clear node_modules and reinstall
rm -rf node_modules
npm install

# Clear Prisma client
npx prisma generate
```

## Test Database Management

### Seed Test Data
```bash
cd backend
npm run prisma:seed
```

### View Database in Prisma Studio
```bash
cd backend
npm run prisma:studio
```

### Reset Database (Clean Slate)
```bash
cd backend
npm run db:reset
```

## Continuous Integration

The tests are designed to run in CI/CD pipelines:

```yaml
# Example GitHub Actions workflow
- name: Start PostgreSQL
  run: docker-compose up -d postgres

- name: Wait for database
  run: sleep 10

- name: Run migrations
  run: cd backend && npm run prisma:migrate

- name: Run tests
  run: cd backend && npm test
```

## Performance Notes

- Property tests run 10 iterations each (configurable via `numRuns`)
- Each test suite cleans up its data automatically
- Tests use transactions where possible for isolation
- Average test suite runtime: 30-60 seconds

## Coverage Goals

- Services: 90%+ coverage
- Repositories: 85%+ coverage
- Utilities: 95%+ coverage
- Overall: 85%+ coverage

Check coverage with:
```bash
npm run test:coverage
```

## Next Steps After Tests Pass

1. ✅ Verify all property tests pass
2. ✅ Check coverage report
3. ✅ Review any failing tests
4. ✅ Proceed to next task in implementation plan
5. ✅ Commit changes with descriptive message

## Support

If tests fail unexpectedly:
1. Check database connection
2. Verify migrations are up to date
3. Review test output for specific errors
4. Check `backend/USER_SERVICE_IMPLEMENTATION.md` for details
5. Consult the design document for expected behavior
