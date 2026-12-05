import { http } from './api.js';
export const listHospitals = () => http('/hospitals');
