export const openApiSpec = {
  openapi: "3.0.3",
  info: {
    title: "ReturnFlow API",
    version: "1.0.0",
    description:
      "RESTful API for return management, inventory reconciliation, and quantity verification.",
  },
  servers: [
    { url: "/", description: "Current host (Local / Vercel)" },
    { url: "http://localhost:3000", description: "Local development" },
  ],
  tags: [
    { name: "Auth", description: "Authentication via Better Auth" },
    { name: "Items", description: "Inventory master data" },
    { name: "Return Documents", description: "Return document headers" },
    {
      name: "Return Items",
      description: "Returned item details & bulk insert",
    },
  ],
  components: {
    securitySchemes: {
      cookieAuth: {
        type: "apiKey",
        in: "cookie",
        name: "better_auth.session_token",
        description:
          "Session cookie dari Better Auth. Silahkan login terlebih dahulu lewat POST /api/auth/sign-in/email.",
      },
    },
  },
  security: [{ cookieAuth: [] }],
  paths: {
    "/api/auth/sign-up/email": {
      post: {
        tags: ["Auth"],
        summary: "Register a new user (default role: STAFF)",
        security: [],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["name", "email", "password"],
                properties: {
                  name: { type: "string", example: "Jangkung" },
                  email: { type: "string", example: "kungjang231@example.com" },
                  password: { type: "string", example: "Password123!" },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "User registered" },
          "400": { description: "Invalid input" },
        },
      },
    },
    "/api/auth/sign-in/email": {
      post: {
        tags: ["Auth"],
        summary: "Sign in with email and password",
        security: [],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["email", "password"],
                properties: {
                  email: { type: "string", example: "kungjang231@example.com" },
                  password: { type: "string", example: "Password123!" },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Signed in successfully (sets session cookie)",
          },
          "401": { description: "Invalid credentials" },
        },
      },
    },
    "/api/auth/sign-out": {
      post: {
        tags: ["Auth"],
        summary: "Sign out and clear current session",
        responses: {
          "200": { description: "Signed out successfully" },
        },
      },
    },
    "/api/auth/get-session": {
      get: {
        tags: ["Auth"],
        summary: "Get current authenticated session",
        responses: {
          "200": { description: "Current session or null" },
        },
      },
    },
    "/items": {
      get: {
        tags: ["Items"],
        summary: "Get paginated inventory items",
        parameters: [
          {
            name: "page",
            in: "query",
            schema: { type: "integer", default: 1 },
          },
          {
            name: "limit",
            in: "query",
            schema: { type: "integer", default: 10 },
          },
        ],
        responses: {
          "200": { description: "List of items with pagination metadata" },
          "401": { description: "Unauthorized" },
        },
      },
      post: {
        tags: ["Items"],
        summary: "Create a new inventory item",
        responses: {
          "201": { description: "Item created" },
          "400": { description: "Validation error" },
          "409": { description: "Duplicate SKU" },
        },
      },
    },
    "/items/{id}": {
      get: {
        tags: ["Items"],
        summary: "Get item by ID",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        responses: {
          "200": { description: "Item details" },
          "404": { description: "Item not found" },
        },
      },
      patch: {
        tags: ["Items"],
        summary: "Update item by ID",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        responses: {
          "200": { description: "Item updated" },
          "404": { description: "Item not found" },
        },
      },
      delete: {
        tags: ["Items"],
        summary: "Delete item by ID (ADMIN only)",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        responses: {
          "200": { description: "Item deleted" },
          "403": { description: "Forbidden (ADMIN only)" },
          "404": { description: "Item not found" },
          "409": { description: "Referenced by return items" },
        },
      },
    },
    "/return-documents": {
      get: {
        tags: ["Return Documents"],
        summary: "Get all return documents",
        responses: { "200": { description: "List of return documents" } },
      },
      post: {
        tags: ["Return Documents"],
        summary: "Create a return document",
        responses: {
          "201": { description: "Return document created" },
          "409": { description: "Duplicate document_number" },
        },
      },
    },
    "/return-documents/{id}": {
      get: {
        tags: ["Return Documents"],
        summary: "Get return document by ID",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        responses: {
          "200": { description: "Return document details" },
          "404": { description: "Return document not found" },
        },
      },
      patch: {
        tags: ["Return Documents"],
        summary: "Update return document by ID",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        responses: {
          "200": { description: "Return document updated" },
          "404": { description: "Return document not found" },
        },
      },
      delete: {
        tags: ["Return Documents"],
        summary: "Delete return document by ID (ADMIN only)",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        responses: {
          "200": { description: "Return document deleted" },
          "403": { description: "Forbidden (ADMIN only)" },
          "404": { description: "Return document not found" },
          "409": { description: "Still contains return items" },
        },
      },
    },
    "/return-items": {
      get: {
        tags: ["Return Items"],
        summary: "Get all return items",
        responses: { "200": { description: "List of return items" } },
      },
      post: {
        tags: ["Return Items"],
        summary: "Add an item to a return document",
        responses: {
          "201": { description: "Return item created" },
          "404": { description: "Invalid item_id or return_document_id" },
          "409": { description: "Duplicate item in document" },
        },
      },
    },
    "/return-items/bulk": {
      post: {
        tags: ["Return Items"],
        summary:
          "Create a return document and multiple items atomically (transaction)",
        responses: {
          "201": { description: "Document and items created" },
          "404": { description: "Invalid item_id (rolled back)" },
          "409": { description: "Duplicate data (rolled back)" },
        },
      },
    },
    "/return-items/return-documents/{id}": {
      get: {
        tags: ["Return Items"],
        summary: "Get all return items for a specific return document",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        responses: {
          "200": { description: "List of return items for the document" },
        },
      },
    },
    "/return-items/{id}": {
      get: {
        tags: ["Return Items"],
        summary: "Get return item by ID",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        responses: {
          "200": { description: "Return item details" },
          "404": { description: "Return item not found" },
        },
      },
      patch: {
        tags: ["Return Items"],
        summary: "Update return item quantities by ID",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        responses: {
          "200": { description: "Return item updated" },
          "404": { description: "Return item not found" },
        },
      },
      delete: {
        tags: ["Return Items"],
        summary: "Delete return item by ID (ADMIN only)",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        responses: {
          "200": { description: "Return item deleted" },
          "403": { description: "Forbidden (ADMIN only)" },
          "404": { description: "Return item not found" },
        },
      },
    },
  },
};
