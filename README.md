# Briefly AI — Smart Project Requirement Analyzer

> **From vague requests to clear project briefs.**  
> Round 2 Competition Project • **Team Innovex** • **SVIT, Sinnar, Nashik**

Briefly AI transforms vague, informal client project requests (from chat or email) into structured, editable, quote-verified project briefs. It is built for freelancers, small development teams, designers, and student teams who want clarity before starting a project.

---

## 1. Problem Statement

Clients often send incomplete requests such as:

> *"Build a modern website quickly. We will send the photos."*

This hides critical unknowns:
- Required pages and screens
- Essential features vs. exclusions
- Meaning of vague terms (`modern`, `quickly`, `simple`, `ASAP`, etc.)
- Exact deadline and budget
- Responsibilities and completion criteria

Briefly AI separates information into:
1. **Confirmed** — Explicit details supported by exact verbatim source quotes.
2. **Unclear** — Vague, subjective, or tentative details requiring clarification.
3. **Missing** — Important details the client has not provided.
4. **Excluded** — Features or requirements explicitly negated by the client.

**Core Principle:** Never invent requirements.

---

## 2. Key Features & Signature Improvements

### Signature Improvement 1: Quote Lock with Negation Awareness
- Every `Confirmed` requirement must match an exact verbatim quote in either the **Original Request** or a verified **Client Answer**.
- Detects negation/exclusion phrasing (e.g., *"No payment integration is needed."*) and classifies it as **Excluded**, not Confirmed.
- Detects uncertainty/deferral (e.g., *"Maybe we will add payment integration later."*) and classifies it as **Unclear**.
- Failed quote verification can **never** result in `Confirmed`.

### Signature Improvement 2: Persistent Client Answer Loop
- Under every clarification question, users can submit, edit, and delete client answers saved in MongoDB.
- Original client requests remain **immutable** and are never overwritten.
- Client answers are treated as separate sources labeled `"Client Answer"`.
- Submitting/updating/deleting an answer automatically recalculates requirements, contradictions, readiness status, and updates the project brief while **preserving manual edits**.

### Signature Improvement 3: Ready-to-Start Check & Contradiction Detection
- Calculates real counts for Confirmed, Unclear, Missing, and Excluded items.
- Flags contradictions such as *"The website should have five pages"* vs. *"The website must be a single page"*, confirmed vs. excluded features, and conflicting budget figures.
- Never displays **Ready to Start** when critical details remain unresolved or contradictions exist.

### Additional SaaS Features
- Responsive commercial SaaS landing page and sidebar workspace dashboard
- Real MongoDB-backed dashboard statistics (zero fake counts)
- Request Analyzer with character counter, validation, and example presets
- Source-highlighted Analysis Results with classification filter pills
- Editable 10-section Project Brief Editor (confirmed-only agreed scope; unresolved items show `"To be confirmed"`)
- Prioritized Client Questions (High / Medium / Low) with copy, edit, custom add, and save
- Optional **Google Gemini API** second reader (`@google/genai`) with strict Quote Lock filtering and automatic rule-based fallback
- JWT + bcrypt authentication with project ownership enforcement and save-consent modal

---

## 3. Technology Stack

| Layer | Technology |
| --- | --- |
| Frontend | HTML5, CSS3, Vanilla JavaScript (no React) |
| Backend | Node.js, Express.js |
| Database | MongoDB Atlas, Mongoose ODM |
| Primary Analysis | Modular JavaScript Rule Engine |
| AI Second Reader | Google Gemini API (`@google/genai`, optional) |
| Verification | Quote Lock Engine, Negation/Uncertainty Detection, Human Review |
| Testing | Jest, Supertest |
| Auth & Security | bcryptjs, JWT, Helmet, CORS, express-rate-limit, XSS-safe rendering |
| Deployment | Render (`render.yaml` included) |

---

## 4. Project Structure

```text
Briefly-AI/
├── client/
│   ├── index.html
│   ├── css/
│   │   └── style.css
│   └── js/
│       ├── api.js
│       ├── analyzer.js
│       ├── results.js
│       ├── editor.js
│       ├── questions.js
│       └── app.js
├── server/
│   ├── app.js
│   ├── server.js
│   ├── config/
│   │   ├── db.js
│   │   └── env.js
│   ├── models/
│   │   ├── User.js
│   │   ├── Project.js
│   │   ├── ClientAnswer.js
│   │   └── AnalysisHistory.js
│   ├── routes/
│   │   ├── healthRoutes.js
│   │   ├── authRoutes.js
│   │   ├── analysisRoutes.js
│   │   └── projectRoutes.js
│   ├── controllers/
│   │   ├── healthController.js
│   │   ├── authController.js
│   │   ├── analysisController.js
│   │   └── projectController.js
│   ├── services/
│   │   ├── analysisService.js
│   │   ├── geminiService.js
│   │   └── projectService.js
│   ├── engine/
│   │   ├── ruleEngine.js
│   │   ├── quoteVerifier.js
│   │   └── readinessChecker.js
│   ├── middleware/
│   │   ├── authMiddleware.js
│   │   ├── errorHandler.js
│   │   ├── rateLimiter.js
│   │   └── validator.js
│   ├── utils/
│   │   ├── logger.js
│   │   └── textUtils.js
│   └── tests/
│       ├── api.test.js
│       ├── geminiService.test.js
│       ├── models.test.js
│       ├── quoteVerifier.test.js
│       ├── readinessChecker.test.js
│       └── ruleEngine.test.js
├── .env.example
├── .gitignore
├── package.json
├── render.yaml
└── README.md
```

---

## 5. Database Schema Overview

- **Users**: `name`, `email` (unique indexed), `passwordHash`, timestamps
- **Projects**: `userId` (indexed), `projectTitle`, `originalRequest`, `projectOverview`, `confirmedRequirements`, `unclearRequirements`, `missingRequirements`, `excludedRequirements`, `deliverables`, `brief`, `questions`, `readinessStatus`, `contradictions`, `vagueTerms`, `consentAccepted`, `analysisVersion`, timestamps
- **ClientAnswers**: `projectId` (indexed), `userId` (indexed), `questionId`, `answerText`, `sourceType` (`"Client Answer"`, immutable), timestamps
- **AnalysisHistory**: `projectId` (indexed), `analysisVersion`, `trigger`, `analysisResults`, timestamps

---

## 6. REST API Endpoints

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| GET | `/api/health` | Public | Server, database, and Gemini configuration status |
| POST | `/api/auth/register` | Public | Register a new user account |
| POST | `/api/auth/login` | Public | Sign in and receive a JWT |
| GET | `/api/auth/me` | Bearer JWT | Get current signed-in user |
| POST | `/api/analyze` | Public | Run rule-based analysis + Quote Lock |
| POST | `/api/ai-review` | Public | Run optional Gemini AI second reader |
| POST | `/api/projects` | Bearer JWT | Save a new project brief (requires consent) |
| GET | `/api/projects` | Bearer JWT | List user's projects + real DB stats |
| GET | `/api/projects/:id` | Bearer JWT | Fetch one project, client answers & history |
| PUT | `/api/projects/:id` | Bearer JWT | Update brief, questions, or re-analyze |
| DELETE | `/api/projects/:id` | Bearer JWT | Permanently delete project & answers |
| POST | `/api/projects/:id/answers` | Bearer JWT | Add client answer & recalculate brief |
| PUT | `/api/projects/:id/answers/:answerId` | Bearer JWT | Edit client answer & recalculate |
| DELETE | `/api/projects/:id/answers/:answerId` | Bearer JWT | Delete client answer & recalculate |

---

## 7. Local Setup & Installation

### Prerequisites
- Node.js `>= 18.0.0`
- npm
- (Optional for saved projects) MongoDB Atlas account
- (Optional for AI second reader) Google AI Studio Gemini API key

### Steps
1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in your credentials:
   ```bash
   cp .env.example .env
   ```
   ```env
   PORT=5000
   NODE_ENV=development
   MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-url>/briefly-ai?retryWrites=true&w=majority
   GEMINI_API_KEY=your_gemini_api_key_here
   GEMINI_MODEL=gemini-2.5-flash
   JWT_SECRET=replace_with_a_strong_random_secret_at_least_32_characters
   JWT_EXPIRES_IN=7d
   CLIENT_URL=http://localhost:5000
   ```
3. Run the server:
   ```bash
   npm run dev   # development with nodemon
   npm start     # production
   ```
4. Open `http://localhost:5000` in your browser.

### MongoDB Atlas Setup
1. Create a free M0 cluster on [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Add a database user and allow your IP (or `0.0.0.0/0` for Render deployment).
3. Copy the connection string into `MONGODB_URI` in `.env`.

### Gemini API Setup (Optional)
1. Get an API key from [Google AI Studio](https://aistudio.google.com/).
2. Set `GEMINI_API_KEY` in `.env` (backend only — never expose to frontend).
3. If `GEMINI_API_KEY` is omitted, Briefly AI runs reliably using the JavaScript rule engine alone.

---

## 8. Running Tests

```bash
npm test
```

Tests cover:
- Clear requirements, vague terms, and missing details
- Negation & exclusion detection
- Uncertainty / deferral detection
- Exact quote verification (Quote Lock)
- Contradiction detection & readiness gating
- Client Answer Loop & manual brief edit preservation
- Gemini AI second-reader fallback & hallucination rejection
- Mongoose schema validation
- Express REST API endpoints & validation errors

---

## 9. Deployment on Render

1. Push the repository to GitHub (ensure `.env` is ignored via `.gitignore`).
2. In Render, click **New → Blueprint** and select the repo (uses `render.yaml`), or create a **Web Service**:
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Health Check Path: `/api/health`
3. Set environment variables: `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL`, and optionally `GEMINI_API_KEY`.

---

## 10. Privacy & Security

- Password hashing with `bcryptjs` (12 salt rounds)
- JWT authentication with strict ownership checks on all project/answer routes
- Helmet security headers & Content Security Policy
- Request body size limits (`256kb`) & API rate limiting (`express-rate-limit`)
- XSS-safe HTML escaping on all user-supplied text rendered in the frontend
- Privacy logger redacts sensitive fields and never logs full client requests or secrets
- Explicit user consent checkbox required before saving any client request to MongoDB
- Permanent delete option removes project, client answers, and analysis history

---

## 11. Limitations

- The rule-based engine uses deterministic regex and context windows; highly nuanced domain-specific phrasing may need human review or the optional Gemini AI second reader.
- Multi-clause sarcasm or indirect contradictions across very long paragraphs are flagged conservatively rather than assumed.
- Saved projects and the persistent Client Answer Loop require a configured MongoDB connection.

---

## 12. Team Innovex (Planned Roles)

**College:** SVIT, Sinnar, Nashik

- **Shrutika Ghadge** — Team Leader & Backend Developer
- **Gayatri Jadhav** — Frontend Developer
- **Rabjeet Kaur Digwa** — AI Integration Developer
- **Rajeshwari Kokane** — Research & Documentation
