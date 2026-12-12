/*
 * Configuração técnica da plataforma — preencha uma vez e pronto.
 *
 * SUPABASE_URL e SUPABASE_ANON_KEY: Supabase > Project Settings > API Keys
 *   (use a "Publishable key" ou a "anon public"; NUNCA a "secret" / "service_role").
 *   Deixe os dois vazios ('') para usar o MODO DEMONSTRAÇÃO (dados só no navegador).
 *
 * DOMINIO_LOGIN: o aluno entra só com "usuário" (ex.: joao.silva). Por baixo, o
 *   Supabase precisa de um e-mail, então o app usa  usuario@DOMINIO_LOGIN.
 *   Pode deixar como está. Se trocar depois, os alunos já criados param de entrar.
 *
 * Nome da academia, nome do professor e WhatsApp são editados PELO APP
 * (menu > Configurações). Os valores abaixo só aparecem até você salvar lá.
 */
window.CONFIG = {
  SUPABASE_URL: 'https://ktwlxdhldbkleufahejt.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_8ZHuTxi_RKdUUuzHgnSpmw_jVrPIq9Z',
  DOMINIO_LOGIN: 'alunos.treinosfranca.app',

  NOME_ACADEMIA: 'Treinos Franca',
  NOME_PROFESSOR: 'Professor',
  WHATSAPP_PROFESSOR: '',
  // Link oficial do app (produção), usado nas mensagens de acesso. Também dá para mudar em Configurações.
  LINK_APP: ''
};
