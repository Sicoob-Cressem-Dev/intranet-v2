
interface LoginSlide {
  readonly src: string;
  readonly alt: string;
  readonly eyebrow: string;
  readonly title: string;
  readonly description: string;
}

export const LOGIN_SLIDES = [
  {
    src: "/gptw/sede.png",
    alt: "Equipe da Sede Sicoob Cressem",
    eyebrow: "Sicoob Cressem | Sede",
    title: "Nossa força está nas pessoas.",
    description:
      "Juntos, construímos uma história de cooperação, confiança e conquistas.",
  },
  {
    src: "/gptw/caraguatatuba.jpeg",
    alt: "Equipe Sicoob Cressem de Caraguatatuba",
    eyebrow: "Sicoob Cressem | Caraguatatuba",
    title: "Conexões que nos fortalecem.",
    description:
      "Cada pessoa contribui para uma cooperativa mais forte e unida.",
  },
  {
    src: "/gptw/cruzeiro.jpeg",
    alt: "Equipe Sicoob Cressem de Cruzeiro",
    eyebrow: "Sicoob Cressem | Cruzeiro",
    title: "Crescer é uma conquista coletiva.",
    description:
      "O comprometimento de cada um transforma desafios em realizações.",
  },
  {
    src: "/gptw/jacarei.jpeg",
    alt: "Equipe Sicoob Cressem de Jacareí",
    eyebrow: "Sicoob Cressem | Jacareí",
    title: "Juntos, fazemos a diferença.",
    description:
      "A colaboração e o espírito cooperativo nos levam cada vez mais longe.",
  },
  {
    src: "/gptw/jambeiro.jpeg",
    alt: "Equipe Sicoob Cressem de Jambeiro",
    eyebrow: "Sicoob Cressem | Jambeiro",
    title: "Pessoas que inspiram resultados.",
    description:
      "Cada talento tem um papel essencial na construção do nosso futuro.",
  },
  {
    src: "/gptw/paraibuna.jpeg",
    alt: "Equipe Sicoob Cressem de Paraibuna",
    eyebrow: "Sicoob Cressem | Paraibuna",
    title: "Cooperar é crescer juntos.",
    description:
      "Nossa união transforma pequenas atitudes em grandes conquistas.",
  },
  {
    src: "/gptw/sao-sebastiao.jpeg",
    alt: "Equipe Sicoob Cressem de São Sebastião",
    eyebrow: "Sicoob Cressem | São Sebastião",
    title: "Muitos motivos para celebrar.",
    description:
      "Valorizamos as pessoas que fazem nossa história acontecer todos os dias.",
  },
  {
    src: "/gptw/satelite.jpeg",
    alt: "Equipe Sicoob Cressem do Satélite",
    eyebrow: "Sicoob Cressem | Satélite",
    title: "Nosso maior diferencial é você.",
    description:
      "São as pessoas que tornam nossa cooperativa um lugar especial.",
  },
  {
    src: "/gptw/sfx.jpeg",
    alt: "Equipe Sicoob Cressem de São Francisco Xavier",
    eyebrow: "Sicoob Cressem | São Francisco Xavier",
    title: "O cooperativismo nos conecta.",
    description:
      "Mesmo em lugares diferentes, compartilhamos os mesmos valores.",
  },
  {
    src: "/gptw/tapirai.jpeg",
    alt: "Equipe Sicoob Cressem de Tapiraí",
    eyebrow: "Sicoob Cressem | Tapiraí",
    title: "Cada pessoa faz parte dessa história.",
    description:
      "Reconhecemos a dedicação de quem constrói nossa cooperativa diariamente.",
  },
  {
    src: "/gptw/taubate.jpeg",
    alt: "Equipe Sicoob Cressem de Taubaté",
    eyebrow: "Sicoob Cressem | Taubaté",
    title: "Nosso orgulho é crescer com você.",
    description:
      "Uma trajetória construída com dedicação, parceria e espírito cooperativo.",
  },
] as const satisfies readonly LoginSlide[];

export const LOGIN_SLIDE_INTERVAL_MS = 2000;
