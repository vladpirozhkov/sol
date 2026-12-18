const phrases = [
  [
    {"ru":"Доброе утро, Ана!","es":"¡Buenos días, Ana!","extra":["buenas","noches"],"alts":["¡Ana, buenos días!"]},
    {"ru":"До встречи, Пабло!","es":"¡Hasta luego, Pablo!","extra":["mañana","pronto"],"alts":["¡Pablo, hasta luego!"]},
    {"ru":"Как это произносится?","es":"¿Cómo se pronuncia esto?","extra":["qué","escribe"],"alts":["Esto, ¿cómo se pronuncia?"]},
    {"ru":"Как пишется твоя фамилия?","es":"¿Cómo se escribe tu apellido?","extra":["te","nombre"],"alts":["Tu apellido, ¿cómo se escribe?"]},
    {"ru":"Можешь повторить вопрос, пожалуйста?","es":"¿Puedes repetir la pregunta, por favor?","extra":["puedo","el"],"alts":["Por favor, ¿puedes repetir la pregunta?","¿Puedes, por favor, repetir la pregunta?"]},
    {"ru":"Как это сказать по-испански?","es":"¿Cómo se dice esto en español?","extra":["habla","qué"],"alts":["¿Cómo se dice en español esto?","Esto, ¿cómo se dice en español?","En español, ¿cómo se dice esto?"]}
  ],
  [
    {"ru":"Меня зовут Даниэль.","es":"Me llamo Daniel.","extra":["te","llamas"]},
    {"ru":"Мы из Барселоны.","es":"Somos de Barcelona.","extra":["son","en"],"alts":["De Barcelona somos."]},
    {"ru":"Сколько тебе лет?","es":"¿Cuántos años tienes?","extra":["cuántas","tengo"]},
    {"ru":"Моя преподавательница — испанка.","es":"Mi profesora es española.","extra":["está","español"]},
    {"ru":"Моему другу двадцать пять лет.","es":"Mi amigo tiene veinticinco años.","extra":["soy","tienes"],"alts":["Tiene veinticinco años mi amigo."]},
    {"ru":"Меня зовут Сара, и я преподаю английский.","es":"Me llamo Sara y soy profesora de inglés.","extra":["eres","llama"],"alts":["Soy profesora de inglés y me llamo Sara."]}
  ],
  [
    {"ru":"Я говорю на трёх языках.","es":"Hablo tres idiomas.","extra":["hablas","cuatro"]},
    {"ru":"Мы хотим выучить испанский.","es":"Queremos aprender español.","extra":["quieren","aprendemos"]},
    {"ru":"Я учу французский для работы.","es":"Estudio francés por trabajo.","extra":["aprenden","estudia"],"alts":["Por trabajo estudio francés."]},
    {"ru":"Мне нравится испанское кино.","es":"Me gusta el cine español.","extra":["gustan","la"],"alts":["El cine español me gusta."]},
    {"ru":"Я учу немецкий, чтобы поехать в Берлин.","es":"Estudio alemán para viajar a Berlín.","extra":["porque","viajo"],"alts":["Para viajar a Berlín estudio alemán."]},
    {"ru":"Я учу испанский, потому что мне нравится этот язык.","es":"Aprendo español porque me gusta este idioma.","extra":["para","estos"],"alts":["Porque me gusta este idioma, aprendo español."]}
  ],
  [
    {"ru":"Где находится Лима?","es":"¿Dónde está Lima?","extra":["cuándo","están"],"alts":["Lima, ¿dónde está?"]},
    {"ru":"Здесь очень жарко.","es":"Aquí hace mucho calor.","extra":["muy","hacen"],"alts":["Hace mucho calor aquí.","Hace aquí mucho calor."]},
    {"ru":"Куба — это остров.","es":"Cuba es una isla.","extra":["está","un"]},
    {"ru":"Эта река очень длинная.","es":"Este río es muy largo.","extra":["mucho","larga"]},
    {"ru":"В Аргентине много озёр.","es":"En Argentina hay muchos lagos.","extra":["muchas","está"],"alts":["Hay muchos lagos en Argentina.","Hay en Argentina muchos lagos."]},
    {"ru":"Севилья находится на юге Испании.","es":"Sevilla está en el sur de España.","extra":["están","norte"],"alts":["En el sur de España está Sevilla."]}
  ],
  [
    {"ru":"Какую рубашку ты предпочитаешь?","es":"¿Qué camisa prefieres?","extra":["cuánto","prefiero"]},
    {"ru":"Я иду в магазин.","es":"Voy a la tienda.","extra":["vas","al"],"alts":["A la tienda voy."]},
    {"ru":"Сколько стоят эти туфли?","es":"¿Cuánto cuestan estos zapatos?","extra":["cuesta","estas"],"alts":["Estos zapatos, ¿cuánto cuestan?"]},
    {"ru":"Я предпочитаю зелёную рубашку.","es":"Prefiero la camisa verde.","extra":["los","prefieres"]},
    {"ru":"Цена — тридцать евро.","es":"El precio es de treinta euros.","extra":["son","euro"]},
    {"ru":"Мне нужно купить чёрные туфли для работы.","es":"Tengo que comprar unos zapatos negros para trabajar.","extra":["compras","negras"],"alts":["Para trabajar tengo que comprar unos zapatos negros."]}
  ],
  [
    {"ru":"Моя сестра высокая.","es":"Mi hermana es alta.","extra":["alto","soy"]},
    {"ru":"Твои друзья приветливые.","es":"Tus amigos son amables.","extra":["es","amable"]},
    {"ru":"Как зовут твоего брата?","es":"¿Cómo se llama tu hermano?","extra":["te","llamas"],"alts":["Tu hermano, ¿cómo se llama?"]},
    {"ru":"У моей подруги длинные волосы.","es":"Mi amiga tiene el pelo largo.","extra":["tienen","larga"],"alts":["Mi amiga tiene largo el pelo."]},
    {"ru":"Моему отцу нравится классическая музыка.","es":"A mi padre le gusta la música clásica.","extra":["gustan","les"],"alts":["Le gusta la música clásica a mi padre.","La música clásica le gusta a mi padre.","A mi padre la música clásica le gusta.","La música clásica a mi padre le gusta."]},
    {"ru":"Моим сёстрам очень нравятся приключенческие фильмы.","es":"A mis hermanas les gustan mucho las películas de aventuras.","extra":["gusta","le"],"alts":["Les gustan mucho las películas de aventuras a mis hermanas.","Las películas de aventuras les gustan mucho a mis hermanas.","A mis hermanas las películas de aventuras les gustan mucho.","Las películas de aventuras a mis hermanas les gustan mucho."]}
  ],
  [
    {"ru":"Я встаю рано.","es":"Me levanto temprano.","extra":["te","levantas"],"alts":["Temprano me levanto."]},
    {"ru":"Мы завтракаем дома.","es":"Desayunamos en casa.","extra":["desayunáis","fuera"],"alts":["En casa desayunamos."]},
    {"ru":"Ты ложишься спать поздно?","es":"¿Te acuestas tarde?","extra":["me","acuesto"]},
    {"ru":"Я начинаю работать в восемь.","es":"Empiezo a trabajar a las ocho.","extra":["empiezas","la"],"alts":["A las ocho empiezo a trabajar."]},
    {"ru":"По понедельникам я встаю в семь.","es":"Los lunes me levanto a las siete.","extra":["el","levantamos"],"alts":["Me levanto a las siete los lunes.","Me levanto los lunes a las siete.","A las siete me levanto los lunes.","Los lunes a las siete me levanto.","A las siete los lunes me levanto."]},
    {"ru":"После ужина мы читаем немного и ложимся спать.","es":"Después de cenar leemos un poco y nos acostamos.","extra":["me","acuestan"],"alts":["Leemos un poco después de cenar y nos acostamos."]}
  ],
  [
    {"ru":"Счёт, пожалуйста.","es":"La cuenta, por favor.","extra":["el","carta"],"alts":["Por favor, la cuenta."]},
    {"ru":"Я хочу стакан воды.","es":"Quiero un vaso de agua.","extra":["una","quieres"]},
    {"ru":"Принесёте нам хлеба?","es":"¿Nos trae un poco de pan?","extra":["me","traigo"]},
    {"ru":"На закуску мы хотим картофельный омлет.","es":"De entrante queremos una tortilla de patatas.","extra":["quieren","un"],"alts":["Queremos una tortilla de patatas de entrante.","Queremos de entrante una tortilla de patatas."]},
    {"ru":"Мне кофе с молоком, пожалуйста.","es":"¿Me pone un café con leche, por favor?","extra":["nos","sin"],"alts":["Por favor, ¿me pone un café con leche?","¿Me pone, por favor, un café con leche?"]},
    {"ru":"Можете принести нам счёт и две бутылки воды?","es":"¿Nos puede traer la cuenta y dos botellas de agua?","extra":["me","puedo"],"alts":["¿Nos puede traer dos botellas de agua y la cuenta?"]}
  ],
  [
    {"ru":"Мой район тихий.","es":"Mi barrio es tranquilo.","extra":["tranquila","son"]},
    {"ru":"Поверни налево.","es":"Gira a la izquierda.","extra":["derecha","el"]},
    {"ru":"Здесь поблизости есть аптека?","es":"¿Hay una farmacia por aquí?","extra":["un","dónde"],"alts":["¿Por aquí hay una farmacia?","¿Hay por aquí una farmacia?"]},
    {"ru":"Мы живём рядом с рынком.","es":"Vivimos al lado del mercado.","extra":["viven","las"],"alts":["Al lado del mercado vivimos."]},
    {"ru":"На углу поверни направо.","es":"En la esquina gira a la derecha.","extra":["izquierda","giro"],"alts":["Gira a la derecha en la esquina.","Gira en la esquina a la derecha."]},
    {"ru":"Аптека находится между школой и банком.","es":"La farmacia está entre la escuela y el banco.","extra":["están","hay"],"alts":["La farmacia está entre el banco y la escuela.","Entre la escuela y el banco está la farmacia.","Entre el banco y la escuela está la farmacia."]}
  ],
  [
    {"ru":"Я не умею водить машину.","es":"No sé conducir.","extra":["sabemos","sabes"]},
    {"ru":"Ты умеешь играть на гитаре?","es":"¿Sabes tocar la guitarra?","extra":["sabe","el"]},
    {"ru":"Сегодня я не могу водить машину.","es":"Hoy no puedo conducir.","extra":["puedes","mañana"],"alts":["No puedo conducir hoy."]},
    {"ru":"Мы уже пробовали паэлью.","es":"Ya hemos probado la paella.","extra":["han","probar"],"alts":["Hemos probado ya la paella.","Hemos probado la paella ya."]},
    {"ru":"Ты когда-нибудь бывал в Мадриде?","es":"¿Has estado alguna vez en Madrid?","extra":["estar","hemos"],"alts":["¿Alguna vez has estado en Madrid?","¿Has estado en Madrid alguna vez?"]},
    {"ru":"Я никогда не пробовал картофельный омлет в Испании.","es":"Nunca he probado la tortilla de patatas en España.","extra":["has","probar"],"alts":["En España nunca he probado la tortilla de patatas.","Nunca he probado en España la tortilla de patatas."]}
  ]
]
;
