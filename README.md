# BookNook API | Backend Service

**A RESTful backend service for managing digital library operations.**

BookNook API powers the BookNook library platform by handling server-side operations, database communication, authentication, authorization, and book borrowing workflows.

The service provides a structured API layer between the frontend application and MongoDB.

## ⚡ Backend Overview

| Component | Technology |
|---|---|
| Runtime | Node.js |
| Server Framework | Express.js |
| Language | JavaScript |
| Database | MongoDB Atlas |
| Authentication | Better Auth |
| Token Verification | JWT / JOSE |
| Password Hashing | bcryptjs |
| Cross-Origin Requests | CORS |
| Deployment | Vercel |

## 🧩 Core Backend Modules

### 1. Book Management
- Retrieve all available books.
- Add new books to the collection.
- Store book information and availability.
- Update available copies during borrowing and returning.

### 2. Borrowing Management
- Process book borrowing requests.
- Verify available book copies.
- Record borrower information.
- Set a seven-day borrowing period.
- Maintain borrowing and return status.

### 3. Return Management
- Verify borrowing records.
- Validate ownership before returning a book.
- Update return status and timestamp.
- Restore available book copies.

### 4. Authentication & Authorization
- Integrate Better Auth with MongoDB.
- Support email/password and Google authentication.
- Verify JWT signatures through JWKS.
- Validate token issuer, audience, and expiration.
- Check the associated active authentication session.
- Restrict protected operations to authenticated users.

## 🔌 API Reference

**Production API:**  
https://booknook-server-liard-six.vercel.app

### System Endpoints

| HTTP | Route | Purpose |
|---|---|---|
| GET | `/` | API welcome response |
| GET | `/health` | Server health status |

### Library Endpoints

| HTTP | Route | Purpose | Access |
|---|---|---|---|
| GET | `/books` | Retrieve book collection | Public |
| POST | `/add-book` | Create a book record | Protected |

### Borrowing Endpoints

| HTTP | Route | Purpose | Access |
|---|---|---|---|
| POST | `/borrow-book` | Create borrowing record | Protected |
| GET | `/my-borrows` | Retrieve personal borrow records | Protected |
| POST | `/return-book` | Process book return | Protected |

### Legacy Authentication Endpoints

| HTTP | Route | Purpose |
|---|---|---|
| POST | `/auth/register` | Register a legacy user |
| POST | `/auth/login` | Authenticate a legacy user |

## 🗃️ Database Design

MongoDB Atlas is used for persistent storage.

**Database: `library`**

| Collection | Responsibility |
|---|---|
| `books` | Book records and available copies |
| `borrowedBooks` | Borrowing history and return status |
| `users` | Legacy user records |

**Database: `booknook`**

Better Auth manages its authentication-related collections:

- `user`
- `session`
- `account`
- `verification`
- `jwks`

Separating application data from authentication data keeps the backend database responsibilities organized.

## 🔒 Security Architecture

BookNook uses token-based API protection.

- JWT signature verification using the Better Auth JWKS endpoint.
- EdDSA algorithm validation.
- Issuer and audience verification.
- Token expiration validation.
- Active session verification against MongoDB.
- Server-side identity extraction from verified token claims.
- Borrowing ownership validation.
- CORS origin restrictions.
- Password hashing for legacy authentication.

Protected API requests must include:

```http
Authorization: Bearer YOUR_JWT_TOKEN
Content-Type: application/json
```

## 📁 Server Directory Structure

```text
cat-ron-server/
│
├── index.js
├── package.json
├── package-lock.json
├── vercel.json
├── .gitignore
├── .env
└── README.md
```

## 🚀 Getting Started

### Prerequisites

- Node.js
- npm
- MongoDB Atlas account
- Git

### Installation

```bash
git clone YOUR_SERVER_REPOSITORY_URL
cd cat-ron-server
npm install
```

### Environment Configuration

Create a `.env` file:

```env
PORT=5000

MONGODB_URI=your_mongodb_connection_string

FRONTEND_URL=http://localhost:3000

BETTER_AUTH_URL=http://localhost:3000

BETTER_AUTH_JWT_ISSUER=http://localhost:3000

BETTER_AUTH_JWT_AUDIENCE=http://localhost:3000

BETTER_AUTH_JWKS_URL=http://localhost:3000/api/auth/jwks
```

Never commit environment secrets or database credentials.

### Start Development Server

```bash
npm run dev
```

Local server:

`http://localhost:5000`

## 🧪 API Testing

You can test the public endpoints using Postman, Thunder Client, or a browser.

**Health check:**

```http
GET /health
```

**Retrieve books:**

```http
GET /books
```

For protected endpoints, obtain a valid JWT from the frontend authentication flow and include it in the Authorization header.

## 🌍 Production Deployment

The backend is hosted on Vercel.

- Hosting: Vercel
- Database: MongoDB Atlas
- Authentication: Better Auth
- API communication: HTTPS

**Production Health Check:**  
https://booknook-server-liard-six.vercel.app/health

## 🔮 Project Purpose

BookNook API is designed to provide a reliable backend foundation for digital library operations, including book discovery, borrowing, returning, and secure user access.

## 👨‍💻 Author

**MD Moshiour Rahaman Munna**

- GitHub: https://github.com/moshiourcodes
- LinkedIn: https://www.linkedin.com/in/moshiour-rahaman-munna-275145380/

---

**BookNook API — Powering a smarter digital library.**
