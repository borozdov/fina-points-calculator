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

Ссылка в подвале ведёт на [сайт автора](https://borozdov.ru/?utm_source=fina.borozdov.ru&utm_medium=referral&utm_campaign=author_footer). Для скринридера имя автора задано на самой ссылке. В Android внешний адрес открывается через системный браузер.

После смены подписи проверь обе темы на телефоне и десктопе, пересними карточки через `node scripts/capture.mjs` и обнови версию кэша в `sw.js`.
