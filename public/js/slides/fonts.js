// A quebra de linhas usa sempre as fontes que acompanham o sistema, para o projetor e o celular
// chegarem à mesma divisão de slides em qualquer aparelho. Também já carrega as imagens mais usadas.

const FONTS = [
  '400 20px "LD Inter"', '700 20px "LD Inter"', 'italic 700 20px "LD Inter"',
  '400 20px "LD Carlito"', '700 20px "LD Carlito"', '700 20px "LD Gelasio"'
];

const IMAGES = [
  "logo-branca", "pascom",
  ...["presepio", "formatura", "confissao", "menino", "casa", "vigilia", "alerta", "calendario", "cookie"].map(name => `icons/${name}`)
];

function decode(name) {
  const image = new Image();
  image.src = `/img/${name}.png`;
  return image.decode();
}

/** Resolve quando as fontes estão prontas; nunca rejeita (sem fonte, a tela segue com a substituta). */
export const fontsReady = Promise.all([
  ...FONTS.map(font => document.fonts.load(font)),
  ...IMAGES.map(decode)
]).catch(() => {});
