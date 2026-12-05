// PathoConnect LOCAL server - zero dependencies, no Supabase needed.
//   node backend/local/server.mjs
// Runs the same REST API as the Express/Supabase backend (http://localhost:5000/api) and also serves the
// frontend (http://localhost:3000). Data is stored in backend/local/data/ (db.json + uploads/).
// Requires Node 18+. Intended for demos / development, not production.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");
const FRONTEND_DIR = path.join(ROOT, "frontend");
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(__dirname, "data");
const UPLOAD_DIR = path.join(DATA_DIR, "uploads");
const DB_FILE = path.join(DATA_DIR, "db.json");
const SECRET_FILE = path.join(DATA_DIR, ".secret");
const API_PORT = Number(process.env.API_PORT || process.env.PORT) || 5000;
const WEB_PORT = Number(process.env.WEB_PORT) || 3000;
const MAX_FILE = 25 * 1024 * 1024;
const MAX_FILES = 10;
const TOKEN_TTL_MS = 7 * 24 * 3600 * 1000;

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// ---------------------------------------------------------------- storage
let db = fs.existsSync(DB_FILE) ? JSON.parse(fs.readFileSync(DB_FILE, "utf8")) : { users: [], cases: [], images: [], diagnoses: [] };
function save() {
  const tmp = DB_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE);
}
let SECRET;
if (fs.existsSync(SECRET_FILE)) SECRET = fs.readFileSync(SECRET_FILE, "utf8");
else { SECRET = crypto.randomBytes(32).toString("hex"); fs.writeFileSync(SECRET_FILE, SECRET, { mode: 0o600 }); }

const uid = () => crypto.randomUUID();
const now = () => new Date().toISOString();

// ---------------------------------------------------------------- auth helpers
function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  return `${salt.toString("hex")}:${crypto.scryptSync(pw, salt, 32).toString("hex")}`;
}
function checkPassword(pw, stored) {
  const [saltHex, hashHex] = stored.split(":");
  const h = crypto.scryptSync(pw, Buffer.from(saltHex, "hex"), 32);
  return crypto.timingSafeEqual(h, Buffer.from(hashHex, "hex"));
}
const sign = (data) => crypto.createHmac("sha256", SECRET).update(data).digest("base64url");
function makeToken(userId) {
  const body = Buffer.from(JSON.stringify({ sub: userId, exp: Date.now() + TOKEN_TTL_MS })).toString("base64url");
  return `${body}.${sign(body)}`;
}
function readToken(token) {
  const [body, sig] = String(token || "").split(".");
  if (!body || !sig) return null;
  const expected = sign(body);
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString());
    return p.exp > Date.now() ? p.sub : null;
  } catch { return null; }
}
const publicProfile = (u) => ({ id: u.id, full_name: u.full_name, role: u.role, country: u.country ?? null, organization: u.organization ?? null });

// ---------------------------------------------------------------- validation (same error shape as zod.flatten())
class HttpError extends Error { constructor(status, error) { super(typeof error === "string" ? error : "validation"); this.status = status; this.error = error; } }
function validate(input, spec) {
  const fieldErrors = {}; const out = {};
  const add = (k, m) => (fieldErrors[k] ??= []).push(m);
  const src = input && typeof input === "object" ? input : {};
  for (const [k, r] of Object.entries(spec)) {
    let v = src[k];
    const empty = v === undefined || v === null || v === "";
    if (empty) { if (!r.optional) add(k, "Required"); continue; }
    if (r.type === "string") {
      v = String(v);
      if (r.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) add(k, "Invalid email");
      else if (r.min && v.length < r.min) add(k, r.msg || `Must be at least ${r.min} characters`);
      else if (r.uuid && !/^[0-9a-f-]{36}$/i.test(v)) add(k, "Invalid uuid");
      else if (r.oneOf && !r.oneOf.includes(v)) add(k, `Must be one of: ${r.oneOf.join(", ")}`);
      else out[k] = v;
    } else if (r.type === "int") {
      const n = Number(v);
      if (!Number.isInteger(n) || n < r.min || n > r.max) add(k, `Must be a whole number between ${r.min} and ${r.max}`);
      else out[k] = n;
    }
  }
  if (Object.keys(fieldErrors).length) throw new HttpError(400, { formErrors: [], fieldErrors });
  return out;
}
const S = {
  register: { email: { type: "string", email: true }, password: { type: "string", min: 8, msg: "Password must be at least 8 characters" }, full_name: { type: "string", min: 2 }, role: { type: "string", oneOf: ["pathologist", "hospital", "patient"] }, country: { type: "string", optional: true }, organization: { type: "string", optional: true } },
  login: { email: { type: "string", email: true }, password: { type: "string", min: 1 } },
  createCase: { title: { type: "string", min: 3 }, description: { type: "string", optional: true }, tissue_type: { type: "string", optional: true }, patient_age: { type: "int", min: 0, max: 120, optional: true }, patient_sex: { type: "string", oneOf: ["male", "female", "other"], optional: true } },
  updateCase: { status: { type: "string", oneOf: ["open", "closed"], optional: true }, title: { type: "string", min: 3, optional: true }, description: { type: "string", optional: true } },
  diagnosis: { case_id: { type: "string", uuid: true }, diagnosis: { type: "string", min: 2 }, confidence: { type: "int", min: 1, max: 5 }, notes: { type: "string", optional: true } },
};

// ---------------------------------------------------------------- consensus (port of src/lib/consensus.ts)
const normalizeDiagnosis = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
function calculateConsensus(list) {
  const total = list.length;
  if (total === 0) return { total_opinions: 0, top_diagnosis: null, agreement_percent: 0, weighted_percent: 0, average_confidence: 0, level: "none", is_tie: false, tied_diagnoses: [], verdict: "No opinions submitted yet.", breakdown: [] };
  const groups = new Map(); let totalWeight = 0;
  for (const d of list) {
    const key = normalizeDiagnosis(d.diagnosis);
    const g = groups.get(key) ?? { label: d.diagnosis.trim(), votes: 0, weight: 0 };
    g.votes += 1; g.weight += d.confidence; totalWeight += d.confidence; groups.set(key, g);
  }
  const sorted = [...groups.values()].sort((a, b) => b.votes - a.votes || b.weight - a.weight);
  const top = sorted[0]; const tied = sorted.filter((g) => g.votes === top.votes); const isTie = tied.length > 1;
  const agreement = Math.round((top.votes / total) * 100);
  const weighted = Math.round((top.weight / totalWeight) * 100);
  const avg = Math.round((totalWeight / total) * 10) / 10;
  let level = "split";
  if (!isTie && agreement >= 75 && total >= 3) level = "strong";
  else if (!isTie && agreement >= 50) level = "moderate";
  const count = `${top.votes} of ${total} pathologist${total === 1 ? "" : "s"} (${agreement}%)`;
  let verdict;
  if (isTie) verdict = `No majority: ${tied.map((g) => g.label).join(" vs ")} are tied with ${top.votes} vote${top.votes === 1 ? "" : "s"} each.`;
  else if (level === "strong") verdict = `Strong consensus: ${top.label}, chosen by ${count}.`;
  else if (level === "moderate") verdict = `Majority opinion: ${top.label}, chosen by ${count}.`;
  else verdict = `No clear majority. Leading diagnosis: ${top.label}, chosen by ${count}.`;
  if (total < 3) verdict += ` Provisional: only ${total} opinion${total === 1 ? "" : "s"} so far (3+ needed for a strong consensus).`;
  return {
    total_opinions: total, top_diagnosis: top.label, agreement_percent: agreement, weighted_percent: weighted, average_confidence: avg, level,
    is_tie: isTie, tied_diagnoses: isTie ? tied.map((g) => g.label) : [], verdict,
    breakdown: sorted.map((g) => ({ diagnosis: g.label, votes: g.votes, percent: Math.round((g.votes / total) * 100), avg_confidence: Math.round((g.weight / g.votes) * 10) / 10 })),
  };
}

// ---------------------------------------------------------------- multipart parser (images only)
function parseMultipart(buf, contentType) {
  const m = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType || "");
  if (!m) throw new HttpError(400, "Expected multipart/form-data");
  const boundary = Buffer.from("--" + (m[1] || m[2]));
  const files = []; let pos = buf.indexOf(boundary);
  while (pos !== -1) {
    const start = pos + boundary.length;
    if (buf.slice(start, start + 2).toString() === "--") break;
    const next = buf.indexOf(boundary, start);
    if (next === -1) break;
    const part = buf.slice(start + 2, next - 2); // strip leading CRLF and trailing CRLF
    const headEnd = part.indexOf("\r\n\r\n");
    if (headEnd !== -1) {
      const head = part.slice(0, headEnd).toString("utf8");
      const body = part.slice(headEnd + 4);
      const name = /name="([^"]*)"/i.exec(head)?.[1];
      const filename = /filename="([^"]*)"/i.exec(head)?.[1];
      const mime = /content-type:\s*([^\r\n]+)/i.exec(head)?.[1]?.trim() || "application/octet-stream";
      if (name === "images" && filename !== undefined && mime.startsWith("image/")) {
        if (body.length > MAX_FILE) throw new HttpError(400, "Upload problem: file too large (max 25 MB per image, 10 images)");
        files.push({ filename: path.basename(filename) || "image", mime, data: body });
      }
    }
    pos = next;
  }
  if (files.length > MAX_FILES) throw new HttpError(400, "Upload problem: too many files (max 25 MB per image, 10 images)");
  return files;
}

const IMG_EXT = { "image/jpeg": "jpg", "image/png": "png", "image/gif": "gif", "image/webp": "webp", "image/tiff": "tif", "image/bmp": "bmp" };
function storeImage(caseId, file) {
  const id = uid();
  const ext = IMG_EXT[file.mime] || "bin";
  const storage_path = `${id}.${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, storage_path), file.data);
  const img = { id, case_id: caseId, storage_path, file_name: file.filename, mime: file.mime, created_at: now() };
  db.images.push(img);
  return img;
}
// Images are private: hand out temporary signed links (1 hour), like Supabase signed URLs.
function signedImageUrl(origin, img) {
  const exp = Date.now() + 3600 * 1000;
  return `${origin}/api/files/${img.id}?exp=${exp}&sig=${sign(`${img.id}.${exp}`)}`;
}

// ---------------------------------------------------------------- seed demo data (first run only)
function seed() {
  if (db.users.length) return;
  const PASSWORD = "Demo@12345";
  const mk = (email, full_name, role, organization, country) => { const u = { id: uid(), email, password_hash: hashPassword(PASSWORD), full_name, role, organization, country, created_at: now() }; db.users.push(u); return u; };
  const hospital = mk("hospital@demo-patho.com", "Dr. Priya Nair", "hospital", "City General Hospital", "India");
  const p1 = mk("path1@demo-patho.com", "Dr. Asha Rao", "pathologist", "AIIMS Pathology", "India");
  const p2 = mk("path2@demo-patho.com", "Dr. Liam O'Connor", "pathologist", "St. James's Hospital", "Ireland");
  const p3 = mk("path3@demo-patho.com", "Dr. Mei Tanaka", "pathologist", "Tokyo Medical Centre", "Japan");
  mk("patient@demo-patho.com", "Rahul Sharma", "patient", undefined, "India");
  const sample = path.join(ROOT, "backend/database/sample-biopsy.jpg");
  const image = fs.existsSync(sample) ? fs.readFileSync(sample) : null;
  const note = "SYNTHETIC demo slide, not real patient data.";
  const addCase = (c, ops) => {
    const row = { id: uid(), hospital_id: hospital.id, ...c, created_at: now() };
    db.cases.push(row);
    if (image) storeImage(row.id, { filename: "sample-slide-4800x3600.jpg", mime: "image/jpeg", data: image });
    for (const [p, diagnosis, confidence, notes] of ops) db.diagnoses.push({ id: uid(), case_id: row.id, pathologist_id: p.id, diagnosis, confidence, notes, created_at: now() });
  };
  addCase({ title: "Breast core biopsy, 54F, palpable mass", description: `Left breast, upper outer quadrant. 1.8 cm irregular mass on ultrasound. ${note}`, tissue_type: "Breast", patient_age: 54, patient_sex: "female", status: "open" },
    [[p1, "Malignant", 4, "Crowded, hyperchromatic nuclei with loss of normal gland architecture."], [p2, "Malignant", 5, "Cribriform clusters with nuclear pleomorphism."]]);
  addCase({ title: "Colon polyp, 61M, screening colonoscopy", description: `Sessile 8 mm polyp, sigmoid colon. ${note}`, tissue_type: "Colon", patient_age: 61, patient_sex: "male", status: "closed" },
    [[p1, "Atypical", 3, "Borderline dysplasia, focal."], [p2, "Benign", 4, "Architecture preserved overall."], [p3, "Atypical", 4, "Low-grade dysplasia features in the upper third."]]);
  save();
  console.log("Seeded demo accounts + 2 sample cases (password: Demo@12345)");
}
seed();

// ---------------------------------------------------------------- routing
const routes = [];
const route = (method, pattern, opts, handler) => {
  const keys = []; const re = new RegExp("^" + pattern.replace(/:(\w+)/g, (_, k) => (keys.push(k), "([^/]+)")) + "/?$");
  routes.push({ method, re, keys, opts, handler });
};
const needRole = (ctx, ...roles) => { if (!roles.includes(ctx.user.role)) throw new HttpError(403, `Only ${roles.join(" / ")} accounts can do this`); };
const findCase = (id) => db.cases.find((c) => c.id === id);

route("POST", "/api/auth/register", { auth: false }, (ctx) => {
  const b = validate(ctx.body, S.register);
  const email = b.email.toLowerCase();
  if (db.users.some((u) => u.email === email)) throw new HttpError(400, "User already registered");
  const u = { id: uid(), email, password_hash: hashPassword(b.password), full_name: b.full_name, role: b.role, country: b.country, organization: b.organization, created_at: now() };
  db.users.push(u); save();
  return [201, { id: u.id, email: u.email, role: u.role }];
});

route("POST", "/api/auth/login", { auth: false }, (ctx) => {
  const b = validate(ctx.body, S.login);
  const u = db.users.find((x) => x.email === b.email.toLowerCase());
  if (!u || !checkPassword(b.password, u.password_hash)) throw new HttpError(401, "Wrong email or password");
  return { access_token: makeToken(u.id), user: publicProfile(u) };
});

route("GET", "/api/auth/me", {}, (ctx) => ({ id: ctx.user.id, email: ctx.user.email, role: ctx.user.role, full_name: ctx.user.full_name }));

route("GET", "/api/hospitals", { auth: false }, () =>
  db.users.filter((u) => u.role === "hospital").sort((a, b) => a.full_name.localeCompare(b.full_name)).map((u) => ({ id: u.id, full_name: u.full_name, organization: u.organization ?? null, country: u.country ?? null })));

route("GET", "/api/cases", {}, (ctx) => {
  const u = ctx.user;
  let list;
  if (u.role === "hospital") list = db.cases.filter((c) => c.hospital_id === u.id);
  else if (u.role === "pathologist") list = db.cases.filter((c) => c.status === "open");
  else return [];
  return list.slice().sort((a, b) => b.created_at.localeCompare(a.created_at)).map((c) => ({
    id: c.id, title: c.title, tissue_type: c.tissue_type ?? null, status: c.status, created_at: c.created_at, hospital_id: c.hospital_id,
    diagnoses: [{ count: db.diagnoses.filter((d) => d.case_id === c.id).length }],
  }));
});

route("POST", "/api/cases", {}, (ctx) => {
  needRole(ctx, "hospital");
  const b = validate(ctx.body, S.createCase);
  const c = { id: uid(), hospital_id: ctx.user.id, title: b.title, description: b.description ?? null, tissue_type: b.tissue_type ?? null, patient_age: b.patient_age ?? null, patient_sex: b.patient_sex ?? null, status: "open", created_at: now() };
  db.cases.push(c); save();
  return [201, c];
});

route("GET", "/api/cases/:id", {}, (ctx) => {
  const u = ctx.user;
  if (u.role === "patient") throw new HttpError(403, "Patients cannot view biopsy cases");
  const c = findCase(ctx.params.id);
  if (!c) throw new HttpError(404, "Case not found");
  if (u.role === "hospital" && c.hospital_id !== u.id) throw new HttpError(403, "Not your case");
  const h = db.users.find((x) => x.id === c.hospital_id);
  return { ...c, hospital: h ? { full_name: h.full_name, organization: h.organization ?? null, country: h.country ?? null } : null,
    images: db.images.filter((i) => i.case_id === c.id).map((i) => ({ id: i.id, file_name: i.file_name, url: signedImageUrl(ctx.origin, i) })) };
});

route("PATCH", "/api/cases/:id", {}, (ctx) => {
  needRole(ctx, "hospital");
  const b = validate(ctx.body, S.updateCase);
  const c = findCase(ctx.params.id);
  if (!c) throw new HttpError(404, "Case not found");
  if (c.hospital_id !== ctx.user.id) throw new HttpError(403, "Not your case");
  Object.assign(c, b); save();
  return c;
});

route("POST", "/api/cases/:id/images", { raw: true }, (ctx) => {
  needRole(ctx, "hospital");
  const c = findCase(ctx.params.id);
  if (!c) throw new HttpError(404, "Case not found");
  if (c.hospital_id !== ctx.user.id) throw new HttpError(403, "Not your case");
  const files = parseMultipart(ctx.raw, ctx.req.headers["content-type"]);
  if (!files.length) throw new HttpError(400, "No image files received");
  const saved = files.map((f) => { const i = storeImage(c.id, f); return { id: i.id, file_name: i.file_name }; });
  save();
  return [201, saved];
});

route("POST", "/api/diagnoses", {}, (ctx) => {
  needRole(ctx, "pathologist");
  const b = validate(ctx.body, S.diagnosis);
  const c = findCase(b.case_id);
  if (!c) throw new HttpError(404, "Case not found");
  if (c.status === "closed") throw new HttpError(409, "This case is closed");
  let d = db.diagnoses.find((x) => x.case_id === c.id && x.pathologist_id === ctx.user.id);
  if (d) Object.assign(d, { diagnosis: b.diagnosis, confidence: b.confidence, notes: b.notes ?? null });
  else { d = { id: uid(), case_id: c.id, pathologist_id: ctx.user.id, diagnosis: b.diagnosis, confidence: b.confidence, notes: b.notes ?? null, created_at: now() }; db.diagnoses.push(d); }
  save();
  return [201, d];
});

route("GET", "/api/diagnoses/mine/:caseId", {}, (ctx) => {
  needRole(ctx, "pathologist");
  return db.diagnoses.find((x) => x.case_id === ctx.params.caseId && x.pathologist_id === ctx.user.id) ?? null;
});

route("GET", "/api/consensus/:caseId", {}, (ctx) => {
  const c = findCase(ctx.params.caseId);
  if (!c) throw new HttpError(404, "Case not found");
  const u = ctx.user;
  const isOwner = u.role === "hospital" && u.id === c.hospital_id;
  // Independence rule: a pathologist only sees the consensus AFTER submitting their own opinion.
  if (!isOwner && !db.diagnoses.some((d) => d.case_id === c.id && d.pathologist_id === u.id))
    throw new HttpError(403, "Submit your own diagnosis first to see the consensus");
  const opinions = db.diagnoses.filter((d) => d.case_id === c.id).map((d) => {
    const p = db.users.find((x) => x.id === d.pathologist_id);
    return { diagnosis: d.diagnosis, confidence: d.confidence, notes: d.notes, created_at: d.created_at, pathologist: p ? { full_name: p.full_name, country: p.country ?? null } : null };
  });
  return { locked: false, consensus: calculateConsensus(opinions), opinions };
});

// signed image download (no Authorization header: <img>/OpenSeadragon can't send one)
route("GET", "/api/files/:id", { auth: false, file: true }, (ctx) => {
  const img = db.images.find((i) => i.id === ctx.params.id);
  const exp = Number(ctx.url.searchParams.get("exp")); const sig = ctx.url.searchParams.get("sig") || "";
  const good = img && exp > Date.now() && sig.length === sign(`${img.id}.${exp}`).length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(sign(`${img.id}.${exp}`)));
  if (!good) throw new HttpError(403, "Link expired or invalid");
  const file = path.join(UPLOAD_DIR, img.storage_path);
  if (!fs.existsSync(file)) throw new HttpError(404, "File missing");
  return { file, mime: img.mime };
});

// ---------------------------------------------------------------- API server
const allowedOrigin = (origin) => !origin ? null : /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) || origin === process.env.FRONTEND_URL ? origin : null;

function readBody(req, limit = MAX_FILE * MAX_FILES + 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on("data", (c) => { size += c.length; if (size > limit) { reject(new HttpError(413, "Request too large")); req.destroy(); } else chunks.push(c); });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

const api = http.createServer(async (req, res) => {
  const origin = allowedOrigin(req.headers.origin);
  if (origin) { res.setHeader("Access-Control-Allow-Origin", origin); res.setHeader("Vary", "Origin"); }
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,DELETE,OPTIONS");
  if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
  const send = (status, obj) => { const s = JSON.stringify(obj); res.writeHead(status, { "Content-Type": "application/json" }); res.end(s); };
  try {
    const url = new URL(req.url, "http://x");
    if (url.pathname === "/") { res.writeHead(200, { "Content-Type": "text/plain" }); return res.end("PathoConnect Backend Running! (local mode)"); }
    if (url.pathname === "/api/health") return send(200, { ok: true, mode: "local", time: now() });
    const r = routes.find((x) => x.method === req.method && x.re.test(url.pathname));
    if (!r) return send(404, { error: "Unknown API route" });
    const m = r.re.exec(url.pathname);
    const ctx = { req, url, params: Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])])), origin: `http://${req.headers.host}` };
    if (r.opts.auth !== false) {
      const h = req.headers.authorization;
      const token = h?.startsWith("Bearer ") ? h.slice(7) : null;
      if (!token) throw new HttpError(401, "Missing login token");
      const id = readToken(token);
      const u = id && db.users.find((x) => x.id === id);
      if (!u) throw new HttpError(401, "Invalid or expired token");
      ctx.user = { id: u.id, email: u.email, role: u.role, full_name: u.full_name };
    }
    if (req.method === "POST" || req.method === "PATCH") {
      const raw = await readBody(req);
      if (r.opts.raw) ctx.raw = raw;
      else { try { ctx.body = raw.length ? JSON.parse(raw.toString("utf8")) : {}; } catch { throw new HttpError(400, "Invalid JSON body"); } }
    }
    const out = await r.handler(ctx);
    if (r.opts.file) {
      res.writeHead(200, { "Content-Type": out.mime, "Cache-Control": "private, max-age=3600" });
      return fs.createReadStream(out.file).pipe(res);
    }
    if (Array.isArray(out) && typeof out[0] === "number") send(out[0], out[1]);
    else send(200, out);
  } catch (e) {
    if (e instanceof HttpError) return send(e.status, { error: e.error });
    console.error(e);
    send(500, { error: e.message || "Something went wrong" });
  }
});

// ---------------------------------------------------------------- static frontend server
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".ico": "image/x-icon" };
if (!fs.existsSync(path.join(FRONTEND_DIR, "index.html"))) {
  console.error(`\nFrontend folder not found at: ${FRONTEND_DIR}\nRun this from the unzipped "pathoconnect" folder and keep the backend/ and frontend/ folders side by side.\n`);
  process.exit(1);
}
// friendly shortcuts so /login, /register, /dashboard etc. also work
const SHORT = { "/login": "/pages/auth/login.html", "/register": "/pages/auth/register.html", "/hospitals": "/hospitals.html", "/dashboard": "/pages/auth/login.html" };
const web = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  p = SHORT[p.replace(/\/$/, "")] || p;
  if (p.endsWith("/")) p += "index.html";
  let file = path.normalize(path.join(FRONTEND_DIR, p));
  if (!fs.existsSync(file) && fs.existsSync(file + ".html")) file += ".html"; // /pages/auth/login -> login.html
  if (!file.startsWith(FRONTEND_DIR + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(302, { Location: "/" }); return res.end(); }
  res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-cache" });
  fs.createReadStream(file).pipe(res);
});

for (const [srv, port, label] of [[api, API_PORT, "API     "], [web, WEB_PORT, "Frontend"]]) {
  srv.on("error", (e) => { console.error(e.code === "EADDRINUSE" ? `Port ${port} is already in use. Stop the other process or set ${label.trim() === "API" ? "API_PORT" : "WEB_PORT"}.` : e); process.exit(1); });
  srv.listen(port, () => console.log(`${label} -> http://localhost:${port}`));
}
