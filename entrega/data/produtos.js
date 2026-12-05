/* Aero Ótica — produtos dos modelos (um arquivo só, para a manutenção trocar).
 * PROVISÓRIO [EXEMPLO]: nomes, preços e descrições são exemplos (textos da Nami, 27/11). Saem quando a cliente mandar o material.
 * Sem fotos por enquanto (spec-entrega §4): fotos vazio = espaço de imagem na tela.
 * Campos: id, nome, categoria ("armacoes" | "sol"), linha ("propria" | "grife"), preco (em reais), desc, fotos ([{ url, alt }]).
 * Usado pelo modelo-500 (12 primeiros) e, até a etapa do painel, pelo painel do modelo-800. A loja do modelo-800 lê pelo AeroAPI. */
window.AERO_PRODUTOS = [
  { id: "p01", nome: "Armação acetato redonda", categoria: "armacoes", linha: "propria", preco: 189, desc: "Armação acetato redonda com acabamento leve, para o dia a dia.", fotos: [] },
  { id: "p02", nome: "Armação metal retangular fina", categoria: "armacoes", linha: "propria", preco: 199, desc: "Armação metal retangular fina com acabamento leve, para o dia a dia.", fotos: [] },
  { id: "p03", nome: "Armação acetato gatinho", categoria: "armacoes", linha: "propria", preco: 209, desc: "Armação acetato gatinho com acabamento leve, para o dia a dia.", fotos: [] },
  { id: "p04", nome: "Armação acetato quadrada", categoria: "armacoes", linha: "propria", preco: 189, desc: "Armação acetato quadrada com acabamento leve, para o dia a dia.", fotos: [] },
  { id: "p05", nome: "Solar aviador metal", categoria: "sol", linha: "propria", preco: 229, desc: "Solar aviador metal com acabamento leve, para o dia a dia.", fotos: [] },
  { id: "p06", nome: "Solar acetato quadrado", categoria: "sol", linha: "propria", preco: 219, desc: "Solar acetato quadrado com acabamento leve, para o dia a dia.", fotos: [] },
  { id: "p07", nome: "Solar redondo fino", categoria: "sol", linha: "propria", preco: 209, desc: "Solar redondo fino com acabamento leve, para o dia a dia.", fotos: [] },
  { id: "p08", nome: "Solar gatinho oversized", categoria: "sol", linha: "propria", preco: 239, desc: "Solar gatinho oversized com acabamento leve, para o dia a dia.", fotos: [] },
  { id: "p09", nome: "Armação acetato transparente", categoria: "armacoes", linha: "grife", preco: 459, desc: "Armação acetato transparente com acabamento leve, para o dia a dia.", fotos: [] },
  { id: "p10", nome: "Armação metal oval", categoria: "armacoes", linha: "grife", preco: 489, desc: "Armação metal oval com acabamento leve, para o dia a dia.", fotos: [] },
  { id: "p11", nome: "Solar retangular escuro", categoria: "sol", linha: "grife", preco: 529, desc: "Solar retangular escuro com acabamento leve, para o dia a dia.", fotos: [] },
  { id: "p12", nome: "Solar hexagonal dourado", categoria: "sol", linha: "grife", preco: 549, desc: "Solar hexagonal dourado com acabamento leve, para o dia a dia.", fotos: [] },
  { id: "p13", nome: "Armação acetato tartaruga", categoria: "armacoes", linha: "propria", preco: 199, desc: "Armação acetato tartaruga com acabamento leve, para o dia a dia.", fotos: [] },
  { id: "p14", nome: "Armação metal redonda fina", categoria: "armacoes", linha: "propria", preco: 189, desc: "Armação metal redonda fina com acabamento leve, para o dia a dia.", fotos: [] },
  { id: "p15", nome: "Armação acetato retangular", categoria: "armacoes", linha: "propria", preco: 209, desc: "Armação acetato retangular com acabamento leve, para o dia a dia.", fotos: [] },
  { id: "p16", nome: "Solar quadrado fumê", categoria: "sol", linha: "propria", preco: 219, desc: "Solar quadrado fumê com acabamento leve, para o dia a dia.", fotos: [] },
  { id: "p17", nome: "Solar redondo acetato", categoria: "sol", linha: "propria", preco: 229, desc: "Solar redondo acetato com acabamento leve, para o dia a dia.", fotos: [] },
  { id: "p18", nome: "Armação metal aviador", categoria: "armacoes", linha: "grife", preco: 499, desc: "Armação metal aviador com acabamento leve, para o dia a dia.", fotos: [] },
  { id: "p19", nome: "Solar gatinho metal", categoria: "sol", linha: "grife", preco: 559, desc: "Solar gatinho metal com acabamento leve, para o dia a dia.", fotos: [] },
  { id: "p20", nome: "Armação acetato oval", categoria: "armacoes", linha: "grife", preco: 479, desc: "Armação acetato oval com acabamento leve, para o dia a dia.", fotos: [] }
];

window.AERO_CATEGORIAS = { armacoes: "Armações", sol: "Óculos de sol" };
window.AERO_LINHAS = { propria: "Marca própria", grife: "Grife" };
