/** Technical panel (cambios 5, decision 103): superadmins only. */
import { Router } from 'express';
import type { AppContext } from '../context';
import { audit } from '../lib/audit';
import { requireAction } from '../middleware/auth';
import { technicalPanel } from '../services/technical';

export function technicalRouter(ctx: AppContext): Router {
  const r = Router();
  r.get('/panel', requireAction('technical.view'), async (req, res) => {
    const dto = await technicalPanel(ctx);
    await audit(req, { action: 'technical.panel.view', resourceType: 'technical', resourceId: null, organizationId: null, meta: { campaigns: dto.campaigns.length } });
    res.json(dto);
  });
  return r;
}
