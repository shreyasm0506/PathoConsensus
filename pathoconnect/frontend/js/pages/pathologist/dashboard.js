import { mountPage } from '../../components/layout.js';
import { casesTable } from '../../components/ui.js';
import { listCases } from '../../services/caseService.js';
mountPage({ roles: ['pathologist'], render: async () => `<h1>Open cases</h1><p class="muted">Review each case independently. You can view the consensus after submitting your own diagnosis.</p>${casesTable(await listCases(), 'pathologist')}` });
