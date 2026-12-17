# MySQL database

For an existing database, apply each additive migration once in order using a database administrator account:

```bash
mysql -u root -p ruhuha_green_star < 20261123_school_portal_extensions.sql
mysql -u root -p ruhuha_green_star < 20261123_results_processing.sql
mysql -u root -p ruhuha_green_star < 20261123_results_portal_appeals.sql
```

The full SQL export supplied by the school includes these additions at the end. Do not import a full dump over a populated database; use the additive migrations instead.

Requirements: MySQL 8.0+ with InnoDB and utf8mb4 support.

The schema provides identity and roles, academic years and terms, classes and subjects, students and guardians, staff and enrollment, attendance, RFID cards and scan logs, examinations and marks, fees and payments, expenses, library, boarding, website content, admissions, contact messages, and audit logs. Results processing adds permanent SMDS codes and hashed PINs, enrollment-linked marks, configurable assessment components and grade bands, review and publication state, and promotion history.

Important application-level validations still required: verify a mark's student is enrolled in the class for the relevant academic year; verify an attendance record belongs to the session's class; verify payments do not exceed invoice balances; enforce dormitory capacity; and calculate invoice balances transactionally. These checks belong in backend services (and, where appropriate, database constraints/triggers), not only in the React UI.
