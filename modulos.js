// Catálogo de módulos do app M3E Campo.
// Para incluir um módulo novo: acrescente um item abaixo e crie a página indicada em "pagina".
// Níveis de acesso, do menor para o maior: cada nível inclui o que os anteriores fazem.
// Sem nível no módulo = Sem acesso.
window.M3E_NIVEIS = [
  { id: 'preencher', nome: 'Preenchimento', descricao: 'Lança só em seu nome e vê só os seus registros.' },
  { id: 'revisar', nome: 'Revisão', descricao: 'Em Equipamentos e no Controle KM, também lança em nome de outras pessoas (e recebe devoluções de equipamentos). No Relatório, igual ao Preenchimento.' },
  { id: 'configurar', nome: 'Configuração', descricao: 'Acesso total: todos os registros, listas e ajustes.' }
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
  },
  {
    id: 'km',
    nome: 'Controle KM Veículos',
    descricao: 'KM dos carros da empresa: abertura na retirada, lançamentos com foto do hodômetro e fechamento na devolução.',
    pagina: 'km.html',
    sigla: 'KM'
  }
];
