// Runs before every test file. Provides the minimum valid configuration; individual tests override as needed.
process.env.SESSION_SECRET ||= "test-secret-test-secret-test-secret-123456";
// Never fall back to the development database: without TEST_DATABASE_URL the DB-backed suites are skipped anyway.
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgresql://invalid:invalid@127.0.0.1:1/never";
process.env.LOG_LEVEL = "error";
delete process.env.REDIS_URL; // tests use the in-memory rate limiter
process.env.ENABLE_DEMO = "false";
