import { http } from './api.js';
const enc = encodeURIComponent;
export const submitDiagnosis = (body) => http('/diagnoses', { method: 'POST', body });
export const myDiagnosis = (caseId) => http(`/diagnoses/mine/${enc(caseId)}`);
// Backend answers 403 until the pathologist has submitted their own opinion.
export async function getConsensus(caseId) {
  try { return await http(`/consensus/${enc(caseId)}`); } catch (e) { if (e.status === 403) return { locked: true }; throw e; }
}
