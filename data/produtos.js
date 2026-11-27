/* Aero Ótica — produtos dos modelos (um arquivo só, para a manutenção trocar).
 * PROVISÓRIO [EXEMPLO]: nomes, preços, descrições e fotos são exemplos (textos da Nami, 27/11).
 * Fotos: Unsplash (Licença Unsplash), lista com as páginas de origem em .site-build/provisorios.md.
 * Saem quando a cliente mandar o material (tarefa 78a67e38).
 * Campos: id, nome, categoria ("armacoes" | "sol"), linha ("propria" | "grife"), preco (em reais),
 * desc, fotos (caminhos a partir da raiz do repositório, sem extensão de tamanho), exemplo (true = mostra a etiqueta "Exemplo").
 * O modelo-500 usa os 12 primeiros; o modelo-800 usa todos. */
window.AERO_PRODUTOS = [
  { id: "p01", nome: "Armação acetato redonda", categoria: "armacoes", linha: "propria", preco: 189, desc: "Armação acetato redonda com acabamento leve, para o dia a dia.", fotos: ["assets/img/produtos/p01", "assets/img/produtos/p01-b"], exemplo: true },
  { id: "p02", nome: "Armação metal retangular fina", categoria: "armacoes", linha: "propria", preco: 199, desc: "Armação metal retangular fina com acabamento leve, para o dia a dia.", fotos: ["assets/img/produtos/p02", "assets/img/produtos/p02-b"], exemplo: true },
  { id: "p03", nome: "Armação acetato gatinho", categoria: "armacoes", linha: "propria", preco: 209, desc: "Armação acetato gatinho com acabamento leve, para o dia a dia.", fotos: ["assets/img/produtos/p03", "assets/img/produtos/p03-b"], exemplo: true },
  { id: "p04", nome: "Armação acetato quadrada", categoria: "armacoes", linha: "propria", preco: 189, desc: "Armação acetato quadrada com acabamento leve, para o dia a dia.", fotos: ["assets/img/produtos/p04", "assets/img/produtos/p04-b"], exemplo: true },
  { id: "p05", nome: "Solar aviador metal", categoria: "sol", linha: "propria", preco: 229, desc: "Solar aviador metal com acabamento leve, para o dia a dia.", fotos: ["assets/img/produtos/p05", "assets/img/produtos/p05-b"], exemplo: true },
  { id: "p06", nome: "Solar acetato quadrado", categoria: "sol", linha: "propria", preco: 219, desc: "Solar acetato quadrado com acabamento leve, para o dia a dia.", fotos: ["assets/img/produtos/p06", "assets/img/produtos/p06-b"], exemplo: true },
  { id: "p07", nome: "Solar redondo fino", categoria: "sol", linha: "propria", preco: 209, desc: "Solar redondo fino com acabamento leve, para o dia a dia.", fotos: ["assets/img/produtos/p07", "assets/img/produtos/p07-b"], exemplo: true },
  { id: "p08", nome: "Solar gatinho oversized", categoria: "sol", linha: "propria", preco: 239, desc: "Solar gatinho oversized com acabamento leve, para o dia a dia.", fotos: ["assets/img/produtos/p08", "assets/img/produtos/p08-b"], exemplo: true },
  { id: "p09", nome: "Armação acetato transparente", categoria: "armacoes", linha: "grife", preco: 459, desc: "Armação acetato transparente com acabamento leve, para o dia a dia.", fotos: ["assets/img/produtos/p09", "assets/img/produtos/p09-b"], exemplo: true },
  { id: "p10", nome: "Armação metal oval", categoria: "armacoes", linha: "grife", preco: 489, desc: "Armação metal oval com acabamento leve, para o dia a dia.", fotos: ["assets/img/produtos/p10", "assets/img/produtos/p10-b"], exemplo: true },
  { id: "p11", nome: "Solar retangular escuro", categoria: "sol", linha: "grife", preco: 529, desc: "Solar retangular escuro com acabamento leve, para o dia a dia.", fotos: ["assets/img/produtos/p11", "assets/img/produtos/p11-b"], exemplo: true },
  { id: "p12", nome: "Solar hexagonal dourado", categoria: "sol", linha: "grife", preco: 549, desc: "Solar hexagonal dourado com acabamento leve, para o dia a dia.", fotos: ["assets/img/produtos/p12", "assets/img/produtos/p12-b"], exemplo: true },
  { id: "p13", nome: "Armação acetato tartaruga", categoria: "armacoes", linha: "propria", preco: 199, desc: "Armação acetato tartaruga com acabamento leve, para o dia a dia.", fotos: ["assets/img/produtos/p13", "assets/img/produtos/p13-b"], exemplo: true },
  { id: "p14", nome: "Armação metal redonda fina", categoria: "armacoes", linha: "propria", preco: 189, desc: "Armação metal redonda fina com acabamento leve, para o dia a dia.", fotos: ["assets/img/produtos/p14", "assets/img/produtos/p14-b"], exemplo: true },
  { id: "p15", nome: "Armação acetato retangular", categoria: "armacoes", linha: "propria", preco: 209, desc: "Armação acetato retangular com acabamento leve, para o dia a dia.", fotos: ["assets/img/produtos/p15", "assets/img/produtos/p15-b"], exemplo: true },
  { id: "p16", nome: "Solar quadrado fumê", categoria: "sol", linha: "propria", preco: 219, desc: "Solar quadrado fumê com acabamento leve, para o dia a dia.", fotos: ["assets/img/produtos/p16", "assets/img/produtos/p16-b"], exemplo: true },
  { id: "p17", nome: "Solar redondo acetato", categoria: "sol", linha: "propria", preco: 229, desc: "Solar redondo acetato com acabamento leve, para o dia a dia.", fotos: ["assets/img/produtos/p17", "assets/img/produtos/p17-b"], exemplo: true },
  { id: "p18", nome: "Armação metal aviador", categoria: "armacoes", linha: "grife", preco: 499, desc: "Armação metal aviador com acabamento leve, para o dia a dia.", fotos: ["assets/img/produtos/p18", "assets/img/produtos/p18-b"], exemplo: true },
  { id: "p19", nome: "Solar gatinho metal", categoria: "sol", linha: "grife", preco: 559, desc: "Solar gatinho metal com acabamento leve, para o dia a dia.", fotos: ["assets/img/produtos/p19", "assets/img/produtos/p19-b"], exemplo: true },
  { id: "p20", nome: "Armação acetato oval", categoria: "armacoes", linha: "grife", preco: 479, desc: "Armação acetato oval com acabamento leve, para o dia a dia.", fotos: ["assets/img/produtos/p20", "assets/img/produtos/p20-b"], exemplo: true }
];

window.AERO_CATEGORIAS = { armacoes: "Armações", sol: "Óculos de sol" };
window.AERO_LINHAS = { propria: "Marca própria", grife: "Grife" };
