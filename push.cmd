@echo off
REM 一键推送:读取 .token 文件(已在 .gitignore 中排除,不会被提交)
set /p TOKEN=<"%~dp0.token" 2>nul
if "%TOKEN%"=="" (
  echo [错误] 找不到 .token 文件,请把 GitHub token 写入项目根目录的 .token 文件
  pause
  exit /b 1
)
"%USERPROFILE%\PortableGit\cmd\git.exe" -c http.proxy=http://127.0.0.1:7892 -c credential.helper= push https://TotoQWQ:%TOKEN%@github.com/TotoQWQ/mikustage.git main:main
pause
