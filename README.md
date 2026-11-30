# Painel do Castilha — como publicar e vender

O painel é um site pronto: abre no navegador, sem instalar nada. Para testar no seu computador, dê dois cliques em `index.html`.

Endereço planejado: **https://painel.asap-deal.com** (dá para trocar em `assets/config.js`).

---

## A) Publicar de graça no Netlify (10 minutos)

1. Entre em **app.netlify.com/drop** e crie uma conta grátis (pode usar o Google).
2. Descompacte o arquivo `painel-do-castilha-site.zip`. Vai aparecer a pasta `painel-site`.
3. **Arraste a pasta inteira** para a área "Drag and drop your site output folder here".
4. O Netlify gera um endereço tipo `nome-aleatorio.netlify.app`. Em **Site configuration > Change site name**, troque para algo como `painel-castilha` (fica `painel-castilha.netlify.app`). Anote esse nome.

> Alternativa: **Cloudflare Pages** (pages.cloudflare.com) > Create a project > Upload assets > arraste a mesma pasta. Funciona igual, inclusive o arquivo `_headers`.

## A2) Colocar no seu domínio: painel.asap-deal.com (GoDaddy)

**Parte 1 — no Netlify**
1. Abra o site > **Domain management** > **Add a domain** (ou "Add custom domain").
2. Digite `painel.asap-deal.com` > **Verify** > **Add domain**. O Netlify vai dizer que falta configurar o DNS — é o próximo passo.

**Parte 2 — na GoDaddy**
3. Entre na GoDaddy > **Meus Produtos** > em `asap-deal.com` clique em **DNS** (ou **Gerenciar DNS**).
4. Clique em **Adicionar novo registro** e preencha:
   - **Tipo:** CNAME
   - **Nome:** `painel`
   - **Valor:** `painel-castilha.netlify.app` (o nome que você anotou no passo A4)
   - **TTL:** deixe o padrão
5. Clique em **Salvar**.

> **ATENÇÃO: NÃO apague nem edite** os registros **MX**, **TXT** ou o registro **"@"**. Eles fazem o e-mail castilha@asap-deal.com e o site principal funcionarem. Você só **adiciona** o registro novo "painel".

**Parte 3 — de volta ao Netlify**
6. Em **Domain management**, clique em **Verify DNS configuration**.
7. O HTTPS (cadeado) é ativado sozinho. Pode levar de alguns minutos a algumas horas. Quando `https://painel.asap-deal.com` abrir com cadeado, está pronto.

## B) Criar o produto de assinatura e colocar o painel dentro

**Hotmart Club**
1. Hotmart > **Produtos** > **Cadastrar produto** > tipo **Assinatura** > defina preço e periodicidade.
2. Em **Área de membros (Hotmart Club)** > crie um módulo "Painel" e uma aula "Painel do Castilha".
3. No conteúdo da aula, escolha **Texto/HTML** (ou "Incorporar código") e cole:

```html
<iframe src="https://painel.asap-deal.com" style="width:100%;height:2400px;border:0" title="Painel do Castilha"></iframe>
```

4. Salve e abra a aula como aluno para conferir.

**Memberkit** (ou Kiwify Área de Membros): crie o curso/assinatura, adicione uma aula, escolha o bloco **HTML / Código incorporado** e cole o mesmo código acima.

> Se o painel ficar cortado, aumente `height:2400px` (ex.: `3200px`). O painel também rola por dentro.

## C) Ajustes obrigatórios antes de vender

1. **Link da página de venda** — abra `assets/config.js` num editor de texto (Bloco de Notas serve) e troque:
   `URL_VENDA: 'https://COLE-AQUI-O-LINK-DA-PAGINA-DE-VENDA'` pelo link do checkout/página de venda.
   Quem abrir o link do painel fora da área de membros vê a tela **"Acesso exclusivo para assinantes"** com o botão para esse link.
2. **Domínio da plataforma** — abra o arquivo `_headers`. Na linha `frame-ancestors`, deixe só a plataforma que você usa. Exemplos:
   - Hotmart: `https://*.hotmart.com https://hotmart.com https://*.club.hotmart.com`
   - Memberkit: `https://*.memberkit.com.br https://memberkit.com.br`
   - Kiwify: `https://*.kiwify.com.br https://kiwify.com.br https://*.kiwify.app`
   - Se a área de membros tiver domínio próprio (ex.: `membros.asap-deal.com`), ele já está coberto por `https://*.asap-deal.com`.
   Se o painel aparecer em branco dentro da plataforma, o endereço dela não está nessa lista: me mande o link da aula que eu ajusto.
3. Salve e **arraste a pasta de novo** no Netlify (aba **Deploys** > arraste a pasta).

## D) Atualizar os dados

1. Me peça: "atualiza o Painel do Castilha".
2. Eu gero um `data/dados.js` novo (ou o zip completo).
3. Você troca o arquivo na pasta e arrasta a pasta de novo no Netlify (aba **Deploys**). Pronto — os assinantes já veem os números novos.

---

## Importante: o que essa proteção faz e o que não faz

- **Faz:** o painel só aparece dentro da área de membros (o `_headers` diz ao navegador quais sites podem mostrá-lo) e, aberto direto, mostra a tela de assinante. Também pede ao Google para não indexar.
- **Não faz:** é uma **proteção leve**. Quem souber o endereço do arquivo de dados (`/data/dados.js`) consegue baixá-lo. O login e a cobrança são da plataforma, não do painel.
- Para dados muito sensíveis (ex.: base comprada, número exclusivo de cliente), o caminho é um **site próprio com login** (cada assinante com senha e dados entregues só depois do login). Dá para fazer depois, quando o produto validar.

## Pontos pendentes (decisão do Thiago)

No topo de `data/dados.js` há um bloco **PENDENTE DECISÃO THIAGO**:
- base do mercado de acabado 2025 = **1.524,6 mi L** (Lubes em Foco);
- óleo de moto no modelo por município = **145 mi L** (FactorK); a checagem com combustível indica ~90.

Trocar ali muda cartões e textos. Se mudar a base de motos, me peça para regenerar a tabela de municípios e o gráfico por estado.

## O que tem na pasta

- `index.html` — a página
- `assets/` — visual (`style.css`), funcionamento (`app.js`), **configuração (`config.js`)**, fonte Inter
- `data/dados.js` — todos os números
- `vendor/` — biblioteca de gráficos (Chart.js), sem depender de internet de terceiros
- `_headers` — proteção para uso embutido

Contato: castilha@asap-deal.com
