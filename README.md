# Rodas no Ar

O site das nossas aventuras de bicicleta: percurso no mapa, estatísticas, relato, fotos e vídeos.

## Como funciona

- Cada aventura é um ficheiro em `src/content/aventuras/`.
- As fotos ficam em `src/assets/fotos/` e são reduzidas automaticamente para a web.
- Os percursos (GPX) ficam em `public/gpx/`. A distância, o desnível, o tempo, a velocidade, o mapa e a altimetria são calculados a partir deles.
- Os vídeos ficam no YouTube como **não listados**. Na aventura só se guarda o link.

## Publicar uma aventura

1. Sobe os vídeos para o YouTube com a visibilidade **Não listado** e copia os links.
2. Abre <https://app.pagescms.org>, entra com a conta GitHub e escolhe este repositório.
3. Em **Aventuras**, carrega em **Adicionar**, preenche o formulário (título, data, GPX, fotos, links dos vídeos, relato) e guarda.
4. O site atualiza-se sozinho passado cerca de um minuto.

## Pôr o site online (Cloudflare Pages)

1. No painel do Cloudflare: **Workers & Pages → Criar → Pages → Ligar ao Git** e escolhe este repositório.
2. Predefinição: **Astro** (comando `npm run build`, pasta `dist`).
3. Guardar e publicar. O endereço fica `rodasnoar.pages.dev`.

## Trabalhar no computador

```bash
npm install
npm run dev
```
