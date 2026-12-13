@echo off
rem Builds tarikh.exe. Needs g++ (MSYS2 ucrt64), no other libraries.
setlocal
cd /d "%~dp0"
where g++ >nul 2>nul || set "PATH=C:\msys64\ucrt64\bin;%PATH%"
where g++ >nul 2>nul || (echo g++ not found. Install MSYS2 and the package mingw-w64-ucrt-x86_64-gcc & exit /b 1)
windres src\app.rc -O coff -o "%TEMP%\tarikh-res.o" || exit /b 1
g++ -std=c++20 -O2 -DNOMINMAX -DUNICODE -D_UNICODE -Wall -Wextra -Wno-missing-field-initializers -Wno-dangling-reference src\*.cpp "%TEMP%\tarikh-res.o" -o tarikh.exe -static -municode -mwindows -lgdiplus -lwinmm -ldwmapi || exit /b 1
echo Done: tarikh.exe
