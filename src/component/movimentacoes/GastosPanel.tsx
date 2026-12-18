import { Table } from "@/component/ui/table";
import { getErrorMessage, setupAPIClient } from "@/services/api";
import { AxiosError } from "axios";
import { formatCurrency, formatDate } from "@/helper";
import { useCallback, useEffect, useMemo, useState, type ChangeEvent } from "react";
import Modal from "@/component/ui/modal";
import {
  modalInfo,
  modalInput,
  modalInset,
  modalLabel,
  modalMuted,
  modalSelect,
  modalSecondaryBtn,
  modalTitle,
} from "@/component/ui/modal/modalClasses";
import Button from "@/component/ui/Button";
import Calendar from "@/component/ui/calendar";
import { toast } from "react-toastify";
import InputMoney from "@/component/ui/inputMoney";
import NotFound from "@/component/notfound";
import { Toggle } from "@/component/ui/toggle";
import { Dividas, ITipoDivida, Rendas, Usuario } from "@/model/type";
import { MdAdd, MdEdit, MdDelete, MdAutoFixHigh, MdSwapHoriz } from "react-icons/md";
import MovimentacoesListControls from "@/component/movimentacoes/MovimentacoesListControls";
import { TruncatedCell } from "@/component/ui/TruncatedCell";
import GastosMobileCards from "@/component/movimentacoes/GastosMobileCards";
import BulkActionBar, {
  SelectionCheckbox,
} from "@/component/movimentacoes/BulkActionBar";
import { listarTransferencias } from "@/services/transferencias";
import {
  isTransferenciaGasto,
  periodFromGastoFilter,
  sortGastosByDateDesc,
  transferenciaEnviadaToGastoRow,
  TRANSFERENCIA_CATEGORY_FILTER,
} from "@/component/movimentacoes/gastoTransferRows";

const filterSelectClass =
  "min-w-[9rem] rounded-lg border border-white/10 bg-cp-base/80 px-2 py-1.5 text-sm text-white focus:border-primary/40 focus:outline-none focus:ring-2 focus:ring-primary/20";

export interface GastosPanelProps {
  dividas: Dividas[];
  rendas: Rendas[];
  usuario: Usuario;
  tipodivida: ITipoDivida[];
  embedded?: boolean;
  onDataMutated?: () => void;
  /** Incrementar para abrir o modal de criação a partir da página. */
  openCreateSignal?: number;
  /** Incrementar após criar transferência (ou outra mutação) para recarregar a lista. */
  refreshKey?: number;
}
interface RequestData {
  nome_divida: string;
  valor: number;
  valor_debito_vinculo?: number | null;
  data_inclusao?: Date;
  vinculo_id?: number | null;
  ref_debt?: number | null;
  installments?: number;
  tipoDividaId: number;
}
export default function GastosPanel({
  dividas: initialDividas,
  rendas: initialRendas,
  usuario,
  tipodivida,
  embedded = false,
  onDataMutated,
  openCreateSignal = 0,
  refreshKey = 0,
}: GastosPanelProps) {
  const [isModalEdit, setIsModalEdit] = useState(false);
  const [isModalCreate, setIsModalCreate] = useState(false);
  const [valor, setValor] = useState(0);
  const [nomeDivida, setNomeDivida] = useState("");
  const [selectedValueEdit, setSelectedValueEdit] = useState("");
  const [createValorDebt, setCreateValorDebt] = useState(0);
  const [tipoDividaSelected, setTipoDividaSelected] = useState("");
  const [tipoDividaEditSelected, setTipoDividaEditSelected] = useState(0);
  const [createValor, setCreateValor] = useState(0);
  /** Data escolhida no Calendar do modal de criação (o submit agora é explícito). */
  const [createDate, setCreateDate] = useState<Date | null>(null);
  const [refDebt, setRefDebt] = useState(0);
  const [editValorDebt, setEditValorDebt] = useState(0);
  const [createNomeDivida, setCreateNomeDivida] = useState("");
  const [createVinculo, setCreateVinculo] = useState("");
  const [selectedValue, setSelectedValue] = useState("");
  const [modalDividas, setModalDividas] = useState<Dividas>();
  const [loading, setLoading] = useState(false);
  const [dividas, setDividas] = useState<Dividas[]>(initialDividas);
  const [transferenciasEnviadas, setTransferenciasEnviadas] = useState<Dividas[]>(
    [],
  );
  const [rendas, setRendas] = useState<Rendas[]>(initialRendas);
  const [isInstallments, setIsInstallments] = useState(false);
  const [installments, setInstallments] = useState(1);
  const [filterDate, setFilterDate] = useState("");
  const [filterType, setFilterType] = useState<"day" | "month">("day");

  useEffect(() => {
    if (openCreateSignal && openCreateSignal > 0) {
      setIsModalCreate(true);
    }
  }, [openCreateSignal]);
  const [debtTypes, setDebtTypes] = useState<ITipoDivida[]>(tipodivida ?? []);
  const [newDebtTypeName, setNewDebtTypeName] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [paymentFilter, setPaymentFilter] = useState<"all" | "paid" | "unpaid">(
    "all",
  );
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [recategorizing, setRecategorizing] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);

  const uncategorizedCount = useMemo(() => {
    return dividas.filter((d) => {
      const nome =
        debtTypes.find((t) => t.id === d.tipo_divida_id)?.nome?.toLowerCase() ??
        "";
      return nome === "extrato importado";
    }).length;
  }, [dividas, debtTypes]);

  const gastoRows = useMemo(() => {
    return [...dividas, ...transferenciasEnviadas].sort(sortGastosByDateDesc);
  }, [dividas, transferenciasEnviadas]);

  const filteredDividas = useMemo(() => {
    let list = [...gastoRows];
    if (paymentFilter === "paid") {
      list = list.filter((d) => d.payment === true);
    } else if (paymentFilter === "unpaid") {
      list = list.filter((d) => !d.payment && !isTransferenciaGasto(d));
    }
    if (categoryFilter === TRANSFERENCIA_CATEGORY_FILTER) {
      list = list.filter((d) => isTransferenciaGasto(d));
    } else if (categoryFilter !== "all") {
      const cid = Number(categoryFilter);
      list = list.filter(
        (d) => !isTransferenciaGasto(d) && d.tipo_divida_id === cid,
      );
    }
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter((d) => {
        if (isTransferenciaGasto(d)) {
          return (
            (d.nome_divida || "").toLowerCase().includes(q) ||
            (d.username || "").toLowerCase().includes(q) ||
            (d.operationId || "").toLowerCase().includes(q) ||
            "transferência".includes(q) ||
            "transferencia".includes(q) ||
            String(d.valor ?? "").includes(q) ||
            formatDate(d.data_inclusao).toLowerCase().includes(q)
          );
        }
        const cat =
          debtTypes
            .find((t) => t.id === d.tipo_divida_id)
            ?.nome?.toLowerCase() ?? "";
        return (
          (d.nome_divida || "").toLowerCase().includes(q) ||
          (d.username || "").toLowerCase().includes(q) ||
          cat.includes(q) ||
          String(d.valor ?? "").includes(q) ||
          String(d.quantoVouPagar ?? "").includes(q) ||
          formatDate(d.data_inclusao).toLowerCase().includes(q)
        );
      });
    }
    return list;
  }, [
    gastoRows,
    searchQuery,
    paymentFilter,
    categoryFilter,
    debtTypes,
  ]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredDividas.length / pageSize) || 1,
  );

  useEffect(() => {
    setPage(1);
  }, [searchQuery, pageSize, gastoRows, paymentFilter, categoryFilter]);

  useEffect(() => {
    setSelectedIds(new Set());
  }, [gastoRows]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const safePage = Math.min(Math.max(1, page), totalPages);

  const paginatedDividas = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredDividas.slice(start, start + pageSize);
  }, [filteredDividas, safePage, pageSize]);

  const deletableOnPage = useMemo(
    () => paginatedDividas.filter((d) => !isTransferenciaGasto(d)),
    [paginatedDividas],
  );

  const pageAllSelected =
    deletableOnPage.length > 0 &&
    deletableOnPage.every((d) => selectedIds.has(d.id));

  const selectedTotal = useMemo(
    () =>
      dividas
        .filter((d) => selectedIds.has(d.id))
        .reduce((acc, d) => acc + (d.quantoVouPagar || 0), 0),
    [dividas, selectedIds],
  );

  /** Saídas em aberto no filtro atual (sem transferências), para "marcar todas do período". */
  const openInFilter = useMemo(
    () => filteredDividas.filter((d) => !d.payment && !isTransferenciaGasto(d)),
    [filteredDividas],
  );
  const openInFilterTotal = useMemo(
    () => openInFilter.reduce((acc, d) => acc + (d.quantoVouPagar || 0), 0),
    [openInFilter],
  );

  function toggleSelect(id: number, next: boolean) {
    setSelectedIds((prev) => {
      const copy = new Set(prev);
      if (next) copy.add(id);
      else copy.delete(id);
      return copy;
    });
  }

  function toggleSelectPage(next: boolean) {
    setSelectedIds((prev) => {
      const copy = new Set(prev);
      for (const d of deletableOnPage) {
        if (next) copy.add(d.id);
        else copy.delete(d.id);
      }
      return copy;
    });
  }

  const total = dividas.reduce(
    (acc: number, divida: Dividas) => acc + (divida.quantoVouPagar || 0),
    0
  );
  const totalPago = dividas.reduce(
    (acc: number, divida: Dividas) =>
      acc + ((divida.payment === true && divida.quantoVouPagar) || 0),
    0
  );
  const totalTransferenciasEnviadas = transferenciasEnviadas.reduce(
    (acc, row) => acc + (row.quantoVouPagar || 0),
    0,
  );
  const totalRendas = rendas.reduce(
    (acc: number, renda: Rendas) => acc + (renda.valor || 0),
    0
  );

  const getTipoDivida = (tipoDividaId: number, row?: Dividas) => {
    if (row && isTransferenciaGasto(row)) return "Transferência";
    const tipoDivida = debtTypes.find((tipo) => tipo.id === tipoDividaId);
    return tipoDivida ? tipoDivida.nome : "Categoria não encontrada";
  };

  const columns = [
    {
      title: "",
      key: "select",
      render: (d: Dividas) =>
        isTransferenciaGasto(d) ? (
          <span className="inline-block w-4" aria-hidden />
        ) : (
          <input
            type="checkbox"
            checked={selectedIds.has(d.id)}
            onChange={(e) => toggleSelect(d.id, e.target.checked)}
            className="h-4 w-4 rounded border-white/20 bg-cp-base text-primary focus:ring-primary/40"
            aria-label={`Selecionar ${d.nome_divida}`}
          />
        ),
    },
    {
      title: "Conta",
      key: "nome_divida",
      headerClassName: "min-w-0 max-w-[10rem] sm:max-w-[14rem] md:max-w-[18rem]",
      cellClassName: "min-w-0 max-w-[10rem] sm:max-w-[14rem] md:max-w-[18rem]",
      render: (d: Dividas) => (
        <div className="min-w-0 space-y-1">
          <TruncatedCell text={d.nome_divida} className="max-w-full" />
          {isTransferenciaGasto(d) ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-dash/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-dash ring-1 ring-dash/25">
              <MdSwapHoriz size={12} aria-hidden />
              Transferência
            </span>
          ) : null}
        </div>
      ),
    },
    { title: "Valor do boleto", key: "valor", formatter: formatCurrency },
    {
      title: "Categoria",
      key: "tipo_divida_id",
      headerClassName: "w-[7.5rem] max-w-[9rem]",
      cellClassName: "w-[7.5rem] max-w-[9rem]",
      render: (d: Dividas) => (
        <TruncatedCell
          text={getTipoDivida(d.tipo_divida_id ?? 0, d)}
          className="max-w-full"
        />
      ),
    },
    {
      title: "Vou dividir com",
      key: "username",
      headerClassName: "max-w-[7rem]",
      cellClassName: "max-w-[7rem]",
      render: (d: Dividas) => (
        <TruncatedCell text={d.username} className="max-w-full" />
      ),
    },
    {
      title: "Quanto meu parceiro(a) paga",
      key: "valor_debito_vinculo",
      render: (d: Dividas) =>
        isTransferenciaGasto(d)
          ? "—"
          : formatCurrency(d.valor_debito_vinculo ?? 0),
    },
    {
      title: "Quanto vou pagar",
      key: "quantoVouPagar",
      formatter: formatCurrency,
    },
    {
      title: "N° Parcela",
      key: "plot",
      render: (d: Dividas) => (isTransferenciaGasto(d) ? "—" : d.plot || "—"),
    },
    { title: "Vence dia", key: "data_inclusao", formatter: formatDate },
    {
      title: "Pago",
      key: "",
      render: (divida: Dividas) =>
        isTransferenciaGasto(divida) ? (
          <span className="text-xs font-medium text-emerald-300">Enviado</span>
        ) : (
          <Toggle
            key={divida.id}
            checked={divida.payment ?? false}
            onChange={(e) => handleTogglePaid(divida.id, e.target.checked)}
          />
        ),
    },
    {
      title: "",
      key: "edit",
      render: (divida: Dividas) =>
        !isTransferenciaGasto(divida) &&
        divida.is_edit && (
          <button
            className="flex h-8 w-8 items-center justify-center rounded-full bg-sky-500/30 text-white hover:bg-sky-500/50"
            onClick={() => handleEdit(divida)}
            title="Editar"
          >
            <MdEdit size={24} className="text-white" />
          </button>
        ),
    },
    {
      title: "",
      key: "delete",
      render: (divida: Dividas) =>
        !isTransferenciaGasto(divida) &&
        divida.is_edit && (
          <button
            className="flex h-8 w-8 items-center justify-center rounded-full bg-red-500/40 text-white hover:bg-red-500/60"
            onClick={() => handleDelete(divida)}
            title="Excluir"
          >
            <MdDelete size={24} className="text-white" />
          </button>
        ),
    },
  ];

  async function handleTogglePaid(id: number, check: boolean) {
    if (transferenciasEnviadas.some((t) => t.id === id)) return;
    const apiClient = setupAPIClient();

    try {
      const response = await apiClient.patch(`/dividas/payment/${id}/${check}`);
      if (response.status === 200) {
        setDividas((prevDividas) =>
          prevDividas.map((divida) => {
            if (divida.id === id) {
              return { ...divida, payment: check };
            } else {
              return divida;
            }
          })
        );
      }
    } catch (error) {
      console.error("Erro ao atualizar pagamento:", error);
    }
  }

  const handleEdit = (divida: Dividas) => {
    if (isTransferenciaGasto(divida)) return;
    if (divida.vinculo) {
      setSelectedValueEdit(JSON.stringify(divida.vinculo.id));
    }
    setTipoDividaEditSelected(divida.tipo_divida_id ?? 0);
    setRefDebt(divida.ref_debt ?? 0);
    setModalDividas(divida);
    setEditValorDebt(divida.valor_debito_vinculo);
    setNomeDivida(divida.nome_divida);
    setValor(divida.valor);
    setIsModalEdit(true);
  };

  async function handleDelete(Divida: Dividas) {
    if (isTransferenciaGasto(Divida)) return;
    if (!window.confirm(`Excluir a saída "${Divida.nome_divida}"?`)) return;
    setLoading(true);
    const apiClient = setupAPIClient();

    setIsModalEdit(false);
    try {
      await apiClient.delete(`/dividas/${Divida.id}`);
      toast.warning("Divida excluida!");
      setSelectedIds((prev) => {
        const copy = new Set(prev);
        copy.delete(Divida.id);
        return copy;
      });
      await fetchDividas();
      onDataMutated?.();
    } catch {
      toast.warning("Erro ao deletar Divida");
    } finally {
      setLoading(false);
    }
  }

  async function handleBulkDelete() {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    if (
      !window.confirm(
        `Excluir ${ids.length} saída(s) selecionada(s)? Esta ação não pode ser desfeita.`,
      )
    ) {
      return;
    }
    setBulkBusy(true);
    try {
      const { data } = await setupAPIClient().post<{
        deleted: number;
        failed: number[];
      }>("/dividas/bulk-delete", { ids });
      toast.success(
        data.failed?.length
          ? `${data.deleted} excluída(s); ${data.failed.length} falharam.`
          : `${data.deleted} saída(s) excluída(s).`,
      );
      setSelectedIds(new Set());
      await fetchDividas();
      onDataMutated?.();
    } catch (e: unknown) {
      toast.error(
        e instanceof AxiosError
          ? getErrorMessage(e.response?.data)
          : "Não foi possível excluir as saídas.",
      );
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleBulkSetPaid(
    check: boolean,
    ids: number[],
    scopeLabel: string,
    totalValue: number,
  ) {
    if (ids.length === 0) return;
    const actionLabel = check ? "pagas" : "em aberto";
    if (
      !window.confirm(
        `Marcar ${ids.length} saída(s) ${scopeLabel} como ${actionLabel}? ` +
          `Total: ${formatCurrency(totalValue)}. ` +
          (check
            ? "Você pode desfazer depois selecionando e marcando como em aberto."
            : "Você pode desfazer depois selecionando e marcando como pagas."),
      )
    ) {
      return;
    }
    setBulkBusy(true);
    try {
      // O endpoint aceita até 500 ids por chamada; envia em lotes.
      let updated = 0;
      let failed = 0;
      for (let i = 0; i < ids.length; i += 500) {
        const chunk = ids.slice(i, i + 500);
        const { data } = await setupAPIClient().post<{
          updated: number;
          failed: number[];
        }>("/dividas/bulk-payment", { ids: chunk, payment: check });
        updated += data.updated ?? 0;
        failed += data.failed?.length ?? 0;
      }
      toast.success(
        failed > 0
          ? `${updated} marcada(s) como ${actionLabel}; ${failed} falharam.`
          : `${updated} saída(s) marcada(s) como ${actionLabel}.`,
      );
      setSelectedIds(new Set());
      await fetchDividas();
      onDataMutated?.();
    } catch (e: unknown) {
      toast.error(
        e instanceof AxiosError
          ? getErrorMessage(e.response?.data)
          : "Não foi possível atualizar as saídas.",
      );
    } finally {
      setBulkBusy(false);
    }
  }

  async function saveEdit(id: number) {
    setLoading(true);
    const apiClient = setupAPIClient();

    setIsModalEdit(false);
    if (+tipoDividaEditSelected === 0) {
      toast.warning("Selecione a categoria.");
      setLoading(false);
      return;
    }
    const requestData: RequestData = {
      nome_divida: nomeDivida,
      valor: valor,
      tipoDividaId: +tipoDividaEditSelected,
    };

    if (
      selectedValueEdit !== null &&
      selectedValueEdit !== "" &&
      +selectedValueEdit !== 0
    ) {
      requestData.vinculo_id = +selectedValueEdit;
      requestData.valor_debito_vinculo = editValorDebt;
      requestData.ref_debt = refDebt;
    } else {
      requestData.vinculo_id = null;
      requestData.valor_debito_vinculo = null;
      requestData.ref_debt = null;
    }

    const response = await apiClient.patch(`/dividas/${id}`, requestData);
    if (response) {
      setLoading(false);
      toast.success("Divida atualizada com sucesso!");
      fetchDividas();
      onDataMutated?.();
    } else {
      toast.warning("Erro ao editar Divida");
    }
  }

  async function createDivida(date: Date | null) {
    if (loading) return;
    setLoading(true);
    if (
      !createNomeDivida ||
      !createValor ||
      !date ||
      (!isInstallments && installments < 1)
    ) {
      toast.warning("Preencha todos os campos!");
      setLoading(false);
      return;
    }
    if (debtTypes.length === 0) {
      toast.warning(
        "Não há categorias de saída cadastradas. Cadastre ao menos uma categoria para lançar gastos.",
      );
      setLoading(false);
      return;
    }
    if (!tipoDividaSelected || +tipoDividaSelected === 0) {
      toast.warning("Selecione a categoria.");
      setLoading(false);
      return;
    }

    const apiClient = setupAPIClient();
    // Clona a data: o estado createDate não pode ser mutado.
    const normalizedDate = new Date(date);
    normalizedDate.setDate(normalizedDate.getDate() + 1);
    normalizedDate.setHours(0, 0, 0, 0);

    const requestData: RequestData = {
      nome_divida: createNomeDivida,
      valor: createValor,
      data_inclusao: normalizedDate,
      tipoDividaId: +tipoDividaSelected,
    };

    if (selectedValue !== null && selectedValue !== "") {
      requestData.vinculo_id = +selectedValue;
      requestData.valor_debito_vinculo = createValorDebt;
    }

    if (isInstallments && installments > 1) {
      requestData.installments = installments;
    } else {
      requestData.installments = 1;
    }

    try {
      await apiClient.post(`/dividas`, requestData);
      setSelectedValue("");
      setCreateNomeDivida("");
      setCreateDate(null);
      setCreateValor(0);
      setCreateVinculo("");
      setTipoDividaSelected("");
      setCreateValorDebt(0);
      setInstallments(1);
      toast.success("Dívida criada com sucesso!");
      await fetchDividas();
      setIsModalCreate(false);
      onDataMutated?.();
    } catch (e: unknown) {
      const msg =
        e instanceof AxiosError
          ? getErrorMessage(e.response?.data)
          : "Não foi possível criar a dívida.";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  const handleCloseEdit = () => {
    setIsModalEdit(false);
  };
  const handleCloseCreate = () => {
    setIsModalCreate(false);
    setCreateDate(null);
  };

  const fetchDividas = useCallback(async () => {
    const apiClient = setupAPIClient();
    const period = periodFromGastoFilter(filterDate, filterType);
    try {
      const transferPromise = listarTransferencias({
        ...period,
        direcao: "enviadas",
        limit: 200,
      }).then((result) =>
        (result.items ?? [])
          .filter((t) => t.status !== "cancelada")
          .map(transferenciaEnviadaToGastoRow),
      );

      if (filterDate !== "") {
        const [response, responseRendas, transferRows] = await Promise.all([
          apiClient.get(`/dividas/${filterDate}/${filterType}`),
          apiClient.get(`/rendas/${filterDate}/month`),
          transferPromise.catch(() => [] as Dividas[]),
        ]);

        setDividas(response.data);
        setRendas(responseRendas.data);
        setTransferenciasEnviadas(transferRows);
      } else {
        const [response, responserendas, transferRows] = await Promise.all([
          apiClient.get("/dividas"),
          apiClient.get("/rendas"),
          transferPromise.catch(() => [] as Dividas[]),
        ]);
        setRendas(responserendas.data);
        setDividas(response.data);
        setTransferenciasEnviadas(transferRows);
      }
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error);
      console.error("Erro ao buscar as Dividas:", msg);
      setDividas([]);
      setRendas([]);
      setTransferenciasEnviadas([]);
    }
  }, [filterDate, filterType]);

  const getRecategorizePeriod = useCallback(() => {
    if (!filterDate) return {};
    const ref = new Date(filterDate);
    if (filterType === "day") {
      const iso = ref.toISOString().split("T")[0];
      return { periodStart: iso, periodEnd: iso };
    }
    const start = new Date(ref.getFullYear(), ref.getMonth(), 1);
    const end = new Date(ref.getFullYear(), ref.getMonth() + 1, 0);
    return {
      periodStart: start.toISOString().split("T")[0],
      periodEnd: end.toISOString().split("T")[0],
    };
  }, [filterDate, filterType]);

  const handleRecategorizeImports = async () => {
    const scopeLabel = filterDate
      ? filterType === "month"
        ? "do mês filtrado"
        : "do dia filtrado"
      : "de todo o histórico";

    const confirmed = window.confirm(
      `Recategorizar ${uncategorizedCount} lançamento(s) em "Extrato importado" ${scopeLabel}?\n\n` +
        "As categorias serão inferidas pelas regras do extrato e pelo seu histórico.",
    );
    if (!confirmed) return;

    setRecategorizing(true);
    try {
      const apiClient = setupAPIClient();
      const response = await apiClient.post("/dividas/recategorize-imports", {
        ...getRecategorizePeriod(),
      });
      const { updated, unchanged, total, message } = response.data as {
        updated: number;
        unchanged: number;
        total: number;
        message: string;
      };

      if (updated > 0) {
        toast.success(message);
        await fetchDividas();
        await refreshDebtTypes();
        onDataMutated?.();
      } else if (total === 0) {
        toast.info(message);
      } else {
        toast.warning(
          message ||
            `${unchanged} lançamento(s) permanecem em "Extrato importado".`,
        );
      }
    } catch (e: unknown) {
      const msg =
        e instanceof AxiosError
          ? getErrorMessage(e.response?.data)
          : "Não foi possível recategorizar o extrato.";
      toast.error(msg);
    } finally {
      setRecategorizing(false);
    }
  };

  const filterDividasByDate = async (date: Date, type: "day" | "month") => {
    try {
      if (date && type) {
        const formattedDate = date.toISOString().split("T")[0] + "T03:00:00Z";
        setFilterDate(formattedDate);
        setFilterType(type);
      } else {
        setFilterDate("");
        setFilterType("day");
        setDividas(initialDividas);
        setRendas(initialRendas);
      }
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error);
      console.error("Erro ao buscar as Dividas:", msg);
      setDividas([]);
    }
  };

  const handleChange = (event: ChangeEvent<HTMLSelectElement>) => {
    setSelectedValue(event.target.value);
  };

  const handleChangeEdit = (event: ChangeEvent<HTMLSelectElement>) => {
    setSelectedValueEdit(event.target.value);
  };

  function handleCreateValor(novoValor: number) {
    setCreateValor(novoValor);
  }

  const handleChangeTipoDivida = (event: ChangeEvent<HTMLSelectElement>) => {
    setTipoDividaSelected(event.target.value);
  };

  const handleChangeEditTipoDivida = (event: ChangeEvent<HTMLSelectElement>) => {
    setTipoDividaEditSelected(Number(event.target.value));
  };

  const refreshDebtTypes = useCallback(async () => {
    try {
      const apiClient = setupAPIClient();
      const response = await apiClient.get("/dividas/types");
      setDebtTypes(response.data ?? []);
    } catch {
      // mantém lista existente
    }
  }, []);

  async function createDebtType() {
    const nome = newDebtTypeName.trim();
    if (nome.length < 2) {
      toast.warning("Informe um nome de categoria com ao menos 2 caracteres.");
      return;
    }

    try {
      setLoading(true);
      const apiClient = setupAPIClient();
      const response = await apiClient.post("/dividas/types", { nome });
      const created = response.data as ITipoDivida;

      setDebtTypes((prev) => {
        if (prev.some((t) => t.id === created.id)) return prev;
        return [...prev, created].sort((a, b) => a.nome.localeCompare(b.nome));
      });

      if (created.id != null) {
        setTipoDividaSelected(String(created.id));
        setTipoDividaEditSelected(created.id);
      }
      setNewDebtTypeName("");
      toast.success("Categoria cadastrada com sucesso.");
    } catch (e: unknown) {
      const msg =
        e instanceof AxiosError
          ? getErrorMessage(e.response?.data)
          : "Não foi possível cadastrar a categoria.";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setDebtTypes(tipodivida ?? []);
  }, [tipodivida]);

  useEffect(() => {
    void fetchDividas();
    void refreshDebtTypes();
  }, [fetchDividas, refreshDebtTypes, refreshKey]);

  const createBtnClass = embedded
    ? "inline-flex items-center gap-2 rounded-xl bg-expense/20 px-4 py-2.5 text-sm font-semibold text-red-100 ring-1 ring-expense/30 transition hover:bg-expense/30"
    : "flex w-full items-center space-x-2 rounded-xl bg-expense/20 px-4 py-2.5 text-red-100 ring-1 ring-expense/30 transition hover:bg-expense/30 sm:w-auto";

  return (
    <>
      <div
        className={
          embedded ? "space-y-4" : "flex-1 space-y-6 p-2 sm:p-4 md:p-8"
        }
      >
        <header className="mb-6 flex flex-col justify-between gap-4 sm:mb-8 sm:flex-row sm:items-center">
          <div>
            {!embedded && (
              <>
                <h1 className="text-2xl font-bold text-white sm:text-3xl">
                  Meus Gastos
                </h1>
                <p className="text-cp-muted">
                  Controle suas dívidas e pagamentos.
                </p>
              </>
            )}
            {embedded && (
              <>
                <h2 className="text-lg font-semibold text-white">Saídas</h2>
                <p className="text-sm text-cp-muted">
                  Contas, cartão, obrigações e transferências enviadas — com
                  vínculo familiar quando aplicável.
                </p>
              </>
            )}
          </div>

          <button
            type="button"
            className={createBtnClass}
            onClick={() => setIsModalCreate(true)}
          >
            <span>Nova dívida / gasto</span>
            <MdAdd size={22} className="inline-block" />
          </button>
        </header>
        <div
          className={`min-w-0 overflow-hidden rounded-2xl border border-white/[0.08] bg-cp-card shadow-card ${embedded ? "p-4 sm:p-6" : "p-2 sm:p-4 md:p-6"}`}
        >
              <div className="mb-4 flex flex-col items-stretch justify-between gap-4 sm:flex-row sm:items-center">
                <Calendar
                  textButton="Filtrar"
                  type={filterType}
                  colorButton="#570E0E"
                  onDateSelect={filterDividasByDate}
                />
                {uncategorizedCount > 0 ? (
                  <button
                    type="button"
                    disabled={recategorizing}
                    onClick={handleRecategorizeImports}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-primary/40 bg-primary/10 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-primary/20 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <MdAutoFixHigh size={18} />
                    {recategorizing
                      ? "Recategorizando…"
                      : `Recategorizar extrato (${uncategorizedCount})`}
                  </button>
                ) : null}
              </div>
              <MovimentacoesListControls
                searchPlaceholder="Buscar por conta, categoria, parceiro ou data…"
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                pageSize={pageSize}
                onPageSizeChange={setPageSize}
                page={safePage}
                onPageChange={setPage}
                totalItems={filteredDividas.length}
                itemLabel="saídas"
                extraFilters={
                  <>
                    {deletableOnPage.length > 0 ? (
                      <SelectionCheckbox
                        checked={pageAllSelected}
                        onChange={toggleSelectPage}
                        label="Selecionar página"
                      />
                    ) : null}
                    <label className="flex flex-col gap-1 text-sm text-cp-muted sm:flex-row sm:items-center sm:gap-2">
                      <span className="whitespace-nowrap">Pagamento</span>
                      <select
                        value={paymentFilter}
                        onChange={(e) =>
                          setPaymentFilter(
                            e.target.value as "all" | "paid" | "unpaid",
                          )
                        }
                        className={filterSelectClass}
                      >
                        <option value="all">Todos</option>
                        <option value="paid">Pagos</option>
                        <option value="unpaid">Em aberto</option>
                      </select>
                    </label>
                    <label className="flex flex-col gap-1 text-sm text-cp-muted sm:flex-row sm:items-center sm:gap-2">
                      <span className="whitespace-nowrap">Categoria</span>
                      <select
                        value={categoryFilter}
                        onChange={(e) => setCategoryFilter(e.target.value)}
                        className={filterSelectClass}
                      >
                        <option value="all">Todas</option>
                        <option value={TRANSFERENCIA_CATEGORY_FILTER}>
                          Transferência
                        </option>
                        {debtTypes.map((t) => (
                          <option key={t.id} value={String(t.id)}>
                            {t.nome}
                          </option>
                        ))}
                      </select>
                    </label>
                  </>
                }
              />
              {openInFilter.length > 0 ? (
                <div className="mb-3 flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={bulkBusy}
                    onClick={() =>
                      void handleBulkSetPaid(
                        true,
                        openInFilter.map((d) => d.id),
                        "em aberto do período/filtro atual",
                        openInFilterTotal,
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-60"
                  >
                    {bulkBusy
                      ? "Processando…"
                      : `Marcar todas do período como pagas (${openInFilter.length})`}
                  </button>
                </div>
              ) : null}
              <BulkActionBar
                selectedCount={selectedIds.size}
                itemLabel="saída"
                selectedTotalLabel={formatCurrency(selectedTotal)}
                busy={bulkBusy}
                onClear={() => setSelectedIds(new Set())}
                actions={[
                  {
                    label: "Marcar como pagas",
                    variant: "primary",
                    icon: "check",
                    onClick: () =>
                      void handleBulkSetPaid(
                        true,
                        Array.from(selectedIds),
                        "selecionada(s)",
                        selectedTotal,
                      ),
                  },
                  {
                    label: "Marcar como em aberto",
                    variant: "secondary",
                    icon: "undo",
                    onClick: () =>
                      void handleBulkSetPaid(
                        false,
                        Array.from(selectedIds),
                        "selecionada(s)",
                        selectedTotal,
                      ),
                  },
                ]}
                onConfirmAction={() => void handleBulkDelete()}
              />
              {(searchQuery.trim() ||
                paymentFilter !== "all" ||
                categoryFilter !== "all") &&
              filteredDividas.length < gastoRows.length ? (
                <p className="mb-3 text-xs text-white0">
                  Os totais no rodapé consideram todas as saídas do período, não só os filtros da tabela.
                </p>
              ) : null}
              <div className="w-full min-w-0">
                {filteredDividas.length > 0 ? (
                  <>
                    <GastosMobileCards
                      items={paginatedDividas}
                      getTipoNome={(id, row) => getTipoDivida(id, row)}
                      selectedIds={selectedIds}
                      onToggleSelect={toggleSelect}
                      onTogglePaid={handleTogglePaid}
                      onEdit={handleEdit}
                      onDelete={handleDelete}
                    />
                    <div className="hidden md:block">
                      <Table
                        columns={columns}
                        data={paginatedDividas}
                        color="#C07C7C"
                        minWidthClassName="min-w-[1100px]"
                        rowKey={(d) =>
                          isTransferenciaGasto(d) ? `trf-${d.id}` : `div-${d.id}`
                        }
                      />
                    </div>
                  </>
                ) : gastoRows.length > 0 ? (
                  <p className="py-10 text-center text-sm text-cp-muted">
                    Nenhuma saída corresponde aos filtros ou à pesquisa.
                  </p>
                ) : (
                  <NotFound />
                )}
              </div>
              <div className="mt-6 flex flex-col items-center justify-between gap-4 rounded-xl border border-white/10 bg-cp-card-secondary/60 p-4 text-white backdrop-blur-sm md:flex-row">
                <div className="flex w-full flex-col items-start space-y-2 sm:flex-row sm:items-center sm:space-x-6 sm:space-y-0">
                  <div>
                    Total de dívida:{" "}
                    <span className="text-lg font-bold text-white">
                      {formatCurrency(total)}
                    </span>
                  </div>
                  <div>
                    Pagos:{" "}
                    <span className="text-lg font-bold text-white">
                      {formatCurrency(totalPago)}
                    </span>
                  </div>
                  <div>
                    Transferências enviadas:{" "}
                    <span className="text-lg font-bold text-dash">
                      {formatCurrency(totalTransferenciasEnviadas)}
                    </span>
                  </div>
                  <div>
                    Renda neste mês:{" "}
                    <span className="text-lg font-bold text-white">
                      {formatCurrency(totalRendas)}
                    </span>
                  </div>
                  <div>
                    Sobra:{" "}
                    <span
                      className={`text-lg font-bold ${
                        totalRendas - total - totalTransferenciasEnviadas < 0
                          ? "text-red-300"
                          : "text-income"
                      }`}
                    >
                      {formatCurrency(
                        totalRendas - total - totalTransferenciasEnviadas,
                      )}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  className="flex w-full items-center space-x-2 rounded-xl bg-red-500 px-4 py-2.5 text-white shadow-lg shadow-red-500/20 hover:bg-red-400 sm:w-auto"
                  onClick={() => setIsModalCreate(true)}
                >
                  Nova dívida
                  <MdAdd size={24} className="inline-block ml-2" />
                </button>
              </div>
            </div>
      </div>

      <Modal isOpen={isModalEdit} onClose={handleCloseEdit} size="xl">
        <div className="flex flex-col gap-4">
          <h2 className={modalTitle}>Editar dívida / gasto</h2>
          <label className="block">
            <span className={modalLabel}>Conta</span>
            <input
              type="text"
              value={nomeDivida}
              onChange={(e) => setNomeDivida(e.target.value)}
              className={modalInput}
            />
          </label>
          <label className="block">
            <span className={modalLabel}>Valor do boleto</span>
            <InputMoney value={valor} onChange={(valor) => setValor(valor)} />
          </label>
          {(usuario?.contavinculo?.length ?? 0) > 0 && (
            <div className={modalInset}>
              <label className="block">
                <span className={modalLabel}>Vínculo (opcional)</span>
                <select
                  value={selectedValueEdit}
                  onChange={handleChangeEdit}
                  className={modalSelect}
                >
                  <option value="">Nenhum</option>
                  {usuario?.contavinculo &&
                    usuario.contavinculo.map((vinculo) => (
                      <option key={vinculo.id} value={vinculo.id}>
                        {vinculo.username}
                      </option>
                    ))}
                </select>
              </label>
              {selectedValueEdit && (
                <div className="space-y-2 border-t border-white/10 pt-3">
                  <label className="block">
                    <span className={modalLabel}>Quem paga no vínculo</span>
                    <InputMoney
                      value={editValorDebt}
                      onChange={(valor) => setEditValorDebt(valor)}
                    />
                  </label>
                  <span className={modalInfo}>
                    Quanto vou pagar:{" "}
                    {formatCurrency(valor - editValorDebt)}
                  </span>
                </div>
              )}
            </div>
          )}
          {debtTypes.length > 0 && (
            <div className={modalInset}>
              <label className="block">
                <span className={modalLabel}>Categoria</span>
                <select
                  value={tipoDividaEditSelected}
                  onChange={handleChangeEditTipoDivida}
                  className={modalSelect}
                >
                  <option value={0}>Selecione a categoria</option>
                  {debtTypes.map((tipo) => (
                    <option key={tipo.id} value={tipo.id}>
                      {tipo.nome}
                    </option>
                  ))}
                </select>
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={newDebtTypeName}
                  onChange={(e) => setNewDebtTypeName(e.target.value)}
                  placeholder="Ex.: Luz, Água, Condomínio..."
                  className={modalInput}
                />
                <button
                  type="button"
                  onClick={createDebtType}
                  className={modalSecondaryBtn}
                >
                  Cadastrar categoria
                </button>
              </div>
            </div>
          )}
          <span className={modalMuted}>
            Vencimento:{' '}
            {modalDividas?.data_inclusao
              ? formatDate(modalDividas.data_inclusao)
              : '—'}
          </span>
          <Button
            loading={loading}
            variant="expense"
            onClick={() => {
              if (modalDividas?.id == null) return;
              void saveEdit(modalDividas.id);
            }}
          >
            Salvar
          </Button>
        </div>
      </Modal>

      <Modal isOpen={isModalCreate} onClose={handleCloseCreate} size="xl">
        <div className="flex flex-col gap-4">
          <h2 className={modalTitle}>Nova dívida / gasto</h2>
          <label className="block">
            <span className={modalLabel}>Conta</span>
            <input
              onChange={(e) => {
                setCreateNomeDivida(e.target.value);
              }}
              type="text"
              value={createNomeDivida}
              className={modalInput}
            />
          </label>
          <label className="block">
            <span className={modalLabel}>Valor do boleto</span>
            <InputMoney onChange={handleCreateValor} />
          </label>

          <div className={modalInset}>
            <div className="flex items-center justify-between gap-3">
              <span className={modalLabel}>Adicionar parcelas</span>
              <Toggle
                checked={isInstallments}
                onChange={(e) => setIsInstallments(e.target.checked)}
              />
            </div>

            {isInstallments && (
              <label className="block">
                <span className={modalLabel}>Número de parcelas</span>
                <input
                  type="number"
                  min={1}
                  value={installments}
                  onChange={(e) => setInstallments(+e.target.value)}
                  className={modalInput}
                />
              </label>
            )}
          </div>
          {(usuario?.contavinculo?.length ?? 0) > 0 && (
            <div className={modalInset}>
              <label className="block">
                <span className={modalLabel}>Vínculo (opcional)</span>
                <select
                  value={selectedValue}
                  onChange={handleChange}
                  className={modalSelect}
                >
                  <option value="">Nenhum</option>
                  {usuario?.contavinculo &&
                    usuario.contavinculo.map((vinculo) => (
                      <option key={vinculo.id} value={vinculo.id}>
                        {vinculo.username}
                      </option>
                    ))}
                </select>
              </label>
              {selectedValue && (
                <div className="space-y-2 border-t border-white/10 pt-3">
                  <label className="block">
                    <span className={modalLabel}>Quem paga no vínculo</span>
                    <InputMoney
                      value={createValorDebt}
                      onChange={(valor) => setCreateValorDebt(valor)}
                    />
                  </label>
                  <span className={modalInfo}>
                    Quanto vou pagar:{" "}
                    {formatCurrency(createValor - createValorDebt)}
                  </span>
                </div>
              )}
            </div>
          )}
          <div className={modalInset}>
            <label className="block">
              <span className={modalLabel}>Categoria</span>
              <select
                value={tipoDividaSelected}
                onChange={handleChangeTipoDivida}
                className={modalSelect}
              >
                <option value={0}>Selecione a categoria</option>
                {debtTypes.map((tipo) => (
                  <option key={tipo.id} value={tipo.id}>
                    {tipo.nome}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={newDebtTypeName}
                onChange={(e) => setNewDebtTypeName(e.target.value)}
                placeholder="Ex.: Luz, Água, Condomínio..."
                className={modalInput}
              />
              <button
                type="button"
                onClick={createDebtType}
                className={modalSecondaryBtn}
              >
                Cadastrar categoria
              </button>
            </div>
          </div>
          <Calendar
            colorButton="#dc2626"
            hideButton
            hideType={true}
            type={"day"}
            onDateChange={(date) => setCreateDate(date)}
          />
          <Button
            loading={loading}
            variant="expense"
            onClick={() => void createDivida(createDate)}
          >
            Salvar
          </Button>
        </div>
      </Modal>
    </>
  );
}
