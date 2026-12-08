import { useState } from "react";
import { toast } from "react-toastify";
import { MdChat, MdCheck, MdContentCopy } from "react-icons/md";
import { copyTextToClipboard } from "@/utils/copyToClipboard";
import Button from "@/component/ui/Button";

/**
 * Texto pronto para colar no Muse. Não contém segredos: só instruções
 * públicas de como usar a API key que o usuário já gerou no painel acima.
 */
export const MUSE_CONTEXT = `Quero conectar você ao meu ContaPlus, meu app de finanças pessoais.

Como conectar:
1. Já gerei minha chave de API no meu perfil do ContaPlus (Meu perfil → Chaves de API).
2. A chave está salva no seu conector do ContaPlus e você deve usá-la no cabeçalho X-Api-Key ao chamar https://api.contaplus.app.br.
3. Minha chave tem os escopos dashboard:read, transacoes:read, transacoes:write, metas:write e categorias:read.

O que você pode fazer por mim:
- Ler meu resumo financeiro (POST /dashboard) e me mostrar entradas, saídas e saldo do mês.
- Ler e lançar rendas e dívidas, e acompanhar minhas metas.
- Me avisar quando eu estiver gastando demais em alguma categoria.

Regras: nunca mostre ou repita minha chave de API; nunca acesse rotas de autenticação, cobrança ou administração; se uma chamada retornar 401 ou 403, me avise que a chave pode estar expirada ou sem o escopo necessário.`;

export default function MuseContextPanel() {
  const [copiado, setCopiado] = useState(false);

  async function handleCopy() {
    const ok = await copyTextToClipboard(MUSE_CONTEXT);
    if (ok) {
      setCopiado(true);
      toast.success("Contexto copiado! Cole no Muse para conectar.");
      window.setTimeout(() => setCopiado(false), 2500);
    } else {
      toast.error(
        "Não foi possível copiar. Selecione o texto e copie manualmente.",
      );
    }
  }

  return (
    <section className="rounded-2xl border border-white/[0.08] bg-cp-card p-6 shadow-card md:p-8">
      <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
        <MdChat size={20} className="text-dash" />
        Contexto pronto para o Muse
      </h2>
      <p className="mt-1 text-sm text-cp-muted">
        Gere sua chave no painel de API keys acima, copie este texto e cole no
        Muse — ele já vem com as instruções de conexão e as regras de uso.
      </p>

      <pre className="mt-5 max-h-80 overflow-y-auto whitespace-pre-wrap break-words rounded-xl bg-black/40 px-4 py-3 font-sans text-sm leading-relaxed text-white/90">
        {MUSE_CONTEXT}
      </pre>

      <div className="mt-4 flex justify-end">
        <Button
          variant="primary"
          fullWidth={false}
          onClick={() => void handleCopy()}
        >
          {copiado ? <MdCheck size={16} /> : <MdContentCopy size={16} />}
          {copiado ? "Copiado!" : "Copiar contexto"}
        </Button>
      </div>
    </section>
  );
}
