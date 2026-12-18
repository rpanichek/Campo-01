// Catálogo de módulos do app M3E Campo.
// Para incluir um módulo novo: acrescente um item abaixo e crie a página indicada em "pagina".
// figura: desenho (SVG) do card da tela inicial; sem figura, o card mostra a sigla.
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
    sigla: 'RC',
    figura: '<svg viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="14" fill="#E6F1FB"/><g transform="translate(3 3) scale(.906)"><rect x="14" y="10" width="32" height="44" rx="4" fill="#B07A45"/><rect x="18" y="16" width="24" height="34" rx="2" fill="#fff"/><rect x="23" y="7" width="14" height="8" rx="2" fill="#8A8F99"/><path d="M22 25l2.5 2.5L29 23M31 25h8M22 34l2.5 2.5L29 32M31 34h8M22 43h17" fill="none" stroke="#2D4388" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M36 54a13 11 0 0 1 26 0z" fill="#F2B705"/><rect x="33" y="52" width="32" height="5" rx="2.5" fill="#D99A00"/><rect x="47.5" y="43" width="3" height="10" rx="1.5" fill="#D99A00"/></g></svg>'
  },
  {
    id: 'equipamentos',
    nome: 'Retirada e Devolução de Equipamentos',
    descricao: 'Controle de saída e volta dos equipamentos de campo, com vídeo e termo em PDF.',
    pagina: 'equipamentos.html',
    sigla: 'EQ',
    figura: '<svg viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="14" fill="#FAEEDA"/><g transform="translate(3 3) scale(.906)"><path d="M23 24v-7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v7" fill="none" stroke="#5A2A1F" stroke-width="3.5"/><rect x="8" y="23" width="48" height="30" rx="4" fill="#D8432F"/><rect x="8" y="34" width="48" height="4" fill="#A8301F"/><rect x="27" y="31" width="10" height="10" rx="2" fill="#F2B705"/><path d="M14 18l8 8" stroke="#8A8F99" stroke-width="4" stroke-linecap="round"/><circle cx="12" cy="16" r="5" fill="none" stroke="#8A8F99" stroke-width="3.5"/><path d="M44 12l8 8" stroke="#2D4388" stroke-width="4" stroke-linecap="round"/><rect x="50" y="17" width="7" height="7" rx="1.5" transform="rotate(45 53.5 20.5)" fill="#2D4388"/></g></svg>'
  },
  {
    id: 'km',
    nome: 'Controle KM Veículos',
    descricao: 'KM dos carros da empresa: abertura na retirada, lançamentos com foto do hodômetro e fechamento na devolução.',
    pagina: 'km.html',
    sigla: 'KM',
    figura: '<svg viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="14" fill="#E1F5EE"/><g transform="translate(3 3) scale(.906)"><path d="M8 44v-7l5-10a5 5 0 0 1 4.5-3h29a5 5 0 0 1 4.5 3l5 10v7a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3z" fill="#2D4388"/><path d="M15 34l3.5-7h27l3.5 7z" fill="#B5D4F4"/><rect x="31" y="27" width="2.5" height="7" fill="#2D4388"/><circle cx="19" cy="47" r="6" fill="#2C2C2C"/><circle cx="45" cy="47" r="6" fill="#2C2C2C"/><circle cx="19" cy="47" r="2.5" fill="#D1D1D1"/><circle cx="45" cy="47" r="2.5" fill="#D1D1D1"/><rect x="10" y="38" width="6" height="3" rx="1.5" fill="#F2B705"/><rect x="48" y="38" width="6" height="3" rx="1.5" fill="#F09595"/><path d="M40 16a9 9 0 1 1 18 0" fill="none" stroke="#1D9E75" stroke-width="3.5" stroke-linecap="round"/><path d="M49 16l4-5" stroke="#2C2C2C" stroke-width="2.5" stroke-linecap="round"/><circle cx="49" cy="16" r="2" fill="#2C2C2C"/></g></svg>'
  }
];
