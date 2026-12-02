#!/bin/bash
# Gera o .exe e o instalador (Linux com: golang, gcc-mingw-w64, nsis)
set -e
cd "$(dirname "$0")"
rm -rf site build && mkdir -p build && cp -r ../../dist site
x86_64-w64-mingw32-windres -O coff -i app.rc -o recurso_windows_amd64.syso
GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -ldflags "-s -w -H=windowsgui" -o build/GestaoSeguranca.exe .
makensis -V2 instalador.nsi
ls -la build
