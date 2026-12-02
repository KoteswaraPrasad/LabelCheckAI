# LabelCheckAI 🏷️⚖️

> **AI-Powered Packaged Product Label Compliance & Statutory Verification Platform**  
> Automated verification of packaged commodity declarations against the **Legal Metrology (Packaged Commodities) Rules, 2011** and Indian regulatory standards.

---

## 📌 Overview

**LabelCheckAI** is an end-to-end regulatory compliance system designed for consumer goods brands, quality assurance teams, and legal inspectors. It ingests multi-angle packaging photography, extracts all statutory label declarations using computer vision and OCR, allows human reviewer verification and field corrections, and evaluates compliance against statutory rules with complete audit trails.

---

## ✨ Key Features

- **Multi-Angle Image Ingestion**: Upload up to 5 high-resolution packaging angles (front, back, sides, nutritional panels, batch imprint) with Cloudinary integration.
- **Vision & OCR Extraction**: Automatically extracts statutory declarations including MRP, Net Quantity, Dates (Mfg, Expiry, Best Before), Manufacturer/Packer details, Consumer Care contacts, Country of Origin, and FSSAI credentials.
- **Interactive Review & Correction Stage**: Side-by-side declaration inspection with confidence scoring, OCR diff tracking, and one-click manual corrections before locking for validation.
- **Automated Statutory Compliance Engine**:
  - Evaluates rules applicable to specific product categories (`packaged_food`, `cosmetics_personal_care`, `household_cleaning`, `consumer_electronics`, `other`) and universal (`all`) rules.
  - Safe replacement strategy: Atomic Mongoose session transactions with non-destructive standalone fallback.
  - Field-level OCR confidence thresholds: Routes uncertain or missing declarations to `manual_review` instead of false statutory penalties.
  - Physical inspection flags: Automatically routes physical measurements (gross weight, print height, tamper seals) to `manual_review`.
- **Admin Legal Rules Management**:
  - Full CRUD for Legal Metrology requirements with versioning (`v1`, `v2`, etc.).
  - Configurable evaluation engines: `presence`, `format` (regex), `range` (bounds), `cross_reference` (date sequencing), and `custom` logic.
  - Safe deactivation preserving all historical compliance assessment records.
- **Executive Enterprise UI**: Redesigned with a modern **Deep Teal & Obsidian Slate** palette, high-contrast typography, and responsive SaaS dashboard layouts.

---

## 🏗️ Compliance Assessment Workflow

```mermaid
flowchart TD
    A[1. Register Product & Select Category] --> B[2. Upload Pack Photos (Up to 5 Angles)]
    B --> C[3. Run AI Vision Extraction]
    C --> D[4. Extraction Review & Correction Feed]
    D --> E{Approve Extraction?}
    E -- No --> D
    E -- Yes --> F[5. Status: Ready for Validation]
    F --> G[6. Trigger Legal Metrology Compliance Engine]
    G --> H[7. Interactive Compliance Report]
    H --> I[Passed • Needs Attention • Manual Review]
```

---

## 🛠️ Technology Stack

### Frontend
- **React 19** & **Vite 8**
- **Tailwind CSS v4** (`@tailwindcss/vite`)
- **Axios** (JWT authenticated API client with interceptors)
- **React Router v7** (Role-based access control with `ProtectedRoute` & `AdminRoute`)
- **Framer Motion** & **Lucide React**
- **React Hot Toast**

### Backend
- **Node.js** & **Express.js** (ES Modules)
- **MongoDB** & **Mongoose** (Session transactions, compound indexes, versioning)
- **Express Validator** (Strict request validation & sanitization)
- **JWT (JSON Web Tokens)** & **Bcrypt.js** (Authentication & RBAC)
- **Cloudinary SDK** (Multi-angle image uploads & transformations)

---

## 📡 API Reference Summary

### Authentication (`/api/v1/auth`)
- `POST /register` – Register new user / inspector account.
- `POST /login` – Authenticate user and issue JWT token.
- `GET /me` – Get active session user profile.

### Products (`/api/v1/products`)
- `GET /` – List products with search, category filtering, and pagination.
- `POST /` – Create product record.
- `GET /:id` – Retrieve product details.
- `PUT /:id` – Update product.
- `DELETE /:id` – Delete product.

### Assessments (`/api/v1/assessments`)
- `GET /` – List assessments with status filters.
- `POST /` – Create new assessment run for a product.
- `GET /:id` – Get assessment details and lifecycle state.
- `DELETE /:id` – Delete assessment.

### Images (`/api/v1/images`)
- `POST /upload` – Upload packaging photos (Cloudinary).
- `DELETE /:id` – Remove packaging image.

### Extraction & Review (`/api/v1/extractions`)
- `GET /:assessmentId` – Get extracted declarations with confidence scores.
- `PATCH /:assessmentId` – Submit field corrections and edit notes.
- `POST /:assessmentId/approve` – Approve extraction and transition to `ready_for_validation`.

### Compliance Evaluation (`/api/v1/compliance`)
- `POST /:assessmentId` – Execute Legal Metrology compliance evaluation against active statutory rules.
- `GET /:assessmentId` – Retrieve saved compliance evaluation findings and statistics.

### Legal Rules Management (`/api/v1/rules`) *(Admin Only)*
- `GET /` – List rules catalog with category/type/severity filters.
- `POST /` – Create new statutory rule.
- `GET /:id` – Retrieve full rule definition and audit metadata.
- `PUT /:id` – Update rule with automated version increments.
- `PATCH /:id/status` – Activate or deactivate rule.
- `DELETE /:id` – Safe deactivation (preserves historical compliance integrity).

---

## 🚀 Getting Started

### Prerequisites
- **Node.js** >= 18.x
- **MongoDB** (Local instance or MongoDB Atlas)
- **Cloudinary Account** (for packaging image ingestion)

---

### Backend Setup

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Create a `.env` file in `backend/`:
   ```env
   PORT=5000
   NODE_ENV=development
   MONGO_URI=mongodb://localhost:27017/labelcheckai
   JWT_SECRET=your_jwt_secret_key_here
   JWT_EXPIRES_IN=7d

   # Cloudinary Configuration
   CLOUDINARY_CLOUD_NAME=your_cloud_name
   CLOUDINARY_API_KEY=your_api_key
   CLOUDINARY_API_SECRET=your_api_secret
   ```

4. *(Optional)* Seed standard Legal Metrology rules:
   ```bash
   node src/seeds/seedLegalRules.js
   ```

5. Start the backend development server:
   ```bash
   npm run dev
   ```

---

### Frontend Setup

1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Create a `.env` file in `frontend/`:
   ```env
   VITE_API_URL=http://localhost:5000/api/v1
   ```

4. Start the Vite development server:
   ```bash
   npm run dev
   ```

5. Open your browser and navigate to `http://localhost:5173`.

---

## 🛡️ License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
