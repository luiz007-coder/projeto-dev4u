const Database = require("better-sqlite3");
const path = require("path");
const { app } = require("electron");

const dbPath = path.join(app.getPath("userData"), "ponto-do-gesso.db");
const db = new Database(dbPath);

db.pragma("journal_mode = WAL");

db.exec(`
  CREATE TABLE IF NOT EXISTS clientes (
    id TEXT PRIMARY KEY,
    nome TEXT NOT NULL,
    telefone TEXT,
    observacoes TEXT,
    anotacoes TEXT,
    dataCadastro TEXT
  );

  CREATE TABLE IF NOT EXISTS produtos (
    id TEXT PRIMARY KEY,
    nome TEXT NOT NULL,
    valor REAL NOT NULL,
    status TEXT,
    dataCadastro TEXT
  );

  CREATE TABLE IF NOT EXISTS vendas (
    id TEXT PRIMARY KEY,
    numeroVenda INTEGER,
    data TEXT,
    hora TEXT,
    tipoCliente TEXT,
    clienteId TEXT,
    clienteNome TEXT,
    produto TEXT,
    quantidade REAL,
    valorUnitario REAL,
    subtotal REAL,
    tipoDesconto TEXT,
    desconto REAL,
    frete REAL DEFAULT 0,
    total REAL,
    pagamento TEXT,
    recebimento TEXT,
    valorPago REAL,
    pendente REAL,
    observacoes TEXT
  );

  CREATE TABLE IF NOT EXISTS orcamentos (
    id TEXT PRIMARY KEY,
    numero INTEGER,
    data TEXT,
    hora TEXT,
    nomeDestinatario TEXT,
    enderecoEntrega TEXT,
    produto TEXT,
    quantidade REAL,
    subtotal REAL,
    tipoDesconto TEXT,
    desconto REAL,
    frete REAL DEFAULT 0,
    total REAL,
    observacoes TEXT,
    validade TEXT
  );
`);

function garantirColuna(tabela, coluna, definicao) {
  const colunas = db.pragma(`table_info(${tabela})`);
  const existe = colunas.some(row => row.name === coluna);
  if (!existe) {
    db.exec(`ALTER TABLE ${tabela} ADD COLUMN ${coluna} ${definicao}`);
  }
}

garantirColuna("vendas", "frete", "REAL DEFAULT 0");
garantirColuna("vendas", "numeroVenda", "INTEGER");
garantirColuna("vendas", "hora", "TEXT");

function listarClientes() {
  return db.prepare("SELECT * FROM clientes ORDER BY nome ASC").all();
}

function criarCliente(cliente) {
  db.prepare(`
    INSERT INTO clientes (id, nome, telefone, observacoes, anotacoes, dataCadastro)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    cliente.id,
    cliente.nome,
    cliente.telefone || "",
    cliente.observacoes || "",
    cliente.anotacoes || "",
    cliente.dataCadastro
  );
  return { sucesso: true, cliente };
}

function atualizarCliente(cliente) {
  db.prepare(`
    UPDATE clientes SET nome = ?, telefone = ?, observacoes = ?, anotacoes = ? WHERE id = ?
  `).run(
    cliente.nome,
    cliente.telefone || "",
    cliente.observacoes || "",
    cliente.anotacoes || "",
    cliente.id
  );
  return { sucesso: true, cliente };
}

function excluirCliente(id) {
  db.prepare("DELETE FROM clientes WHERE id = ?").run(id);
  return { sucesso: true };
}

function listarProdutos() {
  return db.prepare("SELECT * FROM produtos ORDER BY nome ASC").all();
}

function criarProduto(produto) {
  db.prepare(`
    INSERT INTO produtos (id, nome, valor, status, dataCadastro)
    VALUES (?, ?, ?, ?, ?)
  `).run(
    produto.id,
    produto.nome,
    produto.valor,
    produto.status || "ativo",
    produto.dataCadastro
  );
  return { sucesso: true, produto };
}

function atualizarProduto(produto) {
  db.prepare(`
    UPDATE produtos SET nome = ?, valor = ?, status = ? WHERE id = ?
  `).run(
    produto.nome,
    produto.valor,
    produto.status || "ativo",
    produto.id
  );
  return { sucesso: true, produto };
}

function excluirProduto(id) {
  db.prepare("DELETE FROM produtos WHERE id = ?").run(id);
  return { sucesso: true };
}

function listarVendas() {
  return db.prepare("SELECT * FROM vendas ORDER BY data DESC, hora DESC").all();
}

function registrarVenda(venda) {
  const diaPrefixo = String(venda.data).slice(0, 10);
  const total = db.prepare(
    "SELECT COUNT(*) as total FROM vendas WHERE substr(data,1,10) = ?"
  ).get(diaPrefixo);
  const numeroVenda = (total?.total || 0) + 1;
  const hora = venda.hora || new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

  db.prepare(`
    INSERT INTO vendas (
      id, numeroVenda, data, hora, tipoCliente, clienteId, clienteNome,
      produto, quantidade, valorUnitario, subtotal, tipoDesconto, desconto,
      frete, total, pagamento, recebimento, valorPago, pendente, observacoes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    venda.id, numeroVenda, venda.data, hora, venda.tipoCliente,
    venda.clienteId, venda.clienteNome, venda.produto, venda.quantidade,
    venda.valorUnitario, venda.subtotal, venda.tipoDesconto, venda.desconto,
    venda.frete || 0, venda.total, venda.pagamento, venda.recebimento,
    venda.valorPago, venda.pendente, venda.observacoes
  );
  return { sucesso: true, venda: { ...venda, numeroVenda, hora } };
}

function atualizarVenda(venda) {
  db.prepare(`
    UPDATE vendas SET
      data = ?, hora = ?, tipoCliente = ?, clienteId = ?, clienteNome = ?,
      produto = ?, quantidade = ?, valorUnitario = ?, subtotal = ?,
      tipoDesconto = ?, desconto = ?, frete = ?, total = ?, pagamento = ?,
      recebimento = ?, valorPago = ?, pendente = ?, observacoes = ?
    WHERE id = ?
  `).run(
    venda.data, venda.hora || "", venda.tipoCliente, venda.clienteId,
    venda.clienteNome, venda.produto, venda.quantidade, venda.valorUnitario,
    venda.subtotal, venda.tipoDesconto, venda.desconto, venda.frete || 0,
    venda.total, venda.pagamento, venda.recebimento, venda.valorPago,
    venda.pendente, venda.observacoes, venda.id
  );
  return { sucesso: true, venda };
}

function excluirVenda(id) {
  db.prepare("DELETE FROM vendas WHERE id = ?").run(id);
  return { sucesso: true };
}

function quitarDividaCliente(dados) {
  const payload = typeof dados === "object" && dados !== null ? dados : { clienteId: dados };
  const clienteId = payload.clienteId;
  const valorRecebido = Number(payload.valorPago || payload.valorRecebido || 0);
  const pagamento = payload.pagamento || "dinheiro";
  const recebimento = payload.recebimento || "banco_loja";
  const observacao = String(payload.observacao || "").trim();

  if (!clienteId) return { sucesso: false, mensagem: "Cliente inválido." };

  const vendasPendentes = db.prepare(
    "SELECT * FROM vendas WHERE clienteId = ? AND pendente > 0 ORDER BY data ASC"
  ).all(clienteId);

  if (!vendasPendentes.length) return { sucesso: true, alteradas: 0, totalQuitado: 0, restante: 0 };

  const totalPendente = vendasPendentes.reduce((acc, v) => acc + Number(v.pendente || 0), 0);
  const valorParaAbater = valorRecebido > 0 ? Math.min(valorRecebido, totalPendente) : totalPendente;

  if (valorParaAbater <= 0) {
    return { sucesso: false, mensagem: "Informe um valor maior que zero para abater a dívida." };
  }

  const atualizarStmt = db.prepare(`
    UPDATE vendas SET valorPago = ?, pendente = ?, pagamento = ?, recebimento = ?, observacoes = ?
    WHERE id = ?
  `);

  const executarQuitar = db.transaction((vendas) => {
    let restante = valorParaAbater;
    let alteradas = 0;

    for (const venda of vendas) {
      if (restante <= 0) break;
      const pendenteAtual = Number(venda.pendente || 0);
      const abatimento = Math.min(restante, pendenteAtual);
      const novoValorPago = Number(venda.valorPago || 0) + abatimento;
      const novoPendente = Math.max(pendenteAtual - abatimento, 0);
      const dataHoraAgora = new Date().toLocaleString("pt-BR");
      const registroObs = `[${dataHoraAgora}] Pagamento recebido: R$ ${abatimento.toFixed(2).replace(".", ",")}${observacao ? ` — ${observacao}` : ""}`;
      const novasObs = [venda.observacoes || "", registroObs].filter(Boolean).join("\n");

      atualizarStmt.run(novoValorPago, novoPendente, pagamento, recebimento, novasObs, venda.id);
      restante -= abatimento;
      alteradas++;
    }

    return alteradas;
  });

  const alteradas = executarQuitar(vendasPendentes);

  return {
    sucesso: true,
    alteradas,
    totalQuitado: valorParaAbater,
    restante: Math.max(totalPendente - valorParaAbater, 0),
    totalPendenteAntes: totalPendente
  };
}

function listarOrcamentos() {
  return db.prepare("SELECT * FROM orcamentos ORDER BY data DESC, hora DESC").all();
}

function registrarOrcamento(orc) {
  const total = db.prepare("SELECT COUNT(*) as total FROM orcamentos").get();
  const numero = (total?.total || 0) + 1;
  const hora = orc.hora || new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

  db.prepare(`
    INSERT INTO orcamentos (
      id, numero, data, hora, nomeDestinatario, enderecoEntrega,
      produto, quantidade, subtotal, tipoDesconto, desconto,
      frete, total, observacoes, validade
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    orc.id, numero, orc.data, hora,
    orc.nomeDestinatario || "", orc.enderecoEntrega || "",
    orc.produto, orc.quantidade, orc.subtotal,
    orc.tipoDesconto, orc.desconto, orc.frete || 0,
    orc.total, orc.observacoes || "", orc.validade || ""
  );
  return { sucesso: true, orcamento: { ...orc, numero, hora } };
}

function excluirOrcamento(id) {
  db.prepare("DELETE FROM orcamentos WHERE id = ?").run(id);
  return { sucesso: true };
}

function apagarTodosDados() {
  db.exec("DELETE FROM vendas; DELETE FROM produtos; DELETE FROM clientes; DELETE FROM orcamentos;");
  return { sucesso: true };
}

module.exports = {
  listarClientes, criarCliente, atualizarCliente, excluirCliente,
  listarProdutos, criarProduto, atualizarProduto, excluirProduto,
  listarVendas, registrarVenda, atualizarVenda, excluirVenda,
  quitarDividaCliente,
  listarOrcamentos, registrarOrcamento, excluirOrcamento,
  apagarTodosDados
};