/**
 * Marcações do painel de licitações de carne (desconsiderar / restaurar).
 * Cole este código em Extensões > Apps Script da planilha e publique como "App da Web".
 * A senha fica em Propriedades do script (menu Painel > Definir senha, na própria planilha).
 */

const ABA_MARCAS = 'desconsideradas';
const ABA_REGISTRO = 'registro';
const COLUNAS = ['licitacao', 'municipio', 'referencia', 'encerramento_propostas', 'desconsiderada_em', 'por'];

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Painel')
    .addItem('Definir senha', 'definirSenha')
    .addItem('Preparar abas', 'prepararAbas')
    .addToUi();
}

function definirSenha() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('Senha do painel', 'Digite a senha que o Léo vai repassar junto com o link (mínimo 8 caracteres):', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const s = r.getResponseText().trim();
  if (s.length < 8) { ui.alert('A senha precisa ter pelo menos 8 caracteres.'); return; }
  PropertiesService.getScriptProperties().setProperty('SENHA', s);
  prepararAbas();
  ui.alert('Senha salva. Use exatamente a mesma senha para publicar os dados do painel.');
}

function prepararAbas() {
  const ss = SpreadsheetApp.getActive();
  let a = ss.getSheetByName(ABA_MARCAS);
  if (!a) a = ss.insertSheet(ABA_MARCAS);
  if (a.getLastRow() === 0) {
    a.getRange('A:F').setNumberFormat('@'); // texto puro: datas e códigos não viram outra coisa
    a.appendRow(COLUNAS);
  }
  let r = ss.getSheetByName(ABA_REGISTRO);
  if (!r) r = ss.insertSheet(ABA_REGISTRO);
  if (r.getLastRow() === 0) r.appendRow(['quando', 'acao', 'licitacao', 'municipio', 'referencia', 'por']);
  return {marcas: a, registro: r};
}

function doGet() {
  return ContentService.createTextOutput('Painel de licitações: serviço de marcações ativo.');
}

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (x) { return saida({ok: false, erro: 'pedido inválido'}); }
  const senha = PropertiesService.getScriptProperties().getProperty('SENHA');
  if (!senha) return saida({ok: false, erro: 'senha ainda não definida na planilha'});
  if (String(req.senha || '') !== senha) return saida({ok: false, erro: 'senha'});

  const abas = prepararAbas();
  if (req.acao === 'listar') return saida({ok: true, itens: listar(abas.marcas)});
  if (req.acao !== 'desconsiderar' && req.acao !== 'restaurar') return saida({ok: false, erro: 'ação desconhecida'});

  const id = limpo(req.licitacao, 80);
  if (!/^[0-9]{14}-[0-9]-[0-9]+\/[0-9]{4}$/.test(id)) return saida({ok: false, erro: 'licitação inválida'});

  const trava = LockService.getScriptLock();
  trava.waitLock(15000);
  try {
    const a = abas.marcas;
    const ids = a.getLastRow() > 1 ? a.getRange(2, 1, a.getLastRow() - 1, 1).getValues().map((r) => String(r[0])) : [];
    const linha = ids.indexOf(id);
    const agora = new Date();
    if (req.acao === 'desconsiderar' && linha < 0) {
      a.appendRow([id, limpo(req.municipio, 80), limpo(req.referencia, 80), limpo(req.encerramento_propostas, 40), agora.toISOString(), limpo(req.por, 40)]);
    }
    if (req.acao === 'restaurar' && linha >= 0) a.deleteRow(linha + 2);
    abas.registro.appendRow([agora, req.acao, id, limpo(req.municipio, 80), limpo(req.referencia, 80), limpo(req.por, 40)]);
    SpreadsheetApp.flush();
  } finally {
    trava.releaseLock();
  }
  return saida({ok: true, itens: listar(abas.marcas)});
}

function listar(a) {
  if (a.getLastRow() < 2) return [];
  return a.getRange(2, 1, a.getLastRow() - 1, COLUNAS.length).getValues()
    .filter((r) => r[0])
    .map((r) => ({licitacao: String(r[0]), municipio: String(r[1]), referencia: String(r[2]), encerramento_propostas: String(r[3]),
      em: r[4] instanceof Date ? r[4].toISOString() : String(r[4]), por: String(r[5] || '')}));
}

// Evita que um texto vire fórmula na planilha e limita o tamanho.
function limpo(v, max) {
  let s = String(v == null ? '' : v).slice(0, max);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function saida(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
