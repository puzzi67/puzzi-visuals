# PUZZI Visuals

Визуальный мод для Minecraft 1.21.11 (Fabric) и PUZZI Launcher.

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
