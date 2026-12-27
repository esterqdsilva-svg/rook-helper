# Rook Helper

Calculadoras para quem joga em Rookgaard (rookstayers):

- **Bichos**: dano por golpe, golpes para matar, tempo por kill e XP/h contra cada bicho de Rook, a partir do level, skill, arma e modo de luta.
- **Rotas**: junte hunts, ajuste quantos bichos tem em cada uma e veja a XP/h considerando respawn e tempo andando, com e sem bônus.
- **Meta de level**: quanto tempo (e quantos dias) falta até o level que você quer.
- **Stamina**: quanto tempo offline para recuperar, quando pode logar de novo e quanto falta para ficar vermelha (metade da XP).
- **Hoje**: o boosted creature do dia (e se ele existe em Rook) e a chance estimada de raid do Apprentice Sheng, Munster, Rottie e Teleskor no seu mundo.

É um site estático: HTML, CSS e JavaScript puros, sem build e sem servidor.

## Rodar no computador

Com Python instalado, dentro da pasta do projeto:

```powershell
py -m http.server 5173
```

Depois abra http://localhost:5173 no navegador.

## Publicar (GitHub + Vercel)

1. Crie um repositório novo no GitHub (ex.: `rook-helper`).
2. Envie os arquivos. Sem git instalado: na página do repositório, clique em **Add file → Upload files** e arraste `index.html`, `README.md` e as pastas `css` e `js`.
   Com git:
   ```powershell
   git init
   git add index.html README.md .gitignore css js
   git commit -m "Primeira versão do Rook Helper"
   git branch -M main
   git remote add origin https://github.com/SEU-USUARIO/rook-helper.git
   git push -u origin main
   ```
3. Em https://vercel.com, entre com a conta do GitHub, clique em **Add New → Project**, escolha o repositório e clique em **Deploy**. Não precisa configurar nada (Framework: *Other*).
4. A cada alteração enviada ao GitHub, a Vercel publica de novo sozinha.

## Admin

`admin.html` mostra as sugestões e o resumo do vigia (quem ficou online sem vocação). Usa o Vercel Blob e duas variáveis de ambiente na Vercel, com pelo menos 12 caracteres:

- `ADMIN_SENHA`: senha para abrir a página.
- `VIGIA_CHAVE`: chave que o vigia do PC usa para mandar o resumo, de hora em hora.

## Corrigir dados

Todos os números ficam em [`js/data.js`](js/data.js):

- `CREATURES`: vida, XP e armadura dos bichos (fonte: TibiaWiki).
- `WEAPONS`: armas e ataque.
- `HUNTS`: hunts e **quantos bichos tem em cada uma**. Essas quantidades são estimativas, então corrija com o que vocês veem no jogo.
- `ROOK_BOSSES`: média de aparições dos bosses por mundo por dia (medida em 06/12/2026).

As fórmulas ficam em [`js/calc.js`](js/calc.js).

## Fontes

- TibiaWiki (tibia.fandom.com): atributos dos bichos, fórmulas de dano, stamina e boosted creature.
- TibiaData API v5 (api.tibiadata.com): boosted creature do dia, lista de mundos e kill statistics.

Ferramenta de fã, sem ligação com a CipSoft. Tibia é marca registrada da CipSoft GmbH.
