# PUZZI Visuals

Визуальный мод для Minecraft 1.21.11 (Fabric) и PUZZI Launcher. Сайт и аккаунты: <https://puzzi-visuals.puzzi-client.workers.dev>. Чтобы играть, нужны аккаунт и купленный доступ: цены на сайте.

## Установка

Скачай [PUZZI-Launcher-Setup.exe](https://github.com/puzzi67/puzzi-visuals/raw/main/download/PUZZI-Launcher-Setup.exe), запусти и жми «Далее» — лаунчер встанет в `%LOCALAPPDATA%\Programs\PUZZI Launcher`, ярлык появится на рабочем столе и в «Пуске». Удалить: «Параметры → Приложения».

## Обновления

Лаунчер (1.1.0+) сам берёт обновления отсюда — из `updates/latest.json`:

- **мод и Fabric API** — проверяются при каждом нажатии «Играть», новый jar скачивается в `mods/` и сверяется по SHA-1;
- **лаунчер** — скачивается в фоне как `app/puzzi-launcher.new.jar`, `PUZZI Launcher.exe` подменяет его при следующем запуске.

Без интернета игра запускается с тем, что уже установлено.

## Выпуск версии

```bash
python3 tools/publish.py --mod puzzi-visuals-X.Y.Z.jar X.Y.Z
python3 tools/publish.py --launcher puzzi-launcher.jar X.Y.Z
git add -A && git commit -m "PUZZI Visuals X.Y.Z" && git push
```
