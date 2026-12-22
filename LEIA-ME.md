# Painel de licitações de carne — raio de 200 km de João Pinheiro

Página estática (GitHub Pages) que mostra as licitações abertas com itens de carne bovina e suína.

## Como funciona

- `index.html` — a página. Pede a senha, baixa `data.json`, descriptografa no navegador e desenha o painel.
- `data.json` — os dados do dia (licitações, itens, movimentações, municípios), **criptografados com a senha**
  (AES-256-GCM, chave PBKDF2-SHA256). Sem a senha o arquivo é ilegível, mesmo com o repositório público.
- `tools/publicar.py` — gera `data.json` a partir dos 4 JSON da coleta:
  `SENHA_PAINEL='...' python3 tools/publicar.py <pasta-com-os-json> data.json`
- `apps-script/Codigo.gs` — serviço da Planilha Google que guarda as licitações desconsideradas (aba
  `desconsideradas`) e um registro de quem fez o quê (aba `registro`). A página fala com ele pelo endereço
  configurado em `API_MARCAS`, no início do `<script>` de `index.html`.

A coleta diária roda no Claude e, ao final, publica um `data.json` novo neste repositório.

## Trocar a senha

1. Na planilha: menu **Painel > Definir senha**.
2. Atualize a senha usada pela rotina diária (doc `claude/painel-web.md` do projeto no Claude) e publique os dados de novo.
3. Avise quem usa o painel: na próxima abertura a página pede a senha nova.

## Configuração inicial da planilha

1. Crie uma Planilha Google na conta do painel. Menu **Extensões > Apps Script**, apague o conteúdo e cole `apps-script/Codigo.gs`. Salve.
2. Recarregue a planilha. Use o menu **Painel > Definir senha** (autorize o script na primeira vez).
3. No Apps Script: **Implantar > Nova implantação**, tipo **App da Web**, *Executar como: eu*, *Quem pode acessar: qualquer pessoa*.
   Copie o endereço que termina em `/exec` e coloque em `API_MARCAS` no `index.html`.
4. Se mudar o código depois, use **Implantar > Gerenciar implantações > editar > Nova versão** para manter o mesmo endereço.
