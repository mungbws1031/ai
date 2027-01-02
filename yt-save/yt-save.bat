@echo off
rem Double-click to run. The PowerShell part below is UTF-8; cmd never reads past "exit /b".
title yt-save
set "YTSAVE_SELF=%~f0"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$s=[IO.File]::ReadAllText($env:YTSAVE_SELF,[Text.Encoding]::UTF8); Invoke-Expression $s.Substring($s.LastIndexOf('#PS-BEGIN'))"
pause
exit /b

#PS-BEGIN
function Has($name) { [bool](Get-Command $name -ErrorAction SilentlyContinue) }

# 방금 설치한 프로그램을 창을 다시 열지 않고도 찾도록 PATH를 새로 읽는다.
function Update-Path {
    $parts = @($env:Path, [Environment]::GetEnvironmentVariable('Path', 'Machine'), [Environment]::GetEnvironmentVariable('Path', 'User'))
    $env:Path = ($parts | Where-Object { $_ }) -join [IO.Path]::PathSeparator
}

function Install-Tool($command, $id) {
    if (Has $command) { return $true }
    if (-not (Has 'winget')) {
        Write-Host "winget이 없어 $command 을(를) 설치할 수 없습니다." -ForegroundColor Red
        Write-Host "Microsoft Store에서 '앱 설치 관리자'를 설치한 뒤 다시 실행해 주세요."
        return $false
    }
    Write-Host "처음 한 번만 필요한 프로그램을 설치합니다: $command" -ForegroundColor Cyan
    winget install --id $id -e --source winget --accept-package-agreements --accept-source-agreements | Out-Host
    Update-Path
    if (Has $command) { return $true }
    Write-Host "$command 설치를 확인하지 못했습니다. 이 창을 닫고 다시 실행해 주세요." -ForegroundColor Red
    return $false
}

function Save-Media($url, $preset, $folder) {
    # 소리 파일은 이름을 다르게 한다. 같으면 변환 뒤 원본을 지울 때 먼저 받은 mp4까지 지워진다.
    $name = if ($preset -eq 'mp3') { '%(title)s [%(id)s] audio.%(ext)s' } else { '%(title)s [%(id)s].%(ext)s' }
    yt-dlp -t $preset --no-playlist --windows-filenames -P $folder -o $name '--' $url | Out-Host
    return ($LASTEXITCODE -eq 0)
}

function Main {
    Write-Host ''
    Write-Host '=== 영상 저장 도구 ===' -ForegroundColor Green
    Write-Host '개인 감상·연습용으로만 쓰고, 받은 파일을 재업로드하지 마세요.'
    Write-Host ''
    if (-not (Install-Tool 'yt-dlp' 'yt-dlp.yt-dlp')) { return }
    if (-not (Install-Tool 'ffmpeg' 'Gyan.FFmpeg')) { return }

    $folder = Join-Path $HOME 'Downloads'
    while ($true) {
        $url = "$(Read-Host '링크를 붙여넣고 Enter (끝내려면 그냥 Enter)')".Trim()
        if (-not $url) { return }
        if ($url -notmatch '^https?://[^\s"]+$') {
            Write-Host 'https:// 로 시작하는 링크를 넣어 주세요.' -ForegroundColor Yellow
            continue
        }
        $choice = Read-Host '1 = 영상(mp4), 2 = 소리만(mp3)  [기본 1]'
        $preset = if ("$choice".Trim() -eq '2') { 'mp3' } else { 'mp4' }

        $ok = Save-Media $url $preset $folder
        if (-not $ok -and (Has 'winget')) {
            # 유튜브가 바뀌면 옛 버전이 실패하므로 업데이트 후 한 번만 다시 시도한다.
            Write-Host '실패해서 yt-dlp를 업데이트하고 한 번 더 시도합니다.' -ForegroundColor Yellow
            winget upgrade --id yt-dlp.yt-dlp -e --source winget --accept-package-agreements --accept-source-agreements | Out-Host
            $ok = Save-Media $url $preset $folder
        }
        if ($ok) {
            Write-Host "저장했습니다: $folder" -ForegroundColor Green
        } else {
            Write-Host '저장하지 못했습니다. 위의 ERROR 줄을 복사해서 알려 주세요.' -ForegroundColor Red
        }
        Write-Host ''
    }
}

Main
