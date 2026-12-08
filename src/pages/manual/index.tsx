import { useState } from "react";
import PublicDocLayout from "@/component/layout/PublicDocLayout";
import DocSection from "@/component/doc/DocSection";
import Link from "next/link";
import { toast } from "react-toastify";
import { MdCheck, MdContentCopy } from "react-icons/md";
import { MUSE_CONTEXT } from "@/component/account/MuseContextPanel";
import { copyTextToClipboard } from "@/utils/copyToClipboard";

export default function Manual() {
  const [copiado, setCopiado] = useState(false);

  async function handleCopyContext() {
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
    <PublicDocLayout
      title="Manual de Instruções | Conta+"
      heading="Manual de Instruções"
      description={
        <>
          Guia rápido para começar no Conta+ e aproveitar melhor as funcionalidades de controle financeiro, incluindo importação por planilha e extrato bancário.
        </>
      }
    >
        <DocSection title="Primeiros passos">
          <ol className="mt-2 list-inside list-decimal space-y-1 text-slate-300 marker:text-brand-400">
            <li>Cadastre-se ou faça login.</li>
            <li>Cadastre rendas e saídas (ou importe pelo Excel).</li>
            <li>Acompanhe o saldo no dashboard.</li>
            <li>Defina metas financeiras com categoria e opção de descontar do saldo.</li>
          </ol>
        </DocSection>

        <DocSection title="Importação de arquivos e extrato">
          <p className="mt-2 text-slate-300">
            Você pode lançar vários registros de uma vez com o arquivo oficial{" "}
            <strong className="text-slate-200">modelo-conta-plus.xlsx</strong> ou enviar arquivos
            bancários em <strong className="text-slate-200">CSV</strong> e{" "}
            <strong className="text-slate-200">OFX</strong>.
          </p>
          <ul className="mt-2 list-inside list-disc space-y-2 text-slate-300 marker:text-brand-400">
            <li>
              <strong>Onde baixar:</strong> menu lateral (logado) em Importar arquivo, ou a página{" "}
              <Link href="/importreport" >
                Importação de relatórios
              </Link>
              .
            </li>
            <li>
              <strong>Abas:</strong> Salário (entradas), Dívidas (saídas com tipo), Metas (com
              categoria) e Extrato (créditos e débitos como no banco).
            </li>
            <li>
              <strong>Extrato bancário:</strong> exporte o extrato do seu banco em CSV ou OFX e
              envie direto, ou copie para a aba Extrato do modelo se quiser revisar antes. Veja o
              passo a passo detalhado na página de importação.
            </li>
            <li>
              <strong>Validação:</strong> datas em dd/mm/aaaa, valores em real, tipos de saída
              criados automaticamente quando necessário. Erros mostram aba e linha do problema.
            </li>
          </ul>
        </DocSection>

        <DocSection title="Funcionalidades principais">
          <ul className="mt-2 list-inside list-disc space-y-1 text-slate-300 marker:text-brand-400">
            <li>
              <strong>Rendas:</strong> registre entradas por data.
            </li>
            <li>
              <strong>Saídas e dívidas:</strong> controle pagamentos, status, parcelas e tipos.
            </li>
            <li>
              <strong>Metas:</strong> objetivos com categoria única e opção de descontar do saldo.
            </li>
            <li>
              <strong>Dashboard:</strong> gráficos, filtros e saldo do período (entradas menos
              saídas e metas que descontam).
            </li>
          </ul>
        </DocSection>

        <DocSection title="Dúvidas frequentes">
          <div className="mt-2 space-y-4 text-slate-300">
            <div>
              <p className="font-semibold text-slate-100">Como redefinir minha senha?</p>
              <p>Clique em &quot;Esqueci minha senha&quot; na tela de login e siga as instruções.</p>
            </div>
            <div>
              <p className="font-semibold text-slate-100">A importação Excel falhou. O que fazer?</p>
              <p>
                Leia a mensagem de erro (ela indica aba e linha). Confira cabeçalhos na primeira
                linha, datas e valores. Use sempre o modelo atual baixado pelo sistema.
              </p>
            </div>
            <div>
              <p className="font-semibold text-slate-100">Onde vejo alertas e lembretes?</p>
              <p>As notificações aparecem no sino no topo da aplicação.</p>
            </div>
          </div>
        </DocSection>
        <div id="integracao-muse" className="scroll-mt-28">
          <DocSection title="Integração com o Muse" variant="ai">
            <p className="mt-2 text-slate-300">
              Conecte o Conta+ ao assistente Muse, da Meta, e converse com suas finanças:
              pergunte sobre gastos, metas e dívidas e receba respostas com base nos seus
              lançamentos reais. A conexão usa uma chave de API que você gera no seu perfil
              — o Muse nunca vê sua senha.
            </p>

            <ol className="mt-4 list-inside list-decimal space-y-2 text-slate-300 marker:text-brand-400">
              <li>
                <strong className="text-slate-100">Crie sua conta</strong> (ou faça login)
                no Conta+.
              </li>
              <li>
                <strong className="text-slate-100">Gere a chave:</strong> em{" "}
                <strong className="text-slate-100">Meu perfil → Chaves de API</strong>,
                crie uma chave com o nome Muse e os escopos de leitura e escrita.
              </li>
              <li>
                <strong className="text-slate-100">Copie a chave na hora:</strong> o valor
                completo aparece uma única vez, logo após a criação. Guarde em local
                seguro — depois não é possível vê-lo novamente.
              </li>
              <li>
                <strong className="text-slate-100">Salve no conector do Muse:</strong>{" "}
                conecte sua chave de API do ContaPlus no Muse (o Muse pede a chave uma
                única vez e a guarda com segurança).
              </li>
              <li>
                <strong className="text-slate-100">Cole o contexto pronto abaixo</strong>{" "}
                na conversa com o Muse — ele já vem com as instruções de conexão e as
                regras de uso.
              </li>
            </ol>

            <p className="mt-5 font-semibold text-slate-100">
              Contexto pronto para o Muse
            </p>
            <pre className="mt-2 max-h-80 overflow-y-auto whitespace-pre-wrap break-words rounded-xl bg-black/40 px-4 py-3 font-sans text-sm leading-relaxed text-white/90">
              {MUSE_CONTEXT}
            </pre>
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={() => void handleCopyContext()}
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:brightness-110"
              >
                {copiado ? <MdCheck size={16} /> : <MdContentCopy size={16} />}
                {copiado ? "Copiado!" : "Copiar contexto"}
              </button>
            </div>

            <p className="mt-5 font-semibold text-slate-100">Segurança e controle</p>
            <ul className="mt-2 list-inside list-disc space-y-1 text-slate-300 marker:text-brand-400">
              <li>
                A chave só acessa os escopos concedidos (
                <code className="text-brand-300">dashboard:read</code>,{" "}
                <code className="text-brand-300">transacoes:read</code>,{" "}
                <code className="text-brand-300">transacoes:write</code>,{" "}
                <code className="text-brand-300">metas:write</code> e{" "}
                <code className="text-brand-300">categorias:read</code>).
              </li>
              <li>
                Você pode rotacionar ou revogar a chave a qualquer momento em{" "}
                <strong className="text-slate-100">Meu perfil → Chaves de API</strong>.
              </li>
              <li>
                Nunca compartilhe sua chave com outras pessoas nem a cole em lugares
                públicos.
              </li>
            </ul>

            <p className="mt-5 font-semibold text-slate-100">Problemas comuns</p>
            <div className="mt-2 space-y-4 text-slate-300">
              <div>
                <p className="font-semibold text-slate-100">
                  O Muse retornou erro 401 ou 403. O que fazer?
                </p>
                <p>
                  Verifique se a chave está ativa e com os escopos necessários em Meu
                  perfil → Chaves de API. Uma chave revogada ou sem o escopo da rota não
                  funciona.
                </p>
              </div>
              <div>
                <p className="font-semibold text-slate-100">
                  Minha chave expirou. E agora?
                </p>
                <p>
                  As chaves expiram em até 90 dias (ou na validade escolhida). Gere uma
                  nova em Meu perfil → Chaves de API e atualize a conexão no Muse.
                </p>
              </div>
              <div>
                <p className="font-semibold text-slate-100">
                  Perdi minha chave. Como recupero?
                </p>
                <p>
                  Não é possível recuperar o valor: revogue a chave perdida e crie uma
                  nova no seu perfil.
                </p>
              </div>
            </div>
          </DocSection>
        </div>
    </PublicDocLayout>
  );
}
