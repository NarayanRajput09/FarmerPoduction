# KisanSlot System Architecture

## 1. Domain & Role Model

1. **Farmer (`/farmer/*`)**:
   - Registers publicly via `POST /api/v1/auth/register` (strictly enforced `role="farmer"`).
   - Views Smart Centre Readiness (`GO` / `WAIT` / `RESCHEDULE` + Weather adapter) before travelling.
   - Books atomic mandi slots (`POST /api/v1/farmer/bookings`) or saves offline drafts locally when disconnected.
   - Receives HMAC-signed QR Digital Token, watches live queue position via Socket.IO, tracks 7-stage procurement pipeline (`BOOKED` -> `ARRIVED` -> `WEIGHED` -> `QUALITY_CHECKED` -> `PROCUREMENT_COMPLETED` -> `PAYMENT_PROCESSING` -> `PAID`), and views simulated MSP DBT payment records.

2. **Centre Staff (`/staff/*`)**:
   - Scoped to assigned procurement centre (`CentreStaffAssignment`).
   - Checks in farmers via booking code, token number, or QR payload JSON (`POST /api/v1/staff/arrivals`).
   - Manages live token queue (`CALLED`, `SERVING`, `COMPLETED`, `SKIPPED`).
   - Records weighbridge gross/tare weights, FAQ moisture/grade quality inspection, procurement completion, and payment status updates.
   - Updates centre operational/equipment status (`PATCH /api/v1/staff/centre-status`), automatically notifying farmers with active bookings on delays or outages.

3. **Government Officer (`/government/*`)**:
   - State/district-level oversight across centres, registered farmers directory, Recharts analytics, and CSV report export (`GET /api/v1/government/reports?format=csv`).
   - Triggers or imports datasets through the Government Portal Adapter layer (`MP_EUPARJAN`, `CFPP`, `STATE_PORTAL`).

4. **Super Admin (`/admin/*`)**:
   - Provisions users across all 4 roles, assigns staff to centres, configures centres, slot schedules, crops/MSP rates, procurement seasons, bilingual notification templates, system settings, and inspects audit logs.
