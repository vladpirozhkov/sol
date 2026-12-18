const modules = [
  {
    title: 'En el aula', ru: 'В классе', pages: '10–13',
    goal: 'Научись здороваться, прощаться и задавать вопросы на уроке.',
    tip: 'Чтобы узнать, как сказать слово, спроси «¿Cómo se dice…?». Если нужно узнать написание, спроси «¿Cómo se escribe…?».',
    words: [
      { es: 'hola', ru: 'привет', ex: '¡Hola, Marta! ¿Qué tal?', tr: 'Привет, Марта! Как дела?' },
      { es: 'buenos días', ru: 'доброе утро', ex: '¡Buenos días a todos!', tr: 'Всем доброе утро!' },
      { es: 'hasta luego', ru: 'до встречи', ex: '¡Hasta luego, Ana!', tr: 'До встречи, Ана!' },
      { es: '¿Cómo se dice…?', ru: 'Как сказать…?', ex: '¿Cómo se dice «привет» en español?', tr: 'Как сказать «привет» по-испански?' },
      { es: '¿Puedes repetir?', ru: 'Можешь повторить?', ex: '¿Puedes repetir la frase, por favor?', tr: 'Можешь повторить фразу, пожалуйста?' }
    ],
    quiz: [
      { q: 'Урок окончен. Как попрощаться?', choices: ['¡Buenos días!', '¡Hasta luego!', '¡Hola!'], correct: 1, why: '«¡Hasta luego!» значит «До встречи!».' },
      { q: 'Как попросить повторить фразу?', choices: ['¿Puedes repetir la frase?', '¿Cómo se escribe la frase?', '¿Qué tal?'], correct: 0, why: 'Repetir означает «повторить».' },
      { q: 'Спроси, как пишется имя Лусия.', choices: ['¿Qué tal, Lucía?', '¿Cómo se dice «имя»?', '¿Cómo se escribe «Lucía»?'], correct: 2, why: 'О написании спрашивают с помощью «¿Cómo se escribe…?».' }
    ]
  },
  {
    title: 'Nosotros y nosotras', ru: 'Знакомство', pages: '14–27',
    goal: 'Научись представляться, называть свой возраст и профессию.',
    tip: 'Говоря о возрасте, используй tener. «Tengo veinte años» значит «Мне двадцать лет». Для профессии подойдёт ser, например «Soy profesora».',
    words: [
      { es: 'llamarse', ru: 'зваться', ex: 'Me llamo Clara. ¿Y tú?', tr: 'Меня зовут Клара. А тебя?', forms: ['me llamo', 'te llamas', 'se llama', 'nos llamamos', 'os llamáis', 'se llaman'] },
      { es: 'ser', ru: 'быть', ex: 'Somos de Valencia.', tr: 'Мы из Валенсии.', forms: ['soy', 'eres', 'es', 'somos', 'sois', 'son'] },
      { es: 'tener', ru: 'иметь', ex: 'Mi amigo tiene treinta años.', tr: 'Моему другу тридцать лет.', forms: ['tengo', 'tienes', 'tiene', 'tenemos', 'tenéis', 'tienen'] },
      { es: 'la profesora', ru: 'преподавательница', ex: 'Laura es profesora de música.', tr: 'Лаура преподаёт музыку.' },
      { es: 'española', ru: 'испанка', ex: 'Mi amiga es española.', tr: 'Моя подруга испанка.' }
    ],
    quiz: [
      { q: '¿Cómo te llamas?', choices: ['Tengo veinte años.', 'Soy de Perú.', 'Me llamo Pablo.'], correct: 2, why: '«¿Cómo te llamas?» — «Как тебя зовут?» При ответе используй me llamo.' },
      { q: 'Мне тридцать лет. Yo ___ treinta años.', choices: ['soy', 'tengo', 'tiene'], correct: 1, why: 'Форма tener для yo — tengo.' },
      { q: 'Nosotras ___ de Valencia.', choices: ['somos', 'soy', 'eres'], correct: 0, why: 'Nosotras означает «мы». Подходящая форма ser — somos.' }
    ]
  },
  {
    title: 'Quiero aprender español', ru: 'Зачем учить язык', pages: '28–41',
    goal: 'Научись говорить, какие языки ты учишь и зачем.',
    tip: 'Para перед глаголом указывает на цель (para viajar). Por может назвать причину (por trabajo), а после porque идёт целая фраза (porque me gusta).',
    words: [
      { es: 'aprender', ru: 'учить, осваивать', ex: 'Quiero aprender español.', tr: 'Я хочу выучить испанский.', forms: ['aprendo', 'aprendes', 'aprende', 'aprendemos', 'aprendéis', 'aprenden'] },
      { es: 'hablar', ru: 'говорить', ex: 'Hablo un poco de inglés.', tr: 'Я немного говорю по-английски.', forms: ['hablo', 'hablas', 'habla', 'hablamos', 'habláis', 'hablan'] },
      { es: 'viajar', ru: 'путешествовать', ex: 'Estudio español para viajar.', tr: 'Я учу испанский, чтобы путешествовать.', forms: ['viajo', 'viajas', 'viaja', 'viajamos', 'viajáis', 'viajan'] },
      { es: 'el idioma', ru: 'язык', ex: '¿Qué idiomas hablas?', tr: 'На каких языках ты говоришь?' },
      { es: 'el cine', ru: 'кино', ex: 'Aprendo español porque me gusta el cine español.', tr: 'Я учу испанский, потому что люблю испанское кино.' }
    ],
    quiz: [
      { q: 'Учу язык, чтобы путешествовать. Estudio español ___ viajar.', choices: ['para', 'porque', 'por'], correct: 0, why: 'Цель действия выражается через para и начальную форму глагола.' },
      { q: '¿Qué idiomas ___ tú?', choices: ['hablo', 'hablan', 'hablas'], correct: 2, why: 'С tú у глагола hablar в настоящем времени окончание -as.' },
      { q: 'Выбери артикль. Me gusta ___ cine español.', choices: ['la', 'el', 'los'], correct: 1, why: 'Cine — слово мужского рода в единственном числе. Нужен артикль el.' }
    ]
  },
  {
    title: '¿Dónde está Santiago?', ru: 'Страны и погода', pages: '42–55',
    goal: 'Научись описывать местность, говорить о погоде и находить города на карте.',
    tip: 'Hay сообщает, что где-то есть объект. Está показывает, где он находится. «Hay una isla. La isla está cerca de la costa» — «Здесь есть остров. Он недалеко от берега».',
    words: [
      { es: 'hay', ru: 'есть, имеется', ex: 'En Chile hay muchos volcanes.', tr: 'В Чили много вулканов.' },
      { es: 'estar', ru: 'находиться', ex: 'Santiago está en Chile.', tr: 'Сантьяго находится в Чили.', forms: ['estoy', 'estás', 'está', 'estamos', 'estáis', 'están'] },
      { es: 'la isla', ru: 'остров', ex: 'Mallorca es una isla.', tr: 'Майорка — остров.' },
      { es: 'el río', ru: 'река', ex: 'El río es muy largo.', tr: 'Река очень длинная.' },
      { es: 'hace calor', ru: 'жарко', ex: 'Hoy hace mucho calor en Sevilla.', tr: 'Сегодня в Севилье очень жарко.' }
    ],
    quiz: [
      { q: '¿Dónde ___ Santiago?', choices: ['hay', 'está', 'están'], correct: 1, why: 'Спрашиваем о расположении одного конкретного города. Нужна форма está.' },
      { q: 'В этой стране много рек. En este país ___ muchos ríos.', choices: ['está', 'es', 'hay'], correct: 2, why: 'Сообщаем, что в стране есть реки. Форма hay подходит и для множественного числа.' },
      { q: 'El río es ___ largo.', choices: ['muy', 'mucho', 'muchos'], correct: 0, why: 'Перед прилагательным largo используй muy. Получится «очень длинный».' }
    ]
  },
  {
    title: '¿Cuál prefieres?', ru: 'Покупки и одежда', pages: '56–69',
    goal: 'Научись выбирать одежду, называть цвета и спрашивать цену.',
    tip: 'Tener que с глаголом означает «нужно что-то сделать». «Tengo que ir a la tienda» — «Мне нужно пойти в магазин».',
    words: [
      { es: 'preferir', ru: 'предпочитать', ex: 'Prefiero la camisa azul.', tr: 'Я предпочитаю синюю рубашку.', forms: ['prefiero', 'prefieres', 'prefiere', 'preferimos', 'preferís', 'prefieren'] },
      { es: 'ir', ru: 'идти, ехать', ex: 'Vamos al mercado.', tr: 'Мы идём на рынок.', forms: ['voy', 'vas', 'va', 'vamos', 'vais', 'van'] },
      { es: 'la camisa', ru: 'рубашка', ex: '¿Cuánto cuesta esta camisa?', tr: 'Сколько стоит эта рубашка?' },
      { es: 'los zapatos', ru: 'туфли', ex: 'Necesito unos zapatos negros.', tr: 'Мне нужны чёрные туфли.' },
      { es: 'el precio', ru: 'цена', ex: 'El precio es de quince euros.', tr: 'Цена — пятнадцать евро.' }
    ],
    quiz: [
      { q: 'Как спросить цену рубашки?', choices: ['¿Cuánto cuesta esta camisa?', '¿De qué color es la camisa?', '¿Cuál prefieres?'], correct: 0, why: '«¿Cuánto cuesta?» значит «Сколько стоит?».' },
      { q: 'Yo ___ los zapatos negros.', choices: ['prefiere', 'prefiero', 'preferimos'], correct: 1, why: 'В форме yo у preferir гласная e меняется на ie. Получается prefiero.' },
      { q: 'Мне нужно пойти в магазин. Tengo ___ ir a la tienda.', choices: ['de', 'a', 'que'], correct: 2, why: 'Чтобы сказать «мне нужно пойти», используй tengo que ir.' }
    ]
  },
  {
    title: 'Tus amigos son mis amigos', ru: 'Семья и друзья', pages: '70–83',
    goal: 'Научись описывать близких и рассказывать, что им нравится.',
    tip: 'Глагол gustar согласуется с тем, что нравится. «Me gusta el café» — «Мне нравится кофе». «Me gustan los libros» — «Мне нравятся книги».',
    words: [
      { es: 'la hermana', ru: 'сестра', ex: 'Mi hermana se llama Alba.', tr: 'Мою сестру зовут Альба.' },
      { es: 'alto', ru: 'высокий', ex: 'Mi padre es alto.', tr: 'Мой папа высокий.' },
      { es: 'el pelo', ru: 'волосы', ex: 'Alba tiene el pelo corto.', tr: 'У Альбы короткие волосы.' },
      { es: 'amable', ru: 'приветливый', ex: 'Tu amiga es muy amable.', tr: 'Твоя подруга очень приветливая.' },
      { es: 'gustar', ru: 'нравиться', ex: 'A mi hermana le gusta bailar.', tr: 'Моей сестре нравится танцевать.', forms: ['gusto', 'gustas', 'gusta', 'gustamos', 'gustáis', 'gustan'] }
    ],
    quiz: [
      { q: 'A Luis le ___ los perros.', choices: ['gusta', 'gustas', 'gustan'], correct: 2, why: 'Луису нравятся собаки. Los perros стоит во множественном числе, поэтому нужно gustan.' },
      { q: 'Как сказать «У неё короткие волосы»?', choices: ['Tiene el pelo corto.', 'Tiene el pelo largo.', 'Es muy alta.'], correct: 0, why: 'Pelo — «волосы», corto — «короткий». В испанском el pelo стоит в единственном числе.' },
      { q: 'Моя сестра высокая. Mi hermana es ___.', choices: ['alto', 'alta', 'altas'], correct: 1, why: 'Hermana — женский род, единственное число. Прилагательное получает окончание -a.' }
    ]
  },
  {
    title: 'Día a día', ru: 'Распорядок дня', pages: '84–97',
    goal: 'Научись описывать свой день и называть время.',
    tip: 'У возвратного глагола меняются и местоимение, и окончание. «Me levanto» — «я встаю», «te levantas» — «ты встаёшь».',
    words: [
      { es: 'levantarse', ru: 'вставать', ex: 'Me levanto a las siete.', tr: 'Я встаю в семь.', forms: ['me levanto', 'te levantas', 'se levanta', 'nos levantamos', 'os levantáis', 'se levantan'] },
      { es: 'desayunar', ru: 'завтракать', ex: 'Siempre desayuno en casa.', tr: 'Я всегда завтракаю дома.', forms: ['desayuno', 'desayunas', 'desayuna', 'desayunamos', 'desayunáis', 'desayunan'] },
      { es: 'a las ocho', ru: 'в восемь', ex: 'Empiezo a trabajar a las ocho.', tr: 'Я начинаю работать в восемь.' },
      { es: 'los lunes', ru: 'по понедельникам', ex: 'Los lunes tengo clase de español.', tr: 'По понедельникам у меня урок испанского.' },
      { es: 'acostarse', ru: 'ложиться спать', ex: 'Nos acostamos a las once.', tr: 'Мы ложимся спать в одиннадцать.', forms: ['me acuesto', 'te acuestas', 'se acuesta', 'nos acostamos', 'os acostáis', 'se acuestan'] }
    ],
    quiz: [
      { q: '¿A qué hora ___ levantas tú?', choices: ['me', 'te', 'se'], correct: 1, why: 'С tú используй te. «¿A qué hora te levantas?» — «Во сколько ты встаёшь?»' },
      { q: 'Я завтракаю в восемь. Desayuno ___ ocho.', choices: ['a la', 'por las', 'a las'], correct: 2, why: '«В восемь» — a las ocho. Для одного часа используй единственное число — a la una.' },
      { q: 'Как сказать «по понедельникам»?', choices: ['los lunes', 'el lunes', 'los martes'], correct: 0, why: 'Los lunes обозначает регулярное действие, el lunes — один конкретный понедельник.' }
    ]
  },
  {
    title: '¡A comer!', ru: 'В кафе', pages: '98–111',
    goal: 'Научись делать заказ в кафе и просить счёт.',
    tip: 'В кафе в Испании можно заказать кофе словами «¿Me pone un café?». Чтобы попросить принести счёт, скажи «¿Me trae la cuenta, por favor?».',
    words: [
      { es: 'poner', ru: 'ставить, подавать', ex: '¿Me pone un té, por favor?', tr: 'Мне чай, пожалуйста.', forms: ['pongo', 'pones', 'pone', 'ponemos', 'ponéis', 'ponen'] },
      { es: 'traer', ru: 'приносить', ex: '¿Nos trae un poco de pan?', tr: 'Принесёте нам немного хлеба?', forms: ['traigo', 'traes', 'trae', 'traemos', 'traéis', 'traen'] },
      { es: 'el agua', ru: 'вода', ex: 'Un vaso de agua, por favor.', tr: 'Стакан воды, пожалуйста.' },
      { es: 'la tortilla', ru: 'омлет', ex: 'Para mí, una tortilla de patatas.', tr: 'Мне картофельный омлет.' },
      { es: 'la cuenta', ru: 'счёт', ex: 'La cuenta, por favor.', tr: 'Счёт, пожалуйста.' }
    ],
    quiz: [
      { q: 'Ты хочешь расплатиться. Что сказать?', choices: ['La cuenta, por favor.', 'Un vaso de agua, por favor.', '¿Me pone un café?'], correct: 0, why: 'La cuenta — счёт в кафе или ресторане.' },
      { q: 'Попроси принести хлеб. ¿Nos ___ un poco de pan?', choices: ['traigo', 'trae', 'traemos'], correct: 1, why: 'При вежливом обращении к одному человеку (usted) нужна форма trae.' },
      { q: 'Что принесут по заказу «una tortilla de patatas» в Испании?', choices: ['Чашку чая', 'Стакан воды', 'Картофельный омлет'], correct: 2, why: 'Tortilla de patatas — испанский омлет с картофелем.' }
    ]
  },
  {
    title: 'El barrio ideal', ru: 'В городе', pages: '112–125',
    goal: 'Научись описывать район и объяснять дорогу.',
    tip: 'Al lado de значит «рядом с». Перед el сочетание de el сокращается до del. «Al lado del banco» — «рядом с банком».',
    words: [
      { es: 'el barrio', ru: 'район', ex: 'Mi barrio es tranquilo.', tr: 'Мой район тихий.' },
      { es: 'la farmacia', ru: 'аптека', ex: '¿Hay una farmacia por aquí?', tr: 'Здесь поблизости есть аптека?' },
      { es: 'al lado de', ru: 'рядом с', ex: 'Vivo al lado de la plaza.', tr: 'Я живу рядом с площадью.' },
      { es: 'entre', ru: 'между', ex: 'La farmacia está entre el banco y el hotel.', tr: 'Аптека находится между банком и отелем.' },
      { es: 'girar', ru: 'поворачивать', ex: 'Gira a la derecha en la esquina.', tr: 'На углу поверни направо.', forms: ['giro', 'giras', 'gira', 'giramos', 'giráis', 'giran'] }
    ],
    quiz: [
      { q: 'Музей рядом с банком. El museo está al lado ___ banco.', choices: ['al', 'de el', 'del'], correct: 2, why: 'В сочетании de + el две части сливаются в del.' },
      { q: 'Что значит «Gira a la derecha»?', choices: ['Поверни направо', 'Поверни налево', 'Иди прямо'], correct: 0, why: 'A la derecha — «направо», a la izquierda — «налево».' },
      { q: 'Кафе между аптекой и отелем. El café está ___ la farmacia y el hotel.', choices: ['al lado de', 'entre', 'lejos de'], correct: 1, why: 'Entre … y … обозначает положение между двумя объектами.' }
    ]
  },
  {
    title: '¿Sabes conducir?', ru: 'Опыт и навыки', pages: '126–139',
    goal: 'Научись рассказывать о своих умениях и спрашивать о прошлом опыте.',
    tip: 'Saber с глаголом значит «уметь», poder — «иметь возможность». Об опыте спрашивают в Pretérito perfecto, например «¿Has viajado a Perú?» — «Ты бывал в Перу?»',
    words: [
      { es: 'saber', ru: 'знать, уметь', ex: 'Sé nadar.', tr: 'Я умею плавать.', forms: ['sé', 'sabes', 'sabe', 'sabemos', 'sabéis', 'saben'] },
      { es: 'poder', ru: 'мочь', ex: 'Hoy no puedo salir.', tr: 'Сегодня я не могу выйти.', forms: ['puedo', 'puedes', 'puede', 'podemos', 'podéis', 'pueden'] },
      { es: 'conducir', ru: 'водить машину', ex: '¿Sabes conducir?', tr: 'Ты умеешь водить машину?', forms: ['conduzco', 'conduces', 'conduce', 'conducimos', 'conducís', 'conducen'] },
      { es: 'probar', ru: 'пробовать', ex: 'Ya he probado la paella.', tr: 'Я уже пробовал паэлью.', forms: ['pruebo', 'pruebas', 'prueba', 'probamos', 'probáis', 'prueban'] },
      { es: 'alguna vez', ru: 'когда-нибудь', ex: '¿Has estado alguna vez en Madrid?', tr: 'Ты когда-нибудь был в Мадриде?' }
    ],
    quiz: [
      { q: 'Как спросить, умеет ли друг водить машину?', choices: ['¿Puedes conducir hoy?', '¿Sabes conducir?', '¿Has conducido hoy?'], correct: 1, why: 'Sabes conducir означает «умеешь водить». «¿Puedes conducir hoy?» — «Ты можешь сесть за руль сегодня?»' },
      { q: 'Я уже пробовал паэлью. Ya ___ probado la paella.', choices: ['he', 'has', 'ha'], correct: 0, why: 'В Pretérito perfecto для yo используется he и причастие, например he probado.' },
      { q: '¿Has ___ alguna vez a México?', choices: ['viajar', 'viajas', 'viajado'], correct: 2, why: 'После has нужно причастие. Для viajar это viajado. Вопрос означает «Ты когда-нибудь ездил в Мексику?»' }
    ]
  }
];
