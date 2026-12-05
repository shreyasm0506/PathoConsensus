# PathoConnect — Frontend (HTML / CSS / JavaScript)

Multi-page site for the PathoConnect Express + Supabase backend. No build step.

## Run (backend first)
1. Backend: follow its README (Supabase project, run `database/schema.sql`, fill `.env`, `npm install`, `npm run dev` → http://localhost:5000).
2. Frontend (in this folder):

       npx.cmd serve -l 3000 .

3. Open **http://localhost:3000** (use `localhost`, not `127.0.0.1`).

The backend only allows CORS from `FRONTEND_URL` (default `http://localhost:3000`). If you serve the frontend on another port, change `FRONTEND_URL` in the backend `.env` and restart it. The API address is set in `js/config.js` (`API_BASE`).

## Screens → endpoints
| Screen | Who | Endpoints |
|---|---|---|
| Register / Login | anyone | POST /auth/register, POST /auth/login |
| Hospitals list (`hospitals.html`) | anyone | GET /hospitals |
| My Cases (dashboard) | hospital | GET /cases |
| New Case (+ image upload) | hospital | POST /cases, POST /cases/:id/images |
| Case details: images, add images, close case, consensus | hospital | GET /cases/:id, POST /cases/:id/images, PATCH /cases/:id, GET /consensus/:id |
| Open Cases | pathologist | GET /cases |
| Review case: images, submit/update diagnosis, consensus | pathologist | GET /cases/:id, GET /diagnoses/mine/:id, POST /diagnoses, GET /consensus/:id |
| Patient dashboard | patient | (none — the backend gives patients no case access) |

The token is stored in localStorage (`pc_token`) and sent as `Authorization: Bearer <token>`. An expired token sends you back to login.

## Structure
    index.html · hospitals.html
    pages/auth|hospital|pathologist|patient/*.html
    css/            variables.css, global.css
    js/config.js    API_BASE
    js/services/    api (fetch + error handling), authService, caseService, diagnosisService, hospitalService
    js/components/  layout (navbar/sidebar/role guard), ui (tables, consensus panel), caseViewer (OpenSeadragon)
    js/pages/       one small script per HTML page
    js/utils/       constants, formatDate, dom
