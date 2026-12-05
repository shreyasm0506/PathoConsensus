# PathoConnect Backend

## Setup (5 steps)
1. Create a free project at supabase.com
2. Supabase -> SQL Editor -> paste `database/schema.sql` -> Run
3. Copy `.env.example` to `.env` and fill in the 3 Supabase keys (Project Settings -> API)
4. `npm install`
5. `npm run dev`  -> open http://localhost:5000

## API
| Method | URL | Who | What |
|---|---|---|---|
| POST | /api/auth/register | anyone | body: email, password, full_name, role (pathologist/hospital/patient), country?, organization? |
| POST | /api/auth/login | anyone | returns access_token |
| GET | /api/auth/me | logged in | current user |
| GET | /api/cases | logged in | hospital: own cases, pathologist: open cases |
| POST | /api/cases | hospital | create case |
| GET | /api/cases/:id | logged in | case + image links |
| PATCH | /api/cases/:id | hospital (owner) | edit / close case |
| POST | /api/cases/:id/images | hospital (owner) | multipart, field name `images` |
| POST | /api/diagnoses | pathologist | body: case_id, diagnosis, confidence (1-5), notes? |
| GET | /api/diagnoses/mine/:caseId | pathologist | your own opinion |
| GET | /api/consensus/:caseId | pathologist (after submitting) / owner hospital | consensus + opinions |
| GET | /api/hospitals | anyone | hospital list |

Send the token on protected routes: `Authorization: Bearer <access_token>`
