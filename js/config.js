/*
 * Configuração da plataforma — o ÚNICO arquivo que você precisa editar.
 *
 * SUPABASE_URL e SUPABASE_ANON_KEY: Supabase > Project Settings > API
 *   (use a chave "anon" / "publishable"; NUNCA a "service_role" / "secret").
 *   Deixe os dois vazios ('') para usar o MODO DEMONSTRAÇÃO (dados só no navegador).
 *
 * DOMINIO_LOGIN: o aluno entra só com "usuário" (ex.: joao.silva). Por baixo, o
 *   Supabase precisa de um e-mail, então o app usa  usuario@DOMINIO_LOGIN.
 *   Pode deixar como está. Se trocar depois, os alunos já criados param de entrar.
 */
window.CONFIG = {
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: '',
  DOMINIO_LOGIN: 'alunos.treinosfranca.app',

  NOME_ACADEMIA: 'Treinos Franca',
  NOME_PROFESSOR: 'Professor',
  WHATSAPP_PROFESSOR: ''   // opcional, só números com DDI e DDD: 5516999999999
};
