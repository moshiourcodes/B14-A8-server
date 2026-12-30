
// import dns from "node:dns";
// dns.setServers(["8.8.8.8", "8.8.4.4"]);

// import express from "express";
// import { MongoClient, ObjectId } from "mongodb";
// import cors from "cors";
// import bcrypt from "bcryptjs";
// import { createRemoteJWKSet, jwtVerify } from "jose";
// import "dotenv/config";

// const app = express();
// const PORT = process.env.PORT || 5000;

// // ============================================
// // ENVIRONMENT CONFIGURATION
// // ============================================

// const FRONTEND_URL =
//   process.env.FRONTEND_URL || "http://localhost:3000";

// const ALLOWED_ORIGINS = [
//   "http://localhost:3000",
//   "https://booknook-silk.vercel.app",
//   ...String(FRONTEND_URL)
//     .split(",")
//     .map((origin) => origin.trim())
//     .filter(Boolean),
// ];

// const allowedOrigins = [...new Set(ALLOWED_ORIGINS)];

// const AUTH_ORIGIN = process.env.BETTER_AUTH_URL;

// if (!AUTH_ORIGIN) {
//   throw new Error("BETTER_AUTH_URL is missing from backend .env");
// }

// const JWT_ISSUER =
//   process.env.BETTER_AUTH_JWT_ISSUER || AUTH_ORIGIN;

// const JWT_AUDIENCE =
//   process.env.BETTER_AUTH_JWT_AUDIENCE || AUTH_ORIGIN;

// const JWKS_URL =
//   process.env.BETTER_AUTH_JWKS_URL ||
//   `${AUTH_ORIGIN}/api/auth/jwks`;

// const JWKS = createRemoteJWKSet(new URL(JWKS_URL), {
//   timeoutDuration: 5000,
//   cooldownDuration: 30000,
//   cacheMaxAge: 600000,
// });

// // ============================================
// // MIDDLEWARE
// // ============================================

// app.use(
//   cors({
//     origin(origin, callback) {
//       if (!origin) {
//         return callback(null, undefined);
//       }

//       return callback(
//         null,
//         allowedOrigins.includes(origin) ? origin : false
//       );
//     },
//     methods: ["GET", "POST", "PATCH", "OPTIONS"],
//     allowedHeaders: ["Content-Type", "Authorization"],
//   })
// );

// app.use(express.json());

// // ============================================
// // HELPER FUNCTIONS
// // ============================================

// function normalizeEmail(value) {
//   return typeof value === "string"
//     ? value.trim().toLowerCase()
//     : "";
// }

// // ============================================
// // DATABASE VARIABLES
// // ============================================

// const MONGODB_URI = process.env.MONGODB_URI;

// if (!MONGODB_URI) {
//   throw new Error("MONGODB_URI is missing from backend .env");
// }

// const client = new MongoClient(MONGODB_URI);

// let db;
// let authDb;
// let booksCollection;
// let borrowCollection;
// let usersCollection;

// // ============================================
// // DATABASE CONNECTION
// // ============================================

// async function connectDB() {
//   try {
//     await client.connect();

//     // Existing BookNook application database.
//     // Keep books and borrowing data here.
//     db = client.db("library");

//     // Separate BookNook Better Auth database.
//     authDb = client.db("booknook");

//     // Existing application collections.
//     booksCollection = db.collection("books");
//     borrowCollection = db.collection("borrowedBooks");
//     usersCollection = db.collection("users");

//     // Keep the existing legacy users index.
//     await usersCollection.createIndex(
//       { email: 1 },
//       { unique: true }
//     );

//     console.log("MongoDB connected successfully!");
//     console.log("BookNook application database: library");
//     console.log("BookNook authentication database: booknook");
//   } catch (error) {
//     console.error("MongoDB connection error:", error);
//     process.exit(1);
//   }
// }

// // ============================================
// // BETTER AUTH JWT MIDDLEWARE
// // ============================================

// async function requireAuth(req, res, next) {
//   const authorization = req.get("authorization") || "";

//   const match = /^Bearer\s+(.+)$/i.exec(
//     authorization.trim()
//   );

//   if (!match) {
//     return res.status(401).json({
//       success: false,
//       message: "Missing or invalid Authorization header",
//     });
//   }

//   try {
//     const { payload } = await jwtVerify(match[1], JWKS, {
//       issuer: JWT_ISSUER,
//       audience: JWT_AUDIENCE,
//       algorithms: ["EdDSA"],
//     });

//     if (
//       typeof payload.sub !== "string" ||
//       !payload.sub ||
//       typeof payload.email !== "string" ||
//       !normalizeEmail(payload.email) ||
//       typeof payload.sid !== "string" ||
//       !payload.sid ||
//       typeof payload.iat !== "number" ||
//       typeof payload.exp !== "number"
//     ) {
//       return res.status(401).json({
//         success: false,
//         message: "JWT is missing required claims",
//       });
//     }

//     const userId = payload.sub;

//     const sessionFilter = ObjectId.isValid(payload.sid)
//       ? {
//         _id: new ObjectId(payload.sid),
//         userId,
//         expiresAt: { $gt: new Date() },
//       }
//       : {
//         _id: payload.sid,
//         userId,
//         expiresAt: { $gt: new Date() },
//       };

//     let activeSession;

//     try {
//       // Check the exact active Better Auth session
//       // in the separate BookNook authentication database.
//       activeSession = await authDb
//         .collection("session")
//         .findOne(sessionFilter);
//     } catch (error) {
//       console.error("Session lookup failed:", error.message);

//       return res.status(503).json({
//         success: false,
//         message: "Unable to verify session",
//       });
//     }

//     if (!activeSession) {
//       return res.status(401).json({
//         success: false,
//         message: "Session is no longer active",
//       });
//     }

//     // Identity comes only from verified JWT claims.
//     // Do not trust email from request body or query.
//     req.auth = {
//       userId,
//       sessionId: payload.sid,
//       email: normalizeEmail(payload.email),
//       name:
//         typeof payload.name === "string"
//           ? payload.name.trim()
//           : "",
//       claims: payload,
//     };

//     return next();
//   } catch (error) {
//     // Never log the JWT token or secret material.
//     console.error("JWT verification failed:", error.message);

//     return res.status(401).json({
//       success: false,
//       message: "Invalid or expired token",
//     });
//   }
// }

// // ============================================
// // PUBLIC ROUTES
// // ============================================

// app.get("/", (req, res) => {
//   res.send("BookNook API is running!");
// });

// app.get("/health", (req, res) => {
//   res.status(200).json({
//     success: true,
//     message: "BookNook API is running",
//   });
// });

// // ============================================
// // LEGACY REGISTER API
// // ============================================

// app.post("/auth/register", async (req, res) => {
//   try {
//     const { name, email, photoURL, password } = req.body;

//     if (
//       typeof name !== "string" ||
//       !name.trim() ||
//       typeof email !== "string" ||
//       !email.trim() ||
//       typeof password !== "string" ||
//       !password
//     ) {
//       return res.status(400).json({
//         success: false,
//         message: "Name, email and password are required",
//       });
//     }

//     if (password.length < 8) {
//       return res.status(400).json({
//         success: false,
//         message: "Password must be at least 8 characters",
//       });
//     }

//     const normalizedEmail = email.trim().toLowerCase();

//     const existingUser = await usersCollection.findOne({
//       email: normalizedEmail,
//     });

//     if (existingUser) {
//       return res.status(409).json({
//         success: false,
//         message: "This email is already registered",
//       });
//     }

//     const hashedPassword = await bcrypt.hash(password, 12);

//     const newUser = {
//       name: name.trim(),
//       email: normalizedEmail,
//       photoURL:
//         typeof photoURL === "string" ? photoURL.trim() : "",
//       password: hashedPassword,
//       createdAt: new Date(),
//     };

//     const result = await usersCollection.insertOne(newUser);

//     return res.status(201).json({
//       success: true,
//       message: "Registration successful!",
//       user: {
//         _id: result.insertedId.toString(),
//         name: newUser.name,
//         email: newUser.email,
//         photoURL: newUser.photoURL,
//         createdAt: newUser.createdAt,
//       },
//     });
//   } catch (error) {
//     console.error("Registration error:", error);

//     if (error.code === 11000) {
//       return res.status(409).json({
//         success: false,
//         message: "This email is already registered",
//       });
//     }

//     return res.status(500).json({
//       success: false,
//       message: "Registration failed. Please try again.",
//     });
//   }
// });

// // ============================================
// // LEGACY LOGIN API
// // ============================================

// app.post("/auth/login", async (req, res) => {
//   try {
//     const { email, password } = req.body;

//     if (
//       typeof email !== "string" ||
//       !email.trim() ||
//       typeof password !== "string" ||
//       !password
//     ) {
//       return res.status(400).json({
//         success: false,
//         message: "Email and password are required",
//       });
//     }

//     const normalizedEmail = email.trim().toLowerCase();

//     const user = await usersCollection.findOne({
//       email: normalizedEmail,
//     });

//     if (!user) {
//       return res.status(401).json({
//         success: false,
//         message: "Invalid email or password",
//       });
//     }

//     const isPasswordCorrect = await bcrypt.compare(
//       password,
//       user.password
//     );

//     if (!isPasswordCorrect) {
//       return res.status(401).json({
//         success: false,
//         message: "Invalid email or password",
//       });
//     }

//     return res.status(200).json({
//       success: true,
//       message: "Login successful!",
//       user: {
//         _id: user._id.toString(),
//         name: user.name,
//         email: user.email,
//         photoURL: user.photoURL || "",
//         createdAt: user.createdAt,
//       },
//     });
//   } catch (error) {
//     console.error("Login error:", error);

//     return res.status(500).json({
//       success: false,
//       message: "Login failed. Please try again.",
//     });
//   }
// });

// // ============================================
// // ADD BOOK - PROTECTED
// // ============================================

// app.post("/add-book", requireAuth, async (req, res) => {
//   try {
//     const {
//       title,
//       author,
//       category,
//       copies,
//       image,
//       description,
//     } = req.body;

//     if (
//       typeof title !== "string" ||
//       !title.trim() ||
//       typeof author !== "string" ||
//       !author.trim() ||
//       !category ||
//       typeof image !== "string" ||
//       !image.trim() ||
//       !Number.isInteger(Number(copies)) ||
//       Number(copies) < 1
//     ) {
//       return res.status(400).json({
//         success: false,
//         message: "Please provide valid book information.",
//       });
//     }

//     const newBook = {
//       title: title.trim(),
//       author: author.trim(),
//       category,
//       copies: Number(copies),
//       image: image.trim(),
//       description:
//         typeof description === "string"
//           ? description.trim()
//           : "",
//       username: req.auth.name,
//       email: req.auth.email,
//       createdAt: new Date(),
//     };

//     const result = await booksCollection.insertOne(newBook);

//     return res.status(201).json({
//       success: true,
//       message: "Book added successfully!",
//       book: {
//         _id: result.insertedId,
//         ...newBook,
//       },
//     });
//   } catch (error) {
//     console.error("Error adding book:", error);

//     return res.status(500).json({
//       success: false,
//       message: "Failed to add book",
//     });
//   }
// });

// // ============================================
// // GET ALL BOOKS - PUBLIC
// // ============================================

// app.get("/books", async (req, res) => {
//   try {
//     const books = await booksCollection
//       .find({})
//       .sort({ createdAt: -1, _id: -1 })
//       .toArray();

//     return res.status(200).json({
//       success: true,
//       totalBooks: books.length,
//       books,
//     });
//   } catch (error) {
//     console.error("Error fetching books:", error);

//     return res.status(500).json({
//       success: false,
//       message: "Failed to fetch books",
//     });
//   }
// });

// // ============================================
// // BORROW BOOK - PROTECTED
// // ============================================

// app.post("/borrow-book", requireAuth, async (req, res) => {
//   try {
//     const { bookId } = req.body;

//     if (typeof bookId !== "string" || !bookId.trim()) {
//       return res.status(400).json({
//         success: false,
//         message: "Book ID is required",
//       });
//     }

//     if (!ObjectId.isValid(bookId)) {
//       return res.status(400).json({
//         success: false,
//         message: "Invalid book ID",
//       });
//     }

//     const bookObjectId = new ObjectId(bookId);

//     const updateResult = await booksCollection.updateOne(
//       {
//         _id: bookObjectId,
//         copies: { $gt: 0 },
//       },
//       {
//         $inc: { copies: -1 },
//       }
//     );

//     if (updateResult.matchedCount === 0) {
//       const bookExists = await booksCollection.findOne({
//         _id: bookObjectId,
//       });

//       if (!bookExists) {
//         return res.status(404).json({
//           success: false,
//           message: "Book not found",
//         });
//       }

//       return res.status(409).json({
//         success: false,
//         message: "Sorry, this book is not available",
//       });
//     }

//     const book = await booksCollection.findOne({
//       _id: bookObjectId,
//     });

//     const borrowedAt = new Date();

//     const dueDate = new Date(borrowedAt);
//     dueDate.setDate(dueDate.getDate() + 7);

//     const borrowData = {
//       bookId: bookObjectId,
//       title: book.title,
//       image: book.image || book.imageUrl || "",
//       author: book.author || "",
//       username: req.auth.name,
//       email: req.auth.email,
//       borrowedAt,
//       dueDate,
//       status: "borrowed",
//       createdAt: new Date(),
//     };

//     let borrowResult;

//     try {
//       borrowResult = await borrowCollection.insertOne(borrowData);
//     } catch (insertError) {
//       // Restore book copy if borrow insertion fails.
//       await booksCollection.updateOne(
//         { _id: bookObjectId },
//         { $inc: { copies: 1 } }
//       );

//       throw insertError;
//     }

//     return res.status(201).json({
//       success: true,
//       message: "Book borrowed successfully!",
//       borrow: {
//         _id: borrowResult.insertedId.toString(),
//         ...borrowData,
//       },
//     });
//   } catch (error) {
//     console.error("Error borrowing book:", error);

//     return res.status(500).json({
//       success: false,
//       message: "Failed to borrow book",
//     });
//   }
// });

// // ============================================
// // GET MY BORROWS - PROTECTED
// // ============================================

// app.get("/my-borrows", requireAuth, async (req, res) => {
//   try {
//     const borrows = await borrowCollection
//       .find({
//         email: req.auth.email,
//         status: "borrowed",
//       })
//       .sort({ borrowedAt: -1 })
//       .toArray();

//     return res.status(200).json({
//       success: true,
//       totalBorrows: borrows.length,
//       borrows,
//     });
//   } catch (error) {
//     console.error("Error fetching borrowed books:", error);

//     return res.status(500).json({
//       success: false,
//       message: "Failed to fetch borrowed books",
//     });
//   }
// });

// // ============================================
// // RETURN BOOK - PROTECTED
// // ============================================

// app.post("/return-book", requireAuth, async (req, res) => {
//   try {
//     const { borrowId } = req.body;

//     if (!ObjectId.isValid(borrowId || "")) {
//       return res.status(400).json({
//         success: false,
//         message: "Valid borrow ID is required",
//       });
//     }

//     const borrowObjectId = new ObjectId(borrowId);

//     const existingBorrow = await borrowCollection.findOne({
//       _id: borrowObjectId,
//     });

//     if (!existingBorrow) {
//       return res.status(404).json({
//         success: false,
//         message: "Borrow record not found or already returned",
//       });
//     }

//     // Ownership is checked against the verified JWT identity.
//     if (
//       normalizeEmail(existingBorrow.email) !== req.auth.email
//     ) {
//       return res.status(403).json({
//         success: false,
//         message: "Token is not authorized for this account",
//       });
//     }

//     const borrow = await borrowCollection.findOneAndUpdate(
//       {
//         _id: borrowObjectId,
//         email: req.auth.email,
//         status: "borrowed",
//       },
//       {
//         $set: {
//           status: "returned",
//           returnedAt: new Date(),
//         },
//       },
//       {
//         returnDocument: "before",
//       }
//     );

//     if (!borrow) {
//       return res.status(404).json({
//         success: false,
//         message: "Borrow record not found or already returned",
//       });
//     }

//     const bookResult = await booksCollection.updateOne(
//       { _id: borrow.bookId },
//       { $inc: { copies: 1 } }
//     );

//     if (bookResult.matchedCount === 0) {
//       await borrowCollection.updateOne(
//         {
//           _id: borrow._id,
//           status: "returned",
//         },
//         {
//           $set: { status: "borrowed" },
//           $unset: { returnedAt: "" },
//         }
//       );

//       return res.status(404).json({
//         success: false,
//         message: "Book not found",
//       });
//     }

//     return res.status(200).json({
//       success: true,
//       message: "Book returned successfully!",
//     });
//   } catch (error) {
//     console.error("Error returning book:", error);

//     return res.status(500).json({
//       success: false,
//       message: "Failed to return book",
//     });
//   }
// });

// // ============================================
// // START SERVER
// // ============================================

// async function startServer() {
//   await connectDB();

//   app.listen(PORT, () => {
//     console.log(`BookNook API running at http://localhost:${PORT}`);
//   });
// }

// startServer();

// export default app;




















import dns from "node:dns";
dns.setServers(["8.8.8.8", "8.8.4.4"]);

import express from "express";
import { MongoClient, ObjectId } from "mongodb";
import cors from "cors";
import bcrypt from "bcryptjs";
import { createRemoteJWKSet, jwtVerify } from "jose";
import "dotenv/config";

// ============================================
// SERVER CONFIGURATION
// ============================================

const app = express();
const PORT = process.env.PORT || 5000;

// ============================================
// ENVIRONMENT CONFIGURATION
// ============================================

const FRONTEND_URL =
  process.env.FRONTEND_URL || "http://localhost:3000";

const ALLOWED_ORIGINS = [
  "http://localhost:3000",
  "https://booknook-silk.vercel.app",
  ...String(FRONTEND_URL)
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
];

const allowedOrigins = [...new Set(ALLOWED_ORIGINS)];

const AUTH_ORIGIN = process.env.BETTER_AUTH_URL;

if (!AUTH_ORIGIN) {
  throw new Error("BETTER_AUTH_URL is missing from backend .env");
}

const JWT_ISSUER =
  process.env.BETTER_AUTH_JWT_ISSUER || AUTH_ORIGIN;

const JWT_AUDIENCE =
  process.env.BETTER_AUTH_JWT_AUDIENCE || AUTH_ORIGIN;

const JWKS_URL =
  process.env.BETTER_AUTH_JWKS_URL ||
  `${AUTH_ORIGIN}/api/auth/jwks`;

const JWKS = createRemoteJWKSet(new URL(JWKS_URL), {
  timeoutDuration: 5000,
  cooldownDuration: 30000,
  cacheMaxAge: 600000,
});

// ============================================
// MIDDLEWARE
// ============================================

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) {
        return callback(null, undefined);
      }

      return callback(
        null,
        allowedOrigins.includes(origin) ? origin : false
      );
    },
    methods: ["GET", "POST", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use(express.json());

// ============================================
// HELPER FUNCTIONS
// ============================================

function normalizeEmail(value) {
  return typeof value === "string"
    ? value.trim().toLowerCase()
    : "";
}

function getIdCandidates(value) {
  if (typeof value !== "string" || !value) {
    return [];
  }

  if (ObjectId.isValid(value)) {
    return [value, new ObjectId(value)];
  }

  return [value];
}

// ============================================
// DATABASE CONFIGURATION
// ============================================

const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  throw new Error("MONGODB_URI is missing from backend .env");
}

const client = new MongoClient(MONGODB_URI);

let db;
let authDb;

let booksCollection;
let borrowCollection;
let usersCollection;

// ============================================
// DATABASE CONNECTION
// ============================================

async function connectDB() {
  try {
    await client.connect();

    // Existing BookNook application database.
    db = client.db("library");

    // Separate BookNook Better Auth database.
    authDb = client.db("booknook");

    // Existing collections remain unchanged.
    booksCollection = db.collection("books");
    borrowCollection = db.collection("borrowedBooks");
    usersCollection = db.collection("users");

    await usersCollection.createIndex(
      { email: 1 },
      { unique: true }
    );

    console.log("MongoDB connected successfully!");
    console.log("Application database: library");
    console.log("Authentication database: booknook");
  } catch (error) {
    console.error("MongoDB connection error:", error);
    process.exit(1);
  }
}

// ============================================
// BETTER AUTH JWT MIDDLEWARE
// ============================================

async function requireAuth(req, res, next) {
  const authorization = req.get("authorization") || "";

  const match = /^Bearer\s+(.+)$/i.exec(
    authorization.trim()
  );

  if (!match) {
    return res.status(401).json({
      success: false,
      message: "Missing or invalid Authorization header",
    });
  }

  try {
    // Verify JWT signature and standard claims.
    const { payload } = await jwtVerify(match[1], JWKS, {
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      algorithms: ["EdDSA"],
    });

    // Validate required JWT claims.
    if (
      typeof payload.sub !== "string" ||
      !payload.sub ||
      typeof payload.email !== "string" ||
      !normalizeEmail(payload.email) ||
      typeof payload.sid !== "string" ||
      !payload.sid ||
      typeof payload.iat !== "number" ||
      typeof payload.exp !== "number"
    ) {
      return res.status(401).json({
        success: false,
        message: "JWT is missing required claims",
      });
    }

    const userId = payload.sub;
    const sessionId = payload.sid;

    // Support both String and ObjectId MongoDB IDs.
    const sessionIdCandidates = getIdCandidates(sessionId);
    const userIdCandidates = getIdCandidates(userId);

    if (
      sessionIdCandidates.length === 0 ||
      userIdCandidates.length === 0
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid session or user ID",
      });
    }

    let activeSession;

    try {
      activeSession = await authDb
        .collection("session")
        .findOne({
          _id: { $in: sessionIdCandidates },
          userId: { $in: userIdCandidates },
          expiresAt: {
            $gt: new Date(),
          },
        });
    } catch (error) {
      console.error("Session lookup failed:", error.message);

      return res.status(503).json({
        success: false,
        message: "Unable to verify session",
      });
    }

    if (!activeSession) {
      return res.status(401).json({
        success: false,
        message: "Session is no longer active",
      });
    }

    // Identity comes from verified JWT claims only.
    req.auth = {
      userId,
      sessionId,
      email: normalizeEmail(payload.email),
      name:
        typeof payload.name === "string"
          ? payload.name.trim()
          : "",
      claims: payload,
    };

    return next();
  } catch (error) {
    // Never log JWT tokens or secret material.
    console.error("JWT verification failed:", error.message);

    return res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
  }
}

// ============================================
// PUBLIC ROUTES
// ============================================

app.get("/", (req, res) => {
  res.send("BookNook API is running!");
});

app.get("/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "BookNook API is running",
  });
});

// ============================================
// LEGACY REGISTER API
// ============================================

app.post("/auth/register", async (req, res) => {
  try {
    const { name, email, photoURL, password } = req.body;

    if (
      typeof name !== "string" ||
      !name.trim() ||
      typeof email !== "string" ||
      !email.trim() ||
      typeof password !== "string" ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Name, email and password are required",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 8 characters",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await usersCollection.findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "This email is already registered",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const newUser = {
      name: name.trim(),
      email: normalizedEmail,
      photoURL:
        typeof photoURL === "string" ? photoURL.trim() : "",
      password: hashedPassword,
      createdAt: new Date(),
    };

    const result = await usersCollection.insertOne(newUser);

    return res.status(201).json({
      success: true,
      message: "Registration successful!",
      user: {
        _id: result.insertedId.toString(),
        name: newUser.name,
        email: newUser.email,
        photoURL: newUser.photoURL,
        createdAt: newUser.createdAt,
      },
    });
  } catch (error) {
    console.error("Registration error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "This email is already registered",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Registration failed. Please try again.",
    });
  }
});

// ============================================
// LEGACY LOGIN API
// ============================================

app.post("/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (
      typeof email !== "string" ||
      !email.trim() ||
      typeof password !== "string" ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const user = await usersCollection.findOne({
      email: normalizedEmail,
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const isPasswordCorrect = await bcrypt.compare(
      password,
      user.password
    );

    if (!isPasswordCorrect) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Login successful!",
      user: {
        _id: user._id.toString(),
        name: user.name,
        email: user.email,
        photoURL: user.photoURL || "",
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      success: false,
      message: "Login failed. Please try again.",
    });
  }
});

// ============================================
// ADD BOOK - PROTECTED
// ============================================

app.post("/add-book", requireAuth, async (req, res) => {
  try {
    const {
      title,
      author,
      category,
      copies,
      image,
      description,
    } = req.body;

    if (
      typeof title !== "string" ||
      !title.trim() ||
      typeof author !== "string" ||
      !author.trim() ||
      !category ||
      typeof image !== "string" ||
      !image.trim() ||
      !Number.isInteger(Number(copies)) ||
      Number(copies) < 1
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid book information.",
      });
    }

    const newBook = {
      title: title.trim(),
      author: author.trim(),
      category,
      copies: Number(copies),
      image: image.trim(),
      description:
        typeof description === "string"
          ? description.trim()
          : "",
      username: req.auth.name,
      email: req.auth.email,
      createdAt: new Date(),
    };

    const result = await booksCollection.insertOne(newBook);

    return res.status(201).json({
      success: true,
      message: "Book added successfully!",
      book: {
        _id: result.insertedId,
        ...newBook,
      },
    });
  } catch (error) {
    console.error("Error adding book:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to add book",
    });
  }
});

// ============================================
// GET ALL BOOKS - PUBLIC
// ============================================

app.get("/books", async (req, res) => {
  try {
    const books = await booksCollection
      .find({})
      .sort({ createdAt: -1, _id: -1 })
      .toArray();

    return res.status(200).json({
      success: true,
      totalBooks: books.length,
      books,
    });
  } catch (error) {
    console.error("Error fetching books:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch books",
    });
  }
});

// ============================================
// BORROW BOOK - PROTECTED
// ============================================

app.post("/borrow-book", requireAuth, async (req, res) => {
  try {
    const { bookId } = req.body;

    if (typeof bookId !== "string" || !bookId.trim()) {
      return res.status(400).json({
        success: false,
        message: "Book ID is required",
      });
    }

    if (!ObjectId.isValid(bookId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid book ID",
      });
    }

    const bookObjectId = new ObjectId(bookId);

    const updateResult = await booksCollection.updateOne(
      {
        _id: bookObjectId,
        copies: { $gt: 0 },
      },
      {
        $inc: { copies: -1 },
      }
    );

    if (updateResult.matchedCount === 0) {
      const bookExists = await booksCollection.findOne({
        _id: bookObjectId,
      });

      if (!bookExists) {
        return res.status(404).json({
          success: false,
          message: "Book not found",
        });
      }

      return res.status(409).json({
        success: false,
        message: "Sorry, this book is not available",
      });
    }

    const book = await booksCollection.findOne({
      _id: bookObjectId,
    });

    const borrowedAt = new Date();

    const dueDate = new Date(borrowedAt);
    dueDate.setDate(dueDate.getDate() + 7);

    const borrowData = {
      bookId: bookObjectId,
      title: book.title,
      image: book.image || book.imageUrl || "",
      author: book.author || "",
      username: req.auth.name,
      email: req.auth.email,
      borrowedAt,
      dueDate,
      status: "borrowed",
      createdAt: new Date(),
    };

    let borrowResult;

    try {
      borrowResult = await borrowCollection.insertOne(borrowData);
    } catch (insertError) {
      await booksCollection.updateOne(
        { _id: bookObjectId },
        { $inc: { copies: 1 } }
      );

      throw insertError;
    }

    return res.status(201).json({
      success: true,
      message: "Book borrowed successfully!",
      borrow: {
        _id: borrowResult.insertedId.toString(),
        ...borrowData,
      },
    });
  } catch (error) {
    console.error("Error borrowing book:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to borrow book",
    });
  }
});

// ============================================
// GET MY BORROWS - PROTECTED
// ============================================

app.get("/my-borrows", requireAuth, async (req, res) => {
  try {
    const borrows = await borrowCollection
      .find({
        email: req.auth.email,
        status: "borrowed",
      })
      .sort({ borrowedAt: -1 })
      .toArray();

    return res.status(200).json({
      success: true,
      totalBorrows: borrows.length,
      borrows,
    });
  } catch (error) {
    console.error("Error fetching borrowed books:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch borrowed books",
    });
  }
});

// ============================================
// RETURN BOOK - PROTECTED
// ============================================

app.post("/return-book", requireAuth, async (req, res) => {
  try {
    const { borrowId } = req.body;

    if (!ObjectId.isValid(borrowId || "")) {
      return res.status(400).json({
        success: false,
        message: "Valid borrow ID is required",
      });
    }

    const borrowObjectId = new ObjectId(borrowId);

    const existingBorrow = await borrowCollection.findOne({
      _id: borrowObjectId,
    });

    if (!existingBorrow) {
      return res.status(404).json({
        success: false,
        message: "Borrow record not found or already returned",
      });
    }

    if (
      normalizeEmail(existingBorrow.email) !== req.auth.email
    ) {
      return res.status(403).json({
        success: false,
        message: "Token is not authorized for this account",
      });
    }

    const borrow = await borrowCollection.findOneAndUpdate(
      {
        _id: borrowObjectId,
        email: req.auth.email,
        status: "borrowed",
      },
      {
        $set: {
          status: "returned",
          returnedAt: new Date(),
        },
      },
      {
        returnDocument: "before",
      }
    );

    if (!borrow) {
      return res.status(404).json({
        success: false,
        message: "Borrow record not found or already returned",
      });
    }

    const bookResult = await booksCollection.updateOne(
      { _id: borrow.bookId },
      { $inc: { copies: 1 } }
    );

    if (bookResult.matchedCount === 0) {
      await borrowCollection.updateOne(
        {
          _id: borrow._id,
          status: "returned",
        },
        {
          $set: { status: "borrowed" },
          $unset: { returnedAt: "" },
        }
      );

      return res.status(404).json({
        success: false,
        message: "Book not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Book returned successfully!",
    });
  } catch (error) {
    console.error("Error returning book:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to return book",
    });
  }
});

// ============================================
// START SERVER
// ============================================

async function startServer() {
  await connectDB();

  app.listen(PORT, () => {
    console.log(
      `BookNook API running at http://localhost:${PORT}`
    );
  });
}

startServer();

export default app;
