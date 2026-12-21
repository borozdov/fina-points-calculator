package ru.borozdov.finapoints;

import java.io.DataOutputStream;

// Запись бинарных пар без файлов-фикстур. Проверяет scripts/test-widget.mjs.
public final class WidgetTest {
    public static void main(String[] args) throws Exception {
        if (!"153:24.80".equals(WidgetScoring.formatTime(920480))
                || !"59.99".equals(WidgetScoring.formatTime(5999))
                || !"1:00.00".equals(WidgetScoring.formatTime(6000))) {
            throw new AssertionError("Widget time formatting");
        }
        try (DataOutputStream out = new DataOutputStream(System.out)) {
            for (String arg : args) {
                double base = Double.parseDouble(arg);
                for (int points = 1; points <= 9999; points++) {
                    int time = WidgetScoring.time(base, points);
                    out.writeInt(time);
                    out.writeInt((int) WidgetScoring.points(base, time));
                }
            }
        }
    }
}
