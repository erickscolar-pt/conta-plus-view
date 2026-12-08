import { AxiosError } from 'axios';
import { toast } from 'react-toastify';
import { getErrorMessage, setupAPIClient } from './api';

/** Formatos aceitos na importação (mesmos do input do modal de importação). */
export const IMPORT_ACCEPT = '.xlsx,.xls,.csv,.ofx,.pdf';

const SUPPORTED_EXTENSIONS = ['.xlsx', '.xls', '.csv', '.ofx', '.pdf'];

export interface ImportCounts {
  rendas?: number;
  dividas?: number;
  metas?: number;
  extratoIgnorados?: number;
  transferencias?: number;
  transferenciasJaRegistradas?: number;
  transferenciasInternas?: number;
  transferenciasInternasJaRegistradas?: number;
  lancamentosJaRegistrados?: number;
}

export interface ImportResult {
  message?: string;
  counts?: ImportCounts;
  possiveisTransferencias?: Array<{
    contraparte?: string;
    candidatos?: string[];
  }>;
}

export function isSupportedImportFile(file: File): boolean {
  const name = file.name.toLowerCase();
  return SUPPORTED_EXTENSIONS.some((ext) => name.endsWith(ext));
}

/** Envia o arquivo para POST /files/import-file e devolve o resultado. */
export async function uploadImportFile(file: File): Promise<ImportResult> {
  const apiClient = setupAPIClient();
  const formData = new FormData();
  formData.append('file', file);
  const response = await apiClient.post<ImportResult>('/files/import-file', formData);
  return response.data;
}

/** Mensagem de sucesso com as contagens da importação. */
export function buildImportSuccessMessage(data: ImportResult): string {
  const c = data.counts;
  const transferBit =
    c != null && ((c.transferencias ?? 0) > 0 || (c.transferenciasJaRegistradas ?? 0) > 0)
      ? `, ${c.transferencias ?? 0} transferência(s) entre pessoas conectadas${
          c.transferenciasJaRegistradas
            ? ` (${c.transferenciasJaRegistradas} já registrada(s))`
            : ''
        }`
      : '';
  const internalBit =
    c != null &&
    ((c.transferenciasInternas ?? 0) > 0 ||
      (c.transferenciasInternasJaRegistradas ?? 0) > 0)
      ? `, ${c.transferenciasInternas ?? 0} entre suas contas`
      : '';
  const matchedBit =
    c != null && (c.lancamentosJaRegistrados ?? 0) > 0
      ? `, ${c.lancamentosJaRegistrados} já existente(s) (ignorado/substituído)`
      : '';
  const detail =
    c != null
      ? ` (${c.rendas ?? 0} entrada(s), ${c.dividas ?? 0} saída(s) pagas${c.extratoIgnorados ? `, ${c.extratoIgnorados} ignorado(s)` : ''}${transferBit}${internalBit}${matchedBit}, ${c.metas ?? 0} meta(s)).`
      : '';
  return (data.message ?? 'Importação concluída.') + detail;
}

/** Mostra os toasts de resultado da importação (sucesso + transferências ambíguas). */
export function notifyImportResult(data: ImportResult): void {
  toast.success(buildImportSuccessMessage(data));
  const ambiguous = data.possiveisTransferencias ?? [];
  if (ambiguous.length > 0) {
    toast.info(
      `${ambiguous.length} lançamento(s) podem ser transferência, mas o nome no extrato ficou ambíguo. Confira em Movimentações.`,
      { autoClose: 9000 },
    );
  }
}

/** Baixa o modelo de planilha (GET /files/download-template). */
export async function downloadImportTemplate(): Promise<void> {
  const apiClient = setupAPIClient();
  try {
    const response = await apiClient.get(`/files/download-template`, {
      responseType: 'blob',
    });
    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'modelo-conta-plus.xlsx');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Download da planilha concluído.');
  } catch (error) {
    toast.error(
      getErrorMessage((error as AxiosError).response?.data) ||
        'Não foi possível baixar o modelo.',
    );
  }
}
