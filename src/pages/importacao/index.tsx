import Head from "next/head";
import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import LoggedLayout from "@/component/layout/LoggedLayout";
import { canSSRAuth } from "@/utils/canSSRAuth";
import { getErrorMessage, setupAPIClient } from "@/services/api";
import {
  IMPORT_ACCEPT,
  downloadImportTemplate,
  isSupportedImportFile,
  notifyImportResult,
  uploadImportFile,
  type ImportResult,
} from "@/services/files";
import { Usuario } from "@/model/type";
import PremiumCard from "@/component/ui/PremiumCard";
import Button from "@/component/ui/Button";
import { motion } from "framer-motion";
import {
  MdCloudUpload,
  MdAutoFixHigh,
  MdFactCheck,
  MdCheckCircle,
  MdClose,
  MdInsertDriveFile,
} from "react-icons/md";
import { AxiosError } from "axios";
import Link from "next/link";
import { toast } from "react-toastify";

const STEPS = [
  { icon: MdCloudUpload, title: "Upload", desc: "Arraste seu extrato ou planilha" },
  { icon: MdAutoFixHigh, title: "Processamento", desc: "IA lê e categoriza lançamentos" },
  { icon: MdFactCheck, title: "Validação", desc: "Revise antes de confirmar" },
  { icon: MdCheckCircle, title: "Importação", desc: "Dados entram no seu painel" },
];

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function ImportacaoPage({ usuario }: { usuario: Usuario }) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [loadingSend, setLoadingSend] = useState(false);
  const [loadingTemplate, setLoadingTemplate] = useState(false);
  const [lastResult, setLastResult] = useState<ImportResult | null>(null);

  const pickFile = (file: File | undefined | null) => {
    if (!file) return;
    if (!isSupportedImportFile(file)) {
      toast.warning("Formato não suportado. Use .ofx, .csv, .pdf, .xlsx ou .xls.");
      return;
    }
    setSelectedFile(file);
    setLastResult(null);
  };

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    pickFile(event.target.files?.[0]);
    event.target.value = "";
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    pickFile(event.dataTransfer.files?.[0]);
  };

  const handleSend = async () => {
    if (!selectedFile || loadingSend) return;
    setLoadingSend(true);
    try {
      const data = await uploadImportFile(selectedFile);
      notifyImportResult(data);
      setLastResult(data);
      setSelectedFile(null);
    } catch (error) {
      toast.error(
        getErrorMessage((error as AxiosError).response?.data) ||
          "Erro ao enviar o arquivo.",
        { autoClose: 9000 },
      );
    } finally {
      setLoadingSend(false);
    }
  };

  const handleDownloadTemplate = async () => {
    setLoadingTemplate(true);
    try {
      await downloadImportTemplate();
    } finally {
      setLoadingTemplate(false);
    }
  };

  const counts = lastResult?.counts;

  return (
    <>
      <Head>
        <title>Importar Extrato | Conta+</title>
      </Head>
      <LoggedLayout usuario={usuario}>
        <main className="relative flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl space-y-8">
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
              <p className="text-sm font-medium uppercase tracking-wider text-dash">Importação</p>
              <h2 className="mt-1 text-2xl font-bold text-white">Importe seu extrato OFX</h2>
              <p className="mt-2 text-sm text-cp-muted">
                Exporte o arquivo <strong className="text-white">.ofx</strong> do internet banking — é a forma principal e mais precisa de popular o Conta+. CSV, PDF e Excel também funcionam.
              </p>
            </motion.div>

            <div className="grid gap-3 sm:grid-cols-2">
              {STEPS.map(({ icon: Icon, title, desc }, i) => (
                <PremiumCard key={title} className="p-4">
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-dash/15 text-dash">
                      <Icon size={22} />
                    </span>
                    <div>
                      <p className="text-xs font-semibold text-cp-subtle">Passo {i + 1}</p>
                      <p className="font-semibold text-white">{title}</p>
                      <p className="mt-0.5 text-xs text-cp-muted">{desc}</p>
                    </div>
                  </div>
                </PremiumCard>
              ))}
            </div>

            <PremiumCard glow="green" className="p-8 text-center">
              <div
                onDragOver={(event) => {
                  event.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`rounded-2xl border-2 border-dashed px-4 py-6 transition ${
                  isDragging ? "border-dash bg-dash/10" : "border-white/[0.12]"
                }`}
              >
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-dash/15 text-dash">
                  <MdCloudUpload size={32} />
                </div>
                <h3 className="mt-4 text-lg font-semibold text-white">
                  Arraste seu arquivo aqui
                </h3>
                <p className="mt-2 text-sm text-cp-muted">
                  Prefira <strong className="text-dash">.ofx</strong> do seu banco · também .csv · .pdf · .xlsx
                </p>
                <input
                  type="file"
                  accept={IMPORT_ACCEPT}
                  ref={fileInputRef}
                  onChange={handleInputChange}
                  disabled={loadingSend}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={loadingSend}
                  className="mt-6 rounded-xl bg-gradient-to-r from-dash to-brand-600 px-6 py-3 text-sm font-semibold text-white shadow-glow transition hover:brightness-110 disabled:opacity-60"
                >
                  Selecionar arquivo
                </button>
                <div className="mt-4">
                  <Button
                    loading={loadingTemplate}
                    variant="secondary"
                    onClick={() => void handleDownloadTemplate()}
                  >
                    Baixar modelo-conta-plus.xlsx
                  </Button>
                </div>
              </div>

              {selectedFile && (
                <div className="mt-6 flex items-center gap-3 rounded-xl border border-white/[0.08] bg-cp-base/80 px-4 py-3 text-left">
                  <MdInsertDriveFile size={22} className="shrink-0 text-dash" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-white">{selectedFile.name}</p>
                    <p className="text-xs text-cp-subtle">{formatFileSize(selectedFile.size)}</p>
                  </div>
                  <button
                    type="button"
                    aria-label="Remover arquivo"
                    onClick={() => setSelectedFile(null)}
                    disabled={loadingSend}
                    className="shrink-0 rounded-lg p-1.5 text-cp-subtle transition hover:bg-white/[0.06] hover:text-white"
                  >
                    <MdClose size={18} />
                  </button>
                </div>
              )}

              {selectedFile && (
                <div className="mt-4">
                  <Button
                    loading={loadingSend}
                    variant="primary"
                    onClick={() => void handleSend()}
                  >
                    Enviar arquivo
                  </Button>
                </div>
              )}

              {lastResult && counts && (
                <div className="mt-6 rounded-xl border border-green-500/20 bg-green-500/10 px-4 py-3 text-left text-sm text-white">
                  <p className="font-semibold">Importação concluída.</p>
                  <p className="mt-1 text-cp-muted">
                    {counts.rendas ?? 0} entrada(s) · {counts.dividas ?? 0} saída(s) pagas ·{" "}
                    {counts.metas ?? 0} meta(s)
                    {counts.extratoIgnorados ? ` · ${counts.extratoIgnorados} ignorado(s)` : ""}
                    {counts.lancamentosJaRegistrados
                      ? ` · ${counts.lancamentosJaRegistrados} já existente(s)`
                      : ""}
                  </p>
                </div>
              )}

              <p className="mt-4 text-xs text-cp-subtle">
                <Link href="/importreport" className="text-dash hover:underline">
                  Ver guia de importação
                </Link>
              </p>
            </PremiumCard>
          </div>
        </main>
      </LoggedLayout>
    </>
  );
}

export const getServerSideProps = canSSRAuth(async (ctx) => {
  const apiClient = setupAPIClient(ctx);
  const user = await apiClient.get("/user/get");
  return { props: { usuario: user.data } };
});
