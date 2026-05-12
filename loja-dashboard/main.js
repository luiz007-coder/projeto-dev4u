const { app, BrowserWindow, ipcMain, dialog, shell } = require("electron");
const path = require("path");
const db = require("./database");
const { autoUpdater } = require("electron-updater");

let mainWindow = null;

autoUpdater.autoDownload = false;
autoUpdater.autoInstallOnAppQuit = true;

function enviarStatusUpdate(tipo, mensagem, extra = {}) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send("update:status", { tipo, mensagem, ...extra });
}

function mensagemErroUpdate(err) {
  const texto = String(err?.message || err || "");

  if (texto.includes("latest.yml") || texto.includes("404")) {
    return "Nenhuma atualização válida foi encontrada no GitHub. Publique a release pelo electron-builder para gerar o latest.yml junto do instalador.";
  }

  if (texto.toLowerCase().includes("net::") || texto.toLowerCase().includes("network")) {
    return "Não foi possível conectar ao servidor de atualizações. Verifique a internet e tente novamente.";
  }

  return texto || "Não foi possível verificar atualizações agora.";
}

function criarJanela() {
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 820,
    minWidth: 1100,
    minHeight: 700,
    backgroundColor: "#f4f4f4",
    icon: path.join(__dirname, "icon.ico"),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: true
    }
  });

  mainWindow.loadFile("index.html");
  mainWindow.once("ready-to-show", () => mainWindow.show());
}

app.whenReady().then(criarJanela);

autoUpdater.on("checking-for-update", () => {
  enviarStatusUpdate("info", "Verificando atualizações...");
});

autoUpdater.on("update-available", (info) => {
  enviarStatusUpdate("success", `Nova versão disponível: v${info.version}.`);

  dialog.showMessageBox(mainWindow, {
    type: "info",
    title: "Atualização disponível",
    message: `Nova versão disponível: v${info.version}`,
    detail: "Deseja baixar a atualização agora? O app será atualizado ao fechar.",
    buttons: ["Baixar agora", "Agora não"],
    defaultId: 0,
    cancelId: 1
  }).then(result => {
    if (result.response === 0) {
      autoUpdater.downloadUpdate().catch(err => {
        const mensagem = mensagemErroUpdate(err);
        enviarStatusUpdate("error", mensagem);
      });
      enviarStatusUpdate("info", "Baixando atualização...");
      if (mainWindow) mainWindow.webContents.send("update:baixando");
    }
  });
});

autoUpdater.on("update-not-available", () => {
  enviarStatusUpdate("success", "Você já está usando a versão mais recente.");
});

autoUpdater.on("download-progress", (progress) => {
  if (mainWindow) {
    const pct = Math.round(progress.percent || 0);
    mainWindow.webContents.send("update:progresso", pct);
    mainWindow.setProgressBar((progress.percent || 0) / 100);
  }
});

autoUpdater.on("update-downloaded", () => {
  if (mainWindow) mainWindow.setProgressBar(-1);
  enviarStatusUpdate("success", "Atualização baixada. Pronta para instalar.");

  dialog.showMessageBox(mainWindow, {
    type: "info",
    title: "Atualização pronta",
    message: "Atualização baixada com sucesso!",
    detail: "O aplicativo será reiniciado para aplicar a atualização.",
    buttons: ["Reiniciar agora", "Reiniciar depois"],
    defaultId: 0,
    cancelId: 1
  }).then(result => {
    if (result.response === 0) autoUpdater.quitAndInstall();
  });
});

autoUpdater.on("error", (err) => {
  if (mainWindow) mainWindow.setProgressBar(-1);
  const mensagem = mensagemErroUpdate(err);
  console.log("Erro no auto-updater:", mensagem);
  enviarStatusUpdate("error", mensagem);
});

ipcMain.handle("update:verificar", async () => {
  try {
    enviarStatusUpdate("info", "Verificando atualizações...");
    const resultado = await autoUpdater.checkForUpdates();
    return { sucesso: true, mensagem: "Verificação concluída.", resultado: Boolean(resultado) };
  } catch (err) {
    const mensagem = mensagemErroUpdate(err);
    enviarStatusUpdate("error", mensagem);
    return { sucesso: false, mensagem };
  }
});

ipcMain.handle("app:versao", () => app.getVersion());

ipcMain.handle("app:abrirLink", async (_, url) => {
  if (!/^https?:\/\//i.test(String(url || ""))) return { sucesso: false, mensagem: "Link inválido." };
  await shell.openExternal(url);
  return { sucesso: true };
});

ipcMain.handle("app:apagarTodosDados", async () => db.apagarTodosDados());

ipcMain.handle("clientes:listar", async () => db.listarClientes());
ipcMain.handle("clientes:criar", async (_, cliente) => db.criarCliente(cliente));
ipcMain.handle("clientes:atualizar", async (_, cliente) => db.atualizarCliente(cliente));
ipcMain.handle("clientes:excluir", async (_, id) => db.excluirCliente(id));
ipcMain.handle("clientes:quitarDivida", async (_, dados) => db.quitarDividaCliente(dados));

ipcMain.handle("produtos:listar", async () => db.listarProdutos());
ipcMain.handle("produtos:criar", async (_, produto) => db.criarProduto(produto));
ipcMain.handle("produtos:atualizar", async (_, produto) => db.atualizarProduto(produto));
ipcMain.handle("produtos:excluir", async (_, id) => db.excluirProduto(id));

ipcMain.handle("vendas:listar", async () => db.listarVendas());
ipcMain.handle("vendas:registrar", async (_, venda) => db.registrarVenda(venda));
ipcMain.handle("vendas:atualizar", async (_, venda) => db.atualizarVenda(venda));
ipcMain.handle("vendas:excluir", async (_, id) => db.excluirVenda(id));

ipcMain.handle("orcamentos:listar", async () => db.listarOrcamentos());
ipcMain.handle("orcamentos:registrar", async (_, orc) => db.registrarOrcamento(orc));
ipcMain.handle("orcamentos:excluir", async (_, id) => db.excluirOrcamento(id));

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});