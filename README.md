# EQ DSP BMW M

**BNW-App**　/　BMW MGU　/　iDrive 8　/　0.0.30　/　[English](#english)

![Эквалайзер с применённым пресетом](docs/screenshots/0.0.21/eq.png)

Семь штатных полос, бас и высокие частоты на одном экране. Перетащите точку или выберите полосу и нажмите **− / +** справа. **В ноль** сбрасывает эквалайзер.

| Частоты | Регулировка | Языки |
| --- | --- | --- |
| 100 · 200 · 500 Гц · 1 · 2 · 5 · 10 кГц | −10…+10 штатных шагов | Русский · English |

### Как выбрать звук

- **Быстрый выбор.** Листайте пресеты кнопками **− / +** над графиком или выберите **Мягкий**, **Ровно**, **Ночной** снизу. До нажатия **Применить** график показывает текущие настройки.
- **Сравнение.** Во вкладке **Пресеты** выберите название и посмотрите кривую до применения. Выбор сохраняется при переходе между вкладками.
- **Сцена.** Перетащите точку для настройки баланса и фейдера. Доступность зависит от аудиосистемы.
- **Main Sync.** В публичной LAB-сборке слева показывается доступное штатное значение MainSink, не процент громкости. Регулировка остаётся за штатной ручкой.
- **Штатные кнопки без дополнительного рендера.** На странице эквалайзера выберите полосу и нажмите **−1 / +1**. Например, три быстрых нажатия «+1» меняют цель с 0 на +3. Надпись «0 → +3» означает, что запрошенный уровень ещё не подтверждён аудиосистемой; после подтверждения останется «+3».

### Галерея · Gallery

Изображение интерфейса из симулятора 0.0.21 с тестовыми данными; публичная 0.0.22 исключает чтение кодировок.

## Статус публичной версии

**0.0.30 — EQ DSP BMW M.** Один компонент в [каталоге MGU Store](https://github.com/Jeksan332/BNW-App/releases/tag/catalog) того же репозитория. Сохранены исходный ID, UUID и защищённый механизм запуска 0.0.29; изменены только номер версии, подпись и каталог. 12/12 сценариев пакета пройдены в модели; нативная работа на физическом BMW ID8 не подтверждена. Проверять на стоянке. Историческая LAB-установка имеет другой ID и не обновляется этой записью автоматически; штатно устанавливайте единственную новую запись из обновлённого каталога. Не удаляйте другие приложения. Воспроизводимая сборка: `python3 -B public-release/build.py out`; проверка `python3 -B recovery/run-matrix.py out/getproger_eq_config@0.0.30.tgz --out out/model.json`.

### История предыдущих версий

[0.0.28 LAB в GitHub Releases](https://github.com/Jeksan332/BNW-App/releases/tag/v0.0.28-lab) — экспериментальная сборка для проверки на стоянке. Исправлен пропущенный этап инициализации/доступности собственной точки входа ID8 при SDK с соответствующим API. В строгой модели контракта работающей MGU Store версия 0.0.27 оставалась недоступной, новая версия открылась после реального касания в изолированном x86 QEMU/Weston IVI стенде. 9/9 сценариев регистрации, 33/33 группы прежней регрессии и 26/26 гостевых проверок пройдены. Нативные BMW Hmi8/MainApp/OAP в лаборатории отсутствуют. Это **не подтверждение совместимости с конкретной машиной**, несмотря на обычный релиз для видимости в MGU Store. Для возврата оставлена [0.0.27 LAB](https://github.com/Jeksan332/BNW-App/releases/tag/v0.0.27-lab).

## Совместимость

| Система | Что проверено |
| --- | --- |
| iDrive 8 | 0.0.28 LAB: программная модель RHMI, 2880 × 960; физическое ГУ для этой версии не проверено. |
| iDrive 7 | 0.0.28 LAB: программная модель RHMI, 1920 × 720; физическое ГУ для этой версии не проверено. |

**Ограничения.** На тестовой G28 со Stereo и внешним LQ Audio значение 100 Гц совпало со штатным меню, но слышимого эффекта не было. Доступность объёмного звука зависит от оборудования. Частоты полос и Q фиксированы. Приложение не меняет кодировки. Проверяйте настройки на стоянке.

## English

EQ DSP BMW M controls seven fixed factory bands, bass and treble. Drag a point to adjust gain in factory steps. Browse presets above the graph or use the three shortcuts below it or open **Presets** to inspect a curve. Press **Apply** to commit the selection. **Flat** resets the EQ.

The 0.0.28 LAB release fixes an entry point activation gap reproduced in a strict launcher contract model, after earlier startup fixes. It remains experimental despite the ordinary GitHub release label for MGU Store discovery. Real open IVI input and rendering were tested, but native BMW MainApp/Hmi8/OAP and the physical ID8 grey-tile report remain unverified. Rapid presses on the native controls are combined into a per-band target; the displayed arrow distinguishes the requested target from the confirmed level. No proprietary BMW SDK or diagnostic tooling is included.

0.0.28 LAB was checked with ID7/ID8 host models and a sandboxed x86 Open IVI lab, not with a genuine BMW HMI or physical head unit. Screenshots use simulated data. AudioManager readback confirms stored settings. Audible results and surround support depend on the vehicle and amplifier.

## Как проверяется канал звука

Сборка 0.0.21 использует только единственный выход с именем `MainSink` и `sinkID=1`. При несовпадении выбор канала вручную и запись недоступны. Ранее сохранённые привязки из `equalizer-state.json` не переопределяют адреса регуляторов. Файл остаётся на месте. Громкость отображается в единицах MGU, приложение её не меняет.

После изменения приложение перечитывает параметры. Совпадение подтверждает значение в AudioManager. Слышимый результат проверяется отдельно на конкретной аудиосистеме.

## Приватность и ограничения публичной версии

Публичная сборка содержит эквалайзер, звуковые пресеты, сцену и отображение доступных аудиопараметров. В неё не включены инструменты чтения кодировок, исследования сервисов, закрытый BMW SDK, расширенные таблицы разрешений или диагностические функции других приложений. На конкретном ГУ доступ к каждому регулятору зависит от штатной аудиосистемы и разрешённых интерфейсов. При отсутствии доступа функция остаётся недоступной.

## Тесты исходного кода

```text
node --test --test-concurrency=1 test/*.test.js safe-package/audio-access.test.js
```

[safe-package](safe-package/README.md) содержит инструкции по воспроизводимой сборке LAB и проверке извлечённого пакета.

## Происхождение и лицензии

Проект основан на [timokhin/id7-eq-config](https://github.com/timokhin/id7-eq-config) и использует части [idrive7-apps](https://github.com/cauliflowermossgrape/idrive7-apps). Сохранены [MIT-лицензия](LICENSE) и [уведомления третьих сторон](THIRD_PARTY_NOTICES.md). Это независимый проект; он не связан с BMW AG или BMW M GmbH.
