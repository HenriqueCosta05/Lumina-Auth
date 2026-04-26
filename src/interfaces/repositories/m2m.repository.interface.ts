export interface MachineClientRecord {
  id: string;
  tenantId: string | null;
  name: string;
  clientId: string;
  clientSecretHash: string;
  scopes: string[];
  isActive: boolean;
  createdAt: Date;
  lastUsedAt: Date | null;
}

export interface IM2mRepository {
  createClient(payload: {
    name: string;
    tenantId?: string;
    clientId: string;
    clientSecretHash: string;
    scopes: string[];
  }): Promise<MachineClientRecord>;
  listClients(tenantId?: string): Promise<MachineClientRecord[]>;
  findByClientId(clientId: string): Promise<MachineClientRecord | null>;
  updateLastUsedAt(clientId: string, at: Date): Promise<void>;
  getTenantPolicy(tenantId: string): Promise<{ allowM2m: boolean } | null>;
}
