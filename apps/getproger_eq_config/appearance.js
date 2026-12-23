'use strict';
const skins={
    m:{name:'M CLEAN',bg:'#0a1730',panel:'#102b50',track:'#6685a8',accent:'#76d2f3',bright:'#ffffff',select:'#e9364b',active:'#235779',button:'#122d48',text:'#ffffff',dim:'#c8dcec',style:'neon',
        curve:'#b8eaff',zero:'#8faac5',edge:'#9cb3ca'},
    ice:{name:'FROZEN BLUE',bg:'#07111d',panel:'#12243a',track:'#2e4a64',accent:'#83d5ff',bright:'#ffffff',select:'#b7e9ff',active:'#235677',button:'#1c354d',text:'#f6fbff',dim:'#afc8dc',style:'ice'},
    amber:{name:'M NIGHT',bg:'#0b0908',panel:'#211c1a',track:'#423630',accent:'#f2b56c',bright:'#fff0d7',select:'#ffbe75',active:'#543925',button:'#302822',text:'#f8efe5',dim:'#c9b9a9',style:'night'},
    redline:{name:'REDLINE',bg:'#0e080b',panel:'#241318',track:'#4c2933',accent:'#ff5469',bright:'#ffe2e6',select:'#ff314b',active:'#652735',button:'#311b22',text:'#fff2f4',dim:'#cfadb4',style:'race'},
    titanium:{name:'TITANIUM',bg:'#080c10',panel:'#1b232b',track:'#3d4c57',accent:'#99c8d6',bright:'#f3fbff',select:'#f06c6c',active:'#3c535e',button:'#26323b',text:'#edf3f6',dim:'#aebdc5',style:'metal'}
};
const ru={Presets:'Пресеты',About:'О приложении',BAND:'ПОЛОСА',STEPS:'ШАГИ',CONTACTS:'КОНТАКТЫ','Group QR code':'QR-код группы','To be added':'Будет добавлено','Fixed frequency / Q':'Частота и Q штатные',Profiles:'Эквалайзер',Scene:'Сцена',Surround:'Объёмный звук',Settings:'Настройки',PROFILES:'ЭКВАЛАЙЗЕР',SCENE:'БАЛАНС',SURROUND:'ОБЪЁМНЫЙ ЗВУК',SETTINGS:'НАСТРОЙКИ',FLAT:'В НОЛЬ',RESET:'СБРОС',BASS:'БАС',TREBLE:'ВЫСОКИЕ',BALANCE:'БАЛАНС',FADE:'ПЕРЕД / ЗАД',LEVEL:'УРОВЕНЬ','SOUND POSITION':'ПОЛОЖЕНИЕ ЗВУКА','AUDIO TYPE':'АУДИОСИСТЕМА',STEREO:'СТЕРЕО',ON:'ВКЛ',OFF:'ВЫКЛ','Scene controls unavailable':'Настройки баланса недоступны','Checking audio...':'Чтение аудионастроек…','Audio connected':'Аудиосистема подключена','Audio updated':'Настройки применены','EQ flat verified':'Обнуление подтверждено','Scene reset':'Баланс сброшен','Surround updated':'Объёмный звук обновлён',LANGUAGE:'ЯЗЫК',APPEARANCE:'ОФОРМЛЕНИЕ',PREVIEW:'ПРОСМОТР',APPLY:'ПРИМЕНИТЬ','STORED CURVE':'КРИВАЯ ПРЕСЕТА','Current settings stay unchanged':'Текущие настройки не меняются','Controlled by MGU coding':'Определяется кодировкой MGU','OEM surround control unavailable':'Штатное управление объёмным звуком недоступно','Custom spatial audio needs a separate DSP engine':'Для своего объёмного звука нужен отдельный DSP-движок','No unverified surround values are written':'Непроверенные параметры в MGU не записываются','MGU value verified; audible effect depends on audio path':'Значение в MGU проверено; звук зависит от аудиотракта',Flat:'Ровно',Vocal:'Вокал',Podcast:'Подкаст',Warm:'Тёплый',Bright:'Яркий',Night:'Ночной',Electronic:'Электроника',Acoustic:'Акустика',Jazz:'Джаз',Metal:'Метал','Hip Hop':'Хип-хоп',Ambient:'Эмбиент',Classical:'Классика',Club:'Клуб',Dance:'Танцы',Pop:'Поп',Reggae:'Регги',Rock:'Рок',Soft:'Мягкий',Ska:'Ска','Soft Rock':'Софт-рок',Techno:'Техно','Custom 1':'Мой звук 1','Custom 2':'Мой звук 2','Custom 3':'Мой звук 3'};
function translate(value,lang){const str=String(value);if(lang!=='ru')return str==='Profiles'?'Equalizer':str;if(ru[str])return ru[str];const m=str.match(/^(.*) (applied|reset|updated)$/);return m?(ru[m[1]]||m[1])+(m[2]==='reset'?' — сброшен':m[2]==='updated'?' — обновлён':' — применён'):str;}
Object.assign(ru,{
    'HU audio coding':'Аудиокодировка','Read only':'Только чтение','Read again':'Считать снова',
    'Audio system code':'Код аудиосистемы','Returned value':'Значение HU','Default data':'Значение по умолчанию',
    'Default data only':'HU вернул значение по умолчанию. Активная кодировка не подтверждена.',
    'Profile reference':'Справочник профилей','Unknown profile':'Неизвестный профиль',
    'Coding module unavailable':'Модуль кодировок недоступен','Audio proxy unavailable':'Интерфейс аудиокодировки недоступен',
    'Coding source unknown':'Источник значения не подтверждён','Coding not valid':'Кодировка недействительна',
    'Invalid audio value':'Некорректное значение HU','Coding changed during read':'Кодировка изменилась во время чтения',
    'Coding read failed':'Ошибка чтения аудиокодировки','No confirmed value':'Нет подтверждённого значения',
    'Current HU profile unavailable. The list above is for reference only.':'Текущий профиль HU недоступен. Выше показан справочник профилей.',
    MEDIA:'МЕДИА',CALL:'РАЗГОВОР',RINGTONE:'ЗВОНОК',NAVIGATION:'НАВИГАЦИЯ',
    ASSISTANT:'АССИСТЕНТ',TRAFFIC:'ТРАФИК','GONG / PDC':'ГОНГ / PDC',
    'Only the HU profile is reported. Amplifier hardware and sound are not verified.':'Профиль HU не подтверждает модель усилителя или изменение звука.',
    FRONT:'ВПЕРЁД',REAR:'НАЗАД',LEFT:'ВЛЕВО',RIGHT:'ВПРАВО',
    'Release to apply':'Отпустите для применения','Drag the point':'Переместите точку',
    'Signal tones':'Сигналы MGU','Not read':'Нет данных','Set not identified':'Набор не определён',
    'Read':'Считать','Unavailable':'Недоступно',
    'Audio unavailable':'Нет данных аудиосистемы','Audio readback failed':'MGU не подтвердила настройки',
    'Rollback not confirmed':'MGU не подтвердила возврат настроек',
    'Previous settings verified':'Изменения не применены. Прежние значения подтверждены',
    'Settings not applied':'Не удалось применить настройки',
    'Scene updated':'Баланс обновлён','Current sound':'Текущий звук','Reading MGU':'Чтение MGU',
    'No EQ data':'Нет данных эквалайзера','Full EQ unavailable':'Доступны не все полосы',
    'Applying changes':'Применение настроек','Stored preset':'Сохранённый пресет',
    BACK:'НАЗАД','Back unavailable':'Не удалось закрыть экран',
    'Live values':'Текущие значения','Select a preset':'Выберите пресет'
});
function skin(id){return skins[id]||skins.m;}
module.exports={skins,skin,translate};
