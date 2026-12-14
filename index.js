import express from "express";
import { MongoClient, ObjectId } from "mongodb";
import cors from "cors";
import bcrypt from "bcryptjs";
import { createRemoteJWKSet, jwtVerify } from "jose";
import "dotenv/config";

const app = express();
const PORT = process.env.PORT || 5000;

const FRONTEND_URL = (
  process.env.FRONTEND_URL || "http://localhost:3000"
).replace(/\/+$/, "");
const BETTER_AUTH_URL = (process.env.BETTER_AUTH_URL || FRONTEND_URL).replace(
  /\/+$/,
  "",
);
const JWKS = createRemoteJWKSet(new URL(`${BETTER_AUTH_URL}/api/auth/jwks`));

app.use(
  cors({
    origin: FRONTEND_URL,
    methods: ["GET", "POST", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);

app.use(express.json());

async function requireAuth(req, res, next) {
  const authorization = req.get("authorization") || "";
  const match = /^Bearer\s+(.+)$/i.exec(authorization.trim());

  if (!match) {
    return res.status(401).json({
      success: false,
      message: "Missing or invalid Authorization header",
    });
  }

  try {
    const { payload } = await jwtVerify(match[1], JWKS, {
      issuer: BETTER_AUTH_URL,
      audience: BETTER_AUTH_URL,
    });

    if (
      typeof payload.sub !== "string" ||
      !payload.sub ||
      typeof payload.email !== "string" ||
      !payload.email ||
      typeof payload.iat !== "number" ||
      typeof payload.exp !== "number"
    ) {
      return res.status(401).json({
        success: false,
        message: "JWT is missing required claims",
      });
    }

    let activeSession;
    try {
      // Better Auth's MongoDB adapter stores reference ids (session.userId)
      // as ObjectIds, while JWT `sub` claims are plain strings. Match both
      // shapes so a valid token isn't rejected as an expired session.
      const userId = payload.sub;
      activeSession = await authDb.collection("session").findOne({
        $or: ObjectId.isValid(userId)
          ? [{ userId }, { userId: new ObjectId(userId) }]
          : [{ userId }],
        expiresAt: { $gt: new Date() },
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

    const identityBoundRoutes = ["/my-borrows", "/return-book", "/borrow-book"];
    const requestedEmail = req.query?.email ?? req.body?.email;

    if (
      identityBoundRoutes.includes(req.path) &&
      typeof requestedEmail === "string" &&
      requestedEmail.trim() &&
      requestedEmail.trim().toLowerCase() !== payload.email.trim().toLowerCase()
    ) {
      return res.status(403).json({
        success: false,
        message: "Token is not authorized for this account",
      });
    }

    req.auth = {
      userId: payload.sub,
      email: payload.email,
      name: payload.name,
      claims: payload,
    };

    return next();
  } catch (error) {
    console.error("JWT verification failed:", error.message);
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
  }
}

if (!process.env.MONGODB_URI) {
  throw new Error("MONGODB_URI is missing from your backend .env file");
}

const client = new MongoClient(process.env.MONGODB_URI);

let db;
let authDb;
let booksCollection;
let borrowCollection;
let usersCollection;

async function connectDB() {
  try {
    await client.connect();

    db = client.db("library");

    authDb = client.db();

    booksCollection = db.collection("books");
    borrowCollection = db.collection("borrowedBooks");
    usersCollection = db.collection("users");

    await usersCollection.createIndex({ email: 1 }, { unique: true });

    console.log("MongoDB connected successfully!");
  } catch (error) {
    console.error("MongoDB connection error:", error);
    process.exit(1);
  }
}

app.get("/", (req, res) => {
  res.send("BookNook API is running!");
});

app.get("/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "BookNook API is running",
  });
});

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
      photoURL: typeof photoURL === "string" ? photoURL.trim() : "",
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

    const isPasswordCorrect = await bcrypt.compare(password, user.password);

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

app.post("/add-book", requireAuth, async (req, res) => {
  try {
    const {
      title,
      author,
      category,
      copies,
      image,
      description,
      username,
      email,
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
      description: typeof description === "string" ? description.trim() : "",
      username: typeof username === "string" ? username.trim() : "",
      email: typeof email === "string" ? email.trim().toLowerCase() : "",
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

app.post("/borrow-book", requireAuth, async (req, res) => {
  try {
    const { bookId, username, email } = req.body;

    if (
      typeof bookId !== "string" ||
      typeof username !== "string" ||
      !username.trim() ||
      typeof email !== "string" ||
      !email.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Book ID, username and email are required",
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
      },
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
      username: username.trim(),
      email: email.trim().toLowerCase(),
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
        { $inc: { copies: 1 } },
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

app.get("/my-borrows", requireAuth, async (req, res) => {
  try {
    const email = req.query.email;

    if (typeof email !== "string" || !email.trim()) {
      return res.status(400).json({
        success: false,
        message: "A valid email is required",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const borrows = await borrowCollection
      .find({
        email: normalizedEmail,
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

app.post("/return-book", requireAuth, async (req, res) => {
  try {
    const { borrowId, email } = req.body;

    if (
      !ObjectId.isValid(borrowId || "") ||
      typeof email !== "string" ||
      !email.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid borrow ID and email are required",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const borrow = await borrowCollection.findOneAndUpdate(
      {
        _id: new ObjectId(borrowId),
        email: normalizedEmail,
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
      },
    );

    if (!borrow) {
      return res.status(404).json({
        success: false,
        message: "Borrow record not found or already returned",
      });
    }

    const bookResult = await booksCollection.updateOne(
      { _id: borrow.bookId },
      { $inc: { copies: 1 } },
    );

    if (bookResult.matchedCount === 0) {
      await borrowCollection.updateOne(
        { _id: borrow._id, status: "returned" },
        {
          $set: { status: "borrowed" },
          $unset: { returnedAt: "" },
        },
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

async function startServer() {
  await connectDB();

  app.listen(PORT, () => {
    console.log(`BookNook API running at http://localhost:${PORT}`);
  });
}

startServer();
