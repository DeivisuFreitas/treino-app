# Carga — App de treino

## 1. Planilha
Crie uma planilha "Treino DB" com as abas e cabeçalhos (linha 1) abaixo:

- **fichas**: id, nome, dia_semana, ativa
- **exercicios**: id, ficha_id, nome, grupo_muscular, ordem, series_alvo, reps_alvo
- **cargas**: id, exercicio_id, data, peso_kg, series, reps, obs
- **treinos_realizados**: id, data, ficha_id, duracao_min, status
- **peso_corporal**: id, data, peso_kg, obs

Compartilhe a planilha (Editor) com o e-mail da service account do Google Cloud que você já usa no Giro App (ou crie uma nova em Google Cloud Console → IAM → Service Accounts).

## 2. Variáveis de ambiente (Vercel)
- `SHEET_ID` — ID da planilha (na URL, entre `/d/` e `/edit`)
- `GOOGLE_SERVICE_ACCOUNT_EMAIL` — e-mail da service account
- `GOOGLE_PRIVATE_KEY` — chave privada (cole com `\n` no lugar das quebras de linha)

## 3. Deploy
```
npm install
vercel --prod
```
Depois, no painel da Vercel, aponte o domínio que você já usa (do Ritmo Certo) para este novo projeto em Settings → Domains.

## 4. Rodar local
```
npm install
npm run dev
```
(as rotas `/api/*` só funcionam com `vercel dev`, não com `vite` puro)
