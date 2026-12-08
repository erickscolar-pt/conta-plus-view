import { setupAPIClient } from "@/services/api";

/**
 * Escopos de API key (espelham `ApiKeyScopes` do backend). A chave só acessa
 * as rotas que exigem os escopos concedidos; rotas sem escopo declarado
 * nunca aceitam API key.
 */
export type ApiKeyScope =
  | "dashboard:read"
  | "transacoes:read"
  | "transacoes:write"
  | "metas:write"
  | "categorias:read";

export const ALL_API_KEY_SCOPES: ApiKeyScope[] = [
  "dashboard:read",
  "transacoes:read",
  "transacoes:write",
  "metas:write",
  "categorias:read",
];

/** Escopos pré-selecionados na criação — os que o Muse precisa. */
export const MUSE_PRESET_SCOPES: ApiKeyScope[] = [...ALL_API_KEY_SCOPES];

/** Rótulos em pt-BR para exibir cada escopo na tela. */
export const API_KEY_SCOPE_LABELS: Record<ApiKeyScope, string> = {
  "dashboard:read": "Ler dashboard e resumo",
  "transacoes:read": "Ler transações (receitas, dívidas e metas)",
  "transacoes:write": "Criar e editar transações",
  "metas:write": "Criar e editar metas",
  "categorias:read": "Ler categorias (tipos de dívida)",
};

/**
 * Visão pública de uma chave — nunca inclui hash nem valor em claro
 * (o backend também nunca os retorna na listagem).
 */
export type ApiKey = {
  id: number;
  nome: string;
  prefixo: string;
  escopos: ApiKeyScope[];
  expiresAt: string | null;
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

/**
 * Resposta da criação/rotação — o valor em claro (`chave`) aparece
 * UMA única vez. Depois de sair desta resposta, não há como recuperá-lo.
 */
export type ApiKeyCreated = ApiKey & {
  chave: string;
};

export type CreateApiKeyPayload = {
  nome: string;
  escopos: ApiKeyScope[];
  /** ISO 8601. Omitido = 90 dias a partir da criação (padrão do backend). */
  expiresAt?: string;
};

export async function listarApiKeys(): Promise<ApiKey[]> {
  const api = setupAPIClient();
  const response = await api.get<ApiKey[]>("/api-keys");
  return response.data ?? [];
}

export async function criarApiKey(
  payload: CreateApiKeyPayload,
): Promise<ApiKeyCreated> {
  const api = setupAPIClient();
  const response = await api.post<ApiKeyCreated>("/api-keys", payload);
  return response.data;
}

export async function rotacionarApiKey(id: number): Promise<ApiKeyCreated> {
  const api = setupAPIClient();
  const response = await api.post<ApiKeyCreated>(`/api-keys/${id}/rotate`);
  return response.data;
}

export async function revogarApiKey(
  id: number,
): Promise<{ revoked: boolean; id: number }> {
  const api = setupAPIClient();
  const response = await api.delete<{ revoked: boolean; id: number }>(
    `/api-keys/${id}`,
  );
  return response.data;
}
