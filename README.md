# ReturnFlow

ReturnFlow adalah aplikasi pencatatan pengembalian barang yang terdiri dari REST API berbasis Node.js/Express dan antarmuka demo berbasis HTML, CSS, dan JavaScript. Project ini mencakup autentikasi sesi, kontrol peran, integrasi PostgreSQL, dokumentasi Swagger, migration, dan integration test.

## Fitur

- Autentikasi email/password dengan Better Auth dan session cookie
- Peran `STAFF` dan `ADMIN`; endpoint hapus memerlukan peran `ADMIN`
- CRUD data item/inventaris
- CRUD dokumen pengembalian
- CRUD detail barang dalam dokumen pengembalian
- Pembuatan dokumen beserta beberapa detail item secara atomik (`POST /return-items/bulk`)
- Paginasi untuk daftar item (`page` dan `limit`)
- Validasi input dengan Zod
- Respons error JSON terpusat
- Logging HTTP dengan Pino
- Dokumentasi OpenAPI 3 dan Swagger UI
- Frontend vanilla tanpa build step
- Migration PostgreSQL dengan pencatatan `schema_migrations`

## Tech Stack

- Node.js dan TypeScript
- Express 5
- PostgreSQL dan `pg`
- Zod
- Better Auth
- Pino dan `pino-http`
- Swagger UI Express
- Vitest dan Supertest
- dotenv dan tsx
- Vercel untuk deployment

## Struktur Project

```text
returnflow/
├── api/
│   └── index.ts                 # Entry point untuk deployment Vercel
├── backend/
│   ├── app.ts                   # Konfigurasi Express dan middleware
│   ├── server.ts                # Server lokal dan graceful shutdown
│   ├── config/
│   │   ├── db.ts                # Pool PostgreSQL dan konfigurasi Better Auth
│   │   ├── env.ts               # Validasi environment variable
│   │   └── logger.ts
│   ├── docs/openapi.ts          # Spesifikasi OpenAPI 3.0.3
│   ├── errors/
│   ├── middlewares/
│   └── modules/
│       ├── items/
│       ├── return-documents/
│       └── return-items/
├── database/
│   ├── migrate.ts               # Migration runner
│   └── migrations/
├── frontend/
│   ├── index.html
│   ├── css/style.css
│   └── js/
├── docs/screenshots/
├── package.json
├── tsconfig.json
└── vercel.json
```

## Preview

![Inventory](docs/screenshots/inventory.png)

![Return documents](docs/screenshots/return-documents.png)

![Return items](docs/screenshots/return-items.png)

## Persiapan dan Instalasi

### 1. Install dependencies

```bash
npm install
```

### 2. Siapkan PostgreSQL

Buat database development dan, jika ingin menjalankan test, database terpisah:

```sql
CREATE DATABASE returnflow;
CREATE DATABASE returnflow_test;
```

### 3. Konfigurasi environment

Salin `.env.example` menjadi `.env`:

```env
NODE_ENV=development
PORT=3000
DATABASE_URL=postgresql://username:password@localhost:5432/returnflow
BETTER_AUTH_SECRET=rahasia-panjang-minimal-32-karakter-random
BETTER_AUTH_URL=http://localhost:3000
```

Untuk test, buat `.env.test`:

```env
NODE_ENV=test
PORT=3001
DATABASE_URL=postgresql://username:password@localhost:5432/returnflow_test
BETTER_AUTH_SECRET=test-secret-at-least-32-characters
BETTER_AUTH_URL=http://localhost:3001
```

Catatan: aplikasi memuat `.env.test` hanya ketika `NODE_ENV=test`.

### 4. Jalankan migration

```bash
npm run migrate
```

Untuk database test:

```bash
npm run migrate:test
```

Migration dijalankan berdasarkan nama file yang terurut dan hanya file baru yang belum tercatat di tabel `schema_migrations` yang diterapkan.

### 5. Jalankan development server

```bash
npm run dev
```

Script tersebut menjalankan API pada port `3000` dan frontend pada port `5173` secara bersamaan:

- Frontend: `http://localhost:5173`
- API: `http://localhost:3000`
- Swagger UI: `http://localhost:3000/api-docs`

Untuk hanya menjalankan API atau frontend:

```bash
npm run dev:api
npm run dev:web
```

## Autentikasi dan Peran

Semua endpoint resource memerlukan session login melalui Better Auth. Endpoint autentikasi berada di bawah `/api/auth/*`.

Endpoint utama:

- `POST /api/auth/sign-up/email`
- `POST /api/auth/sign-in/email`
- `POST /api/auth/sign-out`
- `GET /api/auth/get-session`

Registrasi menghasilkan peran default `STAFF`. Perubahan menjadi `ADMIN` harus dilakukan langsung pada data user/session sesuai konfigurasi database dan tidak dapat dipilih melalui request registrasi.

Contoh registrasi:

```json
{
  "name": "Jangkung",
  "email": "kungjang231@example.com",
  "password": "Password123!"
}
```

Autentikasi menggunakan session cookie. Frontend mengirim request dengan `credentials: "include"`, dan CORS development mengizinkan origin `http://localhost:5173`.

Endpoint berikut memerlukan peran `ADMIN`:

- `DELETE /items/:id`
- `DELETE /return-documents/:id`
- `DELETE /return-items/:id`

## Dokumentasi API

Swagger UI tersedia di:

```text
http://localhost:3000/api-docs
```

Semua endpoint resource diasumsikan memerlukan autentikasi, meskipun spesifikasi OpenAPI saat ini belum mendefinisikan skema security secara global.

## Endpoint

### Authentication

| Method | Endpoint                  | Deskripsi                    |
| ------ | ------------------------- | ---------------------------- |
| `POST` | `/api/auth/sign-up/email` | Registrasi user baru         |
| `POST` | `/api/auth/sign-in/email` | Login email/password         |
| `POST` | `/api/auth/sign-out`      | Logout dan hapus session     |
| `GET`  | `/api/auth/get-session`   | Mendapatkan session saat ini |

### Items

| Method   | Endpoint                 | Deskripsi                   | Akses   |
| -------- | ------------------------ | --------------------------- | ------- |
| `GET`    | `/items?page=1&limit=10` | Daftar item dengan paginasi | Login   |
| `GET`    | `/items/:id`             | Item berdasarkan UUID       | Login   |
| `POST`   | `/items`                 | Membuat item                | Login   |
| `PATCH`  | `/items/:id`             | Memperbarui item sebagian   | Login   |
| `DELETE` | `/items/:id`             | Menghapus item              | `ADMIN` |

Contoh request:

```json
POST /items

{
  "sku": "GP-01",
  "name": "Gear Paket",
  "brand": "Fujishin",
  "model": "Vixion",
  "variant": "14T/42T",
  "unit_qty": 1,
  "stock": 0
}
```

`unit_qty` minimal `1`, `stock` minimal `0`, dan `variant` boleh `null`. Query paginasi dibatasi `limit` maksimum `100`.

Respons daftar item:

```json
{
  "data": [],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 0,
    "total_pages": 0
  }
}
```

### Return Documents

| Method   | Endpoint                | Deskripsi                    | Akses   |
| -------- | ----------------------- | ---------------------------- | ------- |
| `GET`    | `/return-documents`     | Semua dokumen pengembalian   | Login   |
| `GET`    | `/return-documents/:id` | Dokumen berdasarkan UUID     | Login   |
| `POST`   | `/return-documents`     | Membuat dokumen              | Login   |
| `PATCH`  | `/return-documents/:id` | Memperbarui dokumen sebagian | Login   |
| `DELETE` | `/return-documents/:id` | Menghapus dokumen            | `ADMIN` |

Contoh request:

```json
POST /return-documents

{
  "document_number": "RTN-2026-001",
  "notes": "Pengembalian dari cabang A",
  "returned_from": "Cabang A",
  "received_date": "2026-12-15",
  "status": "PENDING"
}
```

Status yang valid adalah `PENDING`, `MATCHED`, dan `DISCREPANCY`. `status` default `PENDING` saat membuat dokumen.

### Return Items

| Method   | Endpoint                             | Deskripsi                            | Akses   |
| -------- | ------------------------------------ | ------------------------------------ | ------- |
| `GET`    | `/return-items`                      | Semua detail barang pengembalian     | Login   |
| `GET`    | `/return-items/:id`                  | Detail berdasarkan UUID              | Login   |
| `GET`    | `/return-items/return-documents/:id` | Detail berdasarkan ID dokumen        | Login   |
| `POST`   | `/return-items`                      | Menambahkan satu item ke dokumen     | Login   |
| `POST`   | `/return-items/bulk`                 | Membuat dokumen dan detailnya atomik | Login   |
| `PATCH`  | `/return-items/:id`                  | Memperbarui quantity                 | Login   |
| `DELETE` | `/return-items/:id`                  | Menghapus detail                     | `ADMIN` |

Contoh membuat satu detail:

```json
POST /return-items

{
  "item_id": "550e8400-e29b-41d4-a716-446655440001",
  "return_document_id": "550e8400-e29b-41d4-a716-446655440002",
  "expected_qty": 5,
  "good_qty": 4,
  "damaged_qty": 1
}
```

Contoh bulk insert:

```json
POST /return-items/bulk

{
  "document": {
    "document_number": "RTN-2026-002",
    "notes": "Pengembalian gabungan",
    "returned_from": "Cabang B",
    "received_date": "2026-12-28",
    "status": "PENDING"
  },
  "items": [
    {
      "item_id": "550e8400-e29b-41d4-a716-446655440001",
      "expected_qty": 5,
      "good_qty": 4,
      "damaged_qty": 1
    }
  ]
}
```

Bulk insert menggunakan transaksi database. Jika ada foreign key atau constraint yang gagal, transaksi akan di-rollback.

Untuk update, hanya `expected_qty`, `good_qty`, dan `damaged_qty` yang diterima. Mengirim `good_qty: null` atau `damaged_qty: null` akan menyimpan `NULL` pada kolom terkait.

## Skema Database

### `items`

| Kolom        | Tipe        | Constraint          |
| ------------ | ----------- | ------------------- |
| `id`         | UUID        | Primary key         |
| `sku`        | TEXT        | Unique, wajib       |
| `name`       | TEXT        | Wajib               |
| `brand`      | TEXT        | Wajib               |
| `model`      | TEXT        | Wajib               |
| `variant`    | TEXT        | Nullable            |
| `unit_qty`   | INTEGER     | `>= 1`, default `1` |
| `stock`      | INTEGER     | `>= 0`, default `0` |
| `created_at` | TIMESTAMPTZ | Default `NOW()`     |
| `updated_at` | TIMESTAMPTZ | Default `NOW()`     |

### `return_documents`

| Kolom             | Tipe        | Constraint                               |
| ----------------- | ----------- | ---------------------------------------- |
| `id`              | UUID        | Primary key                              |
| `document_number` | TEXT        | Unique, wajib                            |
| `notes`           | TEXT        | Nullable                                 |
| `returned_from`   | TEXT        | Wajib                                    |
| `received_date`   | DATE        | Wajib                                    |
| `status`          | ENUM        | `PENDING`, `MATCHED`, atau `DISCREPANCY` |
| `created_at`      | TIMESTAMPTZ | Default `NOW()`                          |
| `updated_at`      | TIMESTAMPTZ | Default `NOW()`                          |

### `return_items`

| Kolom                | Tipe        | Constraint                                              |
| -------------------- | ----------- | ------------------------------------------------------- |
| `id`                 | UUID        | Primary key                                             |
| `item_id`            | UUID        | Foreign key ke `items`, `ON DELETE RESTRICT`            |
| `return_document_id` | UUID        | Foreign key ke `return_documents`, `ON DELETE RESTRICT` |
| `expected_qty`       | INTEGER     | `>= 1`                                                  |
| `good_qty`           | INTEGER     | Nullable, `>= 0`                                        |
| `damaged_qty`        | INTEGER     | Nullable, `>= 0`                                        |
| `created_at`         | TIMESTAMPTZ | Default `NOW()`                                         |
| `updated_at`         | TIMESTAMPTZ | Default `NOW()`                                         |

Pasangan `return_document_id` dan `item_id` bersifat unik.

## Format Error

Error aplikasi dikirim dalam format JSON. Contoh validasi:

```json
{
  "message": "Invalid request body data",
  "details": {
    "fieldErrors": {
      "name": ["Too small: expected string to have >=1 characters"]
    },
    "formErrors": []
  }
}
```

Status umum:

- `400` — parameter, query, atau body tidak valid
- `401` — session belum login
- `403` — peran tidak memiliki izin
- `404` — resource tidak ditemukan atau foreign key target tidak valid
- `409` — duplikat atau resource masih direferensikan oleh data lain
- `500` — error internal

## Arsitektur Request

```text
HTTP Request
  -> Express route
  -> Better Auth session middleware
  -> Zod validation middleware
  -> Role middleware (untuk endpoint tertentu)
  -> Controller
  -> Service
  -> Repository
  -> PostgreSQL
  -> JSON response
```

Respons dan error HTTP ditangani terpusat oleh controller dan `errorHandler`.

## Testing

Database test harus terpisah dari database development karena suite membersihkan tabel data selama pengujian.

```bash
npm run migrate:test
npm test
```

Test tersedia untuk:

- CRUD dan validasi `items`
- CRUD dan validasi `return-documents`
- CRUD, bulk insert, transaction rollback, dan validasi `return-items`
- UUID tidak valid, data tidak ditemukan, duplikat, dan partial update

Karena seluruh endpoint resource sekarang dilindungi `requireAuth`, test integration yang memanggil aplikasi secara langsung perlu menyediakan atau mem-mock session pengguna yang valid agar tidak menerima `401` pada setiap request.

## Script npm

```bash
npm run dev           # API dan frontend development
npm run dev:api       # API dengan hot reload
npm run dev:web       # Frontend statis melalui serve
npm run migrate       # Jalankan migration development
npm run migrate:test  # Jalankan migration dengan NODE_ENV=test
npm run typecheck     # Pemeriksaan TypeScript tanpa emit
npm run build         # Kompilasi ke folder dist
npm start             # Jalankan hasil build (dist/backend/server.js)
npm test              # Jalankan Vitest
```

## Deployment

Project memiliki entry point Vercel di `api/index.ts` dan konfigurasi `vercel.json` untuk routing API serta frontend statis.

Saat deploy, atur environment variable berikut:

- `NODE_ENV=production`
- `DATABASE_URL`
- `BETTER_AUTH_SECRET`
- `BETTER_AUTH_URL`

Pastikan `BETTER_AUTH_URL` merupakan origin deployment yang dipercaya dan migration sudah diterapkan pada database production.

## Batasan Saat Ini

- Belum ada pencocokan `good_qty + damaged_qty` terhadap `expected_qty`
- Belum ada sinkronisasi stok ketika return diterima atau status berubah
- Belum ada aturan bisnis status yang otomatis mengubah stok
- Pencarian dan filter pada frontend bersifat client-side, bukan query API
- Hanya daftar item yang memiliki paginasi backend
- Belum ada audit log atau riwayat perubahan
- Belum ada page dedicated untuk bulk creation di frontend; endpoint bulk tersedia di API

## Kontribusi

1. Tentukan aturan bisnis sebelum mengubah API.
2. Tambahkan migration jika struktur database berubah.
3. Tambahkan Zod schema untuk request baru.
4. Pertahankan pemisahan controller, service, dan repository.
5. Tambahkan atau perbarui integration test.
6. Jalankan `npm run typecheck` dan `npm test` sebelum merge.
