// Novena das quartas: o modelo padrão, usado enquanto a Admin não personaliza o modelo "Novena".
// "Dirigente:" e "Todos:" no começo de um parágrafo indicam quem fala.

export const NOVENA_ID = "novena";

const NOVENA_TEXT = `Dirigente: A Vós Mãe e Rainha que em Fátima apareceu a vossos filhos, recorremos com fé, amor e devoção nesta novena! Pedi Mãe a seu Filho Jesus por nossas intenções e especialmente pelas nossas famílias! Dai-nos saúde e paz! Fazei que em todos os corações se fortaleça a confiança no amor de Deus e a fidelidade à Igreja!

Todos: Ave Maria cheia de graça...

Dirigente: Diante de todos os nossos desafios e necessidades queremos lhe colocar ó Virgem de Fátima.

Todos: Maria passa na frente e vai abrindo estradas e abrindo portas e portões, abrindo casas e corações. A Mãe indo na frente, os filhos estão protegidos e seguem seus passos. Ela leva todos os filhos sob sua proteção. Maria passa na frente e resolve aquilo que somos incapazes de resolver. Mãe, cuida de tudo que não está ao nosso alcance. Tu tens poderes para isso. Vai Mãe, vai acalmando, serenando e amansando os corações. Vai acabando com o ódio, rancores, mágoas e maldições. Vai terminando com as dificuldades, tristezas e tentações. Vai tirando teus filhos das perdições. Maria passa na frente e cuida de todos os detalhes, cuida, ajuda e protege a todos os teus filhos. Maria Tu és a Mãe também porteira. Vai abrindo o coração das pessoas e as portas nos caminhos. Maria eu te peço passa na frente e vai conduzindo, levando, ajudando e curando os filhos que precisam de Ti. Ninguém pode dizer que foi decepcionado por Ti, depois de ter chamado ou invocado. Só tu, com o poder de teu filho, pode resolver as coisas difíceis e impossíveis. Amém.

Dirigente: São tantas as nossas necessidades Mãe, e sabemos que em seu coração há espaço para cada um dos teus pobres filhos e por isso a vós recorremos e colocamos nossas intenções: (Um Momento de silêncio)

Oração à Nossa Senhora de Fátima

Todos: Santíssima Virgem, que nos montes de Fátima vos dignastes revelar aos três pastorinhos os tesouros de graças que podemos alcançar, rezando o santo rosário, ajudai-nos a apreciar sempre mais esta santa oração, a fim de que, meditando os mistérios da nossa redenção, alcancemos as graças que insistentemente vos pedimos nesta novena!

Vinde em nosso socorro ó Mãe e salvai todas as almas!

Ó meu bom Jesus, perdoai-nos, livrai-nos do fogo do inferno, levai as almas todas para o céu e socorrei principalmente as que mais precisarem da vossa misericórdia.

Nossa Senhora do Rosário de Fátima, rogai por nós.`;

/** Partes do modelo padrão da novena. */
export const defaultNovena = () => [{
  id: "novena", name: "Novena", heading: "Novena a Nossa Senhora", kind: "fixed", placement: "after-notices", source: "novena", text: NOVENA_TEXT
}];
