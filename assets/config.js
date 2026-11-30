/* =====================================================================
   Painel do Castilha — configuração
   Só mexa nos textos entre aspas. Depois de salvar, arraste a pasta
   de novo no Netlify (ou publique de novo no Cloudflare Pages).
   ===================================================================== */
window.CONFIG = {
  // Endereço onde o painel fica publicado (subdomínio do asap-deal.com).
  SITE_URL: 'https://painel.asap-deal.com',

  // Página de venda da assinatura na Hotmart (link do checkout ou da página de vendas).
  // Aparece no botão "Quero assinar" para quem abrir o link fora da área de membros.
  URL_VENDA: 'https://go.hotmart.com/W108735422J?dp=1',

  // true = só mostra o painel dentro da área de membros (iframe).
  // false = mostra para qualquer um que tenha o link (use só para testar).
  EXIGIR_AREA_DE_MEMBROS: true,

  // Contato que aparece no rodapé e na tela de bloqueio.
  CONTATO: 'castilha@asap-deal.com'
};
