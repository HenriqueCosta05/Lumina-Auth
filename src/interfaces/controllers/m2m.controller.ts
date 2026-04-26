import type { Request, Response } from 'express';
import { ValidationError } from '../../infrastructure/utils/errors';
import { t } from '../../infrastructure/internationalization/i18n';
import type { IM2mService } from '../../use-cases/m2m/m2m.service';
import { CreateM2mClientBodySchema, M2mTokenBodySchema } from '../dtos/m2m.dto';

export class M2mController {
  constructor(private readonly m2mService: IM2mService) {}

  async token(req: Request, res: Response): Promise<void> {
    const validation = M2mTokenBodySchema.safeParse(req.body);

    if (!validation.success) {
      throw new ValidationError(t('auth.errors.validationError', 'Validation error'), validation.error.issues);
    }

    const result = await this.m2mService.token(validation.data, req.tenantId);

    res.status(200).json({ data: result });
  }

  async createClient(req: Request, res: Response): Promise<void> {
    const validation = CreateM2mClientBodySchema.safeParse(req.body);

    if (!validation.success) {
      throw new ValidationError(t('auth.errors.validationError', 'Validation error'), validation.error.issues);
    }

    const result = await this.m2mService.createClient(validation.data, req.tenantId);

    res.status(201).json({ data: result });
  }

  async listClients(req: Request, res: Response): Promise<void> {
    const clients = await this.m2mService.listClients(req.tenantId);

    res.status(200).json({ data: clients });
  }
}
