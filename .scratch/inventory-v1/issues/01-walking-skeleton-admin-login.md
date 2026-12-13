# 01: Walking skeleton: Admin can log in

**What to build:** Wire NestJS, React and PostgreSQL together end to end. The first Admin is created by a setup command at install time. That Admin can log in and out of the React app and lands on an empty home page. This ticket also sets up the test harness: module operations, called with an explicit actor, against a real Postgres test database (see the spec's Testing Decisions).

**Blocked by:** None (can start immediately)

**Status:** done

- [x] One command creates the first Admin; running it again when an Admin already exists does nothing.
- [x] An Admin can log in with valid credentials and log out; invalid credentials are refused.
- [x] Passwords are stored hashed.
- [x] There is no public sign-up page or endpoint.
- [x] Module tests run against a real Postgres test database, with data isolated per test.
- [x] A smoke test covers login through HTTP.
