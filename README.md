# Game Seller (Monorepo)

Monorepo gồm:
- `backend`: NestJS + Prisma + PostgreSQL + Redis
- `frontend`: Next.js (App Router) + TypeScript + TailwindCSS + shadcn/ui + Zustand + Stripe + Cloudinary

## Yêu cầu
- Node.js >= 20
- Docker Desktop (để chạy PostgreSQL/Redis)

## Khởi chạy nhanh

### 1) Chạy hạ tầng
```bash
docker compose up -d
```

### 2) Backend
Tạo file env:
```bash
copy backend\.env.example backend\.env
```

Cài dependencies và chạy migration:
```bash
cd backend
npm i
npx prisma migrate dev --name init
npm run start:dev
```

Backend mặc định chạy ở `http://localhost:3002`.

### 3) Frontend
Tạo file env:
```bash
copy frontend\.env.local.example frontend\.env.local
```

Chạy dev:
```bash
cd frontend
npm i
npm run dev
```

Frontend mặc định chạy ở `http://localhost:3001` (có thể đổi trong script).

### Google OAuth (redirect_uri_mismatch)
NextAuth dùng biến **`NEXTAUTH_URL`** (không phải `AUTH_URL`) để tạo callback, ví dụ `http://localhost:3001/api/auth/callback/google`. Trong `frontend/.env.local` hãy đặt `NEXTAUTH_URL` trùng URL dev (cùng cổng với `npm run dev`). Trên Google Cloud Console, **Authorized redirect URIs** phải có đúng URI đó.

### Lỗi Prisma: `The table public.Account does not exist`
NextAuth PrismaAdapter cần các bảng `Account`, `Session`, `VerificationToken` trong PostgreSQL. Sau khi kéo code mới, chạy migration:

```bash
cd backend
npx prisma migrate deploy
```

(`DATABASE_URL` trong `backend/.env` phải trỏ đúng database bạn đang dùng cho `frontend/.env.local`.)

## Scripts ở root
- `npm run dev:backend`
- `npm run dev:frontend`

## Stripe (checkout + webhook) để tạo Order thật

Backend expose:
- `POST /api/stripe/checkout-session`: tạo Stripe Checkout Session + `Order(PENDING)`
- `POST /api/stripe/webhook`: nhận webhook, update `Order(PAID)` + cấp `GameKey` + tạo `OrderItem` + tạo `Transaction`

Frontend có trang test: `http://localhost:3001/checkout-test`

### Setup nhanh
1) Điền env:
- `backend/.env`: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`
- `frontend/.env.local`: `NEXT_PUBLIC_API_URL=http://localhost:3002`

2) Chạy Stripe CLI để forward webhook vào local:

```bash
stripe login
stripe listen --forward-to http://localhost:3002/api/stripe/webhook
```

Lệnh `stripe listen` sẽ in ra `whsec_...` — copy vào `STRIPE_WEBHOOK_SECRET`.

