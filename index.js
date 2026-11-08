











// import express from "express";
// import { MongoClient, ObjectId } from "mongodb";
// import cors from "cors";
// import bcrypt from "bcryptjs";
// import "dotenv/config";

// const app = express();
// const PORT = 5000;

// // Middleware
// app.use(cors());
// app.use(express.json());

// // MongoDB connection
// const client = new MongoClient(process.env.MONGODB_URI);

// let booksCollection;
// let borrowCollection;
// let usersCollection;

// // Connect to MongoDB
// async function connectDB() {
//     try {
//         await client.connect();

//         const db = client.db("library");

//         booksCollection = db.collection("books");
//         borrowCollection = db.collection("borrowedBooks");
//         usersCollection = db.collection("users");

//         // Prevent duplicate email registration
//         await usersCollection.createIndex(
//             { email: 1 },
//             { unique: true }
//         );

//         console.log("MongoDB connected successfully!");
//     } catch (error) {
//         console.error("MongoDB connection error:", error);
//         process.exit(1);
//     }
// }

// // ======================================
// // HOME API
// // ======================================
// app.get("/", (req, res) => {
//     res.send("BookNook API is running!");
// });

// // ======================================
// // REGISTER USER
// // ======================================
// app.post("/auth/register", async (req, res) => {
//     try {
//         const { name, email, photoURL, password } = req.body;

//         if (
//             typeof name !== "string" ||
//             !name.trim() ||
//             typeof email !== "string" ||
//             !email.trim() ||
//             typeof password !== "string" ||
//             !password
//         ) {
//             return res.status(400).json({
//                 success: false,
//                 message: "Name, email and password are required",
//             });
//         }

//         if (password.length < 8) {
//             return res.status(400).json({
//                 success: false,
//                 message: "Password must be at least 8 characters",
//             });
//         }

//         const normalizedEmail = email.trim().toLowerCase();

//         // Check existing user
//         const existingUser = await usersCollection.findOne({
//             email: normalizedEmail,
//         });

//         if (existingUser) {
//             return res.status(409).json({
//                 success: false,
//                 message: "This email is already registered",
//             });
//         }

//         // Hash password
//         const hashedPassword = await bcrypt.hash(password, 12);

//         // Create user
//         const newUser = {
//             name: name.trim(),
//             email: normalizedEmail,
//             photoURL:
//                 typeof photoURL === "string" ? photoURL.trim() : "",
//             password: hashedPassword,
//             createdAt: new Date(),
//         };

//         const result = await usersCollection.insertOne(newUser);

//         res.status(201).json({
//             success: true,
//             message: "Registration successful!",
//             user: {
//                 _id: result.insertedId.toString(),
//                 name: newUser.name,
//                 email: newUser.email,
//                 photoURL: newUser.photoURL,
//             },
//         });
//     } catch (error) {
//         console.error("Registration error:", error);

//         if (error.code === 11000) {
//             return res.status(409).json({
//                 success: false,
//                 message: "This email is already registered",
//             });
//         }

//         res.status(500).json({
//             success: false,
//             message: "Registration failed. Please try again.",
//         });
//     }
// });

// // ======================================
// // LOGIN USER
// // ======================================
// app.post("/auth/login", async (req, res) => {
//     try {
//         const { email, password } = req.body;

//         if (
//             typeof email !== "string" ||
//             !email.trim() ||
//             typeof password !== "string" ||
//             !password
//         ) {
//             return res.status(400).json({
//                 success: false,
//                 message: "Email and password are required",
//             });
//         }

//         const normalizedEmail = email.trim().toLowerCase();

//         // Find registered user by email
//         const user = await usersCollection.findOne({
//             email: normalizedEmail,
//         });

//         if (!user) {
//             return res.status(401).json({
//                 success: false,
//                 message: "Invalid email or password",
//             });
//         }

//         // Verify password
//         const isPasswordCorrect = await bcrypt.compare(
//             password,
//             user.password
//         );

//         if (!isPasswordCorrect) {
//             return res.status(401).json({
//                 success: false,
//                 message: "Invalid email or password",
//             });
//         }

//         // Return user information without password
//         res.status(200).json({
//             success: true,
//             message: "Login successful!",
//             user: {
//                 _id: user._id.toString(),
//                 name: user.name,
//                 email: user.email,
//                 photoURL: user.photoURL || "",
//             },
//         });
//     } catch (error) {
//         console.error("Login error:", error);

//         res.status(500).json({
//             success: false,
//             message: "Login failed. Please try again.",
//         });
//     }
// });

// // ======================================
// // ADD BOOK
// // ======================================
// app.post("/add-book", async (req, res) => {
//     try {
//         const {
//             title,
//             author,
//             category,
//             copies,
//             image,
//             description,
//             username,
//             email,
//         } = req.body;

//         if (
//             typeof title !== "string" ||
//             !title.trim() ||
//             typeof author !== "string" ||
//             !author.trim() ||
//             !category ||
//             typeof image !== "string" ||
//             !image.trim() ||
//             !Number.isInteger(Number(copies)) ||
//             Number(copies) < 1
//         ) {
//             return res.status(400).json({
//                 success: false,
//                 message: "Please provide valid book information.",
//             });
//         }

//         const newBook = {
//             title: title.trim(),
//             author: author.trim(),
//             category,
//             copies: Number(copies),
//             image: image.trim(),
//             description:
//                 typeof description === "string" ? description.trim() : "",
//             username:
//                 typeof username === "string" ? username.trim() : "",
//             email:
//                 typeof email === "string"
//                     ? email.trim().toLowerCase()
//                     : "",
//             createdAt: new Date(),
//         };

//         const result = await booksCollection.insertOne(newBook);

//         res.status(201).json({
//             success: true,
//             message: "Book added successfully!",
//             book: {
//                 _id: result.insertedId,
//                 ...newBook,
//             },
//         });
//     } catch (error) {
//         console.error("Error adding book:", error);

//         res.status(500).json({
//             success: false,
//             message: "Failed to add book",
//         });
//     }
// });

// // ======================================
// // GET ALL BOOKS
// // ======================================
// app.get("/books", async (req, res) => {
//     try {
//         const books = await booksCollection
//             .find({})
//             .sort({ createdAt: -1, _id: -1 })
//             .toArray();

//         res.status(200).json({
//             success: true,
//             totalBooks: books.length,
//             books,
//         });
//     } catch (error) {
//         console.error("Error fetching books:", error);

//         res.status(500).json({
//             success: false,
//             message: "Failed to fetch books",
//         });
//     }
// });

// // ======================================
// // BORROW BOOK
// // ======================================
// app.post("/borrow-book", async (req, res) => {
//     try {
//         const { bookId, username, email } = req.body;

//         if (
//             typeof bookId !== "string" ||
//             typeof username !== "string" ||
//             !username.trim() ||
//             typeof email !== "string" ||
//             !email.trim()
//         ) {
//             return res.status(400).json({
//                 success: false,
//                 message: "Book ID, username and email are required",
//             });
//         }

//         if (!ObjectId.isValid(bookId)) {
//             return res.status(400).json({
//                 success: false,
//                 message: "Invalid book ID",
//             });
//         }

//         const _id = new ObjectId(bookId);

//         // Decrease copies only when available
//         const result = await booksCollection.updateOne(
//             {
//                 _id,
//                 copies: { $gt: 0 },
//             },
//             {
//                 $inc: { copies: -1 },
//             }
//         );

//         if (result.matchedCount === 0) {
//             const book = await booksCollection.findOne({ _id });

//             if (!book) {
//                 return res.status(404).json({
//                     success: false,
//                     message: "Book not found",
//                 });
//             }

//             return res.status(409).json({
//                 success: false,
//                 message: "Sorry, this book is not available",
//             });
//         }

//         const book = await booksCollection.findOne({ _id });

//         const borrowedAt = new Date();

//         const dueDate = new Date(
//             borrowedAt.getTime() + 7 * 24 * 60 * 60 * 1000
//         );

//         const borrowData = {
//             bookId: _id,
//             title: book.title,
//             image: book.image || book.imageUrl || "",
//             author: book.author || "",
//             username: username.trim(),
//             email: email.trim().toLowerCase(),
//             borrowedAt,
//             dueDate,
//             status: "borrowed",
//             createdAt: new Date(),
//         };

//         let borrowResult;

//         try {
//             borrowResult = await borrowCollection.insertOne(borrowData);
//         } catch (error) {
//             // Restore copies if borrow record creation fails
//             await booksCollection.updateOne(
//                 { _id },
//                 { $inc: { copies: 1 } }
//             );

//             throw error;
//         }

//         res.status(201).json({
//             success: true,
//             message: "Book borrowed!",
//             borrow: {
//                 _id: borrowResult.insertedId,
//                 ...borrowData,
//             },
//         });
//     } catch (error) {
//         console.error("Error borrowing book:", error);

//         res.status(500).json({
//             success: false,
//             message: "Failed to borrow book",
//         });
//     }
// });

// // ======================================
// // GET MY BORROWED BOOKS
// // ======================================
// app.get("/my-borrows/:email", async (req, res) => {
//     try {
//         const email = decodeURIComponent(req.params.email)
//             .trim()
//             .toLowerCase();

//         const borrows = await borrowCollection
//             .find({
//                 email,
//                 status: "borrowed",
//             })
//             .sort({ borrowedAt: -1 })
//             .toArray();

//         res.status(200).json({
//             success: true,
//             totalBorrows: borrows.length,
//             borrows,
//         });
//     } catch (error) {
//         console.error("Error fetching borrowed books:", error);

//         res.status(500).json({
//             success: false,
//             message: "Failed to fetch borrowed books",
//         });
//     }
// });

// // ======================================
// // RETURN BOOK
// // ======================================
// app.patch("/return-book/:borrowId", async (req, res) => {
//     try {
//         const { borrowId } = req.params;

//         if (!ObjectId.isValid(borrowId)) {
//             return res.status(400).json({
//                 success: false,
//                 message: "Invalid borrow ID",
//             });
//         }

//         const borrow = await borrowCollection.findOne({
//             _id: new ObjectId(borrowId),
//             status: "borrowed",
//         });

//         if (!borrow) {
//             return res.status(404).json({
//                 success: false,
//                 message: "Borrow record not found or already returned",
//             });
//         }

//         // Increase available copies
//         const bookResult = await booksCollection.updateOne(
//             { _id: borrow.bookId },
//             { $inc: { copies: 1 } }
//         );

//         if (bookResult.matchedCount === 0) {
//             return res.status(404).json({
//                 success: false,
//                 message: "Book not found",
//             });
//         }

//         // Mark borrow record as returned
//         const returnResult = await borrowCollection.updateOne(
//             {
//                 _id: new ObjectId(borrowId),
//                 status: "borrowed",
//             },
//             {
//                 $set: {
//                     status: "returned",
//                     returnedAt: new Date(),
//                 },
//             }
//         );

//         if (returnResult.modifiedCount === 0) {
//             // Restore copies if another request returned it first
//             await booksCollection.updateOne(
//                 { _id: borrow.bookId },
//                 { $inc: { copies: -1 } }
//             );

//             return res.status(409).json({
//                 success: false,
//                 message: "This book has already been returned",
//             });
//         }

//         res.status(200).json({
//             success: true,
//             message: "Book returned successfully!",
//         });
//     } catch (error) {
//         console.error("Error returning book:", error);

//         res.status(500).json({
//             success: false,
//             message: "Failed to return book",
//         });
//     }
// });

// // ======================================
// // START SERVER
// // ======================================
// async function startServer() {
//     await connectDB();

//     app.listen(PORT, () => {
//         console.log(`Server running at http://localhost:${PORT}`);
//     });
// }

// startServer();
























import express from "express";
import { MongoClient, ObjectId } from "mongodb";
import cors from "cors";
import bcrypt from "bcryptjs";
import "dotenv/config";

const app = express();
const PORT = 5000;

// Middleware
app.use(cors());
app.use(express.json());

// MongoDB connection
const client = new MongoClient(process.env.MONGODB_URI);

let booksCollection;
let borrowCollection;
let usersCollection;

// Connect to MongoDB
async function connectDB() {
    try {
        await client.connect();

        const db = client.db("library");

        booksCollection = db.collection("books");
        borrowCollection = db.collection("borrowedBooks");
        usersCollection = db.collection("users");

        // Prevent duplicate email registration
        await usersCollection.createIndex(
            { email: 1 },
            { unique: true }
        );

        console.log("MongoDB connected successfully!");
    } catch (error) {
        console.error("MongoDB connection error:", error);
        process.exit(1);
    }
}

// ======================================
// HOME API
// ======================================
app.get("/", (req, res) => {
    res.send("BookNook API is running!");
});

// ======================================
// REGISTER USER
// ======================================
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

        // Check existing user
        const existingUser = await usersCollection.findOne({
            email: normalizedEmail,
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "This email is already registered",
            });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 12);

        // Create user
        const newUser = {
            name: name.trim(),
            email: normalizedEmail,
            photoURL:
                typeof photoURL === "string" ? photoURL.trim() : "",
            password: hashedPassword,
            createdAt: new Date(),
        };

        const result = await usersCollection.insertOne(newUser);

        res.status(201).json({
            success: true,
            message: "Registration successful!",
            user: {
                _id: result.insertedId.toString(),
                name: newUser.name,
                email: newUser.email,
                photoURL: newUser.photoURL,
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

        res.status(500).json({
            success: false,
            message: "Registration failed. Please try again.",
        });
    }
});

// ======================================
// LOGIN USER
// ======================================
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

        // Find registered user by email
        const user = await usersCollection.findOne({
            email: normalizedEmail,
        });

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password",
            });
        }

        // Verify password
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

        // Return user information without password
        res.status(200).json({
            success: true,
            message: "Login successful!",
            user: {
                _id: user._id.toString(),
                name: user.name,
                email: user.email,
                photoURL: user.photoURL || "",
            },
        });
    } catch (error) {
        console.error("Login error:", error);

        res.status(500).json({
            success: false,
            message: "Login failed. Please try again.",
        });
    }
});

// ======================================
// ADD BOOK
// ======================================
app.post("/add-book", async (req, res) => {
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
            description:
                typeof description === "string" ? description.trim() : "",
            username:
                typeof username === "string" ? username.trim() : "",
            email:
                typeof email === "string"
                    ? email.trim().toLowerCase()
                    : "",
            createdAt: new Date(),
        };

        const result = await booksCollection.insertOne(newBook);

        res.status(201).json({
            success: true,
            message: "Book added successfully!",
            book: {
                _id: result.insertedId,
                ...newBook,
            },
        });
    } catch (error) {
        console.error("Error adding book:", error);

        res.status(500).json({
            success: false,
            message: "Failed to add book",
        });
    }
});

// ======================================
// GET ALL BOOKS
// ======================================
app.get("/books", async (req, res) => {
    try {
        const books = await booksCollection
            .find({})
            .sort({ createdAt: -1, _id: -1 })
            .toArray();

        res.status(200).json({
            success: true,
            totalBooks: books.length,
            books,
        });
    } catch (error) {
        console.error("Error fetching books:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch books",
        });
    }
});

// ======================================
// BORROW BOOK
// ======================================
app.post("/borrow-book", async (req, res) => {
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

        const _id = new ObjectId(bookId);

        // Decrease copies only when available
        const result = await booksCollection.updateOne(
            {
                _id,
                copies: { $gt: 0 },
            },
            {
                $inc: { copies: -1 },
            }
        );

        if (result.matchedCount === 0) {
            const book = await booksCollection.findOne({ _id });

            if (!book) {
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

        const book = await booksCollection.findOne({ _id });

        const borrowedAt = new Date();

        const dueDate = new Date(
            borrowedAt.getTime() + 7 * 24 * 60 * 60 * 1000
        );

        const borrowData = {
            bookId: _id,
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
        } catch (error) {
            // Restore copies if borrow record creation fails
            await booksCollection.updateOne(
                { _id },
                { $inc: { copies: 1 } }
            );

            throw error;
        }

        res.status(201).json({
            success: true,
            message: "Book borrowed!",
            borrow: {
                _id: borrowResult.insertedId,
                ...borrowData,
            },
        });
    } catch (error) {
        console.error("Error borrowing book:", error);

        res.status(500).json({
            success: false,
            message: "Failed to borrow book",
        });
    }
});

// ======================================
// GET MY BORROWED BOOKS
// ======================================
app.get("/my-borrows/:email", async (req, res) => {
    try {
        const email = decodeURIComponent(req.params.email)
            .trim()
            .toLowerCase();

        const borrows = await borrowCollection
            .find({
                email,
                status: "borrowed",
            })
            .sort({ borrowedAt: -1 })
            .toArray();

        res.status(200).json({
            success: true,
            totalBorrows: borrows.length,
            borrows,
        });
    } catch (error) {
        console.error("Error fetching borrowed books:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch borrowed books",
        });
    }
});

// ======================================
// RETURN BOOK
// ======================================
app.patch("/return-book/:borrowId", async (req, res) => {
    try {
        const { borrowId } = req.params;

        if (!ObjectId.isValid(borrowId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid borrow ID",
            });
        }

        const borrow = await borrowCollection.findOne({
            _id: new ObjectId(borrowId),
            status: "borrowed",
        });

        if (!borrow) {
            return res.status(404).json({
                success: false,
                message: "Borrow record not found or already returned",
            });
        }

        // Increase available copies
        const bookResult = await booksCollection.updateOne(
            { _id: borrow.bookId },
            { $inc: { copies: 1 } }
        );

        if (bookResult.matchedCount === 0) {
            return res.status(404).json({
                success: false,
                message: "Book not found",
            });
        }

        // Mark borrow record as returned
        const returnResult = await borrowCollection.updateOne(
            {
                _id: new ObjectId(borrowId),
                status: "borrowed",
            },
            {
                $set: {
                    status: "returned",
                    returnedAt: new Date(),
                },
            }
        );

        if (returnResult.modifiedCount === 0) {
            // Restore copies if another request returned it first
            await booksCollection.updateOne(
                { _id: borrow.bookId },
                { $inc: { copies: -1 } }
            );

            return res.status(409).json({
                success: false,
                message: "This book has already been returned",
            });
        }

        res.status(200).json({
            success: true,
            message: "Book returned successfully!",
        });
    } catch (error) {
        console.error("Error returning book:", error);

        res.status(500).json({
            success: false,
            message: "Failed to return book",
        });
    }
});

// ======================================
// START SERVER
// ======================================
async function startServer() {
    await connectDB();

    app.listen(PORT, () => {
        console.log(`Server running at http://localhost:${PORT}`);
    });
}

startServer();
