# Site pintoaraujo.com.br

Site estático hospedado gratuitamente no **GitHub Pages**. As notícias jurídicas são
atualizadas automaticamente três vezes por dia (6h, 12h e 18h) a partir das fontes
listadas em `site/data/fontes.json`.

## Estrutura

```
site/                  → tudo o que vai para o ar
  index.html           → página principal
  artigos/_modelo.html → modelo para novos artigos
  data/artigos.json    → lista dos artigos publicados
  data/noticias.json   → notícias (gerado automaticamente — não editar)
  data/fontes.json     → fontes oficiais de notícias
scripts/atualizar-noticias.mjs → busca as notícias nas fontes
.github/workflows/site.yml     → publica o site e roda a atualização
```

## Colocar no ar (uma vez só)

1. Crie uma conta gratuita em github.com.
2. Crie um repositório novo (ex.: `site-pintoaraujo`) e envie todos estes arquivos,
   mantendo as pastas (botão "Add file › Upload files", arrastando o conteúdo do .zip).
3. No repositório: **Settings › Pages › Build and deployment › Source: GitHub Actions**.
4. Em **Actions**, rode "Publicar site" (botão "Run workflow") — ou aguarde o próximo horário.
5. Em **Settings › Pages › Custom domain**, informe `www.pintoaraujo.com.br` e marque
   **Enforce HTTPS** quando a opção liberar.
6. No Registro.br (modo avançado), acrescente — sem apagar os registros do e-mail:
   - 4 entradas **A**, nome em branco: `185.199.108.153`, `185.199.109.153`,
     `185.199.110.153`, `185.199.111.153`
   - 1 entrada **CNAME**, nome `www`, valor `SEU-USUARIO.github.io.`

## Publicar um artigo

1. Copie `site/artigos/_modelo.html` para `site/artigos/nome-do-artigo.html`,
   troque os textos entre colchetes e **apague a linha `noindex`**.
2. Acrescente o artigo no início de `site/data/artigos.json`:

```json
[
  {
    "titulo": "Título do artigo",
    "resumo": "Uma ou duas frases sobre o assunto.",
    "link": "artigos/nome-do-artigo.html",
    "data": "2026-12-15"
  }
]
```

3. Inclua o endereço do artigo em `site/sitemap.xml`.

Ao salvar no GitHub, o site é republicado sozinho em cerca de um minuto.

## Fontes de notícias

Cada fonte em `data/fontes.json` aceita:
- `maxItens`: quantas notícias pegar dela;
- `ignorarTitulosIniciadosPor`: títulos a descartar (ex.: "Áudio");
- `somenteComPalavras`: só mantém notícias que tenham alguma dessas palavras.

O site mostra apenas título, data, fonte e um resumo curto, com link para a publicação
original. Se uma fonte sair do ar, as notícias anteriores dela são mantidas.
