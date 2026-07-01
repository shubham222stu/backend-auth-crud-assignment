# Scalable REST API with Authentication & Role-Based Access Control (RBAC)

This repository contains a full-stack intern assignment implementing a secure, scalable REST API built with **Node.js, TypeScript, Express, and Prisma (SQLite/Postgres)**, and an interactive frontend UI built with **React and Vite (Vanilla CSS)**.

---

## 🚀 Quick Start Setup

This project is set up as an **npm workspaces monorepo**. You can manage and run both the backend and frontend simultaneously from the root directory.

### Prerequisites
- Node.js (v18.x or higher recommended)
- npm (v9.x or higher)

### 1. Installation
Clone the repository, navigate to the project directory, and run the installation script at the root:
```bash
npm install
```
*This installs root dependencies (like `concurrently`) and triggers workspace setup, downloading all packages for both `/backend` and `/frontend` automatically.*

### 2. Database Migrations
Generate the Prisma Client and migrate the local SQLite database schema:
```bash
npx prisma generate --schema=backend/prisma/schema.prisma
npx prisma migrate dev --name init --schema=backend/prisma/schema.prisma
```
*Note: This creates a local SQLite file (`backend/prisma/dev.db`) and sets up the tables. To switch to **PostgreSQL** or **MySQL** in production, simply update the `provider` in `schema.prisma` and add a `DATABASE_URL` to your `.env`.*

### 3. Run Development Servers
To start the backend (Express API on port `5000`) and the frontend (Vite React app on port `3000`) concurrently:
```bash
npm run dev
```
Open your browser and navigate to **[http://localhost:3000](http://localhost:3000)**.

---

## 📁 Repository Structure

```
/
├── package.json               # Root monorepo manager
├── README.md                  # Detailed project write-up
├── backend/                   # REST API backend workspace
│   ├── package.json
│   ├── tsconfig.json
│   ├── api_collection.json    # Postman workspace import collection
│   ├── prisma/
│   │   ├── schema.prisma      # DB schema models (User, Task)
│   │   └── dev.db             # Local SQLite database file
│   └── src/
│       ├── config/            # Env and DB singleton configs
│       ├── controllers/       # Route request & validation handlers
│       ├── middlewares/       # JWT auth, role validation, Zod validation
│       ├── routes/            # API Route maps (auth, tasks, admin)
│       ├── utils/             # Winston logger, Bcrypt/JWT utilities
│       ├── swagger.ts         # Swagger JSDoc configurations
│       └── index.ts           # Server setup & configuration
└── frontend/                  # React dashboard frontend workspace
    ├── package.json
    ├── vite.config.ts         # Proxy maps '/api' to backend (port 5000)
    ├── index.html
    └── src/
        ├── components/        # Isolated UI components
        ├── context/           # AuthContext managing token validation
        ├── pages/             # Login, Register, & Dashboard views
        ├── App.tsx            # Session checks & view routing
        ├── index.css          # Dark space / Glassmorphism custom variables
        └── main.tsx
```

---

## 🛡️ Security Features
1. **Password Hashing**: Done using `bcryptjs` with a cost factor of 10. Passwords are never stored in plaintext.
2. **JWT Authentication**: Secure stateless tokens are issued upon login, signed with a secret key, and expire in 24 hours.
3. **Role-Based Access Control (RBAC)**: Enforced via Express middleware. Endpoints require specific roles (`USER` vs `ADMIN`). Regular users can only access their own tasks; admins can query system stats and manage all user tasks.
4. **Input Validation**: Centralized validation using `zod` schema definitions. Malformed or invalid payloads are blocked at the router layer before querying the database, preventing injection or corrupt data.
5. **CORS Handling**: Configured securely to allow specific methods (`GET, POST, PUT, DELETE`) and authorization headers.

---

## 📖 API Documentation & Testing

### 1. Swagger Interactive Docs
Start the server and visit:
👉 **[http://localhost:5000/api-docs](http://localhost:5000/api-docs)**
This provides a visual interface detailing endpoints, parameter requirements, JWT authorization, and sample response models.

### 2. Postman Collection
An export of the Postman Workspace collection is available at [backend/api_collection.json](file:///c:/Users/USER/OneDrive/Pictures/Screenshots/sde/backend1/backend/api_collection.json).
- Import this file into Postman.
- Set the `base_url` variable (defaults to `http://localhost:5000`).
- The login requests are pre-configured with a test script that automatically extracts and saves the JWT to the `token` variable, so you can execute protected CRUD requests instantly without copy-pasting.

### API Endpoint Map (v1)
| Endpoint | Method | Security | Allowed Roles | Description |
| :--- | :--- | :--- | :--- | :--- |
| `/health` | GET | Public | All | Verify server health status |
| `/api/v1/auth/register` | POST | Public | All | Register name, email, password, role |
| `/api/v1/auth/login` | POST | Public | All | Validate credentials, returns JWT |
| `/api/v1/auth/me` | GET | JWT Required | USER, ADMIN | Returns session verification details |
| `/api/v1/tasks` | GET | JWT Required | USER, ADMIN | Fetches tasks (User gets own, Admin gets all) |
| `/api/v1/tasks` | POST | JWT Required | USER, ADMIN | Creates new task for the session user |
| `/api/v1/tasks/:id` | GET | JWT Required | USER (Owner), ADMIN | Fetch specific task detail |
| `/api/v1/tasks/:id` | PUT | JWT Required | USER (Owner), ADMIN | Updates task title, status, or priority |
| `/api/v1/tasks/:id` | DELETE | JWT Required | USER (Owner), ADMIN | Deletes task entry from database |
| `/api/v1/admin/stats` | GET | JWT Required | ADMIN Only | Fetch system-wide database analytics |

---

## 📊 Database Models

### User Table (`users`)
- `id` (String, UUID Primary Key)
- `email` (String, Unique)
- `passwordHash` (String)
- `name` (String)
- `role` (String, default: "USER")
- `createdAt` & `updatedAt` (DateTime)

### Task Table (`tasks`)
- `id` (String, UUID Primary Key)
- `title` (String)
- `description` (String, Optional)
- `status` (String, default: "TODO") - *Values: `TODO`, `IN_PROGRESS`, `DONE`*
- `priority` (String, default: "MEDIUM") - *Values: `LOW`, `MEDIUM`, `HIGH`*
- `userId` (String, Foreign Key mapping to `users.id`)
- `createdAt` & `updatedAt` (DateTime)

---

## 📈 System Scalability Note
To scale this application to support millions of requests and extensive data, we should apply the following production architectural patterns:

### 1. Load Balancing & Stateless Horizontal Scaling
- **Stateless App Nodes**: The backend is stateless. Session details are not saved in server memory (relying on JWTs instead). This allows running multiple instances of the Express service behind a load balancer (e.g., **NGINX**, **AWS ALB**, or **HAProxy**).
- **Process Management**: Use **PM2** in cluster mode to automatically spin up worker instances corresponding to the number of CPU cores available on the server node.

### 2. High-Performance Caching (Redis)
- **Session & Metadata Caching**: User profiles and validation logs can be cached in a **Redis** cluster. Before making database queries on protected routes (like `/api/v1/auth/me` or check rules), check the Redis cache.
- **Task List Query Caching**: Since task retrieval is read-heavy, results for specific filters can be stored in Redis. The cache is invalidated or updated when a write action occurs (`POST`, `PUT`, `DELETE`).

### 3. Database Scaling & Pooling
- **Connection Pooling**: SQLite is swapped for a robust relational database like **PostgreSQL**. A connection pooler like **PgBouncer** is placed in front of the database to prevent the application cluster from exhausting database connection limits.
- **Read-Write Splitting**: Set up a PostgreSQL primary instance for write queries (`POST`/`PUT`/`DELETE`) and replica instances for read-heavy operations (`GET` tasks/stats).
- **Indexing**: Database indexes are added to search-critical columns, specifically `userId` and `email` to accelerate query processing.

### 4. Microservices Decomposition
- **Service Partitioning**: As user traffic increases, the monorepo can be split into microservices:
  - **Auth Service**: Manages accounts, hashes, roles, and issues tokens.
  - **Task Service**: Manages task creation, modification, and user dependencies.
- **Communication Protocol**: Services communicate asynchronously via event brokers (e.g., **Apache Kafka** or **RabbitMQ**) to handle system metrics and logging, and synchronously via **gRPC** for low-latency internal queries.
