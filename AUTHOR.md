# Подпись BOROZDOV

В шапке стоит знак продукта FINA Points. В подвале и на карточке заплыва используется подпись BY BOROZDOV из BOROZDOV 1.0. Пропорции и начертание заданы в векторе.

| Где | Реализация |
| --- | --- |
| Светлый фон | [signature.svg](assets/img/signature.svg) |
| Тёмный фон | [signature-white.svg](assets/img/signature-white.svg) |
| Шапка и подвал | [index.html](index.html), [style.css](css/style.css) |
| Справочники | [build-pages.mjs](scripts/build-pages.mjs) |
| Карточка заплыва | [Share.js](js/ui/Share.js) |
| Виджет | [widget_signature.xml](android/app/src/main/res/drawable/widget_signature.xml) |

Подпись BY BOROZDOV и «Сайт» ведут на [сайт Никиты Бороздова](https://borozdov.ru/), «Блог» открывает [блог](https://blog.borozdov.ru/). На телефоне обе ссылки находятся в меню калькулятора, на большом экране и в справочниках — в подвале. В браузере ссылки открываются в новой вкладке, в Android используется системный браузер. Текущий расчёт остаётся открытым.

После смены подписи проверь обе темы на телефоне и десктопе, пересними карточки через `node scripts/capture.mjs` и обнови версию кэша в `sw.js`.
