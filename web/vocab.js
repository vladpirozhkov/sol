const vocab = [
  {
    es: 'querer', ru: 'хотеть',
    ex: 'Quiero un café.', tr: 'Я хочу кофе.',
    forms: ['quiero', 'quieres', 'quiere', 'queremos', 'queréis', 'quieren'],
    accept: ['любить', 'желать'],
    choices: ['мочь', 'иметь', 'хотеть'], correct: 2
  },
  {
    es: 'tener', ru: 'иметь',
    ex: 'Tengo una idea.', tr: 'У меня есть идея.',
    forms: ['tengo', 'tienes', 'tiene', 'tenemos', 'tenéis', 'tienen'],
    accept: ['обладать', 'иметь в наличии', 'иметь у себя'],
    choices: ['иметь', 'делать', 'искать'], correct: 0
  },
  {
    es: 'siempre', ru: 'всегда',
    ex: 'Siempre voy a pie.', tr: 'Я всегда хожу пешком.',
    accept: ['постоянно', 'всё время', 'все время'],
    choices: ['иногда', 'всегда', 'никогда'], correct: 1
  },
  {
    es: 'nunca', ru: 'никогда',
    ex: 'Nunca bebo café.', tr: 'Я никогда не пью кофе.',
    accept: ['ни разу', 'никогда не'],
    choices: ['никогда', 'часто', 'редко'], correct: 0
  },
  {
    es: 'ahora', ru: 'сейчас',
    ex: 'Ahora estoy en casa.', tr: 'Сейчас я дома.',
    accept: ['теперь', 'прямо сейчас', 'в данный момент', 'в настоящий момент'],
    choices: ['вчера', 'завтра', 'сейчас'], correct: 2
  },
  {
    es: 'mañana', ru: 'завтра',
    ex: 'Mañana vamos al cine.', tr: 'Завтра мы идём в кино.',
    accept: ['утро', 'завтрашний день'],
    choices: ['сегодня', 'завтра', 'вчера'], correct: 1
  },
  {
    es: 'ayer', ru: 'вчера',
    ex: 'Ayer hizo sol.', tr: 'Вчера было солнечно.',
    accept: ['вчерашний день'],
    choices: ['вчера', 'позавчера', 'сегодня'], correct: 0
  },
  {
    es: 'hacer', ru: 'делать',
    ex: 'Hago los deberes.', tr: 'Я делаю домашнее задание.',
    forms: ['hago', 'haces', 'hace', 'hacemos', 'hacéis', 'hacen'],
    accept: ['сделать', 'выполнять', 'выполнить', 'создавать', 'изготавливать'],
    choices: ['брать', 'делать', 'жить'], correct: 1
  },
  {
    es: 'poder', ru: 'мочь',
    ex: '¿Puedo entrar?', tr: 'Я могу войти?',
    forms: ['puedo', 'puedes', 'puede', 'podemos', 'podéis', 'pueden'],
    accept: ['смочь', 'быть в состоянии', 'иметь возможность', 'быть способным', 'власть'],
    choices: ['знать', 'понимать', 'мочь'], correct: 2
  },
  {
    es: 'necesitar', ru: 'нуждаться',
    ex: 'Necesito ayuda.', tr: 'Мне нужна помощь.',
    forms: ['necesito', 'necesitas', 'necesita', 'necesitamos', 'necesitáis', 'necesitan'],
    accept: ['нуждаться в', 'испытывать потребность', 'требоваться', 'быть нужным', 'быть необходимым'],
    choices: ['ждать', 'нуждаться', 'помогать'], correct: 1
  },
  {
    es: 'buscar', ru: 'искать',
    ex: 'Busco mis llaves.', tr: 'Я ищу свои ключи.',
    forms: ['busco', 'buscas', 'busca', 'buscamos', 'buscáis', 'buscan'],
    accept: ['поискать', 'разыскивать', 'подбирать'],
    choices: ['находить', 'терять', 'искать'], correct: 2
  },
  {
    es: 'encontrar', ru: 'находить',
    ex: 'No encuentro mi móvil.', tr: 'Я не могу найти свой телефон.',
    forms: ['encuentro', 'encuentras', 'encuentra', 'encontramos', 'encontráis', 'encuentran'],
    accept: ['найти', 'отыскать', 'обнаруживать', 'обнаружить', 'встретить', 'встречать'],
    choices: ['находить', 'искать', 'забывать'], correct: 0
  },
  {
    es: 'antes', ru: 'раньше',
    ex: 'Antes vivía en Madrid.', tr: 'Раньше я жил в Мадриде.',
    accept: ['до', 'ранее', 'прежде', 'до этого', 'перед', 'сначала', 'заранее'],
    choices: ['позже', 'раньше', 'сейчас'], correct: 1
  },
  {
    es: 'después', ru: 'потом',
    ex: 'Después vamos a la playa.', tr: 'Потом мы идём на пляж.',
    accept: ['после', 'после этого', 'затем', 'позже', 'позднее', 'впоследствии', 'дальше'],
    choices: ['потом', 'сначала', 'сразу'], correct: 0
  },
  {
    es: 'lejos', ru: 'далеко',
    ex: '¿Está lejos el metro?', tr: 'До метро далеко?',
    accept: ['вдалеке', 'вдали', 'далёко', 'далековато', 'далеко от'],
    choices: ['здесь', 'рядом', 'далеко'], correct: 2
  },
  {
    es: 'cerca', ru: 'близко',
    ex: 'Vivo cerca del mar.', tr: 'Я живу недалеко от моря.',
    accept: ['недалеко', 'рядом', 'поблизости', 'возле', 'около', 'вблизи', 'неподалёку', 'неподалеку'],
    choices: ['близко', 'далеко', 'напротив'], correct: 0
  },
  {
    es: 'todavía', ru: 'ещё',
    ex: 'Todavía estoy en el tren.', tr: 'Я всё ещё в поезде.',
    accept: ['еще', 'всё ещё', 'все еще', 'всё еще', 'все ещё', 'до сих пор', 'пока', 'по-прежнему'],
    choices: ['уже', 'только что', 'ещё'], correct: 2
  },
  {
    es: 'mucho', ru: 'много',
    ex: 'Leo mucho.', tr: 'Я много читаю.',
    accept: ['очень', 'очень много', 'сильно'],
    choices: ['немного', 'много', 'мало'], correct: 1
  },
  {
    es: 'poco', ru: 'мало',
    ex: 'Duermo poco.', tr: 'Я мало сплю.',
    accept: ['немного', 'немножко', 'маленько', 'чуть-чуть', 'слегка', 'небольшой'],
    choices: ['мало', 'много', 'слишком'], correct: 0
  },
  {
    es: 'aunque', ru: 'хотя',
    ex: 'Salgo aunque llueve.', tr: 'Я выхожу, хотя идёт дождь.',
    accept: ['хоть', 'хоть и', 'хотя и', 'даже если', 'несмотря на то что', 'несмотря на то, что', 'пусть даже'],
    choices: ['потому что', 'хотя', 'поэтому'], correct: 1
  }
];
