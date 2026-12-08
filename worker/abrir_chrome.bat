@echo off
REM Abre um Chrome separado, com porta de controle so neste computador (127.0.0.1:9222),
REM para o worker enviar os resumos. Faca login no Instagram nesta janela.
REM Use esta janela so para os envios e feche-a quando terminar.
start "" "C:\Program Files\Google\Chrome\Application\chrome.exe" --remote-debugging-port=9222 --user-data-dir="%LOCALAPPDATA%\live_promocao_chrome" --no-first-run https://www.instagram.com/
