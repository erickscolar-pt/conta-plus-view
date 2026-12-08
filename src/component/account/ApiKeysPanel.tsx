import { FormEvent, useCallback, useEffect, useState } from "react";
import { AxiosError } from "axios";
import { toast } from "react-toastify";
import { MdAdd, MdContentCopy, MdDelete, MdKey, MdRefresh } from "react-icons/md";
import { getErrorMessage } from "@/services/api";
import { formatDate } from "@/helper";
import { copyTextToClipboard } from "@/utils/copyToClipboard";
import Button from "@/component/ui/Button";
import {
  ALL_API_KEY_SCOPES,
  API_KEY_SCOPE_LABELS,
  MUSE_PRESET_SCOPES,
  criarApiKey,
  listarApiKeys,
  revogarApiKey,
  rotacionarApiKey,
  type ApiKey,
  type ApiKeyScope,
} from "@/services/apiKeys";

const VALIDADE_OPCOES = [
  { dias: 30, label: "30 dias" },
  { dias: 90, label: "90 dias (padrão)" },
  { dias: 180, label: "180 dias" },
  { dias: 365, label: "1 ano" },
];

type StatusChave = "ativa" | "expirada" | "revogada";

function statusDaChave(chave: ApiKey): StatusChave {
  if (chave.revokedAt) return "revogada";
  if (chave.expiresAt && new Date(chave.expiresAt).getTime() <= Date.now())
    return "expirada";
  return "ativa";
}

const STATUS_LABEL: Record<StatusChave, string> = {
  ativa: "Ativa",
  expirada: "Expirada",
  revogada: "Revogada",
};

const STATUS_CLASS: Record<StatusChave, string> = {
  ativa: "bg-income/15 text-green-100 ring-1 ring-income/30",
  expirada: "bg-amber-500/15 text-amber-200 ring-1 ring-amber-500/30",
  revogada: "bg-expense/15 text-red-200 ring-1 ring-expense/30",
};

function erroApi(error: unknown, fallback: string): string {
  if (error instanceof AxiosError) {
    return getErrorMessage(error.response?.data) || fallback;
  }
  return fallback;
}

export default function ApiKeysPanel() {
  const [chaves, setChaves] = useState<ApiKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [nome, setNome] = useState("");
  const [escopos, setEscopos] = useState<ApiKeyScope[]>([...MUSE_PRESET_SCOPES]);
  const [validadeDias, setValidadeDias] = useState(90);
  const [creating, setCreating] = useState(false);
  const [actingId, setActingId] = useState<number | null>(null);
  /** Valor em claro — existe só aqui, logo após criar/rotacionar. */
  const [chaveRevelada, setChaveRevelada] = useState<{
    chave: string;
    nome: string;
  } | null>(null);

  const load = useCallback(async () => {
    try {
      setChaves(await listarApiKeys());
    } catch {
      /* perfil ainda carrega */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function toggleEscopo(escopo: ApiKeyScope) {
    setEscopos((atuais) =>
      atuais.includes(escopo)
        ? atuais.filter((e) => e !== escopo)
        : [...atuais, escopo],
    );
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    const nomeLimpo = nome.trim();
    if (!nomeLimpo) {
      toast.error("Informe um nome para a chave (ex.: Muse).");
      return;
    }
    if (escopos.length === 0) {
      toast.error("Selecione ao menos um escopo para a chave.");
      return;
    }
    setCreating(true);
    try {
      const expiresAt = new Date(
        Date.now() + validadeDias * 24 * 60 * 60 * 1000,
      ).toISOString();
      const criada = await criarApiKey({ nome: nomeLimpo, escopos, expiresAt });
      setChaveRevelada({ chave: criada.chave, nome: criada.nome });
      setNome("");
      setEscopos([...MUSE_PRESET_SCOPES]);
      setShowForm(false);
      toast.success("API key criada. Copie o valor agora — ele não poderá ser visto de novo.");
      await load();
    } catch (error) {
      toast.error(erroApi(error, "Não foi possível criar a chave."));
    } finally {
      setCreating(false);
    }
  }

  async function handleRotate(id: number, nomeChave: string) {
    if (
      !window.confirm(
        `Gerar uma nova chave para "${nomeChave}"? A chave atual para de funcionar imediatamente.`,
      )
    )
      return;
    setActingId(id);
    try {
      const nova = await rotacionarApiKey(id);
      setChaveRevelada({ chave: nova.chave, nome: nova.nome });
      toast.success("Chave rotacionada. Copie o novo valor agora.");
      await load();
    } catch (error) {
      toast.error(erroApi(error, "Não foi possível rotacionar a chave."));
    } finally {
      setActingId(null);
    }
  }

  async function handleRevoke(id: number, nomeChave: string) {
    if (
      !window.confirm(
        `Revogar a chave "${nomeChave}"? Ela para de funcionar imediatamente e não pode ser reativada.`,
      )
    )
      return;
    setActingId(id);
    try {
      await revogarApiKey(id);
      toast.success("API key revogada.");
      await load();
    } catch (error) {
      toast.error(erroApi(error, "Não foi possível revogar a chave."));
    } finally {
      setActingId(null);
    }
  }

  async function handleCopyChave() {
    if (!chaveRevelada) return;
    const ok = await copyTextToClipboard(chaveRevelada.chave);
    if (ok) {
      toast.success("Chave copiada!");
    } else {
      toast.error("Não foi possível copiar. Selecione o valor e copie manualmente.");
    }
  }

  const ativas = chaves.filter((c) => statusDaChave(c) === "ativa").length;

  return (
    <section className="rounded-2xl border border-white/[0.08] bg-cp-card p-6 shadow-card md:p-8">
      <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
        <MdKey size={20} className="text-dash" />
        API keys
      </h2>
      <p className="mt-1 text-sm text-cp-muted">
        Gere chaves para conectar aplicativos externos à sua conta — como o Muse,
        seu assistente de IA. Cada chave só acessa o que os escopos permitem, e o
        valor só é exibido uma vez, na criação.
      </p>

      {chaveRevelada ? (
        <div className="mt-5 rounded-xl border border-dash/40 bg-dash/10 p-4">
          <p className="text-sm font-semibold text-white">
            Sua chave &ldquo;{chaveRevelada.nome}&rdquo; foi criada — copie agora!
          </p>
          <p className="mt-1 text-xs text-cp-muted">
            Por segurança, este valor não poderá ser visto de novo. Guarde-o no
            aplicativo que vai usar a chave.
          </p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <code className="min-w-0 flex-1 break-all rounded-lg bg-black/40 px-3 py-2 font-mono text-xs text-white sm:text-sm">
              {chaveRevelada.chave}
            </code>
            <Button
              variant="primary"
              fullWidth={false}
              onClick={() => void handleCopyChave()}
            >
              <MdContentCopy size={16} /> Copiar chave
            </Button>
          </div>
          <button
            type="button"
            className="mt-3 text-xs font-medium text-cp-muted underline underline-offset-2 hover:text-white"
            onClick={() => setChaveRevelada(null)}
          >
            Já copiei, ocultar valor
          </button>
        </div>
      ) : null}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-cp-muted">
          {loading
            ? "Carregando suas chaves…"
            : `${ativas} de ${chaves.length} chave(s) ativa(s) · limite de 5 ativas`}
        </p>
        {!showForm ? (
          <Button
            variant="primary"
            fullWidth={false}
            onClick={() => setShowForm(true)}
          >
            <MdAdd size={18} /> Nova chave
          </Button>
        ) : null}
      </div>

      {showForm ? (
        <form
          className="mt-5 space-y-5 rounded-xl border border-white/10 bg-cp-card-secondary/40 p-4 md:p-5"
          onSubmit={(e) => void handleCreate(e)}
        >
          <div>
            <label
              className="block text-sm font-medium text-cp-muted"
              htmlFor="apikey-nome"
            >
              Nome da chave
            </label>
            <input
              id="apikey-nome"
              type="text"
              value={nome}
              maxLength={60}
              placeholder="Ex.: Muse"
              onChange={(e) => setNome(e.target.value)}
              className="mt-1 block w-full rounded-xl border border-white/10 bg-cp-card-secondary/60 px-4 py-3 text-sm text-white shadow-sm transition placeholder:text-white0 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>

          <fieldset>
            <legend className="text-sm font-medium text-cp-muted">
              Escopos — o que esta chave pode fazer
            </legend>
            <div className="mt-2 space-y-2">
              {ALL_API_KEY_SCOPES.map((escopo) => (
                <label
                  key={escopo}
                  className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/10 px-3 py-2.5 text-sm transition hover:bg-white/[0.03]"
                >
                  <input
                    type="checkbox"
                    checked={escopos.includes(escopo)}
                    onChange={() => toggleEscopo(escopo)}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-emerald-500"
                  />
                  <span>
                    <span className="block font-mono text-[13px] text-white">
                      {escopo}
                    </span>
                    <span className="block text-xs text-cp-muted">
                      {API_KEY_SCOPE_LABELS[escopo]}
                    </span>
                  </span>
                </label>
              ))}
            </div>
            <p className="mt-2 text-xs text-cp-subtle">
              Para conectar o Muse, deixe todos os 5 escopos marcados — é a
              configuração padrão.
            </p>
          </fieldset>

          <div>
            <label
              className="block text-sm font-medium text-cp-muted"
              htmlFor="apikey-validade"
            >
              Validade
            </label>
            <select
              id="apikey-validade"
              value={validadeDias}
              onChange={(e) => setValidadeDias(Number(e.target.value))}
              className="mt-1 block w-full rounded-xl border border-white/10 bg-cp-card-secondary/60 px-4 py-3 text-sm text-white shadow-sm transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
            >
              {VALIDADE_OPCOES.map((op) => (
                <option key={op.dias} value={op.dias}>
                  {op.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Button
              variant="secondary"
              fullWidth={false}
              onClick={() => setShowForm(false)}
            >
              Cancelar
            </Button>
            <Button variant="primary" fullWidth={false} loading={creating} type="submit">
              Criar chave
            </Button>
          </div>
        </form>
      ) : null}

      <ul className="mt-5 space-y-3">
        {!loading && chaves.length === 0 ? (
          <li className="rounded-xl border border-dashed border-white/10 px-4 py-4 text-sm text-white0">
            Você ainda não tem nenhuma API key. Crie a primeira para conectar o
            Muse ou outro aplicativo.
          </li>
        ) : null}
        {chaves.map((chave) => {
          const status = statusDaChave(chave);
          const busy = actingId === chave.id;
          return (
            <li
              key={chave.id}
              className="rounded-xl border border-white/10 bg-cp-card-secondary/40 px-4 py-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-white">{chave.nome}</p>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_CLASS[status]}`}
                >
                  {STATUS_LABEL[status]}
                </span>
              </div>
              <p className="mt-1 break-all font-mono text-xs text-dash">
                {chave.prefixo}…
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {chave.escopos.map((escopo) => (
                  <span
                    key={escopo}
                    className="rounded-lg bg-white/[0.06] px-2 py-0.5 font-mono text-[11px] text-cp-muted"
                  >
                    {escopo}
                  </span>
                ))}
              </div>
              <p className="mt-2 text-xs text-white0">
                Criada em {formatDate(chave.createdAt)}
                {chave.expiresAt ? ` · expira em ${formatDate(chave.expiresAt)}` : ""}
                {chave.lastUsedAt
                  ? ` · último uso em ${formatDate(chave.lastUsedAt)}`
                  : " · nunca usada"}
              </p>
              {status === "ativa" ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    fullWidth={false}
                    loading={busy}
                    onClick={() => void handleRotate(chave.id, chave.nome)}
                  >
                    <MdRefresh size={16} /> Rotacionar
                  </Button>
                  <Button
                    variant="expense"
                    fullWidth={false}
                    loading={busy}
                    onClick={() => void handleRevoke(chave.id, chave.nome)}
                  >
                    <MdDelete size={16} /> Revogar
                  </Button>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
