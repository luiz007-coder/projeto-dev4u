const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("api", {
  listarClientes: () => ipcRenderer.invoke("clientes:listar"),
  criarCliente: (cliente) => ipcRenderer.invoke("clientes:criar", cliente),
  atualizarCliente: (cliente) => ipcRenderer.invoke("clientes:atualizar", cliente),
  excluirCliente: (id) => ipcRenderer.invoke("clientes:excluir", id),
  quitarDividaCliente: (dados) => ipcRenderer.invoke("clientes:quitarDivida", dados),

  listarProdutos: () => ipcRenderer.invoke("produtos:listar"),
  criarProduto: (produto) => ipcRenderer.invoke("produtos:criar", produto),
  atualizarProduto: (produto) => ipcRenderer.invoke("produtos:atualizar", produto),
  excluirProduto: (id) => ipcRenderer.invoke("produtos:excluir", id),

  listarVendas: () => ipcRenderer.invoke("vendas:listar"),
  registrarVenda: (venda) => ipcRenderer.invoke("vendas:registrar", venda),
  atualizarVenda: (venda) => ipcRenderer.invoke("vendas:atualizar", venda),
  excluirVenda: (id) => ipcRenderer.invoke("vendas:excluir", id),

  listarOrcamentos: () => ipcRenderer.invoke("orcamentos:listar"),
  registrarOrcamento: (orc) => ipcRenderer.invoke("orcamentos:registrar", orc),
  excluirOrcamento: (id) => ipcRenderer.invoke("orcamentos:excluir", id),

  verificarAtualizacao: () => ipcRenderer.invoke("update:verificar"),
  versaoAtual: () => ipcRenderer.invoke("app:versao"),
  abrirLink: (url) => ipcRenderer.invoke("app:abrirLink", url),
  apagarTodosDados: () => ipcRenderer.invoke("app:apagarTodosDados"),
  onUpdateBaixando: (cb) => ipcRenderer.on("update:baixando", cb),
  onUpdateProgresso: (cb) => ipcRenderer.on("update:progresso", (_, pct) => cb(pct)),
  onUpdateStatus: (cb) => ipcRenderer.on("update:status", (_, payload) => cb(payload))
});