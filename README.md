# AutoIntern

AI-powered internship recruitment and resume screening platform. Automates candidate evaluation with ATS scoring and LLM-powered resume analysis.

## Overview

AutoIntern is a full-stack recruitment platform that uses AI to screen, score, and rank internship candidates. The backend handles authentication, resume parsing, and ATS scoring while the frontend provides an intuitive dashboard for recruiters.

## Features

- **AI Resume Parsing** — Extract skills, education, and experience from uploaded resumes
- **ATS Scoring** — Automated tracking system scoring based on job requirements
- **LLM-Powered Analysis** — Large language model insights for candidate evaluation
- **Authentication** — Secure user authentication and role-based access
- **Modern Frontend** — Next.js dashboard with real-time candidate tracking

## Tech Stack

### Backend
- Python
- FastAPI
- SQLAlchemy (database)
- LLM integration for resume analysis

### Frontend
- Next.js
- TypeScript
- React

## Project Structure

`
AutoIntern/
├── backend/           # FastAPI backend
│   ├── main.py        # Application entry point
│   ├── config.py      # Configuration
│   ├── database.py    # Database setup
│   ├── models.py      # Data models
│   └── requirements.txt
├── frontend/          # Next.js frontend
│   ├── next.config.ts
│   ├── package.json
│   └── tsconfig.json
├── Procfile           # Deployment config
├── railway.json       # Railway deployment config
└── requirements.txt
`

## Setup

`ash
# Backend
cd backend
pip install -r requirements.txt
python main.py

# Frontend
cd frontend
npm install
npm run dev
`

## Deployment

Deploy-ready on Railway with Procfile and ailway.json configurations.

## License

MIT
