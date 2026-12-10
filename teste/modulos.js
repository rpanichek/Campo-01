// Catálogo de módulos do app M3E Campo.
// Para incluir um módulo novo: acrescente um item abaixo e crie a página indicada em "pagina".
// Níveis de acesso, do menor para o maior. Quem tem "configurar" também pode "preencher".
window.M3E_NIVEIS = [
  { id: 'preencher', nome: 'Preenchimento', descricao: 'Usa o módulo no dia a dia.' },
  { id: 'configurar', nome: 'Configuração', descricao: 'Usa o módulo e altera listas e ajustes.' }
];

window.M3E_MODULOS = [
  {
    id: 'relatorio',
    nome: 'Relatório de Campo',
    descricao: 'Coleta de dados de topografia com GPS, fotos e PDF.',
    pagina: 'relatorio.html',
    sigla: 'RC'
  },
  {
    id: 'equipamentos',
    nome: 'Retirada e Devolução de Equipamentos',
    descricao: 'Controle de saída e volta dos equipamentos de campo, com vídeo e termo em PDF.',
    pagina: 'equipamentos.html',
    sigla: 'EQ'
  }
];
