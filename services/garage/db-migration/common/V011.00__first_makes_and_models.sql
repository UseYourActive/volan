-- What people can choose: read from Wikidata (CC0) on 2026-12-31 and sorted by hand, see decision 0003 of this service.
-- A key that is here is never changed, removed or used for something else. A further entry gets a further script.
-- One line is one entry: key|name|number in Wikidata|search names with commas between them. The last two may be empty.
-- [jooq ignore start]
INSERT INTO t_make (make_key, name, search_names, wikidata_id)
SELECT entry[1], entry[2], string_to_array(entry[4], ','), NULLIF(entry[3], '')
FROM (
    SELECT string_to_array(line, '|') AS entry
    FROM string_to_table('
abarth|Abarth|Q26823|Абарт
aixam|Aixam|Q6751|Айксам
alfa-romeo|Alfa Romeo|Q26921|Алфа Ромео,Alfa,Алфа
alpina|Alpina|Q203550|Алпина
alpine|Alpine|Q26944|Алпин
aro|ARO|Q27061|АРО
asia-motors|Asia Motors|Q484849|Азия Моторс,Asia
aston-martin|Aston Martin|Q27074|Астън Мартин
audi|Audi|Q23317|Ауди
austin|Austin|Q781156|Остин
auto-union|Auto Union|Q27152|Ауто Унион
autobianchi|Autobianchi|Q27110|Аутобианки
baic|BAIC|Q33111848|БАИК
barkas|Barkas|Q27158|Баркас
bedford|Bedford|Q507235|Бедфорд
bentley|Bentley|Q27224|Бентли
bertone|Bertone|Q27325|Бертоне
bestune|Bestune|Q830664|Бестюн
bmw|BMW|Q26678|БМВ,Бемве
borgward|Borgward|Q27377|Боргвард
bugatti|Bugatti|Q27401|Бугати
buick|Buick|Q27415|Бюик
byd|BYD|Q27423|БИД,Би Уай Ди
cadillac|Cadillac|Q27436|Кадилак
casalini|Casalini|Q1046770|Казалини
caterham|Caterham|Q838832|Катерам
chatenet|Chatenet||Шатене
chery|Chery|Q591001|Чери
chevrolet|Chevrolet|Q29570|Шевролет
chrysler|Chrysler|Q29610|Крайслер
citroen|Citroën|Q6746|Ситроен
cupra|Cupra|Q8352675|Купра
dacia|Dacia|Q27460|Дачия
daewoo|Daewoo|Q27483|Деу,Дау
daf|DAF|Q27489|ДАФ
daihatsu|Daihatsu|Q27511|Дайхацу
daimler|Daimler|Q27539|Даймлер
datsun|Datsun|Q27543|Датсун
dfsk|DFSK|Q55608782|ДФСК,DFM
dkw|DKW|Q639268|ДКВ
dodge|Dodge|Q27564|Додж
dongfeng|Dongfeng|Q91091520|Донгфенг
donkervoort|Donkervoort|Q27571|Донкерворт
dr|DR|Q474988|ДР
ds|DS|Q16040593|ДиЕс
evo|EVO|Q97171595|ЕВО
ferrari|Ferrari|Q27586|Ферари
fiat|Fiat|Q27597|Фиат
fisker|Fisker|Q1420893|Фискер
ford|Ford|Q44294|Форд
forthing|Forthing|Q111943892|Фортинг
fso|FSO|Q27786|ФСО
gaz|GAZ|Q28616|ГАЗ
geely|Geely|Q739000|Джили
genesis|Genesis|Q21451523|Дженезис
glas|Glas|Q664324|Глас
gmc|GMC|Q28993|Джи Ем Си
goliath|Goliath|Q565128|Голиат
great-wall|Great Wall|Q1117001|Грейт Уол,Great Wall Motor,GWM
hanomag|Hanomag|Q29041|Ханомаг
haval|Haval|Q28223947|Хавал
hillman|Hillman|Q1544816|Хилман
honda|Honda|Q9584|Хонда
hongqi|Hongqi|Q1611731|Хонгчи
hummer|Hummer|Q213487|Хамър
hyundai|Hyundai|Q55931|Хюндай
infiniti|Infiniti|Q29714|Инфинити
innocenti|Innocenti|Q1664128|Иночети
isuzu|Isuzu|Q29803|Исузу
iveco|Iveco|Q29913|Ивеко
izh|Izh|Q384012|Иж
jac|JAC|Q545579|ДЖАК
jaecoo|Jaecoo|Q124255702|Джейку
jaguar|Jaguar|Q30055|Ягуар
jeep|Jeep|Q30113|Джип
jensen|Jensen|Q30348|Дженсън
kgm|KGM|Q221869|КГМ
kia|Kia|Q35349|Киа
lada|Lada|Q35676|Лада,ВАЗ,VAZ,Жигули
lamborghini|Lamborghini|Q35886|Ламборгини
lancia|Lancia|Q35896|Ланча
land-rover|Land Rover|Q35907|Ленд Ровър,Ланд Ровер
ldv|LDV|Q1126555|ЛДВ
leapmotor|Leapmotor|Q99510294|Лийпмотор
levc|LEVC|Q47036698|ЛЕВК
lexus|Lexus|Q35919|Лексус
leyland|Leyland|Q1126617|Лейланд
ligier|Ligier|Q35931|Лижие
lincoln|Lincoln|Q216796|Линкълн
lloyd|Lloyd||Лойд
london-taxi|London Taxi||Лондонско такси
lotus|Lotus|Q35935|Лотус
luaz|LuAZ|Q1635796|ЛуАЗ
lynk-co|Lynk & Co|Q27555283|Линк енд Ко,Lynk and Co
mahindra|Mahindra|Q848059|Махиндра
maserati|Maserati|Q35962|Мазерати
matra|Matra|Q35982|Матра
maxus|Maxus|Q3302845|Максус
maybach|Maybach|Q35989|Майбах
mazda|Mazda|Q35996|Мазда
mclaren|McLaren|Q1351854|Макларън
mercedes-benz|Mercedes-Benz|Q36008|Мерцедес-Бенц,Мерцедес,Mercedes,MB
mercury|Mercury|Q613883|Мъркюри
mg|MG|Q26777796|Ем Джи,МГ
microcar|Microcar|Q2299839|Микрокар
microlino|Microlino||Микролино
mini|Mini|Q116232|Мини
mitsubishi|Mitsubishi|Q36033|Мицубиши
morgan|Morgan|Q1165625|Морган
morris|Morris|Q776997|Морис
moskvich|Moskvich|Q36044|Москвич,Moskvitch,АЗЛК,AZLK
nio|NIO|Q29921278|НИО
nissan|Nissan|Q20165|Нисан
nsu|NSU|Q39898|НСУ
nysa|Nysa|Q136404|Ниса
oldsmobile|Oldsmobile|Q204327|Олдсмобил
oltcit|Oltcit|Q40963|Олтсит
omoda|Omoda|Q118646009|Омода
opel|Opel|Q40966|Опел
ora|Ora|Q97014020|Ора
peugeot|Peugeot|Q6742|Пежо
piaggio|Piaggio|Q841263|Пиаджо
plymouth|Plymouth|Q1124857|Плимут
polestar|Polestar|Q4047174|Поулстар
polski-fiat|Polski Fiat||Полски Фиат
pontiac|Pontiac|Q40990|Понтиак
porsche|Porsche|Q40993|Порше
proton|Proton|Q827306|Протон
puch|Puch|Q259686|Пух
raf|RAF|Q81243|РАФ
ram|Ram|Q165708|Рам
reliant|Reliant|Q644813|Релайънт
renault|Renault|Q6686|Рено
rolls-royce|Rolls-Royce|Q234803|Ролс-Ройс
rover|Rover|Q17017137|Ровър
saab|Saab|Q48957|Сааб
santana|Santana|Q265465|Сантана
seat|SEAT|Q188217|Сеат
seres|Seres|Q43401513|Серес
simca|Simca|Q173357|Симка
singer|Singer|Q2001596|Сингър
skoda|Škoda|Q29637|Шкода
skywell|Skywell||Скайуел
smart|Smart|Q156490|Смарт,MCC
ssangyong|SsangYong|Q221869|СсангЙонг,Санг Йонг
subaru|Subaru|Q172741|Субару
sunbeam|Sunbeam|Q2165627|Сънбийм
suzuki|Suzuki|Q181642|Сузуки
swm|SWM|Q56290373|СВМ
syrena|Syrena||Сирена
talbot|Talbot|Q173151|Талбот
tata|Tata|Q188514|Тата
tatra|Tatra|Q45464|Татра
tazzari|Tazzari|Q1517246|Тацари
tesla|Tesla|Q478214|Тесла
think|Think|Q1359036|Тинк
toyota|Toyota|Q53268|Тойота
trabant|Trabant|Q153681|Трабант
triumph|Triumph|Q1140388|Триумф
tvr|TVR|Q46937|ТВР
uaz|UAZ|Q658242|УАЗ
vauxhall|Vauxhall|Q59187|Воксхол
vinfast|VinFast|Q56660561|ВинФаст
volkswagen|Volkswagen|Q246|Фолксваген,VW,ФВ
volvo|Volvo|Q215293|Волво
voyah|Voyah|Q107121376|Вояж
wartburg|Wartburg|Q59181|Вартбург
westfield|Westfield|Q2095422|Уестфийлд
wey|Wey|Q31842448|Уей
wiesmann|Wiesmann|Q694506|Висман
wolseley|Wolseley|Q530099|Уолсли
xev|XEV||КСЕВ
xpeng|XPeng|Q63035278|Екс Пенг,Сяопън
yugo|Yugo|Q5390662|Юго
zastava|Zastava|Q15770|Застава
zaz|ZAZ|Q71233|ЗАЗ,Запорожец
zeekr|Zeekr|Q106621124|Зикър
zuk|Żuk||Жук
', chr(10)) AS line
    WHERE line <> ''
) AS list
ON CONFLICT DO NOTHING;

-- The key is make/model. One text for each first letter of a make.
INSERT INTO t_model (make_key, model_key, name, search_names, wikidata_id)
SELECT split_part(entry[1], '/', 1), split_part(entry[1], '/', 2), entry[2], string_to_array(entry[4], ','), NULLIF(entry[3], '')
FROM (
    SELECT string_to_array(line, '|') AS entry
    FROM string_to_table(concat('
abarth/124-spider|124 Spider|Q26234047|
abarth/500|500|Q2614496|
abarth/500e|500e|Q124646299|
abarth/595|595||
abarth/600e|600e|Q124743521|
abarth/695|695||
abarth/grande-punto|Grande Punto|Q2292916|Punto Evo
abarth/pulse|Pulse||
aixam/400|400||
aixam/500|500||
aixam/a-741|A.741||
aixam/city|City|Q115121130|
aixam/coupe|Coupé||
aixam/crossline|Crossline||
aixam/crossover|Crossover||
aixam/gto|GTO||
aixam/minauto|Minauto||
aixam/roadline|Roadline||
aixam/scouty|Scouty||
alfa-romeo/145|145|Q1361433|
alfa-romeo/146|146|Q1292503|
alfa-romeo/147|147|Q174366|
alfa-romeo/155|155|Q772561|
alfa-romeo/156|156|Q926738|
alfa-romeo/159|159|Q1610|
alfa-romeo/164|164|Q1124136|
alfa-romeo/166|166|Q1130671|
alfa-romeo/1750|1750|Q796405|
alfa-romeo/2000|2000|Q1887809|
alfa-romeo/2600|2600|Q611019|
alfa-romeo/33|33|Q1362760|
alfa-romeo/4c|4C|Q2469805|
alfa-romeo/6|6||
alfa-romeo/75|75|Q1358831|
alfa-romeo/8c-competizione|8C Competizione|Q622479|
alfa-romeo/90|90|Q1474175|
alfa-romeo/alfasud|Alfasud|Q1360881|
alfa-romeo/alfetta|Alfetta|Q747595|
alfa-romeo/ar6|AR6|Q2834753|
alfa-romeo/arna|Arna|Q1541700|
alfa-romeo/brera|Brera|Q1133424|
alfa-romeo/giulia|Giulia|Q2575932|
alfa-romeo/giulietta|Giulietta|Q719600|
alfa-romeo/gt|GT|Q1130996|
alfa-romeo/gtv|GTV|Q2834758|Alfetta GTV,GTV6
alfa-romeo/junior|Junior|Q124431574|
alfa-romeo/mito|MiTo|Q1137305|
alfa-romeo/montreal|Montreal|Q614521|
alfa-romeo/spider|Spider|Q1477201|
alfa-romeo/sprint|Sprint|Q249483|
alfa-romeo/stelvio|Stelvio|Q4033699|
alfa-romeo/sz|SZ|Q780626|
alfa-romeo/rz|RZ|Q3611012|
alfa-romeo/tonale|Tonale|Q110856516|
alpina/b10|B10|Q2651133|
alpina/b12|B12|Q2651124|
alpina/b3|B3|Q2651136|
alpina/b4|B4|Q25382103|
alpina/b5|B5|Q1691946|
alpina/b6|B6|Q60754060|
alpina/b7|B7|Q2651131|
alpina/b8|B8|Q2651132|
alpina/b9|B9|Q31841465|
alpina/c1|C1||
alpina/c2|C2||
alpina/d10|D10||
alpina/d3|D3|Q1415687|
alpina/d4|D4|Q25382104|
alpina/d5|D5|Q25382110|
alpina/roadster-s|Roadster S|Q25387151|
alpina/xb7|XB7|Q94953436|
alpina/xd3|XD3|Q25382112|
alpina/xd4|XD4|Q51136839|
alpine/a106|A106|Q2065205|
alpine/a108|A108|Q1405138|
alpine/a110|A110|Q741857|
alpine/a290|A290|Q119450866|
alpine/a310|A310|Q1898129|
alpine/a390|A390|Q130538665|
alpine/a610|A610||
alpine/gta|GTA|Q1456630|
aro/10|10|Q3504232|
aro/24|24|Q4347203|240,241,242,243,244
aro/m461|M461|Q4347190|М461
aro/spartana|Spartana||
asia-motors/rocsta|Rocsta|Q461195|
asia-motors/towner|Towner||
asia-motors/topic|Topic||
aston-martin/cygnet|Cygnet|Q1140349|
aston-martin/db4|DB4|Q290857|
aston-martin/db5|DB5|Q749871|
aston-martin/db6|DB6|Q749880|
aston-martin/db7|DB7|Q507385|
aston-martin/db9|DB9|Q749935|
aston-martin/db11|DB11|Q23005955|
aston-martin/db12|DB12|Q118470977|
aston-martin/dbs|DBS|Q181496|
aston-martin/dbx|DBX|Q60964375|
aston-martin/lagonda|Lagonda|Q750005|
aston-martin/one-77|One-77|Q750015|
aston-martin/rapide|Rapide|Q750017|
aston-martin/v8|V8|Q510849|
aston-martin/valhalla|Valhalla|Q61996778|
aston-martin/valkyrie|Valkyrie|Q28402601|
aston-martin/vanquish|Vanquish|Q750019|
aston-martin/vantage|Vantage|Q750039|
aston-martin/virage|Virage|Q750056|
audi/100|100|Q898118|
audi/200|200|Q758720|
audi/50|50|Q649636|
audi/60|60||
audi/80|80|Q389020|
audi/90|90|Q758728|
audi/a1|A1|Q758735|
audi/a2|A2|Q741656|
audi/a3|A3|Q161880|
audi/a4|A4|Q758729|
audi/a4-allroad-quattro|A4 allroad quattro|Q758746|A4 Allroad
audi/a5|A5|Q758752|
audi/a6|A6|Q758718|
audi/a6-allroad-quattro|A6 allroad quattro|Q758806|A6 Allroad,Allroad
audi/a6-e-tron|A6 e-tron|Q106793330|
audi/a7|A7|Q1814381|
audi/a8|A8|Q207341|
audi/cabriolet|Cabriolet|Q209235|
audi/coupe|Coupé||
audi/e-tron|e-tron|Q201894|Q8 e-tron
audi/e-tron-gt|e-tron GT|Q60849683|
audi/q2|Q2|Q22927297|
audi/q3|Q3|Q758768|
audi/q4-e-tron|Q4 e-tron|Q62107422|
audi/q5|Q5|Q758769|
audi/q6-e-tron|Q6 e-tron|Q106620903|
audi/q7|Q7|Q118840|
audi/q8|Q8|Q16687488|
audi/quattro|quattro|Q679103|Ur-quattro
audi/r8|R8|Q758778|
audi/rs2-avant|RS2 Avant|Q730160|RS2
audi/rs3|RS3|Q2120055|
audi/rs4|RS4|Q568870|
audi/rs5|RS5|Q758777|
audi/rs6|RS6|Q738104|
audi/rs7|RS7|Q16039862|
audi/rs-e-tron-gt|RS e-tron GT||
audi/rs-q3|RS Q3|Q16039860|
audi/rs-q8|RS Q8||
audi/s1|S1|Q15784342|
audi/s2|S2|Q275632|
audi/s3|S3|Q3239206|
audi/s4|S4|Q758784|
audi/s5|S5|Q758783|
audi/s6|S6|Q758785|
audi/s7|S7|Q3325038|
audi/s8|S8|Q758789|
audi/sq2|SQ2||
audi/sq5|SQ5|Q25377645|
audi/sq6-e-tron|SQ6 e-tron||
audi/sq7|SQ7|Q23498122|
audi/sq8|SQ8||
audi/super-90|Super 90||
audi/tt|TT|Q531690|
audi/tt-rs|TT RS|Q3413619|
audi/tts|TTS|Q2798432|
audi/v8|V8|Q263434|
austin/1100|1100||
austin/1300|1300||
austin/1800|1800|Q266681|
austin/3-litre|3-Litre|Q781000|
austin/a35|A35|Q781032|
austin/a40|A40|Q781033|
austin/a60-cambridge|A60 Cambridge||Cambridge
austin/allegro|Allegro|Q205596|
austin/ambassador|Ambassador|Q796282|
austin/gipsy|Gipsy|Q781093|
austin/healey-3000|Healey 3000|Q780854|
austin/healey-sprite|Healey Sprite|Q780868|
austin/maestro|Maestro|Q781121|
austin/maxi|Maxi|Q796303|
austin/metro|Metro|Q1071866|
austin/mini|Mini||
austin/montego|Montego|Q781129|
austin/princess|Princess|Q781026|
auto-union/1000|1000|Q784967|
auto-union/audi|Audi|Q574473|
autobianchi/a111|A111|Q786116|
autobianchi/a112|A112|Q569210|
autobianchi/bianchina|Bianchina|Q645098|
autobianchi/primula|Primula|Q786136|
autobianchi/stellina|Stellina|Q786142|
autobianchi/y10|Y10|Q729322|
', '
baic/bj30|BJ30||
baic/bj40|BJ40|Q55604610|
baic/beijing-3|Beijing 3||
baic/beijing-5|Beijing 5||
baic/beijing-7|Beijing 7||
baic/eu5|EU5||
baic/senova-d20|Senova D20||
baic/senova-x35|Senova X35|Q55808188|
baic/senova-x55|Senova X55||
barkas/b-1000|B 1000|Q790475|Б 1000
barkas/v-901-2|V 901/2|Q15682762|
bedford/ca|CA|Q813864|
bedford/cf|CF|Q813863|Blitz
bedford/ha|HA|Q813870|
bedford/midi|Midi|Q14552174|
bedford/rascal|Rascal|Q2623379|
bentley/arnage|Arnage|Q818285|
bentley/azure|Azure|Q818286|
bentley/bentayga|Bentayga|Q19606707|
bentley/brooklands|Brooklands|Q818283|
bentley/continental-gt|Continental GT|Q818306|
bentley/continental-r|Continental R|Q818296|
bentley/continental-t|Continental T||
bentley/eight|Eight|Q2080136|
bentley/flying-spur|Flying Spur|Q6429876|Continental Flying Spur
bentley/mulsanne|Mulsanne|Q818307|
bentley/s-series|S-Series||S1,S2,S3
bentley/t-series|T-Series|Q818313|
bentley/turbo-r|Turbo R|Q818318|
bertone/freeclimber|Freeclimber||
bertone/x1-9|X1/9||
bestune/b70|B70|Q830663|
bestune/t55|T55|Q105713711|
bestune/t77|T77|Q61014972|
bestune/t90|T90|Q119450115|
bestune/t99|T99|Q97166337|
bmw/02-series|02 Series|Q2596771|1502,1602,1802,2002
bmw/1-series|1 Series|Q796395|Серия 1,1er
bmw/1-series-m-coupe|1 Series M Coupé||1M
bmw/2-series|2 Series|Q12062562|Серия 2,2er
bmw/2-series-active-tourer|2 Series Active Tourer|Q16535169|
bmw/2-series-gran-tourer|2 Series Gran Tourer||
bmw/2500|2500||
bmw/2800|2800||
bmw/3-series|3 Series|Q466066|Серия 3,3er,Тройка
bmw/3-series-gran-turismo|3 Series Gran Turismo|Q4311136|3 GT
bmw/3-0|3.0||
bmw/3200-cs|3200 CS|Q268336|
bmw/4-series|4 Series|Q499497|Серия 4,4er
bmw/5-series|5 Series|Q501613|Серия 5,5er,Петица
bmw/5-series-gran-turismo|5 Series Gran Turismo|Q387566|5 GT
bmw/501|501|Q796404|
bmw/502|502|Q2482774|
bmw/503|503|Q796406|
bmw/507|507|Q796414|
bmw/6-series|6 Series|Q796427|Серия 6,6er
bmw/6-series-gran-turismo|6 Series Gran Turismo|Q31270264|6 GT
bmw/600|600|Q720382|
bmw/7-series|7 Series|Q503274|Серия 7,7er,Седмица
bmw/700|700|Q796417|
bmw/8-series|8 Series|Q739844|Серия 8,8er
bmw/1500|1500|Q16060432|
bmw/1600|1600||
bmw/1800|1800|Q2056075|
bmw/2000|2000||
bmw/i3|i3|Q111609573|
bmw/i4|i4|Q50886612|
bmw/i5|i5|Q23021036|
bmw/i7|i7|Q111677072|
bmw/i8|i8|Q796799|
bmw/isetta|Isetta|Q17238973|
bmw/ix|iX|Q86663388|
bmw/ix1|iX1|Q112190791|
bmw/ix2|iX2||
bmw/ix3|iX3|Q97159640|
bmw/m1|M1|Q796574|
bmw/m2|M2|Q31837867|
bmw/m3|M3|Q21036537|
bmw/m4|M4|Q14927963|
bmw/m5|M5|Q796598|
bmw/m6|M6|Q796601|
bmw/m8|M8|Q56342425|
bmw/x1|X1|Q746980|
bmw/x2|X2|Q15947574|
bmw/x3|X3|Q796780|
bmw/x3-m|X3 M||
bmw/x4|X4|Q4836084|
bmw/x4-m|X4 M||
bmw/x5|X5|Q796778|
bmw/x5-m|X5 M||
bmw/x6|X6|Q796781|
bmw/x6-m|X6 M|Q3449476|
bmw/x7|X7|Q12062564|
bmw/xm|XM|Q109967114|
bmw/z1|Z1|Q796774|
bmw/z3|Z3|Q720552|
bmw/z4|Z4|Q796783|
bmw/z8|Z8|Q796803|
borgward/arabella|Arabella||
borgward/bx5|BX5|Q22986515|
borgward/bx7|BX7|Q21004540|
borgward/hansa-1500|Hansa 1500|Q59043|
borgward/isabella|Isabella|Q893584|
borgward/p100|P100|Q893583|
bugatti/chiron|Chiron|Q19947779|
bugatti/divo|Divo|Q56248862|
bugatti/eb110|EB110|Q731408|
bugatti/tourbillon|Tourbillon|Q126789787|
bugatti/veyron|Veyron|Q172610|
buick/century|Century|Q651942|
buick/electra|Electra|Q1002748|
buick/enclave|Enclave|Q24055|
buick/encore|Encore|Q26897869|
buick/lacrosse|LaCrosse|Q498843|
buick/lesabre|LeSabre|Q1002815|
buick/park-avenue|Park Avenue|Q1002838|
buick/regal|Regal|Q1002872|
buick/rendezvous|Rendezvous|Q1002847|
buick/riviera|Riviera|Q1002897|
buick/roadmaster|Roadmaster|Q851651|
buick/skylark|Skylark|Q1810225|
byd/atto-2|Atto 2|Q124415207|
byd/atto-3|Atto 3|Q108894190|
byd/dolphin|Dolphin|Q107400144|
byd/dolphin-surf|Dolphin Surf||
byd/e6|e6|Q728323|
byd/etp3|Etp3||
byd/f3|F3|Q797218|
byd/han|Han|Q98886444|
byd/seal|Seal|Q114414285|
byd/seal-5-dm-i|Seal 5 DM-i||
byd/seal-6-dm-i|Seal 6 DM-i||
byd/seal-u|Seal U|Q122639994|
byd/sealion-5-dm-i|Sealion 5 DM-i||
byd/sealion-7|Sealion 7||
byd/tang|Tang|Q21233121|
byd/ti7|Ti7|Q135556402|
', '
cadillac/allante|Allanté|Q1025155|
cadillac/ats|ATS|Q979003|
cadillac/bls|BLS|Q1025157|
cadillac/brougham|Brougham|Q600329|
cadillac/catera|Catera|Q1025161|
cadillac/cimarron|Cimarron|Q1025166|
cadillac/ct4|CT4|Q65070499|
cadillac/ct5|CT5|Q62381436|
cadillac/ct6|CT6|Q20646992|
cadillac/cts|CTS|Q770733|
cadillac/de-ville|De Ville|Q1025175|
cadillac/dts|DTS|Q221754|
cadillac/eldorado|Eldorado|Q1025182|
cadillac/escalade|Escalade|Q830369|
cadillac/fleetwood|Fleetwood|Q744208|
cadillac/lyriq|Lyriq|Q96417982|
cadillac/optiq|Optiq|Q120998428|
cadillac/seville|Seville|Q1025247|
cadillac/srx|SRX|Q1025220|
cadillac/sts|STS|Q856935|
cadillac/vistiq|Vistiq|Q131196553|
cadillac/xlr|XLR|Q545311|
cadillac/xt4|XT4|Q51284872|
cadillac/xt5|XT5|Q21055461|
cadillac/xt6|XT6|Q60702330|
casalini/m10|M10||
casalini/m12|M12||
casalini/m14|M14||
casalini/m20|M20|Q125885068|
casalini/sulky|Sulky|Q21234140|
casalini/ydea|Ydea|Q136480855|
caterham/21|21||
caterham/seven|Seven|Q2670408|7
chatenet/barooder|Barooder||
chatenet/ch26|CH26||
chatenet/ch28|CH28||
chatenet/ch30|CH30||
chatenet/ch32|CH32||
chatenet/ch46|CH46||
chatenet/media|Media||
chatenet/speedino|Speedino||
chery/a1|A1|Q221892|Kimo
chery/a3|A3|Q1070471|M11
chery/a5|A5|Q1070482|Fora
chery/amulet|Amulet||
chery/arrizo-5|Arrizo 5|Q31837879|
chery/arrizo-8|Arrizo 8|Q113653938|
chery/eastar|Eastar|Q51291333|
chery/indis|IndiS||
chery/qq|QQ|Q589368|
chery/tiggo|Tiggo|Q2068512|Tiggo 3
chery/tiggo-2|Tiggo 2||
chery/tiggo-4|Tiggo 4||
chery/tiggo-5|Tiggo 5|Q28225740|
chery/tiggo-7|Tiggo 7|Q44954423|
chery/tiggo-8|Tiggo 8|Q57737408|
chery/tiggo-9|Tiggo 9|Q117455406|
chery/very|Very||
chevrolet/alero|Alero||
chevrolet/astro|Astro|Q1071036|
chevrolet/avalanche|Avalanche|Q648394|
chevrolet/aveo|Aveo|Q497226|
chevrolet/bel-air|Bel Air|Q1071074|
chevrolet/beretta|Beretta|Q1071042|
chevrolet/blazer|Blazer|Q1071078|
chevrolet/bolt|Bolt|Q19580435|
chevrolet/camaro|Camaro|Q332448|
chevrolet/caprice|Caprice|Q740890|
chevrolet/captiva|Captiva|Q482542|
chevrolet/cavalier|Cavalier|Q632802|
chevrolet/chevelle|Chevelle|Q1071109|
chevrolet/cobalt|Cobalt|Q877345|
chevrolet/colorado|Colorado|Q1071143|
chevrolet/corsica|Corsica|Q1071140|
chevrolet/corvair|Corvair|Q1071151|
chevrolet/corvette|Corvette|Q56166|
chevrolet/cruze|Cruze|Q494073|
chevrolet/el-camino|El Camino|Q1071193|
chevrolet/epica|Epica|Q495422|
chevrolet/equinox|Equinox|Q1071199|
chevrolet/evanda|Evanda|Q494469|
chevrolet/express|Express|Q1071201|
chevrolet/hhr|HHR|Q39632|
chevrolet/impala|Impala|Q5094402|
chevrolet/kalos|Kalos||
chevrolet/lacetti|Lacetti|Q493989|
chevrolet/lanos|Lanos|Q1071213|
chevrolet/lumina|Lumina|Q664833|
chevrolet/malibu|Malibu|Q287723|
chevrolet/matiz|Matiz|Q24283954|
chevrolet/monte-carlo|Monte Carlo|Q594120|
chevrolet/nexia|Nexia||
chevrolet/niva|Niva||Нива
chevrolet/nova|Nova|Q1517511|
chevrolet/nubira|Nubira|Q1071236|
chevrolet/orlando|Orlando|Q31905|
chevrolet/rezzo|Rezzo|Q371349|Tacuma
chevrolet/s-10|S-10|Q1071280|
chevrolet/silverado|Silverado|Q871329|
chevrolet/spark|Spark|Q14515874|
chevrolet/ssr|SSR|Q282151|
chevrolet/suburban|Suburban|Q859501|
chevrolet/tahoe|Tahoe|Q910928|
chevrolet/tracker|Tracker|Q2963114|
chevrolet/trailblazer|TrailBlazer|Q1071321|
chevrolet/trans-sport|Trans Sport||
chevrolet/traverse|Traverse|Q1071327|
chevrolet/trax|Trax|Q1071315|
chevrolet/volt|Volt|Q927395|
chrysler/160|160||
chrysler/180|180|Q1754078|
chrysler/200|200|Q978705|
chrysler/300c|300C|Q390055|300
chrysler/300m|300M|Q617415|
chrysler/aspen|Aspen|Q1088610|
chrysler/concorde|Concorde|Q1088654|
chrysler/crossfire|Crossfire|Q1088689|
chrysler/es|ES||
chrysler/grand-voyager|Grand Voyager|Q21152719|Town & Country
chrysler/gts|GTS||
chrysler/horizon|Horizon|Q1088682|
chrysler/imperial|Imperial|Q1088705|
chrysler/intrepid|Intrepid||
chrysler/lebaron|LeBaron|Q1088714|
chrysler/lhs|LHS|Q1088711|
chrysler/neon|Neon|Q478810|
chrysler/new-yorker|New Yorker|Q1088751|
chrysler/newport|Newport|Q942094|
chrysler/pacifica|Pacifica|Q1088754|
chrysler/prowler|Prowler||
chrysler/pt-cruiser|PT Cruiser|Q1046867|
chrysler/saratoga|Saratoga|Q1088749|
chrysler/sebring|Sebring|Q1088787|
chrysler/stratus|Stratus|Q14906532|Cirrus
chrysler/sunbeam|Sunbeam|Q1088785|
chrysler/valiant|Valiant|Q1088804|
chrysler/vision|Vision||
chrysler/viper|Viper||
chrysler/voyager|Voyager|Q1648917|
citroen/2cv|2CV|Q326015|Патица
citroen/acadiane|Acadiane|Q1836612|
citroen/ami|Ami|Q86733857|
citroen/ax|AX|Q1093538|
citroen/axel|Axel|Q1093531|
citroen/berlingo|Berlingo|Q756741|
citroen/bx|BX|Q939640|
citroen/c-crosser|C-Crosser|Q1093547|
citroen/c-elysee|C-Élysée|Q2974492|
citroen/c-zero|C-Zero|Q3678345|
citroen/c1|C1|Q728076|
citroen/c15|C15|Q1980591|
citroen/c2|C2|Q728314|
citroen/c25|C25|Q255904|
citroen/c3|C3|Q726411|
citroen/c3-aircross|C3 Aircross|Q5122860|
citroen/c3-picasso|C3 Picasso|Q1630402|
citroen/c3-pluriel|C3 Pluriel|Q2140125|
citroen/c35|C35|Q1093561|
citroen/c4|C4|Q643966|
citroen/c4-aircross|C4 Aircross|Q1637418|
citroen/c4-cactus|C4 Cactus|Q2443038|
citroen/c4-picasso|C4 Picasso|Q1141318|C4 SpaceTourer
citroen/c4-x|C4 X|Q112806529|
citroen/c5|C5|Q822665|C5 X
citroen/c5-aircross|C5 Aircross|Q29402168|
citroen/c6|C6|Q1093602|
citroen/c8|C8|Q119859|
citroen/cx|CX|Q1093613|
citroen/ds|DS|Q465966|ДС
citroen/ds3|DS3|Q748426|
citroen/ds4|DS4|Q1065813|
citroen/ds5|DS5||
citroen/dyane|Dyane|Q1093624|
citroen/e-mehari|E-Méhari|Q22950015|
citroen/e-c3|e-C3||
citroen/e-c4|e-C4||
citroen/evasion|Evasion|Q1093635|
citroen/grand-c4-picasso|Grand C4 Picasso||Grand C4 SpaceTourer
citroen/gs|GS|Q543236|
citroen/gsa|GSA||
citroen/id|ID|Q2974508|
citroen/jumper|Jumper|Q1093649|
citroen/jumpy|Jumpy|Q736206|
citroen/ln|LN|Q1093657|
citroen/lna|LNA||
citroen/m35|M35|Q1093661|
citroen/mehari|Méhari|Q627956|
citroen/nemo|Nemo|Q1466803|
citroen/saxo|Saxo|Q938850|
citroen/sm|SM|Q1093694|
citroen/spacetourer|SpaceTourer|Q16040554|
citroen/traction-avant|Traction Avant|Q867560|
citroen/type-h|Type H|Q1093703|H Van
citroen/visa|Visa|Q963533|
citroen/xantia|Xantia|Q840940|
citroen/xm|XM|Q658918|
citroen/xsara|Xsara|Q504633|
citroen/xsara-picasso|Xsara Picasso|Q1093728|
citroen/zx|ZX|Q370785|
cupra/ateca|Ateca|Q56451871|
cupra/born|Born||
cupra/formentor|Formentor|Q65129018|
cupra/leon|Leon|Q86614508|
cupra/raval|Raval||
cupra/tavascan|Tavascan|Q72917395|
cupra/terramar|Terramar|Q112665753|
', '
dacia/1100|1100|Q996776|
dacia/1300|1300|Q1156864|
dacia/1304|1304||Pick-Up
dacia/1310|1310|Q3507004|
dacia/1320|1320|Q3011635|
dacia/1325-liberta|1325 Liberta||1325
dacia/1410|1410|Q11774032|
dacia/2000|2000|Q20680184|
dacia/bigster|Bigster|Q104829401|
dacia/dokker|Dokker|Q933825|
dacia/duster|Duster|Q950506|Дъстър
dacia/jogger|Jogger|Q108328699|
dacia/lodgy|Lodgy|Q1156868|
dacia/logan|Logan|Q668565|Логан,Logan MCV,Logan Van
dacia/lastun|Lăstun|Q597073|500
dacia/nova|Nova|Q634148|SupeRNova
dacia/sandero|Sandero|Q926562|
dacia/sandero-stepway|Sandero Stepway||
dacia/solenza|Solenza|Q1156883|
dacia/spring|Spring|Q85682835|
daewoo/damas|Damas|Q14375674|
daewoo/espero|Espero|Q494447|
daewoo/evanda|Evanda|Q494469|Magnus
daewoo/gentra|Gentra|Q16870430|
daewoo/kalos|Kalos||
daewoo/korando|Korando||
daewoo/lacetti|Lacetti|Q493989|
daewoo/lanos|Lanos|Q482548|
daewoo/leganza|Leganza|Q494486|
daewoo/lublin|Lublin|Q1157112|
daewoo/matiz|Matiz|Q374643|
daewoo/musso|Musso||
daewoo/nexia|Nexia|Q498570|Racer,Cielo
daewoo/nubira|Nubira|Q482830|
daewoo/prince|Prince|Q626621|
daewoo/rexton|Rexton||
daewoo/rezzo|Rezzo|Q371349|Tacuma
daewoo/tico|Tico|Q495402|
daf/33|33|Q1151607|
daf/44|44|Q1151615|
daf/46|46|Q3011841|
daf/55|55|Q595770|
daf/600|600|Q1151620|
daf/66|66|Q1151626|
daf/750|750||
daf/daffodil|Daffodil|Q41535540|31,32,30
daihatsu/applause|Applause|Q945485|
daihatsu/charade|Charade|Q1157553|
daihatsu/charmant|Charmant|Q1157554|
daihatsu/compagno|Compagno|Q1157557|
daihatsu/copen|Copen|Q1149475|
daihatsu/cuore|Cuore|Q1157571|Mira,Domino
daihatsu/feroza|Feroza|Q262713|Sportrak
daihatsu/gran-move|Gran Move|Q1157567|
daihatsu/hijet|Hijet|Q20827058|Extol
daihatsu/materia|Materia||
daihatsu/move|Move|Q1157575|
daihatsu/rocky|Rocky|Q1157577|Fourtrak
daihatsu/sirion|Sirion|Q5209131|
daihatsu/taft|Taft|Q1157579|Wildcat
daihatsu/terios|Terios|Q1131572|
daihatsu/trevis|Trevis|Q580908|
daihatsu/yrv|YRV|Q1157583|
daimler/2-5-v8|2.5 V8|Q623218|
daimler/double-six|Double Six||
daimler/ds420|DS420|Q1157619|
daimler/majestic|Majestic|Q5209443|
daimler/six|Six||
daimler/sovereign|Sovereign|Q4703012|
daimler/sp250|SP250|Q144108|
daimler/super-v8|Super V8||
daimler/v8-250|V8-250||
datsun/240c|240C||
datsun/240z|240Z||
datsun/260c|260C||
datsun/260z|260Z||
datsun/280c|280C||
datsun/280zx|280ZX|Q1973669|
datsun/bluebird|Bluebird|Q1172683|160B,180B,200B
datsun/cherry|Cherry||100A,120A
datsun/laurel|Laurel||200L
datsun/mi-do|mi-DO|Q18330788|
datsun/on-do|on-DO|Q16687622|
datsun/patrol|Patrol||
datsun/stanza|Stanza||
datsun/sunny|Sunny||120Y,140Y
datsun/violet|Violet|Q375074|140J,160J
dfsk/c31|C31||
dfsk/c32|C32||
dfsk/c35|C35||
dfsk/c37|C37|Q55608784|
dfsk/e5|E5||
dfsk/ec31|EC31||
dfsk/ec35|EC35||
dfsk/fengon-5|Fengon 5||
dfsk/fengon-500|Fengon 500||Glory 500
dfsk/fengon-580|Fengon 580||Glory 580
dfsk/fengon-600|Fengon 600||
dfsk/fengon-7|Fengon 7||
dfsk/glory-330|Glory 330||
dfsk/k01|K01||
dfsk/k02|K02||
dfsk/k05|K05||
dfsk/k07|K07||
dfsk/seres-3|Seres 3||
dfsk/v21|V21||
dfsk/v27|V27||
dkw/3-6|3=6|Q1154434|
dkw/auto-union-1000-sp|Auto Union 1000 Sp||
dkw/f102|F102|Q1154407|
dkw/f11|F11|Q1154395|
dkw/f12|F12||
dkw/junior|Junior|Q478786|
dkw/munga|Munga|Q563779|
dkw/schnellaster|Schnellaster|Q1097034|
dodge/aries|Aries|Q1234136|
dodge/avenger|Avenger|Q255946|
dodge/caliber|Caliber|Q672234|
dodge/caravan|Caravan|Q2095648|
dodge/challenger|Challenger|Q428688|
dodge/charger|Charger|Q669856|
dodge/coronet|Coronet|Q1234173|
dodge/dakota|Dakota|Q868945|
dodge/dart|Dart|Q1468221|
dodge/daytona|Daytona|Q1234226|
dodge/diplomat|Diplomat|Q655498|
dodge/durango|Durango|Q973654|
dodge/grand-caravan|Grand Caravan||
dodge/hornet|Hornet|Q113578474|
dodge/intrepid|Intrepid|Q1234245|
dodge/journey|Journey|Q1165880|
dodge/lancer|Lancer|Q952423|
dodge/magnum|Magnum|Q1234289|
dodge/neon|Neon|Q1088717|
dodge/nitro|Nitro|Q1045792|
dodge/omni|Omni|Q1234324|
dodge/polara|Polara|Q1234334|
dodge/ram|Ram|Q1211586|
dodge/ram-van|Ram Van|Q2347295|
dodge/shadow|Shadow|Q932372|
dodge/spirit|Spirit|Q1234381|
dodge/stealth|Stealth|Q88890113|
dodge/stratus|Stratus|Q2093056|
dodge/viper|Viper|Q644430|
dongfeng/box|Box|Q124329352|Nammi 01
dongfeng/huge|Huge||
dongfeng/mage|Mage||
dongfeng/rich-6|Rich 6||
dongfeng/shine|Shine||
dongfeng/t5-evo|T5 EVO||
dongfeng/vigo|Vigo||
donkervoort/d8|D8|Q3036744|
donkervoort/f22|F22||
donkervoort/s7|S7||
donkervoort/s8|S8||
dr/1|1|Q2423521|
dr/2|2|Q56316148|
dr/3|3||
dr/4|4||
dr/5|5||
dr/6|6||
dr/7|7||
dr/f35|F35|Q96337308|
dr/zero|Zero|Q21207407|
ds/3|3|Q59783008|3 Crossback
ds/4|4|Q24200156|N°4
ds/5|5|Q1093620|
ds/7|7|Q28836003|7 Crossback
ds/9|9|Q60853548|
ds/n8|N°8|Q131386530|
', '
evo/3|3|Q107357059|
evo/4|4|Q55523987|
evo/5|5|Q3714869|
evo/6|6|Q44954381|
evo/7|7|Q127604610|
evo/cross-4|Cross 4||
', '
ferrari/12cilindri|12Cilindri|Q125758337|
ferrari/206-dino|206 Dino|Q3743115|
ferrari/208|208||
ferrari/246-dino|246 Dino|Q10352191|
ferrari/250|250|Q1353522|
ferrari/275|275|Q1407637|
ferrari/288-gto|288 GTO|Q176152|
ferrari/296|296|Q107324636|
ferrari/308|308|Q1407659|
ferrari/328|328|Q1407669|
ferrari/330|330|Q773154|
ferrari/348|348|Q428064|
ferrari/360|360|Q117235|
ferrari/365|365|Q1132992|Daytona
ferrari/400|400|Q556329|
ferrari/412|412||
ferrari/456|456|Q900741|
ferrari/458|458|Q276396|
ferrari/488|488|Q18943721|
ferrari/500-superfast|500 Superfast|Q827147|
ferrari/512-bb|512 BB|Q30319903|
ferrari/512-tr|512 TR|Q4357948|
ferrari/550-maranello|550 Maranello||
ferrari/575m-maranello|575M Maranello|Q1249123|
ferrari/599-gtb-fiorano|599 GTB Fiorano|Q385268|599
ferrari/612-scaglietti|612 Scaglietti|Q951004|612
ferrari/812-superfast|812 Superfast|Q28790462|812
ferrari/849-testarossa|849 Testarossa|Q136214701|
ferrari/amalfi|Amalfi|Q136765954|
ferrari/california|California|Q744792|
ferrari/daytona-sp3|Daytona SP3|Q109655897|
ferrari/enzo|Enzo|Q269880|
ferrari/f12berlinetta|F12berlinetta|Q976334|
ferrari/f355|F355|Q1146729|
ferrari/f40|F40|Q463627|
ferrari/f430|F430|Q239793|
ferrari/f50|F50|Q748461|
ferrari/f512-m|F512 M|Q2567842|
ferrari/f8|F8|Q121072170|
ferrari/ff|FF|Q943299|
ferrari/gtc4lusso|GTC4Lusso|Q22673219|
ferrari/laferrari|LaFerrari|Q3069684|
ferrari/mondial|Mondial|Q268935|
ferrari/monza-sp|Monza SP|Q56669338|
ferrari/portofino|Portofino|Q37806207|
ferrari/purosangue|Purosangue|Q108542232|
ferrari/roma|Roma|Q74955156|
ferrari/sf90-stradale|SF90 Stradale|Q64162421|
ferrari/testarossa|Testarossa|Q830375|
fiat/1100|1100|Q1410426|
fiat/1200|1200|Q1410433|
fiat/1300|1300|Q1328423|
fiat/124|124|Q494744|
fiat/124-spider|124 Spider|Q21529621|
fiat/125|125|Q605272|
fiat/126|126|Q933646|
fiat/127|127|Q915927|127 Panorama
fiat/128|128|Q846139|
fiat/130|130|Q1410448|
fiat/131|131|Q121562|
fiat/132|132|Q493069|
fiat/133|133|Q597741|
fiat/1400|1400|Q647590|
fiat/147|147|Q2631264|
fiat/1500|1500|Q976763|
fiat/1800|1800|Q1410468|
fiat/2100|2100|Q3271411|
fiat/2300|2300|Q1410475|
fiat/238|238|Q1410480|
fiat/241|241|Q749666|
fiat/242|242|Q1408882|
fiat/500|500|Q467767|500 Topolino
fiat/500e|500e|Q5861472|
fiat/500l|500L|Q642575|
fiat/500x|500X|Q4038714|
fiat/600|600|Q1125433|
fiat/600-multipla|600 Multipla|Q1054074|
fiat/850|850|Q1360944|
fiat/900|900|Q1410517|
fiat/albea|Albea|Q976058|
fiat/argenta|Argenta|Q1410528|
fiat/barchetta|Barchetta|Q849372|
fiat/brava|Brava|Q1359725|
fiat/bravo|Bravo|Q1132226|
fiat/campagnola|Campagnola|Q1410544|
fiat/cinquecento|Cinquecento|Q923456|
fiat/coupe|Coupé|Q1123868|
fiat/croma|Croma|Q1132608|
fiat/dino|Dino|Q964034|
fiat/doblo|Doblò|Q934197|Добло
fiat/ducato|Ducato|Q1141520|Дукато
fiat/duna|Duna|Q1481464|
fiat/e-doblo|E-Doblò||
fiat/e-ducato|E-Ducato||
fiat/e-scudo|E-Scudo||
fiat/e-ulysse|E-Ulysse||
fiat/elba|Elba|Q7489152|
fiat/fiorino|Fiorino|Q912358|
fiat/freemont|Freemont|Q1575464|
fiat/fullback|Fullback|Q26202613|
fiat/grande-panda|Grande Panda|Q125635072|
fiat/idea|Idea|Q673533|
fiat/linea|Linea|Q864676|
fiat/marea|Marea|Q1361099|
fiat/multipla|Multipla|Q223621|
fiat/palio|Palio|Q525756|
fiat/panda|Panda|Q3744464|Панда
fiat/penny|Penny||
fiat/punto|Punto|Q223864|Пунто,Grande Punto,Punto Evo
fiat/qubo|Qubo|Q1445667|
fiat/regata|Regata|Q1359659|
fiat/ritmo|Ritmo|Q776618|
fiat/scudo|Scudo|Q950982|
fiat/sedici|Sedici|Q369293|
fiat/seicento|Seicento|Q1144404|
fiat/siena|Siena|Q1410639|
fiat/stilo|Stilo|Q1128244|
fiat/strada|Strada|Q2345964|
fiat/talento|Talento|Q3071290|
fiat/tempra|Tempra|Q1132604|
fiat/tipo|Tipo|Q750528|
fiat/ulysse|Ulysse|Q602785|
fiat/uno|Uno|Q741949|Mille
fiat/x1-9|X1/9|Q669666|
fisker/karma|Karma|Q1420902|
fisker/ocean|Ocean|Q96472452|
ford/aerostar|Aerostar|Q1389152|
ford/anglia|Anglia|Q1133667|
ford/b-max|B-Max|Q1436751|
ford/bronco|Bronco|Q534238|
ford/c-max|C-Max|Q914079|Focus C-Max
ford/capri|Capri|Q1140133|
ford/consul|Consul|Q1273342|
ford/corsair|Corsair|Q1436775|
ford/cortina|Cortina|Q205423|
ford/cougar|Cougar|Q637592|
ford/courier|Courier|Q3077083|
ford/crown-victoria|Crown Victoria|Q842010|
ford/e-series|E-Series|Q1436723|Econoline
ford/ecosport|EcoSport|Q338888|
ford/edge|Edge|Q962328|
ford/escape|Escape|Q680524|
ford/escort|Escort|Q504644|
ford/excursion|Excursion|Q1325186|
ford/expedition|Expedition|Q1339764|
ford/explorer|Explorer|Q598084|
ford/f-150|F-150||
ford/f-250|F-250|Q10283411|
ford/f-350|F-350||
ford/fairlane|Fairlane|Q572143|
ford/falcon|Falcon|Q11023856|
ford/fiesta|Fiesta|Q3077171|
ford/flex|Flex|Q660121|
ford/focus|Focus|Q209029|
ford/fusion|Fusion|Q525076|
ford/galaxie|Galaxie|Q686379|
ford/galaxy|Galaxy|Q846346|
ford/granada|Granada|Q494481|
ford/grand-c-max|Grand C-Max|Q56359579|
ford/grand-tourneo-connect|Grand Tourneo Connect||
ford/gt|GT|Q750788|
ford/gt40|GT40|Q291149|
ford/ka|Ka|Q842258|Ka+
ford/kuga|Kuga|Q668293|
ford/maverick|Maverick|Q1278275|
ford/mondeo|Mondeo|Q275747|Мондео
ford/mustang|Mustang|Q183476|Мустанг
ford/mustang-mach-e|Mustang Mach-E|Q75419891|
ford/orion|Orion|Q838533|
ford/p100|P100|Q5467888|
ford/popular|Popular|Q1436960|
ford/prefect|Prefect|Q1002837|
ford/probe|Probe|Q938781|
ford/puma|Puma|Q525684|
ford/ranchero|Ranchero|Q1436973|
ford/ranger|Ranger|Q5467909|
ford/rs200|RS200|Q1349841|
ford/s-max|S-Max|Q737526|
ford/scorpio|Scorpio|Q386201|
ford/sierra|Sierra|Q366912|
ford/streetka|StreetKa|Q1436975|
ford/taunus|Taunus|Q1146705|
ford/taurus|Taurus|Q938795|
ford/tempo|Tempo|Q1436999|
ford/thunderbird|Thunderbird|Q1133834|
ford/torino|Torino|Q1361017|
ford/tourneo|Tourneo|Q3077118|
ford/tourneo-connect|Tourneo Connect|Q2662186|
ford/tourneo-courier|Tourneo Courier||
ford/tourneo-custom|Tourneo Custom||
ford/transit|Transit|Q859639|Транзит
ford/transit-connect|Transit Connect|Q567341|
ford/transit-courier|Transit Courier|Q13569368|
ford/transit-custom|Transit Custom|Q1230848|
ford/windstar|Windstar|Q1437048|
ford/zephyr|Zephyr|Q970283|
ford/zodiac|Zodiac||
forthing/4|4||
forthing/5|5||
forthing/friday|Friday||
forthing/s7|S7||
forthing/sx5|SX5||
forthing/t5-evo|T5 EVO|Q104664676|
forthing/u-tour|U-Tour||
fso/125p|125p||1300,1500
fso/lanos|Lanos||
fso/matiz|Matiz||
fso/polonez|Polonez|Q1389601|Полонез,Caro,Atou,Truck,Atu
fso/syrena|Syrena|Q1578308|
fso/warszawa|Warszawa|Q1462357|Варшава
', '
gaz/12-zim|12 ZIM|Q734612|ЗИМ
gaz/13-chaika|13 Chaika|Q7133282|Чайка,Чайка 13
gaz/14-chaika|14 Chaika|Q4130600|Чайка 14
gaz/21-volga|21 Volga|Q1922450|Волга 21,Volga 21
gaz/22-volga|22 Volga|Q1652411|Волга 22
gaz/24-volga|24 Volga|Q694866|Волга 24,Волга,Volga 24,Volga
gaz/3102-volga|3102 Volga|Q4130609|Волга 3102
gaz/31029-volga|31029 Volga|Q4130610|Волга 31029
gaz/3110-volga|3110 Volga|Q7290047|Волга 3110
gaz/31105-volga|31105 Volga|Q4130617|Волга 31105
gaz/3111-volga|3111 Volga|Q4130616|Волга 3111
gaz/69|69|Q327201|ГАЗка
gaz/gazelle|Gazelle|Q650464|Газела
gaz/gazelle-next|Gazelle Next||
gaz/m20-pobeda|M20 Pobeda|Q694025|Победа,Pobeda
gaz/sobol|Sobol|Q4425899|Соболь,Собол
gaz/volga-siber|Volga Siber|Q578528|Волга Сайбър,Siber
geely/ck|CK|Q1497711|
geely/coolray|Coolray||
geely/ex5|EX5||
geely/ex2|EX2|Q130270729|
geely/emgrand|Emgrand|Q123471583|Emgrand EC7,EC7
geely/fc|FC|Q1387548|
geely/geometry-c|Geometry C||
geely/lc-panda|LC Panda||
geely/mk|MK|Q1013397|
geely/mk-cross|MK Cross||
geely/monjaro|Monjaro|Q117212489|
geely/okavango|Okavango||
geely/starray|Starray||
geely/tugella|Tugella||
genesis/electrified-g80|Electrified G80|Q108597019|
genesis/electrified-gv70|Electrified GV70||
genesis/g70|G70|Q30641367|
genesis/g80|G80|Q21575484|
genesis/g90|G90|Q21706858|
genesis/gv60|GV60|Q108146628|
genesis/gv70|GV70|Q100275450|
genesis/gv80|GV80|Q83111765|
glas/1004|1004|Q1529313|
glas/1300-gt|1300 GT||
glas/1700|1700|Q1529312|
glas/goggomobil|Goggomobil|Q708500|Гогомобил
glas/isar|Isar|Q655193|
gmc/acadia|Acadia|Q936505|
gmc/canyon|Canyon|Q12063229|
gmc/envoy|Envoy|Q1485939|
gmc/hummer-ev|Hummer EV|Q85387520|
gmc/jimmy|Jimmy||
gmc/safari|Safari||
gmc/savana|Savana|Q88892185|
gmc/sierra|Sierra|Q1485946|
gmc/sonoma|Sonoma|Q10287221|
gmc/suburban|Suburban|Q88892278|
gmc/terrain|Terrain|Q1485959|
gmc/vandura|Vandura|Q1233963|
gmc/yukon|Yukon|Q1485965|
goliath/1100|1100|Q3773179|Hansa 1100
goliath/gp-700|GP 700|Q3773180|
great-wall/coolbear|Coolbear|Q1544386|
great-wall/cowry|Cowry|Q3115976|
great-wall/deer|Deer|Q3115980|
great-wall/florid|Florid|Q1544393|
great-wall/hover|Hover|Q1544394|Ховър,Hover CUV,Hover H3,Hover H5
great-wall/hover-h6|Hover H6||
great-wall/hover-m2|Hover M2||
great-wall/hover-m4|Hover M4||M4
great-wall/pegasus|Pegasus|Q31284579|
great-wall/peri|Peri|Q403651|
great-wall/poer|Poer||
great-wall/safe|Safe|Q646623|
great-wall/sailor|Sailor|Q3115979|
great-wall/steed|Steed|Q2354579|Стийд,Wingle,Steed 5,Wingle 5
great-wall/steed-6|Steed 6||
great-wall/voleex-c10|Voleex C10|Q1544387|C10
great-wall/voleex-c20r|Voleex C20R||C20R
great-wall/voleex-c30|Voleex C30|Q40098|C30
great-wall/voleex-c50|Voleex C50|Q5600141|
', '
hanomag/f20|F20||
hanomag/f25|F25||
hanomag/f30|F30||
hanomag/f35|F35||
hanomag/kurier|Kurier|Q1576661|
haval/dargo|Dargo||
haval/f7|F7|Q60807544|
haval/f7x|F7x|Q74035329|
haval/h2|H2|Q28225745|
haval/h5|H5|Q5600133|
haval/h6|H6|Q12064314|
haval/h9|H9|Q44954392|
haval/jolion|Jolion||
haval/m6|M6|Q55393382|
hillman/avenger|Avenger|Q644305|
hillman/hunter|Hunter|Q3785640|
hillman/husky|Husky|Q1468959|
hillman/imp|Imp|Q769139|
hillman/minx|Minx|Q29625928|
hillman/super-minx|Super Minx|Q1986979|
honda/accord|Accord|Q463632|Акорд
honda/acty|Acty|Q654449|
honda/beat|Beat|Q652712|
honda/capa|Capa|Q1550350|
honda/city|City|Q1162891|
honda/civic|Civic|Q216747|Сивик
honda/civic-type-r|Civic Type R|Q748076|
honda/clarity|Clarity|Q56316854|FCX Clarity
honda/concerto|Concerto|Q617558|
honda/cr-v|CR-V|Q255461|
honda/cr-x|CR-X|Q1626553|CR-X del Sol,Del Sol
honda/cr-z|CR-Z|Q1421529|
honda/crosstour|Crosstour|Q9293515|
honda/e|e|Q64151961|
honda/e-ny1|e:Ny1||
honda/element|Element|Q1510174|
honda/elysion|Elysion|Q1626590|
honda/fr-v|FR-V|Q490491|
honda/freed|Freed|Q1499684|
honda/hr-v|HR-V|Q1426415|Vezel
honda/insight|Insight|Q853280|
honda/inspire|Inspire|Q127370|
honda/integra|Integra|Q1426408|
honda/jazz|Jazz|Q1135125|Джаз,Fit
honda/legend|Legend|Q482572|
honda/logo|Logo|Q1310610|
honda/n360|N360|Q655402|
honda/n600|N600||
honda/nsx|NSX|Q748126|
honda/odyssey|Odyssey|Q1626648|
honda/pilot|Pilot|Q3139963|
honda/prelude|Prelude|Q830370|
honda/quintet|Quintet|Q3274716|
honda/ridgeline|Ridgeline|Q1626665|
honda/s2000|S2000|Q913796|
honda/s500|S500|Q1626675|
honda/s600|S600|Q1626672|
honda/s800|S800|Q1626684|
honda/shuttle|Shuttle|Q448991|
honda/stepwgn|Stepwgn|Q1626691|
honda/stream|Stream|Q547675|
honda/super-one|Super-ONE||
honda/today|Today|Q1626704|
honda/z|Z|Q1626766|
honda/zr-v|ZR-V|Q109546578|
hongqi/e-hs9|E-HS9|Q106010973|
hongqi/eh7|EH7|Q130749285|
hongqi/ehs5|EHS5||
hongqi/ehs7|EHS7||
hongqi/h5|H5|Q58336966|
hongqi/h9|H9|Q99513389|
hongqi/hs5|HS5|Q96373142|
hummer/h1|H1|Q1353938|
hummer/h2|H2|Q618590|
hummer/h3|H3|Q930417|
hyundai/accent|Accent|Q482410|Solaris
hyundai/atos|Atos|Q482491|
hyundai/bayon|Bayon|Q102322338|
hyundai/coupe|Coupé|Q482596|Tiburon
hyundai/creta|Creta|Q18683502|
hyundai/elantra|Elantra|Q482530|
hyundai/equus|Equus|Q482701|
hyundai/galloper|Galloper|Q489012|
hyundai/genesis|Genesis|Q482641|
hyundai/genesis-coupe|Genesis Coupé|Q483491|
hyundai/getz|Getz|Q482462|
hyundai/grandeur|Grandeur|Q483860|Azera
hyundai/h-100|H 100|Q488820|Porter
hyundai/h-350|H 350|Q18326533|
hyundai/h-1|H-1|Q483466|Starex,H 200,Satellite
hyundai/i10|i10|Q494384|
hyundai/i20|i20|Q494379|
hyundai/i20-n|i20 N||
hyundai/i30|i30|Q482604|
hyundai/i30-n|i30 N||
hyundai/i40|i40|Q483092|
hyundai/inster|Inster|Q126598301|
hyundai/ioniq|Ioniq|Q22672404|
hyundai/ioniq-3|Ioniq 3|Q135412223|
hyundai/ioniq-5|Ioniq 5|Q99342695|
hyundai/ioniq-6|Ioniq 6|Q112577811|
hyundai/ioniq-9|Ioniq 9|Q131293474|
hyundai/ix20|ix20|Q489212|
hyundai/ix35|ix35|Q1807564|
hyundai/ix55|ix55|Q482488|Veracruz
hyundai/kona|Kona|Q30322680|
hyundai/lantra|Lantra|Q1641686|
hyundai/matrix|Matrix|Q489649|Lavita
hyundai/nexo|Nexo|Q47507581|
hyundai/palisade|Palisade|Q55735991|
hyundai/pony|Pony|Q494724|Excel
hyundai/s-coupe|S-Coupé|Q122064|
hyundai/santa-fe|Santa Fe|Q489852|
hyundai/santa-cruz|Santa Cruz|Q97619529|
hyundai/santamo|Santamo|Q112678551|
hyundai/sonata|Sonata|Q482458|
hyundai/staria|Staria|Q106069882|
hyundai/stellar|Stellar|Q483495|
hyundai/terracan|Terracan|Q482697|
hyundai/trajet|Trajet|Q489044|
hyundai/tucson|Tucson|Q482430|
hyundai/veloster|Veloster|Q178581|
hyundai/venue|Venue|Q62381823|
hyundai/xg|XG|Q20967108|
', '
infiniti/g|G|Q1516321|G20,G35,G37
infiniti/i30|I30|Q20825964|I35
infiniti/j30|J30|Q1662406|
infiniti/q30|Q30|Q19332181|
infiniti/q45|Q45|Q1662409|
infiniti/q50|Q50|Q4999061|
infiniti/q60|Q60|Q1662400|
infiniti/q70|Q70|Q1662407|M,M35,M37,M45
infiniti/qx30|QX30|Q19900946|
infiniti/qx4|QX4|Q15726712|
infiniti/qx50|QX50|Q1629714|EX
infiniti/qx55|QX55|Q105908767|
infiniti/qx60|QX60|Q2970694|JX35
infiniti/qx70|QX70|Q652619|FX
infiniti/qx80|QX80|Q19888560|QX56
innocenti/186-gt|186 GT|Q26265971|
innocenti/c|C||
innocenti/elba|Elba||
innocenti/i4|I4||
innocenti/im3|IM3||
innocenti/koral|Koral||
innocenti/mille|Mille||
innocenti/mini|Mini|Q1664136|90,120,Small
innocenti/spider|Spider||950 Spider
isuzu/ascender|Ascender|Q1674938|
isuzu/axiom|Axiom|Q1674937|
isuzu/bellett|Bellett|Q643608|
isuzu/campo|Campo||
isuzu/d-max|D-Max|Q1674944|
isuzu/faster|Faster|Q1674949|
isuzu/florian|Florian|Q1674954|
isuzu/gemini|Gemini|Q1674962|
isuzu/mu-x|MU-X|Q18559560|
isuzu/midi|Midi|Q1674955|
isuzu/piazza|Piazza|Q1674974|Impulse
isuzu/rodeo|Rodeo|Q1543717|
isuzu/trooper|Trooper|Q689192|
isuzu/vehicross|VehiCROSS|Q978787|
iveco/campagnola|Campagnola||
iveco/daily|Daily|Q740862|Дейли
iveco/massif|Massif|Q1675713|
izh/2125-kombi|2125 Kombi|Q1548916|Комби
izh/2126-oda|2126 Oda|Q1230026|Ода
izh/2715|2715|Q1676137|
izh/2717|2717|Q4198127|
izh/412|412||
izh/27175|27175|Q4198128|
', '
jac/e-js1|e-JS1||
jac/e-js4|e-JS4||
jac/e-s2|e-S2||
jac/j2|J2|Q16040513|
jac/j3|J3|Q12072652|
jac/j4|J4|Q56042358|
jac/j5|J5|Q16040511|
jac/j6|J6|Q25385449|
jac/j7|J7||
jac/js2|JS2||
jac/js3|JS3||
jac/js4|JS4||
jac/js6|JS6||
jac/s2|S2|Q44954504|
jac/s3|S3|Q25385448|
jac/s5|S5|Q16688353|
jac/s7|S7||
jac/sunray|Sunray|Q55126540|
jac/t6|T6||
jac/t8|T8||
jac/t9|T9||
jaecoo/5|5||
jaecoo/7|7|Q118948367|
jaecoo/8|8||
jaguar/240|240||
jaguar/340|340||
jaguar/420|420|Q1678495|
jaguar/420g|420G||
jaguar/e-pace|E-Pace|Q33026750|
jaguar/e-type|E-Type|Q249303|
jaguar/f-pace|F-Pace|Q18972506|
jaguar/f-type|F-Type|Q1678497|
jaguar/i-pace|I-Pace|Q27941336|
jaguar/mark-2|Mark 2|Q1678503|
jaguar/mark-x|Mark X|Q1678520|
jaguar/s-type|S-Type|Q582111|
jaguar/x-type|X-Type|Q475753|
jaguar/xe|XE|Q15939056|
jaguar/xf|XF|Q383827|
jaguar/xj|XJ|Q1142339|XJ6,XJ8,XJ12,XJR
jaguar/xj220|XJ220|Q521044|
jaguar/xjs|XJS|Q554507|
jaguar/xk|XK|Q965952|XK8,XKR
jaguar/xk150|XK150|Q426771|
jeep/avenger|Avenger|Q113740800|
jeep/cherokee|Cherokee|Q2298934|Чероки,Liberty
jeep/cj|CJ|Q1512553|CJ-5,CJ-7
jeep/comanche|Comanche|Q6138797|
jeep/commander|Commander|Q1563979|
jeep/compass|Compass|Q1686208|
jeep/gladiator|Gladiator|Q60756198|
jeep/grand-cherokee|Grand Cherokee|Q1129521|Гранд Чероки
jeep/grand-wagoneer|Grand Wagoneer|Q98990357|
jeep/patriot|Patriot|Q1686221|
jeep/renegade|Renegade|Q15907271|
jeep/wagoneer|Wagoneer|Q823115|
jeep/wrangler|Wrangler|Q1353305|
jensen/541|541|Q1337740|
jensen/cv8|CV8|Q1687443|
jensen/ff|FF|Q1687449|
jensen/gt|GT|Q596426|
jensen/healey|Healey|Q1669551|
jensen/interceptor|Interceptor|Q1687448|
jensen/s-v8|S-V8|Q6179983|
', '
kgm/actyon|Actyon|Q128652586|
kgm/korando|Korando||
kgm/musso|Musso||
kgm/rexton|Rexton||
kgm/tivoli|Tivoli||
kgm/torres|Torres|Q112576798|
kia/avella|Avella|Q4038887|
kia/besta|Besta|Q487038|
kia/cadenza|Cadenza|Q483342|
kia/carens|Carens|Q488191|
kia/carnival|Carnival|Q488173|Карнивал
kia/ceed|Ceed|Q200970|Сийд
kia/cerato|Cerato|Q489832|Forte
kia/clarus|Clarus|Q488997|Credos
kia/concord|Concord|Q626134|
kia/e-niro|e-Niro|Q62098509|
kia/e-soul|e-Soul||
kia/elan|Elan|Q626252|
kia/ev2|EV2|Q132528479|
kia/ev3|EV3|Q125545236|
kia/ev4|EV4|Q124611633|
kia/ev5|EV5|Q117232744|
kia/ev6|EV6|Q105975708|
kia/ev9|EV9|Q110114350|
kia/joice|Joice|Q494474|
kia/k2500|K2500||
kia/k2700|K2700||
kia/k2900|K2900||
kia/k4|K4|Q20444159|
kia/k8|K8|Q104223817|
kia/magentis|Magentis|Q483046|
kia/mohave|Mohave|Q484201|
kia/niro|Niro|Q22754238|
kia/opirus|Opirus|Q494441|
kia/optima|Optima|Q498936|K5
kia/picanto|Picanto|Q494465|Пиканто
kia/potentia|Potentia|Q489019|
kia/pregio|Pregio|Q486966|
kia/pride|Pride|Q169964|
kia/proceed|ProCeed|Q10314280|
kia/pv5|PV5|Q128792344|
kia/quoris|Quoris|Q497198|K9
kia/ray|Ray|Q491490|
kia/retona|Retona|Q491460|
kia/rio|Rio|Q493781|
kia/rocsta|Rocsta||
kia/seltos|Seltos|Q65044174|
kia/sephia|Sephia|Q483037|Mentor
kia/shuma|Shuma|Q490280|
kia/sorento|Sorento|Q489836|Соренто
kia/soul|Soul|Q420780|
kia/spectra|Spectra|Q486890|
kia/sportage|Sportage|Q145527|Спортидж
kia/stinger|Stinger|Q28170697|
kia/stonic|Stonic|Q31208577|
kia/tasman|Tasman|Q125803100|
kia/telluride|Telluride|Q23058524|
kia/venga|Venga|Q488208|
kia/xceed|XCeed|Q65145805|
', '
lada/110|110|Q1434520|
lada/111|111|Q1994729|
lada/112|112|Q1799854|
lada/2101|2101|Q837297|Жигули,Жигули 2101,1200,1300
lada/2102|2102|Q2997152|
lada/2103|2103|Q175938|1500
lada/2104|2104||
lada/2105|2105|Q4101854|
lada/2106|2106|Q2382858|1600
lada/2107|2107|Q1425160|Riva,Nova
lada/aura|Aura||
lada/granta|Granta|Q1574740|Гранта
lada/iskra|Iskra|Q126376020|
lada/kalina|Kalina|Q1146667|Калина
lada/largus|Largus|Q2568|
lada/niva|Niva|Q650591|Нива,2121,Niva Legend,4x4
lada/niva-travel|Niva Travel||
lada/oka|Oka|Q1517152|Ока,1111
lada/priora|Priora|Q2564|Приора
lada/samara|Samara|Q1133879|Самара,2108,2109,21099,2113,2114,2115
lada/vesta|Vesta|Q17376334|Веста
lada/xray|XRAY|Q1651487|
lamborghini/350-gt|350 GT|Q569269|
lamborghini/400-gt|400 GT|Q1140314|
lamborghini/aventador|Aventador|Q318094|
lamborghini/centenario|Centenario|Q22981838|
lamborghini/countach|Countach|Q863812|
lamborghini/diablo|Diablo|Q462223|
lamborghini/espada|Espada|Q127039|
lamborghini/gallardo|Gallardo|Q152917|
lamborghini/huracan|Huracán|Q15396270|
lamborghini/islero|Islero|Q577851|
lamborghini/jalpa|Jalpa|Q870541|
lamborghini/jarama|Jarama|Q1060937|
lamborghini/lm002|LM002|Q1356220|
lamborghini/miura|Miura|Q850536|
lamborghini/murcielago|Murciélago|Q216757|
lamborghini/reventon|Reventón|Q842432|
lamborghini/revuelto|Revuelto|Q117309045|
lamborghini/silhouette|Silhouette|Q1060929|
lamborghini/sian|Sián||
lamborghini/temerario|Temerario|Q126102024|
lamborghini/urraco|Urraco|Q1051787|
lamborghini/urus|Urus|Q3077088|
lancia/2000|2000|Q1740727|
lancia/a112|A112||
lancia/appia|Appia|Q1801826|
lancia/beta|Beta|Q777710|
lancia/dedra|Dedra|Q276832|
lancia/delta|Delta|Q897994|
lancia/flaminia|Flaminia|Q1801853|
lancia/flavia|Flavia|Q944280|
lancia/fulvia|Fulvia|Q174104|
lancia/gamma|Gamma|Q1542937|
lancia/kappa|Kappa|Q337873|
lancia/lybra|Lybra|Q1130692|
lancia/montecarlo|Montecarlo|Q2734243|
lancia/musa|Musa|Q836286|
lancia/phedra|Phedra|Q1127813|
lancia/prisma|Prisma|Q287526|
lancia/stratos|Stratos|Q931380|
lancia/thema|Thema|Q578833|
lancia/thesis|Thesis|Q920836|
lancia/trevi|Trevi|Q2738080|
lancia/voyager|Voyager|Q1801871|
lancia/y10|Y10||
lancia/ypsilon|Ypsilon|Q1801874|Y
lancia/zeta|Zeta|Q1801879|
land-rover/defender|Defender|Q908027|Дефендър
land-rover/discovery|Discovery|Q1140003|Дискавъри
land-rover/discovery-sport|Discovery Sport|Q18111920|
land-rover/freelander|Freelander|Q1130052|Фрийлендър
land-rover/range-rover|Range Rover|Q1134042|Рейндж Ровър
land-rover/range-rover-evoque|Range Rover Evoque|Q642647|Evoque
land-rover/range-rover-sport|Range Rover Sport|Q1165231|
land-rover/range-rover-velar|Range Rover Velar|Q28843797|Velar
land-rover/series|Series||Series I,Series II,Series III
ldv/200|200||
ldv/400|400||
ldv/convoy|Convoy|Q6457537|
ldv/cub|Cub||
ldv/maxus|Maxus|Q1629319|
ldv/pilot|Pilot|Q9164822|
leapmotor/b05|B05|Q136206272|
leapmotor/b10|B10|Q131684664|
leapmotor/c10|C10|Q123248755|
leapmotor/t03|T03|Q99511491|
levc/tx|TX|Q30602085|
levc/vn5|VN5|Q108559456|
lexus/ct|CT|Q1508311|
lexus/es|ES|Q577397|
lexus/gs|GS|Q1045746|
lexus/gx|GX|Q1458281|
lexus/hs|HS|Q1851045|
lexus/is|IS|Q838833|
lexus/is-f|IS F|Q1808616|
lexus/lbx|LBX|Q119104237|
lexus/lc|LC|Q22084860|
lexus/lfa|LFA|Q1341985|
lexus/lm|LM|Q65147581|
lexus/ls|LS|Q1044847|
lexus/lx|LX|Q1509972|
lexus/nx|NX|Q16325434|
lexus/rc|RC|Q15140120|
lexus/rc-f|RC F||
lexus/rx|RX|Q660273|
lexus/rz|RZ|Q110123748|
lexus/sc|SC|Q1077526|
lexus/tx|TX|Q119268467|
lexus/ux|UX|Q50379353|
leyland/mini|Mini||
leyland/p76|P76|Q1822425|
leyland/princess|Princess||
leyland/sherpa|Sherpa|Q14551639|
ligier/ambra|Ambra||
ligier/be-up|Be Up||
ligier/due|Dué||
ligier/ixo|IXO||
ligier/js2|JS2|Q1824740|
ligier/js50|JS50||
ligier/js60|JS60|Q141874348|
ligier/myli|Myli|Q141776781|
ligier/nova|Nova||
ligier/optima|Optima||
ligier/pulse-4|Pulse 4||
ligier/x-pro|X-Pro||
ligier/x-too|X-Too|Q11875760|
lincoln/aviator|Aviator|Q1760333|
lincoln/blackwood|Blackwood|Q1825724|
lincoln/continental|Continental|Q1358633|
lincoln/corsair|Corsair|Q65075518|
lincoln/ls|LS|Q1337514|
lincoln/mark-lt|Mark LT|Q1825781|
lincoln/mark-vii|Mark VII||
lincoln/mark-viii|Mark VIII|Q2561006|
lincoln/mkc|MKC|Q15286546|
lincoln/mks|MKS|Q1535782|
lincoln/mkt|MKT|Q1225861|
lincoln/mkx|MKX|Q1825796|
lincoln/mkz|MKZ|Q1753849|
lincoln/nautilus|Nautilus|Q77973915|
lincoln/navigator|Navigator|Q1425644|
lincoln/town-car|Town Car|Q516413|
lincoln/zephyr|Zephyr||
lloyd/alexander|Alexander|Q1763415|
lloyd/arabella|Arabella|Q1636595|
lloyd/lp-600|LP 600||
london-taxi/fx4|FX4||
london-taxi/tx1|TX1||
london-taxi/txii|TXII||
london-taxi/tx4|TX4||
lotus/2-eleven|2-Eleven|Q644770|
lotus/3-eleven|3-Eleven|Q21028622|
lotus/340r|340R|Q2667461|
lotus/cortina|Cortina|Q3077026|
lotus/eclat|Eclat|Q1871280|
lotus/elan|Elan|Q482514|
lotus/eletre|Eletre|Q111210349|
lotus/elise|Elise|Q1131622|
lotus/elite|Elite|Q1629686|
lotus/emeya|Emeya|Q114257197|
lotus/emira|Emira|Q106639062|
lotus/esprit|Esprit|Q1420047|
lotus/europa|Europa|Q1629659|
lotus/evija|Evija|Q65054542|
lotus/evora|Evora|Q572137|
lotus/excel|Excel|Q2604323|
lotus/exige|Exige|Q1141769|
lotus/seven|Seven|Q1424429|
luaz/1302|1302||
luaz/967|967|Q323194|
luaz/969|969|Q4267696|Волинянка
lynk-co/01|01|Q28223998|
lynk-co/02|02|Q56320937|
lynk-co/08|08|Q117224832|
', '
mahindra/bolero|Bolero||
mahindra/cj|CJ||
mahindra/kuv100|KUV100|Q24890883|
mahindra/quanto|Quanto|Q17084646|
mahindra/scorpio|Scorpio|Q2722862|Goa
mahindra/thar|Thar|Q962700|
mahindra/xuv500|XUV500|Q14153143|
mahindra/xuv700|XUV700|Q108120003|
maserati/3200-gt|3200 GT|Q1322630|
maserati/3500-gt|3500 GT|Q1850430|
maserati/5000-gt|5000 GT|Q1907012|
maserati/biturbo|Biturbo|Q1851695|222,228,420,422,424,425,430
maserati/bora|Bora|Q1857154|
maserati/coupe|Coupé|Q1322659|4200 GT
maserati/ghibli|Ghibli|Q14623301|
maserati/grancabrio|GranCabrio|Q10877486|
maserati/gransport|GranSport|Q646355|
maserati/granturismo|GranTurismo|Q123038|
maserati/grecale|Grecale|Q100881867|
maserati/indy|Indy|Q1767422|
maserati/karif|Karif|Q613488|
maserati/khamsin|Khamsin|Q1851994|
maserati/kyalami|Kyalami|Q1455267|
maserati/levante|Levante|Q80862|
maserati/mc12|MC12|Q389575|
maserati/mc20|MC20|Q85846574|
maserati/merak|Merak|Q1851498|
maserati/mexico|Mexico|Q1907023|
maserati/mistral|Mistral|Q1907028|
maserati/quattroporte|Quattroporte|Q1132565|
maserati/sebring|Sebring|Q1907047|
maserati/shamal|Shamal|Q1528403|
maserati/spyder|Spyder|Q3850764|
matra/530|530|Q1698418|
matra/bagheera|Bagheera|Q1757770|
matra/djet|Djet|Q1908950|
matra/murena|Murena|Q285278|
matra/rancho|Rancho|Q777782|
maxus/deliver-7|Deliver 7||
maxus/deliver-9|Deliver 9||
maxus/e-deliver-3|e-Deliver 3|Q104872187|EV30
maxus/e-deliver-5|e-Deliver 5||
maxus/e-deliver-7|e-Deliver 7||
maxus/e-deliver-9|e-Deliver 9||
maxus/euniq-5|Euniq 5||
maxus/euniq-6|Euniq 6||
maxus/mifa-7|Mifa 7|Q123764783|
maxus/mifa-9|Mifa 9||
maxus/t60|T60|Q55394271|
maxus/t90|T90|Q106638727|
maxus/eterron-9|eTerron 9|Q130333014|
maxus/v80|V80||
maxus/t70|T70||
maybach/57|57|Q1992148|
maybach/62|62|Q600413|
mazda/1000|1000|Q2624278|
mazda/110-s-cosmo-sport|110 S Cosmo Sport|Q40686734|
mazda/1200|1200||
mazda/121|121|Q268800|
mazda/1300|1300||
mazda/1500|1500|Q1656429|
mazda/1800|1800||
mazda/2|2|Q746191|Мазда 2
mazda/2-hybrid|2 Hybrid||
mazda/3|3|Q911466|Мазда 3
mazda/3-mps|3 MPS|Q1475015|
mazda/323|323|Q513292|
mazda/323f|323F|Q3354475|
mazda/5|5|Q913607|Мазда 5
mazda/6|6|Q285958|Мазда 6
mazda/6-mps|6 MPS|Q11771952|
mazda/616|616|Q20204834|
mazda/626|626|Q1542973|
mazda/6e|6e|Q125597665|
mazda/818|818|Q1820023|
mazda/929|929|Q6005605|
mazda/b-series|B-Series|Q2302203|B2000,B2200,B2500,B2600
mazda/bt-50|BT-50|Q1473317|
mazda/cx-3|CX-3|Q18702360|
mazda/cx-30|CX-30|Q61993966|
mazda/cx-5|CX-5|Q1580031|
mazda/cx-50|CX-50|Q109601206|
mazda/cx-60|CX-60|Q111154152|
mazda/cx-6e|CX-6e|Q133919431|
mazda/cx-7|CX-7|Q1140384|
mazda/cx-80|CX-80|Q125503512|
mazda/cx-9|CX-9|Q647131|
mazda/cx-90|CX-90|Q116526635|
mazda/demio|Demio|Q500052|
mazda/e-series|E-Series||E2000,E2200
mazda/mpv|MPV|Q660703|
mazda/mx-3|MX-3|Q1755480|
mazda/mx-30|MX-30|Q72190919|
mazda/mx-5|MX-5|Q127110|Miata
mazda/mx-6|MX-6|Q775121|
mazda/premacy|Premacy|Q1541535|
mazda/rx-2|RX-2|Q1758853|
mazda/rx-3|RX-3|Q1914682|
mazda/rx-4|RX-4|Q1914686|
mazda/rx-5|RX-5|Q697043|
mazda/rx-7|RX-7|Q861634|
mazda/rx-8|RX-8|Q520673|
mazda/tribute|Tribute|Q951813|
mazda/xedos-6|Xedos 6|Q1974845|
mazda/xedos-9|Xedos 9|Q1852384|Millenia
mclaren/540c|540C|Q21028625|
mclaren/570gt|570GT|Q54850424|
mclaren/570s|570S|Q19759816|
mclaren/600lt|600LT|Q55455356|
mclaren/620r|620R|Q77961963|
mclaren/650s|650S|Q15770155|
mclaren/675lt|675LT|Q23979212|
mclaren/720s|720S|Q28913682|
mclaren/750s|750S||
mclaren/765lt|765LT|Q86975679|
mclaren/12c|12C|Q1130427|
mclaren/artura|Artura|Q102562479|
mclaren/elva|Elva|Q75234729|
mclaren/f1|F1|Q849607|
mclaren/gt|GT|Q63968564|
mclaren/gts|GTS||
mclaren/p1|P1|Q6407533|
mclaren/senna|Senna|Q45304944|
mclaren/speedtail|Speedtail|Q57831546|
mclaren/w1|W1|Q130375472|
mercedes-benz/170|170||
mercedes-benz/180|180||
mercedes-benz/190|190|Q656750|190E,190D
mercedes-benz/190-sl|190 SL|Q1511468|
mercedes-benz/200|200||
mercedes-benz/207|207||
mercedes-benz/208|208||
mercedes-benz/209|209||
mercedes-benz/210|210||
mercedes-benz/220|220||
mercedes-benz/230|230||
mercedes-benz/240|240||
mercedes-benz/250|250||
mercedes-benz/260|260||
mercedes-benz/280|280||
mercedes-benz/300|300|Q143134|
mercedes-benz/300-sl|300 SL|Q745023|
mercedes-benz/307|307||
mercedes-benz/308|308||
mercedes-benz/309|309||
mercedes-benz/310|310||
mercedes-benz/319|319||
mercedes-benz/320|320||
mercedes-benz/350|350||
mercedes-benz/380|380|Q631909|
mercedes-benz/400|400||
mercedes-benz/406|406||
mercedes-benz/407|407||
mercedes-benz/408|408||
mercedes-benz/409|409||
mercedes-benz/410|410||
mercedes-benz/420|420||
mercedes-benz/450|450||
mercedes-benz/500|500||
mercedes-benz/560|560||
mercedes-benz/600|600|Q1427838|
mercedes-benz/a-class|A-Class|Q49384|A-Klasse,А класа
mercedes-benz/amg-gt|AMG GT|Q18011551|
mercedes-benz/amg-one|AMG ONE|Q28669404|
mercedes-benz/b-class|B-Class|Q49386|B-Klasse,Б класа
mercedes-benz/c-class|C-Class|Q331694|C-Klasse,Ц класа
mercedes-benz/citan|Citan|Q402409|
mercedes-benz/cl-class|CL-Class|Q911137|CL-Klasse,CL
mercedes-benz/cla-class|CLA-Class|Q2571085|CLA-Klasse,CLA
mercedes-benz/clc-class|CLC-Class|Q621117|CLC-Klasse,CLC
mercedes-benz/cle-class|CLE-Class|Q115805059|CLE-Klasse,CLE
mercedes-benz/clk-class|CLK-Class|Q595857|CLK-Klasse,CLK
mercedes-benz/cls-class|CLS-Class|Q81663|CLS-Klasse,CLS
mercedes-benz/e-class|E-Class|Q324127|E-Klasse,Е класа
mercedes-benz/ecitan|eCitan||
mercedes-benz/eqa|EQA|Q56367800|
mercedes-benz/eqb|EQB|Q86671945|
mercedes-benz/eqc|EQC|Q56319401|
mercedes-benz/eqe|EQE|Q97120015|
mercedes-benz/eqe-suv|EQE SUV|Q114727482|
mercedes-benz/eqs|EQS|Q97120016|
mercedes-benz/eqs-suv|EQS SUV|Q111666705|
mercedes-benz/eqt|EQT|Q107245868|
mercedes-benz/eqv|EQV|Q63036057|
mercedes-benz/esprinter|eSprinter||
mercedes-benz/evito|eVito||
mercedes-benz/g-class|G-Class|Q659251|G-Klasse,Г класа,Гелендваген
mercedes-benz/gl-class|GL-Class|Q1128405|GL-Klasse,GL
mercedes-benz/gla-class|GLA-Class|Q11338233|GLA
mercedes-benz/glb-class|GLB-Class|Q18164886|GLB
mercedes-benz/glc-class|GLC-Class|Q20634916|GLC
mercedes-benz/gle-class|GLE-Class|Q24056154|GLE
mercedes-benz/glk-class|GLK-Class|Q667377|GLK-Klasse,GLK
mercedes-benz/gls-class|GLS-Class|Q63441377|GLS
mercedes-benz/marco-polo|Marco Polo||
mercedes-benz/mb-100|MB 100|Q545603|МБ 100,100 D
mercedes-benz/m-class|M-Class|Q849935|M-Klasse,ML,М класа
mercedes-benz/r-class|R-Class|Q202740|R-Klasse,Р класа
mercedes-benz/s-class|S-Class|Q461469|S-Klasse,С класа
mercedes-benz/sl-class|SL-Class|Q975213|SL-Klasse,SL
mercedes-benz/slc-class|SLC-Class|Q3854879|SLC
mercedes-benz/slk-class|SLK-Class|Q851905|SLK-Klasse,SLK
mercedes-benz/slr-mclaren|SLR McLaren|Q207624|SLR
mercedes-benz/sls-amg|SLS AMG|Q476636|SLS
mercedes-benz/sprinter|Sprinter|Q930495|Спринтер
mercedes-benz/t-class|T-Class|Q111843003|T-Klasse,Т класа
mercedes-benz/v-class|V-Class|Q16320346|V-Klasse,В класа
mercedes-benz/vaneo|Vaneo|Q1273407|
mercedes-benz/viano|Viano|Q124666368|Виано
mercedes-benz/vito|Vito|Q345168|Вито
mercedes-benz/x-class|X-Class|Q27689525|X-Klasse,Х класа
mercury/capri|Capri|Q887416|
mercury/cougar|Cougar|Q764093|
mercury/grand-marquis|Grand Marquis|Q1360787|
mercury/marauder|Marauder|Q763495|
mercury/mariner|Mariner|Q1921549|
mercury/milan|Milan|Q1921553|
mercury/montego|Montego|Q762335|
mercury/monterey|Monterey|Q1385746|
mercury/mountaineer|Mountaineer|Q1432530|
mercury/mystique|Mystique|Q1921560|
mercury/sable|Sable|Q953798|
mercury/topaz|Topaz|Q429018|
mercury/tracer|Tracer|Q821631|
mercury/villager|Villager|Q1806924|
mg/3|3|Q772854|
mg/4|4|Q112964039|4 EV
mg/5|5|Q4043416|
mg/550|550||
mg/6|6|Q1253798|
mg/1100|1100||
mg/1300|1300||
mg/cyberster|Cyberster|Q106551050|
mg/ehs|EHS||
mg/f|F|Q1816606|
mg/hs|HS|Q57738031|
mg/im5|IM5||
mg/im6|IM6||
mg/maestro|Maestro||
mg/magnette|Magnette|Q1468987|
mg/marvel-r|Marvel R||
mg/metro|Metro||
mg/mga|MGA|Q1881419|
mg/mgb|MGB|Q1538551|
mg/mgc|MGC||
mg/midget|Midget|Q1881468|
mg/montego|Montego||
mg/rv8|RV8|Q11231465|
mg/s5-ev|S5 EV|Q129744439|
mg/s6-ev|S6 EV||
mg/tf|TF|Q61866988|
mg/x-power-sv|X-Power SV|Q1881472|
mg/zr|ZR|Q1476139|
mg/zs|ZS|Q30635583|
mg/zs-ev|ZS EV|Q71140662|
mg/zt|ZT|Q41859|
microcar/cargo|Cargo||
microcar/due|Dué||
microcar/f8c|F8C||
microcar/flex|Flex||
microcar/lyra|Lyra||
microcar/m-go|M.Go||
microcar/mc1|MC1||
microcar/mc2|MC2||
microcar/virgo|Virgo||
microlino/lite|Lite||
microlino/microlino|Microlino||
mini/aceman|Aceman|Q125598922|
mini/clubman|Clubman|Q2342984|
mini/clubvan|Clubvan||
mini/countryman|Countryman|Q1578941|
mini/coupe|Coupé|Q3858405|
mini/hatch|Hatch|Q11781425|One,Cooper,Cooper S,Cabrio,JCW,John Cooper Works
mini/mini|Mini|Q36024|
mini/moke|Moke|Q927952|
mini/paceman|Paceman|Q977805|
mini/roadster|Roadster||
mitsubishi/3000-gt|3000 GT|Q767310|GTO
mitsubishi/380|380|Q1477176|
mitsubishi/asx|ASX|Q16735809|Outlander Sport
mitsubishi/attrage|Attrage|Q15620089|
mitsubishi/canter|Canter||
mitsubishi/carisma|Carisma|Q1327305|
mitsubishi/celeste|Celeste|Q2603343|
mitsubishi/colt|Colt|Q934776|
mitsubishi/cordia|Cordia|Q1939842|
mitsubishi/delica|Delica|Q14552308|
mitsubishi/eclipse|Eclipse|Q859314|
mitsubishi/eclipse-cross|Eclipse Cross|Q28956871|
mitsubishi/endeavor|Endeavor|Q603079|
mitsubishi/fto|FTO|Q1786235|
mitsubishi/galant|Galant|Q826737|Legnum
mitsubishi/galloper|Galloper||
mitsubishi/grandis|Grandis|Q1140239|
mitsubishi/i|i|Q608524|
mitsubishi/i-miev|i-MiEV|Q1129816|
mitsubishi/l200|L200|Q579798|Л200,Triton
mitsubishi/l300|L300||
mitsubishi/l400|L400||
mitsubishi/lancer|Lancer|Q272268|Лансер
mitsubishi/lancer-evolution|Lancer Evolution|Q44591|Lancer Evo
mitsubishi/minica|Minica|Q1756887|
mitsubishi/outlander|Outlander|Q1044544|
mitsubishi/pajero|Pajero|Q374755|Паджеро,Shogun,Montero
mitsubishi/pajero-pinin|Pajero Pinin|Q31143|
mitsubishi/pajero-sport|Pajero Sport|Q911859|Challenger
mitsubishi/santamo|Santamo||
mitsubishi/sapporo|Sapporo|Q14912902|
mitsubishi/sigma|Sigma|Q1780324|Diamante
mitsubishi/space-gear|Space Gear|Q497884|
mitsubishi/space-runner|Space Runner|Q14552535|RVR
mitsubishi/space-star|Space Star|Q174496|Mirage
mitsubishi/space-wagon|Space Wagon|Q482832|Chariot
mitsubishi/starion|Starion|Q1531303|
mitsubishi/tredia|Tredia|Q1759767|
morgan/3-wheeler|3 Wheeler|Q4044528|
morgan/4-4|4/4|Q3083237|
morgan/aero-8|Aero 8|Q517678|
morgan/aeromax|Aeromax|Q13586515|
morgan/plus-4|Plus 4|Q6911571|Plus Four
morgan/plus-8|Plus 8|Q2461750|
morgan/plus-six|Plus Six|Q62823330|
morgan/roadster|Roadster|Q2249079|
morgan/super-3|Super 3|Q111011903|
morgan/supersport|Supersport|Q133272534|
morris/1100|1100|Q142222486|
morris/1300|1300||
morris/1800|1800||
morris/ital|Ital|Q1481990|
morris/ju-250|JU 250|Q1416515|
morris/marina|Marina|Q1948528|
morris/mini|Mini||
morris/minor|Minor|Q1548674|
morris/oxford|Oxford|Q772742|
moskvich/2137|2137|Q7224118|
moskvich/2138|2138|Q12038717|
moskvich/2140|2140|Q2630547|
moskvich/2141|2141|Q1424423|Алеко,Aleko,Святогор,Svyatogor
moskvich/2335|2335|Q608721|
moskvich/3|3|Q115595901|Москвич 3
moskvich/3e|3e||
moskvich/402|402|Q2493713|
moskvich/403|403|Q2385422|
moskvich/407|407|Q3502419|
moskvich/408|408|Q283500|
moskvich/410|410|Q2995342|
moskvich/412|412|Q610257|
moskvich/423|423|Q3325920|
moskvich/426|426|Q13424727|
moskvich/427|427|Q4303797|
moskvich/430|430||
moskvich/434|434||
moskvich/6|6|Q117450274|
moskvich/8|8|Q135642307|
', '
nio/ec6|EC6|Q85787550|
nio/ec7|EC7|Q116275194|
nio/el6|EL6|Q60767831|ES6
nio/el7|EL7||ES7
nio/el8|EL8|Q55624472|ES8
nio/et5|ET5|Q110184725|
nio/et7|ET7|Q104804897|
nio/firefly|Firefly||
nissan/100nx|100NX|Q1757442|
nissan/200sx|200SX|Q1480095|Silvia,180SX,240SX
nissan/280zx|280ZX||
nissan/300zx|300ZX|Q13218302|
nissan/350z|350Z|Q269036|
nissan/370z|370Z|Q936668|
nissan/almera|Almera|Q1141759|
nissan/almera-tino|Almera Tino|Q2092725|
nissan/altima|Altima|Q636791|
nissan/ariya|Ariya|Q86674790|
nissan/armada|Armada|Q611158|
nissan/atleon|Atleon|Q1478861|
nissan/bluebird|Bluebird|Q1324018|
nissan/cabstar|Cabstar|Q10801450|
nissan/cedric|Cedric|Q1468193|
nissan/cherry|Cherry|Q1476157|
nissan/cube|Cube|Q1165443|
nissan/e-nv200|e-NV200|Q18397951|
nissan/elgrand|Elgrand|Q956356|
nissan/evalia|Evalia|Q14551641|
nissan/figaro|Figaro|Q1193794|
nissan/gt-r|GT-R|Q499109|
nissan/interstar|Interstar|Q1993688|
nissan/juke|Juke|Q1415815|Джук
nissan/kicks|Kicks|Q26186522|
nissan/kubistar|Kubistar|Q667043|
nissan/laurel|Laurel|Q1810996|
nissan/leaf|Leaf|Q911323|
nissan/maxima|Maxima|Q377287|
nissan/micra|Micra|Q738470|Микра
nissan/murano|Murano|Q1278086|
nissan/navara|Navara|Q1465915|Навара,Frontier
nissan/note|Note|Q776328|
nissan/nv200|NV200|Q1394779|
nissan/nv250|NV250|Q65132482|
nissan/nv300|NV300|Q15992474|
nissan/nv400|NV400|Q267776|
nissan/pathfinder|Pathfinder|Q1419007|
nissan/patrol|Patrol|Q1141487|Патрол
nissan/pick-up|Pick-up||King Cab
nissan/pixo|Pixo|Q1993805|
nissan/prairie|Prairie|Q669213|
nissan/primastar|Primastar|Q1412098|
nissan/primera|Primera|Q824588|Примера
nissan/pulsar|Pulsar|Q1993801|
nissan/qashqai|Qashqai|Q926124|Кашкай
nissan/qashqai-plus2|Qashqai+2||
nissan/quest|Quest|Q1430887|
nissan/rogue|Rogue|Q1993846|
nissan/sentra|Sentra|Q719974|
nissan/serena|Serena|Q934829|
nissan/skyline|Skyline|Q643635|
nissan/stagea|Stagea|Q1783568|
nissan/stanza|Stanza|Q1993858|
nissan/sunny|Sunny|Q1132451|
nissan/teana|Teana|Q1068935|
nissan/terrano|Terrano|Q452035|Terrano II
nissan/tiida|Tiida|Q530013|
nissan/titan|Titan|Q1820396|
nissan/townstar|Townstar|Q108733299|
nissan/trade|Trade|Q1993842|
nissan/urvan|Urvan||
nissan/vanette|Vanette|Q1814517|Cargo
nissan/x-trail|X-Trail|Q1135638|
nissan/xterra|Xterra|Q1809938|
nsu/1000|1000|Q2646848|Prinz 1000
nsu/110|110|Q1270424|
nsu/1200|1200||
nsu/prinz|Prinz|Q1755807|
nsu/ro-80|Ro 80|Q692348|
nsu/spider|Spider|Q373921|
nsu/sport-prinz|Sport Prinz|Q15056394|
nsu/tt|TT|Q15110420|
nsu/tts|TTS||
nysa/501|501||
nysa/521|521||
nysa/522|522||
', '
oldsmobile/442|442|Q2018821|
oldsmobile/88|88|Q1816582|
oldsmobile/98|98|Q1848136|
oldsmobile/achieva|Achieva|Q932527|
oldsmobile/alero|Alero|Q964261|
oldsmobile/aurora|Aurora|Q2018846|
oldsmobile/bravada|Bravada|Q2018849|
oldsmobile/cutlass|Cutlass|Q1379348|
oldsmobile/cutlass-ciera|Cutlass Ciera|Q533618|
oldsmobile/cutlass-supreme|Cutlass Supreme|Q2018871|
oldsmobile/intrigue|Intrigue|Q1713753|
oldsmobile/silhouette|Silhouette|Q962634|
oldsmobile/toronado|Toronado|Q1537791|
oltcit/club|Club|Q1093531|
oltcit/special|Special||
omoda/3|3||
omoda/4|4|Q134464274|
omoda/5|5||
omoda/7|7|Q125759317|
omoda/9|9||
omoda/e5|E5||
opel/adam|Adam|Q1264219|
opel/admiral|Admiral|Q657450|
opel/agila|Agila|Q774971|
opel/ampera|Ampera|Q1634551|
opel/ampera-e|Ampera-e||
opel/antara|Antara|Q1348659|
opel/arena|Arena|Q2025059|
opel/ascona|Ascona|Q177675|Аскона
opel/astra|Astra|Q1350|Астра
opel/bedford-blitz|Bedford Blitz||
opel/blitz|Blitz|Q527817|
opel/calibra|Calibra|Q466506|
opel/campo|Campo|Q2025126|
opel/cascada|Cascada|Q2025129|
opel/combo|Combo|Q1136710|
opel/commodore|Commodore|Q1144123|
opel/corsa|Corsa|Q376916|Корса
opel/crossland|Crossland|Q28537847|Crossland X
opel/diplomat|Diplomat|Q1501607|
opel/frontera|Frontera|Q560088|
opel/grandland|Grandland|Q28555429|Grandland X
opel/gt|GT|Q1128000|
opel/insignia|Insignia|Q580068|
opel/kadett|Kadett|Q622959|Кадет
opel/kapitan|Kapitän|Q1780496|
opel/karl|Karl|Q18151071|
opel/manta|Manta|Q918043|
opel/meriva|Meriva|Q1130093|
opel/mokka|Mokka|Q1805731|Mokka X
opel/monterey|Monterey|Q16464614|
opel/monza|Monza|Q1314386|
opel/movano|Movano|Q2025229|
opel/olympia|Olympia|Q1758742|
opel/omega|Omega|Q735069|Омега
opel/rekord|Rekord|Q1069474|Рекорд
opel/rocks-e|Rocks-e|Q108264992|
opel/senator|Senator|Q964775|
opel/signum|Signum|Q675225|
opel/sintra|Sintra|Q955725|
opel/speedster|Speedster|Q913055|
opel/tigra|Tigra|Q653699|
opel/vectra|Vectra|Q246644|Вектра
opel/vivaro|Vivaro|Q2025342|
opel/zafira|Zafira|Q671495|Зафира
opel/zafira-life|Zafira Life|Q60983319|
ora/03|03|Q99363923|Funky Cat,Good Cat
ora/07|07||
', '
peugeot/1007|1007|Q542182|
peugeot/104|104|Q849464|
peugeot/106|106|Q826094|
peugeot/107|107|Q214229|
peugeot/108|108|Q3377740|
peugeot/2008|2008|Q2081398|
peugeot/204|204|Q1362426|
peugeot/205|205|Q215218|
peugeot/206|206|Q207976|206+
peugeot/207|207|Q222775|
peugeot/208|208|Q1164784|
peugeot/3008|3008|Q1130819|
peugeot/301|301|Q1892787|
peugeot/304|304|Q546657|
peugeot/305|305|Q1361311|
peugeot/306|306|Q431152|
peugeot/307|307|Q215227|
peugeot/308|308|Q497858|
peugeot/309|309|Q1139986|
peugeot/4007|4007|Q914093|
peugeot/4008|4008|Q1454844|
peugeot/403|403|Q1130681|
peugeot/404|404|Q921822|
peugeot/405|405|Q825781|
peugeot/406|406|Q328139|
peugeot/407|407|Q465995|
peugeot/408|408|Q1339701|
peugeot/5008|5008|Q1165454|
peugeot/504|504|Q928471|
peugeot/505|505|Q181002|
peugeot/508|508|Q898017|
peugeot/604|604|Q179308|
peugeot/605|605|Q825790|
peugeot/607|607|Q504138|
peugeot/806|806|Q582767|
peugeot/807|807|Q1503395|
peugeot/bipper|Bipper|Q8295564|
peugeot/boxer|Boxer|Q2081464|
peugeot/e-2008|e-2008||
peugeot/e-208|e-208|Q63558522|
peugeot/e-3008|e-3008||
peugeot/e-5008|e-5008||
peugeot/expert|Expert|Q8295236|
peugeot/ion|iOn|Q3901207|
peugeot/j5|J5|Q1969268|
peugeot/j7|J7|Q1114672|
peugeot/j9|J9|Q3206212|
peugeot/partner|Partner|Q898614|
peugeot/rcz|RCZ|Q1357550|
peugeot/rifter|Rifter||
peugeot/traveller|Traveller|Q23830984|
piaggio/ape|Ape|Q17909|
piaggio/m500|M500||
piaggio/porter|Porter|Q1361154|NP6
piaggio/quargo|Quargo|Q3901864|
plymouth/acclaim|Acclaim|Q1284868|
plymouth/barracuda|Barracuda|Q594930|
plymouth/breeze|Breeze|Q1290516|
plymouth/duster|Duster|Q670301|
plymouth/fury|Fury|Q765277|
plymouth/gtx|GTX|Q1566552|
plymouth/laser|Laser|Q4411881|
plymouth/neon|Neon|Q88893251|
plymouth/prowler|Prowler|Q1637846|
plymouth/road-runner|Road Runner|Q645026|
plymouth/satellite|Satellite|Q1808628|
plymouth/sundance|Sundance|Q1472719|
plymouth/valiant|Valiant|Q525947|
plymouth/voyager|Voyager|Q838223|
polestar/1|1|Q49100305|
polestar/2|2|Q60965166|
polestar/3|3|Q114344844|
polestar/4|4|Q117672376|
polestar/5|5|Q114634790|
polski-fiat/125p|125p|Q618492|125
polski-fiat/126p|126p|Q618640|126,Малух
polski-fiat/127|127||
pontiac/6000|6000|Q38673|
pontiac/aztek|Aztek|Q2103830|
pontiac/bonneville|Bonneville|Q83558|
pontiac/catalina|Catalina|Q193986|
pontiac/fiero|Fiero|Q348019|
pontiac/firebird|Firebird|Q750254|
pontiac/firebird-trans-am|Firebird Trans Am|Q3141167|Trans Am
pontiac/g5|G5|Q1800093|
pontiac/g6|G6|Q1851632|
pontiac/g8|G8|Q251986|
pontiac/grand-am|Grand Am|Q281944|
pontiac/grand-prix|Grand Prix|Q2032067|
pontiac/gto|GTO|Q1339720|
pontiac/lemans|LeMans|Q1184951|
pontiac/montana|Montana|Q1388036|
pontiac/parisienne|Parisienne|Q615089|
pontiac/solstice|Solstice|Q276837|
pontiac/sunbird|Sunbird|Q580738|
pontiac/sunfire|Sunfire|Q1306007|
pontiac/tempest|Tempest|Q2103867|
pontiac/torrent|Torrent|Q251581|
pontiac/trans-sport|Trans Sport|Q991256|
pontiac/vibe|Vibe|Q2060726|
porsche/356|356|Q596504|
porsche/550|550|Q1134282|
porsche/911|911|Q219357|
porsche/912|912|Q1126576|
porsche/914|914|Q1347004|
porsche/918-spyder|918 Spyder|Q962317|
porsche/924|924|Q615865|
porsche/928|928|Q578057|
porsche/944|944|Q1125114|
porsche/959|959|Q575937|
porsche/968|968|Q1360380|
porsche/boxster|Boxster|Q463640|718 Boxster
porsche/carrera-gt|Carrera GT|Q748454|
porsche/cayenne|Cayenne|Q337148|Кайен
porsche/cayman|Cayman|Q247971|718 Cayman
porsche/macan|Macan|Q2753440|
porsche/panamera|Panamera|Q501349|
porsche/taycan|Taycan|Q56307011|
proton/exora|Exora|Q1412038|
proton/gen-2|Gen-2|Q1784527|
proton/impian|Impian|Q1271445|Waja
proton/jumbuck|Jumbuck|Q951489|Arena
proton/perdana|Perdana|Q2113758|
proton/persona|Persona|Q1376005|Wira
proton/saga|Saga|Q524558|
proton/satria|Satria|Q2113762|
proton/savvy|Savvy|Q772166|
puch/500|500|Q368012|
puch/650|650||
puch/g|G||
puch/haflinger|Haflinger||
puch/pinzgauer|Pinzgauer||
', '
raf/22038|22038||
raf/2203|2203|Q1065645|Латвия
raf/977|977|Q2425377|
ram/1500|1500|Q52063690|
ram/2500|2500||
ram/3500|3500||
ram/dakota|Dakota||
ram/promaster|ProMaster|Q12072238|
reliant/fox|Fox|Q940574|
reliant/kitten|Kitten|Q1394749|
reliant/rebel|Rebel|Q972220|
reliant/regal|Regal|Q940939|
reliant/rialto|Rialto|Q1421050|
reliant/robin|Robin|Q1367306|
reliant/sabre|Sabre|Q940538|
reliant/scimitar|Scimitar|Q1815302|
renault/10|10|Q2726215|
renault/11|11|Q16595562|
renault/12|12|Q591145|
renault/14|14|Q572290|
renault/15|15|Q1471855|
renault/16|16|Q1124536|
renault/17|17|Q2143689|
renault/18|18|Q531131|
renault/19|19|Q728034|
renault/20|20|Q913559|
renault/21|21|Q504166|
renault/25|25|Q215715|
renault/3|3|Q2143822|
renault/30|30|Q998614|
renault/4|4|Q247716|Рено 4
renault/4-e-tech-electric|4 E-Tech Electric|Q124784759|4 E-Tech
renault/4cv|4CV|Q917677|
renault/5|5|Q504143|Рено 5,Super 5,Supercinq
renault/5-e-tech-electric|5 E-Tech Electric|Q105095659|5 E-Tech
renault/6|6|Q1338440|
renault/8|8|Q578088|
renault/9|9|Q15921870|
renault/alaskan|Alaskan|Q21028693|
renault/arkana|Arkana|Q56234269|
renault/austral|Austral|Q111149358|
renault/avantime|Avantime|Q1130811|
renault/captur|Captur|Q903839|
renault/caravelle|Caravelle|Q614939|Floride
renault/clio|Clio|Q309258|Клио
renault/dauphine|Dauphine|Q676767|
renault/duster|Duster||
renault/espace|Espace|Q849485|Еспейс
renault/estafette|Estafette|Q2143751|
renault/express|Express|Q1739972|Rapid
renault/fluence|Fluence|Q1050584|
renault/fregate|Frégate|Q1539719|
renault/fuego|Fuego|Q1333796|
renault/grand-espace|Grand Espace||
renault/grand-modus|Grand Modus|Q6105458|
renault/grand-scenic|Grand Scénic||
renault/kadjar|Kadjar|Q18913449|
renault/kangoo|Kangoo|Q918137|Кангу
renault/koleos|Koleos|Q867211|
renault/laguna|Laguna|Q504162|Лагуна
renault/latitude|Latitude|Q642945|
renault/logan|Logan||
renault/mascott|Mascott|Q1500058|
renault/master|Master|Q1420183|Мастер
renault/megane|Mégane|Q222764|Меган
renault/megane-e-tech-electric|Mégane E-Tech Electric|Q108380585|Megane E-Tech
renault/modus|Modus|Q1132584|
renault/rafale|Rafale|Q118398898|
renault/rodeo|Rodeo||
renault/safrane|Safrane|Q927657|
renault/sandero|Sandero||
renault/scenic|Scénic|Q531589|Сценик
renault/scenic-e-tech|Scénic E-Tech|Q122167780|
renault/sport-spider|Sport Spider|Q2143864|
renault/symbioz|Symbioz|Q124516640|
renault/symbol|Symbol|Q2702123|Thalia
renault/talisman|Talisman|Q25158719|
renault/torino|Torino||
renault/trafic|Trafic|Q1140952|Трафик
renault/twingo|Twingo|Q720634|Туинго
renault/twizy|Twizy|Q1781826|
renault/vel-satis|Vel Satis|Q930510|
renault/wind|Wind|Q655473|
renault/zoe|Zoe|Q1516380|
rolls-royce/camargue|Camargue|Q603224|
rolls-royce/corniche|Corniche|Q1516414|
rolls-royce/cullinan|Cullinan|Q30972583|
rolls-royce/dawn|Dawn|Q20820931|
rolls-royce/ghost|Ghost|Q1510648|
rolls-royce/park-ward|Park Ward||
rolls-royce/phantom|Phantom|Q33657874|
rolls-royce/silver-cloud|Silver Cloud|Q942171|
rolls-royce/silver-dawn|Silver Dawn|Q1369238|
rolls-royce/silver-seraph|Silver Seraph|Q939070|
rolls-royce/silver-shadow|Silver Shadow|Q658201|
rolls-royce/silver-spirit|Silver Spirit|Q1240129|
rolls-royce/silver-spur|Silver Spur|Q1414808|
rolls-royce/silver-wraith|Silver Wraith|Q181977|
rolls-royce/spectre|Spectre|Q112567175|
rolls-royce/wraith|Wraith|Q507236|
rover/100|100|Q1752779|111,114,115,Metro
rover/200|200|Q1857228|211,213,214,216,218,220
rover/25|25|Q19369008|
rover/400|400|Q928907|414,416,418,420
rover/45|45|Q1131738|
rover/600|600|Q1421449|618,620,623
rover/75|75|Q1352054|
rover/800|800|Q522889|820,825,827
rover/cityrover|CityRover|Q1094009|
rover/maestro|Maestro||
rover/mini|Mini||
rover/montego|Montego||
rover/p4|P4|Q1784446|
rover/p5|P5|Q1642403|
rover/p6|P6|Q1804805|2000,2200,3500
rover/sd1|SD1|Q948391|2300,2400,2600
rover/streetwise|Streetwise|Q505157|
', '
saab/600|600|Q2208929|
saab/9-2x|9-2X|Q420573|
saab/9-3|9-3|Q420807|
saab/9-3x|9-3X|Q420925|
saab/9-4x|9-4X|Q45180|
saab/9-5|9-5|Q420806|
saab/9-7x|9-7X|Q420787|
saab/90|90|Q1536547|
saab/900|900|Q420929|
saab/9000|9000|Q169116|
saab/95-1959|95 (1959)||
saab/96|96|Q420796|
saab/99|99|Q727502|
saab/sonett|Sonett|Q420564|
santana/300|300||
santana/350|350||
santana/anibal|Anibal|Q569444|PS-10
santana/samurai|Samurai||
santana/vitara|Vitara||
seat/1200-sport|1200 Sport|Q1750183|
seat/124|124|Q492037|
seat/127|127|Q1461725|
seat/128|128|Q1999909|
seat/131|131|Q2262352|
seat/132|132|Q1972231|
seat/133|133|Q1499422|
seat/1400|1400|Q2262413|
seat/1430|1430|Q495846|
seat/1500|1500|Q1499432|
seat/600|600|Q1436182|
seat/800|800|Q10750273|
seat/850|850|Q3315959|
seat/alhambra|Alhambra|Q1334020|
seat/altea|Altea|Q935455|
seat/altea-freetrack|Altea Freetrack|Q1521421|
seat/altea-xl|Altea XL||
seat/arona|Arona|Q28662977|
seat/arosa|Arosa|Q387120|
seat/ateca|Ateca|Q22680264|
seat/cordoba|Córdoba|Q631013|Кордоба
seat/exeo|Exeo|Q1138766|
seat/fura|Fura|Q2093342|
seat/ibiza|Ibiza|Q459982|Ибиса,Ибиза
seat/inca|Inca|Q1190050|
seat/leon|Leon|Q827056|Леон
seat/leon-cupra|Leon Cupra|Q14326097|
seat/malaga|Malaga|Q1537322|
seat/marbella|Marbella|Q1754781|
seat/mii|Mii|Q1584867|
seat/panda|Panda|Q579710|
seat/ritmo|Ritmo|Q539961|
seat/ronda|Ronda|Q1853794|
seat/tarraco|Tarraco|Q31087057|
seat/terra|Terra|Q4887020|
seat/toledo|Toledo|Q1123579|Толедо
seat/trans|Trans|Q11946509|
seres/3|3||
seres/5|5|Q83646983|SF5
seres/7|7||
simca/1000|1000|Q1476909|
simca/1100|1100|Q1433165|
simca/1200s|1200S|Q3556185|
simca/1300|1300|Q2165282|
simca/1301|1301||
simca/1307|1307|Q1550863|
simca/1308|1308||
simca/1309|1309||
simca/1500|1500||
simca/1501|1501||
simca/900|900||
simca/ariane|Ariane|Q593697|
simca/aronde|Aronde|Q1537010|
simca/horizon|Horizon||
simca/rancho|Rancho||
simca/vedette|Vedette|Q1754758|
singer/chamois|Chamois||
singer/gazelle|Gazelle|Q17100543|
singer/vogue|Vogue||
skoda/100|100|Q391822|
skoda/1000-mb|1000 MB|Q391825|
skoda/105|105||
skoda/110|110||
skoda/110-r|110 R|Q391841|
skoda/120|120|Q391936|
skoda/1201|1201|Q391849|
skoda/1202|1202|Q391847|
skoda/1203|1203|Q391853|
skoda/125|125||
skoda/130|130|Q8082807|
skoda/135|135||
skoda/136|136||
skoda/440|440|Q391896|
skoda/445|445||
skoda/450|450|Q9396969|
skoda/citigo|Citigo|Q391963|
skoda/citigo-e-iv|Citigo-e iV|Q63978770|
skoda/elroq|Elroq|Q126974549|
skoda/enyaq|Enyaq|Q30753091|
skoda/epiq|Epiq|Q125365975|
skoda/fabia|Fabia|Q163053|Фабия
skoda/favorit|Favorit|Q391996|Фаворит
skoda/felicia|Felicia|Q392016|Фелиция
skoda/forman|Forman||Форман
skoda/garde|Garde|Q257346|
skoda/kamiq|Kamiq|Q52054487|
skoda/karoq|Karoq|Q29584097|
skoda/kodiaq|Kodiaq|Q11832265|Кодиак
skoda/octavia|Octavia|Q223696|Октавия
skoda/pick-up|Pick-up||
skoda/praktik|Praktik|Q2116818|
skoda/rapid|Rapid|Q180270|Рапид
skoda/roomster|Roomster|Q392071|Румстър
skoda/scala|Scala|Q57340128|
skoda/superb|Superb|Q392083|Суперб
skoda/yeti|Yeti|Q392105|Йети
skywell/be11|BE11||
skywell/et5|ET5||
smart/1|#1|Q110916004|
smart/2|#2|Q140538075|
smart/3|#3|Q115436340|
smart/5|#5|Q126681324|
smart/6|#6|Q137596561|
smart/crossblade|Crossblade|Q11893910|
smart/forfour|Forfour|Q1328950|
smart/fortwo|Fortwo|Q834494|
smart/roadster|Roadster|Q632358|
ssangyong/actyon|Actyon|Q116644|
ssangyong/actyon-sports|Actyon Sports||
ssangyong/chairman|Chairman|Q1195172|
ssangyong/family|Family||
ssangyong/istana|Istana|Q1151547|
ssangyong/korando|Korando|Q1202300|
ssangyong/korando-sports|Korando Sports|Q4050002|
ssangyong/kyron|Kyron|Q1147961|
ssangyong/musso|Musso|Q1193727|
ssangyong/rexton|Rexton|Q1141171|
ssangyong/rodius|Rodius|Q734363|
ssangyong/tivoli|Tivoli|Q18605863|
ssangyong/torres|Torres|Q112576798|
ssangyong/xlv|XLV|Q26921674|
subaru/1000|1000|Q2119289|
subaru/360|360|Q738269|
subaru/ascent|Ascent|Q48799438|
subaru/baja|Baja|Q1425161|
subaru/brz|BRZ|Q3502403|
subaru/e-outback|E-Outback|Q133885141|Trailseeker
subaru/forester|Forester|Q1324599|Форестър
subaru/impreza|Impreza|Q391342|Импреза
subaru/justy|Justy|Q265163|
subaru/legacy|Legacy|Q603323|Легаси
subaru/leone|Leone|Q781628|1600,1800
subaru/levorg|Levorg|Q16867829|
subaru/libero|Libero|Q1634806|E10,E12
subaru/outback|Outback|Q1536958|Аутбек
subaru/solterra|Solterra|Q106798021|
subaru/svx|SVX|Q609454|
subaru/trezia|Trezia|Q2361548|
subaru/tribeca|Tribeca|Q1421437|
subaru/uncharted|Uncharted|Q140738600|
subaru/vivio|Vivio|Q1935821|
subaru/wrx|WRX||
subaru/wrx-sti|WRX STI||
subaru/xt|XT|Q542757|
subaru/xv|XV|Q2119417|Crosstrek
sunbeam/alpine|Alpine|Q1472272|
sunbeam/imp|Imp||
sunbeam/lotus|Lotus||
sunbeam/rapier|Rapier|Q1472978|
sunbeam/stiletto|Stiletto||
sunbeam/tiger|Tiger|Q1538410|
sunbeam/vogue|Vogue|Q137764812|
suzuki/across|Across|Q97594498|
suzuki/alto|Alto|Q922201|
suzuki/baleno|Baleno|Q23924645|
suzuki/cappuccino|Cappuccino|Q2140029|
suzuki/carry|Carry|Q488761|Super Carry
suzuki/celerio|Celerio|Q16725870|
suzuki/e-vitara|e Vitara|Q130899798|
suzuki/ertiga|Ertiga|Q4050439|
suzuki/ignis|Ignis|Q932329|
suzuki/jimny|Jimny|Q1410131|Джимни
suzuki/kizashi|Kizashi|Q1783541|
suzuki/liana|Liana|Q743470|
suzuki/lj80|LJ80|Q124884|
suzuki/s-cross|S-Cross|Q30860163|SX4 S-Cross
suzuki/samurai|Samurai|Q2260204|Самурай
suzuki/sc100|SC100||
suzuki/sj410|SJ410||
suzuki/sj413|SJ413||
suzuki/splash|Splash|Q679435|
suzuki/swace|Swace|Q99521727|
suzuki/swift|Swift|Q750262|Суифт
suzuki/sx4|SX4|Q751540|
suzuki/vitara|Vitara|Q1130587|Витара,Grand Vitara,Гранд Витара
suzuki/wagon-r|Wagon R|Q153108|Wagon R+
suzuki/x-90|X-90|Q1999391|
suzuki/xl7|XL7|Q1374737|
swm/g01|G01|Q64686902|
swm/g01f|G01F||
swm/g05|G05|Q101095818|
swm/tiger|Tiger|Q115802428|
swm/x3|X3|Q65082904|
swm/x7|X7|Q62076313|
syrena/100|100||
syrena/101|101||
syrena/102|102||
syrena/103|103||
syrena/104|104||
syrena/105|105||
syrena/bosto|Bosto||
', '
talbot/1100|1100||Simca 1100
talbot/1307|1307||
talbot/1308|1308||
talbot/1309|1309||
talbot/1310|1310||
talbot/1510|1510||
talbot/avenger|Avenger|Q137917689|
talbot/express|Express|Q1972571|
talbot/horizon|Horizon|Q1362801|
talbot/matra-murena|Matra Murena||
talbot/rancho|Rancho||
talbot/samba|Samba|Q629268|
talbot/solara|Solara|Q964709|
talbot/sunbeam|Sunbeam||
talbot/tagora|Tagora|Q1502075|
tata/aria|Aria|Q7687791|
tata/estate|Estate|Q959035|
tata/indica|Indica|Q1145323|Vista
tata/indigo|Indigo|Q10860515|
tata/nano|Nano|Q152238|
tata/safari|Safari|Q1110581|
tata/sierra|Sierra|Q1550278|Telcosport
tata/sumo|Sumo|Q1550231|
tata/telcoline|Telcoline||
tata/xenon|Xenon|Q15241332|
tatra/603|603|Q278016|
tatra/613|613|Q1615446|
tatra/700|700|Q1851864|
tazzari/zero|Zero|Q1567303|
tesla/cybertruck|Cybertruck|Q66311587|
tesla/model-3|Model 3|Q7705507|
tesla/model-s|Model S|Q1463050|
tesla/model-x|Model X|Q1634161|
tesla/model-y|Model Y|Q42298250|
tesla/roadster|Roadster|Q210893|
think/city|City|Q3695595|
toyota/1000|1000||
toyota/4runner|4Runner|Q1342063|
toyota/alphard|Alphard|Q1582046|
toyota/altezza|Altezza|Q11278978|
toyota/aristo|Aristo|Q11321627|
toyota/auris|Auris|Q818614|Аурис
toyota/avalon|Avalon|Q1417715|
toyota/avensis|Avensis|Q820031|Авенсис
toyota/avensis-verso|Avensis Verso|Q14552566|
toyota/aygo|Aygo|Q825358|Айго,Aygo X
toyota/bz4x|bZ4X|Q106481505|
toyota/c-hr|C-HR|Q24732059|
toyota/c-hr-plus|C-HR+|Q133261546|
toyota/caldina|Caldina|Q1420682|
toyota/camry|Camry|Q500035|Камри
toyota/carina|Carina|Q1068992|Карина,Carina E,Carina II
toyota/celica|Celica|Q334040|Селика
toyota/century|Century|Q1165401|
toyota/corolla|Corolla|Q243543|Корола
toyota/corolla-cross|Corolla Cross|Q97094785|
toyota/corona|Corona|Q1150087|
toyota/cressida|Cressida|Q1513025|
toyota/crown|Crown|Q573411|
toyota/dyna|Dyna|Q537998|
toyota/fj-cruiser|FJ Cruiser|Q1342708|
toyota/fortuner|Fortuner|Q1424419|
toyota/gr-yaris|GR Yaris|Q96335350|
toyota/gr86|GR86|Q106388685|
toyota/gt86|GT86|Q1138779|86
toyota/hiace|Hiace|Q981209|
toyota/highlander|Highlander|Q1421661|
toyota/hilux|Hilux|Q848607|Хайлукс
toyota/iq|iQ|Q370674|
toyota/land-cruiser|Land Cruiser|Q914069|Ланд Крузер,Land Cruiser Prado,Prado
toyota/lite-ace|Lite Ace|Q1400823|
toyota/matrix|Matrix|Q1722685|
toyota/mirai|Mirai|Q18353760|
toyota/model-f|Model F||
toyota/mr2|MR2|Q1161691|
toyota/paseo|Paseo|Q682114|
toyota/picnic|Picnic|Q14607963|Ipsum
toyota/previa|Previa|Q1428197|Estima
toyota/prius|Prius|Q213115|Приус
toyota/prius-c|Prius C|Q3041602|
toyota/prius-plug-in-hybrid|Prius Plug-in Hybrid|Q7830860|
toyota/prius-plus|Prius+||
toyota/proace|ProAce|Q12072762|
toyota/proace-city|ProAce City|Q65245619|
toyota/proace-max|ProAce Max||
toyota/rav4|RAV4|Q819982|Рав 4
toyota/sequoia|Sequoia|Q1512971|
toyota/sienna|Sienna|Q1139368|
toyota/soarer|Soarer|Q2300416|
toyota/sports-800|Sports 800|Q2299267|
toyota/starlet|Starlet|Q1355779|
toyota/supra|Supra|Q647404|
toyota/tacoma|Tacoma|Q1581540|
toyota/tercel|Tercel|Q588843|
toyota/tundra|Tundra|Q1353337|
toyota/urban-cruiser|Urban Cruiser|Q1915522|
toyota/venza|Venza|Q727395|
toyota/verso|Verso|Q1512396|Corolla Verso
toyota/verso-s|Verso-S|Q14551699|
toyota/wish|Wish|Q1809943|
toyota/yaris|Yaris|Q6902966|Ярис,Vitz
toyota/yaris-cross|Yaris Cross|Q91621558|
toyota/yaris-verso|Yaris Verso|Q2064620|
trabant/1-1|1.1|Q2379210|
trabant/500|500||
trabant/600|600|Q1290712|
trabant/601|601|Q644067|
triumph/1300|1300|Q2036498|
triumph/1500|1500|Q1547617|
triumph/2-5-pi|2.5 PI||
triumph/2000|2000|Q2304714|
triumph/2500|2500||
triumph/acclaim|Acclaim|Q2006725|
triumph/dolomite|Dolomite|Q1808364|
triumph/gt6|GT6|Q691079|
triumph/herald|Herald|Q1858584|
triumph/italia|Italia|Q847221|
triumph/spitfire|Spitfire|Q1342273|
triumph/stag|Stag|Q1809643|
triumph/toledo|Toledo|Q1545329|
triumph/tr2|TR2|Q1790333|
triumph/tr3|TR3|Q1790339|
triumph/tr4|TR4|Q1498471|
triumph/tr5|TR5|Q2304762|
triumph/tr6|TR6|Q2304746|
triumph/tr7|TR7|Q1670065|
triumph/tr8|TR8|Q1774573|
triumph/vitesse|Vitesse|Q547370|
tvr/350|350|Q3063310|
tvr/390|390||
tvr/400|400||
tvr/420|420||
tvr/450|450||
tvr/cerbera|Cerbera|Q2004650|
tvr/chimaera|Chimaera|Q1815068|
tvr/grantura|Grantura|Q2300139|
tvr/griffith|Griffith|Q914851|
tvr/m-series|M Series||1600M,2500M,3000M,3000S,Taimar
tvr/s-series|S Series|Q1481648|
tvr/sagaris|Sagaris|Q1072587|
tvr/t350|T350|Q751469|
tvr/tamora|Tamora|Q1392688|
tvr/tasmin|Tasmin|Q1544366|200,280,280i
tvr/tuscan|Tuscan|Q7672228|
tvr/vixen|Vixen|Q577800|
', '
uaz/3160|3160|Q4468281|
uaz/452|452|Q932605|Буханка,Bukhanka,2206,3303,3741,3909,3962
uaz/469|469|Q372081|3151,31512,31514,31519
uaz/hunter|Hunter|Q4450992|Хънтър
uaz/patriot|Patriot|Q2470440|Патриот
uaz/pickup|Pickup||
uaz/profi|Profi||
uaz/simbir|Simbir|Q4468288|Симбир
', '
vauxhall/adam|Adam||
vauxhall/agila|Agila||
vauxhall/ampera|Ampera||
vauxhall/antara|Antara||
vauxhall/astra|Astra|Q1109155|
vauxhall/belmont|Belmont|Q452525|
vauxhall/brava|Brava||
vauxhall/calibra|Calibra||
vauxhall/carlton|Carlton|Q1548653|
vauxhall/cascada|Cascada||
vauxhall/cavalier|Cavalier|Q1472285|
vauxhall/chevette|Chevette|Q1755698|
vauxhall/combo|Combo||
vauxhall/corsa|Corsa|Q17127813|
vauxhall/cresta|Cresta|Q2647050|
vauxhall/crossland|Crossland||
vauxhall/firenza|Firenza|Q390782|
vauxhall/frontera|Frontera||
vauxhall/grandland|Grandland||
vauxhall/insignia|Insignia||
vauxhall/magnum|Magnum|Q2646758|
vauxhall/meriva|Meriva||
vauxhall/mokka|Mokka||
vauxhall/monaro|Monaro|Q526326|
vauxhall/monterey|Monterey||
vauxhall/movano|Movano||
vauxhall/nova|Nova|Q11682875|
vauxhall/omega|Omega||
vauxhall/royale|Royale||
vauxhall/senator|Senator||
vauxhall/signum|Signum||
vauxhall/sintra|Sintra||
vauxhall/tigra|Tigra||
vauxhall/vectra|Vectra|Q17127814|
vauxhall/velox|Velox|Q624576|
vauxhall/ventora|Ventora||
vauxhall/viceroy|Viceroy||
vauxhall/victor|Victor|Q624075|
vauxhall/viva|Viva|Q2511551|
vauxhall/vivaro|Vivaro||
vauxhall/vx220|VX220||
vauxhall/vxr8|VXR8|Q7917466|
vauxhall/zafira|Zafira||
vinfast/vf-6|VF 6|Q115152621|
vinfast/vf-7|VF 7|Q111784765|
vinfast/vf-8|VF 8|Q105063992|
vinfast/vf-9|VF 9|Q105064047|
volkswagen/1500|1500||
volkswagen/1600|1600|Q56345282|
volkswagen/181|181|Q833795|
volkswagen/411|411||
volkswagen/412|412||
volkswagen/amarok|Amarok|Q1027973|Амарок
volkswagen/arteon|Arteon|Q28064385|
volkswagen/beetle|Beetle|Q152946|Käfer,Kever,Костенурка,Type 1,New Beetle
volkswagen/bora|Bora|Q1417237|Бора
volkswagen/caddy|Caddy|Q918050|Кади
volkswagen/california|California|Q1026786|
volkswagen/caravelle|Caravelle||Каравела
volkswagen/cc|CC|Q10392361|Passat CC
volkswagen/corrado|Corrado|Q917166|
volkswagen/crafter|Crafter|Q1351132|Крафтер
volkswagen/derby|Derby|Q1752148|
volkswagen/e-golf|e-Golf|Q17632770|
volkswagen/e-up|e-up!|Q1417445|
volkswagen/eos|Eos|Q500665|
volkswagen/fox|Fox|Q918047|
volkswagen/golf|Golf|Q247|Голф
volkswagen/golf-plus|Golf Plus|Q1886304|
volkswagen/golf-sportsvan|Golf Sportsvan|Q15305557|
volkswagen/grand-california|Grand California||
volkswagen/id-buzz|ID. Buzz|Q30765198|
volkswagen/id-cross|ID. Cross|Q136352271|
volkswagen/id-polo|ID. Polo|Q136088543|
volkswagen/id-3|ID.3|Q63636478|
volkswagen/id-4|ID.4|Q86668068|
volkswagen/id-5|ID.5|Q107938216|
volkswagen/id-7|ID.7|Q116044540|
volkswagen/iltis|Iltis|Q386150|
volkswagen/jetta|Jetta|Q697152|Джета
volkswagen/k70|K70|Q1569892|
volkswagen/karmann-ghia|Karmann Ghia|Q1138262|
volkswagen/l80|L80|Q738217|
volkswagen/lt|LT|Q1291342|
volkswagen/lupo|Lupo|Q817309|
volkswagen/multivan|Multivan|Q2043482|Мултиван
volkswagen/parati|Parati|Q10392378|
volkswagen/passat|Passat|Q216754|Пасат
volkswagen/passat-alltrack|Passat Alltrack|Q12072924|
volkswagen/phaeton|Phaeton|Q158736|
volkswagen/polo|Polo|Q247819|Поло
volkswagen/routan|Routan|Q1450822|
volkswagen/santana|Santana|Q1506352|
volkswagen/scirocco|Scirocco|Q835078|Сироко
volkswagen/sharan|Sharan|Q753040|Шаран
volkswagen/t-cross|T-Cross|Q39075622|
volkswagen/t-roc|T-Roc|Q15966358|
volkswagen/taigo|Taigo|Q95984320|
volkswagen/taro|Taro|Q1888382|
volkswagen/tayron|Tayron|Q56402354|
volkswagen/tiguan|Tiguan|Q782671|Тигуан
volkswagen/touareg|Touareg|Q208553|Туарег
volkswagen/touran|Touran|Q464786|Туран
volkswagen/transporter|Transporter|Q719895|Транспортер,T1,T2,T3,T4,T5,T6
volkswagen/up|up!|Q748949|
volkswagen/vento|Vento|Q1418315|
volkswagen/xl1|XL1||
volvo/120|120||Amazon,121,122
volvo/140|140|Q598404|142,144,145
volvo/164|164|Q948957|
volvo/240|240|Q1341143|242,244,245
volvo/260|260|Q1477303|262C,264,265
volvo/340|340|Q1475410|343,345
volvo/360|360||
volvo/440|440|Q1755083|
volvo/460|460|Q1938305|
volvo/480|480|Q580813|
volvo/66|66|Q1754746|
volvo/740|740|Q1487993|
volvo/760|760|Q1935403|
volvo/780|780|Q1755988|
volvo/850|850|Q379074|
volvo/940|940|Q2362165|
volvo/960|960|Q2744881|
volvo/c30|C30|Q835043|
volvo/c40|C40|Q105660669|EC40
volvo/c70|C70|Q1332044|
volvo/em90|EM90|Q121816468|
volvo/es90|ES90|Q124957984|
volvo/ex30|EX30|Q116769123|
volvo/ex40|EX40||
volvo/ex60|EX60|Q135084540|
volvo/ex90|EX90|Q114665967|
volvo/p1800|P1800|Q580424|
volvo/pv444|PV444|Q2303581|
volvo/pv544|PV544|Q1414315|
volvo/s40|S40|Q756322|
volvo/s60|S60|Q1123538|
volvo/s60-cross-country|S60 Cross Country||
volvo/s70|S70|Q1537829|
volvo/s80|S80|Q542787|
volvo/s90|S90|Q20916608|
volvo/v40|V40|Q1574600|
volvo/v40-cross-country|V40 Cross Country||
volvo/v50|V50|Q1077010|
volvo/v60|V60|Q1511293|
volvo/v60-cross-country|V60 Cross Country||
volvo/v70|V70|Q1134704|
volvo/v90|V90|Q23306999|
volvo/v90-cross-country|V90 Cross Country||
volvo/xc40|XC40|Q28127228|
volvo/xc60|XC60|Q956861|
volvo/xc70|XC70|Q2001521|
volvo/xc90|XC90|Q933275|
voyah/courage|Courage||
voyah/dream|Dream|Q111938104|
voyah/free|Free|Q107123350|
', '
wartburg/1-3|1.3|Q3559613|
wartburg/311|311|Q2603908|
wartburg/312|312|Q15393693|
wartburg/313|313|Q8685871|
wartburg/353|353|Q2536748|
westfield/sei|SEi||
westfield/seight|SEight|Q6592255|
westfield/xtr2|XTR2|Q6592271|
wey/03|03||
wey/05|05||
wiesmann/gt|GT|Q9373402|
wiesmann/roadster|Roadster||
wolseley/1100|1100||
wolseley/1300|1300||
wolseley/1500|1500||
wolseley/16-60|16/60||
wolseley/18-85|18/85|Q8030412|
wolseley/6-110|6/110||
wolseley/6-99|6/99|Q938747|
wolseley/hornet|Hornet|Q1913913|
', '
xev/yoyo|Yoyo|Q109606592|
xpeng/g3|G3|Q65082073|
xpeng/g6|G6|Q118150730|
xpeng/g9|G9|Q109654007|
xpeng/p5|P5|Q106635160|
xpeng/p7|P7|Q65064122|
xpeng/x9|X9|Q123498159|
', '
yugo/45|45||55,60,65,Koral
yugo/florida|Florida||
', '
zastava/10|10|Q148230|
zastava/101|101|Q148271|Stojadin,Skala,1100
zastava/128|128||
zastava/1300|1300||
zastava/600|600||
zastava/750|750|Q148237|
zastava/850|850||
zastava/florida|Florida|Q148281|
zastava/koral|Koral|Q21205906|Yugo
zaz/1102-tavria|1102 Tavria|Q135926|Таврия,Tavria
zaz/1103-slavuta|1103 Slavuta|Q4182123|Славута,Slavuta
zaz/1105-dana|1105 Dana||Дана
zaz/965|965|Q2458204|
zaz/966|966|Q4182132|
zaz/968|968|Q3574354|
zaz/forza|Forza|Q4023359|
zaz/lanos|Lanos||Chance
zaz/sens|Sens||
zaz/vida|Vida|Q4053517|
zeekr/001|001|Q106553049|
zeekr/007|007|Q123472070|
zeekr/009|009|Q114608144|
zeekr/7x|7X|Q127874036|
zeekr/x|X|Q116817491|
zuk/a-03|A-03||
zuk/a-05|A-05||
zuk/a-06|A-06||
zuk/a-07|A-07||
zuk/a-09|A-09||
zuk/a-11|A-11||
'), chr(10)) AS line
    WHERE line <> ''
) AS list
ON CONFLICT DO NOTHING;
-- [jooq ignore stop]
