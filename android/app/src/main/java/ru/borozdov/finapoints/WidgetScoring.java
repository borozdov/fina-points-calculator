package ru.borozdov.finapoints;

import java.util.Locale;

// Время в сотых, та же граница балла, что в js/core/Calculator.js.
// Для таблиц FINA и диапазона виджета оба куба помещаются в long.
final class WidgetScoring {
    static long points(double baseTime, int hundredths) {
        if (baseTime <= 0 || hundredths <= 0) return 0;
        long b = Math.round(baseTime * 100);
        long t = hundredths;
        return 1000L * b * b * b / (t * t * t);
    }

    static int time(double baseTime, int target) {
        if (baseTime <= 0 || target <= 0) return 0;
        int c = (int) Math.round(Math.round(baseTime * 100) * Math.cbrt(1000.0 / target));
        return points(baseTime, c) >= target ? c : c - 1;
    }

    static String formatTime(int c) {
        int minutes = c / 6000;
        return minutes == 0 ? String.format(Locale.US, "%d.%02d", c / 100, c % 100)
            : String.format(Locale.US, "%d:%02d.%02d", minutes, c / 100 % 60, c % 100);
    }
}
