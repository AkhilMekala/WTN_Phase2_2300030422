# Online Examination and Assessment System

## Run
Needs Node.js 18 or newer. No packages to install.

    node start.js

Open http://localhost:3000

To grade programming answers (trusted local demo only, this is not a secure sandbox):

    Windows PowerShell:  $env:ALLOW_CODE="1"; node start.js
    macOS / Linux:       ALLOW_CODE=1 node start.js

Without it, programming answers are marked "pending" and score 0 for now.

## Demo (60 questions, 60 minutes)
1. Register as faculty using the code FACULTY123.
2. Under "Schedule an exam", enter a title and open/close times, then Publish.
3. Log out, register as a student (leave the code blank), and start the exam.
4. Submit, or let the timer submit. The result appears on the home page.

## Services
| Service | Port | Role |
|---|---|---|
| Gateway | 3000 | Web page, token check, routing |
| AuthService | 4001 | Registration and login |
| QuestionService | 4002 | Question bank (MCQ and programming) |
| ExamService | 4003 | Creation and scheduling |
| AssessmentService | 4004 | Timer, autosave, evaluation |
| ResultService | 4005 | Results and analytics |
| NotificationService | 4006 | In-app alerts |

## Limits of this version
- Data is stored in JSON files in `data/` (delete the folder to reset). Use PostgreSQL in production.
- Services talk over HTTP; a message queue would add retries.
- Restarting logs everyone out.
- No Admin role, question editing or manual grading yet.
- Programming questions are added through the seed data or API, not the web page.
