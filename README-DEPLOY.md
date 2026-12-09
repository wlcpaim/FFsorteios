# FFSorteios — Deploy no Cloudflare Pages

## Como publicar

1. Acesse: https://dash.cloudflare.com → Workers & Pages → Create → Pages → Upload assets
2. Arraste **esta pasta inteira** (ou o ZIP descompactado)
3. Nome do projeto: `ffsorteios` (para ficar ffsorteios.pages.dev)
4. Clique em Deploy

### Ou via Wrangler (CLI)

```bash
npx wrangler pages deploy . --project-name=ffsorteios
```

## Arquivos incluídos

- `index.html` → página principal (roleta + fluxo completo)
- `redirecionar.html` → redireciona para o TikTok Lite
- `favicon.png`, `ffsorteios.jpg`, `instrucoes.jpg`
- `robots.txt`

Não precisa de build. É 100% estático (HTML/CSS/JS).
