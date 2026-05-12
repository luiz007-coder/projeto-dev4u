const ESTADO = {
  clientes: [],
  produtos: [],
  vendas: [],
  orcamentos: [],
  clienteSelecionadoId: null,
  filtros: { clientes: "", produtos: "", vendas: "", dataVendas: "" }
};

const titulos = {
  home: "Home",
  venda: "Venda",
  orcamento: "Orçamento",
  clientes: "Clientes",
  produtos: "Produtos"
};

document.addEventListener("DOMContentLoaded", () => {
  atualizarLoading("Preparando interface...", 15);
  iniciarTema();
  iniciarNavegacao();
  iniciarConfiguracoes();
  iniciarClientesV14();
  iniciarBuscas();
  iniciarCliente();
  iniciarProduto();
  iniciarVenda();
  iniciarOrcamento();
  iniciarHistTabs();
  iniciarDestravamentoSeguro();
  carregarTudo();
});

document.addEventListener("keydown", e => {
  if (e.key === "Escape") fecharModal();
});

function qs(s) { return document.querySelector(s); }
function qsa(s) { return document.querySelectorAll(s); }

function dinheiro(v) {
  return Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function numero(v) {
  return Number(String(v || "0").replace(",", ".")) || 0;
}

function gerarId(prefixo) {
  return `${prefixo}-${Date.now()}-${Math.floor(Math.random() * 9999)}`;
}

function calcularTotaisDaVendaSalva(venda) {
  const subtotal = numero(venda?.subtotal);
  const frete = numero(venda?.frete);
  const valorTotalBruto = subtotal + frete;
  const totalFinal = numero(venda?.total);
  const descontoAplicado = Math.max(valorTotalBruto - totalFinal, 0);
  return { subtotal, frete, valorTotalBruto, descontoAplicado, totalFinal };
}

function escapar(txt) {
  return String(txt || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function normalizar(txt) {
  return String(txt || "").trim().toLowerCase();
}

function debounce(fn, espera = 180) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), espera);
  };
}

function travarBotao(botao, travado = true, textoTravado = "Processando...") {
  if (!botao) return;
  if (travado) {
    if (!botao.dataset.textoOriginal) botao.dataset.textoOriginal = botao.innerHTML;
    botao.dataset.travadoAuto = "true";
    botao.disabled = true;
    botao.innerHTML = textoTravado;
  } else {
    botao.disabled = false;
    if (botao.dataset.textoOriginal) botao.innerHTML = botao.dataset.textoOriginal;
    delete botao.dataset.travadoAuto;
    delete botao.dataset.textoOriginal;
  }
}

function iniciarTema() {
  const temaSalvo = localStorage.getItem("tema") || "light";
  document.documentElement.setAttribute("data-theme", temaSalvo);

  qsa("[data-theme-option]").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.themeOption === temaSalvo);
    btn.addEventListener("click", () => {
      const tema = btn.dataset.themeOption;
      document.documentElement.setAttribute("data-theme", tema);
      localStorage.setItem("tema", tema);
      qsa("[data-theme-option]").forEach(b => b.classList.toggle("active", b.dataset.themeOption === tema));
    });
  });
}

function iniciarNavegacao() {
  qsa(".menu-item").forEach(btn => {
    btn.addEventListener("click", () => abrirPagina(btn.dataset.section));
  });
  qsa("[data-section-target]").forEach(btn => {
    btn.addEventListener("click", () => abrirPagina(btn.dataset.sectionTarget));
  });
}

function abrirPagina(section) {
  qsa(".menu-item").forEach(btn => btn.classList.toggle("active", btn.dataset.section === section));
  qsa(".page").forEach(page => page.classList.toggle("active", page.id === section));
  const titulo = qs("#tituloPagina");
  if (titulo) titulo.textContent = titulos[section] || section;
}

function iniciarHistTabs() {
  qsa(".hist-tab").forEach(btn => {
    btn.addEventListener("click", () => {
      qsa(".hist-tab").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      const tab = btn.dataset.histTab;
      const listaVendas = qs("#listaVendas");
      const listaPagamentos = qs("#listaPagamentos");
      if (listaVendas) listaVendas.style.display = tab === "vendas" ? "" : "none";
      if (listaPagamentos) listaPagamentos.style.display = tab === "pagamentos" ? "" : "none";
    });
  });
}

function iniciarConfiguracoes() {
  const overlay = qs("#configOverlay");
  const btnAbrir = qs("#btnConfiguracoes");
  const btnFechar = qs("#btnFecharConfig");
  const btnUpdate = qs("#btnVerificarUpdate");
  const versaoLabel = qs("#versaoAtualLabel");

  if (window.api?.versaoAtual && versaoLabel) {
    window.api.versaoAtual()
      .then(v => versaoLabel.textContent = `Versão atual: v${v}`)
      .catch(() => versaoLabel.textContent = "Versão atual: indisponível");
  }

  if (btnUpdate) {
    prepararBotaoUpdate("idle");

    btnUpdate.addEventListener("click", async () => {
      prepararBotaoUpdate("checking", 8, "Verificando...");
      try {
        const resp = await window.api.verificarAtualizacao();
        if (!resp?.sucesso) {
          prepararBotaoUpdate("error", 0, "Verificar", "Não foi possível verificar.");
          return;
        }
        prepararBotaoUpdate("checking", 18, "Aguardando...");
      } catch (err) {
        prepararBotaoUpdate("error", 0, "Verificar", "Erro ao verificar.");
      }
    });
  }

  if (window.api?.onUpdateBaixando) {
    window.api.onUpdateBaixando(() => {
      prepararBotaoUpdate("downloading", 24, "Baixando...");
    });
  }

  if (window.api?.onUpdateProgresso) {
    window.api.onUpdateProgresso((pct) => {
      const progresso = Math.max(0, Math.min(Number(pct) || 0, 100));
      prepararBotaoUpdate("downloading", progresso, `${progresso}%`);
      if (progresso >= 100) {
        prepararBotaoUpdate("success", 100, "Verificar", "Concluída!");
      }
    });
  }

  if (window.api?.onUpdateStatus) {
    window.api.onUpdateStatus((payload) => {
      const tipo = payload?.tipo || "info";
      const mensagem = payload?.mensagem || "";
      if (tipo === "error") {
        prepararBotaoUpdate("error", 0, "Verificar", encurtarMensagemUpdate(mensagem));
        return;
      }
      if (tipo === "success") {
        const textoConcluido = mensagem.toLowerCase().includes("mais recente") ? "Atualizado!" : "Concluída!";
        prepararBotaoUpdate("success", 100, "Verificar", textoConcluido);
        return;
      }
      prepararBotaoUpdate("checking", 18, "Verificando...");
    });
  }

  if (btnAbrir) btnAbrir.addEventListener("click", () => overlay.classList.add("show"));
  if (btnFechar) btnFechar.addEventListener("click", () => overlay.classList.remove("show"));
  if (overlay) overlay.addEventListener("click", e => { if (e.target === overlay) overlay.classList.remove("show"); });

  const ids = ["configConfirmarVenda", "configModalCliente", "configModalProduto"];
  ids.forEach(id => {
    const el = qs(`#${id}`);
    const salvo = localStorage.getItem(id);
    if (el && salvo !== null) el.checked = salvo === "true";
    if (el) el.addEventListener("change", () => localStorage.setItem(id, String(el.checked)));
  });

  const btnApagar = qs("#btnApagarTodosDados");
  if (btnApagar) btnApagar.addEventListener("click", apagarTodosDados);
}

function prepararBotaoUpdate(estado = "idle", progresso = 0, texto = "Verificar", statusTexto = "") {
  const btn = qs("#btnVerificarUpdate");
  const fill = qs("#updateBtnFill");
  const text = qs("#updateBtnText");
  const status = qs("#updateSmallStatus");

  if (!btn) return;

  const pct = Math.max(0, Math.min(Number(progresso) || 0, 100));
  btn.classList.remove("loading", "done", "error");

  if (estado === "checking" || estado === "downloading") {
    btn.classList.add("loading");
    btn.disabled = true;
  } else {
    btn.disabled = false;
  }

  if (estado === "success") btn.classList.add("done");
  if (estado === "error") btn.classList.add("error");

  if (fill) fill.style.width = `${pct}%`;

  if (text) {
    const icone = estado === "success" ? "ph-check-circle" : estado === "error" ? "ph-warning-circle" : "ph-arrow-clockwise";
    text.innerHTML = `<i class="ph-bold ${icone}"></i> ${texto}`;
  }

  if (status) {
    if (statusTexto) {
      status.textContent = statusTexto;
      status.classList.add("show");
    } else {
      status.textContent = "";
      status.classList.remove("show");
    }
  }

  if (estado === "success" || estado === "error") {
    clearTimeout(btn._updateResetTimer);
    btn._updateResetTimer = setTimeout(() => {
      if (fill) fill.style.width = "0%";
      btn.classList.remove("loading", "done", "error");
      btn.disabled = false;
      if (text) text.innerHTML = `<i class="ph-bold ph-arrow-clockwise"></i> Verificar`;
      if (status) status.classList.remove("show");
    }, 3000);
  }
}

function encurtarMensagemUpdate(mensagem) {
  const texto = String(mensagem || "");
  if (texto.toLowerCase().includes("latest.yml")) return "Release sem latest.yml.";
  if (texto.length > 42) return `${texto.slice(0, 42)}...`;
  return texto || "Não foi possível verificar.";
}

function iniciarClientesV14() {
  qsa("[data-clientes-view]").forEach(btn => {
    btn.addEventListener("click", () => abrirVisaoClientes(btn.dataset.clientesView));
  });
}

function abrirVisaoClientes(view) {
  qsa("[data-clientes-view]").forEach(btn => btn.classList.toggle("active", btn.dataset.clientesView === view));
  qsa("[data-clientes-panel]").forEach(panel => panel.classList.toggle("active", panel.dataset.clientesPanel === view));
}

async function apagarTodosDados() {
  const primeira = confirm("Tem certeza que deseja apagar TODOS os dados?\n\nIsso vai remover clientes, produtos e vendas do banco local.");
  if (!primeira) return;

  const confirmacao = prompt("Para confirmar, digite APAGAR:");
  if (confirmacao !== "APAGAR") {
    mostrarModal("Ação cancelada", "Os dados não foram apagados. Para confirmar essa ação, é obrigatório digitar APAGAR.", "erro");
    return;
  }

  try {
    const resp = await window.api.apagarTodosDados();
    if (resp?.sucesso) {
      ESTADO.clientes = [];
      ESTADO.produtos = [];
      ESTADO.vendas = [];
      ESTADO.orcamentos = [];
      ESTADO.clienteSelecionadoId = null;
      renderizarTudo();
      destravarInterfaceCompleta();
      mostrarModal("Dados apagados", "O banco local foi limpo com sucesso.", "sucesso");
    } else {
      mostrarModal("Erro", resp?.mensagem || "Não foi possível apagar os dados.", "erro");
    }
  } catch (err) {
    console.error(err);
    mostrarModal("Erro", "Não foi possível limpar o banco de dados.", "erro");
  } finally {
    destravarInterfaceCompleta();
  }
}

function configAtiva(id) {
  const el = qs(`#${id}`);
  return el ? el.checked : true;
}

function liberarInterface() {
  qsa("[data-travado-auto='true']").forEach(btn => travarBotao(btn, false));
}

function iniciarDestravamentoSeguro() {
  window.addEventListener("focus", destravarInterfaceCompleta);
  document.addEventListener("click", () => setTimeout(destravarInterfaceCompleta, 60), true);
  document.addEventListener("input", () => setTimeout(destravarInterfaceCompleta, 60), true);
  setInterval(destravarInterfaceCompleta, 700);
}

function destravarInterfaceCompleta() {
  document.documentElement.style.pointerEvents = "";
  document.body.style.pointerEvents = "";

  const loading = qs("#loadingScreen");
  if (loading && !loading.classList.contains("show")) {
    loading.style.display = "none";
    loading.style.pointerEvents = "none";
    loading.setAttribute("aria-hidden", "true");
  }

  qsa(".modal-overlay:not(.show), .config-overlay:not(.show), .payment-modal-overlay:not(.show), .detalhes-venda-overlay:not(.show)").forEach(overlay => {
    overlay.style.pointerEvents = "none";
  });

  qsa(".modal-overlay.show, .config-overlay.show, .payment-modal-overlay.show, .detalhes-venda-overlay.show").forEach(overlay => {
    overlay.style.pointerEvents = "auto";
  });

  const modal = qs("#appModal");
  if (modal?.classList.contains("show") && modal.classList.contains("sucesso")) {
    const abertoEm = Number(modal.dataset.openedAt || 0);
    if (abertoEm && Date.now() - abertoEm > 1700) fecharModal();
  }

  liberarInterface();
}

/* === BUSCAS === */
function iniciarBuscas() {
  const buscaClientes = qs("#buscaClientes");
  const buscaProdutos = qs("#buscaProdutos");
  const buscaVendas = qs("#buscaVendas");
  const filtroData = qs("#filtroDataVendas");

  if (buscaClientes) buscaClientes.addEventListener("input", debounce(() => { ESTADO.filtros.clientes = buscaClientes.value; renderizarClientes(); }));
  if (buscaProdutos) buscaProdutos.addEventListener("input", debounce(() => { ESTADO.filtros.produtos = buscaProdutos.value; renderizarProdutos(); }));
  if (buscaVendas) buscaVendas.addEventListener("input", debounce(() => { ESTADO.filtros.vendas = buscaVendas.value; renderizarVendas(); renderizarPagamentos(); }));
  if (filtroData) filtroData.addEventListener("change", () => { ESTADO.filtros.dataVendas = filtroData.value; renderizarVendas(); renderizarPagamentos(); });
}

async function carregarTudo() {
  try {
    if (!window.api) {
      mostrarModal("Erro no sistema", "A ponte com o Electron não foi encontrada.", "erro");
      esconderLoading();
      return;
    }
    atualizarLoading("Buscando clientes...", 30);
    ESTADO.clientes = await window.api.listarClientes();
    atualizarLoading("Buscando produtos...", 50);
    ESTADO.produtos = await window.api.listarProdutos();
    atualizarLoading("Buscando vendas...", 68);
    ESTADO.vendas = await window.api.listarVendas();
    atualizarLoading("Buscando orçamentos...", 84);
    ESTADO.orcamentos = await window.api.listarOrcamentos();
    atualizarLoading("Montando painel...", 95);
    renderizarTudo();
    liberarInterface();
    esconderLoading();
  } catch (err) {
    console.error(err);
    esconderLoading();
    mostrarModal("Erro", "Não foi possível carregar os dados locais.", "erro");
  }
}

function atualizarLoading(mensagem, progresso = 0) {
  const msg = qs("#loadingMessage");
  const bar = qs("#loadingProgress");
  if (msg) msg.textContent = mensagem;
  if (bar) bar.style.width = `${Math.max(0, Math.min(100, progresso))}%`;
}

function esconderLoading() {
  atualizarLoading("Tudo pronto!", 100);
  const loading = qs("#loadingScreen");
  if (!loading) return;
  loading.classList.add("hiding");
  setTimeout(() => {
    loading.classList.remove("show", "hiding");
    loading.style.display = "none";
    loading.style.pointerEvents = "none";
    loading.setAttribute("aria-hidden", "true");
    destravarInterfaceCompleta();
  }, 420);
}

function renderizarTudo() {
  renderizarHome();
  renderizarClientes();
  renderizarProdutos();
  renderizarVendas();
  renderizarPagamentos();
  renderizarOrcamentos();
  preencherAutocompletes();
  if (ESTADO.clienteSelecionadoId) abrirPerfilCliente(ESTADO.clienteSelecionadoId);
}

/* === CLIENTES === */
function iniciarCliente() {
  const form = qs("#formCliente");
  const telefone = qs("#clienteTelefone");
  const btnSalvarAnotacoes = qs("#btnSalvarAnotacoesCliente");
  const btnWhatsapp = qs("#btnWhatsappCliente");
  const btnQuitar = qs("#btnQuitarDividaCliente");
  const btnCobrar = qs("#btnCobrarWhatsappCliente");
  const btnCancelar = qs("#btnCancelarEdicaoCliente");

  if (telefone) {
    telefone.addEventListener("input", () => {
      let v = telefone.value.replace(/\D/g, "").slice(0, 11);
      if (v.length > 10) v = v.replace(/^(\d{2})(\d{5})(\d{0,4}).*/, "($1) $2-$3");
      else v = v.replace(/^(\d{2})(\d{4})(\d{0,4}).*/, "($1) $2-$3");
      telefone.value = v;
    });
  }

  if (btnCancelar) {
    btnCancelar.addEventListener("click", () => {
      qs("#clienteEditandoId").value = "";
      form.reset();
      qs("#formClienteTitulo").textContent = "Novo cliente";
      qs("#btnSubmitCliente").textContent = "Cadastrar cliente";
      btnCancelar.style.display = "none";
    });
  }

  if (btnSalvarAnotacoes) btnSalvarAnotacoes.addEventListener("click", salvarAnotacoesCliente);
  if (btnWhatsapp) btnWhatsapp.addEventListener("click", abrirWhatsappCliente);
  if (btnCobrar) btnCobrar.addEventListener("click", cobrarWhatsappCliente);
  if (btnQuitar) btnQuitar.addEventListener("click", quitarDividaClienteSelecionado);

  if (!form) return;

  form.addEventListener("submit", async e => {
    e.preventDefault();
    const editandoId = qs("#clienteEditandoId").value;
    const nome = qs("#clienteNome").value.trim();
    const telefoneVal = qs("#clienteTelefone").value.trim();
    const observacoes = qs("#clienteObservacoes").value.trim();

    if (!nome) { mostrarModal("Atenção", "Informe o nome do cliente.", "erro"); return; }

    try {
      if (editandoId) {
        const clienteExistente = ESTADO.clientes.find(c => String(c.id) === String(editandoId));
        const atualizado = { ...clienteExistente, nome, telefone: telefoneVal, observacoes };
        const resp = await window.api.atualizarCliente(atualizado);
        if (resp.sucesso) {
          qs("#clienteEditandoId").value = "";
          form.reset();
          qs("#formClienteTitulo").textContent = "Novo cliente";
          qs("#btnSubmitCliente").textContent = "Cadastrar cliente";
          qs("#btnCancelarEdicaoCliente").style.display = "none";
          await carregarTudo();
          mostrarModal("Cliente atualizado", `${nome} foi atualizado.`, "sucesso");
        }
      } else {
        const cliente = { id: gerarId("CLI"), nome, telefone: telefoneVal, observacoes, anotacoes: "", dataCadastro: new Date().toISOString() };
        const resp = await window.api.criarCliente(cliente);
        if (resp.sucesso) {
          form.reset();
          await carregarTudo();
          if (configAtiva("configModalCliente")) mostrarModal("Cliente cadastrado", `${nome} foi cadastrado com sucesso.`, "sucesso");
        } else mostrarModal("Erro", resp.mensagem || "Erro ao cadastrar cliente.", "erro");
      }
    } catch (err) {
      console.error(err);
      mostrarModal("Erro", "Não foi possível salvar o cliente.", "erro");
    }
  });
}

function renderizarClientes() {
  const el = qs("#listaClientes");
  if (!el) return;

  let clientes = [...ESTADO.clientes];
  const filtro = normalizar(ESTADO.filtros.clientes);
  if (filtro) clientes = clientes.filter(c => normalizar(c.nome).includes(filtro) || normalizar(c.telefone).includes(filtro));

  if (!clientes.length) { el.innerHTML = "Nenhum cliente encontrado."; return; }

  el.innerHTML = clientes.map(c => {
    const resumo = resumoCliente(c.id);
    const tem_divida = resumo.deve > 0;
    return `
      <article class="cliente-card-clean ${tem_divida ? "has-debt" : ""}" data-abrir-cliente="${escapar(c.id)}">
        <div class="cliente-card-avatar">${iniciaisCliente(c.nome)}</div>
        <div class="cliente-card-info">
          <strong>${escapar(c.nome)}</strong>
          <span>${formatarTelefone(c.telefone)}</span>
        </div>
        <div class="cliente-card-money ${tem_divida ? "danger" : "ok"}">
          ${tem_divida ? `<strong>${dinheiro(resumo.deve)}</strong><small>pendente</small>` : `<small>Em dia</small>`}
        </div>
      </article>
    `;
  }).join("");

  el.querySelectorAll("[data-abrir-cliente]").forEach(card => {
    card.addEventListener("click", () => {
      abrirPerfilCliente(card.dataset.abrirCliente);
      abrirVisaoClientes("inventario");
    });
  });
}

function abrirPerfilCliente(clienteId) {
  ESTADO.clienteSelecionadoId = clienteId;
  const cliente = ESTADO.clientes.find(c => String(c.id) === String(clienteId));
  if (!cliente) return;

  const resumo = resumoCliente(cliente.id);
  const tem_divida = resumo.deve > 0;

  setText("#perfilClienteNome", cliente.nome);
  setText("#perfilClienteTelefone", formatarTelefone(cliente.telefone) + (cliente.observacoes ? ` · ${cliente.observacoes}` : ""));

  const avatarEl = qs("#perfilClienteAvatar");
  if (avatarEl) avatarEl.textContent = iniciaisCliente(cliente.nome);

  setText("#perfilTotalComprado", dinheiro(resumo.comprado));
  setText("#perfilTotalPago", dinheiro(resumo.pago));
  setText("#perfilTotalDevendo", dinheiro(resumo.deve));
  setText("#perfilStatus", tem_divida ? "Com pendência" : "Em dia");

  const anotEl = qs("#perfilAnotacoes");
  if (anotEl) anotEl.value = cliente.anotacoes || "";

  const btnWhatsapp = qs("#btnWhatsappCliente");
  const btnCobrar = qs("#btnCobrarWhatsappCliente");
  const btnQuitar = qs("#btnQuitarDividaCliente");
  if (btnWhatsapp) btnWhatsapp.disabled = false;
  if (btnCobrar) btnCobrar.disabled = !tem_divida;
  if (btnQuitar) btnQuitar.disabled = !tem_divida;

  const alerta = dividaAntigaCliente(clienteId);
  const alertaEl = qs("#alertaDividaAntigaPerfil");
  if (alertaEl) {
    if (alerta) {
      alertaEl.innerHTML = `<i class="ph-bold ph-warning-circle"></i> Dívida de ${dinheiro(alerta.valor)} há ${alerta.dias} dias!`;
      alertaEl.style.display = "flex";
    } else {
      alertaEl.style.display = "none";
    }
  }

  renderizarInventarioCliente(clienteId);
}

function editarCliente(id) {
  const cliente = ESTADO.clientes.find(c => String(c.id) === String(id));
  if (!cliente) return;

  qs("#clienteEditandoId").value = cliente.id;
  qs("#clienteNome").value = cliente.nome;
  qs("#clienteTelefone").value = cliente.telefone || "";
  qs("#clienteObservacoes").value = cliente.observacoes || "";
  qs("#formClienteTitulo").textContent = "Editar cliente";
  qs("#btnSubmitCliente").textContent = "Salvar alterações";
  qs("#btnCancelarEdicaoCliente").style.display = "inline-flex";

  abrirVisaoClientes("cadastro");
}

async function excluirCliente(id) {
  const cliente = ESTADO.clientes.find(c => String(c.id) === String(id));
  if (!cliente) return;
  const ok = confirm(`Excluir o cliente "${cliente.nome}"? Todas as vendas vinculadas serão desassociadas.`);
  if (!ok) return;

  try {
    const resp = await window.api.excluirCliente(id);
    if (resp.sucesso) {
      if (String(ESTADO.clienteSelecionadoId) === String(id)) ESTADO.clienteSelecionadoId = null;
      await carregarTudo();
      mostrarModal("Cliente excluído", `${cliente.nome} foi removido.`, "sucesso");
    }
  } catch (err) {
    console.error(err);
    mostrarModal("Erro", "Não foi possível excluir o cliente.", "erro");
  }
}

function renderizarInventarioCliente(clienteId) {
  const inv = qs("#perfilInventario");
  if (!inv) return;

  const vendas = ESTADO.vendas.filter(v => String(v.clienteId) === String(clienteId)).sort((a, b) => new Date(b.data) - new Date(a.data));

  if (!vendas.length) { inv.innerHTML = `<div class="empty-state-clean">Nenhuma compra registrada.</div>`; return; }

  inv.innerHTML = vendas.map(v => {
    const pendente = numero(v.pendente);
    const totaisVenda = calcularTotaisDaVendaSalva(v);
    const status = pendente > 0 ? "Pendente" : "Quitado";
    const statusClasse = pendente > 0 ? "pill-danger" : "pill-ok";
    const numVenda = v.numeroVenda ? `#${String(v.numeroVenda).padStart(2, "0")} · ` : "";
    const horaTxt = v.hora ? ` às ${v.hora}` : "";

    return `
      <article class="clean-inventory-item ${pendente > 0 ? "has-debt" : "paid"}">
        <div class="clean-inventory-date">
          <strong>${formatarDia(v.data)}</strong>
          <span>${formatarMesAno(v.data)}</span>
        </div>
        <div class="clean-inventory-main">
          <div class="clean-inventory-title">
            <strong>${numVenda}${escapar(v.produto)}</strong>
            <span class="status-pill ${statusClasse}">${status}</span>
          </div>
          <p>Total ${dinheiro(totaisVenda.totalFinal)} · Pago ${dinheiro(v.valorPago)}${horaTxt ? ` · ${horaTxt}` : ""}</p>
          ${v.valorPago > 0 && v.pagamento ? `<small class="inv-payment-info"><i class="ph-bold ph-calendar-check"></i> Pago via ${labelPagamento(v.pagamento)}${horaTxt}</small>` : ""}
        </div>
        <div class="clean-inventory-side">
          <strong class="${pendente > 0 ? "danger" : "ok"}">${dinheiro(pendente)}</strong>
          <div class="nota-actions">
            <button class="mini-btn secondary" data-venda-id="${escapar(v.id)}">Ver</button>
            <button class="mini-btn secondary" data-editar-venda="${escapar(v.id)}">Editar</button>
            <button class="mini-btn danger" data-excluir-venda="${escapar(v.id)}">Excluir</button>
          </div>
        </div>
      </article>
    `;
  }).join("");

  inv.querySelectorAll("[data-venda-id]").forEach(btn => {
    btn.addEventListener("click", () => abrirDetalhesVenda(btn.dataset.vendaId));
  });
  inv.querySelectorAll("[data-editar-venda]").forEach(btn => {
    btn.addEventListener("click", () => abrirModalEditarVenda(btn.dataset.editarVenda));
  });
  inv.querySelectorAll("[data-excluir-venda]").forEach(btn => {
    btn.addEventListener("click", () => excluirVenda(btn.dataset.excluirVenda));
  });
}

function labelPagamento(p) {
  const map = { dinheiro: "Dinheiro", cartao: "Cartão", pix: "Pix", pendente: "Fiado", nao_pago: "Não pago" };
  return map[p] || p;
}

async function salvarAnotacoesCliente() {
  if (!ESTADO.clienteSelecionadoId) {
    mostrarModal("Selecione um cliente", "Clique em um cliente da lista antes de salvar anotações.", "erro");
    return;
  }
  const cliente = ESTADO.clientes.find(c => String(c.id) === String(ESTADO.clienteSelecionadoId));
  if (!cliente) return;

  const anotacoes = qs("#perfilAnotacoes")?.value || "";
  try {
    const resp = await window.api.atualizarCliente({ ...cliente, anotacoes });
    if (resp.sucesso) { cliente.anotacoes = anotacoes; mostrarModal("Anotações salvas", "Anotações atualizadas com sucesso.", "sucesso"); }
    else mostrarModal("Erro", resp.mensagem || "Não foi possível salvar.", "erro");
  } catch (err) {
    console.error(err);
    mostrarModal("Erro", "Não foi possível salvar as anotações.", "erro");
  }
}

function abrirModalQuitarDivida(cliente, resumo) {
  let modal = qs("#quitarDividaModal");

  if (!modal) {
    modal = document.createElement("div");
    modal.id = "quitarDividaModal";
    modal.className = "payment-modal-overlay";
    modal.innerHTML = `
      <div class="payment-modal-box">
        <div class="payment-modal-head">
          <div>
            <span>Pagamento de dívida</span>
            <h3 id="quitarModalCliente">Cliente</h3>
          </div>
          <button type="button" class="btn icon-btn" id="btnFecharQuitarModal"><i class="ph-bold ph-x"></i></button>
        </div>
        <div class="payment-debt-total">
          <span>Dívida em aberto</span>
          <strong id="quitarModalTotal">R$ 0,00</strong>
        </div>
        <form id="formQuitarDivida" class="payment-form">
          <label>
            Valor recebido agora
            <input type="number" id="quitarValorPago" step="0.01" min="0.01" required>
            <small>Você pode pagar tudo ou só uma parte da dívida.</small>
          </label>
          <div class="payment-form-grid">
            <label>Pagamento<select id="quitarPagamento"><option value="dinheiro">Dinheiro</option><option value="cartao">Cartão</option><option value="pix">Pix</option></select></label>
            <label>Recebimento<select id="quitarRecebimento"><option value="banco_loja">Banco da loja</option><option value="cnpj">CNPJ</option></select></label>
          </div>
          <label>Observação<textarea id="quitarObservacao" placeholder="Ex: pagamento parcial, combinado no WhatsApp..."></textarea></label>
          <div class="payment-preview">
            <span>Restará pendente</span>
            <strong id="quitarRestantePreview">R$ 0,00</strong>
          </div>
          <div class="payment-modal-actions">
            <button type="button" class="btn secondary" id="btnCancelarQuitar">Cancelar</button>
            <button type="submit" class="btn success">Confirmar pagamento</button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(modal);

    modal.querySelector("#btnFecharQuitarModal").addEventListener("click", fecharModalQuitarDivida);
    modal.querySelector("#btnCancelarQuitar").addEventListener("click", fecharModalQuitarDivida);
    modal.addEventListener("click", e => { if (e.target === modal) fecharModalQuitarDivida(); });
    modal.querySelector("#quitarValorPago").addEventListener("input", atualizarPreviewQuitarDivida);
    modal.querySelector("#formQuitarDivida").addEventListener("submit", confirmarQuitarDivida);
  }

  modal.dataset.clienteId = cliente.id;
  modal.dataset.totalDivida = String(resumo.deve);
  setText("#quitarModalCliente", cliente.nome);
  setText("#quitarModalTotal", dinheiro(resumo.deve));

  const valor = qs("#quitarValorPago");
  if (valor) { valor.max = String(resumo.deve); valor.value = Number(resumo.deve).toFixed(2); }

  qs("#quitarObservacao").value = "";
  qs("#quitarPagamento").value = "dinheiro";
  qs("#quitarRecebimento").value = "banco_loja";

  atualizarPreviewQuitarDivida();
  modal.classList.add("show");
  setTimeout(() => valor?.focus(), 60);
}

function fecharModalQuitarDivida() {
  const modal = qs("#quitarDividaModal");
  if (modal) modal.classList.remove("show");
}

function atualizarPreviewQuitarDivida() {
  const modal = qs("#quitarDividaModal");
  if (!modal) return;
  const total = numero(modal.dataset.totalDivida);
  const valor = Math.min(numero(qs("#quitarValorPago")?.value), total);
  setText("#quitarRestantePreview", dinheiro(Math.max(total - valor, 0)));
}

async function confirmarQuitarDivida(e) {
  e.preventDefault();

  const modal = qs("#quitarDividaModal");
  if (!modal) return;

  const clienteId = modal.dataset.clienteId;
  const cliente = ESTADO.clientes.find(c => String(c.id) === String(clienteId));
  if (!cliente) return;

  const totalDivida = numero(modal.dataset.totalDivida);
  const valorPago = numero(qs("#quitarValorPago")?.value);

  if (valorPago <= 0) { mostrarModal("Valor inválido", "Informe um valor maior que zero.", "erro"); return; }
  if (valorPago > totalDivida) { mostrarModal("Valor maior que a dívida", `O máximo pendente desse cliente é ${dinheiro(totalDivida)}.`, "erro"); return; }

  const btn = e.submitter;
  travarBotao(btn, true, "Confirmando...");

  try {
    const resp = await window.api.quitarDividaCliente({
      clienteId,
      valorPago,
      pagamento: qs("#quitarPagamento")?.value || "dinheiro",
      recebimento: qs("#quitarRecebimento")?.value || "banco_loja",
      observacao: qs("#quitarObservacao")?.value || ""
    });

    if (resp?.sucesso) {
      fecharModalQuitarDivida();
      await carregarTudo();
      abrirPerfilCliente(clienteId);
      mostrarModal(
        resp.restante > 0 ? "Pagamento parcial registrado" : "Dívida quitada",
        `${cliente.nome} pagou ${dinheiro(resp.totalQuitado || valorPago)}.\nRestante: ${dinheiro(resp.restante || 0)}.`,
        "sucesso"
      );
    } else {
      mostrarModal("Erro", resp?.mensagem || "Não foi possível registrar o pagamento.", "erro");
    }
  } catch (err) {
    console.error(err);
    mostrarModal("Erro", "Não foi possível registrar o pagamento da dívida.", "erro");
  } finally {
    travarBotao(btn, false);
  }
}

async function quitarDividaClienteSelecionado() {
  if (!ESTADO.clienteSelecionadoId) {
    mostrarModal("Selecione um cliente", "Abra o perfil de um cliente antes de quitar a dívida.", "erro");
    return;
  }
  const cliente = ESTADO.clientes.find(c => String(c.id) === String(ESTADO.clienteSelecionadoId));
  if (!cliente) return;

  const resumo = resumoCliente(cliente.id);
  if (resumo.deve <= 0) { mostrarModal("Nada pendente", "Esse cliente não possui dívida em aberto.", "sucesso"); return; }

  abrirModalQuitarDivida(cliente, resumo);
}

/* === PRODUTOS === */
function iniciarProduto() {
  const form = qs("#formProduto");
  const btnCancelar = qs("#btnCancelarEdicaoProduto");

  if (btnCancelar) {
    btnCancelar.addEventListener("click", () => {
      qs("#produtoEditandoId").value = "";
      form.reset();
      qs("#formProdutoTitulo").textContent = "Novo produto";
      qs("#btnSubmitProduto").textContent = "Salvar produto";
      btnCancelar.style.display = "none";
    });
  }

  if (!form) return;

  form.addEventListener("submit", async e => {
    e.preventDefault();
    const editandoId = qs("#produtoEditandoId").value;
    const nome = qs("#produtoNome").value.trim();
    const valor = numero(qs("#produtoValor").value);
    const status = qs("#produtoStatus").value;

    if (!nome || valor <= 0) { mostrarModal("Atenção", "Informe o nome e um valor válido.", "erro"); return; }

    try {
      if (editandoId) {
        const produtoExistente = ESTADO.produtos.find(p => String(p.id) === String(editandoId));
        const atualizado = { ...produtoExistente, nome, valor, status };
        const resp = await window.api.atualizarProduto(atualizado);
        if (resp.sucesso) {
          qs("#produtoEditandoId").value = "";
          form.reset();
          qs("#formProdutoTitulo").textContent = "Novo produto";
          qs("#btnSubmitProduto").textContent = "Salvar produto";
          qs("#btnCancelarEdicaoProduto").style.display = "none";
          await carregarTudo();
          mostrarModal("Produto atualizado", `${nome} foi atualizado com sucesso.`, "sucesso");
        }
      } else {
        const produto = { id: gerarId("PROD"), nome, valor, status, dataCadastro: new Date().toISOString() };
        const resp = await window.api.criarProduto(produto);
        if (resp.sucesso) {
          form.reset();
          await carregarTudo();
          if (configAtiva("configModalProduto")) mostrarModal("Produto cadastrado", `${nome} foi cadastrado com sucesso.`, "sucesso");
        } else mostrarModal("Erro", resp.mensagem || "Erro ao cadastrar produto.", "erro");
      }
    } catch (err) {
      console.error(err);
      mostrarModal("Erro", "Não foi possível salvar o produto.", "erro");
    }
  });
}

function renderizarProdutos() {
  const el = qs("#listaProdutos");
  if (!el) return;

  let produtos = [...ESTADO.produtos];
  const filtro = normalizar(ESTADO.filtros.produtos);
  if (filtro) produtos = produtos.filter(p => normalizar(p.nome).includes(filtro) || normalizar(p.status).includes(filtro));

  if (!produtos.length) { el.innerHTML = "Nenhum produto encontrado."; return; }

  el.innerHTML = `
    <table class="data-table">
      <thead><tr><th>Produto</th><th>Valor</th><th>Status</th><th></th></tr></thead>
      <tbody>
        ${produtos.map(p => `
          <tr>
            <td>${escapar(p.nome)}</td>
            <td>${dinheiro(p.valor)}</td>
            <td class="${p.status === "ativo" ? "ok" : "danger"}">${escapar(p.status || "ativo")}</td>
            <td>
              <div class="acoes-cell">
                <button class="mini-btn" data-editar-produto="${escapar(p.id)}">Editar</button>
                <button class="mini-btn danger" data-excluir-produto="${escapar(p.id)}">Excluir</button>
              </div>
            </td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;

  el.querySelectorAll("[data-editar-produto]").forEach(btn => {
    btn.addEventListener("click", () => editarProduto(btn.dataset.editarProduto));
  });
  el.querySelectorAll("[data-excluir-produto]").forEach(btn => {
    btn.addEventListener("click", () => excluirProduto(btn.dataset.excluirProduto));
  });
}

function editarProduto(id) {
  const produto = ESTADO.produtos.find(p => String(p.id) === String(id));
  if (!produto) return;

  qs("#produtoEditandoId").value = produto.id;
  qs("#produtoNome").value = produto.nome;
  qs("#produtoValor").value = Number(produto.valor).toFixed(2);
  qs("#produtoStatus").value = produto.status || "ativo";
  qs("#formProdutoTitulo").textContent = "Editar produto";
  qs("#btnSubmitProduto").textContent = "Salvar alterações";
  qs("#btnCancelarEdicaoProduto").style.display = "inline-flex";
  qs("#formProduto").scrollIntoView({ behavior: "smooth" });
}

async function excluirProduto(id) {
  const produto = ESTADO.produtos.find(p => String(p.id) === String(id));
  if (!produto) return;
  if (!confirm(`Excluir o produto "${produto.nome}"?`)) return;

  try {
    const resp = await window.api.excluirProduto(id);
    if (resp.sucesso) { await carregarTudo(); mostrarModal("Produto excluído", `${produto.nome} foi removido.`, "sucesso"); }
  } catch (err) {
    console.error(err);
    mostrarModal("Erro", "Não foi possível excluir o produto.", "erro");
  }
}

/* === VENDA COM MÚLTIPLOS ITENS === */
let itensVenda = [];
let itemIdCounter = 0;
let valorPagoEditadoManualmente = false;

function iniciarVenda() {
  const form = qs("#formVenda");
  const tipoCliente = qs("#vendaTipoCliente");
  const pagamento = qs("#vendaPagamento");
  const limpar = qs("#btnLimparVenda");
  const btnAdicionar = qs("#btnAdicionarItem");

  if (btnAdicionar) btnAdicionar.addEventListener("click", () => adicionarItemVenda());

  ["vendaTipoDesconto", "vendaDesconto", "vendaFrete"].forEach(id => {
    const el = qs(`#${id}`);
    if (el) el.addEventListener("input", () => calcularVenda());
  });

  const valorPagoInput = qs("#vendaValorPago");
  if (valorPagoInput) {
    valorPagoInput.addEventListener("input", () => {
      valorPagoEditadoManualmente = true;
      calcularVenda();
    });
  }

  if (tipoCliente) tipoCliente.addEventListener("change", ajustarRegrasCliente);
  if (pagamento) pagamento.addEventListener("change", ajustarPagamento);
  if (limpar && form) limpar.addEventListener("click", () => limparVenda(form));

  adicionarItemVenda();

  if (!form) return;

  form.addEventListener("submit", async e => {
    e.preventDefault();

    const tipo = qs("#vendaTipoCliente").value;
    const clienteNomeInput = qs("#vendaCliente").value.trim();
    const cliente = ESTADO.clientes.find(c => normalizar(c.nome) === normalizar(clienteNomeInput));

    if (tipo === "cadastrado" && !cliente) {
      mostrarModal("Cliente inválido", "Selecione um cliente cadastrado válido.", "erro");
      return;
    }

    const itensValidos = itensVenda.filter(it => it.produto && it.quantidade > 0 && it.valorUnitario > 0);
    if (!itensValidos.length) {
      mostrarModal("Itens inválidos", "Adicione ao menos um item com produto, quantidade e valor.", "erro");
      return;
    }

    const totais = obterTotaisVenda();

    if (tipo === "avulso" && totais.pendente > 0) {
      mostrarModal("Cliente avulso não pode ficar devendo", "Para deixar valor pendente, selecione um cliente cadastrado.", "erro");
      return;
    }

    const nomeExibicao = tipo === "avulso" ? "Cliente avulso" : (cliente ? cliente.nome : clienteNomeInput);

    if (configAtiva("configConfirmarVenda")) {
      const ok = confirm(`Confirmar venda de ${dinheiro(totais.total)} para ${nomeExibicao}?`);
      if (!ok) return;
    }

    const produtosStr = itensValidos.map(it => `${it.produto} (${it.quantidade}x)`).join(", ");
    const agora = new Date();
    const hora = agora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

    const venda = {
      id: gerarId("VEN"),
      data: agora.toISOString(),
      hora,
      tipoCliente: tipo,
      clienteId: cliente ? cliente.id : "",
      clienteNome: nomeExibicao,
      produto: produtosStr,
      quantidade: itensValidos.reduce((a, it) => a + it.quantidade, 0),
      valorUnitario: itensValidos.length === 1 ? itensValidos[0].valorUnitario : 0,
      subtotal: totais.subtotal,
      tipoDesconto: qs("#vendaTipoDesconto").value,
      desconto: numero(qs("#vendaDesconto").value),
      frete: totais.frete,
      total: totais.total,
      pagamento: qs("#vendaPagamento").value,
      recebimento: qs("#vendaRecebimento").value,
      valorPago: totais.valorPago,
      pendente: totais.pendente,
      observacoes: qs("#vendaObservacoes").value.trim()
    };

    try {
      const resp = await window.api.registrarVenda(venda);
      if (resp.sucesso) {
        // Pega o número de venda que o banco atribuiu
        const vendaSalva = resp.venda || venda;
        ESTADO.vendas.unshift(vendaSalva);
        renderizarTudo();
        limparVenda(form);
        const numLabel = vendaSalva.numeroVenda ? ` · Nº ${vendaSalva.numeroVenda} do dia` : "";
        mostrarModal(
          "Venda registrada" + numLabel,
          `${vendaSalva.clienteNome}\n${produtosStr}\nTotal: ${dinheiro(venda.total)}\nPago: ${dinheiro(venda.valorPago)}\nPendente: ${dinheiro(venda.pendente)}`,
          "sucesso"
        );
      } else {
        mostrarModal("Erro", resp.mensagem || "Erro ao registrar venda.", "erro");
      }
    } catch (err) {
      console.error(err);
      mostrarModal("Erro", "Não foi possível registrar a venda.", "erro");
    }
  });

  ajustarRegrasCliente();
  ajustarPagamento();
}

function adicionarItemVenda() {
  const id = ++itemIdCounter;
  itensVenda.push({ id, produto: "", quantidade: 1, valorUnitario: 0 });
  renderizarItensVenda();
}

function removerItemVenda(id) {
  if (itensVenda.length <= 1) return;
  itensVenda = itensVenda.filter(it => it.id !== id);
  renderizarItensVenda();
  calcularVenda();
}

function renderizarItensVenda() {
  const container = qs("#itensVenda");
  if (!container) return;

  container.innerHTML = itensVenda.map(it => `
    <div class="item-linha" data-item-id="${it.id}">
      <input type="text" list="produtosAutoItem" placeholder="Produto" class="item-produto" value="${escapar(it.produto)}" data-field="produto">
      <input type="number" placeholder="Qtd" class="item-qtd" value="${it.quantidade}" min="1" data-field="quantidade">
      <input type="number" placeholder="Valor unit." class="item-valor" value="${it.valorUnitario > 0 ? it.valorUnitario : ""}" step="0.01" data-field="valorUnitario">
      <button type="button" class="btn-remover-item" data-remover-item="${it.id}" title="Remover item">×</button>
    </div>
  `).join("") + `<datalist id="produtosAutoItem">${ESTADO.produtos.filter(p => (p.status||"ativo")==="ativo").map(p => `<option value="${escapar(p.nome)}"></option>`).join("")}</datalist>`;

  container.querySelectorAll(".item-linha").forEach(linha => {
    const id = Number(linha.dataset.itemId);

    linha.querySelector(".item-produto").addEventListener("input", e => {
      const it = itensVenda.find(x => x.id === id);
      if (it) {
        it.produto = e.target.value;
        const prod = ESTADO.produtos.find(p => normalizar(p.nome) === normalizar(e.target.value) && (p.status||"ativo") === "ativo");
        if (prod) {
          it.valorUnitario = prod.valor;
          linha.querySelector(".item-valor").value = Number(prod.valor).toFixed(2);
        }
        calcularVenda();
      }
    });

    linha.querySelector(".item-qtd").addEventListener("input", e => {
      const it = itensVenda.find(x => x.id === id);
      if (it) { it.quantidade = numero(e.target.value); calcularVenda(); }
    });

    linha.querySelector(".item-valor").addEventListener("input", e => {
      const it = itensVenda.find(x => x.id === id);
      if (it) { it.valorUnitario = numero(e.target.value); calcularVenda(); }
    });
  });

  container.querySelectorAll("[data-remover-item]").forEach(btn => {
    btn.addEventListener("click", () => removerItemVenda(Number(btn.dataset.removerItem)));
  });
}

function ajustarRegrasCliente() {
  const tipo = qs("#vendaTipoCliente")?.value;
  const pagamento = qs("#vendaPagamento");
  const clienteLabel = qs("#vendaClienteLabel");
  const avulsoHint = qs("#avulsoHint");

  if (!pagamento) return;

  const opcaoPendente = [...pagamento.options].find(opt => opt.value === "pendente");

  if (tipo === "avulso") {
    if (opcaoPendente) { opcaoPendente.disabled = true; opcaoPendente.title = "Não disponível para venda avulsa"; }
    if (pagamento.value === "pendente") pagamento.value = "dinheiro";
    if (clienteLabel) clienteLabel.style.opacity = "0.4";
    const inputCliente = qs("#vendaCliente");
    if (inputCliente) { inputCliente.placeholder = "Deixar em branco (venda avulsa)"; inputCliente.required = false; }
    if (avulsoHint) avulsoHint.style.display = "flex";
  } else {
    if (opcaoPendente) { opcaoPendente.disabled = false; opcaoPendente.title = ""; }
    if (clienteLabel) clienteLabel.style.opacity = "1";
    const inputCliente = qs("#vendaCliente");
    if (inputCliente) { inputCliente.placeholder = "Digite ou selecione o cliente"; inputCliente.required = false; }
    if (avulsoHint) avulsoHint.style.display = "none";
  }

  ajustarPagamento();
}

function ajustarPagamento() {
  const pagamento = qs("#vendaPagamento")?.value;
  const recebimento = qs("#vendaRecebimento");
  const valorPago = qs("#vendaValorPago");

  if (!recebimento || !valorPago) return;

  valorPagoEditadoManualmente = false;

  if (pagamento === "pendente") {
    recebimento.value = "nao_pago";
    valorPago.value = 0;
  }

  calcularVenda();
}

function limparVenda(form) {
  form.reset();
  itensVenda = [];
  itemIdCounter = 0;
  adicionarItemVenda();
  if (qs("#vendaDesconto")) qs("#vendaDesconto").value = 0;
  if (qs("#vendaFrete")) qs("#vendaFrete").value = 0;
  if (qs("#vendaValorPago")) qs("#vendaValorPago").value = 0;
  valorPagoEditadoManualmente = false;
  ajustarRegrasCliente();
  calcularVenda();
}

function obterTotaisVenda() {
  const subtotal = itensVenda.reduce((acc, it) => acc + (it.quantidade * it.valorUnitario), 0);
  const tipoDesconto = qs("#vendaTipoDesconto")?.value || "valor";
  const descontoInformado = numero(qs("#vendaDesconto")?.value);
  let descontoAplicado = descontoInformado;
  if (tipoDesconto === "percentual") descontoAplicado = subtotal * (descontoInformado / 100);
  const frete = Math.max(numero(qs("#vendaFrete")?.value), 0);
  const valorTotalBruto = subtotal + frete;
  const total = Math.max(subtotal - descontoAplicado + frete, 0);

  const pagamento = qs("#vendaPagamento")?.value || "dinheiro";
  const valorPagoInput = qs("#vendaValorPago");
  if (valorPagoInput && pagamento !== "pendente" && !valorPagoEditadoManualmente) {
    valorPagoInput.value = total.toFixed(2);
  }

  const valorPago = pagamento === "pendente" ? 0 : Math.min(numero(valorPagoInput?.value), total);
  const pendente = Math.max(total - valorPago, 0);

  return { subtotal, descontoAplicado, frete, valorTotalBruto, total, valorPago, pendente };
}

function calcularVenda() {
  const t = obterTotaisVenda();
  setText("#vendaSubtotal", dinheiro(t.subtotal));
  setText("#vendaFreteResumo", dinheiro(t.frete));
  setText("#vendaValorTotalBruto", dinheiro(t.valorTotalBruto));
  setText("#vendaDescontoResumo", dinheiro(t.descontoAplicado));
  setText("#vendaTotal", dinheiro(t.total));
  setText("#vendaPendente", dinheiro(t.pendente));
}

/* === RENDERIZAR VENDAS (aba Vendas) === */
function filtrarVendas(lista) {
  const filtro = normalizar(ESTADO.filtros.vendas);
  const dataFiltro = ESTADO.filtros.dataVendas; // "YYYY-MM-DD"

  let vendas = [...lista];

  if (filtro) {
    vendas = vendas.filter(v =>
      normalizar(v.clienteNome).includes(filtro) ||
      normalizar(v.produto).includes(filtro) ||
      normalizar(v.pagamento).includes(filtro) ||
      (v.numeroVenda && String(v.numeroVenda).includes(filtro))
    );
  }

  if (dataFiltro) {
    vendas = vendas.filter(v => String(v.data).startsWith(dataFiltro));
  }

  return vendas;
}

function renderizarVendas() {
  const el = qs("#listaVendas");
  if (!el) return;

  const vendas = filtrarVendas(ESTADO.vendas).slice(0, 100);

  if (!vendas.length) { el.innerHTML = `<div class="empty-state-clean">Nenhuma venda encontrada.</div>`; return; }

  // Agrupar por dia
  const porDia = {};
  vendas.forEach(v => {
    const dia = String(v.data).slice(0, 10);
    if (!porDia[dia]) porDia[dia] = [];
    porDia[dia].push(v);
  });

  el.innerHTML = Object.entries(porDia).map(([dia, grupo]) => {
    const dataFmt = formatarDataISO(dia);
    const totalDia = grupo.reduce((a, v) => a + numero(v.total), 0);

    const itens = grupo.map(v => {
      const pendente = numero(v.pendente);
      const numLabel = v.numeroVenda ? `<span class="sale-num-badge">#${String(v.numeroVenda).padStart(2, "0")}</span>` : "";
      const horaTxt = v.hora ? `<span class="sale-hora">${v.hora}</span>` : "";
      return `
        <article class="sale-card-clean">
          <div class="sale-card-main">
            <div class="sale-card-header-row">${numLabel}${horaTxt}<span class="sale-tipo-badge ${v.tipoCliente === "avulso" ? "avulso" : "cadastrado"}">${v.tipoCliente === "avulso" ? "Avulso" : "Cliente"}</span></div>
            <strong>${escapar(v.clienteNome)}</strong>
            <small>${escapar(v.produto)}</small>
          </div>
          <div class="sale-card-money">
            <strong>${dinheiro(v.total)}</strong>
            <span class="${pendente > 0 ? "danger" : "ok"}">${pendente > 0 ? `Pendente ${dinheiro(pendente)}` : "Quitado"}</span>
          </div>
          <div class="sale-card-actions">
            <button class="mini-btn secondary" data-venda-id="${escapar(v.id)}">Ver</button>
            <button class="mini-btn secondary" data-editar-venda="${escapar(v.id)}">Editar</button>
            <button class="mini-btn danger" data-excluir-venda="${escapar(v.id)}">Excluir</button>
          </div>
        </article>
      `;
    }).join("");

    return `
      <div class="sale-day-group">
        <div class="sale-day-header">
          <span>${dataFmt}</span>
          <span class="sale-day-total">${grupo.length} venda${grupo.length > 1 ? "s" : ""} · ${dinheiro(totalDia)}</span>
        </div>
        ${itens}
      </div>
    `;
  }).join("");

  el.querySelectorAll("[data-venda-id]").forEach(btn => {
    btn.addEventListener("click", () => abrirDetalhesVenda(btn.dataset.vendaId));
  });
  el.querySelectorAll("[data-editar-venda]").forEach(btn => {
    btn.addEventListener("click", () => abrirModalEditarVenda(btn.dataset.editarVenda));
  });
  el.querySelectorAll("[data-excluir-venda]").forEach(btn => {
    btn.addEventListener("click", () => excluirVenda(btn.dataset.excluirVenda));
  });
}

/* === RENDERIZAR PAGAMENTOS (aba Pagamentos) === */
function renderizarPagamentos() {
  const el = qs("#listaPagamentos");
  if (!el) return;

  // Coletar todos os eventos de pagamento: vendas pagas (valorPago > 0) + histórico de quitação nas observações
  const vendas = filtrarVendas(ESTADO.vendas);

  // Gerar lista de pagamentos a partir das vendas
  const pagamentos = [];

  vendas.forEach(v => {
    // Pagamentos registrados via quitação de dívida ficam nas observações
    const linhasObs = String(v.observacoes || "").split("\n").filter(l => l.includes("Pagamento recebido:"));
    linhasObs.forEach(linha => {
      // Exemplo: [11/05/2025 14:22:00] Pagamento recebido: R$ 50,00 — obs
      const matchData = linha.match(/\[([^\]]+)\]/);
      const matchValor = linha.match(/R\$\s*([\d.,]+)/);
      if (matchData && matchValor) {
        const dataHora = matchData[1];
        const valor = numero(matchValor[1].replace(".", "").replace(",", "."));
        pagamentos.push({
          dataHoraStr: dataHora,
          clienteNome: v.clienteNome,
          produto: v.produto,
          valor,
          tipo: "quitacao",
          pagamento: v.pagamento,
          vendaId: v.id,
          numeroVenda: v.numeroVenda
        });
      }
    });

    // Pagamento original da venda (à vista)
    if (numero(v.valorPago) > 0 && v.pagamento !== "pendente" && v.recebimento !== "nao_pago") {
      const dataHoraVenda = formatarData(v.data) + (v.hora ? ` ${v.hora}` : "");
      pagamentos.push({
        dataHoraStr: dataHoraVenda,
        dataISO: v.data,
        clienteNome: v.clienteNome,
        produto: v.produto,
        valor: numero(v.valorPago),
        tipo: "venda",
        pagamento: v.pagamento,
        recebimento: v.recebimento,
        vendaId: v.id,
        numeroVenda: v.numeroVenda
      });
    }
  });

  if (!pagamentos.length) {
    el.innerHTML = `<div class="empty-state-clean">Nenhum pagamento registrado.</div>`;
    return;
  }

  el.innerHTML = pagamentos.map(p => {
    const numLabel = p.numeroVenda ? `<span class="sale-num-badge">#${String(p.numeroVenda).padStart(2, "0")}</span>` : "";
    const tipoBadge = p.tipo === "quitacao"
      ? `<span class="sale-tipo-badge avulso">Quitação</span>`
      : `<span class="sale-tipo-badge cadastrado">À vista</span>`;
    return `
      <article class="sale-card-clean payment-card-item">
        <div class="sale-card-main">
          <div class="sale-card-header-row">${numLabel}${tipoBadge}</div>
          <strong>${escapar(p.clienteNome)}</strong>
          <small>${escapar(p.produto)}</small>
          <span class="payment-datetime"><i class="ph-bold ph-calendar-check"></i> ${escapar(p.dataHoraStr)} · ${labelPagamento(p.pagamento)}</span>
        </div>
        <div class="sale-card-money">
          <strong class="ok">${dinheiro(p.valor)}</strong>
          <span class="ok">Recebido</span>
        </div>
        <div class="sale-card-actions">
          <button class="mini-btn secondary" data-venda-id="${escapar(p.vendaId)}">Ver nota</button>
        </div>
      </article>
    `;
  }).join("");

  el.querySelectorAll("[data-venda-id]").forEach(btn => {
    btn.addEventListener("click", () => abrirDetalhesVenda(btn.dataset.vendaId));
  });
}

function abrirModalEditarVenda(id) {
  const venda = ESTADO.vendas.find(v => String(v.id) === String(id));
  if (!venda) return;

  let modal = qs("#editarVendaModal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "editarVendaModal";
    modal.className = "payment-modal-overlay";
    modal.innerHTML = `
      <div class="payment-modal-box venda-edit-box">
        <div class="payment-modal-head">
          <div>
            <span>Editar nota</span>
            <h3 id="editarVendaTitulo">Compra</h3>
          </div>
          <button type="button" class="btn icon-btn" id="btnFecharEditarVenda"><i class="ph-bold ph-x"></i></button>
        </div>
        <form id="formEditarVenda" class="payment-form venda-edit-form">
          <input type="hidden" id="editarVendaId">
          <label>Produto(s) / descrição da compra<input type="text" id="editarVendaProduto" required></label>
          <div class="payment-form-grid">
            <label>Total<input type="number" id="editarVendaTotal" step="0.01" min="0" required></label>
            <label>Valor pago<input type="number" id="editarVendaPago" step="0.01" min="0" required></label>
          </div>
          <div class="payment-form-grid">
            <label>Pagamento<select id="editarVendaPagamento"><option value="dinheiro">Dinheiro</option><option value="cartao">Cartão</option><option value="pix">Pix</option><option value="pendente">Pendente / Fiado</option></select></label>
            <label>Recebimento<select id="editarVendaRecebimento"><option value="banco_loja">Banco da loja</option><option value="cnpj">CNPJ</option><option value="nao_pago">Não pago</option></select></label>
          </div>
          <label>Observações<textarea id="editarVendaObservacoes" placeholder="Opcional"></textarea></label>
          <div class="payment-preview">
            <span>Pendente calculado</span>
            <strong id="editarVendaPendentePreview">R$ 0,00</strong>
          </div>
          <div class="payment-modal-actions">
            <button type="button" class="btn secondary" id="btnCancelarEditarVenda">Cancelar</button>
            <button type="submit" class="btn primary">Salvar alterações</button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(modal);

    const fechar = () => modal.classList.remove("show");
    modal.querySelector("#btnFecharEditarVenda").addEventListener("click", fechar);
    modal.querySelector("#btnCancelarEditarVenda").addEventListener("click", fechar);
    ["editarVendaTotal", "editarVendaPago"].forEach(inputId => {
      modal.querySelector(`#${inputId}`).addEventListener("input", atualizarPreviewEditarVenda);
    });
    modal.querySelector("#formEditarVenda").addEventListener("submit", salvarEdicaoVenda);
  }

  const numLabel = venda.numeroVenda ? ` · Nº ${venda.numeroVenda}` : "";
  setText("#editarVendaTitulo", `${venda.clienteNome}${numLabel} · ${formatarData(venda.data)}`);
  qs("#editarVendaId").value = venda.id;
  qs("#editarVendaProduto").value = venda.produto || "";
  qs("#editarVendaTotal").value = Number(venda.total || 0).toFixed(2);
  qs("#editarVendaPago").value = Number(venda.valorPago || 0).toFixed(2);
  qs("#editarVendaPagamento").value = venda.pagamento || "dinheiro";
  qs("#editarVendaRecebimento").value = venda.recebimento || "banco_loja";
  qs("#editarVendaObservacoes").value = venda.observacoes || "";

  atualizarPreviewEditarVenda();
  modal.classList.add("show");
}

function atualizarPreviewEditarVenda() {
  const total = numero(qs("#editarVendaTotal")?.value);
  const pago = Math.min(numero(qs("#editarVendaPago")?.value), total);
  setText("#editarVendaPendentePreview", dinheiro(Math.max(total - pago, 0)));
}

async function salvarEdicaoVenda(e) {
  e.preventDefault();

  const id = qs("#editarVendaId")?.value;
  const venda = ESTADO.vendas.find(v => String(v.id) === String(id));
  if (!venda) return;

  const total = numero(qs("#editarVendaTotal")?.value);
  const valorPago = Math.min(numero(qs("#editarVendaPago")?.value), total);
  const pendente = Math.max(total - valorPago, 0);
  const produto = qs("#editarVendaProduto")?.value.trim();

  if (!produto || total < 0) {
    mostrarModal("Dados inválidos", "Informe a descrição da compra e um valor total válido.", "erro");
    return;
  }

  const atualizada = {
    ...venda,
    produto,
    total,
    subtotal: total,
    valorPago,
    pendente,
    pagamento: qs("#editarVendaPagamento")?.value || venda.pagamento,
    recebimento: qs("#editarVendaRecebimento")?.value || venda.recebimento,
    observacoes: qs("#editarVendaObservacoes")?.value.trim() || ""
  };

  try {
    const resp = await window.api.atualizarVenda(atualizada);
    if (resp?.sucesso) {
      const idx = ESTADO.vendas.findIndex(v => String(v.id) === String(id));
      if (idx >= 0) ESTADO.vendas[idx] = atualizada;
      qs("#editarVendaModal")?.classList.remove("show");
      renderizarTudo();
      mostrarModal("Nota atualizada", "A compra foi atualizada com sucesso.", "sucesso");
    } else {
      mostrarModal("Erro", resp?.mensagem || "Não foi possível atualizar a compra.", "erro");
    }
  } catch (err) {
    console.error(err);
    mostrarModal("Erro", "Não foi possível atualizar a compra.", "erro");
  }
}

async function excluirVenda(id) {
  const venda = ESTADO.vendas.find(v => String(v.id) === String(id));
  if (!venda) return;

  const ok = confirm(`Excluir esta compra de ${venda.clienteNome}?\n\nProduto(s): ${venda.produto}\nTotal: ${dinheiro(venda.total)}\n\nEssa ação não pode ser desfeita.`);
  if (!ok) return;

  try {
    const resp = await window.api.excluirVenda(id);
    if (resp?.sucesso) {
      ESTADO.vendas = ESTADO.vendas.filter(v => String(v.id) !== String(id));
      qs("#detalhesVendaModal")?.classList.remove("show");
      renderizarTudo();
      mostrarModal("Nota excluída", "A compra foi removida do histórico.", "sucesso");
    } else {
      mostrarModal("Erro", resp?.mensagem || "Não foi possível excluir a compra.", "erro");
    }
  } catch (err) {
    console.error(err);
    mostrarModal("Erro", "Não foi possível excluir a compra.", "erro");
  }
}

function abrirDetalhesVenda(id) {
  const venda = ESTADO.vendas.find(v => String(v.id) === String(id));
  if (!venda) return;

  let modal = qs("#detalhesVendaModal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "detalhesVendaModal";
    modal.className = "modal-overlay detalhes-venda-overlay";
    modal.innerHTML = `
      <div class="detalhes-venda-box">
        <div class="detalhes-venda-head">
          <div>
            <p class="eyebrow">Detalhes da venda</p>
            <h3 id="detalhesVendaTitulo">Venda</h3>
          </div>
          <div class="detalhes-venda-actions">
            <button type="button" class="btn secondary" id="btnEditarDetalhesVenda">Editar</button>
            <button type="button" class="btn danger-btn" id="btnExcluirDetalhesVenda">Excluir</button>
            <button type="button" class="btn secondary" id="btnFecharDetalhesVenda">Fechar</button>
          </div>
        </div>
        <div id="detalhesVendaConteudo"></div>
      </div>
    `;
    document.body.appendChild(modal);
    modal.querySelector("#btnFecharDetalhesVenda").addEventListener("click", () => modal.classList.remove("show"));
    modal.querySelector("#btnEditarDetalhesVenda").addEventListener("click", () => {
      const vendaId = modal.dataset.vendaAtual;
      modal.classList.remove("show");
      abrirModalEditarVenda(vendaId);
    });
    modal.querySelector("#btnExcluirDetalhesVenda").addEventListener("click", () => excluirVenda(modal.dataset.vendaAtual));
  }

  modal.dataset.vendaAtual = venda.id;
  const totaisVenda = calcularTotaisDaVendaSalva(venda);
  const numLabel = venda.numeroVenda ? ` · Nº ${String(venda.numeroVenda).padStart(2, "0")} do dia` : "";
  setText("#detalhesVendaTitulo", `${venda.clienteNome}${numLabel} · ${dinheiro(venda.total)}`);

  const conteudo = modal.querySelector("#detalhesVendaConteudo");
  conteudo.innerHTML = `
    <table class="detalhes-venda-table">
      <tbody>
        <tr><th>Nº da venda no dia</th><td>${venda.numeroVenda ? `#${String(venda.numeroVenda).padStart(2, "0")}` : "—"}</td></tr>
        <tr><th>Data</th><td>${formatarData(venda.data)}${venda.hora ? ` às ${venda.hora}` : ""}</td></tr>
        <tr><th>Cliente</th><td>${escapar(venda.clienteNome)}</td></tr>
        <tr><th>Tipo</th><td>${venda.tipoCliente === "avulso" ? "Avulso" : "Cadastrado"}</td></tr>
        <tr><th>Produto(s)</th><td>${escapar(venda.produto)}</td></tr>
        <tr><th>Produtos</th><td>${dinheiro(totaisVenda.subtotal)}</td></tr>
        <tr><th>Frete</th><td>${dinheiro(totaisVenda.frete)}</td></tr>
        <tr><th>Valor total</th><td>${dinheiro(totaisVenda.valorTotalBruto)}</td></tr>
        <tr><th>Desconto informado</th><td>${venda.tipoDesconto === "percentual" ? escapar(venda.desconto) + "%" : dinheiro(venda.desconto)}</td></tr>
        <tr><th>Desconto aplicado</th><td>${dinheiro(totaisVenda.descontoAplicado)}</td></tr>
        <tr><th>Final com desconto</th><td><strong>${dinheiro(totaisVenda.totalFinal)}</strong></td></tr>
        <tr><th>Pago</th><td class="ok">${dinheiro(venda.valorPago)}</td></tr>
        <tr><th>Pendente</th><td class="${numero(venda.pendente) > 0 ? "danger" : "ok"}">${dinheiro(venda.pendente)}</td></tr>
        <tr><th>Forma de pagamento</th><td>${labelPagamento(venda.pagamento)}</td></tr>
        <tr><th>Recebimento</th><td>${escapar(venda.recebimento || "—")}</td></tr>
        <tr><th>Observações</th><td>${escapar(venda.observacoes || "Nenhuma")}</td></tr>
      </tbody>
    </table>
  `;
  modal.classList.add("show");
}

/* === ORÇAMENTO === */
let itensOrc = [];
let itemOrcCounter = 0;

function iniciarOrcamento() {
  const form = qs("#formOrcamento");
  const btnAdicionar = qs("#btnAdicionarItemOrc");
  const btnLimpar = qs("#btnLimparOrcamento");
  const btnSalvar = qs("#btnSalvarOrcamento");

  if (btnAdicionar) btnAdicionar.addEventListener("click", () => adicionarItemOrc());

  ["orcTipoDesconto", "orcDesconto", "orcFrete"].forEach(id => {
    const el = qs(`#${id}`);
    if (el) el.addEventListener("input", () => calcularOrc());
  });

  if (btnLimpar) btnLimpar.addEventListener("click", limparOrcamento);

  if (btnSalvar) btnSalvar.addEventListener("click", async () => {
    const orc = montarOrcamento();
    if (!orc) return;
    try {
      const resp = await window.api.registrarOrcamento(orc);
      if (resp.sucesso) {
        ESTADO.orcamentos.unshift(resp.orcamento || orc);
        renderizarOrcamentos();
        mostrarModal("Orçamento salvo", `Orçamento Nº ${resp.orcamento?.numero || ""} salvo com sucesso.`, "sucesso");
      } else {
        mostrarModal("Erro", resp.mensagem || "Erro ao salvar orçamento.", "erro");
      }
    } catch (err) {
      console.error(err);
      mostrarModal("Erro", "Não foi possível salvar o orçamento.", "erro");
    }
  });

  if (!form) return;

  form.addEventListener("submit", e => {
    e.preventDefault();
    const orc = montarOrcamento();
    if (orc) gerarPDFOrcamento(orc);
  });

  adicionarItemOrc();
}

function montarOrcamento() {
  const itensValidos = itensOrc.filter(it => it.produto && it.quantidade > 0 && it.valorUnitario > 0);
  if (!itensValidos.length) {
    mostrarModal("Itens inválidos", "Adicione ao menos um item com produto, quantidade e valor.", "erro");
    return null;
  }

  const totais = obterTotaisOrc();
  const agora = new Date();
  const hora = agora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  const produtosStr = itensValidos.map(it => `${it.produto} (${it.quantidade}x)`).join(", ");

  return {
    id: gerarId("ORC"),
    data: agora.toISOString(),
    hora,
    nomeDestinatario: qs("#orcNome")?.value.trim() || "",
    enderecoEntrega: qs("#orcEndereco")?.value.trim() || "",
    validade: qs("#orcValidade")?.value || "",
    produto: produtosStr,
    itens: itensValidos,
    quantidade: itensValidos.reduce((a, it) => a + it.quantidade, 0),
    subtotal: totais.subtotal,
    tipoDesconto: qs("#orcTipoDesconto")?.value || "valor",
    desconto: numero(qs("#orcDesconto")?.value),
    frete: totais.frete,
    total: totais.total,
    descontoAplicado: totais.descontoAplicado,
    observacoes: qs("#orcObservacoes")?.value.trim() || ""
  };
}

function limparOrcamento() {
  qs("#formOrcamento")?.reset();
  itensOrc = [];
  itemOrcCounter = 0;
  adicionarItemOrc();
  if (qs("#orcDesconto")) qs("#orcDesconto").value = 0;
  if (qs("#orcFrete")) qs("#orcFrete").value = 0;
  calcularOrc();
}

function adicionarItemOrc() {
  const id = ++itemOrcCounter;
  itensOrc.push({ id, produto: "", quantidade: 1, valorUnitario: 0 });
  renderizarItensOrc();
}

function removerItemOrc(id) {
  if (itensOrc.length <= 1) return;
  itensOrc = itensOrc.filter(it => it.id !== id);
  renderizarItensOrc();
  calcularOrc();
}

function renderizarItensOrc() {
  const container = qs("#itensOrcamento");
  if (!container) return;

  container.innerHTML = itensOrc.map(it => `
    <div class="item-linha" data-item-id="${it.id}">
      <input type="text" list="produtosAutoOrc" placeholder="Produto" class="item-produto" value="${escapar(it.produto)}" data-field="produto">
      <input type="number" placeholder="Qtd" class="item-qtd" value="${it.quantidade}" min="1" data-field="quantidade">
      <input type="number" placeholder="Valor unit." class="item-valor" value="${it.valorUnitario > 0 ? it.valorUnitario : ""}" step="0.01" data-field="valorUnitario">
      <button type="button" class="btn-remover-item" data-remover-item-orc="${it.id}" title="Remover item">×</button>
    </div>
  `).join("") + `<datalist id="produtosAutoOrc">${ESTADO.produtos.filter(p => (p.status||"ativo")==="ativo").map(p => `<option value="${escapar(p.nome)}"></option>`).join("")}</datalist>`;

  container.querySelectorAll(".item-linha").forEach(linha => {
    const id = Number(linha.dataset.itemId);

    linha.querySelector(".item-produto").addEventListener("input", e => {
      const it = itensOrc.find(x => x.id === id);
      if (it) {
        it.produto = e.target.value;
        const prod = ESTADO.produtos.find(p => normalizar(p.nome) === normalizar(e.target.value) && (p.status||"ativo") === "ativo");
        if (prod) {
          it.valorUnitario = prod.valor;
          linha.querySelector(".item-valor").value = Number(prod.valor).toFixed(2);
        }
        calcularOrc();
      }
    });

    linha.querySelector(".item-qtd").addEventListener("input", e => {
      const it = itensOrc.find(x => x.id === id);
      if (it) { it.quantidade = numero(e.target.value); calcularOrc(); }
    });

    linha.querySelector(".item-valor").addEventListener("input", e => {
      const it = itensOrc.find(x => x.id === id);
      if (it) { it.valorUnitario = numero(e.target.value); calcularOrc(); }
    });
  });

  container.querySelectorAll("[data-remover-item-orc]").forEach(btn => {
    btn.addEventListener("click", () => removerItemOrc(Number(btn.dataset.removerItemOrc)));
  });
}

function obterTotaisOrc() {
  const subtotal = itensOrc.reduce((acc, it) => acc + (it.quantidade * it.valorUnitario), 0);
  const tipoDesconto = qs("#orcTipoDesconto")?.value || "valor";
  const descontoInformado = numero(qs("#orcDesconto")?.value);
  let descontoAplicado = descontoInformado;
  if (tipoDesconto === "percentual") descontoAplicado = subtotal * (descontoInformado / 100);
  const frete = Math.max(numero(qs("#orcFrete")?.value), 0);
  const total = Math.max(subtotal - descontoAplicado + frete, 0);
  return { subtotal, descontoAplicado, frete, total };
}

function calcularOrc() {
  const t = obterTotaisOrc();
  setText("#orcSubtotal", dinheiro(t.subtotal));
  setText("#orcFreteResumo", dinheiro(t.frete));
  setText("#orcValorTotalBruto", dinheiro(t.subtotal + t.frete));
  setText("#orcDescontoResumo", dinheiro(t.descontoAplicado));
  setText("#orcTotal", dinheiro(t.total));
}

function renderizarOrcamentos() {
  const el = qs("#listaOrcamentos");
  if (!el) return;

  const lista = ESTADO.orcamentos;
  if (!lista.length) { el.innerHTML = `<div class="empty-state-clean">Nenhum orçamento salvo.</div>`; return; }

  el.innerHTML = lista.slice(0, 50).map(o => `
    <article class="sale-card-clean">
      <div class="sale-card-main">
        <div class="sale-card-header-row">
          <span class="sale-num-badge">#${String(o.numero || "?").padStart(3, "0")}</span>
          <span class="sale-hora">${o.hora || ""}</span>
        </div>
        <strong>${escapar(o.nomeDestinatario || "Sem destinatário")}</strong>
        <small>${escapar(o.produto)}</small>
        <small>${formatarData(o.data)}${o.validade ? ` · Válido até ${formatarDataISO(o.validade)}` : ""}</small>
      </div>
      <div class="sale-card-money">
        <strong>${dinheiro(o.total)}</strong>
        <span class="muted">Orçamento</span>
      </div>
      <div class="sale-card-actions">
        <button class="mini-btn secondary" data-imprimir-orc="${escapar(o.id)}"><i class="ph-bold ph-file-pdf"></i> PDF</button>
        <button class="mini-btn danger" data-excluir-orc="${escapar(o.id)}">Excluir</button>
      </div>
    </article>
  `).join("");

  el.querySelectorAll("[data-imprimir-orc]").forEach(btn => {
    btn.addEventListener("click", () => {
      const orc = ESTADO.orcamentos.find(o => String(o.id) === String(btn.dataset.imprimirOrc));
      if (orc) gerarPDFOrcamento(orc);
    });
  });

  el.querySelectorAll("[data-excluir-orc]").forEach(btn => {
    btn.addEventListener("click", async () => {
      if (!confirm("Excluir este orçamento?")) return;
      try {
        const resp = await window.api.excluirOrcamento(btn.dataset.excluirOrc);
        if (resp.sucesso) {
          ESTADO.orcamentos = ESTADO.orcamentos.filter(o => String(o.id) !== String(btn.dataset.excluirOrc));
          renderizarOrcamentos();
          mostrarModal("Orçamento excluído", "Orçamento removido com sucesso.", "sucesso");
        }
      } catch (err) {
        console.error(err);
        mostrarModal("Erro", "Não foi possível excluir o orçamento.", "erro");
      }
    });
  });
}

/* === PDF DO ORÇAMENTO === */
function gerarPDFOrcamento(orc) {
  const itensHtml = (orc.itens || []).map((it, i) => `
    <tr>
      <td>${i + 1}</td>
      <td>${it.produto}</td>
      <td style="text-align:center">${it.quantidade}</td>
      <td style="text-align:right">R$ ${Number(it.valorUnitario).toFixed(2).replace(".", ",")}</td>
      <td style="text-align:right">R$ ${(it.quantidade * it.valorUnitario).toFixed(2).replace(".", ",")}</td>
    </tr>
  `).join("") || `<tr><td colspan="5">${orc.produto}</td></tr>`;

  const totalStr = Number(orc.total).toFixed(2).replace(".", ",");
  const subtotalStr = Number(orc.subtotal).toFixed(2).replace(".", ",");
  const freteStr = Number(orc.frete || 0).toFixed(2).replace(".", ",");
  const descStr = Number(orc.descontoAplicado || 0).toFixed(2).replace(".", ",");

  const validade = orc.validade ? `<p><strong>Validade:</strong> ${formatarDataISO(orc.validade)}</p>` : "";
  const endereco = orc.enderecoEntrega ? `<p><strong>Endereço de entrega:</strong> ${orc.enderecoEntrega}</p>` : "";
  const obs = orc.observacoes ? `<div class="orc-obs"><h3>Observações / Condições</h3><p>${orc.observacoes.replace(/\n/g, "<br>")}</p></div>` : "";
  const numOrc = orc.numero ? `Nº ${String(orc.numero).padStart(3, "0")}` : "";

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<title>Orçamento ${numOrc}</title>
<style>
  * { margin:0; padding:0; box-sizing:border-box; }
  body { font-family: Arial, sans-serif; font-size: 13px; color: #222; padding: 32px; max-width: 800px; margin: 0 auto; }
  .orc-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 28px; padding-bottom: 16px; border-bottom: 3px solid #ff6a00; }
  .orc-logo { font-size: 22px; font-weight: 800; color: #ff6a00; letter-spacing: -0.5px; }
  .orc-logo span { color: #222; }
  .orc-meta { text-align: right; }
  .orc-meta h2 { font-size: 18px; font-weight: 700; color: #222; }
  .orc-meta p { color: #666; font-size: 12px; }
  .orc-info { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 24px; background: #f8f8f8; padding: 14px 16px; border-radius: 8px; }
  .orc-info p { font-size: 12px; }
  .orc-info strong { color: #222; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
  thead tr { background: #ff6a00; color: #fff; }
  thead th { padding: 9px 10px; text-align: left; font-weight: 600; font-size: 12px; }
  tbody tr:nth-child(even) { background: #fafafa; }
  tbody td { padding: 9px 10px; border-bottom: 1px solid #eee; font-size: 12px; }
  .orc-totais { display: flex; flex-direction: column; align-items: flex-end; gap: 4px; margin-bottom: 20px; }
  .orc-totais .linha { display: flex; gap: 24px; font-size: 12px; }
  .orc-totais .linha span { width: 120px; text-align: right; }
  .orc-totais .total-final { font-size: 16px; font-weight: 700; color: #ff6a00; border-top: 2px solid #ff6a00; padding-top: 6px; margin-top: 4px; }
  .orc-obs { margin-bottom: 20px; padding: 12px 14px; background: #fff8f0; border-left: 3px solid #ff6a00; border-radius: 4px; }
  .orc-obs h3 { font-size: 12px; font-weight: 700; margin-bottom: 6px; color: #ff6a00; }
  .orc-obs p { font-size: 12px; color: #555; }
  .orc-footer { margin-top: 32px; border-top: 1px solid #ddd; padding-top: 14px; display: flex; justify-content: space-between; font-size: 11px; color: #999; }
  @media print { body { padding: 20px; } }
</style>
</head>
<body>
<div class="orc-header">
  <div class="orc-logo">Ponto <span>do Gesso</span></div>
  <div class="orc-meta">
    <h2>ORÇAMENTO ${numOrc}</h2>
    <p>Data: ${formatarData(orc.data)}${orc.hora ? ` às ${orc.hora}` : ""}</p>
    ${validade}
  </div>
</div>

<div class="orc-info">
  <div>
    <p><strong>Destinatário:</strong> ${orc.nomeDestinatario || "—"}</p>
    ${endereco}
  </div>
  <div>
    <p><strong>Emitido em:</strong> ${formatarData(orc.data)}</p>
    ${orc.validade ? `<p><strong>Válido até:</strong> ${formatarDataISO(orc.validade)}</p>` : ""}
  </div>
</div>

<table>
  <thead>
    <tr>
      <th style="width:32px">#</th>
      <th>Produto / Descrição</th>
      <th style="width:60px;text-align:center">Qtd</th>
      <th style="width:100px;text-align:right">Valor unit.</th>
      <th style="width:110px;text-align:right">Subtotal</th>
    </tr>
  </thead>
  <tbody>${itensHtml}</tbody>
</table>

<div class="orc-totais">
  <div class="linha"><strong>Produtos:</strong><span>R$ ${subtotalStr}</span></div>
  ${Number(orc.frete || 0) > 0 ? `<div class="linha"><strong>Frete:</strong><span>R$ ${freteStr}</span></div>` : ""}
  ${Number(orc.descontoAplicado || 0) > 0 ? `<div class="linha"><strong>Desconto:</strong><span>- R$ ${descStr}</span></div>` : ""}
  <div class="linha total-final"><strong>TOTAL:</strong><span>R$ ${totalStr}</span></div>
</div>

${obs}

<div class="orc-footer">
  <span>Ponto do Gesso</span>
  <span>Desenvolvido por Dev4U</span>
</div>

<script>window.onload = () => { window.print(); }<\/script>
</body>
</html>`;

  const blob = new Blob([html], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.target = "_blank";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/* === HOME === */
function renderizarHome() {
  const vendas = ESTADO.vendas;
  const agora = new Date();

  const hoje = vendas.filter(v => mesmaData(new Date(v.data), agora));
  const semana = vendas.filter(v => { const d = new Date(v.data); return !isNaN(d.getTime()) && diasEntre(d, agora) <= 7; });
  const mes = vendas.filter(v => { const d = new Date(v.data); return !isNaN(d.getTime()) && d.getMonth() === agora.getMonth() && d.getFullYear() === agora.getFullYear(); });
  const pendenteCadastrados = vendas.filter(v => v.tipoCliente === "cadastrado");

  setText("#homeVendasHoje", dinheiro(somar(hoje, "total")));
  setText("#homeVendasSemana", dinheiro(somar(semana, "total")));
  setText("#homeVendasMes", dinheiro(somar(mes, "total")));
  setText("#homeTotalPendente", dinheiro(somar(pendenteCadastrados, "pendente")));

  const ultimas = [...vendas].slice(0, 8);
  const el = qs("#homeUltimasVendas");

  if (el) {
    el.innerHTML = ultimas.length ? `
      <table class="data-table">
        <thead><tr><th>Nº</th><th>Hora</th><th>Cliente</th><th>Produto</th><th>Total</th><th></th></tr></thead>
        <tbody>
          ${ultimas.map(v => `
            <tr>
              <td>${v.numeroVenda ? `#${String(v.numeroVenda).padStart(2, "0")}` : "—"}</td>
              <td>${v.hora || "—"}</td>
              <td>${escapar(v.clienteNome)}</td>
              <td>${escapar(v.produto)}</td>
              <td>${dinheiro(v.total)}</td>
              <td><button class="mini-btn" data-venda-id="${escapar(v.id)}">Ver</button></td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    ` : "Nenhuma venda registrada.";

    el.querySelectorAll("[data-venda-id]").forEach(btn => {
      btn.addEventListener("click", () => abrirDetalhesVenda(btn.dataset.vendaId));
    });
  }

  const dinheiroTotal = vendas.filter(v => v.pagamento === "dinheiro").reduce((a, v) => a + numero(v.valorPago), 0);
  const pixTotal = vendas.filter(v => v.pagamento === "pix").reduce((a, v) => a + numero(v.valorPago), 0);
  const cartaoTotal = vendas.filter(v => v.pagamento === "cartao").reduce((a, v) => a + numero(v.valorPago), 0);
  const pendenteTotal = pendenteCadastrados.reduce((a, v) => a + numero(v.pendente), 0);

  const resumo = qs("#homeResumoRecebimentos");
  if (resumo) {
    resumo.innerHTML = `
      <div class="linha-resumo">Dinheiro <strong>${dinheiro(dinheiroTotal)}</strong></div>
      <div class="linha-resumo">Pix <strong>${dinheiro(pixTotal)}</strong></div>
      <div class="linha-resumo">Cartão <strong>${dinheiro(cartaoTotal)}</strong></div>
      <div class="linha-resumo">Pendente <strong>${dinheiro(pendenteTotal)}</strong></div>
    `;
  }

  renderizarAlertasDividasAntigas();
}

function renderizarAlertasDividasAntigas() {
  const el = qs("#homeAlertasDividas");
  if (!el) return;

  const alertas = ESTADO.clientes
    .map(c => ({ cliente: c, alerta: dividaAntigaCliente(c.id) }))
    .filter(item => item.alerta)
    .sort((a, b) => b.alerta.dias - a.alerta.dias)
    .slice(0, 5);

  if (!alertas.length) {
    el.innerHTML = `<div class="old-debt-ok"><i class="ph-bold ph-check-circle"></i> Nenhuma dívida acima de 30 dias.</div>`;
    return;
  }

  el.innerHTML = `
    <div class="old-debt-title"><i class="ph-bold ph-warning-circle"></i> Dívidas antigas</div>
    ${alertas.map(({ cliente, alerta }) => `
      <button type="button" class="old-debt-item" data-cliente-alerta="${escapar(cliente.id)}">
        <span>${escapar(cliente.nome)}</span>
        <strong>${dinheiro(alerta.valor)} • ${alerta.dias} dias</strong>
      </button>
    `).join("")}
  `;

  el.querySelectorAll("[data-cliente-alerta]").forEach(btn => {
    btn.addEventListener("click", () => {
      abrirPagina("clientes");
      abrirPerfilCliente(btn.dataset.clienteAlerta);
    });
  });
}

function dividaAntigaCliente(clienteId, limiteDias = 30) {
  const agora = new Date();
  const pendencias = ESTADO.vendas
    .filter(v => String(v.clienteId) === String(clienteId) && numero(v.pendente) > 0)
    .map(v => {
      const data = new Date(v.data);
      return { venda: v, data, dias: Math.floor(diasEntre(data, agora)) };
    })
    .filter(item => !isNaN(item.data.getTime()) && item.dias > limiteDias)
    .sort((a, b) => b.dias - a.dias);

  if (!pendencias.length) return null;
  const maisAntiga = pendencias[0];
  return { dias: maisAntiga.dias, valor: numero(maisAntiga.venda.pendente), venda: maisAntiga.venda };
}

async function cobrarWhatsappCliente() {
  const cliente = ESTADO.clientes.find(c => String(c.id) === String(ESTADO.clienteSelecionadoId));
  if (!cliente) { mostrarModal("Selecione um cliente", "Abra o inventário de um cliente antes de enviar cobrança.", "erro"); return; }

  const telefone = String(cliente.telefone || "").replace(/\D/g, "");
  if (!telefone) { mostrarModal("Sem telefone", "Esse cliente não possui telefone cadastrado.", "erro"); return; }

  const pendentes = ESTADO.vendas
    .filter(v => String(v.clienteId) === String(cliente.id) && numero(v.pendente) > 0)
    .sort((a, b) => new Date(a.data) - new Date(b.data));

  if (!pendentes.length) { mostrarModal("Sem pendências", "Esse cliente não possui dívida em aberto.", "sucesso"); return; }

  const totalPendente = pendentes.reduce((acc, venda) => acc + numero(venda.pendente), 0);
  const primeiraCompra = pendentes[0];
  const detalhesPendencias = pendentes.map(v => `- ${formatarData(v.data)}: ${dinheiro(v.pendente)}`).join("\n");

  const numeroWhatsapp = telefone.startsWith("55") ? telefone : `55${telefone}`;
  const texto = pendentes.length === 1
    ? `Olá, ${cliente.nome}. Consta uma pendência de ${dinheiro(totalPendente)} referente à compra do dia ${formatarData(primeiraCompra.data)}.`
    : `Olá, ${cliente.nome}. Consta um total pendente de ${dinheiro(totalPendente)} em ${pendentes.length} compras em aberto:\n${detalhesPendencias}`;
  const msg = encodeURIComponent(texto);
  const url = `https://wa.me/${numeroWhatsapp}?text=${msg}`;

  if (window.api?.abrirLink) await window.api.abrirLink(url);
  else window.open(url, "_blank");
}

async function abrirWhatsappCliente() {
  const cliente = ESTADO.clientes.find(c => String(c.id) === String(ESTADO.clienteSelecionadoId));
  if (!cliente) { mostrarModal("Selecione um cliente", "Abra o perfil de um cliente antes de chamar no WhatsApp.", "erro"); return; }

  const telefone = String(cliente.telefone || "").replace(/\D/g, "");
  if (!telefone) { mostrarModal("Sem telefone", "Esse cliente não possui telefone cadastrado.", "erro"); return; }

  const numeroWhatsapp = telefone.startsWith("55") ? telefone : `55${telefone}`;
  const msg = encodeURIComponent(`Olá, ${cliente.nome}! Tudo bem? Aqui é da Ponto do Gesso.`);
  const url = `https://wa.me/${numeroWhatsapp}?text=${msg}`;

  if (window.api?.abrirLink) await window.api.abrirLink(url);
  else window.open(url, "_blank");
}

/* === MODAL === */
let modalAutoCloseTimer = null;
function mostrarModal(titulo, mensagem, tipo = "sucesso") {
  let modal = qs("#appModal");

  if (!modal) {
    modal = document.createElement("div");
    modal.id = "appModal";
    modal.className = "modal-overlay";
    modal.innerHTML = `
      <div class="modal-box">
        <div class="checkmark-wrap">
          <div class="checkmark-circle"></div>
          <div class="checkmark"></div>
          <div class="modal-error-symbol">!</div>
        </div>
        <h3 id="modalTitulo"></h3>
        <p id="modalMensagem"></p>
        <button class="btn primary" id="modalOk">OK</button>
      </div>
    `;
    document.body.appendChild(modal);
    modal.querySelector("#modalOk").addEventListener("click", fecharModal);
    modal.addEventListener("click", e => { if (e.target === modal) fecharModal(); });
  }

  modal.classList.remove("sucesso", "erro", "show");
  modal.style.pointerEvents = "";
  void modal.offsetWidth;
  modal.classList.add(tipo);
  modal.dataset.openedAt = String(Date.now());
  setText("#modalTitulo", titulo);
  setText("#modalMensagem", mensagem);
  modal.classList.add("show");

  clearTimeout(modalAutoCloseTimer);
  if (tipo === "sucesso") {
    modalAutoCloseTimer = setTimeout(fecharModal, 1200);
  }
}

function fecharModal() {
  clearTimeout(modalAutoCloseTimer);
  const modal = qs("#appModal");
  if (modal) {
    modal.classList.remove("show");
    modal.style.pointerEvents = "none";
    modal.setAttribute("aria-hidden", "true");
  }
  destravarInterfaceCompleta();
}

/* === HELPERS === */
function preencherAutocompletes() {
  const clientesAuto = qs("#clientesAuto");
  const produtosAuto = qs("#produtosAuto");

  if (clientesAuto) {
    clientesAuto.innerHTML = ESTADO.clientes.map(c => `<option value="${escapar(c.nome)}"></option>`).join("");
  }

  if (produtosAuto) {
    produtosAuto.innerHTML = ESTADO.produtos.filter(p => (p.status || "ativo") === "ativo").map(p => `<option value="${escapar(p.nome)}"></option>`).join("");
  }

  const produtosAutoItem = qs("#produtosAutoItem");
  if (produtosAutoItem) {
    produtosAutoItem.innerHTML = ESTADO.produtos.filter(p => (p.status||"ativo")==="ativo").map(p => `<option value="${escapar(p.nome)}"></option>`).join("");
  }
}

function resumoCliente(clienteId) {
  const vendas = ESTADO.vendas.filter(v => String(v.clienteId) === String(clienteId));
  const comprado = vendas.reduce((acc, v) => acc + numero(v.total), 0);
  const pago = vendas.reduce((acc, v) => acc + numero(v.valorPago), 0);
  const deve = Math.max(comprado - pago, 0);
  return { comprado, pago, deve };
}

function iniciaisCliente(nome) {
  const partes = String(nome || "PG").trim().split(/\s+/).filter(Boolean);
  if (!partes.length) return "PG";
  return partes.slice(0, 2).map(p => p[0]).join("").toUpperCase();
}

function formatarDia(data) {
  const d = new Date(data);
  if (isNaN(d.getTime())) return "--";
  return d.toLocaleDateString("pt-BR", { day: "2-digit" });
}

function formatarMesAno(data) {
  const d = new Date(data);
  if (isNaN(d.getTime())) return "Data inválida";
  return d.toLocaleDateString("pt-BR", { month: "short", year: "numeric" }).replace(".", "");
}

function formatarTelefone(v) {
  const n = String(v || "").replace(/\D/g, "");
  if (!n) return "Sem telefone";
  if (n.length === 11) return n.replace(/^(\d{2})(\d{5})(\d{4})$/, "($1) $2-$3");
  if (n.length === 10) return n.replace(/^(\d{2})(\d{4})(\d{4})$/, "($1) $2-$3");
  return n;
}

function formatarData(data) {
  if (!data) return "-";
  const d = new Date(data);
  if (isNaN(d.getTime())) return String(data);
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function formatarDataISO(iso) {
  // "YYYY-MM-DD" → "DD/MM/YYYY"
  if (!iso) return "-";
  const partes = String(iso).split("-");
  if (partes.length === 3) return `${partes[2]}/${partes[1]}/${partes[0]}`;
  return iso;
}

function somar(lista, campo) { return lista.reduce((acc, item) => acc + numero(item[campo]), 0); }

function mesmaData(a, b) {
  if (isNaN(a.getTime())) return false;
  return a.getDate() === b.getDate() && a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear();
}

function diasEntre(a, b) {
  if (isNaN(a.getTime())) return 999999;
  return Math.abs(b - a) / (1000 * 60 * 60 * 24);
}

function setText(seletor, valor) {
  const el = qs(seletor);
  if (el) el.textContent = valor;
}