# PathoConnect

Global second opinions for biopsy diagnosis. Hospitals post cases with slide images, pathologists
examine them in an HD viewer (OpenSeadragon), submit an independent diagnosis, and then see the
majority consensus.

    pathoconnect/
    ├── backend/    Express + TypeScript + Supabase API (port 5000)
    └── frontend/   Plain HTML / CSS / JavaScript site (port 3000)

## 0. Fastest start: LOCAL mode (no Supabase, no npm install)
Needs only Node 18+. From this folder:

    node backend/local/server.mjs        (or: npm run local)

Open http://localhost:3000. Demo accounts and 2 sample cases are created on first start
(password `Demo@12345`, see section 3). Data lives in `backend/local/data/` (delete that folder to reset).
The local server implements the same `/api` as the Express backend, so the frontend is unchanged.
Use sections 1-2 below only if you want the Supabase-backed Express version.

## 1. One-time Supabase setup
1. Create a free project at supabase.com.
2. SQL Editor -> New query -> paste `backend/database/schema.sql` -> Run.
3. Open `backend/.env` and replace the three placeholder values (Project Settings -> API).
   Keep PORT=5000 and FRONTEND_URL=http://localhost:3000. Never commit or share `.env`.

## 2. Run
From this folder (`pathoconnect/`):

    npm.cmd install      (once; also installs the backend)
    npm.cmd run seed     (once; creates demo accounts + 2 sample cases)
    npm.cmd run dev      (backend on :5000 + frontend on :3000)

Open http://localhost:3000 (use `localhost`, not `127.0.0.1`).
If the backend can't start it prints a clear message and stops everything.

## 3. Demo accounts (created by `npm run seed`, password `Demo@12345`)
| Role | Email |
|---|---|
| Hospital | hospital@demo-patho.com |
| Pathologist 1 / 2 (already voted) | path1@demo-patho.com / path2@demo-patho.com |
| Pathologist 3 (has NOT voted yet) | path3@demo-patho.com |
| Patient | patient@demo-patho.com |

The login page has one-click buttons that fill these in (`DEMO_MODE` in `frontend/js/config.js`; set it to
`false` for production). The sample slide is a **synthetic** illustration, not real tissue or patient data.

## 4. Suggested 3-minute demo
1. Log in as **path3**. Open "Breast core biopsy". The consensus is locked (independence rule).
2. Zoom into the slide: Fit / 100% / 400%, rotate, Stain + Contrast sliders, grayscale, mini-map, fullscreen.
3. Enter a diagnosis ("Malignant"), a confidence and findings, then submit. The consensus unlocks:
   verdict, agreement %, confidence-weighted %, and whether you agree with the majority.
4. In another window log in as the **hospital**. The case page refreshes live (every 8 s) and shows the result.
5. Click **Close case & finalize result**, then **Print / save report as PDF**.
6. Open the already-closed "Colon polyp" case to show a split result (2 Atypical vs 1 Benign).

## 5. How the consensus works (`backend/src/lib/consensus.ts`)
- Diagnoses are matched ignoring case and punctuation ("Malignant." = "malignant").
- **Strong**: >= 75% agreement and at least 3 opinions. **Majority**: >= 50%. Otherwise **no clear majority**.
- A tie for first place is never a consensus. Fewer than 3 opinions is labelled "provisional".
- Also shown: confidence-weighted share and average confidence (1-5).

## Windows PowerShell note
If PowerShell says "running scripts is disabled", use `npm.cmd` / `npx.cmd` as above.

## Troubleshooting
"Cannot reach the server at http://localhost:5000/api" = the backend is not running. Look at the
`[backend]` lines in the terminal (usually `backend/.env` still has placeholder values).
Open http://localhost:5000/api/health, it should return `{"ok":true}`.

## Limits (be upfront with judges)
Decision-support / education prototype, not a medical device. The viewer shows ordinary image files; very large
whole-slide images (SVS/NDPI) would need server-side tiling (DeepZoom). Don't upload identifiable patient data.
