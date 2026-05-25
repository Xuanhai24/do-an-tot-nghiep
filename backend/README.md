# Crazybone Backend

## Quick start

1. Copy env file:
   - Windows PowerShell: `Copy-Item .env.example .env`
2. Install packages:
   - `npm install`
3. Create database with XAMPP MySQL (example database name: `crazybone`).
4. Run Prisma migration:
   - `npm run prisma:migrate -- --name init`
5. Generate Prisma client if needed:
   - `npm run prisma:generate`
6. Seed admin account + sample products:
   - `npm run seed`
7. Start dev server:
   - `npm run dev`

## Security notes

- Register endpoint always creates `customer` role.
- Admin role should be provisioned only via seed or direct database/admin tools.

## VNPay setup

Add these values in `.env` for sandbox testing:
- `VNPAY_TMN_CODE`
- `VNPAY_HASH_SECRET`
- `VNPAY_BASE_URL=https://sandbox.vnpayment.vn/paymentv2/vpcpay.html`
- `VNPAY_RETURN_URL=http://localhost:8080/api/v1/payments/vnpay-return`

Base URL: `http://localhost:8080/api/v1`
