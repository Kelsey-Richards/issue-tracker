# BugHive

**Spot it. Track it. Fix it.**

BugHive is a collaborative issue tracker that helps software development teams report, organize, prioritize, and resolve software issues.

Developed by Kelsey Richards for the AWD 1111 Fall 2026 final project at Ranken Technical College.

## Live Service

https://issue-tracker-855858103219.us-central1.run.app/welcome

## Features

- Issue tracking and management
- Role-based permissions
- Issue ownership and audit trails
- Search, filtering, sorting, and pagination
- Dashboard and issue board
- AI-powered issue summaries with Accept and Cancel options
- Issue voting and ranked issues
- Responsive design for desktop and mobile devices

## Technologies Used

- TypeScript
- React
- Express
- MongoDB Atlas
- Better Auth
- Zod
- Tailwind CSS
- shadcn/ui
- Groq AI
- Vitest
- Docker
- Google Cloud Run

## Getting Started

### Prerequisites

- Node.js 22
- npm
- MongoDB connection
- Groq API key

### Clone the Repository

```bash
git clone https://github.com/Kelsey-Richards/issue-tracker.git
cd issue-tracker
```

### Install Dependencies

Install the backend dependencies:

```bash
npm ci
```

Install the frontend dependencies:

```bash
cd frontend
npm ci
cd ..
```

### Environment Variables

Create a `.env` file in the root project folder and configure the following variables using your own credentials:

| Variable           | Purpose                        |
| ------------------ | ------------------------------ |
| MONGODB_URI        | MongoDB connection string      |
| BETTER_AUTH_SECRET | Private authentication secret  |
| BETTER_AUTH_URL    | Application authentication URL |
| CLIENT_ORIGIN      | Allowed client origin          |
| GROQ_API_KEY       | Groq AI API key                |
| GROQ_MODEL         | Groq AI model                  |

For local development, use `http://localhost:3000` for BETTER_AUTH_URL and CLIENT_ORIGIN.

Environment files and private credentials should never be committed to GitHub.

### Build the Application

```bash
npm run build
cd frontend
npm run build
cd ..
```

### Start the Application

```bash
npm start
```

Open http://localhost:3000/welcome in your browser.

## Running Tests

Backend tests:

```bash
npm test
```

Frontend tests:

```bash
cd frontend
npm test
```

## User Roles

- Developer
- Business Analyst
- Quality Analyst
- Product Manager
- Technical Manager

Each role has different permissions. Permissions are enforced by the backend and reflected in the frontend.

See `docs/PERMISSIONS.md` for additional information.

## Deployment

BugHive uses Docker and Google Cloud Run for deployment, with MongoDB Atlas providing persistent database storage. Private credentials are configured outside the source code.
